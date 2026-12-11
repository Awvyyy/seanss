package ee.cinema.payment;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PaymentRequest(
		@NotBlank @Size(max = 30) String cardNumber,
		@NotBlank @Size(max = 100) String cardHolder,
		@Min(1) @Max(12) int expiryMonth,
		@Min(2000) @Max(2100) int expiryYear,
		@NotBlank @Pattern(regexp = "\\d{3,4}") String cvv) {

	// dont ever let the card number end up in logs
	@Override
	public String toString() {
		return "PaymentRequest[card=****]";
	}

}
