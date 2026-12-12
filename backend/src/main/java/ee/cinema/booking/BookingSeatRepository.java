package ee.cinema.booking;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface BookingSeatRepository extends JpaRepository<BookingSeat, Long> {

	// a hold that ran out but wasnt cleaned up yet still counts as free here
	@Query("""
			select new ee.cinema.booking.TakenSeat(bs.seat.id, b.status, b.user.id)
			from BookingSeat bs join bs.booking b
			where bs.screening.id = :screeningId and bs.active = true
			  and (b.status = ee.cinema.booking.BookingStatus.PAID
			       or (b.status = ee.cinema.booking.BookingStatus.PENDING and b.expiresAt > :now))
			""")
	List<TakenSeat> findTaken(Long screeningId, Instant now);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			update BookingSeat bs set bs.active = false
			where bs.active = true and bs.booking.id in (
			  select b.id from Booking b
			  where b.status in (ee.cinema.booking.BookingStatus.EXPIRED,
			                     ee.cinema.booking.BookingStatus.CANCELLED,
			                     ee.cinema.booking.BookingStatus.REFUNDED))
			""")
	int releaseSeatsOfClosedBookings();

	@Query("""
			select bs.screening.id, count(bs) from BookingSeat bs join bs.booking b
			where bs.screening.id in :screeningIds and bs.active = true
			  and b.status = ee.cinema.booking.BookingStatus.PAID
			group by bs.screening.id
			""")
	List<Object[]> countSold(Collection<Long> screeningIds);

	// screening id, taken seats, taken vip seats. taken = paid or held right now, same rule as findTaken
	@Query("""
			select bs.screening.id, count(bs),
			       sum(case when bs.seat.type = ee.cinema.cinema.SeatType.VIP then 1 else 0 end)
			from BookingSeat bs join bs.booking b
			where bs.screening.id in :screeningIds and bs.active = true
			  and (b.status = ee.cinema.booking.BookingStatus.PAID
			       or (b.status = ee.cinema.booking.BookingStatus.PENDING and b.expiresAt > :now))
			group by bs.screening.id
			""")
	List<Object[]> countTaken(Collection<Long> screeningIds, Instant now);

}
