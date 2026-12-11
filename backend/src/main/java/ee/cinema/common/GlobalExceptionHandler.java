package ee.cinema.common;

import java.util.LinkedHashMap;
import java.util.Map;

import lombok.extern.slf4j.Slf4j;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

	@ExceptionHandler(ApiException.class)
	ResponseEntity<ApiError> handleApi(ApiException e) {
		return build(e.getCode().status(), e.getCode(), e.getMessage(), null);
	}

	@ExceptionHandler(TooManyAttemptsException.class)
	ResponseEntity<ApiError> handleTooMany(TooManyAttemptsException e) {
		long wait = e.getRetryAfterSeconds();
		return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
			.header(HttpHeaders.RETRY_AFTER, String.valueOf(wait))
			.body(new ApiError(429, e.getCode().name(), e.getMessage(), null, wait));
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException e) {
		Map<String, String> fields = new LinkedHashMap<>();
		e.getBindingResult().getFieldErrors()
			.forEach(fe -> fields.putIfAbsent(fe.getField(), fe.getDefaultMessage()));
		return build(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, "Validation failed", fields);
	}

	// lands here when two ppl grab the same seat at once and the 2nd one hits booking_seats_active_uq
	@ExceptionHandler(DataIntegrityViolationException.class)
	ResponseEntity<ApiError> handleIntegrity(DataIntegrityViolationException e) {
		String message = String.valueOf(e.getMostSpecificCause().getMessage());
		if (message.contains("booking_seats_active_uq")) {
			return build(HttpStatus.CONFLICT, ErrorCode.SEAT_TAKEN, "One of the seats has just been taken", null);
		}
		if (message.contains("screenings_no_overlap")) {
			return build(HttpStatus.CONFLICT, ErrorCode.SCREENING_OVERLAP, "Hall is busy at this time", null);
		}
		if (message.contains("movies_imdb_id_key")) {
			return build(HttpStatus.CONFLICT, ErrorCode.IMDB_ID_TAKEN, "This IMDb film is already in the catalog", null);
		}
		if (message.contains("users_email_key")) {
			return build(HttpStatus.CONFLICT, ErrorCode.EMAIL_TAKEN, "Email is already registered", null);
		}
		log.warn("Data integrity violation: {}", message);
		return build(HttpStatus.CONFLICT, ErrorCode.CONFLICT, "Data conflict", null);
	}

	@ExceptionHandler({ HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
			MissingServletRequestParameterException.class })
	ResponseEntity<ApiError> handleBadRequest(Exception e) {
		return build(HttpStatus.BAD_REQUEST, ErrorCode.BAD_REQUEST, "Malformed request", null);
	}

	@ExceptionHandler(Exception.class)
	ResponseEntity<ApiError> handleOther(Exception e) {
		// 404/405 etc already know their status, dont turn them into 500
		if (e instanceof ErrorResponse errorResponse) {
			HttpStatusCode status = errorResponse.getStatusCode();
			ErrorCode code = status.value() == 404 ? ErrorCode.NOT_FOUND : ErrorCode.BAD_REQUEST;
			return build(status, code, e.getMessage(), null);
		}
		log.error("Unexpected error", e);
		return build(HttpStatus.INTERNAL_SERVER_ERROR, ErrorCode.INTERNAL_ERROR, "Internal error", null);
	}

	private static ResponseEntity<ApiError> build(HttpStatusCode status, ErrorCode code, String message,
			Map<String, String> fields) {
		return ResponseEntity.status(status).body(new ApiError(status.value(), code.name(), message, fields));
	}

}
