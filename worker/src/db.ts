export interface StoredMessage {
  id: number;
  chat_jid: string;
  role: 'user' | 'assistant';
  content: string;
  media_type: string;
  created_at: number;
}

export interface ChatThread {
  id: string;
  chat_jid: string;
  title: string;
  message_count: number;
  is_active: number;
  created_at: number;
  updated_at: number;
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

export interface BroadcastJobRecord {
  id: string;
  kind: string;
  payload_json: string;
  target_filter: string;
  status: string;
  scheduled_for: number;
  cursor_offset: number;
  total_targets: number;
  sent_count: number;
  failed_count: number;
  created_at: number;
  updated_at: number;
}

export interface UserStreakRecord {
  chat_jid: string;
  current_streak: number;
  best_streak: number;
  total_correct: number;
  total_answered: number;
  last_completed_day: string;
  updated_at: number;
}

export interface UserMistakeRecord {
  id: number;
  chat_jid: string;
  question_id: string;
  lecture_source: string;
  subject: string;
  week_num: number;
  resolved: number;
  created_at: number;
}

export type AdminUserSort = 'seen' | 'msgs' | 'stk' | 'std' | 'new' | 'az';

export interface AdminUserRow extends BotUser {
  current_streak: number;
  best_streak: number;
  studied_count: number;
  pending_mistakes: number;
  last_msg_at: number | null;
  user_msgs?: number;
  bot_msgs?: number;
  last_user_msg_at?: number | null;
}

export interface EngagementAnalytics {
  totalUsers: number;
  groupedUsers: number;
  unsetGroupUsers: number;
  new24h: number;
  new7d: number;
  active24h: number;
  active7d: number;
  dormant7d: number;
  stickinessPct: number;
  totalMessages: number;
  userMsgs24h: number;
  userMsgsPrev24h: number;
  userMsgs7d: number;
  voiceMsgs7d: number;
  dailyMsgs7d: Array<{ day: string; msgs: number }>;
  streakUsers: number;
  totalQuizAnswered: number;
  totalQuizCorrect: number;
  topStreaks: Array<{ first_name: string; group_number: number | null; current_streak: number; best_streak: number }>;
  studiedChecksTotal: number;
  studiedUniqueUsers: number;
  topStudiedLectures: Array<{ title: string; subject: string; cnt: number }>;
  activeMistakesTotal: number;
  resolvedMistakesTotal: number;
  hardestSubjects: Array<{ subject: string; cnt: number }>;
  allGroups: Array<{ group_number: number; users: number; active7d: number; msgs: number }>;
  topGroups: Array<{ group_number: number; users: number; msgs: number }>;
  peakHours: Array<{ hour: number; msgs: number }>;
  recentBroadcasts: Array<{ id: string; kind: string; status: string; sent_count: number; total_targets: number; failed_count: number; updated_at: number }>;
  aiTurns24h: number;
  aiErrors24h: number;
  avgLatencyMs24h: number;
  topModels24h: Array<{ model: string; cnt: number }>;
}

export interface McqBankRecord {
  id: string;
  module_code: string;
  week_num: number;
  subject: string;
  lecture_title: string;
  drive_file_id: number;
  difficulty: number;
  question: string;
  opt_a: string;
  opt_b: string;
  opt_c: string;
  opt_d: string;
  opt_e: string;
  correct_idx: number;
  explanation: string;
  times_shown: number;
  times_correct: number;
}

export interface UserGamificationRecord {
  chat_jid: string;
  xp: number;
  level: number;
  current_streak: number;
  best_streak: number;
  freeze_shields: number;
  total_correct: number;
  total_answered: number;
  combo_best: number;
  daily_xp: number;
  daily_xp_day: string;
  daily_quests_mask: number;
  daily_quests_day: string;
  last_completed_day: string;
  last_freeze_day: string;
  last_chest_day: string;
  chests_opened: number;
  shields_used: number;
  updated_at: number;
  shieldJustSaved?: boolean;
  pendingAutoFreeze?: boolean;
}

export interface UserSrsCardRecord {
  chat_jid: string;
  question_id: string;
  subject: string;
  week_num: number;
  lecture_source: string;
  interval_days: number;
  ease_factor: number;
  reps: number;
  lapses: number;
  next_review_at: number;
  last_result: number;
  updated_at: number;
}

export interface UiEventFeedItem {
  chat_jid: string;
  first_name: string;
  group_number: number | null;
  event_type: string;
  event_key: string;
  event_detail: string;
  created_at: number;
}

export interface UiEventFeedPage {
  items: UiEventFeedItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DailyAdminDigest {
  dayKey: string;
  totalRegistered: number;
  newToday: number;
  activeToday: number;
  chattedToday: number;
  tappedToday: number;
  active24h: number;
  active7d: number;
  studentMsgsToday: number;
  uiTapsToday: number;
  errors24h: number;
  driveFilesCount: number;
  topPdfsToday: Array<{ title: string; count: number }>;
  topStudentsToday: Array<{ chat_jid: string; first_name: string; group_number: number | null; msgs: number; taps: number }>;
  broadcastsToday: Array<{ id: string; kind: string; status: string; sent: number; total: number; failed: number }>;
  checkinsSentToday: number;
}

export interface MidnightCheckupReport {
  dayKey: string;
  active24h: number;
  active7d: number;
  studentMsgs24h: number;
  uiTaps24h: number;
  errors: Array<{ id: number; chat_jid: string; bot_kind: string; error_detail: string; user_text: string }>;
  slowTurns: Array<{ id: number; chat_jid: string; bot_kind: string; latency_ms: number; user_text: string }>;
  emptyOrTimeoutReplies: Array<{ id: number; chat_jid: string; bot_kind: string; user_text: string; assistant_text: string }>;
  studentComplaints: Array<{ chat_jid: string; first_name: string; group_number: number | null; text: string }>;
  failedBroadcasts: Array<{ id: string; kind: string; sent: number; failed: number; total: number }>;
  badUserNames: Array<{ chat_jid: string; first_name: string }>;
  lowAccuracyMcqs: Array<{ id: string; subject: string; times_shown: number; times_correct: number }>;
  stuckIndexPdfs: Array<{ driveFileId: string; fails: number }>;
  totalIssues: number;
}

export interface UiEventSummary {
  totalCmds: number;
  uniqueCmdUsers: number;
  totalTaps: number;
  uniqueTapUsers: number;
  activeUiUsersTotal: number;
  topCmds: Array<{ key: string; cnt: number; users: number }>;
  topTaps: Array<{ key: string; cnt: number; users: number }>;
  topItems: Array<{ event_key: string; event_detail: string; cnt: number; users: number }>;
  topActiveUsers: Array<{
    chat_jid: string;
    first_name: string;
    group_number: number | null;
    cmds: number;
    taps: number;
    last_at: number;
  }>;
  recentFeed: UiEventFeedItem[];
}

export interface UserUiActivity {
  totalCmds: number;
  totalTaps: number;
  topActions: Array<{ key: string; cnt: number }>;
  recent: Array<{ event_type: string; event_key: string; event_detail: string; created_at: number }>;
}

export interface HabitAnalyticsReport {
  activeValidStreaks: number;
  playedToday: number;
  played7d: number;
  quietModeUsers: number;
  avgStreak: number;
  topStreak: number;
  totalXpAll: number;
  totalAnswered: number;
  totalCorrect: number;
  accuracyPct: number;
  chestsOpened: number;
  shieldsUsed: number;
  dueSrsTotal: number;
  pollSentToday: number;
  pollAnsweredToday: number;
  pollCorrectToday: number;
  topPlayers: Array<{
    first_name: string;
    chat_jid: string;
    group_number: number | null;
    current_streak: number;
    best_streak: number;
    xp: number;
    studied_count: number;
    total_correct: number;
    total_answered: number;
  }>;
  hardestMcqs: Array<{
    id: string;
    subject: string;
    week_num: number;
    lecture_title: string;
    times_shown: number;
    times_correct: number;
    accuracyPct: number;
  }>;
  groupCup: Array<{
    group_number: number;
    players: number;
    totalXp: number;
    topStreak: number;
    totalCorrect: number;
  }>;
  uiEvents?: UiEventSummary;
}

export interface LectureAudioRecord {
  drive_file_id: number;
  title: string;
  performer: string;
  duration_sec: number;
  file_id: string;
  caption: string;
  created_at: number;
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
  url?: string;
}

export interface LectureVideoRecord {
  id: number;
  module_code: string;
  subject: string;
  week_label: string;
  lecture_title: string;
  match_keywords: string;
  channel_name: string;
  tier: string;
  video_title: string;
  video_url: string;
  duration: string;
  timestamp_hint: string;
  playlist_title: string;
  is_playlist_fallback: number;
  created_at: number;
}

export interface ExtraMaterialRecord {
  id: number;
  category: string;
  subcategory: string;
  title: string;
  description: string;
  url: string;
  source_tag: string;
  module_code: string;
  created_at: number;
}

export interface SlideSearchHit {
  lecture_id: string;
  drive_file_id: number | null;
  title: string;
  subject: string;
  snippet: string;
}

export interface GlobalSearchResult {
  files: DriveFileRecord[];
  videos: LectureVideoRecord[];
  playlists: StudyPlaylist[];
  materials: ExtraMaterialRecord[];
  slides?: SlideSearchHit[];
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
  tg_file_id?: string;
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

const MEDICAL_PLURAL_STEMS: Record<string, string> = {
  urtis: 'urti',
  lrtis: 'lrti',
  muscles: 'muscle',
  lungs: 'lung',
  diseases: 'disease',
  infections: 'infection',
  tumors: 'tumor',
  sinuses: 'sinus',
  bronchi: 'bronchus',
  alveoli: 'alveolus',
  volumes: 'volume',
  pressures: 'pressure',
  shuttles: 'shuttle',
  functions: 'function',
};

const MEDICAL_TYPOS: Record<string, string> = {
  respiratoty: 'respiratory',
  respiratoy: 'respiratory',
  bronchiactesis: 'bronchiectasis',
};

const MEDICAL_KEEP_SHORT = new Set(['tb', 'ph']);

const ACRONYM_EXPANSIONS: Record<string, string[]> = {
  urti: ['upper', 'respiratory', 'tract', 'infection'],
  lrti: ['lower', 'respiratory', 'tract', 'infection'],
  tb: ['tuberculosis'],
  pdh: ['pyruvate', 'dehydrogenase'],
  tca: ['tricarboxylic', 'citric', 'acid', 'cycle'],
  etc: ['electron', 'transport', 'chain'],
};

function normalizeMedicalTokens(text: string): string[] {
  const raw = text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .split(/\s+/)
    .map((t) => {
      let w = MEDICAL_TYPOS[t.trim()] || t.trim();
      w = MEDICAL_PLURAL_STEMS[w] || w;
      if (w.length >= 5 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) {
        w = w.slice(0, -1);
      }
      return w;
    })
    .filter((t) => (t.length >= 3 || MEDICAL_KEEP_SHORT.has(t)) && !MATCH_STOPWORDS.has(t));

  const out = new Set<string>(raw);
  for (const w of raw) {
    const exp = ACRONYM_EXPANSIONS[w];
    if (exp) exp.forEach((e) => out.add(e));
  }
  const joined = raw.join(' ');
  for (const [acro, words] of Object.entries(ACRONYM_EXPANSIONS)) {
    if (words.every((w) => out.has(w)) || (words.length >= 3 && words.slice(0, 3).every((w) => joined.includes(w)))) {
      out.add(acro);
    }
  }
  return Array.from(out);
}

function extractMatchTokens(text: string): string[] {
  return normalizeMedicalTokens(text);
}

function normalizeForSubstr(text: string): string {
  return text
    .toLowerCase()
    .replace(/\brespiratoty\b/g, 'respiratory')
    .replace(/\bbronchiactesis\b/g, 'bronchiectasis')
    .replace(/\burtis\b/g, 'urti')
    .replace(/\blrtis\b/g, 'lrti')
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

const KNOWN_SUBJECTS = new Set([
  'anatomy',
  'biochemistry',
  'clinical',
  'community',
  'embryology',
  'histology',
  'microbiology',
  'parasitology',
  'pathology',
  'pharmacology',
  'physiology',
  'radiology',
]);

const COURSE_MATCH_STOPWORDS = new Set([
  'the',
  'and',
  'of',
  'in',
  'to',
  'for',
  'with',
  'part',
  'presentation',
  'flipped',
  'module',
  'respiratory',
  'system',
  'tract',
  'disease',
  'diseases',
  'infection',
  'infections',
  'drug',
  'therapy',
  'treatment',
  'lecture',
  'session',
  'extras',
  'revisit',
  'from',
  'fpt',
  'final',
  'mrs',
  '215',
  '2026',
  'pulmonary',
  'lung',
  'function',
  'non',
  'breathing',
  'transport',
]);

export function normalizeModuleCode(raw?: string): 'RS' | 'CVS' {
  const s = String(raw || '').trim().toUpperCase();
  if (/\bCVS\b|CARDIO|قلب/i.test(s)) return 'CVS';
  return 'RS';
}

function normalizeCourseTokens(raw: string): { tokens: Set<string>; parts: string[] } {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/([a-z])(\d)/gi, '$1 $2')
    .replace(/\b(?:week|w)\s*\d+\b/gi, ' ')
    .replace(/^\s*\d+(?:\s*&\s*\d+)?\s*[-–.)]\s*/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  const parts = Array.from(new Set(cleaned.match(/\b([1-9])\b/g) || []));
  const tokens = new Set<string>();
  const rawWords = cleaned
    .split(/\s+/)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  for (const w of rawWords) {
    if (w.length >= 2 && !/^\d+$/.test(w) && !COURSE_MATCH_STOPWORDS.has(w)) {
      tokens.add(w);
    }
  }
  if (/\b(?:tb|tuberculosis)\b/.test(cleaned)) {
    tokens.add('tb');
    tokens.add('tuberculosis');
  }
  if (/\burtis?\b/.test(cleaned) || /\bupper\s+respiratory\b/.test(cleaned)) {
    tokens.add('urti');
    tokens.add('upper');
  }
  if (/\blrtis?\b/.test(cleaned) || /\blower\s+respiratory\b/.test(cleaned)) {
    tokens.add('lrti');
    tokens.add('lower');
  }
  if (/\betc\b/.test(cleaned) || /\belectron\s+transport\s+chain\b/.test(cleaned)) {
    tokens.add('etc');
    tokens.add('electron');
  }
  if (/\bpdh\b/.test(cleaned) || /\bpyruvate\s+dehydrogenase\b/.test(cleaned)) {
    tokens.add('pdh');
    tokens.add('pyruvate');
  }
  if (/\bcopd\b/.test(cleaned) || /\bobstructive\b/.test(cleaned)) {
    tokens.add('copd');
    tokens.add('obstructive');
  }
  if (/\b(?:whooping|pertussis)\b/.test(cleaned)) {
    tokens.add('whooping');
    tokens.add('pertussis');
  }
  return { tokens, parts };
}

export function matchTimetableCourseToDriveFile(
  course: string,
  file: Pick<DriveFileRecord, 'subject' | 'title'>
): boolean {
  const cStr = String(course || '').trim();
  if (!cStr) return false;
  let topic = cStr;
  const subjMatch = cStr.match(/^([A-Za-z]+)\s*(?:—|–|-)\s+(.+)$/);
  if (subjMatch) {
    const lead = subjMatch[1].trim().toLowerCase();
    if (KNOWN_SUBJECTS.has(lead)) {
      if (!(file.subject || '').toLowerCase().includes(lead)) return false;
      topic = subjMatch[2].trim();
    }
  }
  const cNorm = normalizeCourseTokens(topic);
  const fNorm = normalizeCourseTokens(file.title || '');
  if (cNorm.tokens.size === 0 || fNorm.tokens.size === 0) return false;
  if (cNorm.parts.length > 0 && fNorm.parts.length > 0 && !cNorm.parts.some((p) => fNorm.parts.includes(p))) {
    return false;
  }
  const shared: string[] = [];
  for (const t of cNorm.tokens) {
    if (fNorm.tokens.has(t)) shared.push(t);
  }
  if (shared.length >= 2) return true;
  if (shared.length === 1) {
    const tok = shared[0];
    const minSize = Math.min(cNorm.tokens.size, fNorm.tokens.size);
    const distinctive =
      tok.length >= 4 || ['tb', 'urti', 'urtis', 'lrti', 'lrtis', 'etc', 'pdh', 'copd'].includes(tok);
    return distinctive && shared.length / minSize >= 0.5;
  }
  return false;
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

  async getRecentUserMessages(chatJid: string, limit = 3): Promise<StoredMessage[]> {
    const res = await this.db
      .prepare("SELECT id, chat_jid, role, content, media_type, created_at FROM messages WHERE chat_jid = ? AND role = 'user' ORDER BY id DESC LIMIT ?")
      .bind(chatJid, limit)
      .all<StoredMessage>();
    return (res.results || []).slice().reverse();
  }

  async archiveAndClearMessages(chatJid: string): Promise<{ archivedCount: number; batchId: string }> {
    const res = await this.startNewChatThread(chatJid);
    return { archivedCount: res.archivedCount, batchId: res.previousThreadId };
  }

  private shortThreadDate(ms: number): string {
    try {
      return new Date(ms).toLocaleDateString('en-US', {
        timeZone: 'Africa/Cairo',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return new Date(ms).toISOString().slice(5, 10);
    }
  }

  private deriveThreadTitle(messages: StoredMessage[], fallbackMs: number): string {
    const firstUser = messages.find((m) => m.role === 'user' && m.content.trim().length > 0);
    if (!firstUser) return `Chat · ${this.shortThreadDate(fallbackMs)}`;
    const clean = firstUser.content
      .replace(/\[User voice note[^\]]*\]:\s*/i, '')
      .replace(/\[Replying to:[^\]]*\]\s*/i, '')
      .replace(/["“”\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return `Chat · ${this.shortThreadDate(fallbackMs)}`;
    return clean.length > 30 ? `${clean.slice(0, 29).trim()}…` : clean;
  }

  async ensureActiveThread(chatJid: string): Promise<ChatThread> {
    const now = Date.now();
    // Auto-discover any legacy archived batches not yet indexed in chat_threads
    const orphanBatches = (
      await this.db
        .prepare(`
          SELECT a.archive_batch AS id, COUNT(*) AS cnt, MIN(a.created_at) AS min_ts, MAX(a.created_at) AS max_ts
          FROM archived_messages a
          LEFT JOIN chat_threads t ON t.id = a.archive_batch AND t.chat_jid = a.chat_jid
          WHERE a.chat_jid = ? AND t.id IS NULL
          GROUP BY a.archive_batch
        `)
        .bind(chatJid)
        .all<{ id: string; cnt: number; min_ts: number; max_ts: number }>()
    ).results || [];

    for (const ob of orphanBatches) {
      const sampleRows = (
        await this.db
          .prepare('SELECT id, chat_jid, role, content, media_type, created_at FROM archived_messages WHERE chat_jid = ? AND archive_batch = ? ORDER BY id ASC LIMIT 8')
          .bind(chatJid, ob.id)
          .all<StoredMessage>()
      ).results || [];
      const title = this.deriveThreadTitle(sampleRows, ob.min_ts || now);
      await this.db
        .prepare(`
          INSERT OR IGNORE INTO chat_threads (id, chat_jid, title, message_count, is_active, created_at, updated_at)
          VALUES (?, ?, ?, ?, 0, ?, ?)
        `)
        .bind(ob.id, chatJid, title, Number(ob.cnt || 0), Number(ob.min_ts || now), Number(ob.max_ts || now))
        .run();
    }

    const active = await this.db
      .prepare('SELECT * FROM chat_threads WHERE chat_jid = ? AND is_active = 1 ORDER BY updated_at DESC LIMIT 1')
      .bind(chatJid)
      .first<ChatThread>();
    if (active) return active;

    const cntRow = await this.db
      .prepare('SELECT COUNT(*) AS cnt, MIN(created_at) AS min_ts, MAX(created_at) AS max_ts FROM messages WHERE chat_jid = ?')
      .bind(chatJid)
      .first<{ cnt: number; min_ts: number | null; max_ts: number | null }>();
    const liveCnt = Number(cntRow?.cnt || 0);
    const id = `t_${now.toString(36)}`;
    const liveRows = liveCnt > 0 ? await this.getRecentMessages(chatJid, 12) : [];
    const title = liveCnt > 0 ? this.deriveThreadTitle(liveRows, cntRow?.min_ts || now) : `Current Chat · ${this.shortThreadDate(now)}`;
    const createdAt = Number(cntRow?.min_ts || now);
    const updatedAt = Number(cntRow?.max_ts || now);
    await this.db
      .prepare(`
        INSERT INTO chat_threads (id, chat_jid, title, message_count, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, 1, ?, ?)
      `)
      .bind(id, chatJid, title, liveCnt, createdAt, updatedAt)
      .run();
    return { id, chat_jid: chatJid, title, message_count: liveCnt, is_active: 1, created_at: createdAt, updated_at: updatedAt };
  }

  async listChatThreads(chatJid: string): Promise<ChatThread[]> {
    const active = await this.ensureActiveThread(chatJid);
    const cntRow = await this.db
      .prepare('SELECT COUNT(*) AS cnt, MAX(created_at) AS max_ts FROM messages WHERE chat_jid = ?')
      .bind(chatJid)
      .first<{ cnt: number; max_ts: number | null }>();
    const liveCnt = Number(cntRow?.cnt || 0);
    let nextTitle = active.title;
    if (liveCnt > 0 && /^(?:Current Chat|New Chat)\b/i.test(active.title)) {
      const firstRows = (
        await this.db
          .prepare('SELECT id, chat_jid, role, content, media_type, created_at FROM messages WHERE chat_jid = ? ORDER BY id ASC LIMIT 8')
          .bind(chatJid)
          .all<StoredMessage>()
      ).results || [];
      nextTitle = this.deriveThreadTitle(firstRows, active.created_at);
    }
    await this.db
      .prepare('UPDATE chat_threads SET title = ?, message_count = ?, updated_at = ? WHERE id = ? AND chat_jid = ?')
      .bind(nextTitle, liveCnt, Number(cntRow?.max_ts || active.updated_at), active.id, chatJid)
      .run();

    const rows = (
      await this.db
        .prepare('SELECT * FROM chat_threads WHERE chat_jid = ? ORDER BY is_active DESC, updated_at DESC LIMIT 20')
        .bind(chatJid)
        .all<ChatThread>()
    ).results || [];
    return rows;
  }

  async startNewChatThread(
    chatJid: string,
    customTitle?: string
  ): Promise<{ archivedCount: number; previousThreadId: string; newThread: ChatThread }> {
    const now = Date.now();
    const active = await this.ensureActiveThread(chatJid);
    const cntRow = await this.db
      .prepare('SELECT COUNT(*) AS cnt, MAX(created_at) AS max_ts FROM messages WHERE chat_jid = ?')
      .bind(chatJid)
      .first<{ cnt: number; max_ts: number | null }>();
    const archivedCount = Number(cntRow?.cnt || 0);

    if (archivedCount > 0) {
      let prevTitle = active.title;
      if (/^(?:Current Chat|New Chat)\b/i.test(prevTitle)) {
        const firstRows = (
          await this.db
            .prepare('SELECT id, chat_jid, role, content, media_type, created_at FROM messages WHERE chat_jid = ? ORDER BY id ASC LIMIT 8')
            .bind(chatJid)
            .all<StoredMessage>()
        ).results || [];
        prevTitle = this.deriveThreadTitle(firstRows, active.created_at);
      }
      await this.db
        .prepare('DELETE FROM archived_messages WHERE chat_jid = ? AND archive_batch = ?')
        .bind(chatJid, active.id)
        .run();
      await this.db
        .prepare(`
          INSERT INTO archived_messages (archive_batch, original_id, chat_jid, role, content, media_type, created_at, archived_at)
          SELECT ?, id, chat_jid, role, content, media_type, created_at, ?
          FROM messages WHERE chat_jid = ? ORDER BY id ASC
        `)
        .bind(active.id, now, chatJid)
        .run();
      await this.db.prepare('DELETE FROM messages WHERE chat_jid = ?').bind(chatJid).run();
      await this.db
        .prepare('UPDATE chat_threads SET title = ?, message_count = ?, is_active = 0, updated_at = ? WHERE id = ? AND chat_jid = ?')
        .bind(prevTitle, archivedCount, Number(cntRow?.max_ts || now), active.id, chatJid)
        .run();

      const newId = `t_${now.toString(36)}`;
      const cleanTitle = (customTitle || '').trim() || `New Chat · ${this.shortThreadDate(now)}`;
      await this.db
        .prepare(`
          INSERT INTO chat_threads (id, chat_jid, title, message_count, is_active, created_at, updated_at)
          VALUES (?, ?, ?, 0, 1, ?, ?)
        `)
        .bind(newId, chatJid, cleanTitle, now, now)
        .run();
      return {
        archivedCount,
        previousThreadId: active.id,
        newThread: { id: newId, chat_jid: chatJid, title: cleanTitle, message_count: 0, is_active: 1, created_at: now, updated_at: now },
      };
    }

    const updatedTitle = (customTitle || '').trim() || active.title;
    await this.db
      .prepare('UPDATE chat_threads SET title = ?, message_count = 0, is_active = 1, updated_at = ? WHERE id = ? AND chat_jid = ?')
      .bind(updatedTitle, now, active.id, chatJid)
      .run();
    return {
      archivedCount: 0,
      previousThreadId: active.id,
      newThread: { ...active, title: updatedTitle, message_count: 0, is_active: 1, updated_at: now },
    };
  }

  async switchChatThread(
    chatJid: string,
    targetThreadId: string
  ): Promise<{
    ok: boolean;
    alreadyActive?: boolean;
    targetTitle: string;
    restoredCount: number;
    savedPrevCount: number;
    preview: StoredMessage[];
  }> {
    const now = Date.now();
    const active = await this.ensureActiveThread(chatJid);
    const target = await this.db
      .prepare('SELECT * FROM chat_threads WHERE id = ? AND chat_jid = ?')
      .bind(targetThreadId, chatJid)
      .first<ChatThread>();
    if (!target) {
      return { ok: false, targetTitle: '', restoredCount: 0, savedPrevCount: 0, preview: [] };
    }
    if (active.id === target.id) {
      const preview = await this.getRecentMessages(chatJid, 3);
      return { ok: true, alreadyActive: true, targetTitle: target.title, restoredCount: preview.length, savedPrevCount: 0, preview };
    }

    const prevCntRow = await this.db
      .prepare('SELECT COUNT(*) AS cnt, MAX(created_at) AS max_ts FROM messages WHERE chat_jid = ?')
      .bind(chatJid)
      .first<{ cnt: number; max_ts: number | null }>();
    const savedPrevCount = Number(prevCntRow?.cnt || 0);

    if (savedPrevCount > 0) {
      let prevTitle = active.title;
      if (/^(?:Current Chat|New Chat)\b/i.test(prevTitle)) {
        const firstRows = (
          await this.db
            .prepare('SELECT id, chat_jid, role, content, media_type, created_at FROM messages WHERE chat_jid = ? ORDER BY id ASC LIMIT 8')
            .bind(chatJid)
            .all<StoredMessage>()
        ).results || [];
        prevTitle = this.deriveThreadTitle(firstRows, active.created_at);
      }
      await this.db
        .prepare('DELETE FROM archived_messages WHERE chat_jid = ? AND archive_batch = ?')
        .bind(chatJid, active.id)
        .run();
      await this.db
        .prepare(`
          INSERT INTO archived_messages (archive_batch, original_id, chat_jid, role, content, media_type, created_at, archived_at)
          SELECT ?, id, chat_jid, role, content, media_type, created_at, ?
          FROM messages WHERE chat_jid = ? ORDER BY id ASC
        `)
        .bind(active.id, now, chatJid)
        .run();
      await this.db.prepare('DELETE FROM messages WHERE chat_jid = ?').bind(chatJid).run();
      await this.db
        .prepare('UPDATE chat_threads SET title = ?, message_count = ?, is_active = 0, updated_at = ? WHERE id = ? AND chat_jid = ?')
        .bind(prevTitle, savedPrevCount, Number(prevCntRow?.max_ts || now), active.id, chatJid)
        .run();
    } else {
      // Drop empty unused active thread so switcher stays clean
      await this.db.prepare('DELETE FROM chat_threads WHERE id = ? AND chat_jid = ?').bind(active.id, chatJid).run();
    }

    const restCntRow = await this.db
      .prepare('SELECT COUNT(*) AS cnt FROM archived_messages WHERE chat_jid = ? AND archive_batch = ?')
      .bind(chatJid, target.id)
      .first<{ cnt: number }>();
    const restoredCount = Number(restCntRow?.cnt || 0);
    if (restoredCount > 0) {
      await this.db
        .prepare(`
          INSERT INTO messages (chat_jid, role, content, media_type, created_at)
          SELECT chat_jid, role, content, media_type, created_at
          FROM archived_messages WHERE chat_jid = ? AND archive_batch = ? ORDER BY id ASC
        `)
        .bind(chatJid, target.id)
        .run();
      await this.db
        .prepare('DELETE FROM archived_messages WHERE chat_jid = ? AND archive_batch = ?')
        .bind(chatJid, target.id)
        .run();
    }

    await this.db
      .prepare('UPDATE chat_threads SET is_active = 1, message_count = ?, updated_at = ? WHERE id = ? AND chat_jid = ?')
      .bind(restoredCount, now, target.id, chatJid)
      .run();

    const preview = await this.getRecentMessages(chatJid, 3);
    return { ok: true, targetTitle: target.title, restoredCount, savedPrevCount, preview };
  }

  async renameChatThread(chatJid: string, threadId: string, title: string): Promise<boolean> {
    const clean = title.trim().slice(0, 48);
    if (!clean) return false;
    const res = await this.db
      .prepare('UPDATE chat_threads SET title = ? WHERE id = ? AND chat_jid = ?')
      .bind(clean, threadId, chatJid)
      .run();
    return Number(res.meta.changes || 0) > 0;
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

  async deleteFactById(id: number, chatJid: string): Promise<boolean> {
    const res = await this.db
      .prepare('DELETE FROM user_facts WHERE id = ? AND chat_jid = ?')
      .bind(id, chatJid)
      .run();
    return Number(res.meta.changes || 0) > 0;
  }

  async deleteCallbackById(id: number, chatJid: string): Promise<boolean> {
    const res = await this.db
      .prepare('DELETE FROM callbacks WHERE id = ? AND chat_jid = ?')
      .bind(id, chatJid)
      .run();
    return Number(res.meta.changes || 0) > 0;
  }

  async clearUserMemory(chatJid: string): Promise<void> {
    await Promise.all([
      this.db.prepare('DELETE FROM user_facts WHERE chat_jid = ?').bind(chatJid).run(),
      this.db.prepare('DELETE FROM callbacks WHERE chat_jid = ?').bind(chatJid).run(),
    ]);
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
    for (const tbl of [
      'bot_users',
      'messages',
      'user_facts',
      'callbacks',
      'pending_approvals',
      'scheduled_jobs',
      'user_streaks',
      'user_mistakes',
      'user_lecture_progress',
      'user_gamification',
      'user_srs_cards',
      'evening_poll_sent',
    ]) {
      const res = await this.db.prepare(`DELETE FROM ${tbl} WHERE chat_jid = ?`).bind(chatJid).run();
      total += Number(res.meta.changes || 0);
    }
    for (const key of [
      `onboard_state:${chatJid}`,
      `model_queue:${chatJid}`,
      `preferred_model:${chatJid}`,
      `model_tag:${chatJid}`,
      `habit_quiz_state:${chatJid}`,
      `ai_mode:${chatJid}`,
      `auc_day:${chatJid}`,
      `checkins_muted:${chatJid}`,
      `pending_input:${chatJid}`,
    ]) {
      await this.db.prepare('DELETE FROM bot_settings WHERE key = ?').bind(key).run();
    }
    return total;
  }

  async getUserGroup(chatJid: string): Promise<number | null> {
    const row = await this.db.prepare('SELECT group_number FROM bot_users WHERE chat_jid = ?').bind(chatJid).first<{ group_number: number | null }>();
    return row?.group_number != null ? Number(row.group_number) : null;
  }

  async listUsers(limit = 500): Promise<BotUser[]> {
    return (await this.db.prepare('SELECT * FROM bot_users ORDER BY last_seen_at DESC LIMIT ?').bind(limit).all<BotUser>()).results || [];
  }

  async listUsersFiltered(opts?: {
    groupNumber?: number;
    search?: string;
    activeOnly?: boolean;
    limit?: number;
  }): Promise<BotUser[]> {
    const limit = Math.min(1000, Math.max(1, Math.trunc(opts?.limit ?? 500)));
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (opts?.groupNumber && opts.groupNumber >= 1 && opts.groupNumber <= 14) {
      clauses.push('u.group_number = ?');
      params.push(Math.trunc(opts.groupNumber));
    }
    if (opts?.search?.trim()) {
      const pat = `%${opts.search.trim().toLowerCase()}%`;
      clauses.push('(LOWER(u.first_name) LIKE ? OR LOWER(u.username) LIKE ? OR LOWER(u.chat_jid) LIKE ?)');
      params.push(pat, pat, pat);
    }

    if (opts?.activeOnly) {
      clauses.push("u.chat_jid LIKE 'tg:%'");
      const where = `WHERE ${clauses.join(' AND ')}`;
      const sql = `
        SELECT u.*
        FROM bot_users u
        INNER JOIN (
          SELECT chat_jid, MAX(created_at) AS last_msg_at, COUNT(*) AS stored_msgs
          FROM messages
          GROUP BY chat_jid
        ) m ON m.chat_jid = u.chat_jid
        ${where}
        ORDER BY m.last_msg_at DESC
        LIMIT ?
      `;
      params.push(limit);
      return (await this.db.prepare(sql).bind(...params).all<BotUser>()).results || [];
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const sql = `SELECT u.* FROM bot_users u ${where} ORDER BY u.last_seen_at DESC LIMIT ?`;
    params.push(limit);
    return (await this.db.prepare(sql).bind(...params).all<BotUser>()).results || [];
  }

  async createBroadcastJob(job: {
    id: string;
    kind: string;
    payload_json: string;
    target_filter?: string;
    scheduled_for?: number;
    total_targets?: number;
  }): Promise<void> {
    const now = Date.now();
    await this.db
      .prepare(
        `INSERT INTO broadcast_jobs (id, kind, payload_json, target_filter, status, scheduled_for, cursor_offset, total_targets, sent_count, failed_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'scheduled', ?, 0, ?, 0, 0, ?, ?)`
      )
      .bind(
        job.id,
        job.kind,
        job.payload_json,
        job.target_filter || 'all',
        job.scheduled_for ?? now,
        job.total_targets ?? 0,
        now,
        now
      )
      .run();
  }

  async getDueBroadcastJobs(nowMs: number): Promise<BroadcastJobRecord[]> {
    const res = await this.db
      .prepare(
        `SELECT * FROM broadcast_jobs
         WHERE status IN ('scheduled', 'running') AND scheduled_for <= ?
         ORDER BY scheduled_for ASC, created_at ASC
         LIMIT 5`
      )
      .bind(nowMs)
      .all<BroadcastJobRecord>();
    return res.results || [];
  }

  async advanceBroadcastJob(
    id: string,
    patch: { status: string; cursor_offset: number; total_targets?: number; sent_count: number; failed_count: number }
  ): Promise<void> {
    const now = Date.now();
    await this.db
      .prepare(
        `UPDATE broadcast_jobs
         SET status = ?, cursor_offset = ?, total_targets = COALESCE(?, total_targets), sent_count = ?, failed_count = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(patch.status, patch.cursor_offset, patch.total_targets ?? null, patch.sent_count, patch.failed_count, now, id)
      .run();
  }

  async listBroadcastJobs(limit = 10): Promise<BroadcastJobRecord[]> {
    return (
      (await this.db.prepare('SELECT * FROM broadcast_jobs ORDER BY created_at DESC LIMIT ?').bind(limit).all<BroadcastJobRecord>())
        .results || []
    );
  }

  async cancelBroadcastJob(id: string): Promise<boolean> {
    const res = await this.db
      .prepare("UPDATE broadcast_jobs SET status = 'cancelled', updated_at = ? WHERE id = ? AND status IN ('scheduled', 'running')")
      .bind(Date.now(), id)
      .run();
    return Number(res.meta.changes || 0) > 0;
  }

  async cancelAllActiveBroadcastJobs(): Promise<string[]> {
    const rows = (
      await this.db
        .prepare("SELECT id FROM broadcast_jobs WHERE status IN ('scheduled', 'running') ORDER BY scheduled_for ASC")
        .all<{ id: string }>()
    ).results || [];
    if (!rows.length) return [];
    await this.db
      .prepare("UPDATE broadcast_jobs SET status = 'cancelled', updated_at = ? WHERE status IN ('scheduled', 'running')")
      .bind(Date.now())
      .run();
    return rows.map((r) => r.id);
  }

  async listBroadcastRecipients(
    offset: number,
    limit: number,
    filter: string = 'all'
  ): Promise<{ users: BotUser[]; total: number }> {
    const normFilter = String(filter || 'all').trim();
    if (normFilter === 'ungrouped') {
      const [cntRow, res] = await Promise.all([
        this.db
          .prepare(
            `SELECT COUNT(*) AS c FROM bot_users u
             LEFT JOIN bot_settings mom ON mom.key = ('mom_schedule_mode:' || u.chat_jid)
             WHERE u.chat_jid LIKE 'tg:%'
               AND u.group_number IS NULL
               AND COALESCE(mom.value, 'off') != 'on'`
          )
          .first<{ c: number }>(),
        this.db
          .prepare(
            `SELECT u.* FROM bot_users u
             LEFT JOIN bot_settings mom ON mom.key = ('mom_schedule_mode:' || u.chat_jid)
             WHERE u.chat_jid LIKE 'tg:%'
               AND u.group_number IS NULL
               AND COALESCE(mom.value, 'off') != 'on'
             ORDER BY u.first_seen_at ASC, u.chat_jid ASC
             LIMIT ? OFFSET ?`
          )
          .bind(limit, offset)
          .all<BotUser>(),
      ]);
      return { users: res.results || [], total: Number(cntRow?.c || 0) };
    }
    const groupMatch = normFilter.match(/^group:(\d{1,2})$/i);
    if (groupMatch) {
      const gNum = Number(groupMatch[1]);
      const [cntRow, res] = await Promise.all([
        this.db
          .prepare(
            `SELECT COUNT(*) AS c FROM bot_users u
             LEFT JOIN bot_settings mom ON mom.key = ('mom_schedule_mode:' || u.chat_jid)
             WHERE u.chat_jid LIKE 'tg:%'
               AND u.group_number = ?
               AND COALESCE(mom.value, 'off') != 'on'`
          )
          .bind(gNum)
          .first<{ c: number }>(),
        this.db
          .prepare(
            `SELECT u.* FROM bot_users u
             LEFT JOIN bot_settings mom ON mom.key = ('mom_schedule_mode:' || u.chat_jid)
             WHERE u.chat_jid LIKE 'tg:%'
               AND u.group_number = ?
               AND COALESCE(mom.value, 'off') != 'on'
             ORDER BY u.first_seen_at ASC, u.chat_jid ASC
             LIMIT ? OFFSET ?`
          )
          .bind(gNum, limit, offset)
          .all<BotUser>(),
      ]);
      return { users: res.results || [], total: Number(cntRow?.c || 0) };
    }
    const aucMatch = normFilter.match(/^auc:(Sunday|Tuesday)$/i);
    if (aucMatch) {
      const aucDay = aucMatch[1].toLowerCase() === 'sunday' ? 'Sunday' : 'Tuesday';
      const [cntRow, res] = await Promise.all([
        this.db
          .prepare(
            `SELECT COUNT(*) AS c FROM bot_users u
             INNER JOIN bot_settings auc ON auc.key = ('auc_day:' || u.chat_jid) AND LOWER(auc.value) = LOWER(?)
             LEFT JOIN bot_settings mom ON mom.key = ('mom_schedule_mode:' || u.chat_jid)
             WHERE u.chat_jid LIKE 'tg:%'
               AND COALESCE(mom.value, 'off') != 'on'`
          )
          .bind(aucDay)
          .first<{ c: number }>(),
        this.db
          .prepare(
            `SELECT u.* FROM bot_users u
             INNER JOIN bot_settings auc ON auc.key = ('auc_day:' || u.chat_jid) AND LOWER(auc.value) = LOWER(?)
             LEFT JOIN bot_settings mom ON mom.key = ('mom_schedule_mode:' || u.chat_jid)
             WHERE u.chat_jid LIKE 'tg:%'
               AND COALESCE(mom.value, 'off') != 'on'
             ORDER BY u.first_seen_at ASC, u.chat_jid ASC
             LIMIT ? OFFSET ?`
          )
          .bind(aucDay, limit, offset)
          .all<BotUser>(),
      ]);
      return { users: res.results || [], total: Number(cntRow?.c || 0) };
    }
    if (normFilter === 'ai_active' || normFilter === 'unmuted') {
      const aiClause = normFilter === 'ai_active' ? "AND COALESCE(ai.value, 'on') != 'off'" : '';
      const [cntRow, res] = await Promise.all([
        this.db
          .prepare(
            `SELECT COUNT(*) AS c FROM bot_users u
             LEFT JOIN bot_settings ai ON ai.key = ('ai_mode:' || u.chat_jid)
             LEFT JOIN bot_settings mu ON mu.key = ('checkins_muted:' || u.chat_jid)
             LEFT JOIN bot_settings mom ON mom.key = ('mom_schedule_mode:' || u.chat_jid)
             WHERE u.chat_jid LIKE 'tg:%'
               ${aiClause}
               AND COALESCE(mu.value, 'off') != 'on'
               AND COALESCE(mom.value, 'off') != 'on'`
          )
          .first<{ c: number }>(),
        this.db
          .prepare(
            `SELECT u.* FROM bot_users u
             LEFT JOIN bot_settings ai ON ai.key = ('ai_mode:' || u.chat_jid)
             LEFT JOIN bot_settings mu ON mu.key = ('checkins_muted:' || u.chat_jid)
             LEFT JOIN bot_settings mom ON mom.key = ('mom_schedule_mode:' || u.chat_jid)
             WHERE u.chat_jid LIKE 'tg:%'
               ${aiClause}
               AND COALESCE(mu.value, 'off') != 'on'
               AND COALESCE(mom.value, 'off') != 'on'
             ORDER BY u.first_seen_at ASC, u.chat_jid ASC
             LIMIT ? OFFSET ?`
          )
          .bind(limit, offset)
          .all<BotUser>(),
      ]);
      return { users: res.results || [], total: Number(cntRow?.c || 0) };
    }

    const [cntRow, res] = await Promise.all([
      this.db
        .prepare(
          `SELECT COUNT(*) AS c FROM bot_users u
           LEFT JOIN bot_settings mom ON mom.key = ('mom_schedule_mode:' || u.chat_jid)
           WHERE u.chat_jid LIKE 'tg:%'
             AND COALESCE(mom.value, 'off') != 'on'`
        )
        .first<{ c: number }>(),
      this.db
        .prepare(
          `SELECT u.* FROM bot_users u
           LEFT JOIN bot_settings mom ON mom.key = ('mom_schedule_mode:' || u.chat_jid)
           WHERE u.chat_jid LIKE 'tg:%'
             AND COALESCE(mom.value, 'off') != 'on'
           ORDER BY u.first_seen_at ASC, u.chat_jid ASC
           LIMIT ? OFFSET ?`
        )
        .bind(limit, offset)
        .all<BotUser>(),
    ]);
    return { users: res.results || [], total: Number(cntRow?.c || 0) };
  }

  async getSetting(key: string): Promise<string | null> {
    const row = await this.db.prepare('SELECT value FROM bot_settings WHERE key = ?').bind(key).first<{ value: string }>();
    return row?.value ?? null;
  }

  async getSettingWithMeta(key: string): Promise<{ value: string; updated_at: number } | null> {
    const row = await this.db
      .prepare('SELECT value, updated_at FROM bot_settings WHERE key = ? LIMIT 1')
      .bind(key)
      .first<{ value: string; updated_at: number }>();
    return row ? { value: row.value, updated_at: Number(row.updated_at || 0) } : null;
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
        (entry.module_name || 'RS').trim(),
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
    module?: string;
  }): Promise<ScheduleEntry[]> {
    const clauses: string[] = [];
    const params: Array<string> = [];

    // Default to the active RS module (+ Semester-1 2027 Final End-of-Module exams) so legacy CVS rows never mix into weeks/schedules
    const moduleFilter = (filter?.module || 'RS').trim();
    if (moduleFilter.toUpperCase() === 'RS') {
      clauses.push(
        "(UPPER(module_name) = 'RS' OR (UPPER(COALESCE(week_label, '')) = 'FINAL' AND session_type = 'exam' AND COALESCE(session_date, exam_date, '') >= '2027-01-01'))"
      );
    } else if (moduleFilter.toLowerCase() !== 'all') {
      clauses.push('UPPER(module_name) = UPPER(?)');
      params.push(moduleFilter);
    }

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
    const moduleName = (meta.module_name || 'RS').trim() || 'RS';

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

  async getLectureChunksByQuery(
    query: string,
    subject?: string,
    moduleName = 'RS'
  ): Promise<{ lecture: LectureRecord; chunks: Array<{ chunk_index: number; content: string }> } | null> {
    const cleanQ = query.trim().toLowerCase();
    if (!cleanQ) return null;
    const clauses: string[] = [];
    const params: string[] = [];
    if (moduleName?.trim() && moduleName.trim().toUpperCase() !== 'ALL') {
      clauses.push("UPPER(COALESCE(module_name, 'RS')) = UPPER(?)");
      params.push(moduleName.trim());
    }
    if (subject?.trim()) {
      clauses.push('LOWER(subject) LIKE LOWER(?)');
      params.push(`%${subject.trim()}%`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const lecs = (
      await this.db.prepare(`SELECT * FROM lectures ${where} ORDER BY created_at DESC LIMIT 200`).bind(...params).all<LectureRecord>()
    ).results || [];
    if (!lecs.length) return null;

    const stop = new Set(['the', 'and', 'for', 'with', 'part', 'lec', 'lecture', 'slide', 'slides', 'rs', 'nasu', 'pdf', 'explain']);
    const toks = cleanQ
      .replace(/[^a-z0-9\u0600-\u06ff]+/gi, ' ')
      .split(/\s+/)
      .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))
      .filter((w) => (w.length >= 2 || /^\d+$/.test(w)) && !stop.has(w));

    let best: LectureRecord | null = null;
    let bestScore = 0;
    for (const l of lecs) {
      const hay = `${l.subject} ${l.lecture_no} ${l.title} ${l.file_name}`.toLowerCase();
      let sc = 0;
      for (const t of toks) {
        if (hay.includes(t)) sc += t.length >= 4 ? 3 : 2;
      }
      if (hay.includes(cleanQ)) sc += 5;
      if (sc > bestScore) {
        bestScore = sc;
        best = l;
      }
    }
    if (!best || bestScore === 0) return null;

    const chunks = (
      await this.db
        .prepare('SELECT chunk_index, content FROM lecture_chunks WHERE lecture_id = ? ORDER BY chunk_index ASC')
        .bind(best.id)
        .all<{ chunk_index: number; content: string }>()
    ).results || [];
    return chunks.length ? { lecture: best, chunks } : null;
  }

  async listIndexedLectureIds(prefix = 'rs_df_'): Promise<Set<string>> {
    const res = await this.db
      .prepare('SELECT id FROM lectures WHERE id LIKE ?')
      .bind(`${prefix}%`)
      .all<{ id: string }>();
    return new Set((res.results || []).map((r) => r.id));
  }

  async searchLectures(
    query: string,
    subject?: string,
    limit = 6,
    resourceType?: string,
    excludeResourceType?: string,
    moduleName = 'RS'
  ): Promise<LectureSearchHit[]> {
    const q = query.trim();
    const extraConds: string[] = [];
    const extraParams: Array<string | number> = [];
    if (moduleName?.trim() && moduleName.trim().toUpperCase() !== 'ALL') {
      extraConds.push("UPPER(COALESCE(l.module_name, 'RS')) = UPPER(?)");
      extraParams.push(moduleName.trim());
    }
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
        (item.module_name || 'RS').trim(),
        Date.now()
      )
      .run();
    return Number(res.meta.last_row_id || 0);
  }

  async listPlaylists(subject?: string, moduleName?: string): Promise<StudyPlaylist[]> {
    const conds: string[] = [];
    const params: string[] = [];
    if (subject?.trim()) {
      conds.push('LOWER(subject) LIKE LOWER(?)');
      params.push(`%${subject.trim()}%`);
    }
    if (moduleName?.trim()) {
      conds.push('UPPER(module_name) = UPPER(?)');
      params.push(moduleName.trim());
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const sql = `SELECT * FROM study_playlists ${where} ORDER BY CASE WHEN title LIKE '[MAIN]%' THEN 0 WHEN title LIKE '[ALT]%' THEN 1 ELSE 2 END, subject ASC, id ASC`;
    return ((await this.db.prepare(sql).bind(...params).all<StudyPlaylist>()).results || []);
  }

  async deletePlaylist(id: number): Promise<number> {
    const res = await this.db.prepare('DELETE FROM study_playlists WHERE id = ?').bind(id).run();
    return Number(res.meta.changes || 0);
  }

  async searchPlaylists(query: string, subject?: string, limit = 6, moduleName = 'RS'): Promise<StudyPlaylistHit[]> {
    const rows = await this.listPlaylists(subject, moduleName === 'ALL' ? undefined : moduleName);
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

    // Include live RS Google Drive files (Lectures, SGDs, Practicals, Formatives) & matched YouTube videos
    const globalHits = q !== '*' ? await this.globalSearch(q, 10) : { files: [], videos: [], playlists: [], materials: [], slides: [] };
    let driveFiles = globalHits.files.filter((f) => !f.drive_id.startsWith('video_only:') && !f.drive_id.startsWith('rs_vid_'));
    if (!driveFiles.length && opts.subject) {
      const subjLike = `%${opts.subject.trim().toLowerCase()}%`;
      const fbRes = await this.db
        .prepare(
          "SELECT * FROM drive_files WHERE module_code = 'RS' AND LOWER(subject) LIKE ? AND drive_id NOT LIKE 'video_only:%' AND drive_id NOT LIKE 'rs_vid_%' ORDER BY week_num DESC, kind ASC, title ASC LIMIT 12"
        )
        .bind(subjLike)
        .all<DriveFileRecord>();
      driveFiles = fbRes.results || [];
    }

    return {
      schedule,
      driveFiles: driveFiles.slice(0, 10).map((f) => ({
        module: f.module_code,
        week: f.week_num || null,
        subject: f.subject,
        kind: f.kind,
        title: f.title,
        drive_url: f.drive_url,
      })),
      videos: globalHits.videos.slice(0, 8).map((v) => ({
        week: v.week_label,
        subject: v.subject,
        lecture_title: v.lecture_title,
        channel: v.channel_name,
        video_title: v.video_title,
        video_url: v.video_url,
        duration: v.duration,
      })),
      lectures,
      textbooks,
      playlists,
    };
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

  async ensurePerfIndexes(): Promise<void> {
    if ((await this.getSetting('d1_perf_indexes_v1')) === '1') return;
    await this.db.batch([
      this.db.prepare('CREATE INDEX IF NOT EXISTS idx_messages_role_time ON messages(role, created_at DESC)'),
      this.db.prepare('CREATE INDEX IF NOT EXISTS idx_ui_events_time ON ui_events(created_at DESC)'),
      this.db.prepare('CREATE INDEX IF NOT EXISTS idx_ui_events_jid_time ON ui_events(chat_jid, created_at DESC)'),
      this.db.prepare('CREATE INDEX IF NOT EXISTS idx_ui_events_key_time ON ui_events(event_key, created_at DESC)'),
      this.db.prepare('CREATE INDEX IF NOT EXISTS idx_schedule_exam_date ON schedule_entries(exam_date)'),
      this.db.prepare('CREATE INDEX IF NOT EXISTS idx_drive_files_upper_mod ON drive_files(UPPER(module_code), week_num, subject)'),
    ]);
    await this.setSetting('d1_perf_indexes_v1', '1');
  }

  async getStats() {
    const count = async (table: string, where = '') => {
      const row = await this.db.prepare(`SELECT COUNT(*) AS c FROM ${table} ${where}`).first<{ c: number }>();
      return Number(row?.c || 0);
    };
    const [users, messages, facts, callbacks, jobs, lectures, textbooks, lectureChunks, scheduleEntries, playlists, rules, announcements, accessMode] =
      await Promise.all([
        count('bot_users'),
        this.db.prepare('SELECT COALESCE(MAX(id), 0) AS c FROM messages').first<{ c: number }>().then((r) => Number(r?.c || 0)),
        count('user_facts'),
        count('callbacks', 'WHERE active = 1'),
        count('scheduled_jobs', 'WHERE enabled = 1'),
        count('lectures', "WHERE COALESCE(resource_type, 'lecture') != 'textbook'"),
        count('lectures', "WHERE resource_type = 'textbook'"),
        this.db.prepare('SELECT COALESCE(SUM(chunk_count), 0) AS c FROM lectures').first<{ c: number }>().then((r) => Number(r?.c || 0)),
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

  async getAdminDashboardSnapshot() {
    const startOfCairoDayMs = Date.now() - 24 * 3600_000;
    const [
      driveGroupRes,
      rsSchedRow,
      rsPlaylistsRow,
      extraMatRow,
      usersRow,
      groupedUsersRow,
      msgsRow,
      rulesRow,
      annsRow,
      errors24hRow,
      accessMode,
      maintMode,
      lastSyncRaw,
      leafCacheRaw,
      syncStateRaw,
    ] = await Promise.all([
      this.db
        .prepare(
          `SELECT section, week_num, kind,
                  CASE WHEN drive_id LIKE 'video_only:%' OR drive_id LIKE 'rs_vid_%' THEN 1 ELSE 0 END AS is_placeholder,
                  COUNT(*) AS cnt
           FROM drive_files
           WHERE UPPER(module_code) = 'RS'
           GROUP BY section, week_num, kind, is_placeholder`
        )
        .all<{ section: string; week_num: number; kind: string; is_placeholder: number; cnt: number }>(),
      this.db.prepare("SELECT COUNT(*) AS c FROM schedule_entries WHERE UPPER(module_name) = 'RS'").first<{ c: number }>(),
      this.db.prepare("SELECT COUNT(*) AS c FROM study_playlists WHERE UPPER(module_name) = 'RS'").first<{ c: number }>(),
      this.db.prepare('SELECT COUNT(*) AS c FROM extra_materials').first<{ c: number }>(),
      this.db.prepare('SELECT COUNT(*) AS c FROM bot_users').first<{ c: number }>(),
      this.db.prepare('SELECT COUNT(*) AS c FROM bot_users WHERE group_number IS NOT NULL AND group_number > 0').first<{ c: number }>(),
      this.db.prepare('SELECT COALESCE(MAX(id), 0) AS c FROM messages').first<{ c: number }>(),
      this.db.prepare('SELECT COUNT(*) AS c FROM bot_rules WHERE active = 1').first<{ c: number }>(),
      this.db.prepare('SELECT COUNT(*) AS c FROM announcements WHERE active = 1').first<{ c: number }>(),
      this.db.prepare('SELECT COUNT(*) AS c FROM chat_logs WHERE had_error = 1 AND created_at >= ?').bind(startOfCairoDayMs).first<{ c: number }>(),
      this.getSetting('access_mode'),
      this.getSetting('maintenance_mode'),
      this.getSetting('drive_last_sync_at'),
      this.getSetting('drive_leaf_cache'),
      this.getSetting('drive_sync_state'),
    ]);

    const weeks: Record<number, { lectures: number; sgds: number; practicals: number; placeholders: number }> = {};
    for (const w of [11, 12, 13, 14, 15]) {
      weeks[w] = { lectures: 0, sgds: 0, practicals: 0, placeholders: 0 };
    }
    let lectures = 0;
    let sgds = 0;
    let practicals = 0;
    let formatives = 0;
    let placeholders = 0;

    for (const r of driveGroupRes.results || []) {
      const cnt = Number(r.cnt || 0);
      const wk = Number(r.week_num || 0);
      if (Number(r.is_placeholder) === 1) {
        placeholders += cnt;
        if (weeks[wk]) weeks[wk].placeholders += cnt;
        continue;
      }
      if (r.section === 'formative' || r.kind === 'formative') {
        formatives += cnt;
      } else if (r.kind === 'sgd') {
        sgds += cnt;
        if (weeks[wk]) weeks[wk].sgds += cnt;
      } else if (r.section === 'practical' || r.kind === 'practical') {
        practicals += cnt;
        if (weeks[wk]) weeks[wk].practicals += cnt;
      } else {
        lectures += cnt;
        if (weeks[wk]) weeks[wk].lectures += cnt;
      }
    }

    let cachedLeaves = 0;
    if (leafCacheRaw) {
      try {
        const parsed = JSON.parse(leafCacheRaw);
        if (Array.isArray(parsed?.leaves)) cachedLeaves = parsed.leaves.length;
      } catch {
        cachedLeaves = 0;
      }
    }

    let syncQueueLeft = 0;
    if (syncStateRaw) {
      try {
        const parsed = JSON.parse(syncStateRaw);
        if (Array.isArray(parsed?.queue)) syncQueueLeft = parsed.queue.length;
      } catch {
        syncQueueLeft = 0;
      }
    }

    return {
      weeks,
      rs: {
        realDriveFiles: lectures + sgds + practicals + formatives,
        lectures,
        sgds,
        practicals,
        formatives,
        placeholders,
        playlists: Number(rsPlaylistsRow?.c || 0),
        extraMaterials: Number(extraMatRow?.c || 0),
        scheduleEntries: Number(rsSchedRow?.c || 0),
      },
      community: {
        users: Number(usersRow?.c || 0),
        groupedUsers: Number(groupedUsersRow?.c || 0),
        messages: Number(msgsRow?.c || 0),
        rules: Number(rulesRow?.c || 0),
        announcements: Number(annsRow?.c || 0),
      },
      sync: {
        lastSyncAt: Number(lastSyncRaw || 0),
        cachedLeaves,
        syncQueueLeft,
      },
      runtime: {
        accessMode: accessMode || 'owner_only',
        maintenanceMode: maintMode === 'on',
        errors24h: Number(errors24hRow?.c || 0),
      },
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
      WHERE UPPER(module_name) = 'RS' AND LOWER(session_type) IN ('lecture', 'flipped')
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
        if (botKind.trim() === 'errors') {
          const res = await this.db
            .prepare('SELECT * FROM chat_logs WHERE had_error = 1 ORDER BY id DESC LIMIT ?')
            .bind(limit)
            .all<ChatLogItem>();
          return res.results || [];
        }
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
      return { ok: true, rows: allRows.slice(0, 120), totalCount: allRows.length };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async runGuardedWriteSql(
    sql: string
  ): Promise<{ ok: boolean; changes?: number; lastRowId?: number; error?: string }> {
    const cleaned = String(sql || '').trim().replace(/;+\s*$/, '');
    if (!cleaned) return { ok: false, error: 'SQL statement is empty.' };
    if (cleaned.includes(';')) return { ok: false, error: 'Multiple SQL statements are not allowed.' };
    if (!/^(INSERT|UPDATE|DELETE)\b/i.test(cleaned)) {
      return { ok: false, error: 'Only single INSERT, UPDATE, or DELETE statements are allowed.' };
    }
    if (/\b(DROP|ALTER|CREATE|REPLACE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|TRUNCATE)\b/i.test(cleaned)) {
      return { ok: false, error: 'Destructive/schema-modifying SQL keywords (DROP/ALTER/CREATE/PRAGMA/ATTACH/VACUUM/TRUNCATE) are blocked.' };
    }
    try {
      const res = await this.db.prepare(cleaned).run();
      return {
        ok: true,
        changes: Number(res.meta.changes || 0),
        lastRowId: Number(res.meta.last_row_id || 0),
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async getMessagesPaged(
    chatJid: string,
    limit = 50,
    offset = 0,
    opts?: { includeArchived?: boolean; search?: string }
  ): Promise<{
    total: number;
    messages: Array<{ id: number; chat_jid: string; role: string; content: string; media_type: string; created_at: number; source: 'live' | 'archived' }>;
  }> {
    const safeLimit = Math.min(100, Math.max(1, Math.trunc(limit)));
    const safeOffset = Math.max(0, Math.trunc(offset));
    const q = (opts?.search || '').trim();
    const likePat = q ? `%${q}%` : '';

    if (opts?.includeArchived) {
      const whereClause = q ? 'WHERE chat_jid = ? AND content LIKE ?' : 'WHERE chat_jid = ?';
      const binds = q ? [chatJid, likePat] : [chatJid];
      const [cntRow, rows] = await Promise.all([
        this.db
          .prepare(
            `SELECT (SELECT COUNT(*) FROM messages ${whereClause}) + (SELECT COUNT(*) FROM archived_messages ${whereClause}) AS c`
          )
          .bind(...binds, ...binds)
          .first<{ c: number }>(),
        this.db
          .prepare(
            `SELECT * FROM (
               SELECT id, chat_jid, role, content, media_type, created_at, 'live' AS source FROM messages ${whereClause}
               UNION ALL
               SELECT COALESCE(original_id, id) AS id, chat_jid, role, content, media_type, created_at, 'archived' AS source FROM archived_messages ${whereClause}
             ) ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`
          )
          .bind(...binds, ...binds, safeLimit, safeOffset)
          .all<{ id: number; chat_jid: string; role: string; content: string; media_type: string; created_at: number; source: 'live' | 'archived' }>(),
      ]);
      return { total: Number(cntRow?.c || 0), messages: (rows.results || []).reverse() };
    }

    const whereClause = q ? 'WHERE chat_jid = ? AND content LIKE ?' : 'WHERE chat_jid = ?';
    const binds = q ? [chatJid, likePat] : [chatJid];
    const [cntRow, rows] = await Promise.all([
      this.db.prepare(`SELECT COUNT(*) AS c FROM messages ${whereClause}`).bind(...binds).first<{ c: number }>(),
      this.db
        .prepare(
          `SELECT id, chat_jid, role, content, media_type, created_at, 'live' AS source FROM messages ${whereClause} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`
        )
        .bind(...binds, safeLimit, safeOffset)
        .all<{ id: number; chat_jid: string; role: string; content: string; media_type: string; created_at: number; source: 'live' | 'archived' }>(),
    ]);
    return { total: Number(cntRow?.c || 0), messages: (rows.results || []).reverse() };
  }

  async searchAllChats(opts: {
    query?: string;
    chatJid?: string;
    botKind?: string;
    errorsOnly?: boolean;
    days?: number;
    limit?: number;
  }): Promise<{
    messagesHits: Array<{ source: string; chat_jid: string; role: string; content: string; created_at: number }>;
    chatLogHits: Array<{
      id: number;
      chat_jid: string;
      bot_kind: string;
      user_text: string;
      assistant_text: string;
      model: string;
      latency_ms: number;
      had_error: number;
      error_detail: string;
      created_at: number;
    }>;
  }> {
    const lim = Math.min(60, Math.max(1, Math.trunc(opts.limit || 25)));
    const q = (opts.query || '').trim();
    const sinceMs = opts.days && opts.days > 0 ? Date.now() - Math.min(365, opts.days) * 86_400_000 : 0;

    const msgClauses: string[] = [];
    const msgParams: Array<string | number> = [];
    if (opts.chatJid) {
      msgClauses.push('chat_jid = ?');
      msgParams.push(opts.chatJid);
    }
    if (q) {
      msgClauses.push('content LIKE ?');
      msgParams.push(`%${q}%`);
    }
    if (sinceMs > 0) {
      msgClauses.push('created_at >= ?');
      msgParams.push(sinceMs);
    }
    const msgWhere = msgClauses.length ? `WHERE ${msgClauses.join(' AND ')}` : '';

    const logClauses: string[] = [];
    const logParams: Array<string | number> = [];
    if (opts.chatJid) {
      logClauses.push('chat_jid = ?');
      logParams.push(opts.chatJid);
    }
    if (opts.botKind && opts.botKind !== 'all') {
      logClauses.push('bot_kind = ?');
      logParams.push(opts.botKind);
    }
    if (opts.errorsOnly) {
      logClauses.push('had_error = 1');
    }
    if (q) {
      logClauses.push('(user_text LIKE ? OR assistant_text LIKE ? OR error_detail LIKE ? OR tool_calls_json LIKE ?)');
      logParams.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (sinceMs > 0) {
      logClauses.push('created_at >= ?');
      logParams.push(sinceMs);
    }
    const logWhere = logClauses.length ? `WHERE ${logClauses.join(' AND ')}` : '';

    const skipMessages = Boolean(opts.errorsOnly) || opts.botKind === 'admin';
    const [msgRes, logRes] = await Promise.all([
      skipMessages
        ? Promise.resolve({ results: [] as Array<{ source: string; chat_jid: string; role: string; content: string; created_at: number }> })
        : this.db
            .prepare(
              `SELECT * FROM (
                 SELECT 'live' AS source, chat_jid, role, content, created_at FROM messages ${msgWhere}
                 UNION ALL
                 SELECT 'archived' AS source, chat_jid, role, content, created_at FROM archived_messages ${msgWhere}
               ) ORDER BY created_at DESC LIMIT ?`
            )
            .bind(...msgParams, ...msgParams, lim)
            .all<{ source: string; chat_jid: string; role: string; content: string; created_at: number }>(),
      this.db
        .prepare(
          `SELECT id, chat_jid, bot_kind, user_text, assistant_text, model, latency_ms, had_error, error_detail, created_at
           FROM chat_logs ${logWhere} ORDER BY created_at DESC LIMIT ?`
        )
        .bind(...logParams, lim)
        .all<{
          id: number;
          chat_jid: string;
          bot_kind: string;
          user_text: string;
          assistant_text: string;
          model: string;
          latency_ms: number;
          had_error: number;
          error_detail: string;
          created_at: number;
        }>(),
    ]);
    return {
      messagesHits: msgRes.results || [],
      chatLogHits: logRes.results || [],
    };
  }

  async getSystemAuditReport(): Promise<Record<string, unknown>> {
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    const [
      errRows,
      slowRows,
      hallucRows,
      modelRows,
      dupJobsRows,
      recentBcasts,
      driveSummary,
      announcedRaw,
      uploadAlertsRaw,
      totalDrive,
      counts,
    ] = await Promise.all([
      this.db
        .prepare(
          `SELECT id, chat_jid, bot_kind, user_text, model, error_detail, created_at
           FROM chat_logs WHERE had_error = 1 ORDER BY created_at DESC LIMIT 15`
        )
        .all<Record<string, unknown>>(),
      this.db
        .prepare(
          `SELECT id, chat_jid, bot_kind, substr(user_text,1,100) AS user_text, model, latency_ms, created_at
           FROM chat_logs WHERE latency_ms >= 10000 AND created_at >= ? ORDER BY latency_ms DESC LIMIT 12`
        )
        .bind(sevenDaysAgo)
        .all<Record<string, unknown>>(),
      this.db
        .prepare(
          `SELECT id, chat_jid, substr(user_text,1,100) AS user_text, substr(assistant_text,1,140) AS assistant_text, tool_calls_json, created_at
           FROM chat_logs WHERE bot_kind = 'main' AND (assistant_text LIKE '%[Sent lecture PDF%' OR assistant_text LIKE '%[Created file%' OR assistant_text LIKE '%drive.google.com)%') ORDER BY created_at DESC LIMIT 10`
        )
        .all<Record<string, unknown>>(),
      this.db
        .prepare(
          `SELECT bot_kind, model, COUNT(*) AS turns, ROUND(AVG(latency_ms)) AS avg_ms, SUM(had_error) AS errors
           FROM chat_logs WHERE created_at >= ? GROUP BY bot_kind, model ORDER BY turns DESC LIMIT 20`
        )
        .bind(sevenDaysAgo)
        .all<Record<string, unknown>>(),
      this.db
        .prepare(
          `SELECT chat_jid, name, cron_expr, COUNT(*) AS copies
           FROM scheduled_jobs WHERE enabled = 1 AND cron_expr IS NOT NULL AND cron_expr != ''
           GROUP BY chat_jid, LOWER(TRIM(name)), TRIM(cron_expr) HAVING COUNT(*) > 1`
        )
        .all<Record<string, unknown>>(),
      this.listBroadcastJobs(12),
      this.getSetting('drive_last_sync_summary'),
      this.getSetting('announced_drive_ids'),
      this.getSetting('upload_alerts_enabled'),
      this.db.prepare('SELECT COUNT(*) AS c FROM drive_files').first<{ c: number }>(),
      this.db
        .prepare(
          `SELECT
             (SELECT COUNT(*) FROM messages) AS live_messages,
             (SELECT COUNT(*) FROM archived_messages) AS archived_messages,
             (SELECT COUNT(*) FROM chat_logs) AS chat_logs,
             (SELECT COUNT(*) FROM scheduled_jobs WHERE enabled = 1) AS active_jobs,
             (SELECT COUNT(*) FROM mcq_bank) AS mcqs`
        )
        .first<Record<string, unknown>>(),
    ]);
    let announcedCount = 0;
    try {
      const p = announcedRaw ? JSON.parse(announcedRaw) : [];
      if (Array.isArray(p)) announcedCount = p.length;
    } catch {
      announcedCount = 0;
    }
    return {
      counts: counts || {},
      drive: {
        totalFiles: Number(totalDrive?.c || 0),
        uploadAlertsEnabled: uploadAlertsRaw !== 'off',
        announcedDriveIdsCount: announcedCount,
        lastSyncSummary: driveSummary ? (() => { try { return JSON.parse(driveSummary); } catch { return driveSummary; } })() : null,
      },
      duplicateCronJobs: dupJobsRows.results || [],
      recentBroadcasts: recentBcasts.map((b) => ({
        id: b.id,
        kind: b.kind,
        status: b.status,
        sent: b.sent_count,
        failed: b.failed_count,
        total: b.total_targets,
        scheduled_at: b.scheduled_for,
      })),
      recentErrors: errRows.results || [],
      slowTurns7d: slowRows.results || [],
      hallucinationCheck: hallucRows.results || [],
      modelDistribution7d: modelRows.results || [],
    };
  }

  async getUserFullProfile(chatJid: string): Promise<Record<string, unknown>> {
    const [aucDay, dndUntil, muted, gamif, completedCnt, jobs] = await Promise.all([
      this.getSetting(`auc_day:${chatJid}`),
      this.getSetting(`dnd_until:${chatJid}`),
      this.getSetting(`checkins_muted:${chatJid}`),
      this.db
        .prepare('SELECT xp, level, current_streak, best_streak, total_correct, total_answered, freeze_shields, last_completed_day FROM user_gamification WHERE chat_jid = ?')
        .bind(chatJid)
        .first<Record<string, unknown>>(),
      this.db
        .prepare('SELECT COUNT(*) AS c FROM user_lecture_progress WHERE chat_jid = ?')
        .bind(chatJid)
        .first<{ c: number }>(),
      this.listJobs(false, chatJid),
    ]);
    return {
      auc_day: aucDay || null,
      dnd_until: dndUntil && Number(dndUntil) > Date.now() ? new Date(Number(dndUntil)).toISOString() : null,
      checkins_muted: muted === 'on',
      completed_lectures: Number(completedCnt?.c || 0),
      gamification: gamif || null,
      scheduled_jobs: jobs.map((j) => ({ id: j.id, name: j.name, kind: j.kind, cron_expr: j.cron_expr, enabled: j.enabled === 1 })),
    };
  }

  async manageDriveFileAdmin(opts: {
    action: 'search' | 'list' | 'update' | 'delete';
    id?: number;
    query?: string;
    moduleCode?: string;
    weekNum?: number;
    subject?: string;
    kind?: string;
    title?: string;
    driveUrl?: string;
    limit?: number;
  }): Promise<Record<string, unknown>> {
    if (opts.action === 'delete') {
      if (!opts.id) return { ok: false, error: 'id required' };
      const res = await this.db.prepare('DELETE FROM drive_files WHERE id = ?').bind(opts.id).run();
      return { ok: Number(res.meta.changes || 0) > 0, deletedId: opts.id };
    }
    if (opts.action === 'update') {
      if (!opts.id) return { ok: false, error: 'id required' };
      const sets: string[] = [];
      const vals: Array<string | number> = [];
      if (opts.title !== undefined) { sets.push('title = ?'); vals.push(opts.title); }
      if (opts.subject !== undefined) { sets.push('subject = ?'); vals.push(opts.subject); }
      if (opts.kind !== undefined) { sets.push('kind = ?'); vals.push(opts.kind); }
      if (opts.weekNum !== undefined) { sets.push('week_num = ?'); vals.push(opts.weekNum); }
      if (opts.driveUrl !== undefined) { sets.push('drive_url = ?'); vals.push(opts.driveUrl); }
      if (!sets.length) return { ok: false, error: 'No fields to update' };
      vals.push(opts.id);
      const res = await this.db.prepare(`UPDATE drive_files SET ${sets.join(', ')} WHERE id = ?`).bind(...vals).run();
      return { ok: Number(res.meta.changes || 0) > 0, updatedId: opts.id };
    }
    const clauses: string[] = [];
    const params: Array<string | number> = [];
    if (opts.moduleCode) { clauses.push('UPPER(module_code) = UPPER(?)'); params.push(opts.moduleCode); }
    if (opts.weekNum && opts.weekNum > 0) { clauses.push('week_num = ?'); params.push(opts.weekNum); }
    if (opts.subject) { clauses.push('LOWER(subject) LIKE ?'); params.push(`%${opts.subject.toLowerCase()}%`); }
    if (opts.query) { clauses.push('(LOWER(title) LIKE ? OR LOWER(subject) LIKE ?)'); params.push(`%${opts.query.toLowerCase()}%`, `%${opts.query.toLowerCase()}%`); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(80, Math.max(1, Math.trunc(opts.limit || 25)));
    const rows = await this.db
      .prepare(`SELECT id, module_code, section, week_num, subject, kind, title, drive_id, drive_url FROM drive_files ${where} ORDER BY module_code DESC, week_num DESC, id DESC LIMIT ?`)
      .bind(...params, lim)
      .all<Record<string, unknown>>();
    return { ok: true, count: (rows.results || []).length, files: rows.results || [] };
  }

  async manageMcqAdmin(opts: {
    action: 'search' | 'get' | 'update' | 'delete';
    id?: string;
    query?: string;
    subject?: string;
    weekNum?: number;
    updates?: {
      question?: string;
      opt_a?: string;
      opt_b?: string;
      opt_c?: string;
      opt_d?: string;
      correct_idx?: number;
      explanation?: string;
    };
    limit?: number;
  }): Promise<Record<string, unknown>> {
    if (opts.action === 'get') {
      if (!opts.id) return { ok: false, error: 'id required' };
      const row = await this.db.prepare('SELECT * FROM mcq_bank WHERE id = ?').bind(opts.id).first<Record<string, unknown>>();
      return row ? { ok: true, mcq: row } : { ok: false, error: 'MCQ not found' };
    }
    if (opts.action === 'delete') {
      if (!opts.id) return { ok: false, error: 'id required' };
      const res = await this.db.prepare('DELETE FROM mcq_bank WHERE id = ?').bind(opts.id).run();
      return { ok: Number(res.meta.changes || 0) > 0, deletedId: opts.id };
    }
    if (opts.action === 'update') {
      if (!opts.id || !opts.updates) return { ok: false, error: 'id and updates required' };
      const sets: string[] = [];
      const vals: Array<string | number> = [];
      for (const key of ['question', 'opt_a', 'opt_b', 'opt_c', 'opt_d', 'explanation'] as const) {
        if (opts.updates[key] !== undefined) { sets.push(`${key} = ?`); vals.push(String(opts.updates[key])); }
      }
      if (opts.updates.correct_idx !== undefined && Number.isInteger(Number(opts.updates.correct_idx))) {
        sets.push('correct_idx = ?');
        vals.push(Math.max(0, Math.min(4, Number(opts.updates.correct_idx))));
      }
      if (!sets.length) return { ok: false, error: 'No valid fields to update' };
      vals.push(opts.id);
      const res = await this.db.prepare(`UPDATE mcq_bank SET ${sets.join(', ')} WHERE id = ?`).bind(...vals).run();
      return { ok: Number(res.meta.changes || 0) > 0, updatedId: opts.id };
    }
    const clauses: string[] = [];
    const params: Array<string | number> = [];
    if (opts.weekNum && opts.weekNum > 0) { clauses.push('week_num = ?'); params.push(opts.weekNum); }
    if (opts.subject) { clauses.push('LOWER(subject) LIKE ?'); params.push(`%${opts.subject.toLowerCase()}%`); }
    if (opts.query) { clauses.push('(LOWER(question) LIKE ? OR LOWER(lecture_title) LIKE ? OR LOWER(explanation) LIKE ?)'); params.push(`%${opts.query.toLowerCase()}%`, `%${opts.query.toLowerCase()}%`, `%${opts.query.toLowerCase()}%`); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(40, Math.max(1, Math.trunc(opts.limit || 15)));
    const rows = await this.db
      .prepare(`SELECT id, week_num, subject, lecture_title, question, correct_idx, times_shown, times_correct FROM mcq_bank ${where} ORDER BY week_num DESC, id ASC LIMIT ?`)
      .bind(...params, lim)
      .all<Record<string, unknown>>();
    return { ok: true, count: (rows.results || []).length, mcqs: rows.results || [] };
  }

  async toggleScheduledJob(id: string, enabled: boolean): Promise<boolean> {
    const res = await this.db.prepare('UPDATE scheduled_jobs SET enabled = ? WHERE id = ?').bind(enabled ? 1 : 0, id).run();
    return Number(res.meta.changes || 0) > 0;
  }

  async manageExtraMaterialAdmin(opts: {
    action: 'search' | 'list' | 'add' | 'delete';
    id?: number;
    category?: string;
    subcategory?: string;
    title?: string;
    description?: string;
    url?: string;
    sourceTag?: string;
    moduleCode?: string;
    query?: string;
    limit?: number;
  }): Promise<Record<string, unknown>> {
    if (opts.action === 'delete') {
      if (!opts.id) return { ok: false, error: 'id required for delete' };
      const res = await this.db.prepare('DELETE FROM extra_materials WHERE id = ?').bind(opts.id).run();
      return { ok: Number(res.meta.changes || 0) > 0, deletedId: opts.id };
    }
    if (opts.action === 'add') {
      const cat = String(opts.category || '').trim();
      const title = String(opts.title || '').trim();
      const url = String(opts.url || '').trim();
      if (!cat || !title || !url) return { ok: false, error: 'category, title, and url are required for add' };
      const res = await this.db
        .prepare(
          'INSERT INTO extra_materials (category, subcategory, title, description, url, source_tag, module_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(
          cat,
          String(opts.subcategory || '').trim(),
          title,
          String(opts.description || '').trim(),
          url,
          String(opts.sourceTag || 'Admin').trim(),
          String(opts.moduleCode || 'RS').trim().toUpperCase(),
          Date.now()
        )
        .run();
      return { ok: true, id: Number(res.meta.last_row_id || 0), category: cat, title, url };
    }
    const clauses: string[] = [];
    const params: Array<string | number> = [];
    if (opts.moduleCode) { clauses.push('UPPER(module_code) = UPPER(?)'); params.push(opts.moduleCode); }
    if (opts.category) { clauses.push('LOWER(category) LIKE ?'); params.push(`%${opts.category.toLowerCase()}%`); }
    if (opts.query) {
      clauses.push('(LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(subcategory) LIKE ? OR LOWER(source_tag) LIKE ?)');
      const pat = `%${opts.query.toLowerCase()}%`;
      params.push(pat, pat, pat, pat);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(60, Math.max(1, Math.trunc(opts.limit || 20)));
    const rows = await this.db
      .prepare(`SELECT id, category, subcategory, title, url, source_tag, module_code FROM extra_materials ${where} ORDER BY id DESC LIMIT ?`)
      .bind(...params, lim)
      .all<Record<string, unknown>>();
    return { ok: true, count: (rows.results || []).length, materials: rows.results || [] };
  }

  async getGroupRosterSummary(): Promise<Record<string, unknown>> {
    const [groupRows, aucRows, ungroupedUsers] = await Promise.all([
      this.db
        .prepare("SELECT COALESCE(group_number, 0) AS grp, COUNT(*) AS cnt, SUM(CASE WHEN messages_count > 0 THEN 1 ELSE 0 END) AS active_cnt FROM bot_users WHERE chat_jid LIKE 'tg:%' GROUP BY COALESCE(group_number, 0) ORDER BY grp ASC")
        .all<{ grp: number; cnt: number; active_cnt: number }>(),
      this.db
        .prepare("SELECT LOWER(COALESCE(value, 'none')) AS auc_day, COUNT(*) AS cnt FROM bot_settings WHERE key LIKE 'auc_day:tg:%' GROUP BY LOWER(COALESCE(value, 'none'))")
        .all<{ auc_day: string; cnt: number }>(),
      this.db
        .prepare("SELECT chat_jid, first_name, username, messages_count FROM bot_users WHERE chat_jid LIKE 'tg:%' AND group_number IS NULL ORDER BY last_seen_at DESC LIMIT 50")
        .all<{ chat_jid: string; first_name: string; username: string; messages_count: number }>(),
    ]);
    const groups: Record<string, { total: number; active: number }> = {};
    let ungroupedCount = 0;
    let totalUsers = 0;
    for (const r of groupRows.results || []) {
      totalUsers += Number(r.cnt || 0);
      if (Number(r.grp) === 0) ungroupedCount = Number(r.cnt || 0);
      else groups[`G${r.grp}`] = { total: Number(r.cnt || 0), active: Number(r.active_cnt || 0) };
    }
    const auc: Record<string, number> = { sunday: 0, tuesday: 0, other: 0 };
    let aucAssigned = 0;
    for (const a of aucRows.results || []) {
      const n = Number(a.cnt || 0);
      if (a.auc_day === 'sunday') { auc.sunday += n; aucAssigned += n; }
      else if (a.auc_day === 'tuesday') { auc.tuesday += n; aucAssigned += n; }
      else { auc.other += n; aucAssigned += n; }
    }
    return {
      totalUsers,
      groupedCount: totalUsers - ungroupedCount,
      ungroupedCount,
      groups,
      auc: { ...auc, unset: Math.max(0, totalUsers - aucAssigned) },
      ungroupedSample: (ungroupedUsers.results || []).map((u) => ({
        name: u.first_name || u.username || u.chat_jid,
        username: u.username ? `@${u.username}` : '',
        chat_jid: u.chat_jid,
        messages_count: u.messages_count,
      })),
    };
  }

  async manageLectureVideoAdmin(opts: {
    action: 'search' | 'list' | 'add' | 'delete';
    id?: number;
    moduleCode?: string;
    subject?: string;
    weekLabel?: string;
    lectureTitle?: string;
    videoTitle?: string;
    videoUrl?: string;
    channelName?: string;
    tier?: string;
    query?: string;
    limit?: number;
  }): Promise<Record<string, unknown>> {
    if (opts.action === 'delete') {
      if (!opts.id) return { ok: false, error: 'id required for delete' };
      const res = await this.db.prepare('DELETE FROM lecture_videos WHERE id = ?').bind(opts.id).run();
      return { ok: Number(res.meta.changes || 0) > 0, deletedId: opts.id };
    }
    if (opts.action === 'add') {
      const subject = String(opts.subject || '').trim();
      const lectureTitle = String(opts.lectureTitle || '').trim();
      const videoTitle = String(opts.videoTitle || lectureTitle).trim();
      const videoUrl = String(opts.videoUrl || '').trim();
      if (!subject || !lectureTitle || !videoUrl) {
        return { ok: false, error: 'subject, lecture_title, and video_url are required for add' };
      }
      const res = await this.db
        .prepare(
          'INSERT INTO lecture_videos (module_code, subject, week_label, lecture_title, match_keywords, video_title, video_url, channel_name, tier, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(
          String(opts.moduleCode || 'RS').trim().toUpperCase(),
          subject,
          String(opts.weekLabel || '').trim(),
          lectureTitle,
          `${lectureTitle} ${videoTitle}`.toLowerCase(),
          videoTitle,
          videoUrl,
          String(opts.channelName || '').trim(),
          String(opts.tier || 'MAIN').trim().toUpperCase(),
          Date.now()
        )
        .run();
      return { ok: true, id: Number(res.meta.last_row_id || 0), subject, lectureTitle, videoUrl };
    }
    const clauses: string[] = [];
    const params: Array<string | number> = [];
    if (opts.moduleCode) { clauses.push('UPPER(module_code) = UPPER(?)'); params.push(opts.moduleCode); }
    if (opts.subject) { clauses.push('LOWER(subject) LIKE ?'); params.push(`%${opts.subject.toLowerCase()}%`); }
    if (opts.query) {
      const pat = `%${opts.query.toLowerCase()}%`;
      clauses.push('(LOWER(lecture_title) LIKE ? OR LOWER(video_title) LIKE ? OR LOWER(channel_name) LIKE ?)');
      params.push(pat, pat, pat);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(50, Math.max(1, Math.trunc(opts.limit || 20)));
    const rows = await this.db
      .prepare(`SELECT id, module_code, subject, week_label, lecture_title, video_title, video_url, channel_name, tier FROM lecture_videos ${where} ORDER BY id DESC LIMIT ?`)
      .bind(...params, lim)
      .all<Record<string, unknown>>();
    return { ok: true, count: (rows.results || []).length, videos: rows.results || [] };
  }

  // ---------- Google Drive Navigator ----------
  async listDriveModules(): Promise<Array<{ module_code: string; count: number }>> {
    const res = await this.db
      .prepare(
        `SELECT module_code, COUNT(*) as count FROM drive_files
         GROUP BY module_code
         ORDER BY CASE module_code WHEN 'RS' THEN 1 WHEN 'CVS' THEN 2 WHEN 'BLOOD' THEN 3 ELSE 4 END, module_code ASC`
      )
      .all<{ module_code: string; count: number }>();
    return res.results || [];
  }

  async listDriveWeeks(moduleCode = 'RS'): Promise<number[]> {
    const res = await this.db
      .prepare(
        "SELECT DISTINCT week_num FROM drive_files WHERE module_code = ? AND section = 'week' AND week_num > 0 ORDER BY week_num ASC"
      )
      .bind(moduleCode)
      .all<{ week_num: number }>();
    return (res.results || []).map((r) => Number(r.week_num)).filter((n) => n > 0);
  }

  async listDriveSubjectsForModule(moduleCode = 'RS'): Promise<Array<{ subject: string; count: number }>> {
    const res = await this.db
      .prepare(
        "SELECT subject, COUNT(*) as count FROM drive_files WHERE module_code = ? AND section = 'subject' GROUP BY subject ORDER BY subject ASC"
      )
      .bind(moduleCode)
      .all<{ subject: string; count: number }>();
    return res.results || [];
  }

  async listDriveKindsForModuleSubject(
    moduleCode: string,
    subject: string
  ): Promise<Array<{ kind: string; count: number }>> {
    const res = await this.db
      .prepare(
        `SELECT kind, COUNT(*) as count FROM drive_files
         WHERE module_code = ? AND section = 'subject' AND subject = ?
         GROUP BY kind
         ORDER BY CASE kind WHEN 'lecture' THEN 1 WHEN 'sgd' THEN 2 WHEN 'practical' THEN 3 ELSE 4 END`
      )
      .bind(moduleCode, subject)
      .all<{ kind: string; count: number }>();
    return res.results || [];
  }

  async listDriveFilesForModuleSubjectKind(
    moduleCode: string,
    subject: string,
    kind: string
  ): Promise<DriveFileRecord[]> {
    const res = await this.db
      .prepare(
        "SELECT * FROM drive_files WHERE module_code = ? AND section = 'subject' AND subject = ? AND kind = ? ORDER BY title ASC"
      )
      .bind(moduleCode, subject, kind)
      .all<DriveFileRecord>();
    return res.results || [];
  }

  async listDriveWeekLectureSubjects(moduleCode = 'RS'): Promise<Array<{ subject: string; count: number }>> {
    const res = await this.db
      .prepare(
        "SELECT subject, COUNT(*) as count FROM drive_files WHERE module_code = ? AND section = 'week' AND kind = 'lecture' AND LOWER(TRIM(subject)) != 'flipped lectures links' GROUP BY subject ORDER BY subject ASC"
      )
      .bind(moduleCode)
      .all<{ subject: string; count: number }>();
    return res.results || [];
  }

  async listDriveWeekLecturesForSubject(moduleCode: string, subject: string): Promise<DriveFileRecord[]> {
    const res = await this.db
      .prepare(
        "SELECT * FROM drive_files WHERE module_code = ? AND section = 'week' AND kind = 'lecture' AND LOWER(TRIM(subject)) = LOWER(TRIM(?)) ORDER BY week_num ASC, title ASC"
      )
      .bind(moduleCode, subject)
      .all<DriveFileRecord>();
    return res.results || [];
  }

  async listDriveSubjectsForWeek(moduleCode: string, weekNum: number): Promise<Array<{ subject: string; count: number }>> {
    const res = await this.db
      .prepare(
        "SELECT subject, COUNT(*) as count FROM drive_files WHERE module_code = ? AND section = 'week' AND week_num = ? AND LOWER(TRIM(subject)) != 'flipped lectures links' GROUP BY subject ORDER BY subject ASC"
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

  async listDriveFormativeFiles(moduleCode = 'RS'): Promise<DriveFileRecord[]> {
    const res = await this.db
      .prepare("SELECT * FROM drive_files WHERE module_code = ? AND section = 'formative' ORDER BY title ASC")
      .bind(moduleCode)
      .all<DriveFileRecord>();
    return res.results || [];
  }

  async listDrivePracticalSubjects(moduleCode = 'RS'): Promise<Array<{ subject: string; count: number }>> {
    const res = await this.db
      .prepare(
        `SELECT subject, COUNT(*) as count FROM drive_files
         WHERE module_code = ? AND (section = 'practical' OR kind = 'practical')
           AND drive_id NOT LIKE 'video_only:%' AND drive_id NOT LIKE 'rs_vid_%'
         GROUP BY subject ORDER BY subject ASC`
      )
      .bind(moduleCode)
      .all<{ subject: string; count: number }>();
    return res.results || [];
  }

  async listDrivePracticalFiles(moduleCode: string, subject: string): Promise<DriveFileRecord[]> {
    const res = await this.db
      .prepare(
        `SELECT * FROM drive_files
         WHERE module_code = ? AND (section = 'practical' OR kind = 'practical') AND LOWER(TRIM(subject)) = LOWER(TRIM(?))
           AND drive_id NOT LIKE 'video_only:%' AND drive_id NOT LIKE 'rs_vid_%'
         ORDER BY week_num ASC, title ASC`
      )
      .bind(moduleCode, subject)
      .all<DriveFileRecord>();
    return res.results || [];
  }

  async listDriveSgdSubjects(moduleCode = 'RS'): Promise<Array<{ subject: string; count: number }>> {
    const res = await this.db
      .prepare(
        `SELECT subject, COUNT(*) as count FROM drive_files
         WHERE module_code = ? AND kind = 'sgd'
           AND drive_id NOT LIKE 'video_only:%' AND drive_id NOT LIKE 'rs_vid_%'
         GROUP BY subject ORDER BY subject ASC`
      )
      .bind(moduleCode)
      .all<{ subject: string; count: number }>();
    return res.results || [];
  }

  async listDriveSgdFiles(moduleCode: string, subject: string): Promise<DriveFileRecord[]> {
    const res = await this.db
      .prepare(
        `SELECT * FROM drive_files
         WHERE module_code = ? AND kind = 'sgd' AND LOWER(TRIM(subject)) = LOWER(TRIM(?))
           AND drive_id NOT LIKE 'video_only:%' AND drive_id NOT LIKE 'rs_vid_%'
         ORDER BY week_num ASC, title ASC`
      )
      .bind(moduleCode, subject)
      .all<DriveFileRecord>();
    return res.results || [];
  }

  async listDriveOverviewFiles(moduleCode = 'RS'): Promise<DriveFileRecord[]> {
    const res = await this.db
      .prepare(
        `SELECT * FROM drive_files
         WHERE UPPER(module_code) = UPPER(?) AND section = 'general'
           AND drive_id NOT LIKE 'video_only:%' AND drive_id NOT LIKE 'rs_vid_%'
         ORDER BY title ASC`
      )
      .bind(moduleCode)
      .all<DriveFileRecord>();
    return res.results || [];
  }

  async listRsCurriculum(opts?: { weekNum?: number; subject?: string; moduleCode?: string }): Promise<{
    moduleCode: string;
    driveFiles: DriveFileRecord[];
    timetableLectures: Array<{ week: string; date: string | null; day: string; course: string; session_type: string; instructor: string }>;
  }> {
    const mod = normalizeModuleCode(opts?.moduleCode);
    const dfClauses = ['UPPER(module_code) = ?', "drive_id NOT LIKE 'video_only:%'", "drive_id NOT LIKE 'rs_vid_%'"];
    const dfParams: Array<string | number> = [mod];
    if (opts?.weekNum && opts.weekNum > 0) {
      dfClauses.push('week_num = ?');
      dfParams.push(opts.weekNum);
    }
    if (opts?.subject?.trim()) {
      dfClauses.push('LOWER(subject) LIKE LOWER(?)');
      dfParams.push(`%${opts.subject.trim()}%`);
    }

    const schedClauses = ["UPPER(module_name) = ?", "LOWER(session_type) IN ('lecture', 'flipped')"];
    const schedParams: Array<string | number> = [mod];
    if (opts?.weekNum && opts.weekNum > 0) {
      schedClauses.push('LOWER(week_label) LIKE LOWER(?)');
      schedParams.push(`%${opts.weekNum}%`);
    }
    if (opts?.subject?.trim()) {
      schedClauses.push('LOWER(course) LIKE LOWER(?)');
      schedParams.push(`%${opts.subject.trim()}%`);
    }

    const [dfRes, schedRes] = await Promise.all([
      this.db
        .prepare(`SELECT * FROM drive_files WHERE ${dfClauses.join(' AND ')} ORDER BY week_num ASC, subject ASC, kind ASC, title ASC LIMIT 120`)
        .bind(...dfParams)
        .all<DriveFileRecord>(),
      this.db
        .prepare(
          `SELECT week_label, session_date, day_of_week, course, session_type, instructor
           FROM schedule_entries
           WHERE ${schedClauses.join(' AND ')}
           ORDER BY COALESCE(session_date, '9999-99-99') ASC, id ASC
           LIMIT 120`
        )
        .bind(...schedParams)
        .all<{ week_label: string; session_date: string | null; day_of_week: string; course: string; session_type: string; instructor: string }>(),
    ]);

    const driveFiles = [...(dfRes.results || [])];
    const schedRows = schedRes.results || [];
    if (opts?.weekNum && opts.weekNum > 0 && schedRows.length > 0) {
      const xClauses = [
        'UPPER(module_code) = ?',
        "drive_id NOT LIKE 'video_only:%'",
        "drive_id NOT LIKE 'rs_vid_%'",
        "drive_url LIKE '%/file/d/%'",
        "LOWER(kind) = 'lecture'",
      ];
      const xParams: Array<string | number> = [mod];
      if (opts?.subject?.trim()) {
        xClauses.push('LOWER(subject) LIKE LOWER(?)');
        xParams.push(`%${opts.subject.trim()}%`);
      }
      const allModRes = await this.db
        .prepare(`SELECT * FROM drive_files WHERE ${xClauses.join(' AND ')} ORDER BY week_num ASC, subject ASC, kind ASC, title ASC LIMIT 120`)
        .bind(...xParams)
        .all<DriveFileRecord>();
      const seenIds = new Set(driveFiles.map((f) => f.id));
      for (const f of allModRes.results || []) {
        if (seenIds.has(f.id)) continue;
        if (schedRows.some((s) => matchTimetableCourseToDriveFile(cleanCourseTitle(s.course), f))) {
          seenIds.add(f.id);
          driveFiles.push(f);
        }
      }
    }

    return {
      moduleCode: mod,
      driveFiles,
      timetableLectures: schedRows.map((s) => ({
        week: s.week_label,
        date: s.session_date,
        day: s.day_of_week,
        course: cleanCourseTitle(s.course),
        session_type: s.session_type,
        instructor: s.instructor,
      })),
    };
  }

  async getDriveFileById(id: number): Promise<DriveFileRecord | null> {
    return (await this.db.prepare('SELECT * FROM drive_files WHERE id = ?').bind(id).first<DriveFileRecord>()) || null;
  }

  async upsertDriveFilesBatch(
    rows: Array<{
      module_code: string;
      section: string;
      week_num: number;
      subject: string;
      kind: string;
      title: string;
      drive_id: string;
      drive_url: string;
      mime_type: string;
    }>
  ): Promise<{
    addedFiles: Array<{
      module_code: string;
      subject: string;
      week_num: number;
      kind: string;
      title: string;
      drive_url: string;
    }>;
    updatedFiles: number;
    retiredPlaceholders: number;
  }> {
    if (!rows.length) return { addedFiles: [], updatedFiles: 0, retiredPlaceholders: 0 };
    const mods = Array.from(new Set(rows.map((r) => r.module_code.toUpperCase())));
    const existingMap = new Map<
      string,
      { id: number; section: string; week_num: number; subject: string; kind: string; title: string }
    >();
    const placeholders: Array<{ id: number; module_code: string; week_num: number; subject: string; title: string }> = [];

    for (const mod of mods) {
      const exRes = await this.db
        .prepare(
          'SELECT id, module_code, section, week_num, subject, kind, title, drive_id FROM drive_files WHERE UPPER(module_code) = ?'
        )
        .bind(mod)
        .all<{
          id: number;
          module_code: string;
          section: string;
          week_num: number;
          subject: string;
          kind: string;
          title: string;
          drive_id: string;
        }>();
      for (const ex of exRes.results || []) {
        existingMap.set(ex.drive_id, ex);
        if (ex.drive_id.startsWith('video_only:') || ex.drive_id.startsWith('rs_vid_')) {
          placeholders.push(ex);
        }
      }
    }

    const addedFiles: Array<{
      module_code: string;
      subject: string;
      week_num: number;
      kind: string;
      title: string;
      drive_url: string;
    }> = [];
    let updatedFiles = 0;
    const retiredIds = new Set<number>();

    for (const r of rows) {
      const prev = existingMap.get(r.drive_id);
      if (!prev) {
        addedFiles.push({
          module_code: r.module_code,
          subject: r.subject,
          week_num: r.week_num,
          kind: r.kind,
          title: r.title,
          drive_url: r.drive_url,
        });
      } else if (
        prev.kind !== r.kind ||
        prev.week_num !== r.week_num ||
        prev.subject !== r.subject ||
        prev.section !== r.section ||
        prev.title !== r.title
      ) {
        updatedFiles++;
      }

      // Only real lecture slides (never SGDs, practicals, formatives, or supplementary playlist PDFs) retire video_only lecture placeholders
      if (
        r.kind === 'lecture' &&
        !/supplementary\s*playlist/i.test(r.title) &&
        !r.drive_id.startsWith('video_only:') &&
        !r.drive_id.startsWith('rs_vid_') &&
        placeholders.length
      ) {
        const rNorm = normalizeForSubstr(r.title);
        const rToks = extractMatchTokens(r.title);
        const rTokSet = new Set(rToks);
        const rSubj = r.subject.trim().toLowerCase();
        const rIsCond = rNorm.includes('conducting');
        const rIsRespPart = rNorm.includes('respiratory part') || rNorm.includes('respiratory portion');
        const rPartNum = r.title.match(/\b(?:part|pt)\s*([123])\b/i)?.[1];

        for (const ph of placeholders) {
          if (retiredIds.has(ph.id)) continue;
          if (ph.module_code.toUpperCase() !== r.module_code.toUpperCase()) continue;
          if (r.week_num > 0 && ph.week_num > 0 && ph.week_num !== r.week_num) continue;
          if (rSubj && ph.subject.trim().toLowerCase() !== rSubj) continue;

          const pNorm = normalizeForSubstr(ph.title);
          const pIsCond = pNorm.includes('conducting');
          const pIsRespPart = pNorm.includes('respiratory portion') || pNorm.includes('respiratory part');
          if ((pIsRespPart && rIsCond && !rIsRespPart) || (pIsCond && rIsRespPart && !rIsCond)) continue;

          const pPartNum = ph.title.match(/\b(?:part|pt)\s*([123])\b/i)?.[1];
          if (rPartNum && pPartNum && rPartNum !== pPartNum) continue;

          const pToks = extractMatchTokens(ph.title);
          const overlap = pToks.filter((t) => rTokSet.has(t)).length;
          if (
            (pToks.length > 0 && overlap === pToks.length) ||
            overlap >= 2 ||
            (pToks.length <= 2 && rToks.length <= 2 && overlap >= 1) ||
            (pIsCond && rIsCond) ||
            (pIsRespPart && rIsRespPart)
          ) {
            retiredIds.add(ph.id);
          }
        }
      }
    }

    for (const pid of retiredIds) {
      await this.db.prepare('DELETE FROM drive_files WHERE id = ?').bind(pid).run();
    }

    const now = Date.now();
    const BATCH = 8; // 8 * 10 = 80 params (well below SQLite 100 bind limit)
    for (let i = 0; i < rows.length; i += BATCH) {
      const slice = rows.slice(i, i + BATCH);
      const placeholdersSql = slice.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
      const params: Array<string | number> = [];
      for (const r of slice) {
        params.push(
          r.module_code,
          r.section,
          r.week_num,
          r.subject,
          r.kind,
          r.title,
          r.drive_id,
          r.drive_url,
          r.mime_type,
          now
        );
      }
      await this.db
        .prepare(
          `INSERT INTO drive_files (module_code, section, week_num, subject, kind, title, drive_id, drive_url, mime_type, created_at)
           VALUES ${placeholdersSql}
           ON CONFLICT(drive_id) DO UPDATE SET
             module_code = excluded.module_code,
             section = excluded.section,
             week_num = excluded.week_num,
             subject = excluded.subject,
             kind = excluded.kind,
             title = excluded.title,
             drive_url = excluded.drive_url,
             mime_type = excluded.mime_type`
        )
        .bind(...params)
        .run();
    }

    const capRetired = await this.dedupeLecturePlaceholders(mods[0] || 'RS');
    return { addedFiles, updatedFiles, retiredPlaceholders: retiredIds.size + capRetired };
  }

  /**
   * Permanent duplicate guard. The timetable is the source of truth for how many lectures a subject has per week.
   * If real slide files + video-only placeholders exceed that count, surplus placeholders are removed
   * (most similar to a real file first), regardless of how the files are titled.
   */
  async dedupeLecturePlaceholders(moduleCode: string): Promise<number> {
    const mod = moduleCode.toUpperCase();
    const [schedRes, filesRes] = await Promise.all([
      this.db
        .prepare(
          "SELECT week_label, course FROM schedule_entries WHERE UPPER(module_name) = ? AND LOWER(session_type) IN ('lecture','flipped')"
        )
        .bind(mod)
        .all<{ week_label: string; course: string }>(),
      this.db
        .prepare(
          "SELECT id, week_num, subject, title, drive_id FROM drive_files WHERE UPPER(module_code) = ? AND kind = 'lecture' AND section = 'week' AND week_num > 0"
        )
        .bind(mod)
        .all<{ id: number; week_num: number; subject: string; title: string; drive_id: string }>(),
    ]);

    const cap = new Map<string, number>();
    for (const s of schedRes.results || []) {
      const wk = Number(String(s.week_label || '').match(/(\d+)/)?.[1] || 0);
      const clean = cleanCourseTitle(s.course);
      const di = clean.indexOf(' — ');
      const subj = (di >= 0 ? clean.slice(0, di) : '').trim().toLowerCase();
      if (!wk || !subj) continue;
      const k = `${wk}|${subj}`;
      cap.set(k, (cap.get(k) || 0) + 1);
    }

    const groups = new Map<string, { real: typeof filesRes.results; ph: typeof filesRes.results }>();
    for (const f of filesRes.results || []) {
      const k = `${f.week_num}|${f.subject.trim().toLowerCase()}`;
      if (!cap.has(k)) continue;
      if (!groups.has(k)) groups.set(k, { real: [], ph: [] });
      const isPh = f.drive_id.startsWith('video_only:') || f.drive_id.startsWith('rs_vid_');
      if (isPh) groups.get(k)!.ph.push(f);
      else if (!/supplementary\s*playlist/i.test(f.title)) groups.get(k)!.real.push(f);
    }

    let removed = 0;
    for (const [k, g] of groups) {
      if (!g.ph.length) continue;
      let surplus = g.real.length + g.ph.length - (cap.get(k) || 0);
      if (surplus <= 0) continue;
      const realToks = g.real.map((r) => new Set(extractMatchTokens(r.title)));
      const scored = g.ph
        .map((p) => {
          const pt = extractMatchTokens(p.title);
          let best = 0;
          for (const rt of realToks) best = Math.max(best, pt.filter((t) => rt.has(t)).length);
          return { p, best };
        })
        .sort((a, b) => b.best - a.best);
      for (const { p } of scored) {
        if (surplus <= 0) break;
        await this.db.prepare('DELETE FROM drive_files WHERE id = ?').bind(p.id).run();
        surplus--;
        removed++;
      }
    }
    return removed;
  }

  async pruneRemovedRealDriveFiles(
    moduleCode: string,
    seenRealDriveIds: string[],
    scope?: { weekNum?: number; subject?: string; subjects?: string[]; section?: string; allowEmpty?: boolean }
  ): Promise<number> {
    if (!seenRealDriveIds.length && !scope?.allowEmpty) return 0;
    const seen = new Set(seenRealDriveIds);
    const clauses = [
      'UPPER(module_code) = UPPER(?)',
      "drive_id NOT LIKE 'video_only:%'",
      "drive_id NOT LIKE 'rs_vid_%'",
    ];
    const params: Array<string | number> = [moduleCode];
    if (scope?.weekNum && scope.weekNum > 0) {
      clauses.push('week_num = ?');
      params.push(scope.weekNum);
    }
    if (scope?.subject) {
      clauses.push('LOWER(TRIM(subject)) = LOWER(TRIM(?))');
      params.push(scope.subject);
    } else if (scope?.subjects && scope.subjects.length > 0) {
      const cleaned = Array.from(new Set(scope.subjects.map((s) => s.trim()).filter(Boolean)));
      if (cleaned.length > 0) {
        clauses.push(`LOWER(TRIM(subject)) IN (${cleaned.map(() => 'LOWER(TRIM(?))').join(', ')})`);
        params.push(...cleaned);
      }
    }
    if (scope?.section) {
      clauses.push('section = ?');
      params.push(scope.section);
    }
    const res = await this.db
      .prepare(`SELECT id, drive_id FROM drive_files WHERE ${clauses.join(' AND ')}`)
      .bind(...params)
      .all<{ id: number; drive_id: string }>();
    let removed = 0;
    for (const row of res.results || []) {
      if (!seen.has(row.drive_id)) {
        await this.db.prepare('DELETE FROM drive_files WHERE id = ?').bind(row.id).run();
        removed++;
      }
    }
    return removed;
  }

  // ---------- Per-Lecture Videos, Extra Materials & Global Search ----------
  async findLectureVideos(moduleCode: string, subject: string, lectureTitle: string): Promise<LectureVideoRecord[]> {
    const mod = (moduleCode || 'RS').trim().toUpperCase();
    const res = await this.db
      .prepare(
        "SELECT * FROM lecture_videos WHERE UPPER(module_code) = ? ORDER BY CASE UPPER(COALESCE(tier,'MAIN')) WHEN 'MAIN' THEN 0 ELSE 1 END, is_playlist_fallback ASC, id ASC"
      )
      .bind(mod)
      .all<LectureVideoRecord>();
    const rows = res.results || [];
    if (!rows.length) return [];

    const cleanSubj = normalizeForSubstr(subject);
    const titleNorm = normalizeForSubstr(lectureTitle);
    const titleToks = new Set(extractMatchTokens(lectureTitle));

    // Group rows by distinct lecture_title and score each lecture_title against the file title
    const byLecture = new Map<string, { score: number; items: LectureVideoRecord[] }>();
    for (const r of rows) {
      const rSubjNorm = normalizeForSubstr(r.subject);
      const subjMatches =
        !cleanSubj || !rSubjNorm || cleanSubj.includes(rSubjNorm) || rSubjNorm.includes(cleanSubj);
      if (!subjMatches) continue;
      const subjBonus = cleanSubj && rSubjNorm ? 3 : 0;
      const lecNorm = normalizeForSubstr(r.lecture_title);
      const lecToks = new Set(extractMatchTokens(`${r.lecture_title} ${r.match_keywords}`));

      let overlap = 0;
      for (const tok of titleToks) {
        if (lecToks.has(tok) || (tok.length >= 4 && lecNorm.includes(tok))) overlap++;
      }
      for (const ltok of lecToks) {
        if (ltok.length >= 4 && titleNorm.includes(ltok)) overlap += 0.5;
      }

      const exactSubstr =
        (titleNorm.length >= 6 && lecNorm.includes(titleNorm)) || (lecNorm.length >= 6 && titleNorm.includes(lecNorm));
      const fileNum = lectureTitle.match(/\b([123])\b/)?.[1];
      const lecNum = r.lecture_title.match(/\b([123])\b/)?.[1];
      const numBonus = fileNum && lecNum ? (fileNum === lecNum ? 4 : -3) : 0;

      // Guard Conducting vs Respiratory Portion collision in Histology
      const titleIsConducting = titleNorm.includes('conducting');
      const titleIsRespPortion =
        titleNorm.includes('respiratory part') || titleNorm.includes('respiratory portion');
      const lecIsConducting = lecNorm.includes('conducting');
      const lecIsRespPortion = lecNorm.includes('respiratory portion') || lecNorm.includes('respiratory part');
      const histologyGuard =
        (titleIsRespPortion && lecIsConducting && !lecIsRespPortion) ||
        (titleIsConducting && lecIsRespPortion && !lecIsConducting)
          ? -12
          : (titleIsRespPortion && lecIsRespPortion) || (titleIsConducting && lecIsConducting)
            ? 8
            : 0;

      if (!exactSubstr && overlap < 1.5 && !(subjBonus > 0 && overlap >= 1)) continue;

      const score = overlap * 3 + (exactSubstr ? 12 : 0) + subjBonus + numBonus + histologyGuard;
      const cur = byLecture.get(r.lecture_title);
      if (!cur) {
        byLecture.set(r.lecture_title, { score, items: [r] });
      } else {
        if (score > cur.score) cur.score = score;
        cur.items.push(r);
      }
    }

    if (byLecture.size) {
      const sortedGroups = Array.from(byLecture.values()).sort((a, b) => b.score - a.score);
      return sortedGroups[0].items.slice(0, 15);
    }

    // Zero-empty fallback: map matching subject YouTube playlists so no lecture card ever lacks videos
    const plRes = await this.db
      .prepare('SELECT * FROM study_playlists WHERE UPPER(module_name) = ? ORDER BY id ASC')
      .bind(mod)
      .all<StudyPlaylist>();
    const pls = plRes.results || [];
    const subjMatched = pls.filter((p) => {
      const pSubj = normalizeForSubstr(p.subject);
      return cleanSubj && pSubj && (cleanSubj.includes(pSubj) || pSubj.includes(cleanSubj));
    });
    const pickedPls = (cleanSubj ? subjMatched : pls).filter((p) => p.url && /^https?:\/\//i.test(p.url)).slice(0, 3);
    return pickedPls.map((p, idx) => ({
      id: -(idx + 1),
      module_code: mod,
      subject: p.subject || subject,
      week_label: '',
      lecture_title: lectureTitle,
      match_keywords: '',
      channel_name: p.instructor || p.title || 'YouTube Playlist',
      tier: 'ALT',
      video_title: p.title,
      video_url: p.url,
      duration: '',
      timestamp_hint: '',
      playlist_title: p.title,
      is_playlist_fallback: 1,
      created_at: p.created_at,
    }));
  }

  async listExtraMaterialCategories(): Promise<Array<{ category: string; count: number }>> {
    const res = await this.db
      .prepare(
        `SELECT category, COUNT(*) as count FROM extra_materials
         GROUP BY category
         ORDER BY CASE category
           WHEN 'nagi' THEN 1
           WHEN 'qbanks' THEN 2
           WHEN 'practical_extra' THEN 3
           WHEN 'anki' THEN 4
           WHEN 'pdfs' THEN 5
           WHEN 'telegram' THEN 6
           ELSE 7 END`
      )
      .all<{ category: string; count: number }>();
    return res.results || [];
  }

  async listExtraMaterialsByCategory(category: string): Promise<ExtraMaterialRecord[]> {
    const res = await this.db
      .prepare('SELECT * FROM extra_materials WHERE category = ? ORDER BY id ASC')
      .bind(category)
      .all<ExtraMaterialRecord>();
    return res.results || [];
  }

  async globalSearch(query: string, limitPerSection = 6): Promise<GlobalSearchResult> {
    const clean = String(query || '').trim();
    if (!clean) return { files: [], videos: [], playlists: [], materials: [], slides: [] };
    const tokens = clean
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.replace(/[^a-z0-9\u0600-\u06ff._-]/gi, ''))
      .filter((t) => t.length >= 2)
      .slice(0, 4);
    const terms = tokens.length ? tokens : [clean.toLowerCase()];
    const firstLike = `%${terms[0]}%`;

    const [filesRes, videosRes, plRes, matRes, rawSlideHits] = await Promise.all([
      this.db
        .prepare(
          `SELECT * FROM drive_files
           WHERE LOWER(title) LIKE ? OR LOWER(subject) LIKE ? OR LOWER(module_code) LIKE ? OR LOWER(kind) LIKE ? OR LOWER(section) LIKE ?
           ORDER BY CASE module_code WHEN 'RS' THEN 1 WHEN 'CVS' THEN 2 ELSE 3 END, week_num ASC, title ASC
           LIMIT ?`
        )
        .bind(firstLike, firstLike, firstLike, firstLike, firstLike, 50)
        .all<DriveFileRecord>(),
      this.db
        .prepare(
          `SELECT * FROM lecture_videos
           WHERE LOWER(lecture_title) LIKE ? OR LOWER(video_title) LIKE ? OR LOWER(subject) LIKE ? OR LOWER(match_keywords) LIKE ?
           ORDER BY is_playlist_fallback ASC, id ASC
           LIMIT ?`
        )
        .bind(firstLike, firstLike, firstLike, firstLike, 40)
        .all<LectureVideoRecord>(),
      this.db
        .prepare(
          `SELECT * FROM study_playlists
           WHERE LOWER(title) LIKE ? OR LOWER(subject) LIKE ? OR LOWER(instructor) LIKE ? OR LOWER(videos_json) LIKE ?
           ORDER BY CASE module_name WHEN 'RS' THEN 1 ELSE 2 END, id ASC
           LIMIT ?`
        )
        .bind(firstLike, firstLike, firstLike, firstLike, 25)
        .all<StudyPlaylist>(),
      this.db
        .prepare(
          `SELECT * FROM extra_materials
           WHERE LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(subcategory) LIKE ?
           ORDER BY id ASC
           LIMIT ?`
        )
        .bind(firstLike, firstLike, firstLike, 30)
        .all<ExtraMaterialRecord>(),
      this.searchLectures(clean, undefined, 10, undefined, 'textbook', 'RS').catch(() => [] as LectureSearchHit[]),
    ]);

    const matchesAllTerms = (haystack: string) => {
      const h = haystack.toLowerCase();
      return terms.every((t) => h.includes(t));
    };

    const files = (filesRes.results || [])
      .filter((f) =>
        matchesAllTerms(
          `${f.module_code} ${f.subject} ${f.kind} ${f.section} ${f.week_num > 0 ? `week ${f.week_num} w${f.week_num}` : ''} ${f.title}`
        )
      )
      .slice(0, limitPerSection);
    const videos = (videosRes.results || [])
      .filter((v) => matchesAllTerms(`${v.subject} ${v.lecture_title} ${v.video_title} ${v.match_keywords}`))
      .slice(0, limitPerSection);
    const playlists = (plRes.results || [])
      .filter((p) => matchesAllTerms(`${p.subject} ${p.title} ${p.instructor} ${p.videos_json}`))
      .slice(0, limitPerSection);
    const materials = (matRes.results || [])
      .filter((m) => matchesAllTerms(`${m.category} ${m.subcategory} ${m.title} ${m.description}`))
      .slice(0, limitPerSection);

    const buildSnippet = (raw: string): string => {
      const flat = String(raw || '').replace(/\s+/g, ' ').trim();
      if (!flat) return '';
      const lower = flat.toLowerCase();
      let matchPos = -1;
      for (const term of terms) {
        const idx = lower.indexOf(term);
        if (idx >= 0 && (matchPos < 0 || idx < matchPos)) matchPos = idx;
      }
      if (matchPos < 0) return flat.slice(0, 175).trim() + (flat.length > 175 ? '…' : '');
      const start = Math.max(0, matchPos - 55);
      const end = Math.min(flat.length, start + 175);
      return `${start > 0 ? '…' : ''}${flat.slice(start, end).trim()}${end < flat.length ? '…' : ''}`;
    };

    const slideByLecture = new Map<string, { hit: SlideSearchHit; termScore: number }>();
    for (const h of rawSlideHits || []) {
      const hay = `${h.title} ${h.subject} ${h.excerpt}`.toLowerCase();
      const termScore = terms.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
      if (terms.length > 1 && termScore === 0) continue;
      const mId = String(h.lecture_id || '').match(/^rs_df_(\d+)$/);
      const driveFileId = mId ? Number(mId[1]) : null;
      const prev = slideByLecture.get(h.lecture_id);
      if (!prev || termScore > prev.termScore) {
        slideByLecture.set(h.lecture_id, {
          hit: {
            lecture_id: h.lecture_id,
            drive_file_id: driveFileId,
            title: h.title,
            subject: h.subject,
            snippet: buildSnippet(h.excerpt),
          },
          termScore,
        });
      }
    }
    const slides = Array.from(slideByLecture.values())
      .sort((a, b) => b.termScore - a.termScore)
      .map((x) => x.hit)
      .slice(0, Math.min(4, limitPerSection));

    return { files, videos, playlists, materials, slides };
  }

  async getAllLectureChunks(lectureId: string): Promise<string[]> {
    try {
      const res = await this.db
        .prepare('SELECT content FROM lecture_chunks WHERE lecture_id = ? ORDER BY chunk_index ASC')
        .bind(lectureId)
        .all<{ content: string }>();
      return (res.results || []).map((r) => r.content).filter(Boolean);
    } catch {
      return [];
    }
  }

  async getLectureSummary(
    driveFileId: number,
    lang: 'en' | 'ar'
  ): Promise<{ summary_html: string; model: string; updated_at: number } | null> {
    try {
      const row = await this.db
        .prepare('SELECT summary_html, model, updated_at FROM lecture_summaries WHERE drive_file_id = ? AND lang = ? LIMIT 1')
        .bind(driveFileId, lang)
        .first<{ summary_html: string; model: string; updated_at: number }>();
      return row ?? null;
    } catch {
      return null;
    }
  }

  async upsertLectureSummary(driveFileId: number, lang: 'en' | 'ar', summaryHtml: string, model: string): Promise<void> {
    const now = Date.now();
    await this.db
      .prepare(
        `INSERT INTO lecture_summaries (drive_file_id, lang, summary_html, model, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(drive_file_id, lang) DO UPDATE SET
           summary_html = excluded.summary_html,
           model = excluded.model,
           updated_at = excluded.updated_at`
      )
      .bind(driveFileId, lang, summaryHtml, model, now)
      .run();
  }

  async getLectureAudio(driveFileId: number): Promise<LectureAudioRecord | null> {
    try {
      const row = await this.db
        .prepare('SELECT * FROM lecture_audio_recordings WHERE drive_file_id = ? LIMIT 1')
        .bind(driveFileId)
        .first<LectureAudioRecord>();
      return row ?? null;
    } catch {
      return null;
    }
  }

  async listLectureAudio(): Promise<LectureAudioRecord[]> {
    try {
      const res = await this.db
        .prepare('SELECT * FROM lecture_audio_recordings ORDER BY created_at DESC')
        .all<LectureAudioRecord>();
      return res.results || [];
    } catch {
      return [];
    }
  }

  async upsertLectureAudio(rec: Omit<LectureAudioRecord, 'created_at'>): Promise<void> {
    const now = Date.now();
    await this.db
      .prepare(
        `INSERT INTO lecture_audio_recordings (drive_file_id, title, performer, duration_sec, file_id, caption, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(drive_file_id) DO UPDATE SET
           title = excluded.title,
           performer = excluded.performer,
           duration_sec = excluded.duration_sec,
           file_id = excluded.file_id,
           caption = excluded.caption`
      )
      .bind(rec.drive_file_id, rec.title, rec.performer, rec.duration_sec, rec.file_id, rec.caption, now)
      .run();
  }

  async setDriveFileTgId(id: number, tgFileId: string): Promise<void> {
    await this.db
      .prepare('UPDATE drive_files SET tg_file_id = ? WHERE id = ?')
      .bind(tgFileId, id)
      .run();
  }

  async getDriveFileByDriveId(driveId: string): Promise<DriveFileRecord | null> {
    const row = await this.db
      .prepare('SELECT * FROM drive_files WHERE drive_id = ? LIMIT 1')
      .bind(driveId)
      .first<DriveFileRecord>();
    return row ?? null;
  }

  async listModuleDriveFiles(moduleCode = 'RS'): Promise<DriveFileRecord[]> {
    const res = await this.db
      .prepare(
        `SELECT * FROM drive_files
         WHERE UPPER(module_code) = ?
           AND drive_id NOT LIKE 'video_only:%'
           AND drive_id NOT LIKE 'rs_vid_%'
         ORDER BY week_num ASC, subject ASC, title ASC`
      )
      .bind((moduleCode || 'RS').toUpperCase())
      .all<DriveFileRecord>();
    return res.results || [];
  }

  async getUserStreak(chatJid: string): Promise<UserStreakRecord> {
    const row = await this.db
      .prepare('SELECT * FROM user_streaks WHERE chat_jid = ? LIMIT 1')
      .bind(chatJid)
      .first<UserStreakRecord>();
    return (
      row ?? {
        chat_jid: chatJid,
        current_streak: 0,
        best_streak: 0,
        total_correct: 0,
        total_answered: 0,
        last_completed_day: '',
        updated_at: 0,
      }
    );
  }

  async recordDailyQuizCompletion(
    chatJid: string,
    dayKey: string,
    yesterdayKey: string,
    correctDelta: number,
    totalDelta: number
  ): Promise<UserStreakRecord> {
    const cur = await this.getUserStreak(chatJid);
    let nextStreak = cur.current_streak || 0;
    if (cur.last_completed_day === dayKey) {
      nextStreak = Math.max(1, cur.current_streak);
    } else if (cur.last_completed_day === yesterdayKey) {
      nextStreak = (cur.current_streak || 0) + 1;
    } else {
      nextStreak = 1;
    }
    const bestStreak = Math.max(cur.best_streak || 0, nextStreak);
    const totalCorrect = (cur.total_correct || 0) + Math.max(0, correctDelta);
    const totalAnswered = (cur.total_answered || 0) + Math.max(0, totalDelta);
    const now = Date.now();
    await this.db
      .prepare(
        `INSERT INTO user_streaks (chat_jid, current_streak, best_streak, total_correct, total_answered, last_completed_day, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(chat_jid) DO UPDATE SET
           current_streak = excluded.current_streak,
           best_streak = excluded.best_streak,
           total_correct = excluded.total_correct,
           total_answered = excluded.total_answered,
           last_completed_day = excluded.last_completed_day,
           updated_at = excluded.updated_at`
      )
      .bind(chatJid, nextStreak, bestStreak, totalCorrect, totalAnswered, dayKey, now)
      .run();
    return {
      chat_jid: chatJid,
      current_streak: nextStreak,
      best_streak: bestStreak,
      total_correct: totalCorrect,
      total_answered: totalAnswered,
      last_completed_day: dayKey,
      updated_at: now,
    };
  }

  async recordUserMistake(
    chatJid: string,
    questionId: string,
    lectureSource: string,
    subject: string,
    weekNum: number
  ): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO user_mistakes (chat_jid, question_id, lecture_source, subject, week_num, resolved, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)
         ON CONFLICT(chat_jid, question_id) DO UPDATE SET
           resolved = 0,
           lecture_source = excluded.lecture_source,
           created_at = excluded.created_at`
      )
      .bind(chatJid, questionId, lectureSource, subject, weekNum, Date.now())
      .run();
  }

  async resolveUserMistake(chatJid: string, questionId: string): Promise<void> {
    await this.db
      .prepare('UPDATE user_mistakes SET resolved = 1 WHERE chat_jid = ? AND question_id = ?')
      .bind(chatJid, questionId)
      .run();
  }

  async listUserMistakes(chatJid: string, limit = 20): Promise<UserMistakeRecord[]> {
    const res = await this.db
      .prepare('SELECT * FROM user_mistakes WHERE chat_jid = ? AND resolved = 0 ORDER BY created_at DESC LIMIT ?')
      .bind(chatJid, limit)
      .all<UserMistakeRecord>();
    return res.results || [];
  }

  async toggleLectureStudied(chatJid: string, driveFileId: number): Promise<{ studied: boolean }> {
    const existing = await this.db
      .prepare('SELECT drive_file_id FROM user_lecture_progress WHERE chat_jid = ? AND drive_file_id = ? LIMIT 1')
      .bind(chatJid, driveFileId)
      .first<{ drive_file_id: number }>();
    if (existing) {
      await this.db
        .prepare('DELETE FROM user_lecture_progress WHERE chat_jid = ? AND drive_file_id = ?')
        .bind(chatJid, driveFileId)
        .run();
      return { studied: false };
    }
    await this.db
      .prepare('INSERT OR REPLACE INTO user_lecture_progress (chat_jid, drive_file_id, completed_at) VALUES (?, ?, ?)')
      .bind(chatJid, driveFileId, Date.now())
      .run();
    return { studied: true };
  }

  async setLectureStudied(chatJid: string, driveFileId: number, studied = true): Promise<{ studied: boolean }> {
    if (!studied) {
      await this.db
        .prepare('DELETE FROM user_lecture_progress WHERE chat_jid = ? AND drive_file_id = ?')
        .bind(chatJid, driveFileId)
        .run();
      return { studied: false };
    }
    await this.db
      .prepare('INSERT OR REPLACE INTO user_lecture_progress (chat_jid, drive_file_id, completed_at) VALUES (?, ?, ?)')
      .bind(chatJid, driveFileId, Date.now())
      .run();
    return { studied: true };
  }

  async listStudiedLectureIds(chatJid: string): Promise<number[]> {
    const res = await this.db
      .prepare('SELECT drive_file_id FROM user_lecture_progress WHERE chat_jid = ?')
      .bind(chatJid)
      .all<{ drive_file_id: number }>();
    return (res.results || []).map((r) => Number(r.drive_file_id));
  }

  async isLectureStudied(chatJid: string, driveFileId: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT 1 as ok FROM user_lecture_progress WHERE chat_jid = ? AND drive_file_id = ? LIMIT 1')
      .bind(chatJid, driveFileId)
      .first<{ ok: number }>();
    return Boolean(row?.ok);
  }

  async getEngagementAnalytics(): Promise<EngagementAnalytics> {
    const now = Date.now();
    const h24 = now - 86_400_000;
    const h48 = now - 2 * 86_400_000;
    const d7 = now - 7 * 86_400_000;
    const normLastSeen = `CASE WHEN typeof(last_seen_at)='text' THEN COALESCE(CAST(strftime('%s', last_seen_at) AS INTEGER) * 1000, 0) WHEN last_seen_at < 10000000000 THEN last_seen_at * 1000 ELSE last_seen_at END`;
    const normFirstSeen = `CASE WHEN typeof(first_seen_at)='text' THEN COALESCE(CAST(strftime('%s', first_seen_at) AS INTEGER) * 1000, 0) WHEN first_seen_at < 10000000000 THEN first_seen_at * 1000 ELSE first_seen_at END`;

    const [
      uStats,
      msgStats,
      dailyRes,
      grpRes,
      hrRes,
      stStats,
      topStreaksRes,
      progStats,
      topLecRes,
      misStats,
      hardSubjRes,
      bcastRes,
      aiStats,
      topModelsRes,
    ] = await Promise.all([
      this.db
        .prepare(
          `SELECT
             COUNT(*) AS totalUsers,
             SUM(CASE WHEN group_number IS NOT NULL AND group_number BETWEEN 1 AND 14 THEN 1 ELSE 0 END) AS groupedUsers,
             SUM(CASE WHEN (${normFirstSeen}) >= ? THEN 1 ELSE 0 END) AS new24h,
             SUM(CASE WHEN (${normFirstSeen}) >= ? THEN 1 ELSE 0 END) AS new7d,
             SUM(CASE WHEN (${normLastSeen}) >= ? THEN 1 ELSE 0 END) AS active24h,
             SUM(CASE WHEN (${normLastSeen}) >= ? THEN 1 ELSE 0 END) AS active7d,
             SUM(CASE WHEN (${normLastSeen}) < ? THEN 1 ELSE 0 END) AS dormant7d,
             SUM(COALESCE(messages_count, 0)) AS totalMessages
           FROM bot_users WHERE chat_jid LIKE 'tg:%'`
        )
        .bind(h24, d7, h24, d7, d7)
        .first<{
          totalUsers: number;
          groupedUsers: number;
          new24h: number;
          new7d: number;
          active24h: number;
          active7d: number;
          dormant7d: number;
          totalMessages: number;
        }>(),
      this.db
        .prepare(
          `SELECT
             SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS msgs24h,
             SUM(CASE WHEN created_at >= ? AND created_at < ? THEN 1 ELSE 0 END) AS msgsPrev24h,
             COUNT(*) AS msgs7d,
             SUM(CASE WHEN media_type = 'voice' THEN 1 ELSE 0 END) AS voice7d
           FROM messages
           WHERE role = 'user' AND chat_jid LIKE 'tg:%' AND created_at >= ?`
        )
        .bind(h24, h48, h24, d7)
        .first<{ msgs24h: number; msgsPrev24h: number; msgs7d: number; voice7d: number }>(),
      this.db
        .prepare(
          `SELECT DATE(created_at / 1000, 'unixepoch', '+2 hours') AS day, COUNT(*) AS msgs
           FROM messages
           WHERE role = 'user' AND chat_jid LIKE 'tg:%' AND created_at >= ?
           GROUP BY day
           ORDER BY day ASC
           LIMIT 7`
        )
        .bind(d7)
        .all<{ day: string; msgs: number }>(),
      this.db
        .prepare(
          `SELECT group_number,
                  COUNT(*) AS users,
                  SUM(CASE WHEN (${normLastSeen}) >= ? THEN 1 ELSE 0 END) AS active7d,
                  SUM(COALESCE(messages_count, 0)) AS msgs
           FROM bot_users
           WHERE group_number IS NOT NULL AND group_number BETWEEN 1 AND 14 AND chat_jid LIKE 'tg:%'
           GROUP BY group_number
           ORDER BY msgs DESC, group_number ASC`
        )
        .bind(d7)
        .all<{ group_number: number; users: number; active7d: number; msgs: number }>(),
      this.db
        .prepare(
          `SELECT CAST(strftime('%H', created_at / 1000, 'unixepoch', '+2 hours') AS INTEGER) AS hour, COUNT(*) AS msgs
           FROM messages
           WHERE role = 'user' AND chat_jid LIKE 'tg:%' AND created_at >= ?
           GROUP BY hour
           ORDER BY msgs DESC, hour ASC
           LIMIT 6`
        )
        .bind(d7)
        .all<{ hour: number; msgs: number }>(),
      this.db
        .prepare(
          `SELECT
             SUM(CASE WHEN current_streak > 0 THEN 1 ELSE 0 END) AS streakUsers,
             SUM(COALESCE(total_answered, 0)) AS totalAnswered,
             SUM(COALESCE(total_correct, 0)) AS totalCorrect
           FROM user_streaks`
        )
        .first<{ streakUsers: number; totalAnswered: number; totalCorrect: number }>(),
      this.db
        .prepare(
          `SELECT COALESCE(NULLIF(TRIM(u.first_name), ''), NULLIF(TRIM(u.username), ''), s.chat_jid) AS first_name,
                  u.group_number, s.current_streak, s.best_streak
           FROM user_streaks s
           LEFT JOIN bot_users u ON u.chat_jid = s.chat_jid
           WHERE s.current_streak > 0 OR s.best_streak > 0
           ORDER BY s.current_streak DESC, s.best_streak DESC, s.chat_jid ASC
           LIMIT 5`
        )
        .all<{ first_name: string; group_number: number | null; current_streak: number; best_streak: number }>(),
      this.db
        .prepare(
          `SELECT COUNT(*) AS totalChecks, COUNT(DISTINCT chat_jid) AS uniqueUsers
           FROM user_lecture_progress`
        )
        .first<{ totalChecks: number; uniqueUsers: number }>(),
      this.db
        .prepare(
          `SELECT COALESCE(d.title, 'Lecture #' || p.drive_file_id) AS title,
                  COALESCE(d.subject, '') AS subject,
                  COUNT(*) AS cnt
           FROM user_lecture_progress p
           LEFT JOIN drive_files d ON d.id = p.drive_file_id
           GROUP BY p.drive_file_id
           ORDER BY cnt DESC, p.drive_file_id ASC
           LIMIT 5`
        )
        .all<{ title: string; subject: string; cnt: number }>(),
      this.db
        .prepare(
          `SELECT
             SUM(CASE WHEN resolved = 0 THEN 1 ELSE 0 END) AS activeTotal,
             SUM(CASE WHEN resolved = 1 THEN 1 ELSE 0 END) AS resolvedTotal
           FROM user_mistakes`
        )
        .first<{ activeTotal: number; resolvedTotal: number }>(),
      this.db
        .prepare(
          `SELECT subject, COUNT(*) AS cnt
           FROM user_mistakes
           WHERE resolved = 0 AND subject != ''
           GROUP BY subject
           ORDER BY cnt DESC, subject ASC
           LIMIT 5`
        )
        .all<{ subject: string; cnt: number }>(),
      this.db
        .prepare(
          `SELECT id, kind, status, sent_count, total_targets, failed_count, updated_at
           FROM broadcast_jobs
           ORDER BY updated_at DESC
           LIMIT 8`
        )
        .all<{ id: string; kind: string; status: string; sent_count: number; total_targets: number; failed_count: number; updated_at: number }>(),
      this.db
        .prepare(
          `SELECT
             COUNT(*) AS turns24h,
             SUM(CASE WHEN had_error = 1 THEN 1 ELSE 0 END) AS errors24h,
             AVG(CASE WHEN latency_ms > 0 THEN latency_ms END) AS avgLatencyMs
           FROM chat_logs
           WHERE bot_kind = 'main' AND created_at >= ?`
        )
        .bind(h24)
        .first<{ turns24h: number; errors24h: number; avgLatencyMs: number | null }>(),
      this.db
        .prepare(
          `SELECT model, COUNT(*) AS cnt
           FROM chat_logs
           WHERE bot_kind = 'main' AND created_at >= ? AND model != ''
           GROUP BY model
           ORDER BY cnt DESC
           LIMIT 4`
        )
        .bind(h24)
        .all<{ model: string; cnt: number }>(),
    ]);

    const totalUsers = Number(uStats?.totalUsers || 0);
    const groupedUsers = Number(uStats?.groupedUsers || 0);
    const active24h = Number(uStats?.active24h || 0);
    const active7d = Number(uStats?.active7d || 0);
    const allGroups = (grpRes.results || []).map((g) => ({
      group_number: Number(g.group_number),
      users: Number(g.users || 0),
      active7d: Number(g.active7d || 0),
      msgs: Number(g.msgs || 0),
    }));

    return {
      totalUsers,
      groupedUsers,
      unsetGroupUsers: Math.max(0, totalUsers - groupedUsers),
      new24h: Number(uStats?.new24h || 0),
      new7d: Number(uStats?.new7d || 0),
      active24h,
      active7d,
      dormant7d: Number(uStats?.dormant7d || 0),
      stickinessPct: active7d > 0 ? Math.round((active24h / active7d) * 100) : 0,
      totalMessages: Number(uStats?.totalMessages || 0),
      userMsgs24h: Number(msgStats?.msgs24h || 0),
      userMsgsPrev24h: Number(msgStats?.msgsPrev24h || 0),
      userMsgs7d: Number(msgStats?.msgs7d || 0),
      voiceMsgs7d: Number(msgStats?.voice7d || 0),
      dailyMsgs7d: (dailyRes.results || []).map((d) => ({ day: String(d.day), msgs: Number(d.msgs || 0) })),
      streakUsers: Number(stStats?.streakUsers || 0),
      totalQuizAnswered: Number(stStats?.totalAnswered || 0),
      totalQuizCorrect: Number(stStats?.totalCorrect || 0),
      topStreaks: topStreaksRes.results || [],
      studiedChecksTotal: Number(progStats?.totalChecks || 0),
      studiedUniqueUsers: Number(progStats?.uniqueUsers || 0),
      topStudiedLectures: topLecRes.results || [],
      activeMistakesTotal: Number(misStats?.activeTotal || 0),
      resolvedMistakesTotal: Number(misStats?.resolvedTotal || 0),
      hardestSubjects: hardSubjRes.results || [],
      allGroups,
      topGroups: allGroups.slice(0, 5).map(({ group_number, users, msgs }) => ({ group_number, users, msgs })),
      peakHours: (hrRes.results || []).map((h) => ({ hour: Number(h.hour), msgs: Number(h.msgs || 0) })),
      recentBroadcasts: bcastRes.results || [],
      aiTurns24h: Number(aiStats?.turns24h || 0),
      aiErrors24h: Number(aiStats?.errors24h || 0),
      avgLatencyMs24h: Math.round(Number(aiStats?.avgLatencyMs || 0)),
      topModels24h: topModelsRes.results || [],
    };
  }

  async listAdminUsersRich(opts?: {
    filter?: string;
    sort?: AdminUserSort;
    search?: string;
    limit?: number;
  }): Promise<AdminUserRow[]> {
    const limit = Math.min(1000, Math.max(1, Math.trunc(opts?.limit ?? 500)));
    const now = Date.now();
    const h24 = now - 86_400_000;
    const d7 = now - 7 * 86_400_000;
    const normLast = `CASE WHEN typeof(u.last_seen_at)='text' THEN COALESCE(CAST(strftime('%s', u.last_seen_at) AS INTEGER) * 1000, 0) WHEN u.last_seen_at < 10000000000 THEN u.last_seen_at * 1000 ELSE u.last_seen_at END`;
    const normFirst = `CASE WHEN typeof(u.first_seen_at)='text' THEN COALESCE(CAST(strftime('%s', u.first_seen_at) AS INTEGER) * 1000, 0) WHEN u.first_seen_at < 10000000000 THEN u.first_seen_at * 1000 ELSE u.first_seen_at END`;

    const clauses: string[] = ["u.chat_jid LIKE 'tg:%'"];
    const params: Array<string | number> = [];
    const f = (opts?.filter || 'act').trim().toLowerCase();

    if (f === 'act') {
      clauses.push('COALESCE(m.user_msgs, 0) > 0');
    } else if (f === 'bot') {
      clauses.push('COALESCE(m.user_msgs, 0) = 0');
    } else if (f === 'ui') {
      clauses.push('COALESCE(ue.ui_events_cnt, 0) > 0');
    } else if (f === 'idle') {
      clauses.push('COALESCE(m.user_msgs, 0) = 0 AND COALESCE(ue.ui_events_cnt, 0) = 0');
    } else if (f === '24h') {
      clauses.push(`(${normLast}) >= ?`);
      params.push(h24);
    } else if (f === '7d') {
      clauses.push(`(${normLast}) >= ?`);
      params.push(d7);
    } else if (f === 'dorm') {
      clauses.push(`(${normLast}) < ?`);
      params.push(d7);
    } else if (f === 'stk') {
      clauses.push('COALESCE(st.current_streak, 0) > 0');
    } else if (f === 'std') {
      clauses.push('COALESCE(pr.studied_count, 0) > 0');
    } else if (f === 'hi') {
      clauses.push('COALESCE(m.user_msgs, 0) >= 10');
    } else if (f === 'un') {
      clauses.push('(u.group_number IS NULL OR u.group_number < 1 OR u.group_number > 14)');
    } else if (/^g(\d{1,2})$/.test(f)) {
      const g = Number(f.slice(1));
      if (g >= 1 && g <= 14) {
        clauses.push('u.group_number = ?');
        params.push(g);
      }
    }

    if (opts?.search?.trim()) {
      const pat = `%${opts.search.trim().toLowerCase()}%`;
      clauses.push('(LOWER(u.first_name) LIKE ? OR LOWER(u.username) LIKE ? OR LOWER(u.chat_jid) LIKE ?)');
      params.push(pat, pat, pat);
    }

    const s: AdminUserSort = opts?.sort || 'seen';
    const orderByMap: Record<AdminUserSort, string> = {
      seen: `COALESCE(m.last_user_msg_at, m.last_msg_at, ${normLast}) DESC, u.chat_jid ASC`,
      msgs: `COALESCE(m.user_msgs, u.messages_count, 0) DESC, (${normLast}) DESC, u.chat_jid ASC`,
      stk: `COALESCE(st.current_streak, 0) DESC, COALESCE(st.best_streak, 0) DESC, COALESCE(m.user_msgs, u.messages_count, 0) DESC, u.chat_jid ASC`,
      std: `COALESCE(pr.studied_count, 0) DESC, COALESCE(m.user_msgs, u.messages_count, 0) DESC, u.chat_jid ASC`,
      new: `(${normFirst}) DESC, u.chat_jid ASC`,
      az: `LOWER(COALESCE(NULLIF(TRIM(u.first_name), ''), NULLIF(TRIM(u.username), ''), u.chat_jid)) ASC, u.chat_jid ASC`,
    };
    const orderSql = orderByMap[s] || orderByMap.seen;

    const needUiJoin = f === 'ui' || f === 'idle';
    const uiJoinSql = needUiJoin
      ? 'LEFT JOIN (SELECT chat_jid, COUNT(*) AS ui_events_cnt FROM ui_events GROUP BY chat_jid) ue ON ue.chat_jid = u.chat_jid'
      : '';

    const sql = `
      SELECT u.chat_jid, u.user_id, u.username, u.first_name, u.group_number, u.messages_count,
             (${normFirst}) AS first_seen_at,
             (${normLast}) AS last_seen_at,
             COALESCE(st.current_streak, 0) AS current_streak,
             COALESCE(st.best_streak, 0) AS best_streak,
             COALESCE(pr.studied_count, 0) AS studied_count,
             COALESCE(ms.pending_mistakes, 0) AS pending_mistakes,
             m.last_msg_at AS last_msg_at,
             COALESCE(m.user_msgs, 0) AS user_msgs,
             COALESCE(m.bot_msgs, 0) AS bot_msgs,
             m.last_user_msg_at AS last_user_msg_at
      FROM bot_users u
      LEFT JOIN user_streaks st ON st.chat_jid = u.chat_jid
      LEFT JOIN (SELECT chat_jid, COUNT(*) AS studied_count FROM user_lecture_progress GROUP BY chat_jid) pr ON pr.chat_jid = u.chat_jid
      LEFT JOIN (SELECT chat_jid, COUNT(*) AS pending_mistakes FROM user_mistakes WHERE resolved = 0 GROUP BY chat_jid) ms ON ms.chat_jid = u.chat_jid
      LEFT JOIN (
        SELECT chat_jid,
               MAX(created_at) AS last_msg_at,
               COUNT(*) AS user_msgs,
               0 AS bot_msgs,
               MAX(created_at) AS last_user_msg_at
        FROM messages
        WHERE role = 'user'
        GROUP BY chat_jid
      ) m ON m.chat_jid = u.chat_jid
      ${uiJoinSql}
      WHERE ${clauses.join(' AND ')}
      ORDER BY ${orderSql}
      LIMIT ?
    `;
    params.push(limit);
    const res = await this.db.prepare(sql).bind(...params).all<AdminUserRow>();
    return res.results || [];
  }

  // ---------- 1000x Habit & Streak Engine (D1 MCQ Bank + SRS + XP + Group Cup) ----------
  async countRealModuleDriveFiles(moduleCode = 'RS'): Promise<number> {
    const row = await this.db
      .prepare(
        `SELECT COUNT(*) AS c FROM drive_files
         WHERE UPPER(module_code) = ?
           AND drive_id NOT LIKE 'video_only:%'
           AND drive_id NOT LIKE 'rs_vid_%'`
      )
      .bind((moduleCode || 'RS').toUpperCase())
      .first<{ c: number }>();
    return Number(row?.c || 0);
  }

  async listStudiedLectureIdsForModule(chatJid: string, moduleCode = 'RS'): Promise<number[]> {
    const res = await this.db
      .prepare(
        `SELECT p.drive_file_id
         FROM user_lecture_progress p
         JOIN drive_files d ON d.id = p.drive_file_id
         WHERE p.chat_jid = ?
           AND UPPER(d.module_code) = ?
           AND d.drive_id NOT LIKE 'video_only:%'
           AND d.drive_id NOT LIKE 'rs_vid_%'`
      )
      .bind(chatJid, (moduleCode || 'RS').toUpperCase())
      .all<{ drive_file_id: number }>();
    return (res.results || []).map((r) => Number(r.drive_file_id));
  }

  async getMcqByIdFromDb(id: string): Promise<McqBankRecord | null> {
    const row = await this.db.prepare('SELECT * FROM mcq_bank WHERE id = ? LIMIT 1').bind(id).first<McqBankRecord>();
    return row ?? null;
  }

  async listMcqsByFilter(opts: {
    moduleCode?: string;
    weekNum?: number;
    subject?: string;
    driveFileId?: number;
    lectureTitle?: string;
    excludeIds?: string[];
    limit?: number;
  }): Promise<McqBankRecord[]> {
    const clauses: string[] = ["UPPER(module_code) = UPPER(?)"];
    const params: Array<string | number> = [opts.moduleCode || 'RS'];
    if (opts.weekNum && opts.weekNum > 0) {
      clauses.push('week_num = ?');
      params.push(Math.trunc(opts.weekNum));
    }
    if (opts.subject?.trim()) {
      clauses.push('LOWER(subject) = LOWER(?)');
      params.push(opts.subject.trim());
    }
    if (opts.driveFileId && opts.driveFileId > 0) {
      clauses.push('drive_file_id = ?');
      params.push(Math.trunc(opts.driveFileId));
    }
    if (opts.lectureTitle?.trim()) {
      clauses.push('LOWER(lecture_title) LIKE LOWER(?)');
      params.push(`%${opts.lectureTitle.trim()}%`);
    }
    const exSet = new Set((opts.excludeIds || []).filter(Boolean));
    const lim = Math.min(40, Math.max(1, (opts.limit || 10) + exSet.size));
    params.push(lim);
    const res = await this.db
      .prepare(`SELECT * FROM mcq_bank WHERE ${clauses.join(' AND ')} ORDER BY week_num DESC, times_shown ASC, id ASC LIMIT ?`)
      .bind(...params)
      .all<McqBankRecord>();
    const rows = (res.results || []).filter((r) => !exSet.has(r.id));
    return rows.slice(0, opts.limit || 10);
  }

  async listRecentMcqIdsForUser(chatJid: string, limit = 15): Promise<string[]> {
    const res = await this.db
      .prepare('SELECT question_id FROM user_srs_cards WHERE chat_jid = ? ORDER BY updated_at DESC LIMIT ?')
      .bind(chatJid, limit)
      .all<{ question_id: string }>();
    return (res.results || []).map((r) => r.question_id);
  }

  async pickDailyMcqsForUser(
    chatJid: string,
    dayKey: string,
    currentWeekNum = 15,
    count = 3,
    extraExcludeIds: string[] = []
  ): Promise<McqBankRecord[]> {
    const now = Date.now();
    const exclude = new Set(extraExcludeIds.filter(Boolean));
    const picked: McqBankRecord[] = [];

    // 1. Pull up to 1 due SRS weak-spot card first (real spaced-repetition reinforcement!)
    const dueRow = await this.db
      .prepare(
        `SELECT m.* FROM user_srs_cards s
         JOIN mcq_bank m ON m.id = s.question_id
         WHERE s.chat_jid = ? AND (s.last_result = 0 OR s.next_review_at <= ?)
         ORDER BY s.last_result ASC, s.lapses DESC, s.next_review_at ASC
         LIMIT 3`
      )
      .bind(chatJid, now)
      .all<McqBankRecord>();
    for (const r of dueRow.results || []) {
      if (!exclude.has(r.id)) {
        picked.push(r);
        exclude.add(r.id);
        break;
      }
    }

    // 2. Prioritize completely unseen MCQs in current/recent weeks across distinct subjects
    const allRes = await this.db
      .prepare(
        `SELECT m.*,
                CASE WHEN s.question_id IS NULL THEN 0 ELSE 1 END AS seen_before,
                CASE WHEN m.week_num = ? THEN 0 WHEN m.week_num = ? - 1 THEN 1 ELSE 2 END AS wk_prio
         FROM mcq_bank m
         LEFT JOIN user_srs_cards s ON s.question_id = m.id AND s.chat_jid = ?
         WHERE UPPER(m.module_code) = 'RS'
         ORDER BY seen_before ASC, wk_prio ASC, m.week_num ASC, m.id ASC`
      )
      .bind(currentWeekNum, currentWeekNum, chatJid)
      .all<McqBankRecord>();
    const pool = (allRes.results || []).filter((r) => !exclude.has(r.id));

    // Deterministic day+user offset inside top unseen slice so classmates get variety without repeats
    let hash = 17;
    for (const ch of `${dayKey}::${chatJid}::${extraExcludeIds.length}`) {
      hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    }
    const usedSubjects = new Set(picked.map((p) => p.subject));
    const candidateWindow = pool.slice(0, Math.min(pool.length, 24));
    for (let pass = 0; pass < 2 && picked.length < count && candidateWindow.length > 0; pass++) {
      const start = hash % candidateWindow.length;
      for (let offset = 0; offset < candidateWindow.length && picked.length < count; offset++) {
        const item = candidateWindow[(start + offset) % candidateWindow.length];
        if (exclude.has(item.id)) continue;
        if (pass === 0 && usedSubjects.has(item.subject)) continue;
        picked.push(item);
        exclude.add(item.id);
        usedSubjects.add(item.subject);
      }
    }
    for (const item of pool) {
      if (picked.length >= count) break;
      if (!exclude.has(item.id)) {
        picked.push(item);
        exclude.add(item.id);
      }
    }
    return picked;
  }

  async pickQuizPollMcq(dayKey: string, currentWeekNum = 15): Promise<McqBankRecord | null> {
    const [res, recentJobs] = await Promise.all([
      this.db
        .prepare(
          `SELECT * FROM mcq_bank
           WHERE UPPER(module_code) = 'RS' AND week_num <= ?
             AND TRIM(COALESCE(opt_e, '')) != ''
           ORDER BY week_num DESC, id ASC`
        )
        .bind(Math.max(12, currentWeekNum))
        .all<McqBankRecord>(),
      this.db
        .prepare(
          `SELECT payload_json FROM broadcast_jobs
           WHERE kind = 'evening_poll'
           ORDER BY created_at DESC
           LIMIT 30`
        )
        .all<{ payload_json: string }>(),
    ]);
    const rows = res.results || [];
    if (!rows.length) return null;
    const recentIds = new Set<string>();
    for (const j of recentJobs.results || []) {
      try {
        const parsed = JSON.parse(j.payload_json || '{}') as { questionId?: string };
        if (parsed.questionId) recentIds.add(parsed.questionId);
      } catch {
        // ignore malformed historical payload
      }
    }
    const unseen = rows.filter((r) => !recentIds.has(r.id));
    const basePool = unseen.length ? unseen : rows;
    const recentWeekPool = basePool.filter((r) => r.week_num >= Math.max(11, currentWeekNum - 1));
    const pool = recentWeekPool.length ? recentWeekPool : basePool;
    const days = Math.floor(Date.parse(`${dayKey}T12:00:00Z`) / 86_400_000) || 0;
    const idx = (((days * 7) % pool.length) + pool.length) % pool.length;
    return pool[idx];
  }

  async recordMcqAttemptStats(questionId: string, isCorrect: boolean): Promise<void> {
    await this.db
      .prepare(
        `UPDATE mcq_bank
         SET times_shown = times_shown + 1,
             times_correct = times_correct + ?
         WHERE id = ?`
      )
      .bind(isCorrect ? 1 : 0, questionId)
      .run();
  }

  private shiftIsoDate(dayKey: string, deltaDays: number): string {
    const ms = Date.parse(`${dayKey}T12:00:00Z`) + deltaDays * 86_400_000;
    return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : dayKey;
  }

  private computeLevelFromXp(xp: number): number {
    if (xp >= 2500) return 7;
    if (xp >= 1500) return 6;
    if (xp >= 900) return 5;
    if (xp >= 500) return 4;
    if (xp >= 250) return 3;
    if (xp >= 100) return 2;
    return 1;
  }

  async getUserGamification(
    chatJid: string,
    todayKey: string,
    yesterdayKey: string,
    opts?: { readOnly?: boolean }
  ): Promise<UserGamificationRecord> {
    const readOnly = Boolean(opts?.readOnly);
    const twoDaysAgoKey = this.shiftIsoDate(todayKey, -2);
    let row = await this.db
      .prepare('SELECT * FROM user_gamification WHERE chat_jid = ? LIMIT 1')
      .bind(chatJid)
      .first<UserGamificationRecord>();

    if (!row) {
      const legacy = await this.getUserStreak(chatJid);
      const now = Date.now();
      const xp = Math.max(0, legacy.total_correct * 10 + legacy.current_streak * 25);
      row = {
        chat_jid: chatJid,
        xp,
        level: this.computeLevelFromXp(xp),
        current_streak: legacy.current_streak || 0,
        best_streak: legacy.best_streak || 0,
        freeze_shields: 1,
        total_correct: legacy.total_correct || 0,
        total_answered: legacy.total_answered || 0,
        combo_best: 0,
        daily_xp: 0,
        daily_xp_day: todayKey,
        daily_quests_mask: 0,
        daily_quests_day: todayKey,
        last_completed_day: legacy.last_completed_day || '',
        last_freeze_day: '',
        last_chest_day: '',
        chests_opened: 0,
        shields_used: 0,
        updated_at: now,
      };
      if (!readOnly) {
        await this.db
          .prepare(
            `INSERT OR IGNORE INTO user_gamification (
               chat_jid, xp, level, current_streak, best_streak, freeze_shields,
               total_correct, total_answered, combo_best, daily_xp, daily_xp_day,
               daily_quests_mask, daily_quests_day, last_completed_day, last_freeze_day,
               last_chest_day, chests_opened, shields_used, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            row.chat_jid,
            row.xp,
            row.level,
            row.current_streak,
            row.best_streak,
            row.freeze_shields,
            row.total_correct,
            row.total_answered,
            row.combo_best,
            row.daily_xp,
            row.daily_xp_day,
            row.daily_quests_mask,
            row.daily_quests_day,
            row.last_completed_day,
            row.last_freeze_day,
            row.last_chest_day,
            row.chests_opened,
            row.shields_used,
            row.updated_at
          )
          .run();
      }
    }

    let pendingAutoFreeze = false;
    const isAlive =
      row.last_completed_day === todayKey ||
      row.last_completed_day === yesterdayKey ||
      row.last_freeze_day === yesterdayKey;
    const canAutoFreeze =
      !isAlive &&
      row.current_streak > 0 &&
      (row.last_completed_day === twoDaysAgoKey || row.last_freeze_day === twoDaysAgoKey) &&
      row.freeze_shields > 0;

    let effectiveStreak = isAlive ? row.current_streak : 0;
    if (canAutoFreeze) {
      if (readOnly) {
        effectiveStreak = row.current_streak;
        pendingAutoFreeze = true;
      } else {
        const nextShields = Math.max(0, row.freeze_shields - 1);
        const nextUsed = (row.shields_used || 0) + 1;
        await this.db
          .prepare(
            `UPDATE user_gamification
             SET freeze_shields = ?, last_freeze_day = ?, shields_used = ?, updated_at = ?
             WHERE chat_jid = ?`
          )
          .bind(nextShields, yesterdayKey, nextUsed, Date.now(), chatJid)
          .run();
        row.freeze_shields = nextShields;
        row.last_freeze_day = yesterdayKey;
        row.shields_used = nextUsed;
        effectiveStreak = row.current_streak;
      }
    } else if (!isAlive && !canAutoFreeze && row.current_streak > 0) {
      effectiveStreak = 0;
      if (!readOnly) {
        const now = Date.now();
        await this.db.batch([
          this.db
            .prepare('UPDATE user_gamification SET current_streak = 0, updated_at = ? WHERE chat_jid = ?')
            .bind(now, chatJid),
          this.db
            .prepare('UPDATE user_streaks SET current_streak = 0, updated_at = ? WHERE chat_jid = ?')
            .bind(now, chatJid),
        ]);
        row.current_streak = 0;
        row.updated_at = now;
      }
    }

    const shieldJustSaved =
      !readOnly && row.last_freeze_day === yesterdayKey && row.last_completed_day !== todayKey;

    return {
      ...row,
      current_streak: effectiveStreak,
      daily_xp: row.daily_xp_day >= todayKey ? row.daily_xp : 0,
      daily_quests_mask: row.daily_quests_day >= todayKey ? row.daily_quests_mask : 0,
      shieldJustSaved,
      pendingAutoFreeze,
    };
  }

  async awardUserXpAndQuest(opts: {
    chatJid: string;
    dayKey: string;
    yesterdayKey: string;
    xpDelta: number;
    correctDelta?: number;
    answeredDelta?: number;
    comboNow?: number;
    questBit?: number;
    completeDailyStreak?: boolean;
  }): Promise<UserGamificationRecord & { questBonusXp: number; shieldEarned: boolean; leveledUp: boolean }> {
    const cur = await this.getUserGamification(opts.chatJid, opts.dayKey, opts.yesterdayKey);
    const prevLevel = cur.level || this.computeLevelFromXp(cur.xp);
    let nextStreak = cur.current_streak;
    let nextLastDay = cur.last_completed_day;
    let shieldEarned = false;
    let nextShields = cur.freeze_shields;

    if (opts.completeDailyStreak) {
      if (cur.last_completed_day === opts.dayKey) {
        nextStreak = Math.max(1, cur.current_streak);
      } else if (cur.last_completed_day === opts.yesterdayKey || cur.last_freeze_day === opts.yesterdayKey) {
        nextStreak = cur.current_streak + 1;
        if (nextStreak % 3 === 0 && nextShields < 2) {
          nextShields += 1;
          shieldEarned = true;
        }
      } else {
        nextStreak = 1;
      }
      nextLastDay = opts.dayKey;
    }

    const oldMask = cur.daily_quests_day === opts.dayKey ? cur.daily_quests_mask : 0;
    const nextMask = opts.questBit ? oldMask | opts.questBit : oldMask;
    let questBonusXp = 0;
    if ((oldMask & 7) !== 7 && (nextMask & 7) === 7) {
      questBonusXp = 50;
      if (nextShields < 2 && !shieldEarned) {
        nextShields += 1;
        shieldEarned = true;
      }
    }

    const totalXpGain = Math.max(0, opts.xpDelta) + questBonusXp;
    const nextXp = (cur.xp || 0) + totalXpGain;
    const nextLevel = this.computeLevelFromXp(nextXp);
    const nextDailyXp = (cur.daily_xp_day === opts.dayKey ? cur.daily_xp : 0) + totalXpGain;
    const persistedLastDay =
      cur.last_completed_day && cur.last_completed_day > nextLastDay ? cur.last_completed_day : nextLastDay;
    const keepDailyDay = Boolean(cur.daily_xp_day && cur.daily_xp_day > opts.dayKey);
    const persistedDailyXpDay = keepDailyDay ? cur.daily_xp_day : opts.dayKey;
    const persistedDailyXp = keepDailyDay ? cur.daily_xp : nextDailyXp;
    const keepQuestDay = Boolean(cur.daily_quests_day && cur.daily_quests_day > opts.dayKey);
    const persistedQuestsDay = keepQuestDay ? cur.daily_quests_day : opts.dayKey;
    const persistedQuestsMask = keepQuestDay ? cur.daily_quests_mask : nextMask;

    const nextBest = Math.max(cur.best_streak || 0, nextStreak);
    const nextCorrect = (cur.total_correct || 0) + Math.max(0, opts.correctDelta || 0);
    const nextAnswered = (cur.total_answered || 0) + Math.max(0, opts.answeredDelta || 0);
    const nextComboBest = Math.max(cur.combo_best || 0, opts.comboNow || 0);
    const now = Date.now();

    await this.db.batch([
      this.db
        .prepare(
          `UPDATE user_gamification
           SET xp = ?, level = ?, current_streak = ?, best_streak = ?, freeze_shields = ?,
               total_correct = ?, total_answered = ?, combo_best = ?, daily_xp = ?, daily_xp_day = ?,
               daily_quests_mask = ?, daily_quests_day = ?, last_completed_day = ?, updated_at = ?
           WHERE chat_jid = ?`
        )
        .bind(
          nextXp,
          nextLevel,
          nextStreak,
          nextBest,
          nextShields,
          nextCorrect,
          nextAnswered,
          nextComboBest,
          persistedDailyXp,
          persistedDailyXpDay,
          persistedQuestsMask,
          persistedQuestsDay,
          persistedLastDay,
          now,
          opts.chatJid
        ),
      this.db
        .prepare(
          `INSERT INTO user_streaks (chat_jid, current_streak, best_streak, total_correct, total_answered, last_completed_day, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(chat_jid) DO UPDATE SET
             current_streak = excluded.current_streak,
             best_streak = excluded.best_streak,
             total_correct = excluded.total_correct,
             total_answered = excluded.total_answered,
             last_completed_day = excluded.last_completed_day,
             updated_at = excluded.updated_at`
        )
        .bind(opts.chatJid, nextStreak, nextBest, nextCorrect, nextAnswered, persistedLastDay, now),
    ]);

    return {
      ...cur,
      xp: nextXp,
      level: nextLevel,
      current_streak: nextStreak,
      best_streak: nextBest,
      freeze_shields: nextShields,
      total_correct: nextCorrect,
      total_answered: nextAnswered,
      combo_best: nextComboBest,
      daily_xp: persistedDailyXp,
      daily_xp_day: persistedDailyXpDay,
      daily_quests_mask: persistedQuestsMask,
      daily_quests_day: persistedQuestsDay,
      last_completed_day: persistedLastDay,
      updated_at: now,
      questBonusXp,
      shieldEarned,
      leveledUp: nextLevel > prevLevel,
    };
  }

  async claimDailyBonusChest(
    chatJid: string,
    dayKey: string,
    yesterdayKey: string,
    xpReward: number,
    shieldReward: number
  ): Promise<{ claimed: boolean; gamification: UserGamificationRecord }> {
    const cur = await this.getUserGamification(chatJid, dayKey, yesterdayKey);
    if (cur.last_chest_day === dayKey) {
      return { claimed: false, gamification: cur };
    }
    const nextShields = Math.min(2, (cur.freeze_shields || 0) + Math.max(0, shieldReward));
    const nextXp = (cur.xp || 0) + Math.max(0, xpReward);
    const nextLevel = this.computeLevelFromXp(nextXp);
    const nextDailyXp = (cur.daily_xp_day === dayKey ? cur.daily_xp : 0) + Math.max(0, xpReward);
    const now = Date.now();
    const res = await this.db
      .prepare(
        `UPDATE user_gamification
         SET xp = ?, level = ?, freeze_shields = ?, daily_xp = ?, daily_xp_day = ?,
             last_chest_day = ?, chests_opened = chests_opened + 1, updated_at = ?
         WHERE chat_jid = ? AND COALESCE(last_chest_day, '') != ?`
      )
      .bind(nextXp, nextLevel, nextShields, nextDailyXp, dayKey, dayKey, now, chatJid, dayKey)
      .run();
    if (Number(res.meta?.changes || 0) === 0) {
      return { claimed: false, gamification: cur };
    }
    return {
      claimed: true,
      gamification: {
        ...cur,
        xp: nextXp,
        level: nextLevel,
        freeze_shields: nextShields,
        daily_xp: nextDailyXp,
        last_chest_day: dayKey,
        chests_opened: (cur.chests_opened || 0) + 1,
        updated_at: now,
      },
    };
  }

  async upsertSrsCardResult(
    chatJid: string,
    mcq: { id: string; subject: string; week_num: number; lecture_title: string },
    isCorrect: boolean
  ): Promise<void> {
    const now = Date.now();
    const cur = await this.db
      .prepare('SELECT * FROM user_srs_cards WHERE chat_jid = ? AND question_id = ? LIMIT 1')
      .bind(chatJid, mcq.id)
      .first<UserSrsCardRecord>();

    let intervalDays = isCorrect ? 1 : 0.5;
    let ease = cur?.ease_factor ?? 2.5;
    let reps = cur?.reps ?? 0;
    let lapses = cur?.lapses ?? 0;

    if (isCorrect) {
      reps += 1;
      intervalDays = reps === 1 ? 1 : reps === 2 ? 3 : Math.min(30, Math.round((cur?.interval_days || 3) * ease));
      ease = Math.min(2.8, Number((ease + 0.08).toFixed(2)));
    } else {
      reps = 0;
      lapses += 1;
      intervalDays = 0.5;
      ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
    }

    // If wrong, due immediately (now); if right, schedule future SM-2 review
    const nextReviewAt = isCorrect ? now + Math.round(intervalDays * 86_400_000) : now;
    await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO user_srs_cards (
             chat_jid, question_id, subject, week_num, lecture_source,
             interval_days, ease_factor, reps, lapses, next_review_at, last_result, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(chat_jid, question_id) DO UPDATE SET
             subject = excluded.subject,
             week_num = excluded.week_num,
             lecture_source = excluded.lecture_source,
             interval_days = excluded.interval_days,
             ease_factor = excluded.ease_factor,
             reps = excluded.reps,
             lapses = excluded.lapses,
             next_review_at = excluded.next_review_at,
             last_result = excluded.last_result,
             updated_at = excluded.updated_at`
        )
        .bind(
          chatJid,
          mcq.id,
          mcq.subject,
          mcq.week_num,
          mcq.lecture_title,
          intervalDays,
          ease,
          reps,
          lapses,
          nextReviewAt,
          isCorrect ? 1 : 0,
          now
        ),
      isCorrect
        ? this.db
            .prepare('UPDATE user_mistakes SET resolved = 1 WHERE chat_jid = ? AND question_id = ?')
            .bind(chatJid, mcq.id)
        : this.db
            .prepare(
              `INSERT INTO user_mistakes (chat_jid, question_id, lecture_source, subject, week_num, resolved, created_at)
               VALUES (?, ?, ?, ?, ?, 0, ?)
               ON CONFLICT(chat_jid, question_id) DO UPDATE SET
                 resolved = 0,
                 lecture_source = excluded.lecture_source,
                 created_at = excluded.created_at`
            )
            .bind(chatJid, mcq.id, mcq.lecture_title, mcq.subject, mcq.week_num, now),
    ]);
  }

  async listDueSrsMcqs(chatJid: string, limit = 8): Promise<McqBankRecord[]> {
    const res = await this.db
      .prepare(
        `SELECT m.*
         FROM user_srs_cards s
         JOIN mcq_bank m ON m.id = s.question_id
         WHERE s.chat_jid = ? AND s.last_result = 0
         ORDER BY s.lapses DESC, s.updated_at ASC
         LIMIT ?`
      )
      .bind(chatJid, limit)
      .all<McqBankRecord>();
    return res.results || [];
  }

  async countDueSrsCards(chatJid: string): Promise<number> {
    const row = await this.db
      .prepare('SELECT COUNT(*) AS c FROM user_srs_cards WHERE chat_jid = ? AND last_result = 0')
      .bind(chatJid)
      .first<{ c: number }>();
    return Number(row?.c || 0);
  }

  async getGroupCupStandings(): Promise<
    Array<{ group_number: number; players: number; totalXp: number; topStreak: number; totalCorrect: number }>
  > {
    const res = await this.db
      .prepare(
        `SELECT u.group_number,
                COUNT(DISTINCT g.chat_jid) AS players,
                SUM(COALESCE(g.xp, 0)) AS totalXp,
                MAX(COALESCE(g.current_streak, 0)) AS topStreak,
                SUM(COALESCE(g.total_correct, 0)) AS totalCorrect
         FROM bot_users u
         JOIN user_gamification g ON g.chat_jid = u.chat_jid
         WHERE u.chat_jid LIKE 'tg:%'
           AND u.group_number BETWEEN 1 AND 14
           AND g.total_answered > 0
         GROUP BY u.group_number
         ORDER BY totalXp DESC, topStreak DESC, u.group_number ASC`
      )
      .all<{ group_number: number; players: number; totalXp: number; topStreak: number; totalCorrect: number }>();
    return (res.results || []).map((r) => ({
      group_number: Number(r.group_number),
      players: Number(r.players || 0),
      totalXp: Number(r.totalXp || 0),
      topStreak: Number(r.topStreak || 0),
      totalCorrect: Number(r.totalCorrect || 0),
    }));
  }

  async recordEveningPollSent(
    pollId: string,
    chatJid: string,
    dayKey: string,
    questionId: string,
    correctIdx: number
  ): Promise<void> {
    await this.db
      .prepare(
        `INSERT OR REPLACE INTO evening_poll_sent (poll_id, chat_jid, day_key, question_id, correct_idx, answered, is_correct, created_at)
         VALUES (?, ?, ?, ?, ?, 0, 0, ?)`
      )
      .bind(pollId, chatJid, dayKey, questionId, correctIdx, Date.now())
      .run();
  }

  async claimEveningQuestionAnswer(
    pollId: string,
    chatJid: string,
    dayKey: string,
    questionId: string,
    correctIdx: number,
    isCorrect: boolean
  ): Promise<boolean> {
    const res = await this.db
      .prepare(
        `INSERT OR IGNORE INTO evening_poll_sent (poll_id, chat_jid, day_key, question_id, correct_idx, answered, is_correct, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .bind(pollId, chatJid, dayKey, questionId, correctIdx, isCorrect ? 1 : 0, Date.now())
      .run();
    return Number(res.meta?.changes || 0) > 0;
  }

  async expireStaleStreaks(cutoffDayKey: string): Promise<number> {
    const now = Date.now();
    const res = await this.db.batch([
      this.db
        .prepare(
          `UPDATE user_gamification
           SET current_streak = 0, updated_at = ?
           WHERE current_streak > 0
             AND COALESCE(last_completed_day, '') < ?
             AND COALESCE(last_freeze_day, '') < ?`
        )
        .bind(now, cutoffDayKey, cutoffDayKey),
      this.db
        .prepare(
          `UPDATE user_streaks
           SET current_streak = 0, updated_at = ?
           WHERE current_streak > 0
             AND chat_jid IN (SELECT chat_jid FROM user_gamification WHERE current_streak = 0)`
        )
        .bind(now),
    ]);
    return res.reduce((acc, r) => acc + Number(r.meta?.changes || 0), 0);
  }

  async resolveEveningPollAnswer(
    pollId: string,
    chosenOptionIdx: number
  ): Promise<{
    found: boolean;
    alreadyAnswered: boolean;
    chatJid: string;
    dayKey: string;
    isCorrect: boolean;
    mcq: McqBankRecord | null;
  }> {
    const row = await this.db
      .prepare('SELECT * FROM evening_poll_sent WHERE poll_id = ? LIMIT 1')
      .bind(pollId)
      .first<{
        poll_id: string;
        chat_jid: string;
        day_key: string;
        question_id: string;
        correct_idx: number;
        answered: number;
      }>();
    if (!row) {
      return { found: false, alreadyAnswered: false, chatJid: '', dayKey: '', isCorrect: false, mcq: null };
    }
    if (row.answered === 1) {
      return { found: true, alreadyAnswered: true, chatJid: row.chat_jid, dayKey: row.day_key, isCorrect: false, mcq: null };
    }
    const isCorrect = chosenOptionIdx === row.correct_idx;
    await this.db
      .prepare('UPDATE evening_poll_sent SET answered = 1, is_correct = ? WHERE poll_id = ?')
      .bind(isCorrect ? 1 : 0, pollId)
      .run();
    const mcq = await this.getMcqByIdFromDb(row.question_id);
    return { found: true, alreadyAnswered: false, chatJid: row.chat_jid, dayKey: row.day_key, isCorrect, mcq };
  }

  async listUsersWithAuc(
    filter: 'all' | 'grouped' | 'ungrouped' = 'all',
    search?: string,
    limit = 150
  ): Promise<Array<BotUser & { auc_day: string }>> {
    const clauses: string[] = ["u.chat_jid LIKE 'tg:%'"];
    const params: Array<string | number> = [];
    if (filter === 'grouped') {
      clauses.push('u.group_number BETWEEN 1 AND 14');
    } else if (filter === 'ungrouped') {
      clauses.push('(u.group_number IS NULL OR u.group_number < 1 OR u.group_number > 14)');
    }
    if (search?.trim()) {
      const p = `%${search.trim().toLowerCase()}%`;
      clauses.push('(LOWER(u.first_name) LIKE ? OR LOWER(u.username) LIKE ? OR LOWER(u.chat_jid) LIKE ?)');
      params.push(p, p, p);
    }
    params.push(Math.min(300, Math.max(1, limit)));
    const res = await this.db
      .prepare(
        `SELECT u.*, COALESCE(s.value, 'None') AS auc_day
         FROM bot_users u
         LEFT JOIN bot_settings s ON s.key = ('auc_day:' || u.chat_jid)
         WHERE ${clauses.join(' AND ')}
         ORDER BY u.messages_count DESC, u.last_seen_at DESC
         LIMIT ?`
      )
      .bind(...params)
      .all<BotUser & { auc_day: string }>();
    return res.results || [];
  }

  async logUiEvent(chatJid: string, eventType: 'cmd' | 'cb', eventKey: string, eventDetail = ''): Promise<void> {
    if (!chatJid || !eventKey) return;
    await this.db
      .prepare('INSERT INTO ui_events (chat_jid, event_type, event_key, event_detail, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(chatJid, eventType, eventKey.slice(0, 80), (eventDetail || '').slice(0, 120), Date.now())
      .run();
  }

  async recordBroadcastAck(jobId: string, chatJid: string): Promise<boolean> {
    if (!jobId || !chatJid) return false;
    try {
      const res = await this.db
        .prepare('INSERT OR IGNORE INTO broadcast_acks (job_id, chat_jid, acked_at) VALUES (?, ?, ?)')
        .bind(jobId.slice(0, 64), chatJid, Date.now())
        .run();
      return Number(res.meta?.changes || 0) > 0;
    } catch {
      return false;
    }
  }

  async countBroadcastAcks(jobId: string): Promise<number> {
    try {
      const row = await this.db
        .prepare('SELECT COUNT(*) AS c FROM broadcast_acks WHERE job_id = ?')
        .bind(jobId)
        .first<{ c: number }>();
      return Number(row?.c || 0);
    } catch {
      return 0;
    }
  }

  async countBroadcastAcksMap(jobIds: string[]): Promise<Record<string, number>> {
    const clean = jobIds.map((s) => s.trim()).filter(Boolean).slice(0, 25);
    const out: Record<string, number> = {};
    if (!clean.length) return out;
    try {
      const placeholders = clean.map(() => '?').join(',');
      const res = await this.db
        .prepare(`SELECT job_id, COUNT(*) AS c FROM broadcast_acks WHERE job_id IN (${placeholders}) GROUP BY job_id`)
        .bind(...clean)
        .all<{ job_id: string; c: number }>();
      for (const r of res.results || []) {
        out[r.job_id] = Number(r.c || 0);
      }
    } catch {
      // ignore if table not initialized yet
    }
    return out;
  }

  async listBroadcastAcks(jobId: string): Promise<
    Array<{
      chat_jid: string;
      first_name: string;
      username: string;
      group_number: number | null;
      acked_at: number;
    }>
  > {
    try {
      const res = await this.db
        .prepare(
          `SELECT a.chat_jid,
                  COALESCE(NULLIF(TRIM(u.first_name), ''), u.chat_jid) AS first_name,
                  COALESCE(u.username, '') AS username,
                  u.group_number,
                  a.acked_at
           FROM broadcast_acks a
           LEFT JOIN bot_users u ON u.chat_jid = a.chat_jid
           WHERE a.job_id = ?
           ORDER BY a.acked_at DESC
           LIMIT 200`
        )
        .bind(jobId)
        .all<{
          chat_jid: string;
          first_name: string;
          username: string;
          group_number: number | null;
          acked_at: number;
        }>();
      return res.results || [];
    } catch {
      return [];
    }
  }

  async getUiEventSummary(sinceMs = 0): Promise<UiEventSummary> {
    const empty: UiEventSummary = {
      totalCmds: 0,
      uniqueCmdUsers: 0,
      totalTaps: 0,
      uniqueTapUsers: 0,
      activeUiUsersTotal: 0,
      topCmds: [],
      topTaps: [],
      topItems: [],
      topActiveUsers: [],
      recentFeed: [],
    };
    try {
      const [aggRow, cmdRes, tapRes, itemRes, usersRes, feedRes] = await Promise.all([
        this.db
          .prepare(
            `SELECT
               SUM(CASE WHEN event_type = 'cmd' THEN 1 ELSE 0 END) AS totalCmds,
               COUNT(DISTINCT CASE WHEN event_type = 'cmd' THEN chat_jid END) AS uniqueCmdUsers,
               SUM(CASE WHEN event_type = 'cb' THEN 1 ELSE 0 END) AS totalTaps,
               COUNT(DISTINCT CASE WHEN event_type = 'cb' THEN chat_jid END) AS uniqueTapUsers,
               COUNT(DISTINCT chat_jid) AS activeUiUsersTotal
             FROM ui_events WHERE created_at >= ? AND chat_jid LIKE 'tg:%'`
          )
          .bind(sinceMs)
          .first<{
            totalCmds: number;
            uniqueCmdUsers: number;
            totalTaps: number;
            uniqueTapUsers: number;
            activeUiUsersTotal: number;
          }>(),
        this.db
          .prepare(
            `SELECT event_key AS key, COUNT(*) AS cnt, COUNT(DISTINCT chat_jid) AS users
             FROM ui_events WHERE event_type = 'cmd' AND created_at >= ? AND chat_jid LIKE 'tg:%'
             GROUP BY event_key ORDER BY cnt DESC LIMIT 10`
          )
          .bind(sinceMs)
          .all<{ key: string; cnt: number; users: number }>(),
        this.db
          .prepare(
            `SELECT event_key AS key, COUNT(*) AS cnt, COUNT(DISTINCT chat_jid) AS users
             FROM ui_events WHERE event_type = 'cb' AND created_at >= ? AND chat_jid LIKE 'tg:%'
             GROUP BY event_key ORDER BY cnt DESC LIMIT 12`
          )
          .bind(sinceMs)
          .all<{ key: string; cnt: number; users: number }>(),
        this.db
          .prepare(
            `SELECT event_key, event_detail, COUNT(*) AS cnt, COUNT(DISTINCT chat_jid) AS users
             FROM ui_events
             WHERE created_at >= ? AND chat_jid LIKE 'tg:%' AND TRIM(COALESCE(event_detail, '')) != ''
             GROUP BY event_key, event_detail
             ORDER BY cnt DESC
             LIMIT 10`
          )
          .bind(sinceMs)
          .all<{ event_key: string; event_detail: string; cnt: number; users: number }>(),
        this.db
          .prepare(
            `SELECT e.chat_jid,
                    COALESCE(NULLIF(TRIM(u.first_name), ''), NULLIF(TRIM(u.username), ''), e.chat_jid) AS first_name,
                    u.group_number,
                    SUM(CASE WHEN e.event_type = 'cmd' THEN 1 ELSE 0 END) AS cmds,
                    SUM(CASE WHEN e.event_type = 'cb' THEN 1 ELSE 0 END) AS taps,
                    MAX(e.created_at) AS last_at
             FROM ui_events e
             LEFT JOIN bot_users u ON u.chat_jid = e.chat_jid
             WHERE e.created_at >= ? AND e.chat_jid LIKE 'tg:%'
             GROUP BY e.chat_jid
             ORDER BY COUNT(*) DESC, last_at DESC
             LIMIT 10`
          )
          .bind(sinceMs)
          .all<{ chat_jid: string; first_name: string; group_number: number | null; cmds: number; taps: number; last_at: number }>(),
        this.db
          .prepare(
            `SELECT e.chat_jid,
                    COALESCE(NULLIF(TRIM(u.first_name), ''), NULLIF(TRIM(u.username), ''), e.chat_jid) AS first_name,
                    u.group_number,
                    e.event_type,
                    e.event_key,
                    COALESCE(e.event_detail, '') AS event_detail,
                    e.created_at
             FROM ui_events e
             LEFT JOIN bot_users u ON u.chat_jid = e.chat_jid
             WHERE e.created_at >= ? AND e.chat_jid LIKE 'tg:%'
             ORDER BY e.created_at DESC
             LIMIT 10`
          )
          .bind(sinceMs)
          .all<{
            chat_jid: string;
            first_name: string;
            group_number: number | null;
            event_type: string;
            event_key: string;
            event_detail: string;
            created_at: number;
          }>(),
      ]);
      return {
        totalCmds: Number(aggRow?.totalCmds || 0),
        uniqueCmdUsers: Number(aggRow?.uniqueCmdUsers || 0),
        totalTaps: Number(aggRow?.totalTaps || 0),
        uniqueTapUsers: Number(aggRow?.uniqueTapUsers || 0),
        activeUiUsersTotal: Number(aggRow?.activeUiUsersTotal || 0),
        topCmds: cmdRes.results || [],
        topTaps: tapRes.results || [],
        topItems: itemRes.results || [],
        topActiveUsers: (usersRes.results || []).map((r) => ({
          ...r,
          cmds: Number(r.cmds || 0),
          taps: Number(r.taps || 0),
          last_at: Number(r.last_at || 0),
        })),
        recentFeed: feedRes.results || [],
      };
    } catch {
      return empty;
    }
  }

  async getUiEventFeedPage(page = 0, pageSize = 15): Promise<UiEventFeedPage> {
    const safeSize = Math.max(1, Math.min(25, Math.trunc(pageSize || 15)));
    try {
      const cntRow = await this.db
        .prepare('SELECT COALESCE(MAX(id), 0) AS c FROM ui_events')
        .first<{ c: number }>();
      const total = Number(cntRow?.c || 0);
      const totalPages = Math.max(1, Math.ceil(total / safeSize));
      const safePage = Math.max(0, Math.min(Math.trunc(Number(page) || 0), totalPages - 1));
      const offset = safePage * safeSize;
      const res = await this.db
        .prepare(
          `SELECT e.chat_jid,
                  COALESCE(NULLIF(TRIM(u.first_name), ''), NULLIF(TRIM(u.username), ''), e.chat_jid) AS first_name,
                  u.group_number,
                  e.event_type,
                  e.event_key,
                  COALESCE(e.event_detail, '') AS event_detail,
                  e.created_at
           FROM ui_events e
           LEFT JOIN bot_users u ON u.chat_jid = e.chat_jid
           WHERE e.chat_jid LIKE 'tg:%'
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT ? OFFSET ?`
        )
        .bind(safeSize, offset)
        .all<UiEventFeedItem>();
      return {
        items: (res.results || []).map((r) => ({ ...r, created_at: Number(r.created_at || 0) })),
        total,
        page: safePage,
        pageSize: safeSize,
        totalPages,
      };
    } catch {
      return { items: [], total: 0, page: 0, pageSize: safeSize, totalPages: 1 };
    }
  }

  async getDailyAdminDigest(dayKey: string): Promise<DailyAdminDigest> {
    const now = Date.now();
    const parsedDayStart = Date.parse(`${dayKey}T00:00:00+02:00`);
    const dayStartMs = Number.isFinite(parsedDayStart) ? parsedDayStart : now - 86_400_000;
    const ms24h = now - 86_400_000;
    const ms7d = now - 7 * 86_400_000;

    const [cntRow, msg7dRes, ui7dRes, usersRes, bcastRes] = await Promise.all([
      this.db
        .prepare(
          `SELECT
             (SELECT COUNT(*) FROM bot_users WHERE chat_jid LIKE 'tg:%') AS totalRegistered,
             (SELECT COUNT(*) FROM bot_users WHERE chat_jid LIKE 'tg:%' AND first_seen_at >= ?) AS newToday,
             (SELECT COUNT(*) FROM chat_logs WHERE had_error = 1 AND created_at >= ?) AS errors24h,
             (SELECT COUNT(*) FROM drive_files WHERE UPPER(module_code) = 'RS' AND drive_url LIKE '%/file/d/%') AS driveFilesCount`
        )
        .bind(dayStartMs, ms24h)
        .first<Record<string, number>>(),
      this.db
        .prepare(
          `SELECT chat_jid, created_at
           FROM messages
           WHERE role = 'user' AND created_at >= ?`
        )
        .bind(ms7d)
        .all<{ chat_jid: string; created_at: number }>(),
      this.db
        .prepare(
          `SELECT chat_jid, event_key, event_detail, created_at
           FROM ui_events
           WHERE created_at >= ?`
        )
        .bind(ms7d)
        .all<{ chat_jid: string; event_key: string; event_detail: string; created_at: number }>(),
      this.db
        .prepare("SELECT chat_jid, first_name, username, group_number FROM bot_users WHERE chat_jid LIKE 'tg:%'")
        .all<{ chat_jid: string; first_name: string; username: string; group_number: number | null }>(),
      this.db
        .prepare(
          `SELECT id, kind, status, sent_count, total_targets, failed_count
           FROM broadcast_jobs
           WHERE created_at >= ?
           ORDER BY created_at DESC
           LIMIT 20`
        )
        .bind(dayStartMs)
        .all<{ id: string; kind: string; status: string; sent_count: number; total_targets: number; failed_count: number }>(),
    ]);

    const chattedTodaySet = new Set<string>();
    const tappedTodaySet = new Set<string>();
    const activeTodaySet = new Set<string>();
    const active24hSet = new Set<string>();
    const active7dSet = new Set<string>();
    const activity = new Map<string, { msgs: number; taps: number }>();
    const pdfCounts = new Map<string, number>();
    let studentMsgsToday = 0;
    let uiTapsToday = 0;

    for (const r of msg7dRes.results || []) {
      const jid = String(r.chat_jid || '');
      if (!jid.startsWith('tg:')) continue;
      const ts = Number(r.created_at || 0);
      active7dSet.add(jid);
      if (ts >= ms24h) active24hSet.add(jid);
      if (ts >= dayStartMs) {
        chattedTodaySet.add(jid);
        activeTodaySet.add(jid);
        studentMsgsToday += 1;
        const cur = activity.get(jid) || { msgs: 0, taps: 0 };
        cur.msgs += 1;
        activity.set(jid, cur);
      }
    }

    for (const r of ui7dRes.results || []) {
      const jid = String(r.chat_jid || '');
      if (!jid.startsWith('tg:')) continue;
      const ts = Number(r.created_at || 0);
      active7dSet.add(jid);
      if (ts >= ms24h) active24hSet.add(jid);
      if (ts >= dayStartMs) {
        tappedTodaySet.add(jid);
        activeTodaySet.add(jid);
        uiTapsToday += 1;
        const cur = activity.get(jid) || { msgs: 0, taps: 0 };
        cur.taps += 1;
        activity.set(jid, cur);
        const detail = String(r.event_detail || '').trim();
        if (r.event_key === 'cb:drv:pdf' && detail) {
          pdfCounts.set(detail, (pdfCounts.get(detail) || 0) + 1);
        }
      }
    }

    const userMap = new Map<string, { first_name: string; username: string; group_number: number | null }>();
    for (const u of usersRes.results || []) userMap.set(u.chat_jid, u);
    const topStudentsToday = Array.from(activity.entries())
      .map(([chat_jid, st]) => {
        const u = userMap.get(chat_jid);
        return {
          chat_jid,
          first_name: (u?.first_name || '').trim() || (u?.username || '').trim() || chat_jid,
          group_number: u?.group_number ?? null,
          msgs: st.msgs,
          taps: st.taps,
        };
      })
      .sort((a, b) => b.msgs * 2 + b.taps - (a.msgs * 2 + a.taps))
      .slice(0, 4);

    const topPdfsToday = Array.from(pdfCounts.entries())
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    let checkinsSentToday = 0;
    const broadcastsToday: DailyAdminDigest['broadcastsToday'] = [];
    for (const b of bcastRes.results || []) {
      if (b.kind === 'ai_checkin' || b.kind === 'checkin') {
        checkinsSentToday += Number(b.sent_count || 0);
      } else if (broadcastsToday.length < 5) {
        broadcastsToday.push({
          id: b.id,
          kind: b.kind,
          status: b.status,
          sent: Number(b.sent_count || 0),
          total: Number(b.total_targets || 0),
          failed: Number(b.failed_count || 0),
        });
      }
    }

    return {
      dayKey,
      totalRegistered: Number(cntRow?.totalRegistered || 0),
      newToday: Number(cntRow?.newToday || 0),
      activeToday: activeTodaySet.size,
      chattedToday: chattedTodaySet.size,
      tappedToday: tappedTodaySet.size,
      active24h: active24hSet.size,
      active7d: active7dSet.size,
      studentMsgsToday,
      uiTapsToday,
      errors24h: Number(cntRow?.errors24h || 0),
      driveFilesCount: Number(cntRow?.driveFilesCount || 0),
      topPdfsToday,
      topStudentsToday,
      broadcastsToday,
      checkinsSentToday,
    };
  }

  async getAdminActiveSnapshot(dayKey: string): Promise<{ activeToday: number; active7d: number }> {
    const raw = await this.getSetting('admin_active_snap_cache');
    if (raw) {
      try {
        const cached = JSON.parse(raw) as { dayKey?: string; at?: number; activeToday?: number; active7d?: number };
        if (
          cached.dayKey === dayKey &&
          typeof cached.at === 'number' &&
          Date.now() - cached.at < 5 * 60_000 &&
          typeof cached.activeToday === 'number' &&
          typeof cached.active7d === 'number'
        ) {
          return { activeToday: cached.activeToday, active7d: cached.active7d };
        }
      } catch {
        // ignore invalid cache JSON
      }
    }
    const digest = await this.getDailyAdminDigest(dayKey);
    const snap = { activeToday: digest.activeToday, active7d: digest.active7d };
    await this.setSetting('admin_active_snap_cache', JSON.stringify({ dayKey, at: Date.now(), ...snap })).catch(() => {});
    return snap;
  }

  async getMidnightCheckupReport(dayKey: string): Promise<MidnightCheckupReport> {
    const ms24h = Date.now() - 86_400_000;
    const [
      digest,
      volRow,
      errRes,
      slowRes,
      emptyRes,
      stuMsgRes,
      failBcastRes,
      badNameRes,
      lowMcqRes,
      stuckRes,
    ] = await Promise.all([
      this.getDailyAdminDigest(dayKey),
      this.db
        .prepare(
          `SELECT
             (SELECT COUNT(*) FROM messages WHERE role = 'user' AND chat_jid LIKE 'tg:%' AND created_at >= ?) AS studentMsgs24h,
             (SELECT COUNT(*) FROM ui_events WHERE chat_jid LIKE 'tg:%' AND created_at >= ?) AS uiTaps24h`
        )
        .bind(ms24h, ms24h)
        .first<{ studentMsgs24h: number; uiTaps24h: number }>(),
      this.db
        .prepare(
          `SELECT id, chat_jid, bot_kind, substr(error_detail, 1, 160) AS error_detail, substr(user_text, 1, 100) AS user_text
           FROM chat_logs WHERE had_error = 1 AND created_at >= ? ORDER BY id DESC LIMIT 6`
        )
        .bind(ms24h)
        .all<{ id: number; chat_jid: string; bot_kind: string; error_detail: string; user_text: string }>(),
      this.db
        .prepare(
          `SELECT id, chat_jid, bot_kind, latency_ms, substr(user_text, 1, 100) AS user_text
           FROM chat_logs WHERE latency_ms >= 15000 AND created_at >= ? ORDER BY latency_ms DESC LIMIT 5`
        )
        .bind(ms24h)
        .all<{ id: number; chat_jid: string; bot_kind: string; latency_ms: number; user_text: string }>(),
      this.db
        .prepare(
          `SELECT id, chat_jid, bot_kind, substr(user_text, 1, 100) AS user_text, substr(assistant_text, 1, 100) AS assistant_text
           FROM chat_logs
           WHERE created_at >= ?
             AND ((TRIM(assistant_text) = '' AND tool_calls_json NOT LIKE '%send_voice_note%')
               OR assistant_text LIKE '%ran out of steps/time%')
           ORDER BY id DESC LIMIT 5`
        )
        .bind(ms24h)
        .all<{ id: number; chat_jid: string; bot_kind: string; user_text: string; assistant_text: string }>(),
      this.db
        .prepare(
          `SELECT m.chat_jid,
                  COALESCE(NULLIF(TRIM(u.first_name), ''), NULLIF(TRIM(u.username), ''), m.chat_jid) AS first_name,
                  u.group_number,
                  substr(m.content, 1, 160) AS text
           FROM messages m
           LEFT JOIN bot_users u ON u.chat_jid = m.chat_jid
           WHERE m.role = 'user' AND m.chat_jid LIKE 'tg:%' AND m.created_at >= ?
           ORDER BY m.id DESC LIMIT 120`
        )
        .bind(ms24h)
        .all<{ chat_jid: string; first_name: string; group_number: number | null; text: string }>(),
      this.db
        .prepare(
          `SELECT id, kind, sent_count AS sent, failed_count AS failed, total_targets AS total
           FROM broadcast_jobs WHERE created_at >= ? AND failed_count >= 1 ORDER BY created_at DESC LIMIT 5`
        )
        .bind(ms24h)
        .all<{ id: string; kind: string; sent: number; failed: number; total: number }>(),
      this.db
        .prepare(
          `SELECT chat_jid, first_name
           FROM bot_users
           WHERE chat_jid LIKE 'tg:%'
             AND (length(first_name) > 22 OR first_name LIKE '%?%' OR lower(first_name) LIKE '%sgd%' OR lower(first_name) LIKE '%lecture%' OR lower(first_name) LIKE '%pdf%')
           LIMIT 5`
        )
        .all<{ chat_jid: string; first_name: string }>(),
      this.db
        .prepare(
          `SELECT id, subject, times_shown, times_correct
           FROM mcq_bank
           WHERE times_shown >= 5 AND (times_correct * 100.0 / times_shown) < 25
           ORDER BY times_shown DESC LIMIT 4`
        )
        .all<{ id: string; subject: string; times_shown: number; times_correct: number }>(),
      this.db
        .prepare(
          `SELECT substr(key, 21) AS driveFileId, CAST(value AS INTEGER) AS fails
           FROM bot_settings
           WHERE key LIKE 'lecture_index_fails:%'
             AND CAST(value AS INTEGER) >= 3
             AND CAST(value AS INTEGER) < 99
             AND NOT EXISTS (SELECT 1 FROM lectures WHERE id = 'rs_df_' || substr(key, 21))
           LIMIT 5`
        )
        .all<{ driveFileId: string; fails: number }>(),
    ]);

    const complaintRe = /(?:غلط|مش ده|فين\s*(?:ال)?ملف|^فين[؟?\s]*$|مفيش\s*حاجة|مبعتش|بايظ|خربان|not it|wrong|wring|didn'?t send|nothing sent|broken|\bbug\b|hallucinat)/i;
    const seenComplaint = new Set<string>();
    const studentComplaints: MidnightCheckupReport['studentComplaints'] = [];
    for (const m of stuMsgRes.results || []) {
      const txt = (m.text || '').trim();
      if (!txt || !complaintRe.test(txt)) continue;
      const key = `${m.chat_jid}:${txt.slice(0, 40).toLowerCase()}`;
      if (seenComplaint.has(key)) continue;
      seenComplaint.add(key);
      studentComplaints.push({
        chat_jid: m.chat_jid,
        first_name: m.first_name,
        group_number: m.group_number,
        text: txt,
      });
      if (studentComplaints.length >= 6) break;
    }

    const errors = errRes.results || [];
    const slowTurns = slowRes.results || [];
    const emptyOrTimeoutReplies = emptyRes.results || [];
    const failedBroadcasts = (failBcastRes.results || []).map((b) => ({
      id: b.id,
      kind: b.kind,
      sent: Number(b.sent || 0),
      failed: Number(b.failed || 0),
      total: Number(b.total || 0),
    }));
    const badUserNames = badNameRes.results || [];
    const lowAccuracyMcqs = (lowMcqRes.results || []).map((q) => ({
      id: q.id,
      subject: q.subject,
      times_shown: Number(q.times_shown || 0),
      times_correct: Number(q.times_correct || 0),
    }));
    const stuckIndexPdfs = (stuckRes.results || []).map((s) => ({
      driveFileId: s.driveFileId,
      fails: Number(s.fails || 0),
    }));

    const totalIssues =
      errors.length +
      slowTurns.length +
      emptyOrTimeoutReplies.length +
      studentComplaints.length +
      failedBroadcasts.length +
      badUserNames.length +
      lowAccuracyMcqs.length +
      stuckIndexPdfs.length;

    return {
      dayKey,
      active24h: digest.active24h,
      active7d: digest.active7d,
      studentMsgs24h: Number(volRow?.studentMsgs24h || 0),
      uiTaps24h: Number(volRow?.uiTaps24h || 0),
      errors,
      slowTurns,
      emptyOrTimeoutReplies,
      studentComplaints,
      failedBroadcasts,
      badUserNames,
      lowAccuracyMcqs,
      stuckIndexPdfs,
      totalIssues,
    };
  }

  async getUserUiActivity(chatJid: string, limit = 12): Promise<UserUiActivity> {
    const empty: UserUiActivity = { totalCmds: 0, totalTaps: 0, topActions: [], recent: [] };
    try {
      const [aggRow, topRes, recRes] = await Promise.all([
        this.db
          .prepare(
            `SELECT
               SUM(CASE WHEN event_type = 'cmd' THEN 1 ELSE 0 END) AS totalCmds,
               SUM(CASE WHEN event_type = 'cb' THEN 1 ELSE 0 END) AS totalTaps
             FROM ui_events WHERE chat_jid = ?`
          )
          .bind(chatJid)
          .first<{ totalCmds: number; totalTaps: number }>(),
        this.db
          .prepare(
            `SELECT event_key AS key, COUNT(*) AS cnt
             FROM ui_events WHERE chat_jid = ?
             GROUP BY event_key ORDER BY cnt DESC LIMIT 6`
          )
          .bind(chatJid)
          .all<{ key: string; cnt: number }>(),
        this.db
          .prepare(
            `SELECT event_type, event_key, COALESCE(event_detail, '') AS event_detail, created_at
             FROM ui_events WHERE chat_jid = ?
             ORDER BY created_at DESC LIMIT ?`
          )
          .bind(chatJid, Math.min(30, Math.max(1, limit)))
          .all<{ event_type: string; event_key: string; event_detail: string; created_at: number }>(),
      ]);
      return {
        totalCmds: Number(aggRow?.totalCmds || 0),
        totalTaps: Number(aggRow?.totalTaps || 0),
        topActions: (topRes.results || []).map((r) => ({ key: r.key, cnt: Number(r.cnt || 0) })),
        recent: recRes.results || [],
      };
    } catch {
      return empty;
    }
  }

  async getRichHabitAnalytics(todayKey: string, yesterdayKey: string): Promise<HabitAnalyticsReport> {
    const weekAgoKey = this.shiftIsoDate(todayKey, -6);
    const now = Date.now();
    const [
      aggRow,
      playedRow,
      quietRow,
      dueRow,
      pollRow,
      topRes,
      hardRes,
      groupCup,
      uiEvents,
    ] = await Promise.all([
      this.db
        .prepare(
          `SELECT
             SUM(CASE WHEN last_completed_day IN (?, ?) OR last_freeze_day = ? THEN 1 ELSE 0 END) AS activeValidStreaks,
             AVG(CASE WHEN last_completed_day IN (?, ?) OR last_freeze_day = ? THEN current_streak END) AS avgStreak,
             MAX(CASE WHEN last_completed_day IN (?, ?) OR last_freeze_day = ? THEN current_streak ELSE 0 END) AS topStreak,
             SUM(xp) AS totalXpAll,
             SUM(total_answered) AS totalAnswered,
             SUM(total_correct) AS totalCorrect,
             SUM(chests_opened) AS chestsOpened,
             SUM(shields_used) AS shieldsUsed
           FROM user_gamification`
        )
        .bind(todayKey, yesterdayKey, yesterdayKey, todayKey, yesterdayKey, yesterdayKey, todayKey, yesterdayKey, yesterdayKey)
        .first<{
          activeValidStreaks: number;
          avgStreak: number | null;
          topStreak: number;
          totalXpAll: number;
          totalAnswered: number;
          totalCorrect: number;
          chestsOpened: number;
          shieldsUsed: number;
        }>(),
      this.db
        .prepare(
          `SELECT
             SUM(CASE WHEN daily_xp_day = ? THEN 1 ELSE 0 END) AS playedToday,
             SUM(CASE WHEN daily_xp_day >= ? THEN 1 ELSE 0 END) AS played7d
           FROM user_gamification`
        )
        .bind(todayKey, weekAgoKey)
        .first<{ playedToday: number; played7d: number }>(),
      this.db
        .prepare("SELECT COUNT(*) AS c FROM bot_settings WHERE key LIKE 'checkins_muted:tg:%' AND value = 'on'")
        .first<{ c: number }>(),
      this.db
        .prepare('SELECT COUNT(*) AS c FROM user_srs_cards WHERE last_result = 0')
        .first<{ c: number }>(),
      this.db
        .prepare(
          `SELECT COUNT(*) AS sent,
                  SUM(CASE WHEN answered = 1 THEN 1 ELSE 0 END) AS ans,
                  SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) AS ok
           FROM evening_poll_sent WHERE day_key = ?`
        )
        .bind(todayKey)
        .first<{ sent: number; ans: number; ok: number }>(),
      this.db
        .prepare(
          `SELECT COALESCE(NULLIF(TRIM(u.first_name), ''), u.chat_jid) AS first_name,
                  g.chat_jid,
                  u.group_number,
                  CASE WHEN g.last_completed_day IN (?, ?) OR g.last_freeze_day = ? THEN g.current_streak ELSE 0 END AS current_streak,
                  g.best_streak,
                  g.xp,
                  COALESCE(pr.studied_count, 0) AS studied_count,
                  g.total_correct,
                  g.total_answered
           FROM user_gamification g
           LEFT JOIN bot_users u ON u.chat_jid = g.chat_jid
           LEFT JOIN (SELECT chat_jid, COUNT(*) AS studied_count FROM user_lecture_progress GROUP BY chat_jid) pr ON pr.chat_jid = g.chat_jid
           WHERE g.xp > 0 OR g.total_answered > 0
           ORDER BY g.xp DESC, current_streak DESC
           LIMIT 10`
        )
        .bind(todayKey, yesterdayKey, yesterdayKey)
        .all<{
          first_name: string;
          chat_jid: string;
          group_number: number | null;
          current_streak: number;
          best_streak: number;
          xp: number;
          studied_count: number;
          total_correct: number;
          total_answered: number;
        }>(),
      this.db
        .prepare(
          `SELECT id, subject, week_num, lecture_title, times_shown, times_correct
           FROM mcq_bank
           WHERE times_shown >= 1
           ORDER BY (CAST(times_correct AS REAL) / times_shown) ASC, times_shown DESC
           LIMIT 8`
        )
        .all<{ id: string; subject: string; week_num: number; lecture_title: string; times_shown: number; times_correct: number }>(),
      this.getGroupCupStandings(),
      this.getUiEventSummary(now - 30 * 86_400_000),
    ]);

    const totalAnswered = Number(aggRow?.totalAnswered || 0);
    const totalCorrect = Number(aggRow?.totalCorrect || 0);
    return {
      activeValidStreaks: Number(aggRow?.activeValidStreaks || 0),
      playedToday: Number(playedRow?.playedToday || 0),
      played7d: Number(playedRow?.played7d || 0),
      quietModeUsers: Number(quietRow?.c || 0),
      avgStreak: Math.round(Number(aggRow?.avgStreak || 0) * 10) / 10,
      topStreak: Number(aggRow?.topStreak || 0),
      totalXpAll: Number(aggRow?.totalXpAll || 0),
      totalAnswered,
      totalCorrect,
      accuracyPct: totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0,
      chestsOpened: Number(aggRow?.chestsOpened || 0),
      shieldsUsed: Number(aggRow?.shieldsUsed || 0),
      dueSrsTotal: Number(dueRow?.c || 0),
      pollSentToday: Number(pollRow?.sent || 0),
      pollAnsweredToday: Number(pollRow?.ans || 0),
      pollCorrectToday: Number(pollRow?.ok || 0),
      topPlayers: topRes.results || [],
      hardestMcqs: (hardRes.results || []).map((m) => ({
        ...m,
        accuracyPct: m.times_shown > 0 ? Math.round((m.times_correct / m.times_shown) * 100) : 0,
      })),
      groupCup,
      uiEvents,
    };
  }
}
