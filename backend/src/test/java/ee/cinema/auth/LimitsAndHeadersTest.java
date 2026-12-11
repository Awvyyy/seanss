package ee.cinema.auth;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import ee.cinema.IntegrationTestBase;
import ee.cinema.user.Role;
import ee.cinema.user.User;

class LimitsAndHeadersTest extends IntegrationTestBase {

	private static RequestPostProcessor from(String ip) {
		return request -> {
			request.setRemoteAddr(ip);
			return request;
		};
	}

	private ResultActions login(String email, String password, String ip) throws Exception {
		return mvc.perform(post("/api/auth/login").with(from(ip)).contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, password)));
	}

	private ResultActions register(String ip) throws Exception {
		return mvc.perform(post("/api/auth/register").with(from(ip)).contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\": \"r-%s@test.ee\", \"password\": \"%s\", \"fullName\": \"Mari\"}"
				.formatted(UUID.randomUUID(), PASSWORD)));
	}

	@Test
	void accountLocksForAWhileAfterFiveWrongPasswords() throws Exception {
		User user = newUser();
		for (int i = 0; i < 5; i++) {
			login(user.getEmail(), "wrong-pass-" + i, "203.0.113.1").andExpect(status().isUnauthorized());
		}
		// even the right password has to wait now, otherwise the lock would tell a guesser when they got it right
		login(user.getEmail(), PASSWORD, "203.0.113.2")
			.andExpect(status().isTooManyRequests())
			.andExpect(header().exists("Retry-After"))
			.andExpect(jsonPath("$.code").value("TOO_MANY_ATTEMPTS"))
			.andExpect(jsonPath("$.retryAfter").isNumber());

		User other = newUser();
		login(other.getEmail(), PASSWORD, "203.0.113.1").andExpect(status().isOk());
	}

	@Test
	void successfulLoginClearsTheCount() throws Exception {
		User user = newUser();
		for (int i = 0; i < 4; i++) {
			login(user.getEmail(), "wrong-pass-" + i, "203.0.113.3").andExpect(status().isUnauthorized());
		}
		login(user.getEmail(), PASSWORD, "203.0.113.3").andExpect(status().isOk());
		login(user.getEmail(), "wrong-again-1", "203.0.113.3").andExpect(status().isUnauthorized());
		login(user.getEmail(), PASSWORD, "203.0.113.3").andExpect(status().isOk());
	}

	@Test
	void oneAddressCannotWalkThroughManyAccounts() throws Exception {
		for (int i = 0; i < 20; i++) {
			login("nobody-" + i + "@test.ee", "wrong-pass-1", "198.51.100.7").andExpect(status().isUnauthorized());
		}
		login("nobody-21@test.ee", "wrong-pass-1", "198.51.100.7").andExpect(status().isTooManyRequests());
		login("nobody-21@test.ee", "wrong-pass-1", "198.51.100.8").andExpect(status().isUnauthorized());
	}

	@Test
	void registrationsArePacedPerAddress() throws Exception {
		for (int i = 0; i < 10; i++) {
			register("192.0.2.10").andExpect(status().isCreated());
		}
		register("192.0.2.10").andExpect(status().isTooManyRequests());
		register("192.0.2.11").andExpect(status().isCreated());
	}

	@Test
	void roleChangesWorkWithoutANewToken() throws Exception {
		User admin = newUser(Role.ADMIN);
		String token = bearer(admin);
		mvc.perform(get("/api/admin/movies").header("Authorization", token)).andExpect(status().isOk());

		admin.setRole(Role.USER);
		users.save(admin);
		mvc.perform(get("/api/admin/movies").header("Authorization", token)).andExpect(status().isForbidden());
	}

	@Test
	void apiSendsSecurityHeaders() throws Exception {
		mvc.perform(get("/api/cinemas"))
			.andExpect(header().string("X-Content-Type-Options", "nosniff"))
			.andExpect(header().string("X-Frame-Options", "DENY"))
			.andExpect(header().string("Referrer-Policy", "strict-origin-when-cross-origin"))
			.andExpect(header().string("Content-Security-Policy", containsString("default-src 'none'")));
	}

}
