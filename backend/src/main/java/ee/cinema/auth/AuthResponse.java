package ee.cinema.auth;

import ee.cinema.user.UserDto;

public record AuthResponse(String token, UserDto user) {
}
