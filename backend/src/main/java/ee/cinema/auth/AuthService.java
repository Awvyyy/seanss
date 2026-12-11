package ee.cinema.auth;

import java.util.Locale;

import lombok.RequiredArgsConstructor;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.user.Role;
import ee.cinema.user.User;
import ee.cinema.user.UserDto;
import ee.cinema.user.UserRepository;

@Service
@RequiredArgsConstructor
public class AuthService {

	private final UserRepository users;

	private final PasswordEncoder passwordEncoder;

	private final TokenService tokenService;

	private final AttemptLimiter limiter;

	@Transactional
	public AuthResponse register(RegisterRequest request, String clientIp) {
		String ipKey = "register-ip:" + clientIp;
		limiter.check(ipKey, AttemptLimiter.REGISTER_PER_IP);
		limiter.hit(ipKey, AttemptLimiter.REGISTER_PER_IP);

		String email = normalizeEmail(request.email());
		if (users.existsByEmail(email)) {
			throw new ApiException(ErrorCode.EMAIL_TAKEN, "Email is already registered");
		}
		User user = new User();
		user.setEmail(email);
		user.setFullName(request.fullName().trim());
		user.setPasswordHash(passwordEncoder.encode(request.password()));
		user.setRole(Role.USER);
		users.saveAndFlush(user);
		return new AuthResponse(tokenService.issue(user), UserDto.from(user));
	}

	@Transactional(readOnly = true)
	public AuthResponse login(LoginRequest request, String clientIp) {
		String email = normalizeEmail(request.email());
		String ipKey = "login-ip:" + clientIp;
		String emailKey = "login-email:" + email;
		// checked before the password, so a locked account doesnt tell you whether the guess was right
		limiter.check(ipKey, AttemptLimiter.LOGIN_PER_IP);
		limiter.check(emailKey, AttemptLimiter.LOGIN_PER_EMAIL);

		// same error for "no such email" and "wrong password" so nobody can probe which emails exist
		User user = users.findByEmail(email)
			.filter(u -> passwordEncoder.matches(request.password(), u.getPasswordHash()))
			.orElse(null);
		if (user == null) {
			limiter.hit(ipKey, AttemptLimiter.LOGIN_PER_IP);
			limiter.hit(emailKey, AttemptLimiter.LOGIN_PER_EMAIL);
			throw new ApiException(ErrorCode.INVALID_CREDENTIALS, "Wrong email or password");
		}
		limiter.clear(emailKey);
		return new AuthResponse(tokenService.issue(user), UserDto.from(user));
	}

	@Transactional(readOnly = true)
	public UserDto me(long userId) {
		return users.findById(userId).map(UserDto::from).orElseThrow(() -> ApiException.notFound("User"));
	}

	public static String normalizeEmail(String email) {
		return email.trim().toLowerCase(Locale.ROOT);
	}

}
