package ee.cinema.user;

import java.time.LocalDate;
import java.util.Locale;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import ee.cinema.auth.CurrentUser;
import ee.cinema.auth.PasswordRules;
import ee.cinema.common.Languages;
import ee.cinema.common.Zones;

@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class ProfileController {

	private final ProfileService profileService;

	@PutMapping
	public UserDto updateProfile(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody UpdateProfileRequest request) {
		return profileService.updateName(CurrentUser.id(jwt), request.fullName());
	}

	@PutMapping("/password")
	public ResponseEntity<Void> changePassword(@AuthenticationPrincipal Jwt jwt,
			@Valid @RequestBody ChangePasswordRequest request) {
		profileService.changePassword(CurrentUser.id(jwt), request.currentPassword(), request.newPassword());
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/export")
	public ResponseEntity<DataExport> export(@AuthenticationPrincipal Jwt jwt, Locale locale) {
		String file = "seanss-data-" + LocalDate.now(Zones.TALLINN) + ".json";
		return ResponseEntity.ok()
			.header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(file).build().toString())
			.body(profileService.export(CurrentUser.id(jwt), Languages.resolve(locale)));
	}

	// POST, not DELETE: a body on DELETE gets dropped by some proxies, and the password has to come along
	@PostMapping("/delete")
	public ResponseEntity<Void> deleteAccount(@AuthenticationPrincipal Jwt jwt,
			@Valid @RequestBody DeleteAccountRequest request) {
		profileService.deleteAccount(CurrentUser.id(jwt), request.password());
		return ResponseEntity.noContent().build();
	}

	public record UpdateProfileRequest(@NotBlank @Size(max = 100) String fullName) {
	}

	public record ChangePasswordRequest(@NotBlank String currentPassword,
			@NotBlank @Size(min = 8, max = 100)
			@Pattern(regexp = PasswordRules.REGEX, message = PasswordRules.MESSAGE) String newPassword) {
	}

	public record DeleteAccountRequest(@NotBlank @Size(max = 100) String password) {
	}

}
