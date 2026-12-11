package ee.cinema.common;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

// db stores everything in UTC, but "what day is it" is Tallinn time
public final class Zones {

	public static final ZoneId TALLINN = ZoneId.of("Europe/Tallinn");

	private Zones() {
	}

	public static LocalDate today(Clock clock) {
		return LocalDate.now(clock.withZone(TALLINN));
	}

	public static Instant startOfDay(LocalDate date) {
		return date.atStartOfDay(TALLINN).toInstant();
	}

}
