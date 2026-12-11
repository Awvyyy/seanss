package ee.cinema.auth;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import ee.cinema.config.AppProperties;
import ee.cinema.user.Role;
import ee.cinema.user.User;
import ee.cinema.user.UserRepository;

@Slf4j
@Component
@RequiredArgsConstructor
public class AdminInitializer implements ApplicationRunner {

	private final UserRepository users;

	private final PasswordEncoder passwordEncoder;

	private final AppProperties props;

	@Override
	public void run(ApplicationArguments args) {
		AppProperties.Admin admin = props.admin();
		if (admin == null || !StringUtils.hasText(admin.email()) || !StringUtils.hasText(admin.password())) {
			return;
		}
		String email = AuthService.normalizeEmail(admin.email());
		if (users.existsByEmail(email)) {
			return;
		}
		User user = new User();
		user.setEmail(email);
		user.setFullName(StringUtils.hasText(admin.fullName()) ? admin.fullName() : "Administrator");
		user.setPasswordHash(passwordEncoder.encode(admin.password()));
		user.setRole(Role.ADMIN);
		users.save(user);
		log.info("Created admin account {}", email);
	}

}
