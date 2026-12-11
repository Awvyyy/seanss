package ee.cinema.movie;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

// movies straight from a migration have no accent color yet. pick them up in the background on startup,
// so a slow amazon cdn never holds the app back
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.posters.colors", havingValue = "true")
public class AccentColorBackfill implements ApplicationRunner {

	private final MovieRepository movies;

	private final PosterColors posterColors;

	@Override
	public void run(ApplicationArguments args) {
		Thread.ofVirtual().name("accent-backfill").start(this::backfill);
	}

	void backfill() {
		int done = 0;
		for (Movie movie : movies.findByAccentColorIsNullAndPosterUrlIsNotNull()) {
			String color = posterColors.accentOf(movie.getPosterUrl());
			if (color != null) {
				movies.setAccentColor(movie.getId(), color);
				done++;
			}
		}
		if (done > 0) {
			log.info("Picked accent colors for {} posters", done);
		}
	}

}
