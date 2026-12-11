package ee.cinema.booking;

// PENDING -> PAID -> REFUNDED
// PENDING -> EXPIRED (didnt pay in time) / CANCELLED (gave up or picked other seats)
public enum BookingStatus {
	PENDING, PAID, CANCELLED, EXPIRED, REFUNDED
}
