package ee.cinema.seed;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

import ee.cinema.common.Zones;
import ee.cinema.seed.DayPlanner.Film;
import ee.cinema.seed.DayPlanner.Screen;
import ee.cinema.seed.DayPlanner.Show;

class DayPlannerTest {

	private static final Duration CLEANING = Duration.ofMinutes(15);

	private static final LocalDate DAY = LocalDate.of(2026, 12, 12);

	// runtimes of the 16 films in the catalog, avatar (197) and the odyssey (172) included
	private static final List<Film> FILMS = IntStream.range(0, 16)
		.mapToObj(i -> new Film(i + 1, List.of(197, 172, 145, 125, 161, 138, 156, 125, 155, 102, 137, 98, 150, 108,
				104, 130).get(i)))
		.toList();

	// 14 halls in 4 cinemas like V5: 5 + 4 + 2 + 3
	private static final List<Screen> SCREENS = IntStream.range(0, 14)
		.mapToObj(i -> new Screen(i, i < 5 ? 1 : i < 9 ? 2 : i < 11 ? 3 : 4))
		.toList();

	@Test
	void everyFilmGetsAtLeastThreeScreeningsADay() {
		List<Show> plan = DayPlanner.plan(DAY, FILMS, SCREENS, Map.of(), CLEANING);

		Map<Long, Long> perFilm = plan.stream().collect(Collectors.groupingBy(s -> s.film().id(), Collectors.counting()));
		assertThat(perFilm).hasSize(FILMS.size());
		assertThat(perFilm.values()).allSatisfy(n -> assertThat(n).isGreaterThanOrEqualTo(3));
		// and its fair: nobody gets twice as many as somebody else
		long min = perFilm.values().stream().mapToLong(Long::longValue).min().orElseThrow();
		long max = perFilm.values().stream().mapToLong(Long::longValue).max().orElseThrow();
		assertThat(max - min).isLessThanOrEqualTo(1);
	}

	@Test
	void hallsNeverOverlapAndCloseAtNight() {
		List<Show> plan = DayPlanner.plan(DAY, FILMS, SCREENS, Map.of(), CLEANING);

		for (Screen screen : SCREENS) {
			List<Show> hall = new ArrayList<>(plan.stream().filter(s -> s.screen().equals(screen)).toList());
			hall.sort(Comparator.comparing(Show::start));
			for (int i = 1; i < hall.size(); i++) {
				// previous film + cleaning break must be over before the next one starts
				assertThat(hall.get(i - 1).end().plus(CLEANING)).isBeforeOrEqualTo(hall.get(i).start());
			}
		}
		assertThat(plan).allSatisfy(show -> {
			ZonedDateTime start = show.start().atZone(Zones.TALLINN);
			assertThat(start.toLocalDate()).isEqualTo(DAY);
			assertThat(start.toLocalTime()).isBetween(LocalTime.of(10, 0), DayPlanner.LAST_START);
			assertThat(start.getMinute() % 15).isZero();
			assertThat(show.end()).isBeforeOrEqualTo(DAY.plusDays(1).atTime(1, 0).atZone(Zones.TALLINN).toInstant());
		});
	}

	@Test
	void screeningsAlreadyThereCount() {
		// film 1 already has 6 screenings that day (admin put them in), so it gets fewer new ones
		List<Show> plan = DayPlanner.plan(DAY, FILMS, SCREENS, Map.of(1L, 6), CLEANING);

		long first = plan.stream().filter(s -> s.film().id() == 1).count();
		long second = plan.stream().filter(s -> s.film().id() == 2).count();
		assertThat(first).isLessThan(second);
	}

}
