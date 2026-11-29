-- BottleCheck schema. Run once against an empty Neon database (SQL editor or psql).
-- Every brewery-owned record carries brewery_id, so a second brewery is a data change, not a rebuild.

CREATE TABLE IF NOT EXISTS breweries (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A brand is a product line under a brewery (for example Brand A Lager).
CREATE TABLE IF NOT EXISTS brands (
  id          SERIAL PRIMARY KEY,
  brewery_id  INT NOT NULL REFERENCES breweries(id),
  name        TEXT NOT NULL,
  UNIQUE (brewery_id, name)
);

-- A production run of one brand. The dates are shown to consumers on the verification page.
CREATE TABLE IF NOT EXISTS batches (
  id               SERIAL PRIMARY KEY,
  brewery_id       INT NOT NULL REFERENCES breweries(id),
  brand_id         INT NOT NULL REFERENCES brands(id),
  batch_no         TEXT NOT NULL,
  manufactured_on  DATE NOT NULL,
  expiry_on        DATE NOT NULL,
  UNIQUE (brewery_id, batch_no)
);

CREATE TABLE IF NOT EXISTS cartons (
  id          SERIAL PRIMARY KEY,
  brewery_id  INT NOT NULL REFERENCES breweries(id),
  batch_id    INT NOT NULL REFERENCES batches(id),
  carton_no   TEXT NOT NULL,
  UNIQUE (brewery_id, carton_no)
);

-- One row per batch of codes the company buys (for example BATCH-001). This is the record of what was issued.
CREATE TABLE IF NOT EXISTS code_batches (
  id               SERIAL PRIMARY KEY,
  brewery_id       INT NOT NULL REFERENCES breweries(id),
  batch_ref        TEXT NOT NULL,
  issued_count     INT NOT NULL CHECK (issued_count > 0),
  unit_price_kobo  INT NOT NULL DEFAULT 0 CHECK (unit_price_kobo >= 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brewery_id, batch_ref)
);

-- One row per QR code. A code is issued first (batch_id NULL) and linked to a bottle when packed.
-- status: issued (live), locked (no longer verifiable), revoked (withdrawn by the brewery).
-- first_verified_at is set once, by the first successful check. It is the one-time guard.
CREATE TABLE IF NOT EXISTS bottles (
  id                 BIGSERIAL PRIMARY KEY,
  code               TEXT NOT NULL UNIQUE,
  brewery_id         INT NOT NULL REFERENCES breweries(id),
  code_batch_id      INT REFERENCES code_batches(id),
  batch_id           INT REFERENCES batches(id),
  carton_id          INT REFERENCES cartons(id),
  status             TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'locked', 'revoked')),
  first_verified_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS bottles_brewery_idx ON bottles(brewery_id);
CREATE INDEX IF NOT EXISTS bottles_code_batch_idx ON bottles(code_batch_id);

-- Append-only log of every check, including failed ones. Consumers are not identified.
CREATE TABLE IF NOT EXISTS scans (
  id          BIGSERIAL PRIMARY KEY,
  code        TEXT NOT NULL,
  bottle_id   BIGINT REFERENCES bottles(id),
  result      TEXT NOT NULL,
  user_agent  TEXT,
  scanned_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS scans_bottle_idx ON scans(bottle_id);
CREATE INDEX IF NOT EXISTS scans_time_idx ON scans(scanned_at);

-- Staff accounts. Platform admins have no brewery; brewery staff must belong to one.
CREATE TABLE IF NOT EXISTS staff_users (
  id             SERIAL PRIMARY KEY,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  role           TEXT NOT NULL CHECK (role IN ('brewery_staff', 'platform_admin')),
  brewery_id     INT REFERENCES breweries(id),
  CHECK (role = 'platform_admin' OR brewery_id IS NOT NULL)
);

-- Who did what. Code creation and revocations are recorded here.
CREATE TABLE IF NOT EXISTS audit_log (
  id             BIGSERIAL PRIMARY KEY,
  staff_user_id  INT REFERENCES staff_users(id),
  action         TEXT NOT NULL,
  detail         JSONB,
  at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Fixed one-minute counters that slow down guessing and brute-force attempts.
CREATE TABLE IF NOT EXISTS rate_limits (
  key           TEXT NOT NULL,
  window_start  TIMESTAMPTZ NOT NULL,
  hits          INT NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);

-- The first brewery. Add more with INSERT when clients join.
INSERT INTO breweries (name) VALUES ('Sample Brewery Ltd') ON CONFLICT (name) DO NOTHING;
