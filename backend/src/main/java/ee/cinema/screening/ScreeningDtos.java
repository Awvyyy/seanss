package ee.cinema.screening;

import java.time.Instant;
import java.util.List;

import ee.cinema.cinema.CinemaDto;
import ee.cinema.cinema.SeatType;
import ee.cinema.movie.MovieDtos.MovieBrief;

public final class ScreeningDtos {

	private ScreeningDtos() {
	}

	public record ScreeningDetails(Long id, Instant startsAt, Instant endsAt, ScreeningFormat format, String language,
			List<String> subtitles, int basePriceCents, MovieBrief movie, CinemaDto cinema, String hallName,
			boolean bookingOpen) {
	}

	public enum SeatStatus {
		FREE, HELD, SOLD, MINE
	}

	public record SeatView(Long id, int seatNo, SeatType type, int priceCents, SeatStatus status) {
	}

	public record SeatRow(int rowNo, List<SeatView> seats) {
	}

	public record SeatMap(Long screeningId, boolean bookingOpen, int maxSeats, List<SeatRow> rows) {
	}

}
