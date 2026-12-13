# Surface brief: whole frontend (redesign)

- Scope: every route of `frontend/` (home, movie, seats, checkout, ticket, my tickets, profile, auth, admin).
- Mode: Operate (the visitor is in a task: find a screening, pick seats, pay). Home borrows one billboard from the catalog canon.
- Audience: Tallinn moviegoers; the teacher at the defense on a laptop.
- Constraints: Mantine 9 components stay, all routes/API/behavior stay, et/en/ru copy from i18n, dark only.
- Craft bar: Apollo Kino (schedule + seat flow), Netflix (dark catalog). Branding of neither.

## Direction contract

THESIS: The usual dark cinema site, played straight and finished properly: the city's whole schedule, a poster you can trust and a seat in three clicks. Refuses the half-done version of the same thing (default component kit, grey on grey, random red).

OWN-WORLD: Near-black cool ground (#0e0e12) with two raised neutrals for cards and inputs, one cinema red (#e2232f) only for primary actions, the selected day and chosen seats, VIP gold (#d9a73e) only for VIP seats. Onest variable as the single family (Latin + Cyrillic + Estonian): heavy tight-tracked titles, regular UI weights, tabular figures for every time and price. Posters with 8px corners, no glass, no glow.

STORY: The visitor sees tonight's films, scans times under each poster, opens a film or jumps straight from a time to the hall, picks seats on a clean dark map, pays with the demo card and keeps a QR ticket. Every step shows where you are (Seats, Payment, Ticket).

FIRST VIEWPORT: Home opens on a full-width billboard of the most-screened film of the day: poster art as backdrop behind a left-to-right scrim, title, meta, two-line synopsis, its next three showtimes as buttons and a red "Buy ticket". Directly under it the 7-day strip and the filters, then the poster grid starts inside the first laptop viewport.

FORM: Category standard ("The usual", the canon card), seed: none (pinned) — the user chose "C · Standard cinema site" over the rolled "Two-color poster" and the pick "One timeline for the day". References: Apollo Kino and Netflix.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
