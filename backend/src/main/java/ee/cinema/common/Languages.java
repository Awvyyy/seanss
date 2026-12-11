package ee.cinema.common;

import java.util.List;
import java.util.Locale;

public final class Languages {

	public static final List<String> SUPPORTED = List.of("et", "en", "ru");

	public static final String FALLBACK = "en";

	private Languages() {
	}

	public static String resolve(Locale locale) {
		if (locale == null) {
			return FALLBACK;
		}
		String lang = locale.getLanguage();
		return SUPPORTED.contains(lang) ? lang : FALLBACK;
	}

}
