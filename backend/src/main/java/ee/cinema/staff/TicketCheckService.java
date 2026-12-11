package ee.cinema.staff;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import ee.cinema.booking.Booking;
import ee.cinema.booking.BookingDtos.BookedSeat;
import ee.cinema.booking.BookingRepository;
import ee.cinema.booking.BookingStatus;
import ee.cinema.screening.Screening;
import ee.cinema.staff.TicketCheck.Response;
import ee.cinema.staff.TicketCheck.Result;
import ee.cinema.staff.TicketCheck.Ticket;

@Service
@RequiredArgsConstructor
public class TicketCheckService {

	// doors open an hour before, late comers get in until the film ends
	static final Duration DOORS_OPEN = Duration.ofHours(1);

	private static final String QR_PREFIX = "cinema-ticket:";

	private static final Pattern UUID = Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

	private static final Pattern SHORT_CODE = Pattern.compile("[0-9a-f]{8}");

	private final BookingRepository bookings;

	private final Clock clock;

	@Transactional
	public Response check(String rawCode, Long cinemaId, long staffId, String lang) {
		Instant now = clock.instant();
		Optional<Long> found = find(rawCode, now);
		if (found.isEmpty()) {
			return new Response(Result.NOT_FOUND, null);
		}
		// locked, so two doors scanning the same screenshot at once dont both say "come in"
		Booking b = bookings.findByIdForUpdate(found.get()).orElseThrow();
		Screening s = b.getScreening();

		Result result;
		if (b.getStatus() != BookingStatus.PAID) {
			result = Result.NOT_VALID;
		}
		else if (b.getCheckedInAt() != null) {
			result = Result.ALREADY_USED;
		}
		else if (cinemaId != null && !cinemaId.equals(s.getHall().getCinema().getId())) {
			result = Result.WRONG_CINEMA;
		}
		else if (!now.isBefore(s.getEndsAt())) {
			result = Result.ENDED;
		}
		else if (now.isBefore(s.getStartsAt().minus(DOORS_OPEN))) {
			result = Result.TOO_EARLY;
		}
		else {
			b.setCheckedInAt(now);
			b.setCheckedInBy(staffId);
			result = Result.ADMIT;
		}
		return new Response(result, toTicket(b, lang));
	}

	private Optional<Long> find(String rawCode, Instant now) {
		String code = rawCode.trim().toLowerCase(Locale.ROOT);
		if (code.startsWith(QR_PREFIX)) {
			code = code.substring(QR_PREFIX.length()).trim();
		}
		if (UUID.matcher(code).matches()) {
			return bookings.findIdByTicketCode(code);
		}
		if (SHORT_CODE.matcher(code).matches()) {
			// 8 hex chars can repeat over the years, the one playing closest to now is the one at the door
			return bookings.findByTicketCodePrefix(code + "%").stream()
				.min(Comparator.comparing(b -> Duration.between(now, b.getScreening().getStartsAt()).abs()))
				.map(Booking::getId);
		}
		return Optional.empty();
	}

	private static Ticket toTicket(Booking b, String lang) {
		Screening s = b.getScreening();
		var seats = b.getSeats().stream()
			.map(bs -> new BookedSeat(bs.getSeat().getId(), bs.getSeat().getRowNo(), bs.getSeat().getSeatNo(),
					bs.getSeat().getType(), bs.getPriceCents()))
			.sorted(Comparator.comparingInt(BookedSeat::rowNo).thenComparingInt(BookedSeat::seatNo))
			.toList();
		String shortCode = b.getTicketCode() == null ? null : b.getTicketCode().substring(0, 8).toUpperCase(Locale.ROOT);
		var cinema = s.getHall().getCinema();
		return new Ticket(b.getId(), shortCode, b.getStatus(), b.getUser().getFullName(),
				s.getMovie().text(lang).getTitle(), s.getMovie().getAgeRating(), s.getFormat(), s.getStartsAt(),
				s.getEndsAt(), cinema.getId(), cinema.getName(), s.getHall().getName(), seats, b.getCheckedInAt());
	}

}
