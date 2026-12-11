package ee.cinema.seed;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import ee.cinema.cinema.SeatType;
import ee.cinema.common.Zones;
import ee.cinema.seed.PresalePlanner.SeatSpot;

// sells part of every upcoming demo screening at the "box office" so the seat maps look lived in.
// one PAID booking per screening on the box office account (V6), channel BOX_OFFICE. runs after the
// schedule seeder and skips screenings that already have their box office sale, so it is safe to rerun.
// plain jdbc on purpose: it writes tens of thousands of seat rows on a fresh database
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.seed.screenings", havingValue = "true")
public class PresaleSeeder {

	static final String BOX_OFFICE_EMAIL = "box-office@seanss.internal";

	private final JdbcTemplate jdbc;

	private final TransactionTemplate tx;

	private final Clock clock;

	private record Upcoming(long id, long movieId, long hallId, int basePriceCents, Instant startsAt) {
	}

	public void fill() {
		List<Long> account = jdbc.queryForList("select id from users where email = ?", Long.class, BOX_OFFICE_EMAIL);
		if (account.isEmpty()) {
			return;
		}
		long boxOffice = account.getFirst();
		List<Upcoming> todo = jdbc.query("""
				select s.id, s.movie_id, s.hall_id, s.base_price_cents, s.starts_at from screenings s
				where s.starts_at > ?
				  and not exists (select 1 from bookings b where b.screening_id = s.id and b.channel = 'BOX_OFFICE')
				order by s.starts_at
				""", (rs, i) -> new Upcoming(rs.getLong(1), rs.getLong(2), rs.getLong(3), rs.getInt(4),
				rs.getTimestamp(5).toInstant()), Timestamp.from(clock.instant()));

		Map<Long, List<SeatSpot>> halls = new HashMap<>();
		int seats = 0;
		for (Upcoming s : todo) {
			List<SeatSpot> hall = halls.computeIfAbsent(s.hallId(), this::seatsOf);
			// one transaction per screening: if a real customer grabs a seat at the same moment,
			// the unique seat index stops us and only this one screening is skipped
			try {
				Integer sold = tx.execute(status -> sell(s, hall, boxOffice));
				seats += sold == null ? 0 : sold;
			}
			catch (DataIntegrityViolationException e) {
				log.debug("Box office sale for screening {} skipped, a seat got taken meanwhile", s.id());
			}
		}
		if (seats > 0) {
			log.info("Sold {} demo seats at the box office for {} screenings", seats, todo.size());
		}
	}

	private int sell(Upcoming s, List<SeatSpot> hall, long boxOffice) {
		Set<Long> taken = new HashSet<>(jdbc.queryForList(
				"select seat_id from booking_seats where screening_id = ? and active", Long.class, s.id()));
		boolean evening = s.startsAt().atZone(Zones.TALLINN).getHour() >= 18;
		double share = PresalePlanner.screeningShare(s.movieId(), s.id(), evening);
		List<SeatSpot> picked = PresalePlanner.pick(hall, taken, share, s.id());
		if (picked.isEmpty()) {
			return 0;
		}
		int total = picked.stream().mapToInt(p -> p.type().priceCents(s.basePriceCents())).sum();
		Timestamp now = Timestamp.from(clock.instant());
		Long bookingId = jdbc.queryForObject("""
				insert into bookings (user_id, screening_id, status, total_cents, expires_at, ticket_code, created_at,
				                      paid_at, channel)
				values (?, ?, 'PAID', ?, ?, ?, ?, ?, 'BOX_OFFICE')
				returning id
				""", Long.class, boxOffice, s.id(), total, now, UUID.randomUUID().toString(), now, now);
		jdbc.batchUpdate("insert into booking_seats (booking_id, screening_id, seat_id, price_cents) values (?, ?, ?, ?)",
				picked, 500, (ps, p) -> {
					ps.setLong(1, bookingId);
					ps.setLong(2, s.id());
					ps.setLong(3, p.id());
					ps.setInt(4, p.type().priceCents(s.basePriceCents()));
				});
		return picked.size();
	}

	private List<SeatSpot> seatsOf(long hallId) {
		return jdbc.query("select id, row_no, seat_no, type from seats where hall_id = ?",
				(rs, i) -> new SeatSpot(rs.getLong(1), rs.getInt(2), rs.getInt(3), SeatType.valueOf(rs.getString(4))),
				hallId);
	}

}
