package ee.cinema.movie;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

import lombok.RequiredArgsConstructor;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import ee.cinema.common.Languages;
import ee.cinema.movie.MovieDtos.CinemaScreenings;
import ee.cinema.movie.MovieDtos.DayCount;
import ee.cinema.movie.MovieDtos.MovieCard;
import ee.cinema.movie.MovieDtos.MovieDetails;
import ee.cinema.movie.MovieDtos.SearchHit;
import ee.cinema.screening.ScreeningFormat;

@RestController
@RequestMapping("/api/movies")
@RequiredArgsConstructor
public class MovieController {

	private final MovieService movieService;

	@GetMapping
	public List<MovieCard> showing(
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
			@RequestParam(required = false) Long cinemaId,
			@RequestParam(required = false) Genre genre,
			@RequestParam(required = false) String language,
			@RequestParam(required = false) ScreeningFormat format,
			@RequestParam(required = false) String q,
			Locale locale) {
		var filter = new MovieService.Filter(date, cinemaId, genre, blankToNull(language), format, q);
		return movieService.showing(filter, Languages.resolve(locale));
	}

	// header live search, every film with a screening in the next two weeks
	@GetMapping("/search")
	public List<SearchHit> search(@RequestParam String q, Locale locale) {
		return movieService.search(q, Languages.resolve(locale));
	}

	@GetMapping("/{id}")
	public MovieDetails details(@PathVariable long id, Locale locale) {
		return movieService.details(id, Languages.resolve(locale));
	}

	@GetMapping("/{id}/days")
	public List<DayCount> days(@PathVariable long id, @RequestParam(required = false) Long cinemaId) {
		return movieService.days(id, cinemaId);
	}

	@GetMapping("/{id}/screenings")
	public List<CinemaScreenings> screenings(@PathVariable long id,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
			@RequestParam(required = false) Long cinemaId) {
		return movieService.screeningsOf(id, date, cinemaId);
	}

	private static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s;
	}

}
