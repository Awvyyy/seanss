package ee.cinema.seed;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import ee.cinema.cinema.Hall;
import ee.cinema.cinema.HallRepository;
import ee.cinema.common.Zones;
import ee.cinema.config.AppProperties;
import ee.cinema.movie.Genre;
import ee.cinema.movie.Movie;
import ee.cinema.movie.MovieRepository;
import ee.cinema.screening.Screening;
import ee.cinema.screening.ScreeningFormat;
import ee.cinema.screening.ScreeningRepository;

// fills the schedule with fake screenings so the site never looks empty.
// runs on startup + every night, only touches halls that have nothing scheduled that day yet
// (so whatever the admin set up stays as it is). the actual plan comes from DayPlanner,
// the seats sold at the box office from PresaleSeeder
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.seed.screenings", havingValue = "true")
public class ScreeningSeeder implements ApplicationRunner {

	private static final Set<Genre> THREE_D_GENRES = Set.of(Genre.SCI_FI, Genre.ANIMATION, Genre.FANTASY,
			Genre.ADVENTURE);

	private static final List<String> DUB_LANGUAGES = List.of("et", "ru", "en");

	private final MovieRepository movies;

	private final HallRepository halls;

	private final ScreeningRepository screenings;

	private final TransactionTemplate tx;

	private final AppProperties props;

	private final PresaleSeeder presales;

	private final Clock clock;

	@Override
	public void run(ApplicationArguments args) {
		seed();
	}

	@Scheduled(cron = "0 5 0 * * *", zone = "Europe/Tallinn")
	public void nightly() {
		seed();
	}

	public void seed() {
		Integer created = tx.execute(status -> fillSchedule());
		if (created != null && created > 0) {
			log.info("Seeded {} demo screenings", created);
		}
		// then sell part of every upcoming screening at the box office, so the halls are not empty
		presales.fill();
	}

	private int fillSchedule() {
		List<Movie> active = movies.findByActiveTrueOrderByIdAsc();
		if (active.isEmpty()) {
			return 0;
		}
		Map<Long, Movie> byId = new HashMap<>();
		List<DayPlanner.Film> films = new ArrayList<>();
		for (Movie m : active) {
			byId.put(m.getId(), m);
			films.add(new DayPlanner.Film(m.getId(), m.getDurationMin()));
		}
		List<Hall> hallList = halls.findAllWithCinema();
		LocalDate today = Zones.today(clock);
		int created = 0;

		for (int d = 0; d < props.seed().daysAhead(); d++) {
			LocalDate date = today.plusDays(d);
			Instant dayStart = Zones.startOfDay(date);
			Instant dayEnd = Zones.startOfDay(date.plusDays(1));

			List<DayPlanner.Screen> empty = new ArrayList<>();
			for (int h = 0; h < hallList.size(); h++) {
				Hall hall = hallList.get(h);
				if (screenings.countInHall(hall.getId(), dayStart, dayEnd) == 0) {
					empty.add(new DayPlanner.Screen(h, hall.getCinema().getId()));
				}
			}
			if (empty.isEmpty()) {
				continue;
			}
			// what is already on that day counts, so the new screenings even it out
			Map<Long, Integer> already = new HashMap<>();
			for (Screening s : screenings.search(dayStart, dayEnd, null, null, null)) {
				already.merge(s.getMovie().getId(), 1, Integer::sum);
			}

			int n = 0;
			for (DayPlanner.Show show : DayPlanner.plan(date, films, empty, already,
					props.screening().cleaningBreak())) {
				// pseudo random but deterministic, so restarting the app gives the same schedule
				long mix = date.toEpochDay() * 5 + show.screen().index() * 3L + n++ * 7L;
				screenings.save(build(byId.get(show.film().id()), hallList.get(show.screen().index()), show.start(), mix));
				created++;
			}
		}
		return created;
	}

	private static Screening build(Movie movie, Hall hall, Instant start, long mix) {
		boolean animated = movie.getGenres().contains(Genre.ANIMATION);
		boolean threeD = movie.getGenres().stream().anyMatch(THREE_D_GENRES::contains) && mix % 3 == 0;
		String language = animated ? DUB_LANGUAGES.get((int) Math.floorMod(mix, DUB_LANGUAGES.size()))
				: movie.getOriginalLanguage();

		Screening screening = new Screening();
		screening.setMovie(movie);
		screening.setHall(hall);
		screening.setStartsAt(start);
		screening.setEndsAt(start.plus(Duration.ofMinutes(movie.getDurationMin())));
		screening.setFormat(threeD ? ScreeningFormat.THREE_D : ScreeningFormat.TWO_D);
		screening.setLanguage(language);
		screening.setSubtitleList(subtitlesFor(language, animated && !language.equals(movie.getOriginalLanguage())));
		screening.setBasePriceCents(price(start.atZone(Zones.TALLINN), threeD));
		return screening;
	}

	private static List<String> subtitlesFor(String language, boolean dubbed) {
		if (dubbed) {
			return List.of();
		}
		return switch (language) {
			case "et" -> List.of("en", "ru");
			case "ru" -> List.of("et", "en");
			default -> List.of("et", "ru");
		};
	}

	private static int price(ZonedDateTime start, boolean threeD) {
		int price = start.toLocalTime().isBefore(LocalTime.of(17, 0)) ? 750 : 950;
		if (start.getDayOfWeek() == DayOfWeek.SATURDAY || start.getDayOfWeek() == DayOfWeek.SUNDAY) {
			price += 100;
		}
		if (threeD) {
			price += 200;
		}
		return price;
	}

}
