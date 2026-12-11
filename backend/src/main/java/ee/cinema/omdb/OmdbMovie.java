package ee.cinema.omdb;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;

import ee.cinema.movie.Genre;

// what OMDb knows about a film, shaped like the admin movie form so the ui can drop it straight in.
// anything OMDb answers with "N/A" comes back as null
public record OmdbMovie(String imdbId, String originalTitle, String plot, Integer durationMin, String ageRating,
		String usRating, LocalDate releaseDate, String posterUrl, String originalLanguage, Set<Genre> genres,
		BigDecimal imdbRating, String director, String castNames) {
}
