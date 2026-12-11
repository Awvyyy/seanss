package ee.cinema.payment;

import java.time.YearMonth;

public final class CardValidator {

	private CardValidator() {
	}

	public static String digitsOnly(String cardNumber) {
		return cardNumber == null ? "" : cardNumber.replaceAll("[\\s-]", "");
	}

	public static boolean isValidNumber(String digits) {
		return digits.matches("\\d{13,19}") && luhn(digits);
	}

	// classic luhn: from the right, double every 2nd digit, if >9 subtract 9, sum must end in 0
	static boolean luhn(String digits) {
		int sum = 0;
		boolean doubleIt = false;
		for (int i = digits.length() - 1; i >= 0; i--) {
			int d = digits.charAt(i) - '0';
			if (doubleIt) {
				d *= 2;
				if (d > 9) {
					d -= 9;
				}
			}
			sum += d;
			doubleIt = !doubleIt;
		}
		return sum % 10 == 0;
	}

	public static boolean isExpired(int month, int year, YearMonth now) {
		// card is good through the whole expiry month
		return YearMonth.of(year, month).isBefore(now);
	}

	public static String brand(String digits) {
		if (digits.startsWith("4")) {
			return "VISA";
		}
		if (digits.length() >= 2) {
			int two = Integer.parseInt(digits.substring(0, 2));
			if (two >= 51 && two <= 55) {
				return "MASTERCARD";
			}
			if (two == 34 || two == 37) {
				return "AMEX";
			}
		}
		if (digits.length() >= 4) {
			int four = Integer.parseInt(digits.substring(0, 4));
			if (four >= 2221 && four <= 2720) {
				return "MASTERCARD";
			}
		}
		return "CARD";
	}

	public static String last4(String digits) {
		return digits.substring(digits.length() - 4);
	}

}
