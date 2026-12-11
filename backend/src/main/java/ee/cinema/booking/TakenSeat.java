package ee.cinema.booking;

public record TakenSeat(Long seatId, BookingStatus status, Long userId) {
}
