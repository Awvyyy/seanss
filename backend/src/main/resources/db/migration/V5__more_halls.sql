-- 8 halls were not enough for 16 films: every film should get at least 3-4 screenings a day.
-- 6 more halls (14 in total, about 5 shows each a day) and the ScreeningSeeder plans the days again

CREATE TEMPORARY TABLE hall_spec (cinema TEXT, hall TEXT, row_count INT, per_row INT, vip_rows INT);
INSERT INTO hall_spec VALUES
    ('Kino Kesklinn',   '4', 7, 12, 1),
    ('Kino Kesklinn',   '5', 6, 10, 1),
    ('Kino Mustamäe',   '3', 8, 12, 1),
    ('Kino Mustamäe',   '4', 6, 10, 0),
    ('Kino Pirita',     '2', 5,  8, 1),
    ('Kino Telliskivi', 'C', 6, 10, 1);

INSERT INTO halls (cinema_id, name)
SELECT c.id, s.hall FROM hall_spec s JOIN cinemas c ON c.name = s.cinema;

-- same shape as V2: first two rows 2 seats shorter, VIP rows at the back
INSERT INTO seats (hall_id, row_no, seat_no, type)
SELECT h.id, r, n, CASE WHEN r > s.row_count - s.vip_rows THEN 'VIP' ELSE 'STANDARD' END
FROM hall_spec s
JOIN cinemas c ON c.name = s.cinema
JOIN halls h ON h.cinema_id = c.id AND h.name = s.hall
CROSS JOIN LATERAL generate_series(1, s.row_count) AS r
CROSS JOIN LATERAL generate_series(1, s.per_row - CASE WHEN r <= 2 THEN 2 ELSE 0 END) AS n;

DROP TABLE hall_spec;

-- the old fixed-slot demo schedule from today on goes away, the seeder rebuilds it on the next start.
-- anything somebody already booked stays exactly where it is
DELETE FROM screenings s
WHERE s.starts_at >= (date_trunc('day', now() AT TIME ZONE 'Europe/Tallinn') AT TIME ZONE 'Europe/Tallinn')
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.screening_id = s.id);
