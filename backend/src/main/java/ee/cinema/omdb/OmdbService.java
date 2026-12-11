package ee.cinema.omdb;

import java.net.http.HttpClient;
import java.util.Map;
import java.util.regex.Pattern;

import lombok.extern.slf4j.Slf4j;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import ee.cinema.common.ApiException;
import ee.cinema.common.ErrorCode;
import ee.cinema.config.AppProperties;

// thin wrapper around https://www.omdbapi.com. "tt1234567" looks up by imdb id, anything else by title
@Slf4j
@Service
public class OmdbService {

	private static final Pattern IMDB_ID = Pattern.compile("^tt\\d{7,10}$");

	private final AppProperties.Omdb props;

	private final RestClient client;

	public OmdbService(AppProperties props) {
		this.props = props.omdb();
		JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
				HttpClient.newBuilder().connectTimeout(this.props.timeout()).build());
		factory.setReadTimeout(this.props.timeout());
		this.client = RestClient.builder().baseUrl(this.props.baseUrl()).requestFactory(factory).build();
	}

	public OmdbMovie lookup(String query) {
		if (!props.configured()) {
			throw new ApiException(ErrorCode.OMDB_NOT_CONFIGURED, "OMDB_API_KEY is not set");
		}
		String q = query == null ? "" : query.trim();
		if (q.isEmpty()) {
			throw ApiException.validation("Type an IMDb id or a title");
		}
		String param = IMDB_ID.matcher(q).matches() ? "i" : "t";

		Map<String, Object> json;
		try {
			json = client.get()
				.uri(b -> b.queryParam("apikey", props.apiKey()).queryParam(param, q).queryParam("plot", "short").build())
				.retrieve()
				.body(new ParameterizedTypeReference<Map<String, Object>>() {
				});
		}
		catch (RestClientException e) {
			// careful, the url has the key in it, so dont log the whole exception
			log.warn("OMDb request failed: {}", e.getClass().getSimpleName());
			throw new ApiException(ErrorCode.OMDB_UNAVAILABLE, "OMDb did not answer");
		}

		if (json == null || !"True".equals(json.get("Response"))) {
			String error = json == null ? "" : String.valueOf(json.get("Error"));
			if (error.toLowerCase().contains("not found")) {
				throw new ApiException(ErrorCode.OMDB_NOT_FOUND, "OMDb has no film like that");
			}
			log.warn("OMDb said no: {}", error);
			throw new ApiException(ErrorCode.OMDB_UNAVAILABLE, "OMDb refused the request");
		}
		return OmdbMapper.toMovie(json);
	}

}
