package ee.cinema.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import ee.cinema.IntegrationTestBase;
import ee.cinema.user.Role;
import ee.cinema.user.User;

class AuthAndSecurityTest extends IntegrationTestBase {

	private String registerJson(String email, String password) {
		return """
				{"email": "%s", "password": "%s", "fullName": "Mari Maasikas"}
				""".formatted(email, password);
	}

	@Test
	void registerThenLoginThenMe() throws Exception {
		String email = "Mari-" + UUID.randomUUID() + "@Test.ee";

		mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(registerJson(email, PASSWORD)))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.token").isNotEmpty())
			.andExpect(jsonPath("$.user.email").value(email.toLowerCase()))
			.andExpect(jsonPath("$.user.role").value("USER"));

		String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"email": "%s", "password": "%s"}
						""".formatted(email.toUpperCase(), PASSWORD)))
			.andExpect(status().isOk())
			.andReturn().getResponse().getContentAsString();
		String token = JsonPath.read(body, "$.token");

		mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.fullName").value("Mari Maasikas"))
			.andExpect(jsonPath("$.memberSince").isNotEmpty());
	}

	@Test
	void duplicateEmailIsRejected() throws Exception {
		User existing = newUser();
		mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
				.content(registerJson(existing.getEmail(), PASSWORD)))
			.andExpect(status().isConflict())
			.andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
	}

	@Test
	void weakPasswordIsRejected() throws Exception {
		mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
				.content(registerJson("weak-" + UUID.randomUUID() + "@test.ee", "onlyletters")))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
			.andExpect(jsonPath("$.fieldErrors.password").exists());
	}

	@Test
	void wrongPasswordGivesSameErrorAsUnknownEmail() throws Exception {
		User user = newUser();
		mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\": \"%s\", \"password\": \"nope12345\"}".formatted(user.getEmail())))
			.andExpect(status().isUnauthorized())
			.andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
		mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\": \"nobody@test.ee\", \"password\": \"nope12345\"}"))
			.andExpect(status().isUnauthorized())
			.andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
	}

	@Test
	void passwordIsStoredHashed() {
		User user = newUser();
		assertThat(user.getPasswordHash()).isNotEqualTo(PASSWORD).startsWith("$2");
	}

	@Test
	void catalogIsPublic() throws Exception {
		mvc.perform(get("/api/movies")).andExpect(status().isOk());
		mvc.perform(get("/api/cinemas")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(4));
	}

	@Test
	void bookingsNeedLogin() throws Exception {
		mvc.perform(get("/api/bookings/my"))
			.andExpect(status().isUnauthorized())
			.andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
	}

	@Test
	void garbageTokenIsRejected() throws Exception {
		mvc.perform(get("/api/bookings/my").header("Authorization", "Bearer not.a.jwt"))
			.andExpect(status().isUnauthorized());
	}

	@Test
	void adminApiIsOnlyForAdmins() throws Exception {
		mvc.perform(get("/api/admin/movies")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/admin/movies").header("Authorization", bearer(newUser())))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.code").value("FORBIDDEN"));
		mvc.perform(get("/api/admin/movies").header("Authorization", bearer(newUser(Role.ADMIN))))
			.andExpect(status().isOk());
	}

	@Test
	void defaultAdminIsCreatedOnStartup() {
		assertThat(users.findByEmail("admin@cinema.local")).hasValueSatisfying(u -> assertThat(u.getRole()).isEqualTo(Role.ADMIN));
	}

}
