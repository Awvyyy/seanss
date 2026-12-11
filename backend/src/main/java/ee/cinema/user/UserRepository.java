package ee.cinema.user;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UserRepository extends JpaRepository<User, Long> {

	Optional<User> findByEmail(String email);

	boolean existsByEmail(String email);

	// checked on every authenticated request, see LiveRoleConverter
	@Query("select u.role from User u where u.id = :id and u.deletedAt is null")
	Optional<Role> findActiveRole(long id);

	long countByRoleAndDeletedAtIsNull(Role role);

	// the box office account is internal, admins dont need to see or promote it
	@Query("""
			select u from User u
			where u.deletedAt is null and u.email not like '%@seanss.internal'
			  and (:role is null or u.role = :role)
			  and (lower(u.email) like :pattern escape '\\' or lower(u.fullName) like :pattern escape '\\')
			""")
	Page<User> searchForAdmin(String pattern, Role role, Pageable pageable);

}
