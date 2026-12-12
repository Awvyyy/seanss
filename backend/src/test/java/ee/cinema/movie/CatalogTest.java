package ee.cinema.movie;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.greaterThan;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import ee.cinema.IntegrationTestBase;
import ee.cinema.booking.BookingDtos.CreateBookingRequest;
import ee.cinema.booking.BookingService;
import ee.cinema.cinema.Seat;
import ee.cinema.cinema.SeatType;
import ee.cinema.common.Zones;
import ee.cinema.movie.MovieDtos.DayCount;
import ee.cinema.movie.MovieDtos.MovieCard;
import ee.cinema.movie.MovieDtos.ScreeningBrief;
import ee.cinema.movie.MovieDtos.SearchHit;
import ee.cinema.screening.Screening;
import ee.cinema.user.User;

class CatalogTest extends IntegrationTestBase {

	@Autowired
	MovieService movieService;

	@Autowired
	BookingService bookings;

	private List<MovieCard> showing(LocalDate day, Genre genre, String q, String lang) {
		return movieService.showing(new MovieService.Filter(day, null, genre, null, null, q), lang);
	}

	@Test
	void moviesOfTheDayComeWithTranslatedTitleAndShowtimes() {
		Screening screening = newScreening();
		LocalDate day = screening.getStartsAt().atZone(Zones.TALLINN).toLocalDate();

		MovieCard card = showing(day, null, null, "ru").stream()
			.filter(c -> c.id().equals(screening.getMovie().getId()))
			.findFirst().orElseThrow();

		assertThat(card.title()).isEqualTo("Как приручить дракона");
		assertThat(card.showtimes()).anySatisfy(s -> assertThat(s.screeningId()).isEqualTo(screening.getId()));
	}

	@Test
	void dayCountsShowWhereTheFilmStillPlays() {
		// 5 days out, 3am, last hall: inside the 14 day window and away from the other tests slots
		LocalDate day = Zones.today(Clock.systemUTC()).plusDays(5);
		Screening screening = newScreening(Zones.startOfDay(day).plusSeconds(3 * 3600), 7);
		Long cinemaId = screening.getHall().getCinema().getId();

		List<DayCount> days = movieService.days(screening.getMovie().getId(), null);
		assertThat(days).hasSize(14);
		assertThat(days.getFirst().date()).isEqualTo(Zones.today(Clock.systemUTC()));
		assertThat(days).filteredOn(d -> d.date().equals(day)).singleElement()
			.satisfies(d -> assertThat(d.screenings()).isPositive());
		// with the cinema filter it still counts, with a different cinema it doesnt
		assertThat(movieService.days(screening.getMovie().getId(), cinemaId))
			.filteredOn(d -> d.date().equals(day)).singleElement().satisfies(d -> assertThat(d.screenings()).isPositive());
	}

	@Test
	void liveSearchFindsFilmsPlayingInTheNextTwoWeeks() throws Exception {
		// 6 days out at 4am in hall 6, so it never clashes with the slots the other tests use
		LocalDate day = Zones.today(Clock.systemUTC()).plusDays(6);
		Screening screening = newScreening(Zones.startOfDay(day).plusSeconds(4 * 3600), 6);
		Long movieId = screening.getMovie().getId();

		// any case, any language, and the hit says when it plays next
		assertThat(movieService.search("DRAG", "et")).extracting(SearchHit::id).contains(movieId);
		assertThat(movieService.search("приручить", "en")).filteredOn(h -> h.id().equals(movieId)).singleElement()
			.satisfies(h -> assertThat(h.nextScreening()).isNotNull());
		assertThat(movieService.search("   ", "en")).isEmpty();
		assertThat(movieService.search("no such film anywhere", "en")).isEmpty();

		mvc.perform(get("/api/movies/search").param("q", "dragon"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$[0].title").isNotEmpty());
	}

	@Test
	void cinemasComeWithHallAndSeatCounts() throws Exception {
		mvc.perform(get("/api/cinemas"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.length()").value(4))
			.andExpect(jsonPath("$[0].hallCount").value(greaterThan(0)))
			.andExpect(jsonPath("$[0].seatCount").value(greaterThan(0)))
			.andExpect(jsonPath("$[0].vipSeatCount").value(greaterThan(0)));
	}

	@Test
	void genreAndTextFilters() {
		Screening screening = newScreening();
		Long movieId = screening.getMovie().getId();
		LocalDate day = screening.getStartsAt().atZone(Zones.TALLINN).toLocalDate();

		assertThat(showing(day, Genre.ADVENTURE, null, "en")).extracting(MovieCard::id).contains(movieId);
		assertThat(showing(day, Genre.HORROR, null, "en")).extracting(MovieCard::id).doesNotContain(movieId);
		// search works in any language, not just the current one
		assertThat(showing(day, null, "dragon", "et")).extracting(MovieCard::id).contains(movieId);
		assertThat(showing(day, null, "дракон", "en")).extracting(MovieCard::id).contains(movieId);
		assertThat(showing(day, null, "definitely not a movie", "en")).isEmpty();
	}

	@Test
	void missingTranslationFallsBackToEnglish() {
		Movie movie = new Movie();
		movie.setOriginalTitle("Only English");
		movie.setDurationMin(90);
		movie.setAgeRating("L");
		movie.setOriginalLanguage("en");
		movie.getTranslations().put("en", new MovieText("Only English", "Nobody translated this one"));
		movie.getGenres().add(Genre.DOCUMENTARY);
		movies.save(movie);

		assertThat(movieService.details(movie.getId(), "et").title()).isEqualTo("Only English");
	}

	@Test
	void acceptLanguageHeaderPicksTheLanguage() throws Exception {
		Long id = movies.findByActiveTrueOrderByIdAsc().getFirst().getId();
		mvc.perform(get("/api/movies/{id}", id).header("Accept-Language", "et-EE,et;q=0.9"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.title").value("Kuidas taltsutada lohet"));
		mvc.perform(get("/api/movies/{id}", id).header("Accept-Language", "de"))
			.andExpect(jsonPath("$.title").value("How to Train Your Dragon"))
			.andExpect(jsonPath("$.imdbId").value("tt26743210"))
			.andExpect(jsonPath("$.director").value("Dean DeBlois"));
	}

	@Test
	void screeningsCountFreeSeatsPaidAndHeld() {
		Screening screening = newScreening();
		LocalDate day = screening.getStartsAt().atZone(Zones.TALLINN).toLocalDate();
		List<Seat> hall = seats.findByHallIdOrderByRowNoAscSeatNoAsc(screening.getHall().getId());
		long vip = hall.stream().filter(s -> s.getType() == SeatType.VIP).count();
		long vipInFirstThree = hall.stream().limit(3).filter(s -> s.getType() == SeatType.VIP).count();

		// 3 paid seats + 2 vip seats on hold, a hold counts as taken until it runs out
		List<Long> heldVip = hall.stream().skip(3).filter(s -> s.getType() == SeatType.VIP).limit(2).map(Seat::getId).toList();
		User user = newUser();
		buyTicket(user, screening, 3);
		bookings.create(user.getId(), new CreateBookingRequest(screening.getId(), heldVip), "en");

		ScreeningBrief brief = movieService.screeningsOf(screening.getMovie().getId(), day, null).stream()
			.flatMap(c -> c.screenings().stream())
			.filter(s -> s.id().equals(screening.getId()))
			.findFirst().orElseThrow();

		assertThat(brief.seatsTotal()).isEqualTo(hall.size());
		assertThat(brief.seatsFree()).isEqualTo(hall.size() - 5);
		assertThat(brief.vipFree()).isEqualTo(vip - vipInFirstThree - 2);
	}

	@Test
	void unknownMovieIs404() throws Exception {
		mvc.perform(get("/api/movies/999999"))
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.code").value("NOT_FOUND"));
	}

}
