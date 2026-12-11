package ee.cinema.movie;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Locale;

import javax.imageio.ImageIO;

import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Component;

import ee.cinema.config.AppProperties;

// the ui tints the billboard and movie page with a color taken from the poster.
// we pick it once on the server and store it, so the browser doesnt need CORS access to amazon's images
@Slf4j
@Component
public class PosterColors {

	private static final int BUCKETS = 18;

	private static final int MAX_BYTES = 5 * 1024 * 1024;

	private final HttpClient http = HttpClient.newBuilder()
		.connectTimeout(Duration.ofSeconds(4))
		.followRedirects(HttpClient.Redirect.NORMAL)
		.build();

	private final boolean enabled;

	public PosterColors(AppProperties props) {
		this.enabled = props.posters() != null && props.posters().colors();
	}

	// null when there's no poster, its offline, or the poster is basically black and white
	public String accentOf(String posterUrl) {
		if (!enabled || posterUrl == null || !posterUrl.startsWith("http")) {
			return null;
		}
		try {
			HttpRequest request = HttpRequest.newBuilder(URI.create(posterUrl)).timeout(Duration.ofSeconds(6)).GET().build();
			HttpResponse<byte[]> response = http.send(request, HttpResponse.BodyHandlers.ofByteArray());
			if (response.statusCode() != 200 || response.body().length > MAX_BYTES) {
				return null;
			}
			BufferedImage image = ImageIO.read(new ByteArrayInputStream(response.body()));
			return image == null ? null : pick(image);
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			return null;
		}
		catch (Exception e) {
			log.debug("Could not read poster {}: {}", posterUrl, e.getMessage());
			return null;
		}
	}

	// groups pixels by hue, weighted by how saturated and bright they are, and takes the winning hue.
	// then pulls it into a range that reads well as a tint on a near-black page
	static String pick(BufferedImage source) {
		int w = 40;
		int h = 60;
		BufferedImage small = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
		Graphics2D g = small.createGraphics();
		g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
		g.drawImage(source, 0, 0, w, h, null);
		g.dispose();

		double[] weight = new double[BUCKETS];
		double[][] sum = new double[BUCKETS][3];
		float[] hsb = new float[3];
		for (int y = 0; y < h; y++) {
			for (int x = 0; x < w; x++) {
				int rgb = small.getRGB(x, y);
				int r = (rgb >> 16) & 0xff;
				int gr = (rgb >> 8) & 0xff;
				int b = rgb & 0xff;
				Color.RGBtoHSB(r, gr, b, hsb);
				// near black and greys say nothing about the mood of the poster
				if (hsb[2] < 0.18f || hsb[1] < 0.22f) {
					continue;
				}
				int bucket = Math.min(BUCKETS - 1, (int) (hsb[0] * BUCKETS));
				double wt = hsb[1] * hsb[2];
				weight[bucket] += wt;
				sum[bucket][0] += r * wt;
				sum[bucket][1] += gr * wt;
				sum[bucket][2] += b * wt;
			}
		}

		int best = 0;
		for (int i = 1; i < BUCKETS; i++) {
			if (weight[i] > weight[best]) {
				best = i;
			}
		}
		// fewer than ~5% of pixels with real color -> treat the poster as monochrome
		if (weight[best] < w * h * 0.05 * 0.3) {
			return null;
		}

		Color.RGBtoHSB((int) (sum[best][0] / weight[best]), (int) (sum[best][1] / weight[best]),
				(int) (sum[best][2] / weight[best]), hsb);
		float saturation = clamp(hsb[1], 0.45f, 0.85f);
		float brightness = clamp(hsb[2], 0.6f, 0.85f);
		int out = Color.HSBtoRGB(hsb[0], saturation, brightness) & 0xffffff;
		return String.format(Locale.ROOT, "#%06x", out);
	}

	private static float clamp(float v, float min, float max) {
		return Math.max(min, Math.min(max, v));
	}

}
