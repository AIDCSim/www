-- AIDCSim workspace persistence & Rungent assertion replay protection (Cloudflare D1)

CREATE TABLE IF NOT EXISTS saved_scenarios (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  owner_username TEXT NOT NULL,
  name TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  config_json TEXT NOT NULL,
  kpis_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_saved_scenarios_tenant_updated
  ON saved_scenarios (tenant_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS api_tokens (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  token_prefix TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT,
  revoked_at TEXT,
  last_used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_api_tokens_username_created
  ON api_tokens (username, created_at DESC);

CREATE TABLE IF NOT EXISTS assertion_jti (
  jti TEXT PRIMARY KEY,
  until INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_assertion_jti_until
  ON assertion_jti (until);

CREATE TABLE IF NOT EXISTS site_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
