package ee.cinema.user;

import java.time.Instant;
import java.util.List;

import ee.cinema.booking.BookingStatus;
import ee.cinema.cinema.SeatType;

// what "download my data" gives you
public record DataExport(Instant exportedAt, Account account, List<ExportedBooking> bookings) {

	public record Account(Long id, String email, String fullName, Role role, Instant memberSince) {
	}

	public record ExportedSeat(int row, int seat, SeatType type, int priceCents) {
	}

	// only the brand and last 4 digits, the full number was never stored
	public record ExportedPayment(String type, String status, int amountCents, String cardBrand, String cardLast4,
			Instant createdAt) {
	}

	public record ExportedBooking(Long id, BookingStatus status, String movie, String cinema, String hall,
			Instant startsAt, List<ExportedSeat> seats, int totalCents, String ticketCode, Instant createdAt,
			Instant paidAt, Instant refundedAt, Instant checkedInAt, List<ExportedPayment> payments) {
	}

}
