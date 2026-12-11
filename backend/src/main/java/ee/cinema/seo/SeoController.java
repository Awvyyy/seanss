package ee.cinema.seo;

import java.time.ZoneOffset;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import lombok.RequiredArgsConstructor;

import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.HtmlUtils;

import ee.cinema.config.AppProperties;
import ee.cinema.movie.Movie;
import ee.cinema.movie.MovieRepository;

// nginx sends /robots.txt and /sitemap.xml here, and link preview bots (telegram, facebook, slack...)
// get /api/seo/share instead of the react app: they dont run js, so the og tags have to be in the html
@RestController
@RequestMapping("/api/seo")
@RequiredArgsConstructor
public class SeoController {

	// with a charset htmlEscape only touches <>&"', otherwise "õ" turns into &otilde;
	private static final String UTF8 = "UTF-8";

	private static final Pattern MOVIE_PATH = Pattern.compile("^/movies/(\\d{1,12})/?$");

	// the site opens in estonian for a visitor without a language, previews do the same
	private static final String LANG = "et";

	private static final String SITE_TITLE = "Seanss · Kõik Tallinna kinode seansid";

	private static final String SITE_DESCRIPTION =
			"Kõik Tallinna kinode seansid ühes kohas. Vali film, koht ja osta pilet paari minutiga.";

	private final MovieRepository movies;

	private final AppProperties props;

	@GetMapping(value = "/robots.txt", produces = MediaType.TEXT_PLAIN_VALUE)
	public String robots() {
		// /api stays open: google renders the page and needs the api for that
		return """
				User-agent: *
				Disallow: /admin
				Disallow: /staff
				Disallow: /checkout/
				Disallow: /tickets
				Disallow: /profile
				Disallow: /screenings/
				Disallow: /login
				Disallow: /register

				Sitemap: %s/sitemap.xml
				""".formatted(baseUrl());
	}

	@GetMapping(value = "/sitemap.xml", produces = MediaType.APPLICATION_XML_VALUE)
	@Transactional(readOnly = true)
	public String sitemap() {
		var xml = new StringBuilder("""
				<?xml version="1.0" encoding="UTF-8"?>
				<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
				""");
		url(xml, "/", "daily", null);
		url(xml, "/cinemas", "daily", null);
		for (Movie m : movies.findByActiveTrueOrderByIdAsc()) {
			String lastmod = m.getUpdatedAt() == null ? null : m.getUpdatedAt().atOffset(ZoneOffset.UTC).toLocalDate().toString();
			url(xml, "/movies/" + m.getId(), "daily", lastmod);
		}
		for (String legal : new String[] { "/terms", "/privacy", "/cookies" }) {
			url(xml, legal, "yearly", null);
		}
		return xml.append("</urlset>\n").toString();
	}

	@GetMapping(value = "/share", produces = MediaType.TEXT_HTML_VALUE + ";charset=UTF-8")
	@Transactional(readOnly = true)
	public String share(@RequestParam(defaultValue = "/") String path) {
		Matcher movie = MOVIE_PATH.matcher(path);
		if (movie.matches()) {
			Optional<Movie> found = movies.findById(Long.parseLong(movie.group(1))).filter(Movie::isActive);
			if (found.isPresent()) {
				Movie m = found.get();
				var text = m.text(LANG);
				String image = m.getPosterUrl() == null ? baseUrl() + "/og-image.png" : absolute(m.getPosterUrl());
				return page(text.getTitle() + " · Seanss", shorten(text.getDescription(), 200), "/movies/" + m.getId(),
						image, "video.movie", m.getPosterUrl() == null ? "summary_large_image" : "summary");
			}
		}
		String title = path.startsWith("/cinemas") ? "Kinod · Seanss" : SITE_TITLE;
		String canonical = path.startsWith("/cinemas") ? "/cinemas" : "/";
		return page(title, SITE_DESCRIPTION, canonical, baseUrl() + "/og-image.png", "website", "summary_large_image");
	}

	private String page(String title, String description, String path, String image, String type, String card) {
		String t = HtmlUtils.htmlEscape(title, UTF8);
		String d = HtmlUtils.htmlEscape(description, UTF8);
		String url = HtmlUtils.htmlEscape(baseUrl() + path, UTF8);
		String img = HtmlUtils.htmlEscape(image, UTF8);
		return """
				<!doctype html>
				<html lang="et">
				<head>
				<meta charset="utf-8">
				<title>%1$s</title>
				<meta name="description" content="%2$s">
				<link rel="canonical" href="%3$s">
				<meta property="og:site_name" content="Seanss">
				<meta property="og:type" content="%5$s">
				<meta property="og:locale" content="et_EE">
				<meta property="og:title" content="%1$s">
				<meta property="og:description" content="%2$s">
				<meta property="og:url" content="%3$s">
				<meta property="og:image" content="%4$s">
				<meta name="twitter:card" content="%6$s">
				</head>
				<body>
				<h1>%1$s</h1>
				<p>%2$s</p>
				<p><a href="%3$s">%3$s</a></p>
				</body>
				</html>
				""".formatted(t, d, url, img, type, card);
	}

	private void url(StringBuilder xml, String path, String changefreq, String lastmod) {
		xml.append("  <url><loc>").append(HtmlUtils.htmlEscape(baseUrl() + path, UTF8)).append("</loc>");
		if (lastmod != null) {
			xml.append("<lastmod>").append(lastmod).append("</lastmod>");
		}
		xml.append("<changefreq>").append(changefreq).append("</changefreq></url>\n");
	}

	private String absolute(String url) {
		return url.startsWith("/") ? baseUrl() + url : url;
	}

	private String baseUrl() {
		String url = props.publicUrl() == null ? "" : props.publicUrl().trim();
		return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
	}

	static String shorten(String text, int max) {
		String flat = text == null ? "" : text.replaceAll("\\s+", " ").trim();
		if (flat.length() <= max) {
			return flat;
		}
		int cut = flat.lastIndexOf(' ', max - 1);
		return flat.substring(0, cut > max / 2 ? cut : max - 1) + "…";
	}

}
