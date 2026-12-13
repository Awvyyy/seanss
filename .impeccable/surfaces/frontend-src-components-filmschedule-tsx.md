---
version: 1
slug: "frontend-src-components-filmschedule-tsx"
primary_target: "frontend/src/components/FilmSchedule.tsx"
related_targets: ["frontend/src/pages/MoviePage.tsx"]
---

# Surface brief: film page Showtimes (FilmSchedule)

- Scope: the main view of the Showtimes block on the film page (desktop and phone). The heading line, day picker, cinema switch and the hover card stay as they are.
- Mode: Operate. The visitor has picked the film and wants a time, then seats.
- Audience: Tallinn moviegoers on a laptop or phone; the teacher at the defense.
- Job: read "when" first, get to the seat map in one click.
- Proof: real screenings from the API (2–5 a day per film, 1–4 cinemas), seats counted from paid seats and live holds, prices per screening.
- Constraints: Mantine 9, et/en/ru from i18n, dark only, every screening still links to /screenings/:id, the hover card (time range, languages, seat bar, VIP, price, Choose seats) is kept as is. The user rejected lanes on a time axis twice: "looks like a chart, doesn't fit the site".

## Direction contract

THESIS: The next screening you can still get, set as the ticket you are about to buy, and the rest of the day as a short list beside it. Refuses the chart: no axis, no lanes, no gaps drawn as empty space.

OWN-WORLD: The site's world unchanged. The lead is a film-lit card (poster accent washed into --raised, hairline tinted with it, like the billboard), time at billboard scale (88px, 800, tabular), one red Choose seats. The other screenings are solid --raised rows with --edge hairlines, the time-button material. Gold only for 3D and VIP.

STORY: The visitor reads the big time and how soon it is, sees cinema, hall and seats, and either clicks Choose seats or scans the list for a later time and clicks that row (the hover card gives the detail).

FIRST VIEWPORT: Under the heading, day tiles and cinema switch: a two-column grid, lead card left (5/12), "More that day" list right (7/12), rows 64px. Phones: the lead card full width on top with a full-width red button, then the rows.

FORM: Spotlight + list ("Highlight the next screening"), position 4 of 7 in the grounded list, dealt card; seed:7a6c29c31ad9899c.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
