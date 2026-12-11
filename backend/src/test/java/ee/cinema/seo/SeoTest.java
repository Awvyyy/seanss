package ee.cinema.seo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;

import ee.cinema.IntegrationTestBase;
import ee.cinema.movie.Movie;

class SeoTest extends IntegrationTestBase {

	@Test
	void robotsPointsAtTheSitemapAndKeepsPrivatePagesOut() throws Exception {
		mvc.perform(get("/api/seo/robots.txt"))
			.andExpect(status().isOk())
			.andExpect(content().string(containsString("Sitemap: http://localhost:3000/sitemap.xml")))
			.andExpect(content().string(containsString("Disallow: /admin")))
			.andExpect(content().string(not(containsString("Disallow: /api"))));
	}

	@Test
	void sitemapListsTheFilmsOnShow() throws Exception {
		Movie movie = movies.findByActiveTrueOrderByIdAsc().getFirst();
		mvc.perform(get("/api/seo/sitemap.xml"))
			.andExpect(status().isOk())
			.andExpect(content().string(containsString("<loc>http://localhost:3000/movies/" + movie.getId() + "</loc>")))
			.andExpect(content().string(containsString("<loc>http://localhost:3000/cinemas</loc>")));
	}

	@Test
	void linkPreviewOfAFilmHasItsTitleAndPoster() throws Exception {
		Movie movie = movies.findByActiveTrueOrderByIdAsc().getFirst();
		String html = mvc.perform(get("/api/seo/share").param("path", "/movies/" + movie.getId()))
			.andExpect(status().isOk())
			.andReturn().getResponse().getContentAsString();
		assertThat(html)
			.contains("<meta property=\"og:url\" content=\"http://localhost:3000/movies/" + movie.getId() + "\">")
			.contains("og:image")
			.contains("og:title");
	}

	@Test
	void anyOtherPageGetsTheSitePreview() throws Exception {
		mvc.perform(get("/api/seo/share").param("path", "/movies/999999999"))
			.andExpect(content().string(containsString("Kõik Tallinna kinode seansid")))
			.andExpect(content().string(containsString("http://localhost:3000/og-image.png")));
	}

	@Test
	void longDescriptionsAreCutAtAWord() {
		assertThat(SeoController.shorten("one two three four", 9)).isEqualTo("one two…");
		assertThat(SeoController.shorten("  short\n text ", 50)).isEqualTo("short text");
	}

}
