package ee.cinema.admin;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import ee.cinema.admin.AdminDtos.MovieForm;
import ee.cinema.admin.AdminDtos.MovieTextForm;
import ee.cinema.admin.AdminDtos.MovieView;
import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.common.Languages;
import ee.cinema.movie.AgeRatings;
import ee.cinema.movie.Movie;
import ee.cinema.movie.MovieRepository;
import ee.cinema.movie.MovieText;
import ee.cinema.movie.PosterColors;
import ee.cinema.screening.ScreeningRepository;

@Service
@RequiredArgsConstructor
public class AdminMovieService {

	private final MovieRepository movies;

	private final ScreeningRepository screenings;

	private final PosterColors posterColors;

	@Transactional(readOnly = true)
	public List<MovieView> list() {
		return movies.findAllByOrderByIdDesc().stream().map(this::toView).toList();
	}

	@Transactional(readOnly = true)
	public MovieView get(long id) {
		return toView(find(id));
	}

	@Transactional
	public MovieView create(MovieForm form) {
		Movie movie = new Movie();
		apply(movie, form);
		movies.saveAndFlush(movie);
		return toView(movie);
	}

	@Transactional
	public MovieView update(long id, MovieForm form) {
		Movie movie = find(id);
		apply(movie, form);
		movies.saveAndFlush(movie);
		return toView(movie);
	}

	@Transactional
	public void delete(long id) {
		Movie movie = find(id);
		if (screenings.countByMovieId(id) > 0) {
			throw new ApiException(ErrorCode.MOVIE_HAS_SCREENINGS,
					"Movie has screenings, deactivate it instead of deleting");
		}
		movies.delete(movie);
	}

	private Movie find(long id) {
		return movies.findById(id).orElseThrow(() -> ApiException.notFound("Movie"));
	}

	private void apply(Movie movie, MovieForm form) {
		if (!AgeRatings.ALL.contains(form.ageRating())) {
			throw ApiException.validation("Unknown age rating " + form.ageRating());
		}
		if (!form.translations().containsKey(Languages.FALLBACK)) {
			throw ApiException.validation("English translation is required");
		}
		if (!Languages.SUPPORTED.containsAll(form.translations().keySet())) {
			throw ApiException.validation("Only et, en, ru translations are supported");
		}

		movie.setOriginalTitle(form.originalTitle().trim());
		movie.setDurationMin(form.durationMin());
		movie.setAgeRating(form.ageRating());
		movie.setReleaseDate(form.releaseDate());
		String poster = blankToNull(form.posterUrl());
		// only re-download the poster when it actually changed
		if (!Objects.equals(poster, movie.getPosterUrl()) || movie.getAccentColor() == null) {
			movie.setAccentColor(posterColors.accentOf(poster));
		}
		movie.setPosterUrl(poster);
		movie.setTrailerUrl(blankToNull(form.trailerUrl()));
		movie.setOriginalLanguage(form.originalLanguage());
		movie.setActive(form.active());
		movie.setImdbId(blankToNull(form.imdbId()));
		movie.setImdbRating(form.imdbRating());
		movie.setDirector(blankToNull(form.director()));
		movie.setCastNames(blankToNull(form.castNames()));
		movie.setGenres(new HashSet<>(form.genres()));

		// clear + putAll instead of a new map so hibernate updates rows instead of recreating the collection
		movie.getTranslations().clear();
		form.translations().forEach((lang, text) -> movie.getTranslations()
			.put(lang, new MovieText(text.title().trim(), text.description().trim())));
	}

	private MovieView toView(Movie movie) {
		Map<String, MovieTextForm> translations = new TreeMap<>();
		movie.getTranslations()
			.forEach((lang, text) -> translations.put(lang, new MovieTextForm(text.getTitle(), text.getDescription())));
		long screeningCount = movie.getId() == null ? 0 : screenings.countByMovieId(movie.getId());
		return new MovieView(movie.getId(), movie.getOriginalTitle(), movie.getDurationMin(), movie.getAgeRating(),
				movie.getReleaseDate(), movie.getPosterUrl(), movie.getTrailerUrl(), movie.getOriginalLanguage(),
				movie.isActive(), movie.sortedGenres(), translations, movie.getImdbId(), movie.getImdbRating(),
				movie.getDirector(), movie.getCastNames(), movie.getAccentColor(), screeningCount);
	}

	private static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

}
