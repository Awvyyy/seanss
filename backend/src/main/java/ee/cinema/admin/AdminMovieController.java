package ee.cinema.admin;

import java.util.List;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import ee.cinema.admin.AdminDtos.MovieForm;
import ee.cinema.admin.AdminDtos.MovieView;
import ee.cinema.omdb.OmdbMovie;
import ee.cinema.omdb.OmdbService;

@RestController
@RequestMapping("/api/admin/movies")
@RequiredArgsConstructor
public class AdminMovieController {

	private final AdminMovieService service;

	private final OmdbService omdb;

	@GetMapping
	public List<MovieView> list() {
		return service.list();
	}

	// prefill for the movie form, nothing gets saved here
	@GetMapping("/omdb")
	public OmdbMovie omdb(@RequestParam String query) {
		return omdb.lookup(query);
	}

	@GetMapping("/{id}")
	public MovieView get(@PathVariable long id) {
		return service.get(id);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public MovieView create(@Valid @RequestBody MovieForm form) {
		return service.create(form);
	}

	@PutMapping("/{id}")
	public MovieView update(@PathVariable long id, @Valid @RequestBody MovieForm form) {
		return service.update(id, form);
	}

	@DeleteMapping("/{id}")
	public ResponseEntity<Void> delete(@PathVariable long id) {
		service.delete(id);
		return ResponseEntity.noContent().build();
	}

}
