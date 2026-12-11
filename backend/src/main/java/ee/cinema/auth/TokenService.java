package ee.cinema.auth;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

import lombok.RequiredArgsConstructor;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import ee.cinema.config.AppProperties;
import ee.cinema.user.User;

@Service
@RequiredArgsConstructor
public class TokenService {

	private final JwtEncoder encoder;

	private final AppProperties props;

	private final Clock clock;

	public String issue(User user) {
		Instant now = clock.instant();
		JwtClaimsSet claims = JwtClaimsSet.builder()
			.issuer("cinema-project")
			.issuedAt(now)
			.expiresAt(now.plus(props.jwt().ttl()))
			.subject(String.valueOf(user.getId()))
			.claim("email", user.getEmail())
			.claim("roles", List.of(user.getRole().name()))
			.build();
		// without HS256 in the header the encoder goes looking for an RSA key and blows up
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
		return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
	}

}
