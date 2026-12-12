package ee.cinema.movie;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import ee.cinema.booking.BookingSeatRepository;
import ee.cinema.cinema.Cinema;
import ee.cinema.cinema.CinemaDto;
import ee.cinema.cinema.SeatRepository;
import ee.cinema.common.ApiException;
import ee.cinema.common.Zones;
import ee.cinema.movie.MovieDtos.CinemaScreenings;
import ee.cinema.movie.MovieDtos.DayCount;
import ee.cinema.movie.MovieDtos.MovieCard;
import ee.cinema.movie.MovieDtos.MovieDetails;
import ee.cinema.movie.MovieDtos.ScreeningBrief;
import ee.cinema.movie.MovieDtos.SearchHit;
import ee.cinema.movie.MovieDtos.Showtime;
import ee.cinema.screening.Screening;
import ee.cinema.screening.ScreeningFormat;
import ee.cinema.screening.ScreeningRepository;

@Service
@RequiredArgsConstructor
public class MovieService {

	private static final int SHOWTIMES_ON_CARD = 8;

	private static final int DAYS_AHEAD = 14;

	private static final int SEARCH_LIMIT = 6;

	private final MovieRepository movies;

	private final ScreeningRepository screenings;

	private final SeatRepository seats;

	private final BookingSeatRepository bookingSeats;

	private final Clock clock;

	public record Filter(LocalDate date, Long cinemaId, Genre genre, String language, ScreeningFormat format,
			String query) {
	}

	@Transactional(readOnly = true)
	public List<MovieCard> showing(Filter filter, String lang) {
		LocalDate date = filter.date() != null ? filter.date() : Zones.today(clock);
		Instant from = max(Zones.startOfDay(date), clock.instant());
		Instant to = Zones.startOfDay(date.plusDays(1));
		if (!from.isBefore(to)) {
			return List.of();
		}

		Map<Movie, List<Screening>> byMovie = new LinkedHashMap<>();
		for (Screening s : screenings.search(from, to, filter.cinemaId(), filter.language(), filter.format())) {
			byMovie.computeIfAbsent(s.getMovie(), m -> new ArrayList<>()).add(s);
		}

		// genre + text search are done in java, there are like 15 movies a day, no point overcomplicating the sql
		String q = filter.query() == null ? "" : filter.query().trim().toLowerCase(Locale.ROOT);
		return byMovie.entrySet().stream()
			.filter(e -> filter.genre() == null || e.getKey().getGenres().contains(filter.genre()))
			.filter(e -> q.isEmpty() || matches(e.getKey(), q))
			.map(e -> toCard(e.getKey(), e.getValue(), lang))
			.sorted(Comparator.comparing(MovieCard::title, String.CASE_INSENSITIVE_ORDER))
			.toList();
	}

	@Transactional(readOnly = true)
	public MovieDetails details(long id, String lang) {
		Movie movie = movies.findById(id).filter(Movie::isActive).orElseThrow(() -> ApiException.notFound("Movie"));
		MovieText text = movie.text(lang);
		return new MovieDetails(movie.getId(), text.getTitle(), movie.getOriginalTitle(), text.getDescription(),
				movie.getDurationMin(), movie.getAgeRating(), movie.getReleaseDate(), movie.getPosterUrl(),
				movie.getTrailerUrl(), movie.getOriginalLanguage(), movie.sortedGenres(), movie.getImdbId(),
				movie.getImdbRating(), movie.getDirector(), movie.getCastNames(), movie.getAccentColor());
	}

	@Transactional(readOnly = true)
	public List<DayCount> days(long movieId, Long cinemaId) {
		if (!movies.existsById(movieId)) {
			throw ApiException.notFound("Movie");
		}
		LocalDate today = Zones.today(clock);
		Map<LocalDate, Integer> counts = new HashMap<>();
		// from now, not from midnight: screenings that already started dont count
		for (Screening s : screenings.findForMovie(movieId, clock.instant(),
				Zones.startOfDay(today.plusDays(DAYS_AHEAD)), cinemaId)) {
			counts.merge(s.getStartsAt().atZone(Zones.TALLINN).toLocalDate(), 1, Integer::sum);
		}
		return today.datesUntil(today.plusDays(DAYS_AHEAD))
			.map(d -> new DayCount(d, counts.getOrDefault(d, 0)))
			.toList();
	}

	@Transactional(readOnly = true)
	public List<SearchHit> search(String query, String lang) {
		String q = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
		if (q.isEmpty()) {
			return List.of();
		}
		// the next screening of every film in the coming two weeks. screenings come sorted by time,
		// so the first one we see per film is its next one
		LocalDate today = Zones.today(clock);
		Map<Movie, Instant> next = new LinkedHashMap<>();
		for (Screening s : screenings.search(clock.instant(), Zones.startOfDay(today.plusDays(DAYS_AHEAD)), null, null,
				null)) {
			next.putIfAbsent(s.getMovie(), s.getStartsAt());
		}
		// titles that start with what you typed go first, then whatever plays sooner
		Comparator<Map.Entry<Movie, Instant>> order = Comparator
			.comparing((Map.Entry<Movie, Instant> e) -> !startsWith(e.getKey(), q))
			.thenComparing(Map.Entry::getValue);
		return next.entrySet().stream()
			.filter(e -> matches(e.getKey(), q))
			.sorted(order)
			.limit(SEARCH_LIMIT)
			.map(e -> {
				Movie m = e.getKey();
				Integer year = m.getReleaseDate() == null ? null : m.getReleaseDate().getYear();
				return new SearchHit(m.getId(), m.text(lang).getTitle(), m.getOriginalTitle(), m.getPosterUrl(), year,
						m.getImdbRating(), m.getAgeRating(), e.getValue());
			})
			.toList();
	}

	@Transactional(readOnly = true)
	public List<CinemaScreenings> screeningsOf(long movieId, LocalDate date, Long cinemaId) {
		if (!movies.existsById(movieId)) {
			throw ApiException.notFound("Movie");
		}
		LocalDate day = date != null ? date : Zones.today(clock);
		Instant from = max(Zones.startOfDay(day), clock.instant());
		Instant to = Zones.startOfDay(day.plusDays(1));
		if (!from.isBefore(to)) {
			return List.of();
		}

		List<Screening> list = screenings.findForMovie(movieId, from, to, cinemaId);
		if (list.isEmpty()) {
			return List.of();
		}
		// two grouped queries for the whole day instead of one per screening
		Map<Long, SeatCount> hallSeats = seatCounts(
				seats.seatsPerHall(list.stream().map(s -> s.getHall().getId()).distinct().toList()));
		Map<Long, SeatCount> taken = seatCounts(
				bookingSeats.countTaken(list.stream().map(Screening::getId).toList(), clock.instant()));

		Map<Cinema, List<ScreeningBrief>> byCinema = new LinkedHashMap<>();
		for (Screening s : list) {
			SeatCount hall = hallSeats.getOrDefault(s.getHall().getId(), SeatCount.NONE);
			SeatCount used = taken.getOrDefault(s.getId(), SeatCount.NONE);
			byCinema.computeIfAbsent(s.getHall().getCinema(), c -> new ArrayList<>())
				.add(new ScreeningBrief(s.getId(), s.getStartsAt(), s.getFormat(), s.getLanguage(), s.subtitleList(),
						s.getHall().getName(), s.getBasePriceCents(), (int) hall.all(),
						(int) Math.max(0, hall.all() - used.all()), (int) Math.max(0, hall.vip() - used.vip())));
		}
		return byCinema.entrySet().stream()
			.map(e -> new CinemaScreenings(CinemaDto.from(e.getKey()), e.getValue()))
			.toList();
	}

	private record SeatCount(long all, long vip) {

		static final SeatCount NONE = new SeatCount(0, 0);

	}

	// rows of [id, all, vip] from the grouped seat queries
	private static Map<Long, SeatCount> seatCounts(List<Object[]> rows) {
		Map<Long, SeatCount> result = new HashMap<>();
		for (Object[] row : rows) {
			result.put((Long) row[0], new SeatCount(((Number) row[1]).longValue(), ((Number) row[2]).longValue()));
		}
		return result;
	}

	private static MovieCard toCard(Movie movie, List<Screening> list, String lang) {
		List<Showtime> showtimes = list.stream()
			.limit(SHOWTIMES_ON_CARD)
			.map(s -> new Showtime(s.getId(), s.getStartsAt(), s.getHall().getCinema().getName(), s.getFormat()))
			.toList();
		return new MovieCard(movie.getId(), movie.text(lang).getTitle(), movie.getOriginalTitle(),
				movie.getPosterUrl(), movie.getDurationMin(), movie.getAgeRating(), movie.sortedGenres(), list.size(),
				showtimes, movie.getImdbRating(), movie.getAccentColor());
	}

	private static boolean matches(Movie movie, String q) {
		if (movie.getOriginalTitle().toLowerCase(Locale.ROOT).contains(q)) {
			return true;
		}
		return movie.getTranslations().values().stream()
			.anyMatch(t -> t.getTitle().toLowerCase(Locale.ROOT).contains(q));
	}

	private static boolean startsWith(Movie movie, String q) {
		if (movie.getOriginalTitle().toLowerCase(Locale.ROOT).startsWith(q)) {
			return true;
		}
		return movie.getTranslations().values().stream()
			.anyMatch(t -> t.getTitle().toLowerCase(Locale.ROOT).startsWith(q));
	}

	private static Instant max(Instant a, Instant b) {
		return a.isAfter(b) ? a : b;
	}

}
