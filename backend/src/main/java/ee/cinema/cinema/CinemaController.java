package ee.cinema.cinema;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import lombok.RequiredArgsConstructor;

import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/cinemas")
@RequiredArgsConstructor
public class CinemaController {

	private final CinemaRepository cinemas;

	private final SeatRepository seats;

	@GetMapping
	@Transactional(readOnly = true)
	public List<CinemaOverview> list() {
		Map<Long, long[]> stats = new HashMap<>();
		for (Object[] row : seats.statsPerCinema()) {
			stats.put((Long) row[0], new long[] { ((Number) row[1]).longValue(), ((Number) row[2]).longValue(),
					((Number) row[3]).longValue() });
		}
		return cinemas.findAllByOrderByNameAsc().stream().map(c -> {
			long[] s = stats.getOrDefault(c.getId(), new long[3]);
			return new CinemaOverview(c.getId(), c.getName(), c.getAddress(), c.getDistrict(), s[0], s[1], s[2]);
		}).toList();
	}

}
