package ee.cinema.auth;

public final class PasswordRules {

	// at least one letter (any alphabet, so cyrillic/estonian is fine) + one digit
	public static final String REGEX = "^(?=.*\\p{L})(?=.*\\d).+$";

	public static final String MESSAGE = "must contain a letter and a digit";

	private PasswordRules() {
	}

}
