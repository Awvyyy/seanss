package ee.cinema.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;

import ee.cinema.IntegrationTestBase;
import ee.cinema.booking.BookingDtos.BookingView;
import ee.cinema.booking.BookingDtos.CreateBookingRequest;
import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.screening.Screening;
import ee.cinema.screening.ScreeningDtos.SeatStatus;
import ee.cinema.screening.ScreeningDtos.SeatView;
import ee.cinema.screening.ScreeningService;
import ee.cinema.user.User;

class BookingTest extends IntegrationTestBase {

	@Autowired
	BookingService bookingService;

	@Autowired
	ScreeningService screeningService;

	@Autowired
	BookingRepository bookingRepository;

	private BookingView book(User user, Screening screening, List<Long> seatIds) {
		return bookingService.create(user.getId(), new CreateBookingRequest(screening.getId(), seatIds), "en");
	}

	private SeatStatus statusOf(Screening screening, Long seatId, Long viewerId) {
		return screeningService.seatMap(screening.getId(), viewerId).rows().stream()
			.flatMap(r -> r.seats().stream())
			.filter(s -> s.id().equals(seatId))
			.map(SeatView::status)
			.findFirst().orElseThrow();
	}

	private static ErrorCode codeOf(Runnable action) {
		try {
			action.run();
		} catch (ApiException e) {
			return e.getCode();
		}
		throw new AssertionError("expected ApiException");
	}

	@Test
	void bookingHoldsSeatsAndCountsPrice() {
		Screening screening = newScreening();
		List<Long> ids = seatIds(screening, 2);
		User user = newUser();

		BookingView view = book(user, screening, ids);

		assertThat(view.status()).isEqualTo(BookingStatus.PENDING);
		assertThat(view.totalCents()).isEqualTo(2000);
		assertThat(view.expiresAt()).isBetween(Instant.now().plus(Duration.ofMinutes(9)), Instant.now().plus(Duration.ofMinutes(11)));
		assertThat(statusOf(screening, ids.get(0), null)).isEqualTo(SeatStatus.HELD);
		assertThat(statusOf(screening, ids.get(0), user.getId())).isEqualTo(SeatStatus.MINE);
	}

	@Test
	void vipSeatIsMoreExpensive() {
		Screening screening = newScreening();
		BookingView view = book(newUser(), screening, vipSeatIds(screening, 1));
		assertThat(view.totalCents()).isEqualTo(1500);
	}

	@Test
	void secondPersonCantTakeTheSameSeat() {
		Screening screening = newScreening();
		List<Long> ids = seatIds(screening, 1);
		book(newUser(), screening, ids);

		User other = newUser();
		assertThat(codeOf(() -> book(other, screening, ids))).isEqualTo(ErrorCode.SEAT_TAKEN);
	}

	@Test
	void twoPeopleClickingAtTheSameTimeOnlyOneWins() throws Exception {
		Screening screening = newScreening();
		List<Long> ids = seatIds(screening, 1);
		List<User> buyers = List.of(newUser(), newUser(), newUser(), newUser());

		CountDownLatch start = new CountDownLatch(1);
		List<Callable<Boolean>> tasks = new ArrayList<>();
		for (User buyer : buyers) {
			tasks.add(() -> {
				start.await();
				try {
					book(buyer, screening, ids);
					return true;
				} catch (ApiException | DataIntegrityViolationException e) {
					return false;
				}
			});
		}

		ExecutorService pool = Executors.newFixedThreadPool(buyers.size());
		try {
			List<Future<Boolean>> results = new ArrayList<>();
			for (Callable<Boolean> task : tasks) {
				results.add(pool.submit(task));
			}
			start.countDown();
			long winners = 0;
			for (Future<Boolean> result : results) {
				if (result.get()) {
					winners++;
				}
			}
			assertThat(winners).isEqualTo(1);
		} finally {
			pool.shutdownNow();
		}

		Integer activeRows = jdbc.queryForObject(
				"select count(*) from booking_seats where screening_id = ? and seat_id = ? and active",
				Integer.class, screening.getId(), ids.getFirst());
		assertThat(activeRows).isEqualTo(1);
	}

	@Test
	void expiredHoldFreesTheSeat() {
		Screening screening = newScreening();
		List<Long> ids = seatIds(screening, 1);
		BookingView first = book(newUser(), screening, ids);

		jdbc.update("update bookings set expires_at = now() - interval '1 minute' where id = ?", first.id());
		// even before the cleanup job runs, the map already shows it as free
		assertThat(statusOf(screening, ids.getFirst(), null)).isEqualTo(SeatStatus.FREE);
		Instant now = Instant.now();
		assertThat(bookingRepository.findForAdmin(BookingStatus.EXPIRED, now, Pageable.unpaged()).map(Booking::getId))
			.contains(first.id());
		assertThat(bookingRepository.findForAdmin(BookingStatus.PENDING, now, Pageable.unpaged()).map(Booking::getId))
			.doesNotContain(first.id());

		bookingService.releaseExpiredHolds();
		assertThat(bookingRepository.findById(first.id())).hasValueSatisfying(b -> assertThat(b.getStatus()).isEqualTo(BookingStatus.EXPIRED));

		BookingView second = book(newUser(), screening, ids);
		assertThat(second.status()).isEqualTo(BookingStatus.PENDING);
	}

	@Test
	void pickingNewSeatsCancelsYourOldCart() {
		Screening screening = newScreening();
		List<Long> ids = seatIds(screening, 3);
		User user = newUser();

		BookingView first = book(user, screening, ids.subList(0, 2));
		// same user goes back and picks a slightly different set, including one of the old seats
		BookingView second = book(user, screening, ids.subList(1, 3));

		assertThat(bookingRepository.findById(first.id())).hasValueSatisfying(b -> assertThat(b.getStatus()).isEqualTo(BookingStatus.CANCELLED));
		assertThat(second.seats()).hasSize(2);
		assertThat(statusOf(screening, ids.get(0), null)).isEqualTo(SeatStatus.FREE);
	}

	@Test
	void cancelReleasesSeats() {
		Screening screening = newScreening();
		List<Long> ids = seatIds(screening, 1);
		User user = newUser();
		BookingView view = book(user, screening, ids);

		bookingService.cancel(user.getId(), view.id());

		assertThat(statusOf(screening, ids.getFirst(), null)).isEqualTo(SeatStatus.FREE);
		assertThat(codeOf(() -> bookingService.cancel(user.getId(), view.id()))).isEqualTo(ErrorCode.BOOKING_NOT_PENDING);
	}

	@Test
	void validationRules() {
		Screening screening = newScreening();
		User user = newUser();

		assertThat(codeOf(() -> book(user, screening, List.of()))).isEqualTo(ErrorCode.NO_SEATS_SELECTED);
		assertThat(codeOf(() -> book(user, screening, seatIds(screening, 11)))).isEqualTo(ErrorCode.TOO_MANY_SEATS);

		Screening otherHall = newScreening(nextFreeSlot(), 1);
		assertThat(codeOf(() -> book(user, screening, seatIds(otherHall, 1)))).isEqualTo(ErrorCode.SEAT_INVALID);

		Screening past = newScreening(Instant.now().minus(Duration.ofDays(10)).minus(Duration.ofHours(4L * screening.getId())), 2);
		assertThat(codeOf(() -> book(user, past, seatIds(past, 1)))).isEqualTo(ErrorCode.SCREENING_UNAVAILABLE);
	}

	@Test
	void cantSeeOrTouchSomeoneElsesBooking() {
		Screening screening = newScreening();
		User owner = newUser();
		BookingView view = book(owner, screening, seatIds(screening, 1));
		User stranger = newUser();

		assertThatThrownBy(() -> bookingService.get(stranger.getId(), view.id(), "en"))
			.isInstanceOf(ApiException.class)
			.extracting(e -> ((ApiException) e).getCode()).isEqualTo(ErrorCode.NOT_FOUND);
		assertThat(codeOf(() -> bookingService.cancel(stranger.getId(), view.id()))).isEqualTo(ErrorCode.NOT_FOUND);
	}

}
