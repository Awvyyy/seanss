package ee.cinema.common;

public class ApiException extends RuntimeException {

	private final ErrorCode code;

	public ApiException(ErrorCode code, String message) {
		super(message);
		this.code = code;
	}

	public ApiException(ErrorCode code) {
		this(code, code.name());
	}

	public ErrorCode getCode() {
		return code;
	}

	public static ApiException notFound(String what) {
		return new ApiException(ErrorCode.NOT_FOUND, what + " not found");
	}

	public static ApiException validation(String message) {
		return new ApiException(ErrorCode.VALIDATION_FAILED, message);
	}

}
