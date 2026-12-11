package ee.cinema.movie;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface MovieRepository extends JpaRepository<Movie, Long> {

	List<Movie> findByActiveTrueOrderByIdAsc();

	List<Movie> findAllByOrderByIdDesc();

	List<Movie> findByAccentColorIsNullAndPosterUrlIsNotNull();

	@Transactional
	@Modifying
	@Query("update Movie m set m.accentColor = :color where m.id = :id")
	int setAccentColor(Long id, String color);

}
