package ee.cinema.admin;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.format.annotation.DateTimeFormat;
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

import ee.cinema.admin.AdminDtos.HallView;
import ee.cinema.admin.AdminDtos.ScreeningForm;
import ee.cinema.admin.AdminDtos.ScreeningView;
import ee.cinema.common.Languages;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminScreeningController {

	private final AdminScreeningService service;

	@GetMapping("/halls")
	public List<HallView> halls() {
		return service.halls();
	}

	@GetMapping("/screenings")
	public List<ScreeningView> list(
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
			@RequestParam(required = false) Long cinemaId,
			@RequestParam(required = false) Long movieId,
			Locale locale) {
		return service.list(date, cinemaId, movieId, Languages.resolve(locale));
	}

	@PostMapping("/screenings")
	@ResponseStatus(HttpStatus.CREATED)
	public ScreeningView create(@Valid @RequestBody ScreeningForm form) {
		return service.create(form);
	}

	@PutMapping("/screenings/{id}")
	public ScreeningView update(@PathVariable long id, @Valid @RequestBody ScreeningForm form) {
		return service.update(id, form);
	}

	@DeleteMapping("/screenings/{id}")
	public ResponseEntity<Void> delete(@PathVariable long id) {
		service.delete(id);
		return ResponseEntity.noContent().build();
	}

}
