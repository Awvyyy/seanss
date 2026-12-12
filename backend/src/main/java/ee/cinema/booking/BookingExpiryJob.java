package ee.cinema.booking;

import java.util.concurrent.TimeUnit;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class BookingExpiryJob {

	private final BookingService bookingService;

	@Scheduled(fixedDelayString = "${BOOKING_EXPIRY_CHECK_SECONDS:60}", initialDelay = 30, timeUnit = TimeUnit.SECONDS)
	public void releaseExpiredHolds() {
		int expired = bookingService.releaseExpiredHolds();
		if (expired > 0) {
			log.info("Expired {} unpaid bookings", expired);
		}
	}

}
