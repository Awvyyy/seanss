package ee.cinema.user;

import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import lombok.RequiredArgsConstructor;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import ee.cinema.auth.AttemptLimiter;
import ee.cinema.booking.Booking;
import ee.cinema.booking.BookingRepository;
import ee.cinema.booking.BookingSeatRepository;
import ee.cinema.booking.BookingStatus;
import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.payment.Payment;
import ee.cinema.payment.PaymentRepository;
import ee.cinema.user.DataExport.ExportedBooking;
import ee.cinema.user.DataExport.ExportedPayment;
import ee.cinema.user.DataExport.ExportedSeat;

@Service
@RequiredArgsConstructor
public class ProfileService {

	private final UserRepository users;

	private final BookingRepository bookings;

	private final BookingSeatRepository bookingSeats;

	private final PaymentRepository payments;

	private final PasswordEncoder passwordEncoder;

	private final AttemptLimiter limiter;

	private final Clock clock;

	@Transactional
	public UserDto updateName(long userId, String fullName) {
		User user = load(userId);
		user.setFullName(fullName.trim());
		return UserDto.from(user);
	}

	@Transactional
	public void changePassword(long userId, String currentPassword, String newPassword) {
		User user = load(userId);
		verifyPassword(user, currentPassword);
		user.setPasswordHash(passwordEncoder.encode(newPassword));
	}

	// everything we keep about the person, as one json file (GDPR art. 15 and 20)
	@Transactional(readOnly = true)
	public DataExport export(long userId, String lang) {
		User user = load(userId);
		List<Booking> list = bookings.findForUser(userId, List.of(BookingStatus.values()));
		Map<Long, List<Payment>> paymentsByBooking = list.isEmpty() ? Map.of()
				: payments.findByBookingIdInOrderByIdAsc(list.stream().map(Booking::getId).toList()).stream()
					.collect(Collectors.groupingBy(p -> p.getBooking().getId()));

		List<ExportedBooking> exported = list.stream()
			.sorted(Comparator.comparing(Booking::getCreatedAt))
			.map(b -> {
				var s = b.getScreening();
				var seats = b.getSeats().stream()
					.map(bs -> new ExportedSeat(bs.getSeat().getRowNo(), bs.getSeat().getSeatNo(), bs.getSeat().getType(),
							bs.getPriceCents()))
					.sorted(Comparator.comparingInt(ExportedSeat::row).thenComparingInt(ExportedSeat::seat))
					.toList();
				var paid = paymentsByBooking.getOrDefault(b.getId(), List.of()).stream()
					.map(p -> new ExportedPayment(p.getType().name(), p.getStatus().name(), p.getAmountCents(),
							p.getCardBrand(), p.getCardLast4(), p.getCreatedAt()))
					.toList();
				return new ExportedBooking(b.getId(), b.getStatus(), s.getMovie().text(lang).getTitle(),
						s.getHall().getCinema().getName(), s.getHall().getName(), s.getStartsAt(), seats,
						b.getTotalCents(), b.getTicketCode(), b.getCreatedAt(), b.getPaidAt(), b.getRefundedAt(),
						b.getCheckedInAt(), paid);
			})
			.toList();

		return new DataExport(clock.instant(), new DataExport.Account(user.getId(), user.getEmail(), user.getFullName(),
				user.getRole(), user.getCreatedAt()), exported);
	}

	// the row stays (bookings and payments must be kept for accounting), but nothing in it points at the person anymore.
	// the token stops working right away, LiveRoleConverter checks deletedAt
	@Transactional
	public void deleteAccount(long userId, String password) {
		User user = load(userId);
		verifyPassword(user, password);
		if (user.getRole() == Role.ADMIN && users.countByRoleAndDeletedAtIsNull(Role.ADMIN) <= 1) {
			throw new ApiException(ErrorCode.LAST_ADMIN, "The last admin cannot delete their account");
		}
		Instant now = clock.instant();
		if (bookings.countLiveTickets(userId, now) > 0) {
			throw new ApiException(ErrorCode.HAS_UPCOMING_TICKETS, "Refund or use the upcoming tickets first");
		}

		// bulk updates clear the persistence context, so the user is loaded again after them
		bookings.cancelPendingOfUser(userId);
		bookingSeats.releaseSeatsOfClosedBookings();

		User gone = users.findById(userId).orElseThrow();
		gone.setEmail("deleted-" + userId + "@deleted.invalid");
		gone.setFullName("Deleted user");
		gone.setPasswordHash("!");
		gone.setRole(Role.USER);
		gone.setDeletedAt(now);
	}

	private User load(long userId) {
		return users.findById(userId)
			.filter(u -> u.getDeletedAt() == null)
			.orElseThrow(() -> ApiException.notFound("User"));
	}

	private void verifyPassword(User user, String password) {
		String key = "password:" + user.getId();
		limiter.check(key, AttemptLimiter.PASSWORD_PER_USER);
		if (!passwordEncoder.matches(password, user.getPasswordHash())) {
			limiter.hit(key, AttemptLimiter.PASSWORD_PER_USER);
			throw new ApiException(ErrorCode.WRONG_PASSWORD, "Current password is wrong");
		}
		limiter.clear(key);
	}

}
