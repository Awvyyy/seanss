package ee.cinema.seed;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.LongStream;

import org.junit.jupiter.api.Test;

import ee.cinema.cinema.SeatType;
import ee.cinema.seed.PresalePlanner.SeatSpot;

class PresalePlannerTest {

	// 10 rows of 14, like hall 1 in Kino Kesklinn
	private static List<SeatSpot> hall() {
		List<SeatSpot> seats = new ArrayList<>();
		long id = 1;
		for (int row = 1; row <= 10; row++) {
			for (int n = 1; n <= 14; n++) {
				seats.add(new SeatSpot(id++, row, n, row > 8 ? SeatType.VIP : SeatType.STANDARD));
			}
		}
		return seats;
	}

	@Test
	void everyFilmAndScreeningStaysBetween20And70Percent() {
		LongStream.rangeClosed(1, 500).forEach(id -> {
			assertThat(PresalePlanner.filmShare(id)).isBetween(0.20, 0.70);
			assertThat(PresalePlanner.screeningShare(id % 16, id, id % 2 == 0)).isBetween(0.20, 0.70);
		});
		// and films really differ from each other, not all the same number
		double min = LongStream.rangeClosed(1, 16).mapToDouble(PresalePlanner::filmShare).min().orElseThrow();
		double max = LongStream.rangeClosed(1, 16).mapToDouble(PresalePlanner::filmShare).max().orElseThrow();
		assertThat(max - min).isGreaterThan(0.2);
	}

	@Test
	void picksTheShareOfTheHallAndLeavesTakenSeatsAlone() {
		List<SeatSpot> hall = hall();
		Set<Long> taken = Set.of(50L, 51L, 52L);

		List<SeatSpot> sold = PresalePlanner.pick(hall, taken, 0.5, 42);

		// half of 140, the 3 seats somebody already holds count towards it
		assertThat(sold).hasSize(70 - 3);
		assertThat(sold).extracting(SeatSpot::id).doesNotContainAnyElementsOf(taken).doesNotHaveDuplicates();
		// same input, same seats: a restart does not reshuffle the hall
		assertThat(PresalePlanner.pick(hall, taken, 0.5, 42)).isEqualTo(sold);
	}

	@Test
	void theMiddleOfTheHallSellsFirst() {
		List<SeatSpot> sold = PresalePlanner.pick(hall(), Set.of(), 0.3, 7);

		long middle = sold.stream().filter(s -> s.number() >= 5 && s.number() <= 10).count();
		long edges = sold.stream().filter(s -> s.number() <= 2 || s.number() >= 13).count();
		assertThat(middle).isGreaterThan(edges * 3);
	}

	@Test
	void nothingToSellWhenTheHallIsAlreadyFullEnough() {
		List<SeatSpot> hall = hall();
		Set<Long> taken = new java.util.HashSet<>();
		hall.stream().limit(100).forEach(s -> taken.add(s.id()));

		assertThat(PresalePlanner.pick(hall, taken, 0.5, 1)).isEmpty();
	}

}
