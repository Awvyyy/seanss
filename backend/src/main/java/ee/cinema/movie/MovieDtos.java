package ee.cinema.movie;

import java.math.BigDecimal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import ee.cinema.cinema.CinemaDto;
import ee.cinema.screening.ScreeningFormat;

public final class MovieDtos {

	private MovieDtos() {
	}

	public record MovieBrief(Long id, String title, String posterUrl, String ageRating, int durationMin,
			String accentColor) {

		public static MovieBrief of(Movie movie, String lang) {
			return new MovieBrief(movie.getId(), movie.text(lang).getTitle(), movie.getPosterUrl(), movie.getAgeRating(),
					movie.getDurationMin(), movie.getAccentColor());
		}

	}

	public record Showtime(Long screeningId, Instant startsAt, String cinemaName, ScreeningFormat format) {
	}

	public record MovieCard(Long id, String title, String originalTitle, String posterUrl, int durationMin,
			String ageRating, List<Genre> genres, int screeningCount, List<Showtime> showtimes, BigDecimal imdbRating,
			String accentColor) {
	}

	public record MovieDetails(Long id, String title, String originalTitle, String description, int durationMin,
			String ageRating, LocalDate releaseDate, String posterUrl, String trailerUrl, String originalLanguage,
			List<Genre> genres, String imdbId, BigDecimal imdbRating, String director, String cast, String accentColor) {
	}

	public record ScreeningBrief(Long id, Instant startsAt, ScreeningFormat format, String language,
			List<String> subtitles, String hallName, int basePriceCents, int seatsTotal, int seatsFree, int vipFree) {
	}

	public record CinemaScreenings(CinemaDto cinema, List<ScreeningBrief> screenings) {
	}

	// how many screenings a film still has on each of the next days, so the day picker can show it
	public record DayCount(LocalDate date, int screenings) {
	}

	// one line in the header live search: enough to recognise the film and see when it plays next
	public record SearchHit(Long id, String title, String originalTitle, String posterUrl, Integer year,
			BigDecimal imdbRating, String ageRating, Instant nextScreening) {
	}

}
