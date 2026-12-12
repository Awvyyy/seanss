package ee.cinema.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;

import ee.cinema.IntegrationTestBase;
import ee.cinema.admin.AdminDtos.MovieForm;
import ee.cinema.admin.AdminDtos.MovieTextForm;
import ee.cinema.admin.AdminDtos.MovieView;
import ee.cinema.admin.AdminDtos.ScreeningForm;
import ee.cinema.admin.AdminDtos.ScreeningView;
import ee.cinema.booking.BookingDtos.BookingView;
import ee.cinema.booking.Booking;
import ee.cinema.booking.BookingDtos.CreateBookingRequest;
import ee.cinema.booking.BookingRepository;
import ee.cinema.booking.BookingService;
import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.common.Zones;
import ee.cinema.movie.Genre;
import ee.cinema.payment.PaymentRequest;
import ee.cinema.screening.Screening;
import ee.cinema.screening.ScreeningFormat;
import ee.cinema.user.User;

class AdminTest extends IntegrationTestBase {

	@Autowired
	AdminScreeningService adminScreenings;

	@Autowired
	AdminMovieService adminMovies;

	@Autowired
	BookingService bookingService;

	@Autowired
	BookingRepository bookings;

	private static ErrorCode codeOf(Runnable action) {
		try {
			action.run();
		} catch (ApiException e) {
			return e.getCode();
		}
		throw new AssertionError("expected ApiException");
	}

	private ScreeningForm formAt(Screening sameHallAs, LocalDateTime start) {
		return new ScreeningForm(sameHallAs.getMovie().getId(), sameHallAs.getHall().getId(), start,
				ScreeningFormat.TWO_D, "en", List.of("et", "ru"), 900);
	}

	@Test
	void screeningsNeedCleaningBreakBetweenThem() {
		Screening existing = newScreening();
		nextFreeSlot(); // burn a slot so the extra screening below has room after it

		LocalDateTime tooClose = existing.getEndsAt().plus(Duration.ofMinutes(10)).atZone(Zones.TALLINN).toLocalDateTime();
		assertThat(codeOf(() -> adminScreenings.create(formAt(existing, tooClose)))).isEqualTo(ErrorCode.SCREENING_OVERLAP);

		LocalDateTime fine = existing.getEndsAt().plus(Duration.ofMinutes(20)).atZone(Zones.TALLINN).toLocalDateTime();
		ScreeningView created = adminScreenings.create(formAt(existing, fine));
		assertThat(created.startsAtLocal()).isEqualTo(fine);
		assertThat(created.totalSeats()).isPositive();
	}

	@Test
	void screeningMustBeInTheFuture() {
		Screening existing = newScreening();
		LocalDateTime yesterday = LocalDateTime.now(Zones.TALLINN).minusDays(1);
		assertThat(codeOf(() -> adminScreenings.create(formAt(existing, yesterday)))).isEqualTo(ErrorCode.VALIDATION_FAILED);
	}

	@Test
	void cantDeleteScreeningWithSoldTickets() {
		Screening screening = newScreening();
		User user = newUser();
		BookingView booking = bookingService.create(user.getId(),
				new CreateBookingRequest(screening.getId(), seatIds(screening, 1)), "en");
		bookingService.pay(user.getId(), booking.id(),
				new PaymentRequest("4242424242424242", "Test", 12, YearMonth.now().getYear() + 1, "123"), "en");

		assertThat(codeOf(() -> adminScreenings.delete(screening.getId()))).isEqualTo(ErrorCode.SCREENING_HAS_BOOKINGS);
		assertThat(screenings.existsById(screening.getId())).isTrue();
	}

	@Test
	void abandonedCartsDontBlockDelete() {
		Screening screening = newScreening();
		User user = newUser();
		BookingView booking = bookingService.create(user.getId(),
				new CreateBookingRequest(screening.getId(), seatIds(screening, 1)), "en");
		bookingService.cancel(user.getId(), booking.id());

		adminScreenings.delete(screening.getId());
		assertThat(screenings.existsById(screening.getId())).isFalse();
	}

	@Test
	void movieCrudWithTranslations() {
		MovieForm form = new MovieForm("Test Movie", 95, "K-12", LocalDate.of(2026, 1, 1), "/posters/x.svg", "", "en",
				true, Set.of(Genre.DRAMA, Genre.COMEDY),
				Map.of("en", new MovieTextForm("Test Movie", "Some description"),
						"ru", new MovieTextForm("Тестовый фильм", "Описание")),
				null, null, null, null);

		MovieView created = adminMovies.create(form);
		assertThat(created.translations()).containsOnlyKeys("en", "ru");
		assertThat(created.genres()).containsExactly(Genre.COMEDY, Genre.DRAMA);

		MovieForm onlyEnglish = new MovieForm("Test Movie 2", 100, "K-16", null, "", "", "en", false, Set.of(Genre.HORROR),
				Map.of("en", new MovieTextForm("Renamed", "New description")), "tt0012345",
				new BigDecimal("7.4"), "Some Director", "Actor One, Actor Two");
		MovieView updated = adminMovies.update(created.id(), onlyEnglish);
		assertThat(updated.translations()).containsOnlyKeys("en");
		assertThat(updated.active()).isFalse();
		assertThat(updated.posterUrl()).isNull();
		assertThat(updated.imdbId()).isEqualTo("tt0012345");
		assertThat(updated.imdbRating()).isEqualByComparingTo("7.4");
		assertThat(updated.director()).isEqualTo("Some Director");

		adminMovies.delete(created.id());
		assertThat(movies.existsById(created.id())).isFalse();
	}

	@Test
	void movieFormValidation() {
		MovieForm noEnglish = new MovieForm("X", 90, "K-12", null, "", "", "en", true, Set.of(Genre.DRAMA),
				Map.of("et", new MovieTextForm("X", "Y")), null, null, null, null);
		assertThat(codeOf(() -> adminMovies.create(noEnglish))).isEqualTo(ErrorCode.VALIDATION_FAILED);

		MovieForm badRating = new MovieForm("X", 90, "PG-13", null, "", "", "en", true, Set.of(Genre.DRAMA),
				Map.of("en", new MovieTextForm("X", "Y")), null, null, null, null);
		assertThat(codeOf(() -> adminMovies.create(badRating))).isEqualTo(ErrorCode.VALIDATION_FAILED);
	}

	@Test
	void boxOfficeSalesDontBlockTheAdminAndStayOutOfTheBookingList() {
		Screening screening = newScreening();
		// what the presale filler does: one PAID booking on the box office account (V6), channel BOX_OFFICE
		Long boxOffice = jdbc.queryForObject("select id from users where email = 'box-office@seanss.internal'", Long.class);
		Long bookingId = jdbc.queryForObject("""
				insert into bookings (user_id, screening_id, status, total_cents, expires_at, ticket_code, paid_at, channel)
				values (?, ?, 'PAID', 900, now(), ?, now(), 'BOX_OFFICE') returning id
				""", Long.class, boxOffice, screening.getId(), UUID.randomUUID().toString());
		jdbc.update("insert into booking_seats (booking_id, screening_id, seat_id, price_cents) values (?, ?, ?, 900)",
				bookingId, screening.getId(), seatIds(screening, 1).getFirst());

		// the admin booking list is online orders only
		assertThat(bookings.findForAdmin(null, Instant.now(), PageRequest.of(0, 1000)).getContent())
			.extracting(Booking::getId).doesNotContain(bookingId);
		// and a screening with box office sales can still be deleted, the sale goes with it
		adminScreenings.delete(screening.getId());
		assertThat(screenings.existsById(screening.getId())).isFalse();
		assertThat(jdbc.queryForObject("select count(*) from bookings where id = ?", Long.class, bookingId)).isZero();
	}

	@Test
	void movieWithScreeningsCanOnlyBeHidden() {
		Screening screening = newScreening();
		assertThat(codeOf(() -> adminMovies.delete(screening.getMovie().getId()))).isEqualTo(ErrorCode.MOVIE_HAS_SCREENINGS);
	}

}
