package ee.cinema.user;

import java.time.Instant;

public record UserDto(Long id, String email, String fullName, Role role, Instant memberSince) {

	public static UserDto from(User user) {
		return new UserDto(user.getId(), user.getEmail(), user.getFullName(), user.getRole(), user.getCreatedAt());
	}

}
