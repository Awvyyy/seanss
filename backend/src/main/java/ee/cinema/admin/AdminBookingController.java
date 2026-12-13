package ee.cinema.admin;

import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import ee.cinema.admin.AdminDtos.BookingView;
import ee.cinema.booking.Booking;
import ee.cinema.booking.BookingRepository;
import ee.cinema.booking.BookingSeat;
import ee.cinema.booking.BookingStatus;
import ee.cinema.cinema.Seat;
import ee.cinema.common.Languages;
import ee.cinema.common.PageDto;

@RestController
@RequestMapping("/api/admin/bookings")
@RequiredArgsConstructor
public class AdminBookingController {

	private final BookingRepository bookings;

	private final Clock clock;

	@GetMapping
	@Transactional(readOnly = true)
	public PageDto<BookingView> list(@RequestParam(required = false) BookingStatus status,
			@RequestParam(defaultValue = "") String q,
			@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, Locale locale) {
		String lang = Languages.resolve(locale);
		Instant now = clock.instant();
		var pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100), Sort.by(Sort.Direction.DESC, "createdAt"));
		// "1120" or "#1120" also finds that booking by number, anything else only matches email and ticket code
		String term = q.trim();
		String pattern = term.isEmpty() ? null : AdminUserController.likePattern(term);
		long id = term.matches("#?\\d{1,18}") ? Long.parseLong(term.replace("#", "")) : -1;
		return PageDto.of(bookings.searchForAdmin(status, pattern, id, now, pageable), b -> toView(b, lang, now));
	}

	private static BookingView toView(Booking b, String lang, Instant now) {
		var s = b.getScreening();
		BookingStatus status = b.getStatus() == BookingStatus.PENDING && !b.getExpiresAt().isAfter(now)
				? BookingStatus.EXPIRED : b.getStatus();
		List<String> seats = b.getSeats().stream()
			.map(BookingSeat::getSeat)
			.sorted(Comparator.comparingInt(Seat::getRowNo)
				.thenComparingInt(Seat::getSeatNo))
			.map(seat -> seat.getRowNo() + "-" + seat.getSeatNo())
			.toList();
		return new BookingView(b.getId(), status, b.getUser().getEmail(), b.getUser().getFullName(), s.getId(),
				s.getMovie().text(lang).getTitle(), s.getHall().getCinema().getName(), s.getHall().getName(),
				s.getStartsAt(), seats, b.getTotalCents(), b.getCreatedAt(), b.getPaidAt(), b.getRefundedAt());
	}

}
