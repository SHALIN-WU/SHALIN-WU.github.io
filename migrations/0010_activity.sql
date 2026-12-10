CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL DEFAULT '',
  username TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_created ON admin_activity_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_admin_activity_user_created ON admin_activity_logs (user_id, created_at);
