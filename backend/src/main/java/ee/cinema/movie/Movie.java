package ee.cinema.movie;

import java.math.BigDecimal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import ee.cinema.common.Languages;

@Entity
@Table(name = "movies")
@Getter
@Setter
@NoArgsConstructor
public class Movie {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "original_title", nullable = false)
	private String originalTitle;

	@Column(name = "duration_min", nullable = false)
	private int durationMin;

	@Column(name = "age_rating", nullable = false)
	private String ageRating;

	@Column(name = "release_date")
	private LocalDate releaseDate;

	@Column(name = "poster_url")
	private String posterUrl;

	@Column(name = "trailer_url")
	private String trailerUrl;

	@Column(name = "original_language", nullable = false)
	private String originalLanguage;

	@Column(nullable = false)
	private boolean active = true;

	@Column(name = "imdb_id")
	private String imdbId;

	@Column(name = "imdb_rating", precision = 3, scale = 1)
	private BigDecimal imdbRating;

	private String director;

	@Column(name = "cast_names")
	private String castNames;

	// picked from the poster by PosterColors, null until it gets a look at it
	@Column(name = "accent_color")
	private String accentColor;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@ElementCollection
	@CollectionTable(name = "movie_translations", joinColumns = @JoinColumn(name = "movie_id"))
	@MapKeyColumn(name = "lang")
	private Map<String, MovieText> translations = new HashMap<>();

	@ElementCollection
	@CollectionTable(name = "movie_genres", joinColumns = @JoinColumn(name = "movie_id"))
	@Enumerated(EnumType.STRING)
	@Column(name = "genre")
	private Set<Genre> genres = new HashSet<>();

	public MovieText text(String lang) {
		MovieText text = translations.get(lang);
		if (text == null) {
			text = translations.get(Languages.FALLBACK);
		}
		if (text == null && !translations.isEmpty()) {
			text = translations.values().iterator().next();
		}
		return text != null ? text : new MovieText(originalTitle, "");
	}

	public List<Genre> sortedGenres() {
		return genres.stream().sorted().toList();
	}

	@PrePersist
	@PreUpdate
	void touch() {
		Instant now = Instant.now();
		if (createdAt == null) {
			createdAt = now;
		}
		updatedAt = now;
	}

}
