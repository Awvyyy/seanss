package ee.cinema.staff;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.sql.Timestamp;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import ee.cinema.IntegrationTestBase;
import ee.cinema.booking.BookingDtos.BookingView;
import ee.cinema.screening.Screening;
import ee.cinema.user.Role;
import ee.cinema.user.User;

class TicketCheckTest extends IntegrationTestBase {

	private ResultActions check(User staff, String code, Long cinemaId) throws Exception {
		String cinema = cinemaId == null ? "null" : cinemaId.toString();
		return mvc.perform(post("/api/staff/tickets/check").header("Authorization", bearer(staff))
			.contentType(MediaType.APPLICATION_JSON)
			.content("{\"code\": \"%s\", \"cinemaId\": %s}".formatted(code, cinema)));
	}

	private static Long cinemaOf(Screening s) {
		return s.getHall().getCinema().getId();
	}

	@Test
	void ticketGetsInOnceThenSaysWhenItWasUsed() throws Exception {
		// hall 9 is only used here, so "starts in half an hour" never clashes with another test
		Screening soon = newScreening(Instant.now().truncatedTo(ChronoUnit.MINUTES).plus(Duration.ofMinutes(30)), 9);
		BookingView ticket = buyTicket(newUser(), soon, 2);
		User staff = newUser(Role.STAFF);

		check(staff, "CINEMA-TICKET:" + ticket.ticketCode(), cinemaOf(soon))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.result").value("ADMIT"))
			.andExpect(jsonPath("$.ticket.seats.length()").value(2))
			.andExpect(jsonPath("$.ticket.holderName").value("Test User"))
			.andExpect(jsonPath("$.ticket.checkedInAt").isNotEmpty());

		// the same screenshot at the second door
		check(newUser(Role.ADMIN), ticket.ticketCode(), null)
			.andExpect(jsonPath("$.result").value("ALREADY_USED"))
			.andExpect(jsonPath("$.ticket.checkedInAt").isNotEmpty());
	}

	@Test
	void printedShortCodeWorksToo() throws Exception {
		Screening later = newScreening();
		BookingView ticket = buyTicket(newUser(), later, 1);
		String shortCode = ticket.ticketCode().substring(0, 8).toUpperCase();

		check(newUser(Role.STAFF), "  " + shortCode + " ", null)
			.andExpect(jsonPath("$.result").value("TOO_EARLY"))
			.andExpect(jsonPath("$.ticket.bookingId").value(ticket.id()))
			.andExpect(jsonPath("$.ticket.shortCode").value(shortCode))
			.andExpect(jsonPath("$.ticket.checkedInAt").isEmpty());
	}

	@Test
	void wrongCinemaRefundedAndEndedAreNotLetIn() throws Exception {
		User staff = newUser(Role.STAFF);
		Screening later = newScreening();

		BookingView elsewhere = buyTicket(newUser(), later, 1);
		long otherCinema = halls.findAllWithCinema().stream()
			.map(h -> h.getCinema().getId())
			.filter(id -> !id.equals(cinemaOf(later)))
			.findFirst().orElseThrow();
		check(staff, elsewhere.ticketCode(), otherCinema).andExpect(jsonPath("$.result").value("WRONG_CINEMA"));

		jdbc.update("update bookings set status = 'REFUNDED' where id = ?", elsewhere.id());
		check(staff, elsewhere.ticketCode(), null)
			.andExpect(jsonPath("$.result").value("NOT_VALID"))
			.andExpect(jsonPath("$.ticket.status").value("REFUNDED"));

		Screening old = newScreening();
		BookingView yesterday = buyTicket(newUser(), old, 1);
		Instant past = nextFreeSlot().minus(Duration.ofDays(400));
		jdbc.update("update screenings set starts_at = ?, ends_at = ? where id = ?", Timestamp.from(past),
				Timestamp.from(past.plus(Duration.ofHours(2))), old.getId());
		check(staff, yesterday.ticketCode(), null).andExpect(jsonPath("$.result").value("ENDED"));
	}

	@Test
	void unknownCodesAreNotFound() throws Exception {
		User staff = newUser(Role.STAFF);
		check(staff, "hello", null).andExpect(jsonPath("$.result").value("NOT_FOUND")).andExpect(jsonPath("$.ticket").isEmpty());
		check(staff, "CINEMA-TICKET:00000000-0000-0000-0000-000000000000", null)
			.andExpect(jsonPath("$.result").value("NOT_FOUND"));
	}

	@Test
	void onlyStaffAndAdminsCanCheck() throws Exception {
		check(newUser(), "whatever", null).andExpect(status().isForbidden());
		mvc.perform(post("/api/staff/tickets/check").contentType(MediaType.APPLICATION_JSON).content("{\"code\": \"x\"}"))
			.andExpect(status().isUnauthorized());
	}

	@Test
	void scannedTicketCannotBeRefunded() throws Exception {
		User owner = newUser();
		BookingView ticket = buyTicket(owner, newScreening(), 1);
		jdbc.update("update bookings set checked_in_at = now() where id = ?", ticket.id());
		mvc.perform(post("/api/bookings/{id}/refund", ticket.id()).header("Authorization", bearer(owner)))
			.andExpect(status().isConflict())
			.andExpect(jsonPath("$.code").value("BOOKING_NOT_REFUNDABLE"));
	}

}
