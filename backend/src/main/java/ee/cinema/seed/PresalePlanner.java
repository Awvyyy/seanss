package ee.cinema.seed;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.stream.Collectors;

import ee.cinema.cinema.SeatType;

// decides which seats of a demo screening were already sold at the box office. no db in here.
// every film gets its own popularity (20-70% of the hall), each screening wobbles a bit around it,
// and the middle of the hall goes first, like it does in a real cinema
final class PresalePlanner {

	static final double MIN_SHARE = 0.20;

	static final double MAX_SHARE = 0.70;

	record SeatSpot(long id, int row, int number, SeatType type) {
	}

	private PresalePlanner() {
	}

	// random but fixed per film, so a restart doesnt reshuffle how popular a film is
	static double filmShare(long movieId) {
		return MIN_SHARE + (MAX_SHARE - MIN_SHARE) * new Random(movieId * 7919L).nextDouble();
	}

	// +-8 points per screening, evenings a little fuller, never outside 20-70%
	static double screeningShare(long movieId, long screeningId, boolean evening) {
		double wobble = (new Random(screeningId * 104729L).nextDouble() - 0.5) * 0.16;
		double share = filmShare(movieId) + wobble + (evening ? 0.05 : 0);
		return Math.clamp(share, MIN_SHARE, MAX_SHARE);
	}

	// share counts the whole hall, seats somebody already holds count towards it too
	static List<SeatSpot> pick(List<SeatSpot> hall, Set<Long> taken, double share, long seed) {
		if (hall.isEmpty()) {
			return List.of();
		}
		int target = (int) Math.round(share * hall.size()) - taken.size();
		if (target <= 0) {
			return List.of();
		}
		int lastRow = hall.stream().mapToInt(SeatSpot::row).max().orElse(1);
		Map<Integer, Long> rowLengths = hall.stream().collect(Collectors.groupingBy(SeatSpot::row, Collectors.counting()));
		Random random = new Random(seed);
		// lower score = sold first: rows around 60% back and seats near the middle of their row,
		// plus enough noise that it doesnt look like a perfect block
		record Scored(SeatSpot seat, double score) {
		}
		return hall.stream()
			.filter(s -> !taken.contains(s.id()))
			.map(s -> {
				double rowPos = lastRow == 1 ? 0.6 : (s.row() - 1) / (double) (lastRow - 1);
				long rowLength = rowLengths.get(s.row());
				double colPos = Math.abs(s.number() - (rowLength + 1) / 2.0) / Math.max(1, rowLength / 2.0);
				double score = 1.2 * Math.abs(rowPos - 0.6) + 0.8 * colPos + 0.9 * random.nextDouble();
				return new Scored(s, score);
			})
			.sorted(Comparator.comparingDouble(Scored::score))
			.limit(target)
			.map(Scored::seat)
			.toList();
	}

}
