CREATE TABLE IF NOT EXISTS captures (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  merchant     TEXT    NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency     TEXT    NOT NULL,
  card         TEXT,
  ts           TEXT    NOT NULL,
  created_at   INTEGER NOT NULL,
  UNIQUE (merchant, amount_cents, ts)
);

CREATE INDEX IF NOT EXISTS idx_captures_created ON captures (created_at);

-- Counts failed auth attempts per client (hashed IP) per minute for rate limiting.
CREATE TABLE IF NOT EXISTS auth_failures_ip (
  ip_key TEXT    NOT NULL,
  bucket INTEGER NOT NULL,
  count  INTEGER NOT NULL,
  PRIMARY KEY (ip_key, bucket)
);

-- Replaced by auth_failures_ip (global lockout let anyone block the owner). Only held throwaway counters.
DROP TABLE IF EXISTS auth_failures;
