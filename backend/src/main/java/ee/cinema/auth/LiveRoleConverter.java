package ee.cinema.auth;

import java.util.List;

import lombok.RequiredArgsConstructor;

import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import ee.cinema.user.Role;
import ee.cinema.user.UserRepository;

// the role is read from the db on every request instead of trusting the "roles" claim.
// a token lives 24h, and a demoted admin or a deleted account should lose access now, not tomorrow
@Component
@RequiredArgsConstructor
public class LiveRoleConverter implements Converter<Jwt, AbstractAuthenticationToken> {

	private final UserRepository users;

	@Override
	public AbstractAuthenticationToken convert(Jwt jwt) {
		Role role = users.findActiveRole(Long.parseLong(jwt.getSubject()))
			.orElseThrow(() -> new InvalidBearerTokenException("Account no longer exists"));
		return new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority("ROLE_" + role.name())),
				jwt.getSubject());
	}

}
