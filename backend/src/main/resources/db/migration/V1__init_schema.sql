-- needed for the EXCLUDE constraint on screenings
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE users (
    id            BIGSERIAL PRIMARY KEY,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    full_name     VARCHAR(100) NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT users_email_key UNIQUE (email)
);

CREATE TABLE cinemas (
    id       BIGSERIAL PRIMARY KEY,
    name     VARCHAR(100) NOT NULL UNIQUE,
    address  VARCHAR(200) NOT NULL,
    district VARCHAR(100) NOT NULL
);

CREATE TABLE halls (
    id        BIGSERIAL PRIMARY KEY,
    cinema_id BIGINT      NOT NULL REFERENCES cinemas (id),
    name      VARCHAR(50) NOT NULL,
    UNIQUE (cinema_id, name)
);

CREATE TABLE seats (
    id      BIGSERIAL PRIMARY KEY,
    hall_id BIGINT      NOT NULL REFERENCES halls (id),
    row_no  INT         NOT NULL CHECK (row_no > 0),
    seat_no INT         NOT NULL CHECK (seat_no > 0),
    type    VARCHAR(20) NOT NULL DEFAULT 'STANDARD' CHECK (type IN ('STANDARD', 'VIP')),
    UNIQUE (hall_id, row_no, seat_no)
);

CREATE TABLE movies (
    id                BIGSERIAL PRIMARY KEY,
    original_title    VARCHAR(200) NOT NULL,
    duration_min      INT          NOT NULL CHECK (duration_min BETWEEN 1 AND 600),
    age_rating        VARCHAR(10)  NOT NULL,
    release_date      DATE,
    poster_url        VARCHAR(500),
    trailer_url       VARCHAR(500),
    original_language VARCHAR(10)  NOT NULL,
    active            BOOLEAN      NOT NULL DEFAULT TRUE,
    tmdb_id           BIGINT UNIQUE, -- for later when we hook up TMDb
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE movie_translations (
    movie_id    BIGINT       NOT NULL REFERENCES movies (id) ON DELETE CASCADE,
    lang        VARCHAR(2)   NOT NULL CHECK (lang IN ('et', 'en', 'ru')),
    title       VARCHAR(200) NOT NULL,
    description TEXT         NOT NULL,
    PRIMARY KEY (movie_id, lang)
);

CREATE TABLE movie_genres (
    movie_id BIGINT      NOT NULL REFERENCES movies (id) ON DELETE CASCADE,
    genre    VARCHAR(30) NOT NULL,
    PRIMARY KEY (movie_id, genre)
);

CREATE TABLE screenings (
    id               BIGSERIAL PRIMARY KEY,
    movie_id         BIGINT      NOT NULL REFERENCES movies (id),
    hall_id          BIGINT      NOT NULL REFERENCES halls (id),
    starts_at        TIMESTAMPTZ NOT NULL,
    ends_at          TIMESTAMPTZ NOT NULL,
    format           VARCHAR(10) NOT NULL CHECK (format IN ('TWO_D', 'THREE_D')),
    language         VARCHAR(2)  NOT NULL,
    subtitles        VARCHAR(20), -- like 'et,ru', null = no subs
    base_price_cents INT         NOT NULL CHECK (base_price_cents > 0),
    CHECK (ends_at > starts_at),
    -- db flat out refuses two screenings in one hall at the same time, the cleaning break is checked in the service
    CONSTRAINT screenings_no_overlap EXCLUDE USING gist (hall_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
);

CREATE INDEX screenings_starts_at_idx ON screenings (starts_at);
CREATE INDEX screenings_movie_idx ON screenings (movie_id, starts_at);

CREATE TABLE bookings (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT      NOT NULL REFERENCES users (id),
    screening_id BIGINT      NOT NULL REFERENCES screenings (id),
    status       VARCHAR(20) NOT NULL CHECK (status IN ('PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'REFUNDED')),
    total_cents  INT         NOT NULL CHECK (total_cents >= 0),
    expires_at   TIMESTAMPTZ NOT NULL,
    ticket_code  VARCHAR(36) UNIQUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    paid_at      TIMESTAMPTZ,
    refunded_at  TIMESTAMPTZ
);

CREATE INDEX bookings_user_idx ON bookings (user_id);
CREATE INDEX bookings_screening_idx ON bookings (screening_id);
CREATE INDEX bookings_pending_idx ON bookings (expires_at) WHERE status = 'PENDING';

CREATE TABLE booking_seats (
    id           BIGSERIAL PRIMARY KEY,
    booking_id   BIGINT  NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
    screening_id BIGINT  NOT NULL REFERENCES screenings (id),
    seat_id      BIGINT  NOT NULL REFERENCES seats (id),
    price_cents  INT     NOT NULL CHECK (price_cents >= 0),
    -- we dont delete rows on cancel/refund, just flip this flag so history stays
    active       BOOLEAN NOT NULL DEFAULT TRUE
);

-- THE index: only one live booking can hold a seat for a screening
CREATE UNIQUE INDEX booking_seats_active_uq ON booking_seats (screening_id, seat_id) WHERE active;
CREATE INDEX booking_seats_booking_idx ON booking_seats (booking_id);

-- never store the full card number or cvv, even in a mock. last 4 digits only
CREATE TABLE payments (
    id           BIGSERIAL PRIMARY KEY,
    booking_id   BIGINT      NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
    type         VARCHAR(10) NOT NULL CHECK (type IN ('CHARGE', 'REFUND')),
    status       VARCHAR(10) NOT NULL CHECK (status IN ('SUCCESS', 'DECLINED')),
    amount_cents INT         NOT NULL CHECK (amount_cents >= 0),
    card_last4   VARCHAR(4)  NOT NULL,
    card_brand   VARCHAR(20) NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX payments_booking_idx ON payments (booking_id);
