package ee.cinema.booking;

import java.util.List;
import java.util.Locale;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import ee.cinema.auth.CurrentUser;
import ee.cinema.booking.BookingDtos.BookingView;
import ee.cinema.booking.BookingDtos.CreateBookingRequest;
import ee.cinema.common.Languages;
import ee.cinema.payment.PaymentRequest;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

	private final BookingService bookingService;

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public BookingView create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateBookingRequest request,
			Locale locale) {
		return bookingService.create(CurrentUser.id(jwt), request, Languages.resolve(locale));
	}

	@GetMapping("/my")
	public List<BookingView> my(@AuthenticationPrincipal Jwt jwt, Locale locale) {
		return bookingService.my(CurrentUser.id(jwt), Languages.resolve(locale));
	}

	@GetMapping("/{id}")
	public BookingView get(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, Locale locale) {
		return bookingService.get(CurrentUser.id(jwt), id, Languages.resolve(locale));
	}

	@DeleteMapping("/{id}")
	public ResponseEntity<Void> cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
		bookingService.cancel(CurrentUser.id(jwt), id);
		return ResponseEntity.noContent().build();
	}

	@PostMapping("/{id}/pay")
	public BookingView pay(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
			@Valid @RequestBody PaymentRequest request, Locale locale) {
		return bookingService.pay(CurrentUser.id(jwt), id, request, Languages.resolve(locale));
	}

	@PostMapping("/{id}/refund")
	public BookingView refund(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, Locale locale) {
		return bookingService.refund(CurrentUser.id(jwt), id, Languages.resolve(locale));
	}

}
