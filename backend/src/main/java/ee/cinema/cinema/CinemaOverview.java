package ee.cinema.cinema;

// cinema + a few numbers for the cinemas page. a cinema with no halls yet just gets zeros
public record CinemaOverview(Long id, String name, String address, String district, long hallCount, long seatCount,
		long vipSeatCount) {

}
