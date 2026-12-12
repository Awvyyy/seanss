package ee.cinema.cinema;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface SeatRepository extends JpaRepository<Seat, Long> {

	List<Seat> findByHallIdOrderByRowNoAscSeatNoAsc(Long hallId);

	List<Seat> findByIdInAndHallId(Collection<Long> ids, Long hallId);

	long countByHallId(Long hallId);

	@Query("select s.hall.id, count(s) from Seat s group by s.hall.id")
	List<Object[]> countPerHall();

	// hall id, seats, vip seats
	@Query("""
			select s.hall.id, count(s), sum(case when s.type = ee.cinema.cinema.SeatType.VIP then 1 else 0 end)
			from Seat s where s.hall.id in :hallIds
			group by s.hall.id
			""")
	List<Object[]> seatsPerHall(Collection<Long> hallIds);

	// cinema id, halls, seats, vip seats
	@Query("""
			select h.cinema.id, count(distinct h.id), count(s),
			       sum(case when s.type = ee.cinema.cinema.SeatType.VIP then 1 else 0 end)
			from Seat s join s.hall h
			group by h.cinema.id
			""")
	List<Object[]> statsPerCinema();

}
