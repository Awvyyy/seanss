package ee.cinema.payment;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.YearMonth;

import org.junit.jupiter.api.Test;

import ee.cinema.cinema.SeatType;

class CardValidatorTest {

	@Test
	void luhnAcceptsKnownTestCards() {
		assertThat(CardValidator.isValidNumber("4242424242424242")).isTrue();
		assertThat(CardValidator.isValidNumber("5555555555554444")).isTrue();
		assertThat(CardValidator.isValidNumber("378282246310005")).isTrue();
		for (String declined : PaymentService.DECLINED_TEST_CARDS) {
			assertThat(CardValidator.isValidNumber(declined)).as(declined).isTrue();
		}
	}

	@Test
	void luhnRejectsTyposAndGarbage() {
		assertThat(CardValidator.isValidNumber("4242424242424241")).isFalse();
		assertThat(CardValidator.isValidNumber("1234")).isFalse();
		assertThat(CardValidator.isValidNumber("abcdabcdabcdabcd")).isFalse();
		assertThat(CardValidator.isValidNumber("")).isFalse();
	}

	@Test
	void spacesAndDashesAreIgnored() {
		assertThat(CardValidator.digitsOnly("4242 4242-4242 4242")).isEqualTo("4242424242424242");
	}

	@Test
	void expiryMonthItselfIsStillValid() {
		YearMonth now = YearMonth.of(2026, 12);
		assertThat(CardValidator.isExpired(12, 2026, now)).isFalse();
		assertThat(CardValidator.isExpired(11, 2026, now)).isTrue();
		assertThat(CardValidator.isExpired(1, 2027, now)).isFalse();
	}

	@Test
	void detectsBrands() {
		assertThat(CardValidator.brand("4242424242424242")).isEqualTo("VISA");
		assertThat(CardValidator.brand("5555555555554444")).isEqualTo("MASTERCARD");
		assertThat(CardValidator.brand("2221000000000009")).isEqualTo("MASTERCARD");
		assertThat(CardValidator.brand("378282246310005")).isEqualTo("AMEX");
		assertThat(CardValidator.brand("6011111111111117")).isEqualTo("CARD");
	}

	@Test
	void vipCostsFiftyPercentMoreRoundedToCents() {
		assertThat(SeatType.STANDARD.priceCents(950)).isEqualTo(950);
		assertThat(SeatType.VIP.priceCents(950)).isEqualTo(1425);
		assertThat(SeatType.VIP.priceCents(999)).isEqualTo(1499);
	}

}
