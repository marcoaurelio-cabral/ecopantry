-- Esquema de EcoPantry. Se aplica al arrancar el servidor (idempotente).
CREATE TABLE IF NOT EXISTS households (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  invite_code   TEXT UNIQUE,
  invite_expires TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  household_id  INTEGER REFERENCES households(id) ON DELETE SET NULL,
  notify_mode   TEXT NOT NULL DEFAULT 'todos',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- owner_id NULL = alimento común (de uso libre)
CREATE TABLE IF NOT EXISTS items (
  id            SERIAL PRIMARY KEY,
  household_id  INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  owner_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  added_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  qty           NUMERIC NOT NULL,
  unit          TEXT NOT NULL,
  date          DATE NOT NULL,
  dtype         TEXT NOT NULL CHECK (dtype IN ('caducidad','preferente','estimada')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS history (
  id            SERIAL PRIMARY KEY,
  household_id  INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  item_id       INTEGER,
  name          TEXT NOT NULL,
  by_user       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  owner_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action        TEXT NOT NULL CHECK (action IN ('consumido','tirado')),
  qty           NUMERIC NOT NULL,
  unit          TEXT NOT NULL,
  snapshot      JSONB NOT NULL,
  annulled      BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- kind: 'consumo' (alguien usó algo tuyo) o 'mensaje' (aviso antes de usar algo tuyo)
CREATE TABLE IF NOT EXISTS notifications (
  id            SERIAL PRIMARY KEY,
  household_id  INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  to_user       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_user     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('consumo','mensaje')),
  item_id       INTEGER,
  text          TEXT NOT NULL,
  seen          BOOLEAN NOT NULL DEFAULT false,
  reaction      TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS items_household_idx ON items(household_id);
CREATE INDEX IF NOT EXISTS history_household_idx ON history(household_id);
CREATE INDEX IF NOT EXISTS notifications_to_idx ON notifications(to_user);
CREATE INDEX IF NOT EXISTS notifications_from_idx ON notifications(from_user);
