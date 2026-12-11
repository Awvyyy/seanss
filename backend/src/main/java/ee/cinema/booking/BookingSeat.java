package ee.cinema.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import ee.cinema.cinema.Seat;
import ee.cinema.screening.Screening;

@Entity
@Table(name = "booking_seats")
@Getter
@Setter
@NoArgsConstructor
public class BookingSeat {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "booking_id")
	private Booking booking;

	// duplicated from booking on purpose, the unique index needs it right here
	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "screening_id")
	private Screening screening;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "seat_id")
	private Seat seat;

	@Column(name = "price_cents", nullable = false)
	private int priceCents;

	@Column(nullable = false)
	private boolean active = true;

	public BookingSeat(Booking booking, Screening screening, Seat seat, int priceCents) {
		this.booking = booking;
		this.screening = screening;
		this.seat = seat;
		this.priceCents = priceCents;
	}

}
