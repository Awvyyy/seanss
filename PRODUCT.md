# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People in Tallinn picking a film for tonight or the weekend: they know roughly when they are free and where they live, and want to see every screening across the city's cinemas in one place, pick seats and pay in a couple of minutes. Primary demo audience: a teacher reviewing the project on a laptop during the school defense. Secondary: a cinema admin who edits movies, screenings and who may do what; door staff who scan tickets at the entrance on a phone or a USB scanner.

## Product Purpose

A showtimes aggregator for Tallinn cinemas (school project). One schedule across all cinemas, filters by date, cinema, genre, audio language and 2D/3D, a seat map per screening, a 10-minute seat hold, mock card payment, a QR ticket and refunds. Success: a visitor goes from "what's on tonight" to a paid ticket without friction, and the defense shows a real, working product.

## Positioning

Unlike a single cinema's website, it puts every Tallinn cinema's schedule in one place (one catalog with shared filters, one per-film schedule grouped by cinema) and lets you book any of them the same way, in Estonian, English or Russian.

## Operating Context

Evening planning on a laptop or phone; the defense happens on a laptop in a classroom. Times are Tallinn local time. Booking needs an account; browsing does not.

At the defense the teacher grades three things with equal weight: every required feature working live (real DB, admin panel, seat choice, mock payment, login/registration), the code and architecture the student can explain, and the design and ease of use. A design change that breaks a flow or can't be explained is a loss, not a win.

## Capabilities and Constraints

- Stack is fixed: React + TypeScript + Vite + Mantine 9 on the frontend, Spring Boot REST API, PostgreSQL. Redesign must keep every route, API call and behavior.
- UI languages: et, en, ru (all copy lives in i18n dictionaries; layout must survive the longest of the three).
- Films are real (16 hits from 2025–2026), facts and posters from the OMDb API; age ratings are mapped from US ratings, local titles only where the official one is certain. Cinemas, screenings and payments stay fictional demo data. The admin can import more films from OMDb (key in `.env`, never in git).
- Age ratings follow the Estonian system (PERE, L, MS-6, MS-12, K-12, K-14, K-16, K-18).
- Payment is a mock behind the scenes (no real money; test cards are listed in the README, not on the site).
- The repo/school name stays "Cinema Project"; the product shown to visitors is Seanss (see Brand Commitments).

## Brand Commitments

- Name: **Seanss** (Estonian for "screening", reads the same in et/en/ru).
- Standing preference (chosen by the user over two original directions, 2026-12-10): the category standard, a dark cinema site played straight, at the craft level of Apollo Kino (ticket flow) and Netflix (catalog). Their craft is the bar; their branding is not to be copied.

## Evidence on Hand

Real film data from OMDb: posters, IMDb rating, director, cast, runtime, release date. Film descriptions are our own. No real cinema photos, logos or reviews. Do not invent review scores, box-office numbers or partner claims.

## Product Principles

- The schedule is the product: times, places and seats come first, decoration second.
- One flow for every cinema: the same steps and the same controls no matter where the film plays.
- Production look (user decision 2026-12-11): the site presents itself as a real store run by the fictional Seanss OÜ, with no demo, school or data-source notes in the UI. Facts stay honest: legal pages describe only what the app really does, social links go to the networks' home pages, no invented reviews or partner logos.
- Three languages are first-class, not translations bolted on.

## Accessibility & Inclusion

Confirmed by the user (2026-12-11): WCAG 2.1 AA basics. Text contrast at AA on the dark surfaces, the whole purchase flow (seat map included) usable from the keyboard with a visible focus ring, seats and status badges never told apart by color alone, and motion that respects `prefers-reduced-motion`.
