import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DATA_DIR } from './config.js';

export interface StoredMessage {
  id: number;
  chat_jid: string;
  role: 'user' | 'assistant';
  content: string;
  media_type: string;
  created_at: number;
}

export interface UserFact {
  id: number;
  chat_jid: string;
  category: string;
  fact: string;
  confidence: number;
  created_at: number;
  updated_at: number;
}

export interface CallbackItem {
  id: number;
  chat_jid: string;
  key: string;
  detail: string;
  mood: string;
  times_used: number;
  active: number;
  last_used_at: number | null;
  created_at: number;
}

export interface ScheduledJob {
  id: string;
  chat_jid: string;
  name: string;
  kind: 'reminder_burst' | 'agent_task';
  cron_expr: string | null;
  run_at: number | null;
  payload_json: string;
  enabled: number;
  last_run_at: number | null;
  created_at: number;
}

export interface PendingApproval {
  id: string;
  chat_jid: string;
  action_type: string;
  summary: string;
  payload_json: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: number;
}

export interface BotUser {
  chat_jid: string;
  user_id: string;
  username: string;
  first_name: string;
  group_number: number | null;
  messages_count: number;
  first_seen_at: number;
  last_seen_at: number;
}

export interface BotRule {
  id: number;
  rule: string;
  active: number;
  created_at: number;
}

export interface ScheduleEntry {
  id: number;
  day_of_week: string;
  start_time: string;
  end_time: string;
  course: string;
  session_type: string;
  location: string;
  instructor: string;
  group_section: string;
  exam_date: string | null;
  notes: string;
  session_date: string | null;
  week_label: string;
  module_name: string;
  target_groups: string;
  group_rooms_json: string;
  updated_at: number;
}

export interface ScheduleEntryInput {
  day_of_week: string;
  start_time: string;
  end_time?: string;
  course: string;
  session_type?: string;
  location?: string;
  instructor?: string;
  group_section?: string;
  exam_date?: string | null;
  notes?: string;
  session_date?: string | null;
  week_label?: string;
  module_name?: string;
  target_groups?: string;
  group_rooms_json?: string;
}

export interface LectureRecord {
  id: string;
  subject: string;
  lecture_no: string;
  title: string;
  instructor: string;
  file_name: string;
  file_path: string;
  resource_type: string;
  module_name: string;
  char_count: number;
  chunk_count: number;
  created_at: number;
}

export interface LectureSearchHit {
  lecture_id: string;
  subject: string;
  lecture_no: string;
  title: string;
  file_name: string;
  resource_type: string;
  excerpt: string;
}

export interface PlaylistVideo {
  title: string;
  duration: string;
}

export interface StudyPlaylist {
  id: number;
  subject: string;
  title: string;
  instructor: string;
  url: string;
  videos_json: string;
  module_name: string;
  created_at: number;
}

export interface StudyPlaylistHit {
  id: number;
  subject: string;
  title: string;
  instructor: string;
  url: string;
  total_videos: number;
  matching_videos: PlaylistVideo[];
}

export interface AnnouncementItem {
  id: number;
  title: string;
  body: string;
  active: number;
  created_at: number;
}

export function getGroupPair(groupNumber: number): [number, number] {
  const g = Math.max(1, Math.min(14, Math.trunc(groupNumber)));
  return g % 2 === 1 ? [g, Math.min(14, g + 1)] : [Math.max(1, g - 1), g];
}

export function normalizeTargetGroups(input?: string | number | number[] | null): string {
  if (input === undefined || input === null) return 'all';
  const picked = new Set<number>();
  if (typeof input === 'number') {
    const n = Math.trunc(input);
    if (n >= 1 && n <= 14) picked.add(n);
  } else if (Array.isArray(input)) {
    for (const raw of input) {
      const n = Math.trunc(Number(raw));
      if (Number.isFinite(n) && n >= 1 && n <= 14) picked.add(n);
    }
  } else {
    const clean = input
      .toLowerCase()
      .replace(/(?:community\s+hall|hall|room)\s*\d+/gi, ' ')
      .trim();
    if (!clean || clean === 'all' || clean === 'all groups' || clean === 'الكل') return 'all';
    const strippedRanges = clean.replace(/(\d+)\s*[-–to]+\s*(\d+)/gi, (_m, aRaw, bRaw) => {
      const a = Number(aRaw);
      const b = Number(bRaw);
      if (a >= 1 && b <= 14 && a <= b) {
        for (let k = a; k <= b; k++) picked.add(k);
      }
      return ' ';
    });
    for (const m of strippedRanges.matchAll(/\b(\d+)\b/g)) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 14) picked.add(n);
    }
  }
  if (picked.size === 0 || picked.size >= 14) return 'all';
  const sorted = Array.from(picked).sort((a, b) => a - b);
  return `,${sorted.join(',')},`;
}

export function groupMatchesEntry(targetGroups: string | undefined | null, groupNumber?: number | null): boolean {
  if (!groupNumber) return true;
  const tg = (targetGroups || 'all').trim().toLowerCase();
  if (!tg || tg === 'all') return true;
  const wrapped = tg.startsWith(',') ? tg : `,${tg},`;
  return wrapped.includes(`,${Math.trunc(groupNumber)},`);
}

export function resolveRoomForGroup(
  location: string,
  groupRoomsJson: string | undefined | null,
  groupNumber?: number | null
): string {
  if (!groupNumber || !groupRoomsJson) return location;
  try {
    const map = JSON.parse(groupRoomsJson) as Record<string, string>;
    const specific = map[String(Math.trunc(groupNumber))];
    return specific && specific.trim() ? specific.trim() : location;
  } catch {
    return location;
  }
}

export function normalizeDayName(input: string): string {
  const s = input.trim().toLowerCase();
  if (/^(sun|sunday|الاحد|الأحد|احد|أحد)$/.test(s)) return 'Sunday';
  if (/^(mon|monday|الاثنين|الإثنين|اثنين|إثنين|تنين)$/.test(s)) return 'Monday';
  if (/^(tue|tues|tuesday|الثلاثاء|تلات|التلات)$/.test(s)) return 'Tuesday';
  if (/^(wed|wednesday|الاربعاء|الأربعاء|اربعاء|أربعاء|الاربع)$/.test(s)) return 'Wednesday';
  if (/^(thu|thur|thurs|thursday|الخميس|خميس)$/.test(s)) return 'Thursday';
  if (/^(fri|friday|الجمعة|الجمعه|جمعة|جمعه)$/.test(s)) return 'Friday';
  if (/^(sat|saturday|السبت|سبت)$/.test(s)) return 'Saturday';
  return input.trim() || 'General';
}

function chunkTextForIndex(text: string, chunkSize = 1100, overlap = 150): string[] {
  const clean = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];
  if (clean.length <= chunkSize) return [clean];
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(clean.length, start + chunkSize);
    if (end < clean.length) {
      const nl = clean.lastIndexOf('\n', end);
      const sp = clean.lastIndexOf(' ', end);
      const cut = nl > start + 400 ? nl : sp > start + 400 ? sp : end;
      end = cut;
    }
    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 200);
  }
  return chunks;
}

export class NasuDatabase {
  private db: DatabaseSync;
  private hasFts5 = false;

  constructor(dbPath = path.join(DATA_DIR, 'nasu.sqlite')) {
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;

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

      CREATE TABLE IF NOT EXISTS bot_sent_ids (
        msg_id TEXT PRIMARY KEY,
        created_at INTEGER NOT NULL
      );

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
    `);

    this.migrateLegacyTables();
    try {
      this.db.exec(`
        CREATE VIRTUAL TABLE IF NOT EXISTS lecture_chunks_fts USING fts5(
          lecture_id UNINDEXED,
          subject,
          title,
          content
        );
      `);
      this.hasFts5 = true;
    } catch {
      this.hasFts5 = false;
    }
  }

  private addColumnIfMissing(table: string, col: string, definition: string): void {
    const cols = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === col)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${definition}`);
    }
  }

  private migrateLegacyTables(): void {
    const factsCols = this.db.prepare('PRAGMA table_info(user_facts)').all() as Array<{ name: string }>;
    if (!factsCols.some((c) => c.name === 'chat_jid')) {
      this.db.exec(`
        ALTER TABLE user_facts RENAME TO _user_facts_legacy;
        CREATE TABLE user_facts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          chat_jid TEXT NOT NULL DEFAULT 'global',
          category TEXT NOT NULL,
          fact TEXT NOT NULL,
          confidence REAL NOT NULL DEFAULT 0.9,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          UNIQUE(chat_jid, fact)
        );
        INSERT INTO user_facts (id, chat_jid, category, fact, confidence, created_at, updated_at)
        SELECT id, 'global', category, fact, confidence, created_at, updated_at FROM _user_facts_legacy;
        DROP TABLE _user_facts_legacy;
      `);
    }

    const cbCols = this.db.prepare('PRAGMA table_info(callbacks)').all() as Array<{ name: string }>;
    if (!cbCols.some((c) => c.name === 'chat_jid')) {
      this.db.exec(`
        ALTER TABLE callbacks RENAME TO _callbacks_legacy;
        CREATE TABLE callbacks (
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
        INSERT INTO callbacks (id, chat_jid, key, detail, mood, times_used, active, last_used_at, created_at)
        SELECT id, 'global', key, detail, mood, times_used, active, last_used_at, created_at FROM _callbacks_legacy;
        DROP TABLE _callbacks_legacy;
      `);
    }

    this.addColumnIfMissing('bot_users', 'group_number', 'INTEGER');
    this.addColumnIfMissing('schedule_entries', 'session_date', 'TEXT');
    this.addColumnIfMissing('schedule_entries', 'week_label', "TEXT NOT NULL DEFAULT ''");
    this.addColumnIfMissing('schedule_entries', 'module_name', "TEXT NOT NULL DEFAULT 'CVS'");
    this.addColumnIfMissing('schedule_entries', 'target_groups', "TEXT NOT NULL DEFAULT 'all'");
    this.addColumnIfMissing('schedule_entries', 'group_rooms_json', "TEXT NOT NULL DEFAULT '{}'");
    this.addColumnIfMissing('lectures', 'resource_type', "TEXT NOT NULL DEFAULT 'lecture'");
    this.addColumnIfMissing('lectures', 'module_name', "TEXT NOT NULL DEFAULT 'CVS'");
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_schedule_date ON schedule_entries(session_date)');
  }

  // ---------- Conversation Messages ----------
  addMessage(chatJid: string, role: 'user' | 'assistant', content: string, mediaType = 'text'): void {
    this.db
      .prepare('INSERT INTO messages (chat_jid, role, content, media_type, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(chatJid, role, content, mediaType, Date.now());
  }

  getRecentMessages(chatJid: string, limit = 16): StoredMessage[] {
    const rows = this.db
      .prepare('SELECT id, chat_jid, role, content, media_type, created_at FROM messages WHERE chat_jid = ? ORDER BY id DESC LIMIT ?')
      .all(chatJid, limit) as unknown as StoredMessage[];
    return rows.reverse();
  }

  clearMessages(chatJid?: string): void {
    if (chatJid) {
      this.db.prepare('DELETE FROM messages WHERE chat_jid = ?').run(chatJid);
    } else {
      this.db.exec('DELETE FROM messages');
    }
  }

  // ---------- Per-User Facts ----------
  upsertFact(category: string, fact: string, confidence = 0.9, chatJid = 'global'): void {
    const clean = fact.trim();
    if (!clean) return;
    const now = Date.now();
    this.db
      .prepare(`
        INSERT INTO user_facts (chat_jid, category, fact, confidence, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(chat_jid, fact) DO UPDATE SET
          category = excluded.category,
          confidence = MAX(user_facts.confidence, excluded.confidence),
          updated_at = excluded.updated_at
      `)
      .run(chatJid, category.trim() || 'general', clean, confidence, now, now);
  }

  listFacts(limit = 40, chatJid?: string): UserFact[] {
    if (chatJid) {
      return this.db
        .prepare('SELECT * FROM user_facts WHERE chat_jid = ? ORDER BY updated_at DESC LIMIT ?')
        .all(chatJid, limit) as unknown as UserFact[];
    }
    return this.db
      .prepare('SELECT * FROM user_facts ORDER BY updated_at DESC LIMIT ?')
      .all(limit) as unknown as UserFact[];
  }

  deleteFact(id: number): void {
    this.db.prepare('DELETE FROM user_facts WHERE id = ?').run(id);
  }

  deleteFactByMatch(query: string, chatJid?: string): number {
    const clean = query.trim();
    if (!clean) return 0;
    if (chatJid) {
      const res = this.db
        .prepare('DELETE FROM user_facts WHERE chat_jid = ? AND (LOWER(fact) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?))')
        .run(chatJid, `%${clean}%`, `%${clean}%`);
      return Number(res.changes || 0);
    }
    const res = this.db
      .prepare('DELETE FROM user_facts WHERE LOWER(fact) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?)')
      .run(`%${clean}%`, `%${clean}%`);
    return Number(res.changes || 0);
  }

  // ---------- Per-User Callbacks ----------
  upsertCallback(key: string, detail: string, mood = 'playful', active = true, chatJid = 'global'): void {
    const cleanKey = key.trim();
    if (!cleanKey) return;
    const now = Date.now();
    this.db
      .prepare(`
        INSERT INTO callbacks (chat_jid, key, detail, mood, active, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(chat_jid, key) DO UPDATE SET
          detail = excluded.detail,
          mood = excluded.mood,
          active = excluded.active
      `)
      .run(chatJid, cleanKey, detail.trim(), mood.trim() || 'playful', active ? 1 : 0, now);
  }

  markCallbackUsed(key: string, chatJid = 'global'): void {
    this.db
      .prepare('UPDATE callbacks SET times_used = times_used + 1, last_used_at = ? WHERE key = ? AND chat_jid = ?')
      .run(Date.now(), key, chatJid);
  }

  retireCallback(key: string, chatJid = 'global'): void {
    this.db.prepare('UPDATE callbacks SET active = 0 WHERE key = ? AND chat_jid = ?').run(key, chatJid);
  }

  listCallbacks(onlyActive = true, chatJid?: string): CallbackItem[] {
    if (chatJid) {
      const sql = onlyActive
        ? 'SELECT * FROM callbacks WHERE chat_jid = ? AND active = 1 ORDER BY id DESC LIMIT 20'
        : 'SELECT * FROM callbacks WHERE chat_jid = ? ORDER BY id DESC LIMIT 40';
      return this.db.prepare(sql).all(chatJid) as unknown as CallbackItem[];
    }
    const sql = onlyActive
      ? 'SELECT * FROM callbacks WHERE active = 1 ORDER BY id DESC LIMIT 20'
      : 'SELECT * FROM callbacks ORDER BY id DESC LIMIT 40';
    return this.db.prepare(sql).all() as unknown as CallbackItem[];
  }

  deleteCallback(id: number): void {
    this.db.prepare('DELETE FROM callbacks WHERE id = ?').run(id);
  }

  // ---------- Scheduler & Approvals ----------
  upsertJob(job: Omit<ScheduledJob, 'last_run_at' | 'created_at'>): void {
    const now = Date.now();
    this.db
      .prepare(`
        INSERT INTO scheduled_jobs (id, chat_jid, name, kind, cron_expr, run_at, payload_json, enabled, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          chat_jid = excluded.chat_jid,
          name = excluded.name,
          kind = excluded.kind,
          cron_expr = excluded.cron_expr,
          run_at = excluded.run_at,
          payload_json = excluded.payload_json,
          enabled = excluded.enabled
      `)
      .run(job.id, job.chat_jid, job.name, job.kind, job.cron_expr, job.run_at, job.payload_json, job.enabled, now);
  }

  listJobs(onlyEnabled = false, chatJid?: string): ScheduledJob[] {
    if (chatJid) {
      const sql = onlyEnabled
        ? 'SELECT * FROM scheduled_jobs WHERE chat_jid = ? AND enabled = 1 ORDER BY created_at DESC'
        : 'SELECT * FROM scheduled_jobs WHERE chat_jid = ? ORDER BY created_at DESC';
      return this.db.prepare(sql).all(chatJid) as unknown as ScheduledJob[];
    }
    const sql = onlyEnabled
      ? 'SELECT * FROM scheduled_jobs WHERE enabled = 1 ORDER BY created_at DESC'
      : 'SELECT * FROM scheduled_jobs ORDER BY created_at DESC';
    return this.db.prepare(sql).all() as unknown as ScheduledJob[];
  }

  getJob(id: string): ScheduledJob | null {
    const row = this.db.prepare('SELECT * FROM scheduled_jobs WHERE id = ?').get(id) as unknown as ScheduledJob | undefined;
    return row ?? null;
  }

  markJobRun(id: string, disableAfterRun: boolean): void {
    const now = Date.now();
    if (disableAfterRun) {
      this.db.prepare('UPDATE scheduled_jobs SET last_run_at = ?, enabled = 0 WHERE id = ?').run(now, id);
    } else {
      this.db.prepare('UPDATE scheduled_jobs SET last_run_at = ? WHERE id = ?').run(now, id);
    }
  }

  deleteJob(id: string): void {
    this.db.prepare('DELETE FROM scheduled_jobs WHERE id = ?').run(id);
  }

  createPendingApproval(id: string, chatJid: string, actionType: string, summary: string, payloadJson: string): void {
    this.db
      .prepare(`
        INSERT INTO pending_approvals (id, chat_jid, action_type, summary, payload_json, status, created_at)
        VALUES (?, ?, ?, ?, ?, 'pending', ?)
      `)
      .run(id, chatJid, actionType, summary, payloadJson, Date.now());
  }

  getLatestPendingApproval(chatJid: string): PendingApproval | null {
    const row = this.db
      .prepare("SELECT * FROM pending_approvals WHERE chat_jid = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1")
      .get(chatJid) as unknown as PendingApproval | undefined;
    return row ?? null;
  }

  resolvePendingApproval(id: string, status: 'approved' | 'rejected'): void {
    this.db.prepare('UPDATE pending_approvals SET status = ? WHERE id = ?').run(status, id);
  }

  recordSentMessageId(msgId: string): void {
    if (!msgId) return;
    this.db.prepare('INSERT OR REPLACE INTO bot_sent_ids (msg_id, created_at) VALUES (?, ?)').run(msgId, Date.now());
  }

  hasSentMessageId(msgId: string): boolean {
    if (!msgId) return false;
    return Boolean(this.db.prepare('SELECT 1 AS found FROM bot_sent_ids WHERE msg_id = ?').get(msgId));
  }

  pruneOldSentIds(maxAgeMs = 86_400_000): void {
    this.db.prepare('DELETE FROM bot_sent_ids WHERE created_at < ?').run(Date.now() - maxAgeMs);
  }

  // ---------- Multi-User, Groups & Dynamic Admin Settings / Rules ----------
  touchUser(chatJid: string, userId = '', username = '', firstName = ''): void {
    const now = Date.now();
    this.db
      .prepare(`
        INSERT INTO bot_users (chat_jid, user_id, username, first_name, messages_count, first_seen_at, last_seen_at)
        VALUES (?, ?, ?, ?, 1, ?, ?)
        ON CONFLICT(chat_jid) DO UPDATE SET
          username = CASE WHEN excluded.username != '' THEN excluded.username ELSE bot_users.username END,
          first_name = CASE WHEN excluded.first_name != '' THEN excluded.first_name ELSE bot_users.first_name END,
          messages_count = bot_users.messages_count + 1,
          last_seen_at = excluded.last_seen_at
      `)
      .run(chatJid, userId, username, firstName, now, now);
  }

  setUserGroup(chatJid: string, groupNumber: number | null): void {
    const now = Date.now();
    const cleanGroup =
      groupNumber !== null && Number.isFinite(groupNumber) && groupNumber >= 1 && groupNumber <= 14
        ? Math.trunc(groupNumber)
        : null;
    this.db
      .prepare(`
        INSERT INTO bot_users (chat_jid, group_number, messages_count, first_seen_at, last_seen_at)
        VALUES (?, ?, 0, ?, ?)
        ON CONFLICT(chat_jid) DO UPDATE SET
          group_number = excluded.group_number
      `)
      .run(chatJid, cleanGroup, now, now);
  }

  getUserGroup(chatJid: string): number | null {
    const row = this.db
      .prepare('SELECT group_number FROM bot_users WHERE chat_jid = ?')
      .get(chatJid) as { group_number?: number | null } | undefined;
    return row?.group_number != null ? Number(row.group_number) : null;
  }

  listUsers(limit = 100): BotUser[] {
    return this.db.prepare('SELECT * FROM bot_users ORDER BY last_seen_at DESC LIMIT ?').all(limit) as unknown as BotUser[];
  }

  getSetting(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM bot_settings WHERE key = ?').get(key) as { value?: string } | undefined;
    return row?.value ?? null;
  }

  setSetting(key: string, value: string): void {
    this.db
      .prepare(`
        INSERT INTO bot_settings (key, value, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `)
      .run(key.trim(), value, Date.now());
  }

  addRule(rule: string): number {
    const res = this.db.prepare('INSERT INTO bot_rules (rule, active, created_at) VALUES (?, 1, ?)').run(rule.trim(), Date.now());
    return Number(res.lastInsertRowid);
  }

  listRules(onlyActive = true): BotRule[] {
    const sql = onlyActive ? 'SELECT * FROM bot_rules WHERE active = 1 ORDER BY id ASC' : 'SELECT * FROM bot_rules ORDER BY id ASC';
    return this.db.prepare(sql).all() as unknown as BotRule[];
  }

  deleteRule(id: number): number {
    const res = this.db.prepare('DELETE FROM bot_rules WHERE id = ?').run(id);
    return Number(res.changes || 0);
  }

  // ---------- Structured 14-Group Schedule / Timetable Engine ----------
  addScheduleEntry(entry: ScheduleEntryInput): number {
    const groupSection = (entry.group_section || 'All').trim() || 'All';
    const targetGroups = entry.target_groups
      ? normalizeTargetGroups(entry.target_groups)
      : normalizeTargetGroups(groupSection);
    const res = this.db
      .prepare(`
        INSERT INTO schedule_entries (
          day_of_week, start_time, end_time, course, session_type, location, instructor,
          group_section, exam_date, notes, session_date, week_label, module_name, target_groups, group_rooms_json, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        normalizeDayName(entry.day_of_week),
        entry.start_time.trim(),
        (entry.end_time || '').trim(),
        entry.course.trim(),
        (entry.session_type || 'lecture').trim() || 'lecture',
        (entry.location || '').trim(),
        (entry.instructor || '').trim(),
        groupSection,
        entry.exam_date ? entry.exam_date.trim() : null,
        (entry.notes || '').trim(),
        entry.session_date ? entry.session_date.trim() : null,
        (entry.week_label || '').trim(),
        (entry.module_name || 'CVS').trim(),
        targetGroups,
        (entry.group_rooms_json || '{}').trim() || '{}',
        Date.now()
      );
    return Number(res.lastInsertRowid);
  }

  bulkReplaceSchedule(entries: ScheduleEntryInput[]): number {
    this.db.exec('DELETE FROM schedule_entries');
    for (const e of entries) {
      this.addScheduleEntry(e);
    }
    return entries.length;
  }

  listSchedule(filter?: {
    day?: string;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    week?: string;
    course?: string;
    sessionType?: string;
    groupNumber?: number | null;
    groupSection?: string;
  }): ScheduleEntry[] {
    const clauses: string[] = [];
    const params: Array<string> = [];

    if (filter?.date) {
      clauses.push('(session_date = ? OR exam_date = ?)');
      params.push(filter.date.trim(), filter.date.trim());
    }
    if (filter?.dateFrom) {
      clauses.push("COALESCE(session_date, exam_date, '') >= ?");
      params.push(filter.dateFrom.trim());
    }
    if (filter?.dateTo) {
      clauses.push("COALESCE(session_date, exam_date, '9999-99-99') <= ? AND COALESCE(session_date, exam_date, '') != ''");
      params.push(filter.dateTo.trim());
    }
    if (filter?.day && filter.day.toLowerCase() !== 'all') {
      clauses.push('LOWER(day_of_week) = LOWER(?)');
      params.push(normalizeDayName(filter.day));
    }
    if (filter?.week) {
      clauses.push('LOWER(week_label) LIKE LOWER(?)');
      params.push(`%${filter.week.trim()}%`);
    }
    if (filter?.course) {
      clauses.push('(LOWER(course) LIKE LOWER(?) OR LOWER(notes) LIKE LOWER(?))');
      const pat = `%${filter.course.trim()}%`;
      params.push(pat, pat);
    }
    if (filter?.sessionType) {
      clauses.push('LOWER(session_type) = LOWER(?)');
      params.push(filter.sessionType.trim());
    }
    if (filter?.groupSection && filter.groupSection.toLowerCase() !== 'all') {
      clauses.push("(LOWER(group_section) = 'all' OR LOWER(group_section) LIKE LOWER(?))");
      params.push(`%${filter.groupSection.trim()}%`);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const sql = `
      SELECT * FROM schedule_entries ${where}
      ORDER BY COALESCE(session_date, exam_date, '9999-99-99') ASC,
        CASE day_of_week
          WHEN 'Saturday' THEN 1
          WHEN 'Sunday' THEN 2
          WHEN 'Monday' THEN 3
          WHEN 'Tuesday' THEN 4
          WHEN 'Wednesday' THEN 5
          WHEN 'Thursday' THEN 6
          WHEN 'Friday' THEN 7
          ELSE 8 END,
        start_time ASC, id ASC
    `;
    const rows = this.db.prepare(sql).all(...params) as unknown as ScheduleEntry[];
    if (filter?.groupNumber != null) {
      return rows.filter((r) => groupMatchesEntry(r.target_groups, filter.groupNumber));
    }
    return rows;
  }

  deleteScheduleEntry(id: number): number {
    const res = this.db.prepare('DELETE FROM schedule_entries WHERE id = ?').run(id);
    return Number(res.changes || 0);
  }

  // ---------- Lecture & Textbook Vault + Full-Text Search ----------
  addLectureWithChunks(
    meta: {
      id: string;
      subject: string;
      lecture_no?: string;
      title: string;
      instructor?: string;
      file_name?: string;
      file_path?: string;
      resource_type?: string;
      module_name?: string;
    },
    fullText: string
  ): LectureRecord {
    const now = Date.now();
    const chunks = chunkTextForIndex(fullText);
    const charCount = fullText.trim().length;
    const resourceType = (meta.resource_type || 'lecture').trim().toLowerCase() || 'lecture';
    const moduleName = (meta.module_name || 'CVS').trim() || 'CVS';

    this.deleteLecture(meta.id);

    this.db
      .prepare(`
        INSERT INTO lectures (
          id, subject, lecture_no, title, instructor, file_name, file_path,
          resource_type, module_name, char_count, chunk_count, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        meta.id,
        meta.subject.trim(),
        (meta.lecture_no || '').trim(),
        meta.title.trim(),
        (meta.instructor || '').trim(),
        (meta.file_name || '').trim(),
        (meta.file_path || '').trim(),
        resourceType,
        moduleName,
        charCount,
        chunks.length,
        now
      );

    const insChunk = this.db.prepare('INSERT INTO lecture_chunks (lecture_id, chunk_index, content) VALUES (?, ?, ?)');
    const insFts = this.hasFts5
      ? this.db.prepare('INSERT INTO lecture_chunks_fts (lecture_id, subject, title, content) VALUES (?, ?, ?, ?)')
      : null;

    for (let i = 0; i < chunks.length; i++) {
      insChunk.run(meta.id, i, chunks[i]);
      if (insFts) insFts.run(meta.id, meta.subject.trim(), meta.title.trim(), chunks[i]);
    }

    return {
      id: meta.id,
      subject: meta.subject.trim(),
      lecture_no: (meta.lecture_no || '').trim(),
      title: meta.title.trim(),
      instructor: (meta.instructor || '').trim(),
      file_name: (meta.file_name || '').trim(),
      file_path: (meta.file_path || '').trim(),
      resource_type: resourceType,
      module_name: moduleName,
      char_count: charCount,
      chunk_count: chunks.length,
      created_at: now,
    };
  }

  listLectures(subject?: string, resourceType?: string): LectureRecord[] {
    const clauses: string[] = [];
    const params: string[] = [];
    if (subject?.trim()) {
      clauses.push('LOWER(subject) LIKE LOWER(?)');
      params.push(`%${subject.trim()}%`);
    }
    if (resourceType?.trim()) {
      clauses.push('LOWER(resource_type) = LOWER(?)');
      params.push(resourceType.trim());
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return this.db
      .prepare(
        `SELECT * FROM lectures ${where} ORDER BY CASE WHEN resource_type = 'textbook' THEN 1 ELSE 0 END ASC, subject ASC, created_at DESC`
      )
      .all(...params) as unknown as LectureRecord[];
  }

  getLecture(id: string): LectureRecord | null {
    const row = this.db.prepare('SELECT * FROM lectures WHERE id = ?').get(id) as unknown as LectureRecord | undefined;
    return row ?? null;
  }

  deleteLecture(id: string): number {
    this.db.prepare('DELETE FROM lecture_chunks WHERE lecture_id = ?').run(id);
    if (this.hasFts5) {
      try {
        this.db.prepare('DELETE FROM lecture_chunks_fts WHERE lecture_id = ?').run(id);
      } catch {
        // ignore
      }
    }
    const res = this.db.prepare('DELETE FROM lectures WHERE id = ?').run(id);
    return Number(res.changes || 0);
  }

  searchLectures(
    query: string,
    subject?: string,
    limit = 6,
    resourceType?: string,
    excludeResourceType?: string
  ): LectureSearchHit[] {
    const q = query.trim();
    const extraConds: string[] = [];
    const extraParams: string[] = [];
    if (subject?.trim()) {
      extraConds.push('LOWER(l.subject) LIKE LOWER(?)');
      extraParams.push(`%${subject.trim()}%`);
    }
    if (resourceType?.trim()) {
      extraConds.push('LOWER(l.resource_type) = LOWER(?)');
      extraParams.push(resourceType.trim());
    }
    if (excludeResourceType?.trim()) {
      extraConds.push('LOWER(l.resource_type) != LOWER(?)');
      extraParams.push(excludeResourceType.trim());
    }
    const extraAnd = extraConds.length ? `AND ${extraConds.join(' AND ')}` : '';

    if (!q || q === '*') {
      const where = extraConds.length ? `WHERE ${extraConds.join(' AND ')}` : '';
      return this.db
        .prepare(`
          SELECT l.id AS lecture_id, l.subject, l.lecture_no, l.title, l.file_name, l.resource_type,
                 SUBSTR(c.content, 1, 900) AS excerpt
          FROM lecture_chunks c
          JOIN lectures l ON l.id = c.lecture_id
          ${where}
          ORDER BY CASE WHEN l.resource_type = 'textbook' THEN 1 ELSE 0 END ASC, l.created_at DESC, c.chunk_index ASC
          LIMIT ?
        `)
        .all(...extraParams, limit) as unknown as LectureSearchHit[];
    }

    const tokens = q
      .split(/\s+/)
      .map((t) => t.replace(/["'*(){}[\]:^~-]/g, '').trim())
      .filter((t) => t.length >= 2);

    if (this.hasFts5 && tokens.length > 0) {
      try {
        const ftsExpr = tokens.map((t) => `"${t}"`).join(' OR ');
        const rows = this.db
          .prepare(`
            SELECT l.id AS lecture_id, l.subject, l.lecture_no, l.title, l.file_name, l.resource_type,
                   SUBSTR(f.content, 1, 900) AS excerpt
            FROM lecture_chunks_fts f
            JOIN lectures l ON l.id = f.lecture_id
            WHERE lecture_chunks_fts MATCH ? ${extraAnd}
            ORDER BY CASE WHEN l.resource_type = 'textbook' THEN 1 ELSE 0 END ASC, rank
            LIMIT ?
          `)
          .all(ftsExpr, ...extraParams, limit) as unknown as LectureSearchHit[];
        if (rows.length > 0) return rows;
      } catch {
        // fall through to LIKE search
      }
    }

    const likeTokens = tokens.length > 0 ? tokens.slice(0, 4) : [q];
    const tokenConds = likeTokens
      .map(() => '(LOWER(c.content) LIKE LOWER(?) OR LOWER(l.title) LIKE LOWER(?) OR LOWER(l.subject) LIKE LOWER(?))')
      .join(' OR ');
    const likeParams: Array<string | number> = [];
    for (const tok of likeTokens) {
      likeParams.push(`%${tok}%`, `%${tok}%`, `%${tok}%`);
    }
    likeParams.push(...extraParams, limit);

    return this.db
      .prepare(`
        SELECT l.id AS lecture_id, l.subject, l.lecture_no, l.title, l.file_name, l.resource_type,
               SUBSTR(c.content, 1, 900) AS excerpt
        FROM lecture_chunks c
        JOIN lectures l ON l.id = c.lecture_id
        WHERE (${tokenConds}) ${extraAnd}
        ORDER BY CASE WHEN l.resource_type = 'textbook' THEN 1 ELSE 0 END ASC, l.created_at DESC, c.chunk_index ASC
        LIMIT ?
      `)
      .all(...likeParams) as unknown as LectureSearchHit[];
  }

  // ---------- Study Playlists (YouTube Explanations) ----------
  addPlaylist(item: {
    subject: string;
    title: string;
    instructor?: string;
    url: string;
    videos?: PlaylistVideo[];
    module_name?: string;
  }): number {
    const res = this.db
      .prepare(`
        INSERT INTO study_playlists (subject, title, instructor, url, videos_json, module_name, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        item.subject.trim(),
        item.title.trim(),
        (item.instructor || '').trim(),
        item.url.trim(),
        JSON.stringify(item.videos || []),
        (item.module_name || 'CVS').trim(),
        Date.now()
      );
    return Number(res.lastInsertRowid);
  }

  replaceAllPlaylists(
    items: Array<{
      subject: string;
      title: string;
      instructor?: string;
      url: string;
      videos?: PlaylistVideo[];
      module_name?: string;
    }>
  ): number {
    this.db.exec('DELETE FROM study_playlists');
    for (const item of items) {
      this.addPlaylist(item);
    }
    return items.length;
  }

  listPlaylists(subject?: string): StudyPlaylist[] {
    if (subject?.trim()) {
      return this.db
        .prepare('SELECT * FROM study_playlists WHERE LOWER(subject) LIKE LOWER(?) ORDER BY subject ASC, id ASC')
        .all(`%${subject.trim()}%`) as unknown as StudyPlaylist[];
    }
    return this.db.prepare('SELECT * FROM study_playlists ORDER BY subject ASC, id ASC').all() as unknown as StudyPlaylist[];
  }

  deletePlaylist(id: number): number {
    const res = this.db.prepare('DELETE FROM study_playlists WHERE id = ?').run(id);
    return Number(res.changes || 0);
  }

  searchPlaylists(query: string, subject?: string, limit = 6): StudyPlaylistHit[] {
    const rows = this.listPlaylists(subject);
    const cleanQ = query.trim().toLowerCase();
    const tokens =
      cleanQ && cleanQ !== '*'
        ? cleanQ
            .split(/\s+/)
            .map((t) => t.replace(/[^\p{L}\p{N}_-]/gu, ''))
            .filter((t) => t.length >= 2)
        : [];

    const scored: Array<{ score: number; hit: StudyPlaylistHit }> = [];
    for (const r of rows) {
      let videos: PlaylistVideo[] = [];
      try {
        videos = JSON.parse(r.videos_json) as PlaylistVideo[];
      } catch {
        videos = [];
      }

      if (tokens.length === 0) {
        scored.push({
          score: 1,
          hit: {
            id: r.id,
            subject: r.subject,
            title: r.title,
            instructor: r.instructor,
            url: r.url,
            total_videos: videos.length,
            matching_videos: videos.slice(0, 6),
          },
        });
        continue;
      }

      const header = `${r.subject} ${r.title} ${r.instructor}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (header.includes(tok)) score += 3;
      }
      const matchedVideos: Array<{ vScore: number; video: PlaylistVideo }> = [];
      for (const v of videos) {
        const vt = v.title.toLowerCase();
        let vScore = 0;
        for (const tok of tokens) {
          if (vt.includes(tok)) vScore++;
        }
        if (vScore > 0) {
          score += vScore * 2;
          matchedVideos.push({ vScore, video: v });
        }
      }

      if (score > 0) {
        matchedVideos.sort((a, b) => b.vScore - a.vScore);
        scored.push({
          score,
          hit: {
            id: r.id,
            subject: r.subject,
            title: r.title,
            instructor: r.instructor,
            url: r.url,
            total_videos: videos.length,
            matching_videos: matchedVideos.length ? matchedVideos.slice(0, 6).map((x) => x.video) : videos.slice(0, 5),
          },
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map((s) => s.hit);
  }

  // ---------- Interconnected Study Bundle (Schedule + Lectures + Textbooks + Videos) ----------
  getStudyBundle(opts: { query?: string; subject?: string; date?: string; groupNumber?: number | null }) {
    const q = (opts.query || opts.subject || '*').trim();
    const rawSchedule = this.listSchedule({
      date: opts.date,
      course: q !== '*' ? q : undefined,
      groupNumber: opts.groupNumber,
    });
    const schedule = rawSchedule.slice(0, 8).map((e) => ({
      ...e,
      resolved_location: resolveRoomForGroup(e.location, e.group_rooms_json, opts.groupNumber),
    }));
    const lectures = this.searchLectures(q, opts.subject, 6, undefined, 'textbook');
    const textbooks = this.searchLectures(q, opts.subject, 4, 'textbook');
    const playlists = this.searchPlaylists(q, opts.subject, 4);
    return { schedule, lectures, textbooks, playlists };
  }

  // ---------- Announcements ----------
  addAnnouncement(title: string, body: string): number {
    const res = this.db
      .prepare('INSERT INTO announcements (title, body, active, created_at) VALUES (?, ?, 1, ?)')
      .run(title.trim(), body.trim(), Date.now());
    return Number(res.lastInsertRowid);
  }

  listAnnouncements(onlyActive = true): AnnouncementItem[] {
    const sql = onlyActive
      ? 'SELECT * FROM announcements WHERE active = 1 ORDER BY id DESC LIMIT 15'
      : 'SELECT * FROM announcements ORDER BY id DESC LIMIT 30';
    return this.db.prepare(sql).all() as unknown as AnnouncementItem[];
  }

  deleteAnnouncement(id: number): number {
    const res = this.db.prepare('DELETE FROM announcements WHERE id = ?').run(id);
    return Number(res.changes || 0);
  }

  // ---------- Stats & Conversational Reset (Preserves Knowledge Base!) ----------
  getStats() {
    const count = (table: string, where = '') =>
      Number((this.db.prepare(`SELECT COUNT(*) AS c FROM ${table} ${where}`).get() as { c: number }).c || 0);
    return {
      users: count('bot_users'),
      messages: count('messages'),
      facts: count('user_facts'),
      callbacks: count('callbacks', 'WHERE active = 1'),
      jobs: count('scheduled_jobs', 'WHERE enabled = 1'),
      lectures: count('lectures', "WHERE COALESCE(resource_type, 'lecture') != 'textbook'"),
      textbooks: count('lectures', "WHERE resource_type = 'textbook'"),
      lectureChunks: count('lecture_chunks'),
      scheduleEntries: count('schedule_entries'),
      playlists: count('study_playlists'),
      rules: count('bot_rules', 'WHERE active = 1'),
      announcements: count('announcements', 'WHERE active = 1'),
      accessMode: this.getSetting('access_mode') || 'owner_only',
    };
  }

  resetAllMemory(chatJid?: string): void {
    if (chatJid) {
      for (const tbl of ['messages', 'user_facts', 'callbacks', 'pending_approvals', 'scheduled_jobs']) {
        this.db.prepare(`DELETE FROM ${tbl} WHERE chat_jid = ?`).run(chatJid);
      }
      return;
    }
    this.db.exec(`
      DELETE FROM messages;
      DELETE FROM user_facts;
      DELETE FROM callbacks;
      DELETE FROM pending_approvals;
      DELETE FROM scheduled_jobs;
      DELETE FROM bot_users;
    `);
  }

  close(): void {
    this.db.close();
  }
}
