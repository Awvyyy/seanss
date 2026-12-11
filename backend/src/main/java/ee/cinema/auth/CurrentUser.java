package ee.cinema.auth;

import org.springframework.security.oauth2.jwt.Jwt;

import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;

public final class CurrentUser {

	private CurrentUser() {
	}

	public static long id(Jwt jwt) {
		if (jwt == null) {
			throw new ApiException(ErrorCode.UNAUTHORIZED);
		}
		return Long.parseLong(jwt.getSubject());
	}

	public static Long idOrNull(Jwt jwt) {
		return jwt == null ? null : Long.parseLong(jwt.getSubject());
	}

}
