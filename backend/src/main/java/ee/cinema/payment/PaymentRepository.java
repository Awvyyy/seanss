package ee.cinema.payment;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

	List<Payment> findByBookingIdInOrderByIdAsc(Collection<Long> bookingIds);

	Optional<Payment> findFirstByBookingIdAndTypeAndStatusOrderByIdDesc(Long bookingId, Payment.Type type,
			Payment.Status status);

}
