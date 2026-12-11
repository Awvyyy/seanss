package ee.cinema.screening;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ScreeningRepository extends JpaRepository<Screening, Long> {

	@Query("""
			select s from Screening s
			join fetch s.movie m
			join fetch s.hall h
			join fetch h.cinema c
			where s.startsAt >= :from and s.startsAt < :to
			  and m.active = true
			  and (:cinemaId is null or c.id = :cinemaId)
			  and (:language is null or s.language = :language)
			  and (:format is null or s.format = :format)
			order by s.startsAt
			""")
	List<Screening> search(Instant from, Instant to, Long cinemaId, String language, ScreeningFormat format);

	@Query("""
			select s from Screening s
			join fetch s.hall h
			join fetch h.cinema c
			where s.movie.id = :movieId and s.startsAt >= :from and s.startsAt < :to
			  and (:cinemaId is null or c.id = :cinemaId)
			order by c.name, s.startsAt
			""")
	List<Screening> findForMovie(Long movieId, Instant from, Instant to, Long cinemaId);

	@Query("""
			select s from Screening s
			join fetch s.movie
			join fetch s.hall h
			join fetch h.cinema
			where s.id = :id
			""")
	Optional<Screening> findDetailed(Long id);

	@Query("""
			select s from Screening s
			join fetch s.movie m
			join fetch s.hall h
			join fetch h.cinema c
			where s.startsAt >= :from and s.startsAt < :to
			  and (:cinemaId is null or c.id = :cinemaId)
			  and (:movieId is null or m.id = :movieId)
			order by s.startsAt, c.name, h.name
			""")
	List<Screening> findForAdmin(Instant from, Instant to, Long cinemaId, Long movieId);

	@Query("""
			select count(s) from Screening s
			where s.hall.id = :hallId
			  and (:excludeId is null or s.id <> :excludeId)
			  and s.startsAt < :windowEnd and s.endsAt > :windowStart
			""")
	long countOverlapping(Long hallId, Instant windowStart, Instant windowEnd, Long excludeId);

	@Query("select count(s) from Screening s where s.hall.id = :hallId and s.startsAt >= :from and s.startsAt < :to")
	long countInHall(Long hallId, Instant from, Instant to);

	long countByMovieId(Long movieId);

}
