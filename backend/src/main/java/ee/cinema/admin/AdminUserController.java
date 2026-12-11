package ee.cinema.admin;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import ee.cinema.admin.AdminDtos.UserView;
import ee.cinema.auth.CurrentUser;
import ee.cinema.booking.BookingRepository;
import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.common.PageDto;
import ee.cinema.user.Role;
import ee.cinema.user.User;
import ee.cinema.user.UserRepository;

@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
public class AdminUserController {

	private final UserRepository users;

	private final BookingRepository bookings;

	@GetMapping
	@Transactional(readOnly = true)
	public PageDto<UserView> list(@RequestParam(defaultValue = "") String q, @RequestParam(required = false) Role role,
			@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
		var pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100), Sort.by(Sort.Direction.DESC, "createdAt"));
		var found = users.searchForAdmin(likePattern(q), role, pageable);
		Map<Long, Long> tickets = found.isEmpty() ? Map.of()
				: bookings.countPaidPerUser(found.map(User::getId).toList()).stream()
					.collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
		return PageDto.of(found, u -> UserView.from(u, tickets.getOrDefault(u.getId(), 0L)));
	}

	// takes effect on the next request, roles are read from the db and not from the token
	@PutMapping("/{id}/role")
	@Transactional
	public UserView changeRole(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
			@Valid @RequestBody RoleChange request) {
		// nobody can lock themselves out, and since only admins get here there is always one admin left
		if (id == CurrentUser.id(jwt)) {
			throw new ApiException(ErrorCode.OWN_ROLE, "You cannot change your own role");
		}
		User user = users.findById(id)
			.filter(u -> u.getDeletedAt() == null && !u.getEmail().endsWith("@seanss.internal"))
			.orElseThrow(() -> ApiException.notFound("User"));
		user.setRole(request.role());
		long paid = bookings.countPaidPerUser(List.of(id)).stream().mapToLong(row -> (Long) row[1]).sum();
		return UserView.from(user, paid);
	}

	public record RoleChange(@NotNull Role role) {
	}

	// "mari" -> "%mari%", with % and _ taken literally
	static String likePattern(String q) {
		String term = q.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
		return "%" + term + "%";
	}

}
