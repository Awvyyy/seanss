package ee.cinema.staff;

import java.util.Locale;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import ee.cinema.auth.CurrentUser;
import ee.cinema.common.Languages;

// STAFF and ADMIN only, see SecurityConfig
@RestController
@RequestMapping("/api/staff/tickets")
@RequiredArgsConstructor
public class TicketCheckController {

	private final TicketCheckService service;

	// always 200: "already used" is an answer for the person at the door, not an api error
	@PostMapping("/check")
	public TicketCheck.Response check(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TicketCheck.Request request,
			Locale locale) {
		return service.check(request.code(), request.cinemaId(), CurrentUser.id(jwt), Languages.resolve(locale));
	}

}
