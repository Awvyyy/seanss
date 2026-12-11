package ee.cinema.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import ee.cinema.IntegrationTestBase;
import ee.cinema.booking.BookingDtos.BookingView;

class AccountTest extends IntegrationTestBase {

	private ResultActions delete(User user, String password) throws Exception {
		return mvc.perform(post("/api/users/me/delete").header("Authorization", bearer(user))
			.contentType(MediaType.APPLICATION_JSON)
			.content("{\"password\": \"%s\"}".formatted(password)));
	}

	@Test
	void exportHasTheAccountBookingsAndPayments() throws Exception {
		User user = newUser();
		BookingView ticket = buyTicket(user, newScreening(), 2);

		mvc.perform(get("/api/users/me/export").header("Authorization", bearer(user)))
			.andExpect(status().isOk())
			.andExpect(header().string("Content-Disposition", Matchers.startsWith("attachment; filename=\"seanss-data-")))
			.andExpect(jsonPath("$.account.email").value(user.getEmail()))
			.andExpect(jsonPath("$.bookings.length()").value(1))
			.andExpect(jsonPath("$.bookings[0].id").value(ticket.id()))
			.andExpect(jsonPath("$.bookings[0].seats.length()").value(2))
			.andExpect(jsonPath("$.bookings[0].payments[0].cardLast4").value("4242"))
			.andExpect(jsonPath("$.bookings[0].payments[0].cardNumber").doesNotExist());
	}

	@Test
	void deletingNeedsThePasswordAndNoLiveTickets() throws Exception {
		User user = newUser();
		delete(user, "wrong-password1").andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("WRONG_PASSWORD"));

		buyTicket(user, newScreening(), 1);
		delete(user, PASSWORD).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("HAS_UPCOMING_TICKETS"));
	}

	@Test
	void deletedAccountIsAnonymousAndItsTokenStopsWorking() throws Exception {
		User user = newUser();
		String email = user.getEmail();
		String token = bearer(user);

		delete(user, PASSWORD).andExpect(status().isNoContent());

		mvc.perform(get("/api/auth/me").header("Authorization", token)).andExpect(status().isUnauthorized());
		User gone = users.findById(user.getId()).orElseThrow();
		assertThat(gone.getDeletedAt()).isNotNull();
		assertThat(gone.getEmail()).isEqualTo("deleted-" + user.getId() + "@deleted.invalid");
		assertThat(gone.getFullName()).isEqualTo("Deleted user");

		mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, PASSWORD)))
			.andExpect(status().isUnauthorized());
		// the address is free again
		mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\": \"%s\", \"password\": \"%s\", \"fullName\": \"Mari\"}".formatted(email, PASSWORD)))
			.andExpect(status().isCreated());
	}

	@Test
	void wrongPasswordGuessingIsLimited() throws Exception {
		User user = newUser();
		for (int i = 0; i < 5; i++) {
			delete(user, "guess-number-" + i).andExpect(status().isBadRequest());
		}
		delete(user, PASSWORD).andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"));
	}

}
