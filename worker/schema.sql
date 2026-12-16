-- The weekly timetable. Dates are counted from it, weekday 1 is Monday.
CREATE TABLE IF NOT EXISTS slots (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('start', 'game', 'attack')),
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  hour INTEGER NOT NULL CHECK (hour BETWEEN 6 AND 22),
  minutes INTEGER NOT NULL CHECK (minutes > 0),
  price INTEGER NOT NULL CHECK (price > 0),
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE,
  slot_id INTEGER NOT NULL REFERENCES slots(id),
  date TEXT NOT NULL,
  hour INTEGER NOT NULL,
  spot INTEGER NOT NULL CHECK (spot BETWEEN 1 AND 12),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  price INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'came', 'cancelled')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- One person on a spot. A cancelled booking frees it.
CREATE UNIQUE INDEX IF NOT EXISTS bookings_spot ON bookings (slot_id, date, spot) WHERE status <> 'cancelled';

CREATE TABLE IF NOT EXISTS attempts (key TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_key ON attempts (key, at);

-- DEMO DATA: the timetable and prices are made up.
INSERT OR IGNORE INTO slots (id, kind, weekday, hour, minutes, price) VALUES
  (1, 'start', 1, 19, 90, 250),
  (2, 'game', 2, 20, 120, 180),
  (3, 'start', 3, 19, 90, 250),
  (4, 'game', 4, 20, 120, 180),
  (5, 'attack', 5, 19, 90, 300),
  (6, 'game', 6, 11, 120, 200),
  (7, 'attack', 7, 17, 90, 300);
