package ee.cinema.staff;

import java.time.Instant;
import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import ee.cinema.booking.BookingDtos.BookedSeat;
import ee.cinema.booking.BookingStatus;
import ee.cinema.screening.ScreeningFormat;

public final class TicketCheck {

	private TicketCheck() {
	}

	// code = whatever the scanner read: the QR text, the bare uuid or the 8 characters printed under the QR.
	// cinemaId = where the door is, optional
	public record Request(@NotBlank @Size(max = 200) String code, Long cinemaId) {
	}

	// in the order they are checked. only ADMIT lets the person in
	public enum Result {
		ADMIT, NOT_FOUND, NOT_VALID, ALREADY_USED, WRONG_CINEMA, ENDED, TOO_EARLY
	}

	public record Ticket(Long bookingId, String shortCode, BookingStatus status, String holderName, String movieTitle,
			String ageRating, ScreeningFormat format, Instant startsAt, Instant endsAt, Long cinemaId, String cinemaName,
			String hallName, List<BookedSeat> seats, Instant checkedInAt) {
	}

	public record Response(Result result, Ticket ticket) {
	}

}
