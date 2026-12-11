package ee.cinema.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
		@NotBlank @Email @Size(max = 255) String email,
		@NotBlank @Size(min = 8, max = 100) @Pattern(regexp = PasswordRules.REGEX, message = PasswordRules.MESSAGE) String password,
		@NotBlank @Size(max = 100) String fullName) {
}
