package ee.cinema.common;

import java.util.Map;

import com.fasterxml.jackson.annotation.JsonInclude;

// retryAfter (seconds) only shows up on 429
public record ApiError(int status, String code, String message, Map<String, String> fieldErrors,
		@JsonInclude(JsonInclude.Include.NON_NULL) Long retryAfter) {

	public ApiError(int status, String code, String message, Map<String, String> fieldErrors) {
		this(status, code, message, fieldErrors, null);
	}

}
