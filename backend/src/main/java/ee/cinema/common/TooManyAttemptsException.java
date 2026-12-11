package ee.cinema.common;

import java.time.Duration;

public class TooManyAttemptsException extends ApiException {

	private final long retryAfterSeconds;

	public TooManyAttemptsException(Duration wait) {
		super(ErrorCode.TOO_MANY_ATTEMPTS, "Too many attempts, try again later");
		// round up, "try again in 0 seconds" helps nobody
		this.retryAfterSeconds = Math.max(1, (wait.toMillis() + 999) / 1000);
	}

	public long getRetryAfterSeconds() {
		return retryAfterSeconds;
	}

}
