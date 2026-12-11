package ee.cinema.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import lombok.RequiredArgsConstructor;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import ee.cinema.common.TooManyAttemptsException;

// sliding window counter per key ("login-ip:1.2.3.4", "login-email:mari@x.ee", ...).
// lives in memory, so with several backend instances each one counts on its own. fine for one box
@Component
@RequiredArgsConstructor
public class AttemptLimiter {

	public record Limit(int max, Duration window) {
	}

	// failed logins: per account and per address, so one ip cant walk through many accounts either
	public static final Limit LOGIN_PER_EMAIL = new Limit(5, Duration.ofMinutes(15));

	public static final Limit LOGIN_PER_IP = new Limit(20, Duration.ofMinutes(15));

	public static final Limit REGISTER_PER_IP = new Limit(10, Duration.ofHours(1));

	// wrong current password when changing it or deleting the account
	public static final Limit PASSWORD_PER_USER = new Limit(5, Duration.ofMinutes(15));

	private static final Duration LONGEST_WINDOW = Duration.ofHours(1);

	private final Map<String, Deque<Instant>> attempts = new ConcurrentHashMap<>();

	private final Clock clock;

	public void check(String key, Limit limit) {
		Instant now = clock.instant();
		Duration[] wait = { null };
		attempts.computeIfPresent(key, (k, times) -> {
			dropOld(times, now.minus(limit.window()));
			if (times.size() >= limit.max()) {
				wait[0] = Duration.between(now, times.peekFirst().plus(limit.window()));
			}
			return times.isEmpty() ? null : times;
		});
		if (wait[0] != null) {
			throw new TooManyAttemptsException(wait[0]);
		}
	}

	public void hit(String key, Limit limit) {
		Instant now = clock.instant();
		attempts.compute(key, (k, times) -> {
			Deque<Instant> list = times == null ? new ArrayDeque<>() : times;
			dropOld(list, now.minus(limit.window()));
			list.addLast(now);
			return list;
		});
	}

	public void clear(String key) {
		attempts.remove(key);
	}

	// tests share one context, they start from a clean slate
	public void reset() {
		attempts.clear();
	}

	@Scheduled(fixedDelay = 5, timeUnit = TimeUnit.MINUTES)
	void sweep() {
		Instant cutoff = clock.instant().minus(LONGEST_WINDOW);
		for (String key : attempts.keySet()) {
			attempts.computeIfPresent(key, (k, times) -> times.isEmpty() || times.peekLast().isBefore(cutoff) ? null : times);
		}
	}

	private static void dropOld(Deque<Instant> times, Instant cutoff) {
		while (!times.isEmpty() && !times.peekFirst().isAfter(cutoff)) {
			times.pollFirst();
		}
	}

}
