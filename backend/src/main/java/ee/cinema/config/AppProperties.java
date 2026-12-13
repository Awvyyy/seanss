package ee.cinema.config;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
// publicUrl = where people open the site (https://seanss.eu), used for links in the sitemap and link previews
public record AppProperties(Jwt jwt, Admin admin, Booking booking, Screening screening, Seed seed, Omdb omdb,
		Posters posters, String publicUrl) {

	public record Jwt(String secret, Duration ttl) {
	}

	public record Admin(String email, String password, String fullName) {
	}

	public record Booking(Duration holdDuration, int maxSeats, Duration refundDeadline) {
	}

	public record Screening(Duration cleaningBreak) {
	}

	public record Seed(boolean screenings, int daysAhead) {
	}

	public record Omdb(String apiKey, String baseUrl, Duration timeout) {

		public boolean configured() {
			return apiKey != null && !apiKey.isBlank();
		}

	}

	// colors = download posters to pick an accent color. needs internet, so its off in tests
	public record Posters(boolean colors) {
	}

}
