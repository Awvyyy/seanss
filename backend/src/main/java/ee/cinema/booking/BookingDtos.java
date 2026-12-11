package ee.cinema.booking;

import java.time.Instant;
import java.util.List;

import jakarta.validation.constraints.NotNull;

import ee.cinema.cinema.CinemaDto;
import ee.cinema.cinema.SeatType;
import ee.cinema.movie.MovieDtos.MovieBrief;
import ee.cinema.screening.ScreeningFormat;

public final class BookingDtos {

	private BookingDtos() {
	}

	public record CreateBookingRequest(@NotNull Long screeningId, @NotNull List<Long> seatIds) {
	}

	public record BookedSeat(Long seatId, int rowNo, int seatNo, SeatType type, int priceCents) {
	}

	public record BookingScreening(Long id, Instant startsAt, ScreeningFormat format, String language,
			List<String> subtitles, MovieBrief movie, CinemaDto cinema, String hallName) {
	}

	public record BookingView(Long id, BookingStatus status, BookingScreening screening, List<BookedSeat> seats,
			int totalCents, Instant expiresAt, String ticketCode, Instant createdAt, Instant paidAt,
			Instant refundedAt, Instant checkedInAt, boolean refundable, String cardBrand, String cardLast4) {
	}

}
