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

export interface DriveFileRecord {
  id: number;
  module_code: string;
  section: string;
  week_num: number;
  subject: string;
  kind: string;
  title: string;
  drive_id: string;
  drive_url: string;
  mime_type: string;
  created_at: number;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  body: string;
  active: number;
  created_at: number;
}

export interface ChatLogItem {
  id: number;
  chat_jid: string;
  bot_kind: string;
  user_text: string;
  assistant_text: string;
  provider: string;
  model: string;
  fallback_chain: string;
  tool_calls_json: string;
  latency_ms: number;
  had_error: number;
  error_detail: string;
  created_at: number;
}

export interface TimetableLectureItem {
  index: number;
  entry: ScheduleEntry;
  cleanTitle: string;
  matchedLecture: LectureRecord | null;
}

export interface TimetableWeekGroup {
  weekLabel: string;
  items: TimetableLectureItem[];
}

export interface TimetableLecturesResult {
  weeks: TimetableWeekGroup[];
  totalTimetable: number;
  matchedCount: number;
  textbooks: LectureRecord[];
  allVaultLectures: LectureRecord[];
}

export function cleanCourseTitle(raw: string): string {
  const parts = String(raw || '')
    .trim()
    .replace(/\s{2,}/g, ' ')
    .split(/\s*[—]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return String(raw || '').trim();
  if (parts.length === 1) return parts[0];
  return `${parts[0]} — ${parts.slice(1).join(' ').replace(/\s{2,}/g, ' ').trim()}`;
}

const MATCH_STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'cvs',
  'lec',
  'lecture',
  'lectures',
  'dr',
  'prof',
  'flipped',
  'session',
  'part',
  'module',
  'mona',
  'ahmed',
  'mohamed',
]);

function extractMatchTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !MATCH_STOPWORDS.has(t));
}

function normalizeForSubstr(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .trim();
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
  return `,${Array.from(picked).sort((a, b) => a - b).join(',')},`;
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
      end = nl > start + 400 ? nl : sp > start + 400 ? sp : end;
    }
    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 200);
  }
  return chunks;
}

export class D1NasuDatabase {
  constructor(private readonly db: D1Database) {}

  async markUpdateProcessed(updateKey: string): Promise<boolean> {
    const res = await this.db
      .prepare('INSERT OR IGNORE INTO processed_updates (update_key, created_at) VALUES (?, ?)')
      .bind(updateKey, Date.now())
      .run();
    return Number(res.meta.changes || 0) > 0;
  }

  // ---------- Messages ----------
  async addMessage(chatJid: string, role: 'user' | 'assistant', content: string, mediaType = 'text'): Promise<void> {
    await this.db
      .prepare('INSERT INTO messages (chat_jid, role, content, media_type, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(chatJid, role, content, mediaType, Date.now())
      .run();
  }

  async getRecentMessages(chatJid: string, limit = 16): Promise<StoredMessage[]> {
    const res = await this.db
      .prepare('SELECT id, chat_jid, role, content, media_type, created_at FROM messages WHERE chat_jid = ? ORDER BY id DESC LIMIT ?')
      .bind(chatJid, limit)
      .all<StoredMessage>();
    return (res.results || []).slice().reverse();
  }

  // ---------- Facts & Callbacks ----------
  async upsertFact(category: string, fact: string, confidence = 0.9, chatJid = 'global'): Promise<void> {
    const clean = fact.trim();
    if (!clean) return;
    const now = Date.now();
    await this.db
      .prepare(`
        INSERT INTO user_facts (chat_jid, category, fact, confidence, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(chat_jid, fact) DO UPDATE SET
          category = excluded.category,
          confidence = MAX(user_facts.confidence, excluded.confidence),
          updated_at = excluded.updated_at
      `)
      .bind(chatJid, category.trim() || 'general', clean, confidence, now, now)
      .run();
  }

  async listFacts(limit = 40, chatJid?: string): Promise<UserFact[]> {
    if (chatJid) {
      const res = await this.db
        .prepare('SELECT * FROM user_facts WHERE chat_jid = ? ORDER BY updated_at DESC LIMIT ?')
        .bind(chatJid, limit)
        .all<UserFact>();
      return res.results || [];
    }
    const res = await this.db.prepare('SELECT * FROM user_facts ORDER BY updated_at DESC LIMIT ?').bind(limit).all<UserFact>();
    return res.results || [];
  }

  async deleteFactByMatch(query: string, chatJid?: string): Promise<number> {
    const clean = query.trim();
    if (!clean) return 0;
    if (chatJid) {
      const res = await this.db
        .prepare('DELETE FROM user_facts WHERE chat_jid = ? AND (LOWER(fact) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?))')
        .bind(chatJid, `%${clean}%`, `%${clean}%`)
        .run();
      return Number(res.meta.changes || 0);
    }
    const res = await this.db
      .prepare('DELETE FROM user_facts WHERE LOWER(fact) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?)')
      .bind(`%${clean}%`, `%${clean}%`)
      .run();
    return Number(res.meta.changes || 0);
  }

  async upsertCallback(key: string, detail: string, mood = 'playful', active = true, chatJid = 'global'): Promise<void> {
    const cleanKey = key.trim();
    if (!cleanKey) return;
    await this.db
      .prepare(`
        INSERT INTO callbacks (chat_jid, key, detail, mood, active, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(chat_jid, key) DO UPDATE SET
          detail = excluded.detail,
          mood = excluded.mood,
          active = excluded.active
      `)
      .bind(chatJid, cleanKey, detail.trim(), mood.trim() || 'playful', active ? 1 : 0, Date.now())
      .run();
  }

  async listCallbacks(onlyActive = true, chatJid?: string): Promise<CallbackItem[]> {
    if (chatJid) {
      const sql = onlyActive
        ? 'SELECT * FROM callbacks WHERE chat_jid = ? AND active = 1 ORDER BY id DESC LIMIT 20'
        : 'SELECT * FROM callbacks WHERE chat_jid = ? ORDER BY id DESC LIMIT 40';
      const res = await this.db.prepare(sql).bind(chatJid).all<CallbackItem>();
      return res.results || [];
    }
    const sql = onlyActive
      ? 'SELECT * FROM callbacks WHERE active = 1 ORDER BY id DESC LIMIT 20'
      : 'SELECT * FROM callbacks ORDER BY id DESC LIMIT 40';
    const res = await this.db.prepare(sql).all<CallbackItem>();
    return res.results || [];
  }

  // ---------- Scheduler & Approvals ----------
  async upsertJob(job: Omit<ScheduledJob, 'last_run_at' | 'created_at'>): Promise<void> {
    await this.db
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
      .bind(job.id, job.chat_jid, job.name, job.kind, job.cron_expr, job.run_at, job.payload_json, job.enabled, Date.now())
      .run();
  }

  async listJobs(onlyEnabled = false, chatJid?: string): Promise<ScheduledJob[]> {
    if (chatJid) {
      const sql = onlyEnabled
        ? 'SELECT * FROM scheduled_jobs WHERE chat_jid = ? AND enabled = 1 ORDER BY created_at DESC'
        : 'SELECT * FROM scheduled_jobs WHERE chat_jid = ? ORDER BY created_at DESC';
      return (await this.db.prepare(sql).bind(chatJid).all<ScheduledJob>()).results || [];
    }
    const sql = onlyEnabled
      ? 'SELECT * FROM scheduled_jobs WHERE enabled = 1 ORDER BY created_at DESC'
      : 'SELECT * FROM scheduled_jobs ORDER BY created_at DESC';
    return (await this.db.prepare(sql).all<ScheduledJob>()).results || [];
  }

  async getDueOneShotJobs(nowMs: number): Promise<ScheduledJob[]> {
    const res = await this.db
      .prepare('SELECT * FROM scheduled_jobs WHERE enabled = 1 AND run_at IS NOT NULL AND run_at <= ?')
      .bind(nowMs)
      .all<ScheduledJob>();
    return res.results || [];
  }

  async markJobRun(id: string, disableAfterRun: boolean): Promise<void> {
    const now = Date.now();
    if (disableAfterRun) {
      await this.db.prepare('UPDATE scheduled_jobs SET last_run_at = ?, enabled = 0 WHERE id = ?').bind(now, id).run();
    } else {
      await this.db.prepare('UPDATE scheduled_jobs SET last_run_at = ? WHERE id = ?').bind(now, id).run();
    }
  }

  async deleteJob(id: string): Promise<void> {
    await this.db.prepare('DELETE FROM scheduled_jobs WHERE id = ?').bind(id).run();
  }

  async createPendingApproval(id: string, chatJid: string, actionType: string, summary: string, payloadJson: string): Promise<void> {
    await this.db
      .prepare(`
        INSERT INTO pending_approvals (id, chat_jid, action_type, summary, payload_json, status, created_at)
        VALUES (?, ?, ?, ?, ?, 'pending', ?)
      `)
      .bind(id, chatJid, actionType, summary, payloadJson, Date.now())
      .run();
  }

  async getLatestPendingApproval(chatJid: string): Promise<PendingApproval | null> {
    const row = await this.db
      .prepare("SELECT * FROM pending_approvals WHERE chat_jid = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1")
      .bind(chatJid)
      .first<PendingApproval>();
    return row ?? null;
  }

  async resolvePendingApproval(id: string, status: 'approved' | 'rejected'): Promise<void> {
    await this.db.prepare('UPDATE pending_approvals SET status = ? WHERE id = ?').bind(status, id).run();
  }

  // ---------- Multi-User, Groups & Settings ----------
  async touchUser(chatJid: string, userId = '', username = '', firstName = ''): Promise<void> {
    const now = Date.now();
    await this.db
      .prepare(`
        INSERT INTO bot_users (chat_jid, user_id, username, first_name, messages_count, first_seen_at, last_seen_at)
        VALUES (?, ?, ?, ?, 1, ?, ?)
        ON CONFLICT(chat_jid) DO UPDATE SET
          username = CASE WHEN excluded.username != '' THEN excluded.username ELSE bot_users.username END,
          first_name = CASE WHEN excluded.first_name != '' THEN excluded.first_name ELSE bot_users.first_name END,
          messages_count = bot_users.messages_count + 1,
          last_seen_at = excluded.last_seen_at
      `)
      .bind(chatJid, userId, username, firstName, now, now)
      .run();
  }

  async setUserGroup(chatJid: string, groupNumber: number | null): Promise<void> {
    const now = Date.now();
    const clean =
      groupNumber !== null && Number.isFinite(groupNumber) && groupNumber >= 1 && groupNumber <= 14
        ? Math.trunc(groupNumber)
        : null;
    await this.db
      .prepare(`
        INSERT INTO bot_users (chat_jid, group_number, messages_count, first_seen_at, last_seen_at)
        VALUES (?, ?, 0, ?, ?)
        ON CONFLICT(chat_jid) DO UPDATE SET group_number = excluded.group_number
      `)
      .bind(chatJid, clean, now, now)
      .run();
  }

  async getUser(chatJid: string): Promise<BotUser | null> {
    const row = await this.db.prepare('SELECT * FROM bot_users WHERE chat_jid = ?').bind(chatJid).first<BotUser>();
    return row ?? null;
  }

  async setUserFirstName(chatJid: string, firstName: string): Promise<void> {
    const clean = firstName.trim();
    if (!clean) return;
    await this.db.prepare('UPDATE bot_users SET first_name = ? WHERE chat_jid = ?').bind(clean, chatJid).run();
  }

  async resetUserGroup(chatJid: string): Promise<void> {
    await Promise.all([
      this.db.prepare('UPDATE bot_users SET group_number = NULL WHERE chat_jid = ?').bind(chatJid).run(),
      this.db.prepare('DELETE FROM bot_settings WHERE key = ?').bind(`onboard_state:${chatJid}`).run(),
    ]);
  }

  async deleteUserCompletely(chatJid: string): Promise<number> {
    let total = 0;
    for (const tbl of ['bot_users', 'messages', 'user_facts', 'callbacks', 'pending_approvals', 'scheduled_jobs']) {
      const res = await this.db.prepare(`DELETE FROM ${tbl} WHERE chat_jid = ?`).bind(chatJid).run();
      total += Number(res.meta.changes || 0);
    }
    for (const key of [
      `onboard_state:${chatJid}`,
      `model_queue:${chatJid}`,
      `preferred_model:${chatJid}`,
      `model_tag:${chatJid}`,
    ]) {
      await this.db.prepare('DELETE FROM bot_settings WHERE key = ?').bind(key).run();
    }
    return total;
  }

  async getUserGroup(chatJid: string): Promise<number | null> {
    const row = await this.db.prepare('SELECT group_number FROM bot_users WHERE chat_jid = ?').bind(chatJid).first<{ group_number: number | null }>();
    return row?.group_number != null ? Number(row.group_number) : null;
  }

  async listUsers(limit = 100): Promise<BotUser[]> {
    return (await this.db.prepare('SELECT * FROM bot_users ORDER BY last_seen_at DESC LIMIT ?').bind(limit).all<BotUser>()).results || [];
  }

  async getSetting(key: string): Promise<string | null> {
    const row = await this.db.prepare('SELECT value FROM bot_settings WHERE key = ?').bind(key).first<{ value: string }>();
    return row?.value ?? null;
  }

  async setSetting(key: string, value: string): Promise<void> {
    await this.db
      .prepare(`
        INSERT INTO bot_settings (key, value, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `)
      .bind(key.trim(), value, Date.now())
      .run();
  }

  async addRule(rule: string): Promise<number> {
    const res = await this.db.prepare('INSERT INTO bot_rules (rule, active, created_at) VALUES (?, 1, ?)').bind(rule.trim(), Date.now()).run();
    return Number(res.meta.last_row_id || 0);
  }

  async listRules(onlyActive = true): Promise<BotRule[]> {
    const sql = onlyActive ? 'SELECT * FROM bot_rules WHERE active = 1 ORDER BY id ASC' : 'SELECT * FROM bot_rules ORDER BY id ASC';
    return (await this.db.prepare(sql).all<BotRule>()).results || [];
  }

  async deleteRule(id: number): Promise<number> {
    const res = await this.db.prepare('DELETE FROM bot_rules WHERE id = ?').bind(id).run();
    return Number(res.meta.changes || 0);
  }

  // ---------- 14-Group Schedule ----------
  async addScheduleEntry(entry: ScheduleEntryInput): Promise<number> {
    const groupSection = (entry.group_section || 'All').trim() || 'All';
    const targetGroups = entry.target_groups ? normalizeTargetGroups(entry.target_groups) : normalizeTargetGroups(groupSection);
    const res = await this.db
      .prepare(`
        INSERT INTO schedule_entries (
          day_of_week, start_time, end_time, course, session_type, location, instructor,
          group_section, exam_date, notes, session_date, week_label, module_name, target_groups, group_rooms_json, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .bind(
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
      )
      .run();
    return Number(res.meta.last_row_id || 0);
  }

  async bulkReplaceSchedule(entries: ScheduleEntryInput[]): Promise<number> {
    await this.db.prepare('DELETE FROM schedule_entries').run();
    for (const e of entries) {
      await this.addScheduleEntry(e);
    }
    return entries.length;
  }

  async listSchedule(filter?: {
    day?: string;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    week?: string;
    course?: string;
    sessionType?: string;
    groupNumber?: number | null;
    groupSection?: string;
  }): Promise<ScheduleEntry[]> {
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
    const res = await this.db.prepare(sql).bind(...params).all<ScheduleEntry>();
    const rows = res.results || [];
    if (filter?.groupNumber != null) {
      return rows.filter((r) => groupMatchesEntry(r.target_groups, filter.groupNumber));
    }
    return rows;
  }

  async deleteScheduleEntry(id: number): Promise<number> {
    const res = await this.db.prepare('DELETE FROM schedule_entries WHERE id = ?').bind(id).run();
    return Number(res.meta.changes || 0);
  }

  // ---------- Lecture & Textbook Vault ----------
  async addLectureWithChunks(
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
  ): Promise<LectureRecord> {
    const now = Date.now();
    const chunks = chunkTextForIndex(fullText);
    const charCount = fullText.trim().length;
    const resourceType = (meta.resource_type || 'lecture').trim().toLowerCase() || 'lecture';
    const moduleName = (meta.module_name || 'CVS').trim() || 'CVS';

    await this.deleteLecture(meta.id);
    await this.db
      .prepare(`
        INSERT INTO lectures (
          id, subject, lecture_no, title, instructor, file_name, file_path,
          resource_type, module_name, char_count, chunk_count, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .bind(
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
      )
      .run();

    for (let i = 0; i < chunks.length; i += 25) {
      const slice = chunks.slice(i, i + 25);
      await this.db.batch(
        slice.map((ch, idx) =>
          this.db.prepare('INSERT INTO lecture_chunks (lecture_id, chunk_index, content) VALUES (?, ?, ?)').bind(meta.id, i + idx, ch)
        )
      );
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

  async listLectures(subject?: string, resourceType?: string): Promise<LectureRecord[]> {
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
    const sql = `SELECT * FROM lectures ${where} ORDER BY CASE WHEN resource_type = 'textbook' THEN 1 ELSE 0 END ASC, subject ASC, created_at DESC`;
    return (await this.db.prepare(sql).bind(...params).all<LectureRecord>()).results || [];
  }

  async getLecture(id: string): Promise<LectureRecord | null> {
    const row = await this.db.prepare('SELECT * FROM lectures WHERE id = ?').bind(id).first<LectureRecord>();
    return row ?? null;
  }

  async deleteLecture(id: string): Promise<number> {
    await this.db.prepare('DELETE FROM lecture_chunks WHERE lecture_id = ?').bind(id).run();
    const res = await this.db.prepare('DELETE FROM lectures WHERE id = ?').bind(id).run();
    return Number(res.meta.changes || 0);
  }

  async searchLectures(
    query: string,
    subject?: string,
    limit = 6,
    resourceType?: string,
    excludeResourceType?: string
  ): Promise<LectureSearchHit[]> {
    const q = query.trim();
    const extraConds: string[] = [];
    const extraParams: Array<string | number> = [];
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
      const res = await this.db
        .prepare(`
          SELECT l.id AS lecture_id, l.subject, l.lecture_no, l.title, l.file_name, l.resource_type,
                 SUBSTR(c.content, 1, 900) AS excerpt
          FROM lecture_chunks c
          JOIN lectures l ON l.id = c.lecture_id
          ${where}
          ORDER BY CASE WHEN l.resource_type = 'textbook' THEN 1 ELSE 0 END ASC, l.created_at DESC, c.chunk_index ASC
          LIMIT ?
        `)
        .bind(...extraParams, limit)
        .all<LectureSearchHit>();
      return res.results || [];
    }

    const tokens = q
      .split(/\s+/)
      .map((t) => t.replace(/["'*(){}[\]:^~-]/g, '').trim())
      .filter((t) => t.length >= 2);

    // Try FTS5 if available in D1
    if (tokens.length > 0) {
      try {
        const ftsExpr = tokens.map((t) => `"${t}"`).join(' OR ');
        const res = await this.db
          .prepare(`
            SELECT l.id AS lecture_id, l.subject, l.lecture_no, l.title, l.file_name, l.resource_type,
                   SUBSTR(f.content, 1, 900) AS excerpt
            FROM lecture_chunks_fts f
            JOIN lectures l ON l.id = f.lecture_id
            WHERE lecture_chunks_fts MATCH ? ${extraAnd}
            ORDER BY CASE WHEN l.resource_type = 'textbook' THEN 1 ELSE 0 END ASC, rank
            LIMIT ?
          `)
          .bind(ftsExpr, ...extraParams, limit)
          .all<LectureSearchHit>();
        if (res.results && res.results.length > 0) return res.results;
      } catch {
        // FTS5 absent or rejected — cleanly fall through to SQL LIKE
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

    const res = await this.db
      .prepare(`
        SELECT l.id AS lecture_id, l.subject, l.lecture_no, l.title, l.file_name, l.resource_type,
               SUBSTR(c.content, 1, 900) AS excerpt
        FROM lecture_chunks c
        JOIN lectures l ON l.id = c.lecture_id
        WHERE (${tokenConds}) ${extraAnd}
        ORDER BY CASE WHEN l.resource_type = 'textbook' THEN 1 ELSE 0 END ASC, l.created_at DESC, c.chunk_index ASC
        LIMIT ?
      `)
      .bind(...likeParams)
      .all<LectureSearchHit>();
    return res.results || [];
  }

  // ---------- Playlists ----------
  async addPlaylist(item: {
    subject: string;
    title: string;
    instructor?: string;
    url: string;
    videos?: PlaylistVideo[];
    module_name?: string;
  }): Promise<number> {
    const res = await this.db
      .prepare(`
        INSERT INTO study_playlists (subject, title, instructor, url, videos_json, module_name, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .bind(
        item.subject.trim(),
        item.title.trim(),
        (item.instructor || '').trim(),
        item.url.trim(),
        JSON.stringify(item.videos || []),
        (item.module_name || 'CVS').trim(),
        Date.now()
      )
      .run();
    return Number(res.meta.last_row_id || 0);
  }

  async listPlaylists(subject?: string): Promise<StudyPlaylist[]> {
    if (subject?.trim()) {
      return (
        (await this.db.prepare('SELECT * FROM study_playlists WHERE LOWER(subject) LIKE LOWER(?) ORDER BY subject ASC, id ASC').bind(`%${subject.trim()}%`).all<StudyPlaylist>())
          .results || []
      );
    }
    return (await this.db.prepare('SELECT * FROM study_playlists ORDER BY subject ASC, id ASC').all<StudyPlaylist>()).results || [];
  }

  async deletePlaylist(id: number): Promise<number> {
    const res = await this.db.prepare('DELETE FROM study_playlists WHERE id = ?').bind(id).run();
    return Number(res.meta.changes || 0);
  }

  async searchPlaylists(query: string, subject?: string, limit = 6): Promise<StudyPlaylistHit[]> {
    const rows = await this.listPlaylists(subject);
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

  async getStudyBundle(opts: { query?: string; subject?: string; date?: string; groupNumber?: number | null }) {
    const q = (opts.query || opts.subject || '*').trim();
    const rawSchedule = await this.listSchedule({
      date: opts.date,
      course: q !== '*' ? q : undefined,
      groupNumber: opts.groupNumber,
    });
    const schedule = rawSchedule.slice(0, 8).map((e) => ({
      ...e,
      resolved_location: resolveRoomForGroup(e.location, e.group_rooms_json, opts.groupNumber),
    }));
    const lectures = await this.searchLectures(q, opts.subject, 6, undefined, 'textbook');
    const textbooks = await this.searchLectures(q, opts.subject, 4, 'textbook');
    const playlists = await this.searchPlaylists(q, opts.subject, 4);
    return { schedule, lectures, textbooks, playlists };
  }

  // ---------- Announcements ----------
  async addAnnouncement(title: string, body: string): Promise<number> {
    const res = await this.db
      .prepare('INSERT INTO announcements (title, body, active, created_at) VALUES (?, ?, 1, ?)')
      .bind(title.trim(), body.trim(), Date.now())
      .run();
    return Number(res.meta.last_row_id || 0);
  }

  async listAnnouncements(onlyActive = true): Promise<AnnouncementItem[]> {
    const sql = onlyActive
      ? 'SELECT * FROM announcements WHERE active = 1 ORDER BY id DESC LIMIT 15'
      : 'SELECT * FROM announcements ORDER BY id DESC LIMIT 30';
    return (await this.db.prepare(sql).all<AnnouncementItem>()).results || [];
  }

  async deleteAnnouncement(id: number): Promise<number> {
    const res = await this.db.prepare('DELETE FROM announcements WHERE id = ?').bind(id).run();
    return Number(res.meta.changes || 0);
  }

  async getStats() {
    const count = async (table: string, where = '') => {
      const row = await this.db.prepare(`SELECT COUNT(*) AS c FROM ${table} ${where}`).first<{ c: number }>();
      return Number(row?.c || 0);
    };
    const [users, messages, facts, callbacks, jobs, lectures, textbooks, lectureChunks, scheduleEntries, playlists, rules, announcements, accessMode] =
      await Promise.all([
        count('bot_users'),
        count('messages'),
        count('user_facts'),
        count('callbacks', 'WHERE active = 1'),
        count('scheduled_jobs', 'WHERE enabled = 1'),
        count('lectures', "WHERE COALESCE(resource_type, 'lecture') != 'textbook'"),
        count('lectures', "WHERE resource_type = 'textbook'"),
        count('lecture_chunks'),
        count('schedule_entries'),
        count('study_playlists'),
        count('bot_rules', 'WHERE active = 1'),
        count('announcements', 'WHERE active = 1'),
        this.getSetting('access_mode'),
      ]);
    return {
      users,
      messages,
      facts,
      callbacks,
      jobs,
      lectures,
      textbooks,
      lectureChunks,
      scheduleEntries,
      playlists,
      rules,
      announcements,
      accessMode: accessMode || 'owner_only',
    };
  }

  async resetAllMemory(chatJid: string): Promise<void> {
    for (const tbl of ['messages', 'user_facts', 'callbacks', 'pending_approvals', 'scheduled_jobs']) {
      await this.db.prepare(`DELETE FROM ${tbl} WHERE chat_jid = ?`).bind(chatJid).run();
    }
  }

  // ---------- Daily Usage Counters ----------
  async incrementUsage(dayKey: string, bucket: string, delta = 1): Promise<void> {
    if (!dayKey || !bucket || !Number.isFinite(delta) || delta === 0) return;
    try {
      await this.db
        .prepare(`
          INSERT INTO usage_counters (day_key, bucket, count)
          VALUES (?, ?, ?)
          ON CONFLICT(day_key, bucket) DO UPDATE SET
            count = usage_counters.count + excluded.count
        `)
        .bind(dayKey.trim(), bucket.trim(), Math.trunc(delta))
        .run();
    } catch {
      // Never break user flow if usage_counters table is not migrated yet
    }
  }

  async getDailyUsage(dayKey: string): Promise<Record<string, number>> {
    const out: Record<string, number> = {};
    try {
      const res = await this.db
        .prepare('SELECT bucket, count FROM usage_counters WHERE day_key = ?')
        .bind(dayKey.trim())
        .all<{ bucket: string; count: number }>();
      for (const r of res.results || []) {
        out[r.bucket] = Number(r.count || 0);
      }
    } catch {
      // Return empty counts gracefully
    }
    return out;
  }

  // ---------- Chronological Timetable Lectures ----------
  async getTimetableLecturesByWeek(): Promise<TimetableLecturesResult> {
    const sql = `
      SELECT * FROM schedule_entries
      WHERE LOWER(session_type) IN ('lecture', 'flipped')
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
    const [entriesRes, allVaultLectures] = await Promise.all([
      this.db.prepare(sql).all<ScheduleEntry>(),
      this.listLectures(),
    ]);

    const entries = entriesRes.results || [];
    const textbooks = allVaultLectures.filter((l) => l.resource_type === 'textbook');
    const slideCandidates = allVaultLectures.filter((l) => l.resource_type !== 'textbook');

    const candidateMeta = slideCandidates.map((l) => ({
      lec: l,
      subjNorm: normalizeForSubstr(l.subject),
      textNorm: normalizeForSubstr(`${l.title} ${l.file_name}`),
      tokens: new Set(extractMatchTokens(`${l.title} ${l.file_name}`)),
    }));

    const weekMap = new Map<string, TimetableLectureItem[]>();
    const weekOrder: string[] = [];
    let matchedCount = 0;

    entries.forEach((entry, idx) => {
      const cleanTitle = cleanCourseTitle(entry.course);
      const dashIdx = cleanTitle.indexOf(' — ');
      const subjRaw = dashIdx >= 0 ? cleanTitle.slice(0, dashIdx) : '';
      const topicRaw = dashIdx >= 0 ? cleanTitle.slice(dashIdx + 3) : cleanTitle;
      const subjNorm = normalizeForSubstr(subjRaw);
      const topicNorm = normalizeForSubstr(topicRaw);
      const topicTokens = extractMatchTokens(topicRaw);

      let bestCand: LectureRecord | null = null;
      let bestScore = 0;

      for (const c of candidateMeta) {
        let overlap = 0;
        for (const tok of topicTokens) {
          if (c.tokens.has(tok) || (tok.length >= 4 && c.textNorm.includes(tok))) {
            overlap++;
          }
        }
        const hasExact = topicNorm.length >= 6 && c.textNorm.includes(topicNorm);
        const subjMatches =
          Boolean(subjNorm && c.subjNorm) &&
          (c.subjNorm.includes(subjNorm) ||
            subjNorm.includes(c.subjNorm) ||
            subjNorm.split(/\s+/).some((w) => w.length >= 4 && c.subjNorm.includes(w)));

        if (!hasExact && overlap < 2 && !(subjMatches && overlap >= 1 && topicTokens.length <= 2)) {
          continue;
        }

        let score = overlap * 3 + (hasExact ? 10 : 0) + (subjMatches ? 2 : 0);
        if (c.lec.resource_type === 'lecture') score += 0.5;
        if (score > bestScore) {
          bestScore = score;
          bestCand = c.lec;
        }
      }

      if (bestCand) matchedCount++;
      const weekLabel = (entry.week_label || '').trim() || 'Other';
      if (!weekMap.has(weekLabel)) {
        weekMap.set(weekLabel, []);
        weekOrder.push(weekLabel);
      }
      weekMap.get(weekLabel)!.push({
        index: idx + 1,
        entry,
        cleanTitle,
        matchedLecture: bestCand,
      });
    });

    const weeks: TimetableWeekGroup[] = weekOrder.map((wk) => ({
      weekLabel: wk,
      items: weekMap.get(wk)!,
    }));

    return {
      weeks,
      totalTimetable: entries.length,
      matchedCount,
      textbooks,
      allVaultLectures,
    };
  }

  // ---------- Chat & Model Analytics Logs ----------
  async addChatLog(entry: Omit<ChatLogItem, 'id' | 'created_at'>): Promise<void> {
    try {
      await this.db
        .prepare(`
          INSERT INTO chat_logs (
            chat_jid, bot_kind, user_text, assistant_text, provider, model,
            fallback_chain, tool_calls_json, latency_ms, had_error, error_detail, created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .bind(
          entry.chat_jid,
          entry.bot_kind || 'main',
          String(entry.user_text || '').slice(0, 4000),
          String(entry.assistant_text || '').slice(0, 6000),
          entry.provider || '',
          entry.model || '',
          entry.fallback_chain || '[]',
          entry.tool_calls_json || '[]',
          Math.max(0, Math.trunc(entry.latency_ms || 0)),
          entry.had_error ? 1 : 0,
          String(entry.error_detail || '').slice(0, 1000),
          Date.now()
        )
        .run();
    } catch {
      // Never break user reply flow if logging fails
    }
  }

  async listChatLogs(limit = 15, botKind?: string): Promise<ChatLogItem[]> {
    try {
      if (botKind?.trim()) {
        const res = await this.db
          .prepare('SELECT * FROM chat_logs WHERE bot_kind = ? ORDER BY id DESC LIMIT ?')
          .bind(botKind.trim(), limit)
          .all<ChatLogItem>();
        return res.results || [];
      }
      const res = await this.db
        .prepare('SELECT * FROM chat_logs ORDER BY id DESC LIMIT ?')
        .bind(limit)
        .all<ChatLogItem>();
      return res.results || [];
    } catch {
      return [];
    }
  }

  async listChatLogsForChat(chatJid: string, limit = 25, botKind: 'main' | 'admin' = 'main'): Promise<ChatLogItem[]> {
    try {
      const res = await this.db
        .prepare('SELECT * FROM chat_logs WHERE chat_jid = ? AND bot_kind = ? AND had_error = 0 ORDER BY id DESC LIMIT ?')
        .bind(chatJid, botKind, limit)
        .all<ChatLogItem>();
      return res.results || [];
    } catch {
      return [];
    }
  }

  async updateRule(id: number, rule: string): Promise<boolean> {
    const trimmed = rule.trim();
    if (!trimmed) return false;
    const res = await this.db.prepare('UPDATE bot_rules SET rule = ? WHERE id = ?').bind(trimmed, id).run();
    return Number(res.meta.changes || 0) > 0;
  }

  async updateScheduleEntry(id: number, patch: Partial<ScheduleEntryInput>): Promise<boolean> {
    const sets: string[] = [];
    const params: Array<string | number | null> = [];
    const addSet = (col: string, val: string | number | null) => {
      sets.push(`${col} = ?`);
      params.push(val);
    };

    if (patch.day_of_week !== undefined) addSet('day_of_week', normalizeDayName(String(patch.day_of_week)));
    if (patch.start_time !== undefined) addSet('start_time', String(patch.start_time).trim());
    if (patch.end_time !== undefined) addSet('end_time', String(patch.end_time).trim());
    if (patch.course !== undefined) addSet('course', String(patch.course).trim());
    if (patch.session_type !== undefined) addSet('session_type', String(patch.session_type).trim() || 'lecture');
    if (patch.location !== undefined) addSet('location', String(patch.location).trim());
    if (patch.instructor !== undefined) addSet('instructor', String(patch.instructor).trim());
    if (patch.group_section !== undefined) {
      const gs = String(patch.group_section).trim() || 'All';
      addSet('group_section', gs);
      if (patch.target_groups === undefined) addSet('target_groups', normalizeTargetGroups(gs));
    }
    if (patch.target_groups !== undefined) addSet('target_groups', normalizeTargetGroups(String(patch.target_groups)));
    if (patch.exam_date !== undefined) addSet('exam_date', patch.exam_date ? String(patch.exam_date).trim() : null);
    if (patch.notes !== undefined) addSet('notes', String(patch.notes).trim());
    if (patch.session_date !== undefined) addSet('session_date', patch.session_date ? String(patch.session_date).trim() : null);
    if (patch.week_label !== undefined) addSet('week_label', String(patch.week_label).trim());
    if (patch.module_name !== undefined) addSet('module_name', String(patch.module_name).trim() || 'CVS');
    if (patch.group_rooms_json !== undefined) addSet('group_rooms_json', String(patch.group_rooms_json).trim() || '{}');

    if (!sets.length) return false;
    addSet('updated_at', Date.now());
    params.push(id);

    const res = await this.db
      .prepare(`UPDATE schedule_entries SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...params)
      .run();
    return Number(res.meta.changes || 0) > 0;
  }

  async resetDailyUsage(dayKey: string): Promise<number> {
    const res = await this.db.prepare('DELETE FROM usage_counters WHERE day_key = ?').bind(dayKey).run();
    return Number(res.meta.changes || 0);
  }

  async runReadOnlySql(
    sql: string
  ): Promise<{ ok: boolean; rows?: Array<Record<string, unknown>>; totalCount?: number; error?: string }> {
    const cleaned = String(sql || '').trim().replace(/;+\s*$/, '');
    if (!cleaned) return { ok: false, error: 'SQL query is empty.' };
    if (cleaned.includes(';')) return { ok: false, error: 'Multiple SQL statements are not allowed.' };
    if (!/^(SELECT|WITH)\b/i.test(cleaned)) {
      return { ok: false, error: 'Only read-only SELECT/WITH queries are allowed.' };
    }
    if (/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX)\b/i.test(cleaned)) {
      return { ok: false, error: 'Write or schema-modifying keywords are blocked.' };
    }
    try {
      const res = await this.db.prepare(cleaned).all<Record<string, unknown>>();
      const allRows = res.results || [];
      return { ok: true, rows: allRows.slice(0, 50), totalCount: allRows.length };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  // ---------- Google Drive Navigator ----------
  async listDriveWeeks(moduleCode = 'CVS'): Promise<number[]> {
    const res = await this.db
      .prepare(
        "SELECT DISTINCT week_num FROM drive_files WHERE module_code = ? AND section = 'week' AND week_num > 0 ORDER BY week_num ASC"
      )
      .bind(moduleCode)
      .all<{ week_num: number }>();
    return (res.results || []).map((r) => Number(r.week_num)).filter((n) => n > 0);
  }

  async listDriveSubjectsForWeek(moduleCode: string, weekNum: number): Promise<Array<{ subject: string; count: number }>> {
    const res = await this.db
      .prepare(
        "SELECT subject, COUNT(*) as count FROM drive_files WHERE module_code = ? AND section = 'week' AND week_num = ? GROUP BY subject ORDER BY subject ASC"
      )
      .bind(moduleCode, weekNum)
      .all<{ subject: string; count: number }>();
    return res.results || [];
  }

  async listDriveKindsForWeekSubject(
    moduleCode: string,
    weekNum: number,
    subject: string
  ): Promise<Array<{ kind: string; count: number }>> {
    const res = await this.db
      .prepare(
        `SELECT kind, COUNT(*) as count FROM drive_files
         WHERE module_code = ? AND section = 'week' AND week_num = ? AND subject = ?
         GROUP BY kind
         ORDER BY CASE kind WHEN 'lecture' THEN 1 WHEN 'sgd' THEN 2 WHEN 'practical' THEN 3 ELSE 4 END`
      )
      .bind(moduleCode, weekNum, subject)
      .all<{ kind: string; count: number }>();
    return res.results || [];
  }

  async listDriveFilesForWeekSubjectKind(
    moduleCode: string,
    weekNum: number,
    subject: string,
    kind: string
  ): Promise<DriveFileRecord[]> {
    const res = await this.db
      .prepare(
        "SELECT * FROM drive_files WHERE module_code = ? AND section = 'week' AND week_num = ? AND subject = ? AND kind = ? ORDER BY title ASC"
      )
      .bind(moduleCode, weekNum, subject, kind)
      .all<DriveFileRecord>();
    return res.results || [];
  }

  async listDriveFormativeFiles(moduleCode = 'CVS'): Promise<DriveFileRecord[]> {
    const res = await this.db
      .prepare("SELECT * FROM drive_files WHERE module_code = ? AND section = 'formative' ORDER BY title ASC")
      .bind(moduleCode)
      .all<DriveFileRecord>();
    return res.results || [];
  }

  async listDrivePracticalSubjects(moduleCode = 'CVS'): Promise<Array<{ subject: string; count: number }>> {
    const res = await this.db
      .prepare(
        "SELECT subject, COUNT(*) as count FROM drive_files WHERE module_code = ? AND section = 'practical' GROUP BY subject ORDER BY subject ASC"
      )
      .bind(moduleCode)
      .all<{ subject: string; count: number }>();
    return res.results || [];
  }

  async listDrivePracticalFiles(moduleCode: string, subject: string): Promise<DriveFileRecord[]> {
    const res = await this.db
      .prepare(
        "SELECT * FROM drive_files WHERE module_code = ? AND section = 'practical' AND subject = ? ORDER BY title ASC"
      )
      .bind(moduleCode, subject)
      .all<DriveFileRecord>();
    return res.results || [];
  }

  async getDriveFileById(id: number): Promise<DriveFileRecord | null> {
    return (await this.db.prepare('SELECT * FROM drive_files WHERE id = ?').bind(id).first<DriveFileRecord>()) || null;
  }
}
