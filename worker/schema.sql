CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  maker TEXT NOT NULL,
  maker_url TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  ai_service TEXT NOT NULL,
  ai_model TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  rating_sum INTEGER NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  reports INTEGER NOT NULL DEFAULT 0,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status, created_at);
CREATE TABLE IF NOT EXISTS images (project_id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS ratings (
  project_id TEXT NOT NULL, voter TEXT NOT NULL, ip_hash TEXT NOT NULL,
  stars INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY (project_id, voter)
);
CREATE TABLE IF NOT EXISTS events (kind TEXT NOT NULL, ip_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_events ON events(kind, ip_hash, created_at);
CREATE TABLE IF NOT EXISTS visitors (id TEXT PRIMARY KEY, first_at INTEGER NOT NULL, last_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS visits (n INTEGER PRIMARY KEY AUTOINCREMENT, visitor TEXT NOT NULL, at INTEGER NOT NULL, is_new INTEGER NOT NULL, source TEXT NOT NULL DEFAULT '', site TEXT NOT NULL DEFAULT 'showcase');
CREATE INDEX IF NOT EXISTS idx_visits_at ON visits(at);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'visible', reports INTEGER NOT NULL DEFAULT 0, ip_hash TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments ON comments(project_id, status, id);
-- Game play stats (the worker creates these itself on first use; kept here for reference)
CREATE TABLE IF NOT EXISTS gp_sessions (sid TEXT PRIMARY KEY, site TEXT NOT NULL, vid TEXT NOT NULL, first_at INTEGER NOT NULL, last_at INTEGER NOT NULL, device TEXT NOT NULL DEFAULT '', q TEXT NOT NULL DEFAULT '', mode TEXT NOT NULL DEFAULT '', mile REAL NOT NULL DEFAULT 0, pings INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS idx_gp_sessions_last ON gp_sessions(site, last_at);
CREATE INDEX IF NOT EXISTS idx_gp_sessions_first ON gp_sessions(site, first_at);
CREATE TABLE IF NOT EXISTS gp_events (n INTEGER PRIMARY KEY AUTOINCREMENT, site TEXT NOT NULL, at INTEGER NOT NULL, sid TEXT NOT NULL, kind TEXT NOT NULL, data TEXT NOT NULL DEFAULT '{}');
CREATE INDEX IF NOT EXISTS idx_gp_events ON gp_events(site, kind, at);

-- Leaderboard (created automatically by the worker on first use)
CREATE TABLE IF NOT EXISTS gp_board (cid TEXT PRIMARY KEY, site TEXT NOT NULL, vid TEXT NOT NULL, name TEXT NOT NULL, mile REAL NOT NULL DEFAULT 0, days INTEGER NOT NULL DEFAULT 0, hrs REAL NOT NULL DEFAULT 0, mode TEXT NOT NULL DEFAULT '', route TEXT NOT NULL DEFAULT '', type TEXT NOT NULL DEFAULT '', finished INTEGER NOT NULL DEFAULT 0, stats TEXT NOT NULL DEFAULT '{}', hidden INTEGER NOT NULL DEFAULT 0, removed INTEGER NOT NULL DEFAULT 0, first_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);

-- Problem reports from the Appalachian Trail game (created automatically by the worker on first use)
CREATE TABLE IF NOT EXISTS gp_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL UNIQUE, site TEXT NOT NULL, at INTEGER NOT NULL, vid TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL, text TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', info TEXT NOT NULL DEFAULT '{}', pic INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'open');
CREATE TABLE IF NOT EXISTS gp_report_img (id INTEGER PRIMARY KEY, img TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_gp_reports ON gp_reports(site, at);

-- Donors of the trail games (created automatically by the worker on first use). Emails, codes and keys are hashes only.
CREATE TABLE IF NOT EXISTS gp_donors (id INTEGER PRIMARY KEY AUTOINCREMENT, eh TEXT UNIQUE, ch TEXT UNIQUE, name TEXT NOT NULL DEFAULT '', hint TEXT NOT NULL DEFAULT '', hand INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'on');
CREATE TABLE IF NOT EXISTS gp_donor_pay (pid TEXT PRIMARY KEY, donor INTEGER NOT NULL, amount REAL NOT NULL DEFAULT 0, cur TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, back INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS gp_donor_keys (kh TEXT PRIMARY KEY, donor INTEGER NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS gp_settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);

-- Staying inside Cloudflare's free daily allowance (created automatically by the worker): one counter per limit, and saved dashboard numbers
CREATE TABLE IF NOT EXISTS gp_limits (k TEXT PRIMARY KEY, day INTEGER NOT NULL, n INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS gp_cache (k TEXT PRIMARY KEY, at INTEGER NOT NULL, day INTEGER NOT NULL, spent INTEGER NOT NULL, v TEXT NOT NULL) WITHOUT ROWID;
