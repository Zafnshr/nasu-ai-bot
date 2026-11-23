CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_jid TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'text',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_jid_time ON messages(chat_jid, created_at);

CREATE TABLE IF NOT EXISTS user_facts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_jid TEXT NOT NULL DEFAULT 'global',
  category TEXT NOT NULL,
  fact TEXT NOT NULL,
  confidence REAL NOT NULL DEFAULT 0.9,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(chat_jid, fact)
);

CREATE TABLE IF NOT EXISTS callbacks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_jid TEXT NOT NULL DEFAULT 'global',
  key TEXT NOT NULL,
  detail TEXT NOT NULL,
  mood TEXT NOT NULL DEFAULT 'playful',
  times_used INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  last_used_at INTEGER,
  created_at INTEGER NOT NULL,
  UNIQUE(chat_jid, key)
);

CREATE TABLE IF NOT EXISTS scheduled_jobs (
  id TEXT PRIMARY KEY,
  chat_jid TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  cron_expr TEXT,
  run_at INTEGER,
  payload_json TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  last_run_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pending_approvals (
  id TEXT PRIMARY KEY,
  chat_jid TEXT NOT NULL,
  action_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_approvals_jid_status ON pending_approvals(chat_jid, status);

CREATE TABLE IF NOT EXISTS bot_users (
  chat_jid TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT '',
  username TEXT NOT NULL DEFAULT '',
  first_name TEXT NOT NULL DEFAULT '',
  group_number INTEGER,
  messages_count INTEGER NOT NULL DEFAULT 0,
  first_seen_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS bot_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS bot_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rule TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS schedule_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day_of_week TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL DEFAULT '',
  course TEXT NOT NULL,
  session_type TEXT NOT NULL DEFAULT 'lecture',
  location TEXT NOT NULL DEFAULT '',
  instructor TEXT NOT NULL DEFAULT '',
  group_section TEXT NOT NULL DEFAULT 'All',
  exam_date TEXT,
  notes TEXT NOT NULL DEFAULT '',
  session_date TEXT,
  week_label TEXT NOT NULL DEFAULT '',
  module_name TEXT NOT NULL DEFAULT 'CVS',
  target_groups TEXT NOT NULL DEFAULT 'all',
  group_rooms_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_schedule_date ON schedule_entries(session_date);

CREATE TABLE IF NOT EXISTS lectures (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  lecture_no TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  instructor TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  file_path TEXT NOT NULL DEFAULT '',
  resource_type TEXT NOT NULL DEFAULT 'lecture',
  module_name TEXT NOT NULL DEFAULT 'CVS',
  char_count INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS lecture_chunks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lecture_id TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lecture_chunks_lid ON lecture_chunks(lecture_id, chunk_index);

CREATE TABLE IF NOT EXISTS study_playlists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  instructor TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  videos_json TEXT NOT NULL DEFAULT '[]',
  module_name TEXT NOT NULL DEFAULT 'CVS',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS processed_updates (
  update_key TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_counters (
  day_key TEXT NOT NULL,
  bucket TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day_key, bucket)
);

CREATE TABLE IF NOT EXISTS chat_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_jid TEXT NOT NULL,
  bot_kind TEXT NOT NULL DEFAULT 'main',
  user_text TEXT NOT NULL DEFAULT '',
  assistant_text TEXT NOT NULL DEFAULT '',
  provider TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  fallback_chain TEXT NOT NULL DEFAULT '[]',
  tool_calls_json TEXT NOT NULL DEFAULT '[]',
  latency_ms INTEGER NOT NULL DEFAULT 0,
  had_error INTEGER NOT NULL DEFAULT 0,
  error_detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_logs_time ON chat_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS drive_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  module_code TEXT NOT NULL DEFAULT 'CVS',
  section TEXT NOT NULL DEFAULT 'week',
  week_num INTEGER NOT NULL DEFAULT 0,
  subject TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'lecture',
  title TEXT NOT NULL,
  drive_id TEXT NOT NULL UNIQUE,
  drive_url TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_drive_files_nav ON drive_files(module_code, section, week_num, subject, kind);
