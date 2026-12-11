package ee.cinema.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import org.junit.jupiter.api.Test;

class ProductionCheckTest {

	private static AppProperties props(String secret, String adminPassword, String publicUrl) {
		return new AppProperties(new AppProperties.Jwt(secret, Duration.ofHours(24)),
				new AppProperties.Admin("admin@seanss.ee", adminPassword, "Admin"), null, null, null, null, null, publicUrl);
	}

	@Test
	void localDefaultsAreAllRejected() {
		var problems = ProductionCheck.problems(
				props("local-dev-secret-change-me-0123456789abcdef", "Admin12345", "http://localhost:3000"), "cinema");
		assertThat(problems).hasSize(4);
	}

	@Test
	void exampleAndShortSecretsAreRejected() {
		assertThat(ProductionCheck.problems(props("put-a-long-random-string-here-at-least-32-chars", "", "https://seanss.ee"), "s3cret-db"))
			.singleElement().asString().contains("JWT_SECRET");
		assertThat(ProductionCheck.problems(props("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "", "https://seanss.ee"), "s3cret-db"))
			.singleElement().asString().contains("JWT_SECRET");
		assertThat(ProductionCheck.problems(props("short", "", "https://seanss.ee"), "s3cret-db"))
			.singleElement().asString().contains("JWT_SECRET");
	}

	@Test
	void realValuesPass() {
		var problems = ProductionCheck.problems(
				props("Jq3v9yT0pZ+e1Lr7KfWm2sXc8bNd4hGa6uQiVoE5", "a-long-admin-passphrase", "https://seanss.ee"),
				"db-password-from-the-host");
		assertThat(problems).isEmpty();
	}

	@Test
	void adminPasswordCanBeLeftOut() {
		var problems = ProductionCheck.problems(
				props("Jq3v9yT0pZ+e1Lr7KfWm2sXc8bNd4hGa6uQiVoE5", null, "https://seanss.ee"), "db-password-from-the-host");
		assertThat(problems).isEmpty();
	}

}
