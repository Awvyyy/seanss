package ee.cinema.seed;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

import ee.cinema.common.Zones;

// plans one day of the demo schedule. no db in here, so the test can check the plan directly.
// every hall plays back to back from the morning: film, cleaning break, next film. a hall that gets free
// always takes the film with the fewest screenings that day so far, so they all end up with about the same
// number (4-5 with 16 films and 14 halls)
final class DayPlanner {

	// staggered a bit per hall so the cinemas dont all start at 10:00 sharp
	static final LocalTime OPENS = LocalTime.of(10, 0);

	static final LocalTime LAST_START = LocalTime.of(22, 45);

	// a 3h film cant start at 22:45, nobody wants to leave at 2am
	static final LocalTime LATEST_END = LocalTime.of(1, 0);

	// the same film doesnt start twice in one cinema within this window, unless there is nothing else
	static final Duration SAME_CINEMA_GAP = Duration.ofHours(3);

	record Film(long id, int minutes) {
	}

	record Screen(int index, long cinemaId) {
	}

	record Show(Screen screen, Film film, Instant start) {

		Instant end() {
			return start.plus(Duration.ofMinutes(film.minutes()));
		}

	}

	private record FreeAt(Screen screen, Instant next) {
	}

	private DayPlanner() {
	}

	// alreadyToday = screenings per film that exist that day already (admin added, booked ones), they count too
	static List<Show> plan(LocalDate date, List<Film> films, List<Screen> screens, Map<Long, Integer> alreadyToday,
			Duration cleaning) {
		List<Show> shows = new ArrayList<>();
		if (films.isEmpty()) {
			return shows;
		}
		Instant lastStart = at(date, LAST_START);
		Instant latestEnd = at(date.plusDays(1), LATEST_END);
		Map<Long, Integer> count = new HashMap<>(alreadyToday);
		Map<String, Instant> lastInCinema = new HashMap<>();

		PriorityQueue<FreeAt> free = new PriorityQueue<>(
				Comparator.comparing(FreeAt::next).thenComparing(c -> c.screen().index()));
		for (Screen screen : screens) {
			free.add(new FreeAt(screen, at(date, OPENS.plusMinutes(15L * (screen.index() % 5)))));
		}

		while (!free.isEmpty()) {
			FreeAt hall = free.poll();
			if (hall.next().isAfter(lastStart)) {
				continue;
			}
			Film film = pick(date, films, count, lastInCinema, hall, latestEnd);
			if (film == null) {
				// nothing short enough for this late, the hall is done for the day
				continue;
			}
			Show show = new Show(hall.screen(), film, hall.next());
			shows.add(show);
			count.merge(film.id(), 1, Integer::sum);
			lastInCinema.put(key(hall.screen(), film), show.start());
			free.add(new FreeAt(hall.screen(), roundUp(show.end().plus(cleaning))));
		}
		return shows;
	}

	// fewest screenings today wins. ties go round the list from a different spot per day and hall,
	// so the same film isnt always first. repeating a film in the same cinema is the last resort
	private static Film pick(LocalDate date, List<Film> films, Map<Long, Integer> count,
			Map<String, Instant> lastInCinema, FreeAt hall, Instant latestEnd) {
		int offset = (int) Math.floorMod(date.toEpochDay() * 5 + hall.screen().index() * 3L, films.size());
		Film best = null;
		int bestScore = Integer.MAX_VALUE;
		for (int i = 0; i < films.size(); i++) {
			Film film = films.get((offset + i) % films.size());
			if (hall.next().plus(Duration.ofMinutes(film.minutes())).isAfter(latestEnd)) {
				continue;
			}
			Instant last = lastInCinema.get(key(hall.screen(), film));
			boolean repeat = last != null && Duration.between(last, hall.next()).compareTo(SAME_CINEMA_GAP) < 0;
			int score = count.getOrDefault(film.id(), 0) + (repeat ? 1000 : 0);
			if (score < bestScore) {
				best = film;
				bestScore = score;
			}
		}
		return best;
	}

	private static String key(Screen screen, Film film) {
		return screen.cinemaId() + ":" + film.id();
	}

	private static Instant at(LocalDate date, LocalTime time) {
		return date.atTime(time).atZone(Zones.TALLINN).toInstant();
	}

	// next quarter hour, like a real schedule (tallinn is a whole hour off utc, so this works on the instant)
	private static Instant roundUp(Instant instant) {
		long quarter = 15 * 60;
		long seconds = instant.getEpochSecond();
		return Instant.ofEpochSecond(Math.ceilDiv(seconds, quarter) * quarter);
	}

}
