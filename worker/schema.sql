CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_jid TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'text',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_jid_time ON messages(chat_jid, created_at);

CREATE TABLE IF NOT EXISTS archived_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  archive_batch TEXT NOT NULL,
  original_id INTEGER,
  chat_jid TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'text',
  created_at INTEGER NOT NULL,
  archived_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_archived_messages_jid_batch ON archived_messages(chat_jid, archive_batch, created_at);

CREATE TABLE IF NOT EXISTS chat_threads (
  id TEXT PRIMARY KEY,
  chat_jid TEXT NOT NULL,
  title TEXT NOT NULL,
  message_count INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_threads_jid_upd ON chat_threads(chat_jid, updated_at DESC);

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

CREATE TABLE IF NOT EXISTS lecture_videos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  module_code TEXT NOT NULL DEFAULT 'RS',
  subject TEXT NOT NULL,
  week_label TEXT NOT NULL DEFAULT '',
  lecture_title TEXT NOT NULL,
  match_keywords TEXT NOT NULL DEFAULT '',
  video_title TEXT NOT NULL,
  video_url TEXT NOT NULL,
  duration TEXT NOT NULL DEFAULT '',
  timestamp_hint TEXT NOT NULL DEFAULT '',
  playlist_title TEXT NOT NULL DEFAULT '',
  channel_name TEXT NOT NULL DEFAULT '',
  tier TEXT NOT NULL DEFAULT 'MAIN',
  is_playlist_fallback INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lecture_videos_mod_subj ON lecture_videos(module_code, subject);

CREATE TABLE IF NOT EXISTS extra_materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  subcategory TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  source_tag TEXT NOT NULL DEFAULT 'NASU',
  module_code TEXT NOT NULL DEFAULT 'RS',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_extra_materials_cat ON extra_materials(category, module_code);

CREATE TABLE IF NOT EXISTS user_streaks (
  chat_jid TEXT PRIMARY KEY,
  current_streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  total_correct INTEGER NOT NULL DEFAULT 0,
  total_answered INTEGER NOT NULL DEFAULT 0,
  last_completed_day TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS user_mistakes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_jid TEXT NOT NULL,
  question_id TEXT NOT NULL,
  lecture_source TEXT NOT NULL,
  subject TEXT NOT NULL,
  week_num INTEGER NOT NULL DEFAULT 0,
  resolved INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  UNIQUE(chat_jid, question_id)
);

CREATE TABLE IF NOT EXISTS user_lecture_progress (
  chat_jid TEXT NOT NULL,
  drive_file_id INTEGER NOT NULL,
  completed_at INTEGER NOT NULL,
  PRIMARY KEY (chat_jid, drive_file_id)
);

CREATE TABLE IF NOT EXISTS mcq_bank (
  id TEXT PRIMARY KEY,
  module_code TEXT NOT NULL DEFAULT 'RS',
  week_num INTEGER NOT NULL,
  subject TEXT NOT NULL,
  lecture_title TEXT NOT NULL,
  drive_file_id INTEGER NOT NULL DEFAULT 0,
  difficulty INTEGER NOT NULL DEFAULT 1,
  question TEXT NOT NULL,
  opt_a TEXT NOT NULL,
  opt_b TEXT NOT NULL,
  opt_c TEXT NOT NULL,
  opt_d TEXT NOT NULL,
  opt_e TEXT NOT NULL DEFAULT '',
  correct_idx INTEGER NOT NULL,
  explanation TEXT NOT NULL,
  times_shown INTEGER NOT NULL DEFAULT 0,
  times_correct INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_mcq_bank_mod_wk ON mcq_bank(module_code, week_num, subject);

CREATE TABLE IF NOT EXISTS user_gamification (
  chat_jid TEXT PRIMARY KEY,
  xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  current_streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  freeze_shields INTEGER NOT NULL DEFAULT 1,
  total_correct INTEGER NOT NULL DEFAULT 0,
  total_answered INTEGER NOT NULL DEFAULT 0,
  combo_best INTEGER NOT NULL DEFAULT 0,
  daily_xp INTEGER NOT NULL DEFAULT 0,
  daily_xp_day TEXT NOT NULL DEFAULT '',
  daily_quests_mask INTEGER NOT NULL DEFAULT 0,
  daily_quests_day TEXT NOT NULL DEFAULT '',
  last_completed_day TEXT NOT NULL DEFAULT '',
  last_freeze_day TEXT NOT NULL DEFAULT '',
  last_chest_day TEXT NOT NULL DEFAULT '',
  chests_opened INTEGER NOT NULL DEFAULT 0,
  shields_used INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS user_srs_cards (
  chat_jid TEXT NOT NULL,
  question_id TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  week_num INTEGER NOT NULL DEFAULT 0,
  lecture_source TEXT NOT NULL DEFAULT '',
  interval_days REAL NOT NULL DEFAULT 1,
  ease_factor REAL NOT NULL DEFAULT 2.5,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  next_review_at INTEGER NOT NULL,
  last_result INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (chat_jid, question_id)
);
CREATE INDEX IF NOT EXISTS idx_user_srs_due ON user_srs_cards(chat_jid, next_review_at);

CREATE TABLE IF NOT EXISTS evening_poll_sent (
  poll_id TEXT PRIMARY KEY,
  chat_jid TEXT NOT NULL,
  day_key TEXT NOT NULL,
  question_id TEXT NOT NULL,
  correct_idx INTEGER NOT NULL,
  answered INTEGER NOT NULL DEFAULT 0,
  is_correct INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_evening_poll_day ON evening_poll_sent(day_key, answered);

CREATE TABLE IF NOT EXISTS ui_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_jid TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_key TEXT NOT NULL,
  event_detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ui_events_type_time ON ui_events(event_type, created_at DESC);

CREATE TABLE IF NOT EXISTS broadcast_acks (
  job_id TEXT NOT NULL,
  chat_jid TEXT NOT NULL,
  acked_at INTEGER NOT NULL,
  PRIMARY KEY (job_id, chat_jid)
);
CREATE INDEX IF NOT EXISTS idx_broadcast_acks_job ON broadcast_acks(job_id);

CREATE TABLE IF NOT EXISTS lecture_summaries (
  drive_file_id INTEGER NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  summary_html TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (drive_file_id, lang)
);

CREATE INDEX IF NOT EXISTS idx_messages_role_time ON messages(role, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ui_events_time ON ui_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ui_events_jid_time ON ui_events(chat_jid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ui_events_key_time ON ui_events(event_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_schedule_exam_date ON schedule_entries(exam_date);
CREATE INDEX IF NOT EXISTS idx_drive_files_upper_mod ON drive_files(UPPER(module_code), week_num, subject);

