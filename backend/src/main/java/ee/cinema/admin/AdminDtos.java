package ee.cinema.admin;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import ee.cinema.booking.BookingStatus;
import ee.cinema.movie.Genre;
import ee.cinema.screening.ScreeningFormat;
import ee.cinema.user.Role;
import ee.cinema.user.User;

public final class AdminDtos {

	private AdminDtos() {
	}

	public record MovieTextForm(@NotBlank @Size(max = 200) String title, @NotBlank @Size(max = 5000) String description) {
	}

	public record MovieForm(
			@NotBlank @Size(max = 200) String originalTitle,
			@Min(1) @Max(600) int durationMin,
			@NotBlank String ageRating,
			LocalDate releaseDate,
			@Size(max = 500) @Pattern(regexp = "^$|^(https?://|/).*", message = "must be an http(s) url or start with /") String posterUrl,
			@Size(max = 500) @Pattern(regexp = "^$|^https?://.*", message = "must be an http(s) url") String trailerUrl,
			@NotBlank @Pattern(regexp = "[a-z]{2}") String originalLanguage,
			boolean active,
			@NotEmpty Set<Genre> genres,
			@NotNull Map<String, @Valid MovieTextForm> translations,
			@Pattern(regexp = "^$|^tt\\d{7,10}$", message = "must look like tt1234567") String imdbId,
			@DecimalMin("0.0") @DecimalMax("10.0") BigDecimal imdbRating,
			@Size(max = 200) String director,
			@Size(max = 500) String castNames) {
	}

	public record MovieView(Long id, String originalTitle, int durationMin, String ageRating, LocalDate releaseDate,
			String posterUrl, String trailerUrl, String originalLanguage, boolean active, List<Genre> genres,
			Map<String, MovieTextForm> translations, String imdbId, BigDecimal imdbRating, String director,
			String castNames, String accentColor, long screeningCount) {
	}

	// startsAt is plain tallinn local time, so the admins browser timezone doesnt matter
	public record ScreeningForm(
			@NotNull Long movieId,
			@NotNull Long hallId,
			@NotNull LocalDateTime startsAt,
			@NotNull ScreeningFormat format,
			@NotBlank @Pattern(regexp = "[a-z]{2}") String language,
			List<@Pattern(regexp = "[a-z]{2}") String> subtitles,
			@Min(50) @Max(100_000) int basePriceCents) {
	}

	public record ScreeningView(Long id, Long movieId, String movieTitle, Long cinemaId, String cinemaName, Long hallId,
			String hallName, Instant startsAt, LocalDateTime startsAtLocal, Instant endsAt, ScreeningFormat format,
			String language, List<String> subtitles, int basePriceCents, long soldSeats, long totalSeats) {
	}

	public record HallView(Long id, String name, Long cinemaId, String cinemaName, long seatCount) {
	}

	public record UserView(Long id, String email, String fullName, Role role, Instant memberSince, long paidBookings) {

		public static UserView from(User u, long paidBookings) {
			return new UserView(u.getId(), u.getEmail(), u.getFullName(), u.getRole(), u.getCreatedAt(), paidBookings);
		}

	}

	public record BookingView(Long id, BookingStatus status, String userEmail, String userName, Long screeningId,
			String movieTitle, String cinemaName, String hallName, Instant startsAt, List<String> seats,
			int totalCents, Instant createdAt, Instant paidAt, Instant refundedAt) {
	}

}
