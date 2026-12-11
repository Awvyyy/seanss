-- tickets sold at the cinema box office, not online. they hold seats exactly like any other booking,
-- so the halls are not empty, but the admin booking list only shows the online ones (channel WEB)
ALTER TABLE bookings
    ADD COLUMN channel VARCHAR(12) NOT NULL DEFAULT 'WEB' CHECK (channel IN ('WEB', 'BOX_OFFICE'));

-- the account box office sales hang on. '!' is not a bcrypt hash, so nobody can ever log in with it
INSERT INTO users (email, password_hash, full_name, role)
VALUES ('box-office@seanss.internal', '!', 'Box office', 'USER')
ON CONFLICT (email) DO NOTHING;

CREATE INDEX bookings_box_office_idx ON bookings (screening_id) WHERE channel = 'BOX_OFFICE';
