package ee.cinema.payment;

import java.time.Clock;
import java.time.YearMonth;
import java.util.Optional;
import java.util.Set;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;

import ee.cinema.booking.Booking;
import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.common.Zones;

// fake payment provider. any card that passes luhn and isnt expired goes through,
// except the "declined" test cards below, so we can show what a failed payment looks like
@Service
@RequiredArgsConstructor
public class PaymentService {

	public static final Set<String> DECLINED_TEST_CARDS = Set.of("4000000000000002", "5100000000000016");

	private final PaymentRepository payments;

	private final Clock clock;

	public Payment charge(Booking booking, PaymentRequest request) {
		String digits = CardValidator.digitsOnly(request.cardNumber());
		if (!CardValidator.isValidNumber(digits)) {
			throw new ApiException(ErrorCode.CARD_INVALID, "Card number is invalid");
		}
		if (CardValidator.isExpired(request.expiryMonth(), request.expiryYear(), YearMonth.now(clock.withZone(Zones.TALLINN)))) {
			throw new ApiException(ErrorCode.CARD_EXPIRED, "Card is expired");
		}

		Payment payment = new Payment();
		payment.setBooking(booking);
		payment.setType(Payment.Type.CHARGE);
		payment.setAmountCents(booking.getTotalCents());
		payment.setCardLast4(CardValidator.last4(digits));
		payment.setCardBrand(CardValidator.brand(digits));
		payment.setCreatedAt(clock.instant());

		if (DECLINED_TEST_CARDS.contains(digits)) {
			payment.setStatus(Payment.Status.DECLINED);
			payments.save(payment);
			throw new ApiException(ErrorCode.PAYMENT_DECLINED, "Payment declined by bank");
		}
		payment.setStatus(Payment.Status.SUCCESS);
		return payments.save(payment);
	}

	public Payment refund(Booking booking) {
		Payment charge = findSuccessfulCharge(booking.getId())
			.orElseThrow(() -> new ApiException(ErrorCode.BOOKING_NOT_REFUNDABLE, "No payment to refund"));
		Payment refund = new Payment();
		refund.setBooking(booking);
		refund.setType(Payment.Type.REFUND);
		refund.setStatus(Payment.Status.SUCCESS);
		refund.setAmountCents(charge.getAmountCents());
		refund.setCardLast4(charge.getCardLast4());
		refund.setCardBrand(charge.getCardBrand());
		refund.setCreatedAt(clock.instant());
		return payments.save(refund);
	}

	public Optional<Payment> findSuccessfulCharge(Long bookingId) {
		return payments.findFirstByBookingIdAndTypeAndStatusOrderByIdDesc(bookingId, Payment.Type.CHARGE,
				Payment.Status.SUCCESS);
	}

}
