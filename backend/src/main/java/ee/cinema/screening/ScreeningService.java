package ee.cinema.screening;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import ee.cinema.booking.BookingSeatRepository;
import ee.cinema.booking.BookingStatus;
import ee.cinema.booking.TakenSeat;
import ee.cinema.cinema.CinemaDto;
import ee.cinema.cinema.Seat;
import ee.cinema.cinema.SeatRepository;
import ee.cinema.common.ApiException;
import ee.cinema.config.AppProperties;
import ee.cinema.movie.MovieDtos.MovieBrief;
import ee.cinema.screening.ScreeningDtos.ScreeningDetails;
import ee.cinema.screening.ScreeningDtos.SeatMap;
import ee.cinema.screening.ScreeningDtos.SeatRow;
import ee.cinema.screening.ScreeningDtos.SeatStatus;
import ee.cinema.screening.ScreeningDtos.SeatView;

@Service
@RequiredArgsConstructor
public class ScreeningService {

	private final ScreeningRepository screenings;

	private final SeatRepository seats;

	private final BookingSeatRepository bookingSeats;

	private final AppProperties props;

	private final Clock clock;

	@Transactional(readOnly = true)
	public ScreeningDetails details(long id, String lang) {
		Screening s = screenings.findDetailed(id).orElseThrow(() -> ApiException.notFound("Screening"));
		return new ScreeningDetails(s.getId(), s.getStartsAt(), s.getEndsAt(), s.getFormat(), s.getLanguage(),
				s.subtitleList(), s.getBasePriceCents(), MovieBrief.of(s.getMovie(), lang),
				CinemaDto.from(s.getHall().getCinema()), s.getHall().getName(), isBookingOpen(s));
	}

	@Transactional(readOnly = true)
	public SeatMap seatMap(long screeningId, Long currentUserId) {
		Screening screening = screenings.findById(screeningId)
			.orElseThrow(() -> ApiException.notFound("Screening"));
		Instant now = clock.instant();

		Map<Long, TakenSeat> taken = bookingSeats.findTaken(screeningId, now).stream()
			.collect(Collectors.toMap(TakenSeat::seatId, Function.identity(), (a, b) -> a));

		Map<Integer, List<SeatView>> rows = new TreeMap<>();
		for (Seat seat : seats.findByHallIdOrderByRowNoAscSeatNoAsc(screening.getHall().getId())) {
			rows.computeIfAbsent(seat.getRowNo(), r -> new ArrayList<>())
				.add(new SeatView(seat.getId(), seat.getSeatNo(), seat.getType(),
						seat.getType().priceCents(screening.getBasePriceCents()),
						statusOf(taken.get(seat.getId()), currentUserId)));
		}

		List<SeatRow> rowList = rows.entrySet().stream().map(e -> new SeatRow(e.getKey(), e.getValue())).toList();
		return new SeatMap(screeningId, isBookingOpen(screening), props.booking().maxSeats(), rowList);
	}

	public boolean isBookingOpen(Screening screening) {
		return screening.getStartsAt().isAfter(clock.instant()) && screening.getMovie().isActive();
	}

	private static SeatStatus statusOf(TakenSeat taken, Long currentUserId) {
		if (taken == null) {
			return SeatStatus.FREE;
		}
		if (taken.status() == BookingStatus.PAID) {
			return SeatStatus.SOLD;
		}
		// so when you go back from checkout you see your own seats instead of "taken"
		return taken.userId().equals(currentUserId) ? SeatStatus.MINE : SeatStatus.HELD;
	}

}
