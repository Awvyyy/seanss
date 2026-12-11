package ee.cinema.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import ee.cinema.IntegrationTestBase;
import ee.cinema.booking.BookingDtos.BookingView;
import ee.cinema.booking.BookingDtos.CreateBookingRequest;
import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.payment.PaymentRequest;
import ee.cinema.screening.Screening;
import ee.cinema.user.User;

class PaymentAndRefundTest extends IntegrationTestBase {

	private static final int NEXT_YEAR = YearMonth.now().getYear() + 1;

	@Autowired
	BookingService bookingService;

	private PaymentRequest card(String number) {
		return new PaymentRequest(number, "MARI MAASIKAS", 12, NEXT_YEAR, "123");
	}

	private BookingView pendingBooking(User user, Screening screening) {
		return bookingService.create(user.getId(), new CreateBookingRequest(screening.getId(), seatIds(screening, 2)), "en");
	}

	private static ErrorCode codeOf(Runnable action) {
		try {
			action.run();
		} catch (ApiException e) {
			return e.getCode();
		}
		throw new AssertionError("expected ApiException");
	}

	@Test
	void fullFlowOverHttp() throws Exception {
		Screening screening = newScreening();
		User user = newUser();
		String auth = bearer(user);
		List<Long> ids = seatIds(screening, 2);

		String created = mvc.perform(post("/api/bookings").header("Authorization", auth)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"screeningId\": %d, \"seatIds\": [%d, %d]}".formatted(screening.getId(), ids.get(0), ids.get(1))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.status").value("PENDING"))
			.andReturn().getResponse().getContentAsString();
		Integer bookingId = JsonPath.read(created, "$.id");

		mvc.perform(post("/api/bookings/{id}/pay", bookingId).header("Authorization", auth)
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"cardNumber": "4242 4242 4242 4242", "cardHolder": "Mari", "expiryMonth": 12, "expiryYear": %d, "cvv": "123"}
						""".formatted(NEXT_YEAR)))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.status").value("PAID"))
			.andExpect(jsonPath("$.ticketCode").isNotEmpty())
			.andExpect(jsonPath("$.cardLast4").value("4242"))
			.andExpect(jsonPath("$.cardBrand").value("VISA"));

		mvc.perform(get("/api/bookings/my").header("Authorization", auth))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$[0].id").value(bookingId))
			.andExpect(jsonPath("$[0].status").value("PAID"));
	}

	@Test
	void successfulPaymentStoresOnlyLast4() {
		Screening screening = newScreening();
		User user = newUser();
		BookingView booking = pendingBooking(user, screening);

		BookingView paid = bookingService.pay(user.getId(), booking.id(), card("4242424242424242"), "en");

		assertThat(paid.status()).isEqualTo(BookingStatus.PAID);
		assertThat(paid.ticketCode()).isNotBlank();
		Map<String, Object> row = jdbc.queryForMap("select * from payments where booking_id = ?", booking.id());
		assertThat(row.get("card_last4")).isEqualTo("4242");
		assertThat(row.get("status")).isEqualTo("SUCCESS");
		// paranoid check that the full number is nowhere in the row
		assertThat(row.values()).noneMatch(v -> String.valueOf(v).contains("4242424242424242"));
	}

	@Test
	void badCardsAreRejectedAndBookingStaysPending() {
		Screening screening = newScreening();
		User user = newUser();
		BookingView booking = pendingBooking(user, screening);

		assertThat(codeOf(() -> bookingService.pay(user.getId(), booking.id(), card("4242424242424241"), "en")))
			.isEqualTo(ErrorCode.CARD_INVALID);
		assertThat(codeOf(() -> bookingService.pay(user.getId(), booking.id(),
				new PaymentRequest("4242424242424242", "X", 1, 2020, "123"), "en")))
			.isEqualTo(ErrorCode.CARD_EXPIRED);
		assertThat(codeOf(() -> bookingService.pay(user.getId(), booking.id(), card("4000000000000002"), "en")))
			.isEqualTo(ErrorCode.PAYMENT_DECLINED);

		assertThat(bookingService.get(user.getId(), booking.id(), "en").status()).isEqualTo(BookingStatus.PENDING);
		Integer declined = jdbc.queryForObject("select count(*) from payments where booking_id = ? and status = 'DECLINED'",
				Integer.class, booking.id());
		assertThat(declined).isEqualTo(1);
	}

	@Test
	void cantPayAfterHoldRanOut() {
		Screening screening = newScreening();
		User user = newUser();
		BookingView booking = pendingBooking(user, screening);
		jdbc.update("update bookings set expires_at = now() - interval '1 second' where id = ?", booking.id());

		assertThat(codeOf(() -> bookingService.pay(user.getId(), booking.id(), card("4242424242424242"), "en")))
			.isEqualTo(ErrorCode.BOOKING_EXPIRED);
		String status = jdbc.queryForObject("select status from bookings where id = ?", String.class, booking.id());
		assertThat(status).isEqualTo("EXPIRED");
	}

	@Test
	void cantPayTwice() {
		Screening screening = newScreening();
		User user = newUser();
		BookingView booking = pendingBooking(user, screening);
		bookingService.pay(user.getId(), booking.id(), card("4242424242424242"), "en");

		assertThat(codeOf(() -> bookingService.pay(user.getId(), booking.id(), card("4242424242424242"), "en")))
			.isEqualTo(ErrorCode.BOOKING_NOT_PENDING);
	}

	@Test
	void refundFreesSeatsAndLogsRefund() {
		Screening screening = newScreening();
		User user = newUser();
		BookingView booking = pendingBooking(user, screening);
		BookingView paid = bookingService.pay(user.getId(), booking.id(), card("4242424242424242"), "en");
		assertThat(paid.refundable()).isTrue();

		BookingView refunded = bookingService.refund(user.getId(), booking.id(), "en");

		assertThat(refunded.status()).isEqualTo(BookingStatus.REFUNDED);
		Integer activeSeats = jdbc.queryForObject("select count(*) from booking_seats where booking_id = ? and active",
				Integer.class, booking.id());
		assertThat(activeSeats).isZero();
		Integer refunds = jdbc.queryForObject("select count(*) from payments where booking_id = ? and type = 'REFUND'",
				Integer.class, booking.id());
		assertThat(refunds).isEqualTo(1);

		// seats are free again for someone else
		BookingView again = pendingBooking(newUser(), screening);
		assertThat(again.status()).isEqualTo(BookingStatus.PENDING);
	}

	@Test
	void noRefundCloseToTheScreening() {
		// starts in 1h, refund closes 2h before
		Screening soon = newScreening(Instant.now().plus(Duration.ofHours(1)), 3);
		User user = newUser();
		BookingView booking = pendingBooking(user, soon);
		BookingView paid = bookingService.pay(user.getId(), booking.id(), card("4242424242424242"), "en");
		assertThat(paid.refundable()).isFalse();

		assertThat(codeOf(() -> bookingService.refund(user.getId(), booking.id(), "en")))
			.isEqualTo(ErrorCode.BOOKING_NOT_REFUNDABLE);
	}

}
