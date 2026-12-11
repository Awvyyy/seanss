package ee.cinema.admin;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import ee.cinema.IntegrationTestBase;
import ee.cinema.user.Role;
import ee.cinema.user.User;

class AdminUsersTest extends IntegrationTestBase {

	private ResultActions setRole(User admin, long userId, String role) throws Exception {
		return mvc.perform(put("/api/admin/users/{id}/role", userId).header("Authorization", bearer(admin))
			.contentType(MediaType.APPLICATION_JSON)
			.content("{\"role\": \"%s\"}".formatted(role)));
	}

	@Test
	void searchFindsByNameOrEmailAndHidesTheBoxOffice() throws Exception {
		User admin = newUser(Role.ADMIN);
		User mari = newUser();
		String tag = "Kask" + UUID.randomUUID().toString().substring(0, 6);
		mari.setFullName("Mari " + tag);
		users.save(mari);
		buyTicket(mari, newScreening(), 1);

		mvc.perform(get("/api/admin/users").param("q", tag.toLowerCase()).header("Authorization", bearer(admin)))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.totalElements").value(1))
			.andExpect(jsonPath("$.content[0].email").value(mari.getEmail()))
			.andExpect(jsonPath("$.content[0].paidBookings").value(1));

		mvc.perform(get("/api/admin/users").param("q", "box-office").header("Authorization", bearer(admin)))
			.andExpect(jsonPath("$.totalElements").value(0));
		// a lone % is a character, not "everything"
		mvc.perform(get("/api/admin/users").param("q", "%").header("Authorization", bearer(admin)))
			.andExpect(jsonPath("$.totalElements").value(0));
	}

	@Test
	void promotedStaffCanCheckTicketsWithTheTokenTheyAlreadyHave() throws Exception {
		User admin = newUser(Role.ADMIN);
		User usher = newUser();
		String usherToken = bearer(usher);
		var check = post("/api/staff/tickets/check").contentType(MediaType.APPLICATION_JSON).content("{\"code\": \"abc\"}");

		mvc.perform(check.header("Authorization", usherToken)).andExpect(status().isForbidden());
		setRole(admin, usher.getId(), "STAFF").andExpect(status().isOk()).andExpect(jsonPath("$.role").value("STAFF"));
		mvc.perform(post("/api/staff/tickets/check").header("Authorization", usherToken)
				.contentType(MediaType.APPLICATION_JSON).content("{\"code\": \"abc\"}"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.result").value("NOT_FOUND"));
		// staff is not admin
		mvc.perform(get("/api/admin/users").header("Authorization", usherToken)).andExpect(status().isForbidden());
	}

	@Test
	void nobodyChangesTheirOwnRole() throws Exception {
		User admin = newUser(Role.ADMIN);
		setRole(admin, admin.getId(), "USER").andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("OWN_ROLE"));
	}

	@Test
	void usersCannotHandOutRoles() throws Exception {
		User user = newUser();
		setRole(user, newUser().getId(), "ADMIN").andExpect(status().isForbidden());
	}

}
