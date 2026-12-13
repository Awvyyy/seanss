package ee.cinema.booking;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface BookingRepository extends JpaRepository<Booking, Long> {

	@Query("""
			select b from Booking b
			join fetch b.screening s
			join fetch s.movie
			join fetch s.hall h
			join fetch h.cinema
			where b.id = :id
			""")
	Optional<Booking> findDetailed(Long id);

	// SELECT ... FOR UPDATE, so pay/refund/cancel on the same booking cant run in parallel
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select b from Booking b where b.id = :id")
	Optional<Booking> findByIdForUpdate(Long id);

	@Query("select b.id from Booking b where b.ticketCode = :code")
	Optional<Long> findIdByTicketCode(String code);

	@Query("select b from Booking b join fetch b.screening where b.ticketCode like :prefix")
	List<Booking> findByTicketCodePrefix(String prefix);

	@Query("""
			select b from Booking b
			join fetch b.screening s
			join fetch s.movie
			join fetch s.hall h
			join fetch h.cinema
			where b.user.id = :userId and b.status in :statuses
			order by s.startsAt desc
			""")
	List<Booking> findForUser(Long userId, Collection<BookingStatus> statuses);

	String ADMIN_BOOKING_FILTER = """
			where b.channel = ee.cinema.booking.BookingChannel.WEB
			  and (:status is null
			    or (b.status = :status and (b.status <> ee.cinema.booking.BookingStatus.PENDING or b.expiresAt > :now))
			    or (:status = ee.cinema.booking.BookingStatus.EXPIRED
			      and b.status = ee.cinema.booking.BookingStatus.PENDING and b.expiresAt <= :now))
			""";

	// the admin search box: a booking number, a piece of the ticket code or of the customer's email
	String ADMIN_BOOKING_SEARCH = """
			  and (:pattern is null or b.id = :id
			    or lower(b.user.email) like :pattern escape '\\'
			    or lower(b.ticketCode) like :pattern escape '\\')
			""";

	@Query(value = """
			select b from Booking b
			join fetch b.user
			join fetch b.screening s
			join fetch s.movie
			join fetch s.hall h
			join fetch h.cinema
			""" + ADMIN_BOOKING_FILTER + ADMIN_BOOKING_SEARCH, countQuery = """
				select count(b) from Booking b
				""" + ADMIN_BOOKING_FILTER + ADMIN_BOOKING_SEARCH)
	Page<Booking> searchForAdmin(BookingStatus status, String pattern, long id, Instant now, Pageable pageable);

	default Page<Booking> findForAdmin(BookingStatus status, Instant now, Pageable pageable) {
		return searchForAdmin(status, null, -1, now, pageable);
	}

	// [userId, count] rows
	@Query("""
			select b.user.id, count(b) from Booking b
			where b.user.id in :userIds and b.status = ee.cinema.booking.BookingStatus.PAID
			group by b.user.id
			""")
	List<Object[]> countPaidPerUser(Collection<Long> userIds);

	// paid tickets whose screening hasnt ended yet
	@Query("""
			select count(b) from Booking b
			where b.user.id = :userId and b.status = ee.cinema.booking.BookingStatus.PAID and b.screening.endsAt > :now
			""")
	long countLiveTickets(Long userId, Instant now);

	// only what was bought online blocks the admin from moving or deleting a screening
	long countByScreeningIdAndStatusInAndChannel(Long screeningId, Collection<BookingStatus> statuses,
			BookingChannel channel);

	// box office sales go when a screening is moved or deleted, the presale filler sells it again later
	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("delete from Booking b where b.screening.id = :screeningId and b.channel = ee.cinema.booking.BookingChannel.BOX_OFFICE")
	int deleteBoxOfficeForScreening(Long screeningId);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			update Booking b set b.status = ee.cinema.booking.BookingStatus.EXPIRED
			where b.status = ee.cinema.booking.BookingStatus.PENDING and b.expiresAt <= :now
			""")
	int expireOverdue(Instant now);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			update Booking b set b.status = ee.cinema.booking.BookingStatus.CANCELLED
			where b.user.id = :userId and b.status = ee.cinema.booking.BookingStatus.PENDING
			""")
	int cancelPendingOfUser(Long userId);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			delete from Booking b
			where b.screening.id = :screeningId
			  and b.status in (ee.cinema.booking.BookingStatus.EXPIRED, ee.cinema.booking.BookingStatus.CANCELLED)
			""")
	int deleteDeadForScreening(Long screeningId);

}
