CREATE TABLE IF NOT EXISTS apps (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  package TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '',
  size INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_opened_at TEXT,
  PRIMARY KEY (owner, id)
);
CREATE INDEX IF NOT EXISTS apps_owner_date ON apps(owner, created_at DESC);
CREATE TABLE IF NOT EXISTS preferences (
  owner TEXT PRIMARY KEY,
  cpus TEXT NOT NULL DEFAULT 'auto',
  profile TEXT NOT NULL DEFAULT 'phone-light',
  theme TEXT NOT NULL DEFAULT 'light',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
