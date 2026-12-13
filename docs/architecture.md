# Seanss architecture

This guide covers the project structure, the ticket purchase flow, and the decisions behind it. The last two sections contain questions for the project presentation and a five-minute demo plan.

## 1. System overview

```text
Browser (React SPA)
   │  fetch /api/... with an Authorization: Bearer <JWT> header when signed in
   ▼
nginx (Docker) serves the frontend build and proxies /api/ to the backend
   ▼
Spring Boot REST API (port 8080)
   │  JPA / Hibernate
   ▼
PostgreSQL 17 (schema managed by Flyway)
```

- The frontend reads application data from the API. It stores the sign-in token and interface preferences in browser storage.
- The backend is stateless and identifies the user from the JWT on each authenticated request.
- In development, the Vite proxy in `frontend/vite.config.ts` serves the same `/api` paths from port 5173.

## 2. Database

The base schema is in [V1__init_schema.sql](../backend/src/main/resources/db/migration/V1__init_schema.sql).

| Table | Contents |
|---|---|
| `users` | Email, BCrypt password hash, name, and role (`USER`, `STAFF`, or `ADMIN`) |
| `cinemas`, `halls`, `seats` | Cinemas, their halls, and numbered seats with row and type (`STANDARD` or `VIP`) |
| `movies` | Runtime, age rating, release date, poster, IMDb ID and rating, director, cast, and poster accent color |
| `movie_translations` | A title and description per language (`et`, `en`, or `ru`) |
| `movie_genres` | Genre codes such as `DRAMA` and `COMEDY`, translated by the frontend |
| `screenings` | Hall, film, start and end times, format, audio language, subtitles, and base price |
| `bookings` | User, screening, status, total, payment deadline, and sales channel |
| `booking_seats` | Seats in each booking, their individual prices, and an `active` flag |
| `payments` | Mock charges and refunds, with the card number represented by its last four digits |

### Migrations

- `V1` creates the base schema.
- `V2` seeds four cinemas, eight halls, seats generated with `generate_series`, and 14 translated demo films.
- `V3` stores hall names as bare numbers such as `1`. The interface supplies the localized label.
- `V4` adds `imdb_id`, `imdb_rating`, `director`, `cast_names`, and `accent_color`. It replaces the original demo films and their screenings and bookings with 16 real 2025–2026 films described in three languages.
- `V5` adds six halls for a total of 14 and clears unbooked future demo screenings so the seeder can rebuild the schedule.
- `V6` adds the `WEB` and `BOX_OFFICE` booking channels. The system account used for simulated box-office sales cannot sign in.
- `V7` adds the `STAFF` role, ticket check-in fields (`checked_in_at` and `checked_in_by`), and `users.deleted_at`.

`ScreeningSeeder` generates 14 days of showtimes at startup and each night at 00:05 Tallinn time. Amounts use integer cents for exact arithmetic. Timestamps use `timestamptz` and are displayed in `Europe/Tallinn`.

### Database constraints

- The partial unique index `booking_seats_active_uq` on `(screening_id, seat_id) WHERE active` prevents two active reservations for one seat. The losing request receives `409 SEAT_TAKEN`. `BookingTest` verifies this with four concurrent requests.
- The `btree_gist` exclusion constraint on `hall_id` and `tstzrange(starts_at, ends_at)` prevents overlapping screenings in a hall. The admin service also checks the 15-minute cleaning break.
- `CHECK` constraints validate statuses, roles, languages, positive prices, and `ends_at > starts_at`.

## 3. Ticket purchase

1. **Choose seats.** Public `GET /api/screenings/{id}/seats` returns the hall map with `FREE`, `HELD`, `SOLD`, or `MINE` for each seat.
2. **Reserve.** Authenticated `POST /api/bookings` expires overdue bookings, cancels the user's previous unpaid booking, and releases their seats by setting `active = false`. It creates a new `PENDING` booking with a 10-minute deadline. A VIP seat costs 150% of the screening's base price.
3. **Pay.** `POST /api/bookings/{id}/pay` locks the booking row with `PESSIMISTIC_WRITE` (`SELECT … FOR UPDATE`). `CardValidator` checks the Luhn checksum, brand, and expiration date. Request validation checks the CVV length. The test cards `4000 0000 0000 0002` and `5100 0000 0000 0016` produce a `DECLINED` payment and leave the booking `PENDING` so the user can retry. A successful mock payment sets the booking to `PAID`. The database retains the card's last four digits and `PaymentRequest.toString()` omits the full number.
4. **Show the ticket.** `/tickets/{id}` displays a QR code with `CINEMA-TICKET:<code>`. Staff open `/staff` to scan it with a phone camera using jsQR, scan with a USB reader, or enter the eight characters printed below it. `POST /api/staff/tickets/check` locks the booking row so a ticket can be admitted once. It returns `ADMIT`, `ALREADY_USED` with the original check-in time, `NOT_VALID`, `WRONG_CINEMA`, `TOO_EARLY`, `ENDED`, or `NOT_FOUND`. Admission opens an hour before the screening. A checked-in ticket is ineligible for a refund.
5. **Refund.** `POST /api/bookings/{id}/refund` accepts eligible tickets up to two hours before the screening, changes the status to `REFUNDED`, releases seats, and adds a `REFUND` payment record.

```text
PENDING ── paid ──────────► PAID ── refunded ──► REFUNDED
   ├───── deadline passed ► EXPIRED
   └───── cancelled ─────► CANCELLED
```

`BookingExpiryJob` cleans up expired holds every minute by default and every 30 minutes on Render to let Neon suspend between requests. The booking deadline is enforced when reading seat availability, reserving seats, or taking payment.

## 4. Film data and poster colors

- **Catalog data.** [OMDb](https://www.omdbapi.com/) supplies film facts and poster URLs. `V4` seeds those facts, and the project includes its own descriptions in Estonian, English, and Russian. Age labels are mapped from US ratings (for example, PG-13 to MS-12 and R to K-16) and are approximate. The seeded catalog works without a live OMDb request.
- **Admin import.** Enter an IMDb ID (`tt…`) or title in the film form. `OmdbService` fetches data to prefill the form. Review the age label, add the localized descriptions, and save. The unique `imdb_id` prevents duplicates and returns `IMDB_ID_TAKEN`.
- **API key.** Pass `OMDB_API_KEY` through the environment on Docker or Render. Local Spring Boot can load it from the ignored `.env` file via `spring.config.import`.
- **Poster colors.** `PosterColors` downsamples each poster to 40 × 60, weights pixel hues by saturation and brightness, and adjusts the winning color for the dark theme. `AccentColorBackfill` fills missing colors in the background at startup. Saving a new movie updates `movies.accent_color`. The frontend uses this color in the film page, billboard, and booking flow. Server-side extraction avoids browser restrictions on reading pixels from another origin.

## 5. Authentication and security

- Registration uses email and a password of at least eight characters with a letter and digit. Passwords are stored as salted BCrypt hashes.
- Sign-in issues an HS256 JWT valid for 24 hours. Users sign in again when it expires.
- Spring Security's OAuth2 Resource Server verifies the token's signature and expiration on each request. `LiveRoleConverter` reads the current role and account status from the database, so role changes and account deletions apply on the next request.
- `AttemptLimiter` uses an in-memory sliding window. It allows five incorrect passwords per account or 20 failures per IP within 15 minutes, 10 sign-ups per IP per hour, and five failed current-password checks for password changes and account deletion. A blocked request gets `429 TOO_MANY_ATTEMPTS` and a `Retry-After` header. The same lockout response applies if a correct password is submitted during the lockout. Tomcat uses the client address supplied by the reverse proxy.
- nginx sets CSP, `X-Frame-Options: DENY`, `nosniff`, referrer and permissions policies, COOP, and HSTS. The ticket scanner requests camera access on the site's own origin. API responses have their own Spring Security headers, including a restrictive CSP and `no-store`.
- In the `prod` profile, `ProductionCheck` rejects development defaults, weak JWT secrets, and non-HTTPS public URLs. Swagger is disabled. `AdminInitializer` creates an admin when credentials are configured and no account with that email exists.

| API area | Access |
|---|---|
| Catalog, screenings, and seat maps | Public |
| `/api/bookings/**` and `/api/users/me/**` | Signed-in users, limited to their own records |
| `/api/staff/**` | `STAFF` and `ADMIN` |
| `/api/admin/**` | `ADMIN` |

Users can export their account, bookings, seats, and payment records as JSON with `GET /api/users/me/export`. Password-confirmed `POST /api/users/me/delete` clears the original personal details and anonymizes the account row referenced by bookings. The original email can be registered again. The last admin and users with tickets to screenings still in progress or yet to start cannot delete their accounts.

API errors use a shared response structure. The frontend translates codes such as `SEAT_TAKEN` into the selected language.

## 6. Frontend

- **React, TypeScript, and Vite.** Page files live in `frontend/src/pages`. The homepage, film, and cinema pages use the main bundle. Less common routes load with `React.lazy` in `App.tsx`, including admin, staff, profile, tickets with their QR library, and calendars with Mantine Date styles. The app preloads seat selection, sign-in, and checkout after the first page appears. `main.tsx` reloads the page once on `vite:preloadError` when an older tab requests a chunk replaced by a deployment.
- **Mantine and Onest.** The theme lives in `frontend/src/theme.ts`. Onest supports Estonian and Cyrillic text.
- **TanStack Query.** API responses are cached and refreshed as needed, including seat maps.
- **React Router.** `RequireAuth`, `RequireAdmin`, and `RequireStaff` guard their routes. Expired authentication sends the user to sign-in and back to the original page. Explicit sign-out and account deletion return to the homepage.
- **Metadata and previews.** `usePageMeta` sets per-page titles and descriptions. nginx routes recognized messaging crawlers to `/api/seo/share`, which returns a compact HTML page with Open Graph tags. Film previews feature the film's poster, while generic pages share `og-image.png`. The backend serves `robots.txt` and `sitemap.xml` using `PUBLIC_URL` for absolute URLs.
- **Localization.** i18next uses typed dictionaries in `frontend/src/i18n/{et,en,ru}.ts`. Film text comes from the API in the requested `Accept-Language`, with English as the fallback.
- **Catalog.** The homepage billboard uses an unfiltered request for the day's films. Search and filters affect the catalog below it. Header search calls `GET /api/movies/search?q=` and considers films with a screening in the next 14 days. It matches across languages, prioritizes titles that start with the query, and returns up to six films with their upcoming screenings.
- **Showtimes.** The film page gets daily counts from `GET /api/movies/{id}/days` and daily showtimes from `GET /api/movies/{id}/screenings`. The cinema picker filters in the browser. The API returns `seatsTotal`, `seatsFree`, and `vipFree` using grouped queries that count sold seats and unexpired holds. `FilmSchedule` highlights the next bookable screening, groups started screenings separately, and offers the next available day when the current day has finished.
- **Other views.** `GET /api/cinemas` supplies hall, seat, and VIP seat counts. The profile derives the number of upcoming tickets and watched films from the user's bookings. Checkout shows the time remaining on the 10-minute hold.

## 7. Admin panel

- **Films.** Create, edit, and delete films with three-language descriptions, genre, age rating, and a poster URL. Hide films with scheduled screenings by marking them inactive.
- **Screenings.** Filter by cinema and film, and edit via a form. Validation rejects times in the past and overlaps, including the cleaning break. Active online bookings block deletion. Abandoned carts can be removed with the screening.
- **Bookings.** Browse and filter a paginated, read-only table.
- **Users.** Search names and emails, filter by role, and view paid booking counts. Confirm a role change from the dropdown. It applies on the next request. Admins cannot change their own roles. The box-office user and deleted accounts are omitted.

## 8. Tests

Integration tests run against a real PostgreSQL container, including the database constraints.

| Test | Coverage |
|---|---|
| `AuthAndSecurityTest` | Sign-up, sign-in, `/me`, weak passwords, duplicate emails, BCrypt, and route access |
| `BookingTest` | Seat prices, concurrent booking, hold expiry and cancellation, validation, and booking ownership |
| `PaymentAndRefundTest` | HTTP purchase flow, declined cards, last four digits only, duplicate and late payment, refunds and deadlines |
| `AdminTest` | Cleaning breaks, past screenings, editing films and translations, validation, and booking constraints |
| `CatalogTest` | Localized catalog, filters, English fallback, not-found responses, daily showtimes, available seats, cinema capacity, and search |
| `CardValidatorTest` | Luhn checksum, formatting, current-month expiry, card brand, and rounded VIP pricing |
| `OmdbMapperTest` | OMDb responses, `N/A` handling, rating mappings, languages, and genres |
| `PosterColorsTest` | Representative hues, dark and monochrome posters, and disabled downloads |
| `PresalePlannerTest` | Occupancy range, variation by film, repeatability, no duplicate sales, and center-seat preference |
| `LimitsAndHeadersTest` | Account and IP rate limits, counter reset, role freshness, and response headers |
| `TicketCheckTest` | Single admission, repeat scans, short codes, cinema restrictions, ended and refunded tickets, permissions, and refund prevention after admission |
| `AccountTest` | Export, password checks, deletion restrictions, anonymization, token invalidation, and email reuse |
| `AdminUsersTest` | Search, filtering of system users, role changes, and role permissions |
| `SeoTest` | Sitemap and robots rules, film and generic previews, and description truncation |
| `ProductionCheckTest` | Rejected development defaults and weak secrets, production configuration, and optional admin credentials |
| `DayPlannerTest` | Fair film distribution, gap and overlap rules, 15-minute boundaries, and existing screenings |

The [Playwright purchase test](../frontend/e2e/purchase.spec.ts) signs up, selects tomorrow's film and two seats, pays with a test card, opens the QR ticket, refunds it, exports the refunded booking and its charge and refund records, deletes the account, and checks that the old password no longer works. Run `npm run e2e` in `frontend` against a running site.

## 9. Project presentation questions

**Why React?** React has a small set of structural requirements. Mantine and TanStack Query cover the UI and data-fetching needs of this project.

**What if two users pick the same seat?** The partial unique index makes one insert win and the other return `409 SEAT_TAKEN`. An application-level availability check alone would leave a race between the check and insert.

**Why hold seats for 10 minutes?** It gives users time to complete checkout and lets other viewers reclaim abandoned seats. Configure the duration through `app.booking.hold-duration`.

**Why use rows for movie translations?** A language can be added without altering the movie schema. Keeping the text separate also makes English fallback straightforward.

**Why store amounts in cents?** Integer cents avoid floating-point rounding errors such as `0.1 + 0.2` differing from `0.3`.

**Why JWT?** The frontend and backend communicate over REST without server-side sessions. The backend still checks the current database role and account status so an unexpired token does not preserve revoked access.

**How do staff prevent ticket reuse?** The server locks the booking row and records the first check-in. A second scan reports the original admission time. Staff can also restrict scanning to a chosen cinema.

**Where is the password stored?** The database stores a salted BCrypt hash.

**Do payments charge cards?** Payments are simulated. Test card numbers exercise success and decline paths.

**How are showtimes and box-office sales generated?** `ScreeningSeeder` adds 14 days of showtimes at startup and nightly, and respects halls with existing screenings for the day. `DayPlanner` is a pure scheduling function. Halls start at staggered times from 10:00, use 15-minute slots and cleaning breaks, start the final screening by 22:45, and finish by 01:00. It prefers the film with the fewest screenings that day and spaces repeat showings within a cinema by three hours. With 14 halls this generally yields four to five screenings per film per day.

`PresaleSeeder` simulates box-office sales with a repeatable pattern based on film popularity, showtime variation, and a higher preference for center seats. One `PAID` `BOX_OFFICE` booking per screening uses the same seat constraints as online sales. The admin booking list shows online transactions. Screening sales totals include both channels. When a screening is edited or deleted, its simulated box-office sale is cleared so future runs can regenerate it when appropriate.

**Why cache OMDb data in PostgreSQL?** The project decides which films to schedule. OMDb supplies facts and poster URLs by title or IMDb ID. Seeded and imported records keep the catalog available independently of OMDb's request quota.

**What gives each film its accent color?** The server extracts a suitable hue from the poster. The site reuses it on the film page, billboard, and ticket purchase screens.

**What does Flyway do?** Flyway applies versioned SQL migrations to bring each database to the same schema. Hibernate verifies the result with `ddl-auto=validate`.

**What is Testcontainers for?** It launches PostgreSQL in Docker for the integration tests, so the tests exercise the same database engine as the site.

**What could be improved next?** Add a reliable source of Estonian and Russian film descriptions.

## 10. Five-minute demo

1. Open the homepage. Show the billboard tint, date picker, cinema, genre, language and 3D filters, the ET/EN/RU language switch, and the cinemas page.
2. Open a movie and show the daily schedule, available seats, and pricing. Show the same day on a phone viewport.
3. Choose a screening and pick seats. Point out VIP pricing and contrast between available and taken seats. Register a demo user if the site asks for sign-in.
4. Use the test card `4000 0000 0000 0002` for a decline, then `4242 4242 4242 4242` for a successful mock payment.
5. Show the QR ticket and find it under **My Tickets**. Use a separate purchase to demonstrate a refund.
6. In **Admin → Users**, assign the demo user the staff role. Open **Ticket Check** as that user and scan the unrefunded ticket or enter its eight-character code. Scan it again to show the already-used result.
7. In the local demo, sign in with the admin credentials from the README. Import a film from OMDb, edit its description, add a screening, and try an overlapping screening to demonstrate validation. Review the booking list.
8. For implementation questions, open Swagger at `http://localhost:8080/swagger-ui.html` or run `.\mvnw.cmd test` from `backend`.
