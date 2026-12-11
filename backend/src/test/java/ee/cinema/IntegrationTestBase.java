package ee.cinema;

import java.time.Duration;
import java.time.Instant;
import java.time.Year;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import ee.cinema.auth.AttemptLimiter;
import ee.cinema.auth.TokenService;
import ee.cinema.booking.BookingDtos.BookingView;
import ee.cinema.booking.BookingDtos.CreateBookingRequest;
import ee.cinema.booking.BookingService;
import ee.cinema.cinema.Hall;
import ee.cinema.cinema.HallRepository;
import ee.cinema.cinema.Seat;
import ee.cinema.cinema.SeatRepository;
import ee.cinema.cinema.SeatType;
import ee.cinema.movie.Movie;
import ee.cinema.movie.MovieRepository;
import ee.cinema.payment.PaymentRequest;
import ee.cinema.screening.Screening;
import ee.cinema.screening.ScreeningFormat;
import ee.cinema.screening.ScreeningRepository;
import ee.cinema.user.Role;
import ee.cinema.user.User;
import ee.cinema.user.UserRepository;

// no seeded schedule and no poster downloads, tests stay offline and predictable
@SpringBootTest(properties = { "app.seed.screenings=false", "app.posters.colors=false" })
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
public abstract class IntegrationTestBase {

	// every test screening gets its own 4h window, so they never clash with the no-overlap constraint
	private static final AtomicInteger SLOT = new AtomicInteger();

	@Autowired
	protected MockMvc mvc;

	@Autowired
	protected JdbcTemplate jdbc;

	@Autowired
	protected UserRepository users;

	@Autowired
	protected MovieRepository movies;

	@Autowired
	protected HallRepository halls;

	@Autowired
	protected SeatRepository seats;

	@Autowired
	protected ScreeningRepository screenings;

	@Autowired
	protected TokenService tokenService;

	@Autowired
	protected PasswordEncoder passwordEncoder;

	@Autowired
	protected AttemptLimiter limiter;

	@Autowired
	private BookingService purchases;

	protected static final String PASSWORD = "Passw0rd!";

	// the limiter is one bean for the whole test run, every test starts with a clean count
	@BeforeEach
	void resetAttemptLimits() {
		limiter.reset();
	}

	protected User newUser() {
		return newUser(Role.USER);
	}

	protected User newUser(Role role) {
		User user = new User();
		user.setEmail("user-" + UUID.randomUUID() + "@test.ee");
		user.setFullName("Test User");
		user.setPasswordHash(passwordEncoder.encode(PASSWORD));
		user.setRole(role);
		return users.save(user);
	}

	protected String bearer(User user) {
		return "Bearer " + tokenService.issue(user);
	}

	protected Instant nextFreeSlot() {
		return Instant.now().truncatedTo(ChronoUnit.HOURS).plus(Duration.ofDays(60))
			.plus(Duration.ofHours(4L * SLOT.incrementAndGet()));
	}

	protected Screening newScreening() {
		return newScreening(nextFreeSlot(), 0);
	}

	protected Screening newScreening(Instant start, int hallIndex) {
		Movie movie = movies.findByActiveTrueOrderByIdAsc().getFirst();
		Hall hall = halls.findAllWithCinema().get(hallIndex);
		Screening screening = new Screening();
		screening.setMovie(movie);
		screening.setHall(hall);
		screening.setStartsAt(start);
		screening.setEndsAt(start.plus(Duration.ofMinutes(movie.getDurationMin())));
		screening.setFormat(ScreeningFormat.TWO_D);
		screening.setLanguage("en");
		screening.setSubtitles("et,ru");
		screening.setBasePriceCents(1000);
		return screenings.save(screening);
	}

	protected List<Long> seatIds(Screening screening, int count) {
		return seats.findByHallIdOrderByRowNoAscSeatNoAsc(screening.getHall().getId()).stream()
			.limit(count)
			.map(Seat::getId)
			.toList();
	}

	// books and pays the first seats of the hall, like the site does
	protected BookingView buyTicket(User user, Screening screening, int seatCount) {
		var request = new CreateBookingRequest(screening.getId(), seatIds(screening, seatCount));
		var booking = purchases.create(user.getId(), request, "en");
		var card = new PaymentRequest("4242 4242 4242 4242", "MARI MAASIKAS", 12, Year.now().getValue() + 1, "123");
		return purchases.pay(user.getId(), booking.id(), card, "en");
	}

	protected List<Long> vipSeatIds(Screening screening, int count) {
		return seats.findByHallIdOrderByRowNoAscSeatNoAsc(screening.getHall().getId()).stream()
			.filter(s -> s.getType() == SeatType.VIP)
			.limit(count)
			.map(Seat::getId)
			.toList();
	}

}
