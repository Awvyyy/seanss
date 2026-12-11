package ee.cinema.cinema;

public enum SeatType {

	STANDARD(100),
	VIP(150);

	private final int pricePercent;

	SeatType(int pricePercent) {
		this.pricePercent = pricePercent;
	}

	public int priceCents(int basePriceCents) {
		// +50 so it rounds to the nearest cent instead of always down
		return (basePriceCents * pricePercent + 50) / 100;
	}

}
