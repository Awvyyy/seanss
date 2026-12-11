package ee.cinema.movie;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;

import org.junit.jupiter.api.Test;

import ee.cinema.config.AppProperties;

class PosterColorsTest {

	@Test
	void redPosterGivesARedAccent() {
		// dark poster with a big red block, like half the horror posters out there
		BufferedImage poster = poster(new Color(12, 12, 16), new Color(200, 30, 40));

		Color accent = Color.decode(PosterColors.pick(poster));

		assertThat(accent.getRed()).isGreaterThan(accent.getGreen() * 2).isGreaterThan(accent.getBlue() * 2);
	}

	@Test
	void blackAndWhitePosterHasNoAccent() {
		assertThat(PosterColors.pick(poster(Color.BLACK, new Color(180, 180, 180)))).isNull();
	}

	@Test
	void accentIsBrightEnoughToTintADarkPage() {
		// very dark navy poster still gives a usable mid-tone, not a near-black
		float[] hsb = new float[3];
		Color accent = Color.decode(PosterColors.pick(poster(new Color(5, 5, 10), new Color(20, 30, 90))));
		Color.RGBtoHSB(accent.getRed(), accent.getGreen(), accent.getBlue(), hsb);
		assertThat(hsb[2]).isGreaterThanOrEqualTo(0.59f);
	}

	@Test
	void switchedOffMeansNoDownloads() {
		AppProperties props = new AppProperties(null, null, null, null, null, null, new AppProperties.Posters(false), null);
		assertThat(new PosterColors(props).accentOf("https://example.com/poster.jpg")).isNull();
	}

	private static BufferedImage poster(Color background, Color block) {
		BufferedImage image = new BufferedImage(300, 450, BufferedImage.TYPE_INT_RGB);
		Graphics2D g = image.createGraphics();
		g.setColor(background);
		g.fillRect(0, 0, 300, 450);
		g.setColor(block);
		g.fillRect(40, 120, 220, 200);
		g.dispose();
		return image;
	}

}
