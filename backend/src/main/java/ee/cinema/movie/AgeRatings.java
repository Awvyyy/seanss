package ee.cinema.movie;

import java.util.List;

// estonian film ratings: PERE = family, L = allowed, MS = recommended age, K = strictly from that age
public final class AgeRatings {

	public static final List<String> ALL = List.of("PERE", "L", "MS-6", "MS-12", "K-12", "K-14", "K-16", "K-18");

	private AgeRatings() {
	}

}
