<div align="center">

<img src="frontend/public/favicon.svg" width="76" alt="">

# Seanss

**Every screening in Tallinn cinemas in one place, and one way to book them all.**

[seanss.eu](https://seanss.eu) · [How it works](docs/architecture.md) · [Design system](DESIGN.md) · [License](#license-and-credits)

[![CI](https://github.com/Awvyyy/seanss/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Awvyyy/seanss/actions/workflows/ci.yml) ![Java 25](https://img.shields.io/badge/Java-25-e2232f?style=flat-square&labelColor=1a1a20&logo=openjdk&logoColor=white) ![Spring Boot 4.2](https://img.shields.io/badge/Spring_Boot-4.2-e2232f?style=flat-square&labelColor=1a1a20&logo=springboot&logoColor=white) ![React 19](https://img.shields.io/badge/React-19-e2232f?style=flat-square&labelColor=1a1a20&logo=react&logoColor=white) ![TypeScript 7](https://img.shields.io/badge/TypeScript-7-e2232f?style=flat-square&labelColor=1a1a20&logo=typescript&logoColor=white) ![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-e2232f?style=flat-square&labelColor=1a1a20&logo=postgresql&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-Compose-e2232f?style=flat-square&labelColor=1a1a20&logo=docker&logoColor=white) ![ET · EN · RU](https://img.shields.io/badge/UI-ET_·_EN_·_RU-d9a73e?style=flat-square&labelColor=1a1a20)

<br>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/hero.jpg">
  <img src="docs/images/demo.webp" alt="A 30-second tour of Seanss in five steps: find a film in the search, pick a showtime, choose two seats, pay with a test card and see it go through, get the ticket with its QR code">
</picture>

</div>

<br>

Seanss is a school project that lets you browse films, choose seats and try the full booking process
in Estonian, English or Russian. The catalog features real films from 2025–2026. Cinemas, showtimes
and payments are simulated. Use [test cards](#accounts-and-test-data) for checkout.

## A walk through it

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/home.jpg" alt="Home page with the rotating billboard">
      <h3>The day's billboard</h3>
      The biggest films of the day rotate on top, each one tinting the page with a color taken from its poster.
      Under it the full catalog with filters by date, cinema, genre, audio language, 2D/3D and title.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/schedule.jpg" alt="Showtimes on the film page">
      <h3>Showtimes that answer "what can I still catch?"</h3>
      The next screening you can buy is a big card lit by the film; the rest of the day sits beside it as rows with the
      end time, free seats and price. Started ones fold into one line, a finished day points to the next one.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/seats.jpg" alt="Seat map of a hall with two seats picked">
      <h3>A seat map that looks like a hall</h3>
      Curved rows facing a glowing screen, VIP seats in gold, taken ones crossed out. Picked seats are held for
      10 minutes while you pay.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/checkout.jpg" alt="Payment page with the hold timer and card form">
      <h3>Checkout with a visible clock</h3>
      The hold timer stays in view, the order sits next to the card form, and screen readers hear a warning two
      minutes and one minute before the seats go back on sale. Payments are a mock.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/ticket.jpg" alt="Ticket with a QR code">
      <h3>A ticket you show at the door</h3>
      QR code and an 8-character code on a perforated stub, add to calendar, directions, and a refund up to two hours
      before the screening.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/staff.jpg" alt="Ticket check page with a green Come in verdict">
      <h3>Ticket check for door staff</h3>
      Scan with the phone camera or a USB scanner, or type the code. One big verdict: come in, too early,
      wrong cinema, already used or not valid.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/admin.jpg" alt="Admin panel with the day's screenings">
      <h3>Admin panel</h3>
      Films in three languages with one-click import from OMDb, screenings with an overlap check per hall,
      bookings with search, users and roles.
    </td>
    <td width="50%" valign="top">
      <h3>Also</h3>
      <ul>
        <li>Cinemas page with what each one is still showing today</li>
        <li>Sign up / log in (JWT), "My tickets", profile with a data export and account deletion</li>
        <li>Estonian, English and Russian, with real plural forms</li>
        <li>Dark UI built to WCAG AA: keyboard focus, skip link, screen reader names for every control</li>
        <li>Link previews for chat apps, sitemap and robots.txt for search engines</li>
      </ul>
    </td>
  </tr>
</table>

### On a phone

<img src="docs/images/phones.jpg" alt="Four phone screens: the billboard, showtimes, the seat map with the total bar, and a ticket">

## Stack

| Part | Tech |
|---|---|
| Database | PostgreSQL 17, Flyway migrations |
| Backend | Java 25, Spring Boot 4.2 (Web MVC, Data JPA, Security + JWT, Validation), springdoc OpenAPI |
| Frontend | React 19, TypeScript, Vite, Mantine 9, TanStack Query, React Router, i18next |
| Tests | JUnit 5 + Testcontainers (real Postgres in Docker) |
| Run | Docker Compose (db + backend + frontend behind nginx) |

## Quick start (everything in Docker)

Needs Docker Desktop running.

```powershell
docker compose up --build
```

Open http://localhost:3000. First build takes a few minutes (Maven and npm download everything once).

Stop with `Ctrl+C`; `docker compose down -v` also wipes the database.

## Accounts and test data

| What | Value |
|---|---|
| Local demo admin | `admin@cinema.local` / `Admin12345` |
| Card that always works (the site itself no longer lists test cards) | `4242 4242 4242 4242`, any future expiry, any CVV |
| Card that always gets declined | `4000 0000 0000 0002` (or `5100 0000 0000 0016`) |

Regular users just sign up on the site: email + password (8+ chars, at least one letter and one digit).
Roles are handed out in Admin → Users: **Door staff** only get the ticket check page (`/staff`), **Admin** gets everything.
A role change works on the next request, nobody has to log in again.
Screenings are generated for the next 14 days on startup and topped up every midnight.

## Running for development

1. Database only:
   ```powershell
   docker compose up -d db
   ```
2. Backend (JDK 25), API on http://localhost:8080:
   ```powershell
   cd backend; .\mvnw.cmd spring-boot:run
   ```
   Swagger UI: http://localhost:8080/swagger-ui.html
3. Frontend (Node 22+), site on http://localhost:5173, `/api` is proxied to the backend:
   ```powershell
   cd frontend; npm install; npm run dev
   ```

### Tests

[GitHub Actions](https://github.com/Awvyyy/seanss/actions/workflows/ci.yml) runs the backend tests
and the frontend lint and build checks on pushes to `main` and pull requests targeting `main`.
A separate job starts the full Compose stack on the runner and runs the [purchase and refund test](frontend/e2e/purchase.spec.ts) in Chromium against a fresh local database.

Backend tests start their own Postgres through Testcontainers, so Docker has to be running:

```powershell
cd backend; .\mvnw.cmd test
```

Frontend checks:

```powershell
cd frontend; npm run lint; npm run build
```

End-to-end purchase test (Playwright): signs up, buys two seats with the test card, opens the ticket, refunds it,
downloads the data file and deletes the account. It runs against a live site, by default the Docker one on :3000:

```powershell
docker compose up --build -d
cd frontend; $env:E2E_CHANNEL="msedge"; npm run e2e
```

`E2E_CHANNEL=msedge` (or `chrome`) uses the browser already installed; without it run `npx playwright install chromium` once.
`E2E_BASE_URL` points it at another copy of the site. Every run signs up one user, and sign-ups are limited to 10 an hour per
address (locally everything comes from the Docker gateway), so after many runs in a row restart the backend.

The pictures in this README come from the running Docker copy: `readme-shots.mjs` signs in as the admin, takes the
screenshots (the ticket, payment and door check get a made-up booking, so nothing is bought) and frames them.
`readme-video.mjs` makes the loop on top: it records the same walk with the browser's own screencast, then edits it
in the browser (title card, camera moves, captions, clicks) and packs the frames into an animated WebP, no ffmpeg
needed. The booking and the payment in it are made up the same way. Visitors who ask their system for less motion
get the still picture instead:

```powershell
cd frontend; $env:E2E_CHANNEL="msedge"; node scripts/readme-shots.mjs; node scripts/readme-video.mjs
```

## Configuration

Copy `.env.example` to `.env` to override the defaults. Docker Compose reads it, and so does a local
`mvnw spring-boot:run` (the backend imports `../.env`). `.env` is gitignored, keep keys there:

| Variable | Default | What |
|---|---|---|
| `DB_PASSWORD` | `cinema` | Postgres password |
| `JWT_SECRET` | dev value | HS256 key for tokens, at least 32 chars |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | see above | admin created on first start |
| `OMDB_API_KEY` | empty | free key from omdbapi.com; without it everything works except "Import from OMDb" |
| `PUBLIC_URL` | `http://localhost:3000` | where people open the site; sitemap, robots.txt and link previews use it |
| `SPRING_PROFILES_ACTIVE` | empty | `prod` on a real server, see below |

### Production

Start the backend with `SPRING_PROFILES_ACTIVE=prod`. It then refuses to start while any local default is still in place
and says which one: `JWT_SECRET` (32+ chars, not the example; `openssl rand -base64 48`), `DB_PASSWORD` (not `cinema`),
`ADMIN_PASSWORD` (12+ chars, or empty: then no admin account is created) and `PUBLIC_URL` (the https address).
Swagger is off in prod. Also:

- only nginx (port 80/443) should be reachable from outside, not the backend's 8080 or Postgres' 5432;
- nginx overwrites `X-Forwarded-For` with the address it sees. With a load balancer in front of it, switch it to
  `$proxy_add_x_forwarded_for`, otherwise the login limits count everyone as one address.

### Free hosting for seanss.eu

<details>
<summary>Render + Neon, step by step</summary>

[Render Free](https://render.com/docs/free) runs the site and API together from `Dockerfile.render` in Frankfurt.
[Neon Free](https://neon.com/docs/introduction/plans) provides persistent PostgreSQL. Render sleeps after 15 minutes
without requests, so the first visit after a pause can take about a minute.

1. In Neon, create a PostgreSQL 17 project on the Free plan in Frankfurt. From **Connect**, copy the
   host, database name, user and password for a direct connection.
2. Push this repository to a private GitHub repository and grant Render access to that repository.
   In Render, choose **New → Blueprint** and select it. Render reads `render.yaml` and generates `JWT_SECRET`.
   Set `DB_USER` and `DB_PASSWORD` from Neon. Substitute the direct host and database name in the following
   `DB_URL`.

   ```text
   jdbc:postgresql://<neon-host>:5432/<database>?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory&reWriteBatchedInserts=true
   ```

   To enable the admin panel, add `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 12 characters
   before the first public deploy. Set `OMDB_API_KEY` to enable film import.
3. After the Render deploy is healthy, open its custom domain settings to get the assigned `*.onrender.com`
   hostname. Set the following records at Zone.ee, then verify both domains in Render. Replace old web A
   and AAAA records for the same names if present. Render issues TLS certificates after DNS verification.

   | Name | Type | Value |
   |---|---|---|
   | `@` | `A` | `216.24.57.1` |
   | `www` | `CNAME` | The assigned `*.onrender.com` hostname |

   [Render DNS instructions](https://render.com/docs/configure-other-dns)
4. Open `https://seanss.eu` and verify that the catalog loads. Check `/healthz`, `/api/cinemas`, `/sitemap.xml`
   and the redirect from `https://www.seanss.eu`. Run the purchase test with `E2E_BASE_URL=https://seanss.eu`.

</details>

### Security

- Login: 5 wrong passwords for one account or 20 from one address in 15 minutes, then `429` with `Retry-After`.
  Sign-ups: 10 an hour per address. Wrong current password (change password, delete account): 5 per 15 minutes.
  Counted in memory, so per backend instance.
- The role is read from the database on every request, so a demoted admin or a deleted account loses access at once,
  even with a token that is still valid.
- nginx sends CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (camera only for the ticket
  check), COOP and HSTS; Spring adds its own set to API answers.

Other knobs (hold time, refund deadline, seats per booking, cleaning break between screenings) live in
`backend/src/main/resources/application.properties` under `app.*`.

## Project layout

```
backend/
  src/main/java/ee/cinema/
    auth/ user/        sign up, login, JWT, profile
    cinema/ movie/     cinemas, halls, seats, films + translations, poster accent colors
    omdb/              OMDb client for the admin import
    screening/         screenings and the seat map
    booking/ payment/  seat holds, mock payment, refunds, expiry job
    admin/             admin endpoints, users and roles
    staff/             ticket check at the door
    seo/               robots.txt, sitemap.xml, link previews for chat apps
    seed/              generates demo screenings
    config/ common/    security, errors, shared bits
  src/main/resources/db/migration/   Flyway: schema, demo cinemas, real films (V4), 14 halls (V5), box office sales (V6),
                                     door staff, check-in and deleted accounts (V7)
  src/test/                          integration tests (Testcontainers)
frontend/
  src/pages/          one file per page (admin/ for the admin panel)
  src/components/     layout, seat map, small shared pieces
  src/api/            typed API client
  src/i18n/           et / en / ru dictionaries
  e2e/                Playwright purchase test
  scripts/            source of public/og-image.png (the picture shown when the site is shared), readme-shots.mjs, readme-video.mjs
docs/                 architecture, booking flow, and demo guide
  images/             README pictures and the demo loop, made by frontend/scripts/readme-shots.mjs and readme-video.mjs
```

## API overview

Public: `GET /api/movies`, `/api/movies/search?q=`, `/api/movies/{id}`, `/api/movies/{id}/screenings`, `/api/movies/{id}/days`, `/api/cinemas` (with hall and seat counts), `/api/screenings/{id}`, `/api/screenings/{id}/seats`.
Auth: `POST /api/auth/register`, `/api/auth/login`, `GET /api/auth/me`.
Logged in: `POST /api/bookings`, `GET /api/bookings/my`, `/api/bookings/{id}`, `POST /api/bookings/{id}/pay`, `/refund`, `DELETE /api/bookings/{id}`, `PUT /api/users/me`, `/api/users/me/password`, `GET /api/users/me/export` (all your data as JSON), `POST /api/users/me/delete` (with the password).
Door staff and admins: `POST /api/staff/tickets/check` (QR text, uuid or the 8 printed characters; answers ADMIT, ALREADY_USED, NOT_VALID, WRONG_CINEMA, TOO_EARLY, ENDED or NOT_FOUND).
Admin: `/api/admin/movies`, `/api/admin/movies/omdb?query=`, `/api/admin/screenings`, `/api/admin/halls`, `/api/admin/bookings?status=&q=` (q: booking number, ticket code or email), `/api/admin/users?q=&role=`, `PUT /api/admin/users/{id}/role`.
SEO: `/robots.txt`, `/sitemap.xml` and `/api/seo/share?path=` (what link preview bots get instead of the app).

Full list with request/response shapes is in Swagger.

## Notes

- Age ratings of the real films are mapped from the US ones (PG-13 -> MS-12, R -> K-16 and so on), not official
  Estonian ratings. The admin can change them.
- Local titles are used only where the official Estonian or Russian title is known for sure.

## License and credits

The original Seanss source code and documentation are available under the [MIT License](LICENSE).
Third-party materials are excluded from this grant.

- The [demo catalog](backend/src/main/resources/db/migration/V4__real_movies.sql) uses film metadata
  from [OMDb by Brian Fritz](https://www.omdbapi.com/), which publishes its content under
  [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The demo includes localized
  titles and descriptions and maps age ratings to local categories.
- Film posters, including those visible in the screenshots, belong to their respective rights holders.
  Check reuse permissions before redistributing the artwork.
- Third-party libraries, fonts and tools retain their own licenses.
