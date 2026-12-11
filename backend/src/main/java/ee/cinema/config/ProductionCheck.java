package ee.cinema.config;

import java.util.ArrayList;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

// with the prod profile the app wont start on dev defaults: a known jwt secret lets anyone mint an admin token.
// only says WHAT is wrong, never prints the values
@Component
@Profile("prod")
class ProductionCheck {

	ProductionCheck(AppProperties props, @Value("${spring.datasource.password:}") String dbPassword) {
		List<String> problems = problems(props, dbPassword);
		if (!problems.isEmpty()) {
			throw new IllegalStateException(
					"Refusing to start with the prod profile:\n  - " + String.join("\n  - ", problems));
		}
	}

	static List<String> problems(AppProperties props, String dbPassword) {
		List<String> problems = new ArrayList<>();

		String secret = props.jwt() == null ? null : props.jwt().secret();
		if (secret == null || secret.length() < 32) {
			problems.add("JWT_SECRET must be set and at least 32 characters long");
		}
		else if (secret.contains("change-me") || secret.contains("put-a-long-random-string")
				|| secret.chars().distinct().count() < 12) {
			problems.add("JWT_SECRET is the example value or too simple, generate one: openssl rand -base64 48");
		}

		String adminPassword = props.admin() == null ? null : props.admin().password();
		if (StringUtils.hasText(adminPassword) && (adminPassword.equals("Admin12345") || adminPassword.length() < 12)) {
			problems.add("ADMIN_PASSWORD must not be the example one and needs 12+ characters (or leave it empty)");
		}

		if (!StringUtils.hasText(dbPassword) || dbPassword.equals("cinema")) {
			problems.add("DB_PASSWORD must be set to something other than the local default");
		}

		String url = props.publicUrl();
		if (!StringUtils.hasText(url) || !url.startsWith("https://") || url.contains("localhost")) {
			problems.add("PUBLIC_URL must be the https address of the site, like https://seanss.eu");
		}
		return problems;
	}

}
