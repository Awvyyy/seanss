package ee.cinema.omdb;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import ee.cinema.movie.Genre;

// turns OMDb's all-strings json into our types. no network here, so its easy to test
public final class OmdbMapper {

	private static final DateTimeFormatter RELEASED = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

	private static final Map<String, Genre> GENRES = Map.ofEntries(Map.entry("Action", Genre.ACTION),
			Map.entry("Adventure", Genre.ADVENTURE), Map.entry("Animation", Genre.ANIMATION),
			Map.entry("Comedy", Genre.COMEDY), Map.entry("Crime", Genre.CRIME),
			Map.entry("Documentary", Genre.DOCUMENTARY), Map.entry("Drama", Genre.DRAMA),
			Map.entry("Family", Genre.FAMILY), Map.entry("Fantasy", Genre.FANTASY), Map.entry("History", Genre.HISTORY),
			Map.entry("Horror", Genre.HORROR), Map.entry("Music", Genre.MUSIC), Map.entry("Musical", Genre.MUSIC),
			Map.entry("Mystery", Genre.MYSTERY), Map.entry("Romance", Genre.ROMANCE), Map.entry("Sci-Fi", Genre.SCI_FI),
			Map.entry("Thriller", Genre.THRILLER));

	private static final Map<String, String> LANGUAGES = Map.ofEntries(Map.entry("English", "en"),
			Map.entry("Estonian", "et"), Map.entry("Russian", "ru"), Map.entry("Finnish", "fi"),
			Map.entry("French", "fr"), Map.entry("German", "de"), Map.entry("Spanish", "es"),
			Map.entry("Italian", "it"), Map.entry("Swedish", "sv"), Map.entry("Norwegian", "no"),
			Map.entry("Danish", "da"), Map.entry("Polish", "pl"), Map.entry("Japanese", "ja"),
			Map.entry("Korean", "ko"), Map.entry("Mandarin", "zh"), Map.entry("Chinese", "zh"),
			Map.entry("Hindi", "hi"), Map.entry("Ukrainian", "uk"));

	private OmdbMapper() {
	}

	public static OmdbMovie toMovie(Map<String, ?> json) {
		String rated = value(json, "Rated");
		return new OmdbMovie(value(json, "imdbID"), value(json, "Title"), value(json, "Plot"),
				minutes(value(json, "Runtime")), ageRating(rated), rated, released(value(json, "Released")),
				poster(value(json, "Poster")), language(value(json, "Language")), genres(value(json, "Genre")),
				rating(value(json, "imdbRating")), value(json, "Director"), value(json, "Actors"));
	}

	// OMDb only has US ratings. this is our best guess at the Estonian one, the admin can always fix it
	static String ageRating(String rated) {
		if (rated == null) {
			return "MS-12";
		}
		return switch (rated.toUpperCase(Locale.ROOT)) {
			case "G", "TV-G", "TV-Y", "TV-Y7" -> "PERE";
			case "PG", "TV-PG" -> "MS-6";
			case "PG-13", "TV-14" -> "MS-12";
			case "R", "TV-MA" -> "K-16";
			case "NC-17", "X" -> "K-18";
			default -> "MS-12";
		};
	}

	// "_V1_QL75_UX380_CR0,0,380,562_.jpg" -> "_V1_SX600.jpg", amazon serves any width we ask for
	static String poster(String url) {
		if (url == null) {
			return null;
		}
		return url.contains("._V1_") ? url.replaceFirst("\\._V1_.*$", "._V1_SX600.jpg") : url;
	}

	static Integer minutes(String runtime) {
		if (runtime == null) {
			return null;
		}
		String digits = runtime.replaceAll("\\D.*$", "");
		return digits.isEmpty() ? null : Integer.valueOf(digits);
	}

	static LocalDate released(String released) {
		if (released == null) {
			return null;
		}
		try {
			return LocalDate.parse(released, RELEASED);
		}
		catch (DateTimeParseException e) {
			return null;
		}
	}

	// first listed language is the original one. unknown ones fall back to english
	static String language(String languages) {
		if (languages == null) {
			return "en";
		}
		return LANGUAGES.getOrDefault(languages.split(",")[0].trim(), "en");
	}

	static Set<Genre> genres(String genres) {
		Set<Genre> out = EnumSet.noneOf(Genre.class);
		if (genres != null) {
			Arrays.stream(genres.split(",")).map(String::trim).map(GENRES::get).filter(g -> g != null).forEach(out::add);
		}
		return out;
	}

	static BigDecimal rating(String rating) {
		try {
			return rating == null ? null : new BigDecimal(rating);
		}
		catch (NumberFormatException e) {
			return null;
		}
	}

	private static String value(Map<String, ?> json, String key) {
		if (!(json.get(key) instanceof String v) || v.isBlank() || v.equals("N/A")) {
			return null;
		}
		// OMDb html-escapes some names (Jack O&apos;Connell)
		return v.replace("&apos;", "'").replace("&quot;", "\"").replace("&amp;", "&").trim();
	}

}
