-- door staff can check tickets
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('USER', 'STAFF', 'ADMIN'));

-- a deleted account keeps its row with name and email wiped: bookings and payments
-- have to stay for accounting, and they reference the user
ALTER TABLE users ADD COLUMN deleted_at TIMESTAMPTZ;

-- scanned at the entrance. a ticket gets in once
ALTER TABLE bookings ADD COLUMN checked_in_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN checked_in_by BIGINT REFERENCES users (id);
