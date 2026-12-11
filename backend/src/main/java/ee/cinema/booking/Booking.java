package ee.cinema.booking;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import ee.cinema.cinema.Seat;
import ee.cinema.screening.Screening;
import ee.cinema.user.User;

@Entity
@Table(name = "bookings")
@Getter
@Setter
@NoArgsConstructor
public class Booking {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id")
	private User user;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "screening_id")
	private Screening screening;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private BookingStatus status;

	@Column(name = "total_cents", nullable = false)
	private int totalCents;

	@Column(name = "expires_at", nullable = false)
	private Instant expiresAt;

	@Column(name = "ticket_code")
	private String ticketCode;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "paid_at")
	private Instant paidAt;

	@Column(name = "refunded_at")
	private Instant refundedAt;

	@Column(name = "checked_in_at")
	private Instant checkedInAt;

	// id of the staff member who scanned it
	@Column(name = "checked_in_by")
	private Long checkedInBy;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private BookingChannel channel = BookingChannel.WEB;

	@OneToMany(mappedBy = "booking", cascade = CascadeType.ALL, orphanRemoval = true)
	private List<BookingSeat> seats = new ArrayList<>();

	public void addSeat(Seat seat, int priceCents) {
		seats.add(new BookingSeat(this, screening, seat, priceCents));
	}

	public void releaseSeats() {
		seats.forEach(s -> s.setActive(false));
	}

}
