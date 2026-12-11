package ee.cinema.cinema;

public record CinemaDto(Long id, String name, String address, String district) {

	public static CinemaDto from(Cinema cinema) {
		return new CinemaDto(cinema.getId(), cinema.getName(), cinema.getAddress(), cinema.getDistrict());
	}

}
