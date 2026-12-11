-- Cloudflare D1 schema for @wojcieh/snow-drift Winter Almanac Telemetry
-- Zero PII, zero cookies, 100% anonymous aggregate counters per site & UTC day.

CREATE TABLE IF NOT EXISTS almanac_totals (
  site TEXT PRIMARY KEY,
  pageviews INTEGER NOT NULL DEFAULT 0,
  active_views INTEGER NOT NULL DEFAULT 0,
  active_seconds INTEGER NOT NULL DEFAULT 0,
  flakes_landed INTEGER NOT NULL DEFAULT 0,
  gifts_dropped INTEGER NOT NULL DEFAULT 0,
  gifts_unwrapped INTEGER NOT NULL DEFAULT 0,
  snowballs_thrown INTEGER NOT NULL DEFAULT 0,
  santa_hits INTEGER NOT NULL DEFAULT 0,
  santa_flights INTEGER NOT NULL DEFAULT 0,
  birds_spooked INTEGER NOT NULL DEFAULT 0,
  avalanches INTEGER NOT NULL DEFAULT 0,
  icicles_shattered INTEGER NOT NULL DEFAULT 0,
  wheel_opens INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS almanac_daily (
  site TEXT NOT NULL,
  day TEXT NOT NULL,
  pageviews INTEGER NOT NULL DEFAULT 0,
  active_views INTEGER NOT NULL DEFAULT 0,
  active_seconds INTEGER NOT NULL DEFAULT 0,
  flakes_landed INTEGER NOT NULL DEFAULT 0,
  gifts_dropped INTEGER NOT NULL DEFAULT 0,
  gifts_unwrapped INTEGER NOT NULL DEFAULT 0,
  snowballs_thrown INTEGER NOT NULL DEFAULT 0,
  santa_hits INTEGER NOT NULL DEFAULT 0,
  santa_flights INTEGER NOT NULL DEFAULT 0,
  birds_spooked INTEGER NOT NULL DEFAULT 0,
  avalanches INTEGER NOT NULL DEFAULT 0,
  icicles_shattered INTEGER NOT NULL DEFAULT 0,
  wheel_opens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (site, day)
);

CREATE INDEX IF NOT EXISTS idx_almanac_daily_day_site
  ON almanac_daily (day DESC, site ASC);
