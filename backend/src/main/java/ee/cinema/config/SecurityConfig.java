package ee.cinema.config;

import java.io.IOException;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.DelegatingRequestMatcherHeaderWriter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.security.web.header.writers.StaticHeadersWriter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;

import ee.cinema.auth.LiveRoleConverter;

@Configuration
public class SecurityConfig {

	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, LiveRoleConverter roleConverter) throws Exception {
		http
			// token goes in the Authorization header, not cookies, so no csrf needed
			.csrf(AbstractHttpConfigurer::disable)
			.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
			.authorizeHttpRequests(auth -> auth
				.requestMatchers("/api/admin/**").hasRole("ADMIN")
				.requestMatchers("/api/staff/**").hasAnyRole("STAFF", "ADMIN")
				.requestMatchers(HttpMethod.POST, "/api/auth/register", "/api/auth/login").permitAll()
				.requestMatchers(HttpMethod.GET, "/api/movies/**", "/api/cinemas/**", "/api/screenings/**", "/api/seo/**")
				.permitAll()
				.requestMatchers("/actuator/health", "/actuator/health/readiness", "/v3/api-docs/**", "/swagger-ui/**",
						"/swagger-ui.html", "/error").permitAll()
				.anyRequest().authenticated())
			.oauth2ResourceServer(oauth -> oauth
				.jwt(jwt -> jwt.jwtAuthenticationConverter(roleConverter))
				.authenticationEntryPoint((request, response, ex) -> writeError(response, 401, "UNAUTHORIZED")))
			.exceptionHandling(e -> e
				.authenticationEntryPoint((request, response, ex) -> writeError(response, 401, "UNAUTHORIZED"))
				.accessDeniedHandler((request, response, ex) -> writeError(response, 403, "FORBIDDEN")))
			// spring already sends nosniff, X-Frame-Options DENY, no-store and HSTS (on https).
			// the page itself gets its headers from nginx, the api only answers json and the odd bit of text
			.headers(h -> h
				.referrerPolicy(r -> r.policy(ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
				.addHeaderWriter(new DelegatingRequestMatcherHeaderWriter(
						PathPatternRequestMatcher.pathPattern("/api/**"),
						new StaticHeadersWriter("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"))));
		return http.build();
	}

	private static void writeError(HttpServletResponse response, int status, String code) throws IOException {
		response.setStatus(status);
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		response.getWriter().write("{\"status\":" + status + ",\"code\":\"" + code + "\",\"message\":\"" + code + "\"}");
	}

}
