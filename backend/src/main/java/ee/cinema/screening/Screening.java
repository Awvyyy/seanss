package ee.cinema.screening;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import ee.cinema.cinema.Hall;
import ee.cinema.movie.Movie;

@Entity
@Table(name = "screenings")
@Getter
@Setter
@NoArgsConstructor
public class Screening {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "movie_id")
	private Movie movie;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "hall_id")
	private Hall hall;

	@Column(name = "starts_at", nullable = false)
	private Instant startsAt;

	@Column(name = "ends_at", nullable = false)
	private Instant endsAt;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private ScreeningFormat format;

	@Column(nullable = false)
	private String language;

	private String subtitles;

	@Column(name = "base_price_cents", nullable = false)
	private int basePriceCents;

	public List<String> subtitleList() {
		if (subtitles == null || subtitles.isBlank()) {
			return List.of();
		}
		return Arrays.stream(subtitles.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
	}

	public void setSubtitleList(List<String> list) {
		this.subtitles = list == null || list.isEmpty() ? null : String.join(",", list);
	}

}
