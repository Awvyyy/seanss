package ee.cinema.admin;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import ee.cinema.admin.AdminDtos.HallView;
import ee.cinema.admin.AdminDtos.ScreeningForm;
import ee.cinema.admin.AdminDtos.ScreeningView;
import ee.cinema.booking.BookingChannel;
import ee.cinema.booking.BookingRepository;
import ee.cinema.booking.BookingSeatRepository;
import ee.cinema.booking.BookingStatus;
import ee.cinema.cinema.Hall;
import ee.cinema.cinema.HallRepository;
import ee.cinema.cinema.SeatRepository;
import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.common.Languages;
import ee.cinema.common.Zones;
import ee.cinema.config.AppProperties;
import ee.cinema.movie.Movie;
import ee.cinema.movie.MovieRepository;
import ee.cinema.screening.Screening;
import ee.cinema.screening.ScreeningRepository;

@Service
@RequiredArgsConstructor
public class AdminScreeningService {

	private static final List<BookingStatus> LIVE_STATUSES = List.of(BookingStatus.PENDING, BookingStatus.PAID,
			BookingStatus.REFUNDED);

	private final ScreeningRepository screenings;

	private final MovieRepository movies;

	private final HallRepository halls;

	private final SeatRepository seats;

	private final BookingRepository bookings;

	private final BookingSeatRepository bookingSeats;

	private final AppProperties props;

	private final Clock clock;

	@Transactional(readOnly = true)
	public List<ScreeningView> list(LocalDate date, Long cinemaId, Long movieId, String lang) {
		LocalDate day = date != null ? date : Zones.today(clock);
		List<Screening> list = screenings.findForAdmin(Zones.startOfDay(day), Zones.startOfDay(day.plusDays(1)),
				cinemaId, movieId);
		if (list.isEmpty()) {
			return List.of();
		}

		Map<Long, Long> sold = new HashMap<>();
		for (Object[] row : bookingSeats.countSold(list.stream().map(Screening::getId).toList())) {
			sold.put((Long) row[0], (Long) row[1]);
		}
		Map<Long, Long> seatTotals = seatCountsPerHall();
		return list.stream()
			.map(s -> toView(s, lang, sold.getOrDefault(s.getId(), 0L), seatTotals.getOrDefault(s.getHall().getId(), 0L)))
			.toList();
	}

	@Transactional(readOnly = true)
	public List<HallView> halls() {
		Map<Long, Long> seatTotals = seatCountsPerHall();
		return halls.findAllWithCinema().stream()
			.map(h -> new HallView(h.getId(), h.getName(), h.getCinema().getId(), h.getCinema().getName(),
					seatTotals.getOrDefault(h.getId(), 0L)))
			.toList();
	}

	@Transactional
	public ScreeningView create(ScreeningForm form) {
		Screening screening = new Screening();
		apply(screening, form, null);
		screenings.saveAndFlush(screening);
		return toView(screening, Languages.FALLBACK, 0, seats.countByHallId(screening.getHall().getId()));
	}

	@Transactional
	public ScreeningView update(long id, ScreeningForm form) {
		bookings.expireOverdue(clock.instant());
		Screening screening = screenings.findDetailed(id).orElseThrow(() -> ApiException.notFound("Screening"));
		ensureNoLiveBookings(id);
		// box office seats belong to the old hall/time, the presale filler sells this one again later
		bookings.deleteBoxOfficeForScreening(id);
		screening = screenings.findDetailed(id).orElseThrow(() -> ApiException.notFound("Screening"));
		apply(screening, form, id);
		screenings.saveAndFlush(screening);
		return toView(screening, Languages.FALLBACK, 0, seats.countByHallId(screening.getHall().getId()));
	}

	@Transactional
	public void delete(long id) {
		bookings.expireOverdue(clock.instant());
		if (!screenings.existsById(id)) {
			throw ApiException.notFound("Screening");
		}
		ensureNoLiveBookings(id);
		// abandoned/cancelled carts would block the FK, nobody needs them anyway
		bookings.deleteDeadForScreening(id);
		bookings.deleteBoxOfficeForScreening(id);
		screenings.deleteById(id);
	}

	private void ensureNoLiveBookings(long screeningId) {
		if (bookings.countByScreeningIdAndStatusInAndChannel(screeningId, LIVE_STATUSES, BookingChannel.WEB) > 0) {
			throw new ApiException(ErrorCode.SCREENING_HAS_BOOKINGS, "Screening already has bookings");
		}
	}

	private void apply(Screening screening, ScreeningForm form, Long excludeId) {
		Movie movie = movies.findById(form.movieId()).orElseThrow(() -> ApiException.notFound("Movie"));
		if (!movie.isActive()) {
			throw ApiException.validation("Movie is not active");
		}
		Hall hall = halls.findWithCinema(form.hallId()).orElseThrow(() -> ApiException.notFound("Hall"));

		Instant start = form.startsAt().atZone(Zones.TALLINN).toInstant();
		if (!start.isAfter(clock.instant())) {
			throw ApiException.validation("Screening must start in the future");
		}
		Instant end = start.plus(Duration.ofMinutes(movie.getDurationMin()));

		Duration gap = props.screening().cleaningBreak();
		if (screenings.countOverlapping(hall.getId(), start.minus(gap), end.plus(gap), excludeId) > 0) {
			throw new ApiException(ErrorCode.SCREENING_OVERLAP,
					"Hall is busy at this time (incl. " + gap.toMinutes() + " min cleaning break)");
		}

		screening.setMovie(movie);
		screening.setHall(hall);
		screening.setStartsAt(start);
		screening.setEndsAt(end);
		screening.setFormat(form.format());
		screening.setLanguage(form.language());
		screening.setSubtitleList(form.subtitles());
		screening.setBasePriceCents(form.basePriceCents());
	}

	private Map<Long, Long> seatCountsPerHall() {
		Map<Long, Long> result = new HashMap<>();
		for (Object[] row : seats.countPerHall()) {
			result.put((Long) row[0], (Long) row[1]);
		}
		return result;
	}

	private static ScreeningView toView(Screening s, String lang, long sold, long total) {
		return new ScreeningView(s.getId(), s.getMovie().getId(), s.getMovie().text(lang).getTitle(),
				s.getHall().getCinema().getId(), s.getHall().getCinema().getName(), s.getHall().getId(),
				s.getHall().getName(), s.getStartsAt(), s.getStartsAt().atZone(Zones.TALLINN).toLocalDateTime(),
				s.getEndsAt(), s.getFormat(), s.getLanguage(), s.subtitleList(), s.getBasePriceCents(), sold, total);
	}

}
