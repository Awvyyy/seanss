package ee.cinema.booking;

import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import ee.cinema.booking.BookingDtos.BookedSeat;
import ee.cinema.booking.BookingDtos.BookingScreening;
import ee.cinema.booking.BookingDtos.BookingView;
import ee.cinema.booking.BookingDtos.CreateBookingRequest;
import ee.cinema.cinema.CinemaDto;
import ee.cinema.cinema.Seat;
import ee.cinema.cinema.SeatRepository;
import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.config.AppProperties;
import ee.cinema.movie.MovieDtos.MovieBrief;
import ee.cinema.payment.Payment;
import ee.cinema.payment.PaymentRequest;
import ee.cinema.payment.PaymentService;
import ee.cinema.screening.Screening;
import ee.cinema.screening.ScreeningRepository;
import ee.cinema.user.UserRepository;

@Service
@RequiredArgsConstructor
public class BookingService {

	private static final List<BookingStatus> SHOWN_TO_USER = List.of(BookingStatus.PENDING, BookingStatus.PAID,
			BookingStatus.REFUNDED);

	private final BookingRepository bookings;

	private final BookingSeatRepository bookingSeats;

	private final ScreeningRepository screenings;

	private final SeatRepository seats;

	private final UserRepository users;

	private final PaymentService payments;

	private final AppProperties props;

	private final Clock clock;

	@Transactional
	public int releaseExpiredHolds() {
		int expired = bookings.expireOverdue(clock.instant());
		bookingSeats.releaseSeatsOfClosedBookings();
		return expired;
	}

	@Transactional
	public BookingView create(long userId, CreateBookingRequest request, String lang) {
		Set<Long> seatIds = new LinkedHashSet<>(request.seatIds());
		if (seatIds.isEmpty()) {
			throw new ApiException(ErrorCode.NO_SEATS_SELECTED, "Pick at least one seat");
		}
		int maxSeats = props.booking().maxSeats();
		if (seatIds.size() > maxSeats) {
			throw new ApiException(ErrorCode.TOO_MANY_SEATS, "Max " + maxSeats + " seats per booking");
		}

		Instant now = clock.instant();
		// these bulk updates wipe the persistence context, so they go first, before we load anything.
		// one cart per user: if they had another unpaid booking, its gone now
		bookings.expireOverdue(now);
		bookings.cancelPendingOfUser(userId);
		bookingSeats.releaseSeatsOfClosedBookings();

		Screening screening = screenings.findDetailed(request.screeningId())
			.orElseThrow(() -> ApiException.notFound("Screening"));
		if (!screening.getStartsAt().isAfter(now) || !screening.getMovie().isActive()) {
			throw new ApiException(ErrorCode.SCREENING_UNAVAILABLE, "Booking is closed for this screening");
		}

		List<Seat> chosen = seats.findByIdInAndHallId(seatIds, screening.getHall().getId());
		if (chosen.size() != seatIds.size()) {
			throw new ApiException(ErrorCode.SEAT_INVALID, "Some seats are not in this hall");
		}

		Set<Long> takenNow = bookingSeats.findTaken(screening.getId(), now).stream()
			.map(TakenSeat::seatId)
			.collect(Collectors.toSet());
		if (chosen.stream().anyMatch(seat -> takenNow.contains(seat.getId()))) {
			throw new ApiException(ErrorCode.SEAT_TAKEN, "Some seats are already taken");
		}

		Booking booking = new Booking();
		booking.setUser(users.getReferenceById(userId));
		booking.setScreening(screening);
		booking.setStatus(BookingStatus.PENDING);
		booking.setCreatedAt(now);
		booking.setExpiresAt(now.plus(props.booking().holdDuration()));

		int total = 0;
		for (Seat seat : chosen.stream().sorted(Comparator.comparingInt(Seat::getRowNo).thenComparingInt(Seat::getSeatNo)).toList()) {
			int price = seat.getType().priceCents(screening.getBasePriceCents());
			booking.addSeat(seat, price);
			total += price;
		}
		booking.setTotalCents(total);

		// if someone sneaks in between the check above and this insert, the unique index catches it -> 409
		bookings.saveAndFlush(booking);
		return toView(booking, lang, null);
	}

	@Transactional(readOnly = true)
	public BookingView get(long userId, long bookingId, String lang) {
		Booking booking = bookings.findDetailed(bookingId)
			.filter(b -> b.getUser().getId().equals(userId))
			.orElseThrow(() -> ApiException.notFound("Booking"));
		return toView(booking, lang, payments.findSuccessfulCharge(booking.getId()).orElse(null));
	}

	@Transactional(readOnly = true)
	public List<BookingView> my(long userId, String lang) {
		Instant now = clock.instant();
		return bookings.findForUser(userId, SHOWN_TO_USER).stream()
			.filter(b -> b.getStatus() != BookingStatus.PENDING || b.getExpiresAt().isAfter(now))
			.map(b -> toView(b, lang, null))
			.toList();
	}

	@Transactional
	public void cancel(long userId, long bookingId) {
		Booking booking = lockOwned(userId, bookingId);
		if (booking.getStatus() != BookingStatus.PENDING) {
			throw new ApiException(ErrorCode.BOOKING_NOT_PENDING, "Only unpaid bookings can be cancelled");
		}
		booking.setStatus(BookingStatus.CANCELLED);
		booking.releaseSeats();
	}

	// noRollbackFor: a declined payment still gets saved, and an expired booking still gets marked expired
	@Transactional(noRollbackFor = ApiException.class)
	public BookingView pay(long userId, long bookingId, PaymentRequest request, String lang) {
		Booking booking = lockOwned(userId, bookingId);
		Instant now = clock.instant();
		if (booking.getStatus() != BookingStatus.PENDING) {
			throw new ApiException(ErrorCode.BOOKING_NOT_PENDING, "Booking is not waiting for payment");
		}
		if (!booking.getExpiresAt().isAfter(now)) {
			booking.setStatus(BookingStatus.EXPIRED);
			booking.releaseSeats();
			throw new ApiException(ErrorCode.BOOKING_EXPIRED, "Booking has expired");
		}

		Payment payment = payments.charge(booking, request);
		booking.setStatus(BookingStatus.PAID);
		booking.setPaidAt(now);
		booking.setTicketCode(UUID.randomUUID().toString());
		return toView(booking, lang, payment);
	}

	@Transactional
	public BookingView refund(long userId, long bookingId, String lang) {
		Booking booking = lockOwned(userId, bookingId);
		Instant now = clock.instant();
		if (!isRefundable(booking, now)) {
			throw new ApiException(ErrorCode.BOOKING_NOT_REFUNDABLE, "This ticket can no longer be refunded");
		}
		Payment refund = payments.refund(booking);
		booking.setStatus(BookingStatus.REFUNDED);
		booking.setRefundedAt(now);
		booking.releaseSeats();
		return toView(booking, lang, refund);
	}

	private Booking lockOwned(long userId, long bookingId) {
		Booking booking = bookings.findByIdForUpdate(bookingId).orElseThrow(() -> ApiException.notFound("Booking"));
		// someone elses booking -> pretend it doesnt exist
		if (!booking.getUser().getId().equals(userId)) {
			throw ApiException.notFound("Booking");
		}
		return booking;
	}

	private boolean isRefundable(Booking booking, Instant now) {
		return booking.getStatus() == BookingStatus.PAID && booking.getCheckedInAt() == null
				&& !now.plus(props.booking().refundDeadline()).isAfter(booking.getScreening().getStartsAt());
	}

	private BookingView toView(Booking booking, String lang, Payment payment) {
		Instant now = clock.instant();
		Screening s = booking.getScreening();
		BookingStatus status = booking.getStatus() == BookingStatus.PENDING && !booking.getExpiresAt().isAfter(now)
				? BookingStatus.EXPIRED : booking.getStatus();

		List<BookedSeat> seatViews = booking.getSeats().stream()
			.map(bs -> new BookedSeat(bs.getSeat().getId(), bs.getSeat().getRowNo(), bs.getSeat().getSeatNo(),
					bs.getSeat().getType(), bs.getPriceCents()))
			.sorted(Comparator.comparingInt(BookedSeat::rowNo).thenComparingInt(BookedSeat::seatNo))
			.toList();

		var screening = new BookingScreening(s.getId(), s.getStartsAt(), s.getFormat(), s.getLanguage(),
				s.subtitleList(), MovieBrief.of(s.getMovie(), lang), CinemaDto.from(s.getHall().getCinema()),
				s.getHall().getName());

		return new BookingView(booking.getId(), status, screening, seatViews, booking.getTotalCents(),
				booking.getExpiresAt(), booking.getTicketCode(), booking.getCreatedAt(), booking.getPaidAt(),
				booking.getRefundedAt(), booking.getCheckedInAt(), isRefundable(booking, now),
				payment == null ? null : payment.getCardBrand(), payment == null ? null : payment.getCardLast4());
	}

}
