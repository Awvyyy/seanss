package ee.cinema;

import org.springframework.boot.SpringApplication;

// run this instead of CinemaApplication if you want the app with a throwaway postgres in docker
public class TestCinemaApplication {

	public static void main(String[] args) {
		SpringApplication.from(CinemaApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
