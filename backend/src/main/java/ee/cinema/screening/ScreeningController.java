package ee.cinema.screening;

import java.util.Locale;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import ee.cinema.auth.CurrentUser;
import ee.cinema.common.Languages;
import ee.cinema.screening.ScreeningDtos.ScreeningDetails;
import ee.cinema.screening.ScreeningDtos.SeatMap;

@RestController
@RequestMapping("/api/screenings")
@RequiredArgsConstructor
public class ScreeningController {

	private final ScreeningService screeningService;

	@GetMapping("/{id}")
	public ScreeningDetails details(@PathVariable long id, Locale locale) {
		return screeningService.details(id, Languages.resolve(locale));
	}

	// public endpoint, jwt is optional here. if its there we can mark the users own held seats
	@GetMapping("/{id}/seats")
	public SeatMap seats(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
		return screeningService.seatMap(id, CurrentUser.idOrNull(jwt));
	}

}
