package ee.cinema.omdb;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import ee.cinema.movie.Genre;

class OmdbMapperTest {

	// trimmed real answer for Sinners, Ratings is an array in the real thing so it stays one here
	private static final Map<String, Object> SINNERS = Map.ofEntries(Map.entry("Title", "Sinners"),
			Map.entry("Year", "2025"), Map.entry("Rated", "R"), Map.entry("Released", "18 Apr 2025"),
			Map.entry("Runtime", "137 min"), Map.entry("Genre", "Horror, Biography"),
			Map.entry("Director", "Ryan Coogler"),
			Map.entry("Actors", "Michael B. Jordan, Jack O&apos;Connell, Hailee Steinfeld"),
			Map.entry("Plot", "Twin brothers return to their hometown."), Map.entry("Language", "English, Chinese"),
			Map.entry("Poster", "https://m.media-amazon.com/images/M/abc@._V1_QL75_UX380_CR0,0,380,562_.jpg"),
			Map.entry("Ratings", List.of(Map.of("Source", "Internet Movie Database", "Value", "7.5/10"))),
			Map.entry("imdbRating", "7.5"), Map.entry("imdbID", "tt31193180"), Map.entry("Response", "True"));

	@Test
	void realAnswerMapsOntoTheMovieForm() {
		OmdbMovie movie = OmdbMapper.toMovie(SINNERS);

		assertThat(movie.imdbId()).isEqualTo("tt31193180");
		assertThat(movie.originalTitle()).isEqualTo("Sinners");
		assertThat(movie.durationMin()).isEqualTo(137);
		assertThat(movie.releaseDate()).isEqualTo(LocalDate.of(2025, 4, 18));
		assertThat(movie.ageRating()).isEqualTo("K-16");
		assertThat(movie.usRating()).isEqualTo("R");
		// Biography isnt one of our genres, it just gets dropped
		assertThat(movie.genres()).containsExactly(Genre.HORROR);
		assertThat(movie.originalLanguage()).isEqualTo("en");
		assertThat(movie.imdbRating()).isEqualByComparingTo("7.5");
		assertThat(movie.castNames()).isEqualTo("Michael B. Jordan, Jack O'Connell, Hailee Steinfeld");
		assertThat(movie.posterUrl()).isEqualTo("https://m.media-amazon.com/images/M/abc@._V1_SX600.jpg");
	}

	@Test
	void notApplicableBecomesNull() {
		OmdbMovie movie = OmdbMapper.toMovie(Map.of("Title", "Dune: Part Three", "Runtime", "N/A", "Rated", "N/A",
				"imdbRating", "N/A", "Poster", "N/A", "Released", "N/A"));

		assertThat(movie.durationMin()).isNull();
		assertThat(movie.imdbRating()).isNull();
		assertThat(movie.posterUrl()).isNull();
		assertThat(movie.releaseDate()).isNull();
		// no rating yet -> safe middle ground, admin decides
		assertThat(movie.ageRating()).isEqualTo("MS-12");
	}

	@Test
	void usRatingsTurnIntoEstonianOnes() {
		assertThat(OmdbMapper.ageRating("G")).isEqualTo("PERE");
		assertThat(OmdbMapper.ageRating("PG")).isEqualTo("MS-6");
		assertThat(OmdbMapper.ageRating("PG-13")).isEqualTo("MS-12");
		assertThat(OmdbMapper.ageRating("R")).isEqualTo("K-16");
		assertThat(OmdbMapper.ageRating("NC-17")).isEqualTo("K-18");
	}

	@Test
	void languagesAndGenres() {
		assertThat(OmdbMapper.language("Estonian, Russian")).isEqualTo("et");
		assertThat(OmdbMapper.language("Klingon")).isEqualTo("en");
		assertThat(OmdbMapper.genres("Sci-Fi, Musical, Sport")).containsExactlyInAnyOrder(Genre.SCI_FI, Genre.MUSIC);
	}

}
