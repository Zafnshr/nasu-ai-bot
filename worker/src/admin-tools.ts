import type { D1NasuDatabase } from './db.js';
import { runAutonomousDriveSync } from './drive-sync.js';
import { formatAnnouncementText, humanizeUiEventKey, SELECTABLE_MODELS } from './format.js';
import type { ToolDefinition } from './router.js';
import { buildAucScheduleEntries, cairoDateStr, dateRangeIso, formatTime12h } from './tools.js';

export interface AdminUploadMeta {
  fileName: string;
  extractedText: string;
  uploadedAt: number;
  fileId?: string;
  mediaType?: 'document' | 'voice' | 'audio' | 'photo';
}

export interface EdgeAdminContext {
  db: D1NasuDatabase;
  sendMainMessage: (chatJid: string, text: string, opts?: { verbatim?: boolean; replyMarkup?: Record<string, unknown> }) => Promise<void>;
  sendMainMedia?: (
    chatJid: string,
    opts: { mediaType: 'voice' | 'audio' | 'photo' | 'document'; fileId?: string; ttsText?: string; caption?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  sendAdminDocument?: (fileName: string, content: string, caption?: string) => Promise<{ ok: boolean; error?: string }>;
  previewCronCard?: (kind: 'evening_poll' | 'morning_agenda' | 'weather_brief') => Promise<{ ok: boolean; detail?: string; error?: string }>;
  latestUpload: AdminUploadMeta | null;
  clearLatestUpload: () => Promise<void>;
  ownerChatJid?: string;
  github?: {
    token?: string;
    repo?: string;
    branch?: string;
  };
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToUtf8(b64: string): string {
  const clean = String(b64 || '').replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function sanitizeRepoPath(rawPath: string): { ok: true; path: string } | { ok: false; error: string } {
  const cleaned = String(rawPath || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned || cleaned === '.') return { ok: true, path: '' };
  const segs = cleaned.split('/').filter(Boolean);
  if (segs.some((s) => s === '.' || s === '..')) {
    return { ok: false, error: 'Invalid path traversal ("..").' };
  }
  const joined = segs.join('/');
  if (/(^|\/)\.env($|\.)/i.test(joined) || /\.(pem|key|p12)$/i.test(joined) || /secrets\./i.test(joined)) {
    return { ok: false, error: 'Access to .env or secret files is blocked.' };
  }
  return { ok: true, path: joined };
}

function encodeGithubPath(path: string): string {
  if (!path) return '';
  return path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
}

async function githubApi(
  ctx: EdgeAdminContext,
  apiPath: string,
  init?: RequestInit
): Promise<{ ok: true; status: number; data: any } | { ok: false; status: number; error: string }> {
  const token = (ctx.github?.token || '').trim();
  const repo = (ctx.github?.repo || '').trim();
  if (!token || !repo) {
    return {
      ok: false,
      status: 400,
      error:
        'GitHub code access is not configured yet. Connect your private GitHub repo and set GITHUB_TOKEN + GITHUB_REPO in secrets.',
    };
  }
  const url = `https://api.github.com/repos/${repo}${apiPath}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'nasu-ai-admin-bot',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
    signal: AbortSignal.timeout(20_000),
  });
  const txt = await res.text();
  let data: any = null;
  try {
    data = txt ? JSON.parse(txt) : null;
  } catch {
    data = { message: txt };
  }
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: String(data?.message || txt || `GitHub HTTP ${res.status}`),
    };
  }
  return { ok: true, status: res.status, data };
}

interface BannedEntry {
  chat_jid: string;
  reason: string;
  banned_at: number;
}

function cairoTodayKey(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
}

function normalizeToggle(raw: unknown): 'on' | 'off' | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (['on', 'true', '1', 'yes', 'enable', 'enabled'].includes(s)) return 'on';
  if (['off', 'false', '0', 'no', 'disable', 'disabled'].includes(s)) return 'off';
  return null;
}

function normalizeAlphaTokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/\bnv\b/g, 'nvidia')
    .replace(/\boc\b/g, 'opencode')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function matchSelectableModel(tok: string): string {
  const clean = tok.replace(/^[\s\[\]"'`]+|[\s\[\]"'`]+$/g, '').trim();
  if (!clean) return '';
  const low = clean.toLowerCase();
  const exact = SELECTABLE_MODELS.find(
    (m) =>
      m.id.toLowerCase() === low ||
      m.code.toLowerCase() === low ||
      m.label.toLowerCase() === low ||
      m.short.toLowerCase() === low
  );
  if (exact) return exact.id;

  const qCompact = low.replace(/[^a-z0-9]/g, '');
  const compactMatch = SELECTABLE_MODELS.find(
    (m) =>
      m.id.toLowerCase().replace(/[^a-z0-9]/g, '') === qCompact ||
      m.label.toLowerCase().replace(/[^a-z0-9]/g, '') === qCompact ||
      m.short.toLowerCase().replace(/[^a-z0-9]/g, '') === qCompact
  );
  if (compactMatch) return compactMatch.id;

  const qTokens = normalizeAlphaTokens(clean);
  if (qTokens.length > 0) {
    let bestId = '';
    let bestScore = -999;
    for (const m of SELECTABLE_MODELS) {
      const hay = `${m.id} ${m.label} ${m.short}`.toLowerCase();
      const hayTokens = new Set(normalizeAlphaTokens(hay));
      const allMatch = qTokens.every((qt) => hayTokens.has(qt) || hay.includes(qt));
      if (allMatch) {
        const score = qTokens.length * 10 - hayTokens.size;
        if (score > bestScore) {
          bestScore = score;
          bestId = m.id;
        }
      }
    }
    if (bestId) return bestId;
  }
  return clean;
}

function resolveModelTokens(raw: unknown): string[] {
  let rawList: string[] = [];
  if (Array.isArray(raw)) {
    rawList = raw.map((x) => String(x || '').trim());
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          rawList = parsed.map((x) => String(x || '').trim());
        }
      } catch {
        // fall through
      }
    }
    if (!rawList.length && trimmed) {
      rawList = trimmed.split(/[\n,]+/).map((s) => s.trim());
    }
  }
  const out: string[] = [];
  for (const tok of rawList) {
    const resolved = matchSelectableModel(tok);
    if (!resolved || resolved.toLowerCase() === 'auto') continue;
    out.push(resolved);
  }
  return Array.from(new Set(out));
}

const ARABIC_NAME_MAP: Array<[RegExp, string]> = [
  [/عبد\s*الرحمن|عبدالرحمن/g, 'abdalrahman'],
  [/عبد\s*الله|عبدالله/g, 'abdallah'],
  [/مهاب/g, 'mohab'],
  [/زياد/g, 'zyad'],
  [/يوسف/g, 'youssef'],
  [/مصطف[ىي]/g, 'mostafa'],
  [/عمر/g, 'omar'],
  [/فاطم[ةه]/g, 'fatma'],
  [/ملك/g, 'malak'],
  [/سار[ةه]/g, 'sara'],
  [/نور/g, 'nour'],
  [/[أإاآ]رو[ىي]/g, 'arwa'],
  [/هنا/g, 'hana'],
  [/[أإاآ]حمد/g, 'ahmed'],
  [/محمد/g, 'mohamed'],
  [/هبه|هب[ةه]/g, 'heba'],
  [/جن[ىي]/g, 'jana'],
  [/مريم/g, 'mariam'],
  [/خالد/g, 'khaled'],
  [/علي|على/g, 'ali'],
  [/عمرو/g, 'amr'],
  [/حسن/g, 'hassan'],
  [/حسين/g, 'hussein'],
  [/طارق/g, 'tarek'],
  [/كريم/g, 'karim'],
  [/سلم[ىي]/g, 'salma'],
  [/ند[ىي]/g, 'nada'],
  [/[أإاآ]مني[ةه]/g, 'omnia'],
  [/روان/g, 'rawan'],
  [/شروق/g, 'shrouk'],
  [/تامر/g, 'tamer'],
  [/هشام/g, 'hesham'],
  [/عماد/g, 'emad'],
  [/صب[اأ]ح|سبا/g, 'seba'],
  [/[أإاآ]دم/g, 'adam'],
];

const ARABIC_CHAR_LATIN: Record<string, string> = {
  ا: 'a', أ: 'a', إ: 'a', آ: 'a', ى: 'a', ة: 'a',
  ب: 'b', ت: 't', ث: 's', ج: 'g', ح: 'h', خ: 'k',
  د: 'd', ذ: 'z', ر: 'r', ز: 'z', س: 's', ش: 'sh',
  ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh',
  ف: 'f', ق: 'k', ك: 'k', ل: 'l', م: 'm', ن: 'n',
  ه: 'h', و: 'o', ي: 'i', ئ: 'i', ء: '', ؤ: 'o',
};

function transliterateArabicToLatin(s: string): string {
  let out = String(s || '');
  if (!/[\u0600-\u06FF]/.test(out)) return out;
  for (const [re, lat] of ARABIC_NAME_MAP) {
    out = out.replace(re, ` ${lat} `);
  }
  out = out
    .split('')
    .map((ch) => (ch in ARABIC_CHAR_LATIN ? ARABIC_CHAR_LATIN[ch] : ch))
    .join('');
  return out.replace(/\s+/g, ' ').trim();
}

export function normalizePhoneticName(raw: string): string {
  let s = transliterateArabicToLatin(String(raw || '').toLowerCase());
  s = s
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\b(?:el|al)\s+/g, 'el')
    .replace(/ph/g, 'f')
    .replace(/kh/g, 'k')
    .replace(/ou|oo|ow/g, 'u')
    .replace(/ee|ie|ei/g, 'i')
    .replace(/y/g, 'i')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[n];
}

export function fuzzyScoreStudent(
  user: { first_name: string; username: string; chat_jid: string },
  query: string
): number {
  const rawQ = String(query || '').trim().toLowerCase();
  if (!rawQ) return 0;
  const fnRaw = (user.first_name || '').toLowerCase();
  const unRaw = (user.username || '').toLowerCase();
  const jidRaw = (user.chat_jid || '').toLowerCase();

  if (jidRaw === rawQ || jidRaw === `tg:${rawQ}`) return 100;
  if (fnRaw === rawQ || unRaw === rawQ) return 95;
  if (fnRaw.includes(rawQ) || unRaw.includes(rawQ) || jidRaw.includes(rawQ)) return 82;

  const qNorm = normalizePhoneticName(rawQ);
  const fnNorm = normalizePhoneticName(fnRaw);
  const unNorm = normalizePhoneticName(unRaw);
  if (!qNorm) return 0;

  if (fnNorm === qNorm || unNorm === qNorm) return 90;
  const qCompact = qNorm.replace(/\s+/g, '');
  const fnCompact = fnNorm.replace(/\s+/g, '');
  const unCompact = unNorm.replace(/\s+/g, '');
  if (qCompact.length >= 3 && (fnCompact.includes(qCompact) || unCompact.includes(qCompact))) return 78;

  const qTokens = qNorm.split(/\s+/).filter((t) => t.length >= 2);
  const hayTokens = `${fnNorm} ${unNorm}`.split(/\s+/).filter((t) => t.length >= 2);
  if (!qTokens.length || !hayTokens.length) return 0;

  let matched = 0;
  let score = 0;
  for (const qt of qTokens) {
    let bestTok = 0;
    for (const ht of hayTokens) {
      if (ht === qt) {
        bestTok = Math.max(bestTok, 30);
      } else if (ht.startsWith(qt) || qt.startsWith(ht)) {
        if (Math.min(ht.length, qt.length) >= 3) bestTok = Math.max(bestTok, 22);
      } else {
        const dist = levenshtein(qt, ht);
        const maxDist = qt.length >= 6 || ht.length >= 6 ? 2 : 1;
        if (dist <= maxDist && Math.min(qt.length, ht.length) >= 3) {
          bestTok = Math.max(bestTok, dist === 1 ? 20 : 14);
        } else {
          // Also check stripped el-/al- prefix comparison (e.g. elhabroki vs habrouki)
          const qNoEl = qt.replace(/^el/, '');
          const hNoEl = ht.replace(/^el/, '');
          if (qNoEl.length >= 4 && hNoEl.length >= 4 && levenshtein(qNoEl, hNoEl) <= 2) {
            bestTok = Math.max(bestTok, 16);
          }
        }
      }
    }
    if (bestTok > 0) {
      matched++;
      score += bestTok;
    }
  }
  if (matched === 0) return 0;
  // Require at least first token match if multi-token query, or compound match against full compact name
  if (qTokens.length >= 2 && matched < qTokens.length && levenshtein(qCompact, fnCompact) > 3) {
    const firstMatch = hayTokens.some((ht) => ht === qTokens[0] || levenshtein(ht, qTokens[0]) <= 1);
    return firstMatch ? Math.min(45, score) : 0;
  }
  if (matched === qTokens.length) score += 15;
  return Math.min(88, score);
}

async function resolveTargetChatJid(
  db: D1NasuDatabase,
  args: Record<string, unknown>,
  ownerChatJid?: string
): Promise<string | null> {
  const rawJid = String(args.chat_jid || '').trim();
  if (rawJid) {
    if ((rawJid.toLowerCase() === 'me' || rawJid.toLowerCase() === 'owner') && ownerChatJid) {
      return ownerChatJid;
    }
    if (/^tg:\d+$/.test(rawJid)) return rawJid;
    if (/^\d+$/.test(rawJid)) return `tg:${rawJid}`;
  }
  const nameQ = String(args.name || rawJid || '').trim();
  if (!nameQ) return null;
  if ((nameQ.toLowerCase() === 'me' || nameQ.toLowerCase() === 'owner') && ownerChatJid) return ownerChatJid;
  const users = await db.listUsers(500);
  let best: { chat_jid: string; score: number } | null = null;
  for (const u of users) {
    const sc = fuzzyScoreStudent(u, nameQ);
    if (sc > 0 && (!best || sc > best.score)) {
      best = { chat_jid: u.chat_jid, score: sc };
    }
  }
  return best && best.score >= 16 ? best.chat_jid : null;
}

async function readBannedUsers(db: D1NasuDatabase): Promise<BannedEntry[]> {
  const raw = await db.getSetting('banned_users');
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        if (typeof item === 'string') return { chat_jid: item, reason: '', banned_at: 0 };
        return {
          chat_jid: String(item?.chat_jid || '').trim(),
          reason: String(item?.reason || '').trim(),
          banned_at: Number(item?.banned_at || 0),
        };
      })
      .filter((x) => x.chat_jid);
  } catch {
    return [];
  }
}

export const ADMIN_TOOLS: ToolDefinition[] = [
  {
    name: 'admin_index_lecture',
    description: 'Index a lecture or notes into NASU AI Lecture Vault.',
    parameters: {
      type: 'object',
      properties: {
        subject: { type: 'string' },
        title: { type: 'string' },
        lecture_no: { type: 'string' },
        instructor: { type: 'string' },
        raw_text: { type: 'string' },
        resource_type: { type: 'string' },
        use_latest_upload: { type: 'boolean' },
      },
      required: ['subject', 'title'],
    },
  },
  {
    name: 'admin_list_lectures',
    description: 'List indexed lectures/textbooks.',
    parameters: { type: 'object', properties: { subject: { type: 'string' } } },
  },
  {
    name: 'admin_delete_lecture',
    description: 'Delete a lecture by id.',
    parameters: { type: 'object', properties: { lecture_id: { type: 'string' } }, required: ['lecture_id'] },
  },
  {
    name: 'admin_add_schedule_entry',
    description: 'Add a class, SGD, lab, advisory, or exam entry (14 groups + per-group rooms).',
    parameters: {
      type: 'object',
      properties: {
        day_of_week: { type: 'string' },
        session_date: { type: 'string' },
        week_label: { type: 'string' },
        start_time: { type: 'string' },
        end_time: { type: 'string' },
        course: { type: 'string' },
        session_type: { type: 'string' },
        location: { type: 'string' },
        instructor: { type: 'string' },
        group_section: { type: 'string' },
        target_groups: { type: 'string' },
        group_rooms: { type: 'object' },
        exam_date: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['day_of_week', 'start_time', 'course'],
    },
  },
  {
    name: 'admin_bulk_replace_schedule',
    description: 'Replace the entire schedule in one shot.',
    parameters: {
      type: 'object',
      properties: { entries: { type: 'array', items: { type: 'object' } } },
      required: ['entries'],
    },
  },
  {
    name: 'admin_list_schedule',
    description: 'View saved schedule entries in 12-hour format. Supports "today", "tomorrow", "yesterday", "this_week", YYYY-MM-DD, weekday name, and optional group_number (1-14).',
    parameters: { type: 'object', properties: { day: { type: 'string' }, group_number: { type: 'number' } } },
  },
  {
    name: 'admin_delete_schedule_entry',
    description: 'Delete a schedule entry by numeric id.',
    parameters: { type: 'object', properties: { id: { type: 'number' } }, required: ['id'] },
  },
  {
    name: 'admin_add_playlist',
    description: 'Add a YouTube study playlist.',
    parameters: {
      type: 'object',
      properties: { subject: { type: 'string' }, title: { type: 'string' }, instructor: { type: 'string' }, url: { type: 'string' } },
      required: ['subject', 'title', 'url'],
    },
  },
  {
    name: 'admin_list_playlists',
    description: 'List study playlists.',
    parameters: { type: 'object', properties: { subject: { type: 'string' } } },
  },
  {
    name: 'admin_delete_playlist',
    description: 'Delete a study playlist by id.',
    parameters: { type: 'object', properties: { id: { type: 'number' } }, required: ['id'] },
  },
  {
    name: 'admin_set_user_group',
    description: 'Set a student user group number (1-14).',
    parameters: { type: 'object', properties: { chat_jid: { type: 'string' }, group_number: { type: 'number' } }, required: ['chat_jid', 'group_number'] },
  },
  {
    name: 'admin_add_bot_rule',
    description: 'Add a live system behavior rule for NASU AI.',
    parameters: { type: 'object', properties: { rule: { type: 'string' } }, required: ['rule'] },
  },
  {
    name: 'admin_list_bot_rules',
    description: 'List active bot rules.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_delete_bot_rule',
    description: 'Delete a bot rule by id.',
    parameters: { type: 'object', properties: { id: { type: 'number' } }, required: ['id'] },
  },
  {
    name: 'admin_set_setting',
    description: 'Set "access_mode" ("owner_only" | "open") or "welcome_message".',
    parameters: { type: 'object', properties: { key: { type: 'string' }, value: { type: 'string' } }, required: ['key', 'value'] },
  },
  {
    name: 'admin_post_announcement',
    description: 'Publish an active announcement.',
    parameters: { type: 'object', properties: { title: { type: 'string' }, body: { type: 'string' } }, required: ['title', 'body'] },
  },
  {
    name: 'admin_list_announcements',
    description: 'List active announcements.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_delete_announcement',
    description: 'Delete an announcement by id.',
    parameters: { type: 'object', properties: { id: { type: 'number' } }, required: ['id'] },
  },
  {
    name: 'admin_broadcast',
    description:
      'Queue and send a broadcast message to Telegram users safely across chunks (ONLY with confirmed_by_admin=true after admin approves the draft). Optional target_filter: "all" | "unmuted" | "ungrouped" | "group:1".."group:14" | "auc:Sunday" | "auc:Tuesday". Pass the admin\'s EXACT text character-for-character without paraphrasing.',
    parameters: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        target_filter: { type: 'string', description: 'Optional: "all" (default), "unmuted", "ungrouped", "group:1".."group:14", "auc:Sunday", or "auc:Tuesday"' },
        confirmed_by_admin: { type: 'boolean' },
      },
      required: ['message'],
    },
  },
  {
    name: 'admin_schedule_broadcast',
    description:
      'Schedule a future broadcast announcement to Telegram users at scheduled_iso (ISO with timezone, e.g. 2026-12-06T09:00:00+02:00) or after delay_minutes. Optional target_filter: "all" | "unmuted" | "ungrouped" | "group:1".."group:14" | "auc:Sunday" | "auc:Tuesday". ONLY set confirmed_by_admin=true after admin approves the draft. Pass the admin\'s EXACT text character-for-character.',
    parameters: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        target_filter: { type: 'string', description: 'Optional: "all" (default), "unmuted", "ungrouped", "group:1".."group:14", "auc:Sunday", or "auc:Tuesday"' },
        scheduled_iso: { type: 'string', description: 'ISO-8601 datetime with offset, e.g. 2026-12-06T09:00:00+02:00' },
        delay_minutes: { type: 'number', description: 'Alternative to scheduled_iso: send after N minutes from now.' },
        confirmed_by_admin: { type: 'boolean' },
      },
      required: ['message'],
    },
  },
  {
    name: 'admin_list_broadcasts',
    description: 'List recent and upcoming scheduled broadcast jobs (from broadcast_jobs table) with exact Cairo times, delivery counts, and Got-it confirmation counts. ALWAYS call this when asked about scheduled broadcasts or next announcements.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_get_broadcast_acks',
    description: 'List exactly which students tapped "✅ Got it" to confirm reading an announcement (defaults to the latest announcement job if job_id is omitted).',
    parameters: {
      type: 'object',
      properties: { job_id: { type: 'string', description: 'Optional broadcast job ID (defaults to latest bcast_* announcement)' } },
    },
  },
  {
    name: 'admin_cancel_broadcast',
    description: 'Cancel a scheduled or running broadcast job by ID, OR pass cancel_all=true to cancel ALL pending/running scheduled announcements in one shot.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        cancel_all: { type: 'boolean', description: 'Set true to cancel ALL scheduled and running broadcast jobs at once' },
      },
    },
  },
  {
    name: 'admin_get_stats',
    description: 'Get live stats (including active streaks, played today, accuracy), top users, and open SRS count.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_get_daily_summary',
    description: 'Get exact real student activity & daily summary in ONE fast call: unique active students today / 24h / 7d (strictly student messages + menu taps, never bot broadcasts), student chats, menu taps, top PDFs downloaded today, most active students, broadcasts sent, and 24h errors. ALWAYS call this first for active user counts or daily summaries.',
    parameters: {
      type: 'object',
      properties: {
        day_key: { type: 'string', description: 'Optional Cairo YYYY-MM-DD date (defaults to today)' },
      },
    },
  },
  {
    name: 'admin_run_checkup',
    description: 'Run the instant 24h bot checkup scan (errors, slow turns >= 15s, timeouts/empty replies, student complaints, failed broadcasts, bad onboarding names, low-accuracy MCQs, stuck Drive index PDFs).',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_get_habit_analytics',
    description: 'Get detailed Daily Streak & Habit Engine analytics: valid active streaks, daily/7d players, MCQ accuracy, chests opened, shields used, today quiz poll votes, hardest topics/MCQs, Group 1-14 Cup XP standings, AND 30d UI commands/buttons summary.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_get_ui_activity',
    description: 'Get detailed analytics on student /command and inline button usage (ui_events): total uses, unique users, top slash commands, top tapped features, most active students, live feed, OR exact per-student command & button history when chat_jid or user name is passed.',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string', description: 'Optional specific student chat_jid or name to inspect per-user commands & button taps' },
        days: { type: 'number', description: 'Lookback window in days for class-wide summary (default 30, max 365)' },
      },
    },
  },
  {
    name: 'admin_list_users',
    description: 'List or filter registered Telegram users WITH their group_number, auc_day (Sunday/Tuesday/None), and message count. Pass filter="ungrouped" to list users without a group.',
    parameters: {
      type: 'object',
      properties: {
        filter: { type: 'string', description: '"all" | "grouped" | "ungrouped"' },
        group_number: { type: 'number', description: 'Filter by group number (1-14)' },
        search: { type: 'string', description: 'Case-insensitive search across first_name, username, or chat_jid' },
        active_only: { type: 'boolean', description: 'If true, only return users with messages_count > 0' },
        limit: { type: 'number', description: 'Max rows to return (default 200, max 300)' },
      },
    },
  },
  {
    name: 'admin_reset_user_group',
    description: 'Reset a student user back to onboarding state (clears group_number to null and resets onboard_state). Accepts chat_jid or user name.',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string', description: 'e.g. tg:1322154938' },
        name: { type: 'string', description: 'Optional partial first_name or username if chat_jid not specified' },
      },
    },
  },
  {
    name: 'admin_delete_user',
    description: 'Completely delete a non-owner user and all their messages, facts, jobs, and settings from the database so they start fresh.',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string', description: 'e.g. tg:1322154938' },
        name: { type: 'string', description: 'Optional partial first_name or username if chat_jid not specified' },
      },
    },
  },
  {
    name: 'admin_get_chat_logs',
    description: 'Inspect recent main or admin bot chat_logs including model used, fallback chain, latency, and any silent errors. Supports limit up to 80, errors_only, and chat_jid/name filter.',
    parameters: {
      type: 'object',
      properties: {
        limit: { type: 'number' },
        bot_kind: { type: 'string', description: '"main" or "admin"' },
        errors_only: { type: 'boolean' },
        chat_jid: { type: 'string', description: 'Optional student chat_jid or fuzzy name filter' },
      },
    },
  },
  {
    name: 'admin_read_user_chat',
    description: 'Inspect ANY student or user FULL conversation history (live messages + optional archived_messages), full 360° profile (group, auc_day, DND, muted, gamification/XP/streak, completed lectures, scheduled jobs), saved facts, and UI activity. Supports limit up to 100, offset paging, include_archived, and keyword search.',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string', description: 'e.g. tg:1492771946 or "owner"' },
        name: { type: 'string', description: 'Fuzzy/Arabic/partial first_name or username' },
        limit: { type: 'number', description: 'Number of messages (default 35, max 100)' },
        offset: { type: 'number', description: 'Offset from newest message for paging older history (default 0)' },
        include_archived: { type: 'boolean', description: 'Include archived_messages too (default true)' },
        search: { type: 'string', description: 'Optional keyword filter inside this user chat' },
      },
    },
  },
  {
    name: 'admin_manage_user_facts',
    description: 'List, add/update, or delete saved memory facts (user_facts) for any user by chat_jid or name.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: '"list" | "upsert" | "delete"' },
        chat_jid: { type: 'string' },
        name: { type: 'string' },
        category: { type: 'string', description: 'Fact category (used for upsert, e.g. preference, identity, study)' },
        fact: { type: 'string', description: 'Fact text (for upsert)' },
        query: { type: 'string', description: 'Substring match (for delete)' },
      },
      required: ['action'],
    },
  },
  {
    name: 'admin_ban_user',
    description: 'List banned users, or ban/unban a non-owner user in bot_settings.banned_users.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: '"list" | "ban" | "unban"' },
        chat_jid: { type: 'string' },
        name: { type: 'string' },
        reason: { type: 'string' },
      },
      required: ['action'],
    },
  },
  {
    name: 'admin_set_user_model_queue',
    description: 'Override or clear the ordered AI model priority queue for a specific user (accepts model IDs like gemini-3.5-flash-lite, qwen/qwen3.8-27b, gemma-4-26b-a4b-it, openai/gpt-oss-120b or display labels; empty array resets to Auto).',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string' },
        name: { type: 'string' },
        models: { type: 'array', items: { type: 'string' }, description: 'Ordered list of preferred model IDs/labels, or [] for Auto' },
      },
      required: ['models'],
    },
  },
  {
    name: 'admin_send_direct_message',
    description:
      'Send a direct message from Main Bot (NASU AI) to a specific student by chat_jid or partial name. Pass the admin\'s EXACT message character-for-character without paraphrasing, translating, or adding greetings/headers/prefixes unless the admin explicitly asked you to compose it.',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string' },
        name: { type: 'string' },
        message: { type: 'string' },
      },
      required: ['message'],
    },
  },
  {
    name: 'admin_update_schedule_entry',
    description: 'Edit an existing CVS schedule entry in-place by its ID without deleting and recreating it.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'number' },
        day_of_week: { type: 'string' },
        start_time: { type: 'string' },
        end_time: { type: 'string' },
        course: { type: 'string' },
        session_type: { type: 'string' },
        location: { type: 'string' },
        instructor: { type: 'string' },
        group_section: { type: 'string' },
        session_date: { type: 'string' },
        week_label: { type: 'string' },
        notes: { type: 'string' },
        target_groups: { type: 'string' },
      },
      required: ['id'],
    },
  },
  {
    name: 'admin_update_bot_rule',
    description: 'Update the text of an existing behavioral rule in bot_rules in-place by ID.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'number' },
        rule: { type: 'string' },
      },
      required: ['id', 'rule'],
    },
  },
  {
    name: 'admin_search_lectures',
    description: 'Full-text search across all indexed lectures, practicals, guides, and textbooks in Lecture Vault.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        subject: { type: 'string' },
        resource_type: { type: 'string', description: '"lecture" | "practical" | "guide" | "textbook"' },
        limit: { type: 'number' },
      },
      required: ['query'],
    },
  },
  {
    name: 'admin_set_bot_config',
    description: 'Live-update Main Bot runtime settings without redeploy: access_mode (open/owner_only), maintenance_mode (on/off), maintenance_message, reactions_enabled (on/off), voice_enabled (on/off), upload_alerts_enabled (on/off — controls 1-tap Admin approval cards for new Drive uploads; never auto-broadcasts), admin_proactive_alerts (on/off — error alerts, complaint flags & 10 PM digest), schedule_time_format (12h/24h), schedule_item_spacing (spaced/compact), daily_msg_limit_per_user (integer, 0=unlimited), global_temperature (0.1-1.2), global_default_queue (comma-separated/JSON model IDs or labels, or empty), system_prompt_addon (live prompt instruction or empty to clear).',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string' },
        value: { type: 'string' },
      },
      required: ['key', 'value'],
    },
  },
  {
    name: 'admin_get_bot_config',
    description: 'Inspect all current live runtime Main Bot settings (access_mode, maintenance_mode, reactions, voice, temperature, daily cap, default queue, prompt directive, banned users).',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_query_db',
    description: 'Run a read-only SELECT or WITH SQL query against D1 (e.g. top models, error rates, student counts, lecture chunks). Mutating queries are blocked.',
    parameters: {
      type: 'object',
      properties: {
        sql: { type: 'string' },
      },
      required: ['sql'],
    },
  },
  {
    name: 'admin_reset_daily_counters',
    description: 'Clear usage_counters rows for a day_key (defaults to today Cairo YYYY-MM-DD) when recovering from temporary rate-limit exhaustion.',
    parameters: {
      type: 'object',
      properties: {
        day_key: { type: 'string', description: 'Optional YYYY-MM-DD (defaults to today in Africa/Cairo)' },
      },
    },
  },
  {
    name: 'admin_list_code_files',
    description: 'List files and folders in the NASU AI GitHub repository (defaults to worker/src; pass "." for repo root).',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Directory path in repo, e.g. "worker/src" or "."' },
      },
    },
  },
  {
    name: 'admin_search_code',
    description: 'Search across source code files in GitHub for a keyword or regex pattern (e.g. "model_tag", "startTypingLoop", "formatScheduleCard") and return matching line numbers and snippets. ALWAYS run this BEFORE admin_read_code_file when locating a setting or feature.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keyword or pattern to search for (case-insensitive)' },
        path: { type: 'string', description: 'Optional specific file path, e.g. "worker/src/index.ts". If omitted, searches all core worker/src/*.ts files.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'admin_read_code_file',
    description: 'Read source code lines with line numbers from the NASU AI GitHub repository (always read before editing).',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'e.g. "worker/src/format.ts"' },
        start_line: { type: 'number', description: '1-based start line (default 1)' },
        end_line: { type: 'number', description: '1-based end line (max 250 lines per call)' },
      },
      required: ['path'],
    },
  },
  {
    name: 'admin_edit_code_file',
    description: 'Make an exact search-and-replace edit to a source file on GitHub and commit directly to main, automatically triggering GitHub Actions Cloudflare Worker redeploy.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'File path, e.g. "worker/src/format.ts"' },
        target: { type: 'string', description: 'Exact existing text block to replace' },
        replacement: { type: 'string', description: 'New code to replace target with' },
        commit_message: { type: 'string', description: 'Short descriptive commit message' },
        replace_all: { type: 'boolean', description: 'Set true only if replacing multiple identical matches intentionally' },
      },
      required: ['path', 'target', 'replacement', 'commit_message'],
    },
  },
  {
    name: 'admin_create_or_update_code_file',
    description: 'Create a new source file or replace an entire small file in the NASU AI GitHub repo and trigger auto-deploy.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string' },
        content: { type: 'string' },
        commit_message: { type: 'string' },
      },
      required: ['path', 'content', 'commit_message'],
    },
  },
  {
    name: 'admin_get_deploy_status',
    description: 'Check the latest GitHub Actions deployment workflow runs (status, conclusion, commit message) after pushing a code edit.',
    parameters: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Number of runs (default 5, max 10)' },
      },
    },
  },
  {
    name: 'admin_sync_drive',
    description:
      'Trigger an instant Google Drive sync for the RS module (Lectures, SGDs, Practicals, Formatives). Specify week_num (11-15) or subject (e.g. "Anatomy") for a 2-second instant sync, or mode="full" for all folders.',
    parameters: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          description: '"auto" (active week), "week", "subject", "formative", or "full"',
        },
        week_num: {
          type: 'number',
          description: 'Optional RS week number (11-15) to sync immediately across all subjects',
        },
        subject: {
          type: 'string',
          description: 'Optional subject name (e.g. "Anatomy", "Physiology") to sync across all weeks',
        },
      },
    },
  },
  {
    name: 'admin_search_all_chats',
    description: 'Full-history search across ALL Main Bot chats, Admin Bot chats, archived_messages, and chat_logs. Filter by query keyword, bot_kind ("main"|"admin"|"all"), chat_jid/name, errors_only, days, limit (max 60).',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        bot_kind: { type: 'string', description: '"main" | "admin" | "all"' },
        chat_jid: { type: 'string' },
        name: { type: 'string' },
        errors_only: { type: 'boolean' },
        days: { type: 'number' },
        limit: { type: 'number' },
      },
    },
  },
  {
    name: 'admin_audit_system',
    description: 'Instant full-system health & error audit: counts, Drive sync status & announced_drive_ids count, duplicate cron scheduled_jobs, recent broadcasts, recent chat_logs errors, slow turns (>=10s), hallucination checks, and 7d model distribution.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_manage_scheduled_jobs',
    description: 'Full management of scheduled_jobs (reminders/agent_tasks) across all users or a specific student: action="list" | "toggle" | "delete" | "create". Detects duplicate cron jobs.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: '"list" | "toggle" | "delete" | "create"' },
        id: { type: 'string', description: 'Job ID (required for toggle/delete)' },
        enabled: { type: 'boolean', description: 'For toggle' },
        chat_jid: { type: 'string' },
        name: { type: 'string', description: 'Student name (for list/create) or job name (for create)' },
        job_name: { type: 'string', description: 'Job name when creating' },
        kind: { type: 'string', description: '"reminder_burst" | "agent_task"' },
        cron_expr: { type: 'string', description: 'Cron expression in Cairo time for recurring job' },
        prompt_or_message: { type: 'string', description: 'Message/prompt text for create' },
      },
      required: ['action'],
    },
  },
  {
    name: 'admin_manage_drive_files',
    description: 'Inspect and manage drive_files records and Drive sync settings: action="search" | "list" | "update" | "delete" | "sync_status".',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: '"search" | "list" | "update" | "delete" | "sync_status"' },
        id: { type: 'number', description: 'drive_files.id for update/delete' },
        query: { type: 'string' },
        module_code: { type: 'string' },
        week_num: { type: 'number' },
        subject: { type: 'string' },
        kind: { type: 'string' },
        title: { type: 'string' },
        drive_url: { type: 'string' },
        limit: { type: 'number' },
      },
      required: ['action'],
    },
  },
  {
    name: 'admin_manage_mcqs',
    description: 'Inspect, edit, or delete questions in mcq_bank (used by Daily Streak & Evening Questions): action="search" | "get" | "update" | "delete".',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: '"search" | "get" | "update" | "delete"' },
        id: { type: 'string', description: 'MCQ ID (for get/update/delete)' },
        query: { type: 'string' },
        subject: { type: 'string' },
        week_num: { type: 'number' },
        updates: { type: 'object', description: 'Fields to update: question, opt_a..d, correct_idx (0-4), explanation' },
        limit: { type: 'number' },
      },
      required: ['action'],
    },
  },
  {
    name: 'admin_send_media_dm',
    description: 'Send a voice note (via TTS text OR forwarded Telegram file_id), audio, photo, or document directly to a student from Main Bot. Supports fuzzy/Arabic name lookup and use_latest_upload=true.',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string' },
        name: { type: 'string' },
        media_type: { type: 'string', description: '"voice" | "audio" | "photo" | "document"' },
        tts_text: { type: 'string', description: 'Text to synthesize and send as a voice note (when media_type="voice")' },
        file_id: { type: 'string', description: 'Explicit Telegram file_id (optional)' },
        use_latest_upload: { type: 'boolean', description: 'Send the most recent media/file uploaded by admin to Admin Bot' },
        caption: { type: 'string' },
      },
    },
  },
  {
    name: 'admin_exec_db_write',
    description: 'Execute a single guarded write SQL statement (INSERT, UPDATE, or DELETE only — DROP/ALTER/CREATE/PRAGMA/ATTACH/VACUUM/TRUNCATE are strictly blocked) against D1. REQUIRES confirmed_by_admin=true.',
    parameters: {
      type: 'object',
      properties: {
        sql: { type: 'string' },
        confirmed_by_admin: { type: 'boolean' },
      },
      required: ['sql', 'confirmed_by_admin'],
    },
  },
  {
    name: 'admin_manage_extra_materials',
    description: 'Search, list, add, or delete curated external resources in extra_materials (feeds /materials — ideal for saving forwarded Telegram/YouTube study link dumps): action="search" | "list" | "add" | "delete".',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: '"search" | "list" | "add" | "delete"' },
        id: { type: 'number' },
        category: { type: 'string' },
        subcategory: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        url: { type: 'string' },
        source_tag: { type: 'string' },
        module_code: { type: 'string' },
        query: { type: 'string' },
        limit: { type: 'number' },
      },
      required: ['action'],
    },
  },
  {
    name: 'admin_export_user_transcript',
    description: 'Export a student FULL live + archived chat transcript, profile, and facts as a downloadable .txt file sent directly to Admin chat.',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string' },
        name: { type: 'string', description: 'Fuzzy/Arabic/partial student name' },
      },
    },
  },
  {
    name: 'admin_set_user_auc_day',
    description: 'Set ("Sunday" or "Tuesday") or clear ("none" / "") a student weekly AUC English course day (auc_day:<jid>).',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string' },
        name: { type: 'string' },
        auc_day: { type: 'string', description: '"Sunday" | "Tuesday" | "none"' },
      },
      required: ['auc_day'],
    },
  },
  {
    name: 'admin_set_user_dnd_or_mute',
    description: 'Control a student checkins_muted (on/off), ai_mode (on/off), dnd_hours (0 to clear, 1-168 to snooze), or reset_today_quota=true.',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string' },
        name: { type: 'string' },
        checkins_muted: { type: 'string', description: '"on" | "off"' },
        ai_mode: { type: 'string', description: '"on" | "off"' },
        dnd_hours: { type: 'number', description: '0 clears DND; 1-168 snoozes proactive messages for N hours' },
        reset_today_quota: { type: 'boolean' },
      },
    },
  },
  {
    name: 'admin_bulk_group_lookup',
    description: 'Get instant class-wide Group 1–14 roster counts, active counts, ungrouped students list, and AUC Sunday/Tuesday/Unset totals.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_manage_lecture_videos',
    description: 'Search, list, add, or delete curated YouTube doctor videos in lecture_videos: action="search" | "list" | "add" | "delete".',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: '"search" | "list" | "add" | "delete"' },
        id: { type: 'number' },
        module_code: { type: 'string' },
        subject: { type: 'string' },
        week_label: { type: 'string' },
        lecture_title: { type: 'string' },
        video_title: { type: 'string' },
        video_url: { type: 'string' },
        channel_name: { type: 'string' },
        tier: { type: 'string' },
        query: { type: 'string' },
        limit: { type: 'number' },
      },
      required: ['action'],
    },
  },
  {
    name: 'admin_preview_cron_card',
    description: 'Send a dry-run preview of evening_poll, morning_agenda, or weather_brief strictly to the Admin/Owner chat only (never students).',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', description: '"evening_poll" | "morning_agenda" | "weather_brief"' },
      },
      required: ['kind'],
    },
  },
];

export async function executeAdminToolEdge(
  name: string,
  args: Record<string, unknown>,
  ctx: EdgeAdminContext
): Promise<string> {
  switch (name) {
    case 'admin_index_lecture': {
      const subject = String(args.subject || '').trim();
      const title = String(args.title || '').trim();
      if (!subject || !title) return JSON.stringify({ error: 'subject and title required' });
      const up = args.use_latest_upload !== false ? ctx.latestUpload : null;
      const fullText = [up?.extractedText || '', String(args.raw_text || '').trim()].filter(Boolean).join('\n\n').trim();
      if (!fullText && !up) return JSON.stringify({ error: 'No uploaded content or raw_text found.' });
      const id = `lec_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 4)}`;
      const rec = await ctx.db.addLectureWithChunks(
        {
          id,
          subject,
          title,
          lecture_no: args.lecture_no ? String(args.lecture_no) : '',
          instructor: args.instructor ? String(args.instructor) : '',
          file_name: up?.fileName || '',
          resource_type: args.resource_type ? String(args.resource_type) : 'lecture',
        },
        fullText || `${subject} - ${title}`
      );
      if (up) await ctx.clearLatestUpload();
      return JSON.stringify({ indexed: true, lecture: rec });
    }

    case 'admin_list_lectures': {
      const list = await ctx.db.listLectures(args.subject ? String(args.subject) : undefined);
      return JSON.stringify({ count: list.length, lectures: list.slice(0, 60) });
    }

    case 'admin_delete_lecture': {
      return JSON.stringify({ deleted: (await ctx.db.deleteLecture(String(args.lecture_id || '').trim())) > 0 });
    }

    case 'admin_add_schedule_entry': {
      const id = await ctx.db.addScheduleEntry({
        day_of_week: String(args.day_of_week || 'Sunday'),
        session_date: args.session_date ? String(args.session_date) : null,
        week_label: args.week_label ? String(args.week_label) : '',
        start_time: String(args.start_time || ''),
        end_time: String(args.end_time || ''),
        course: String(args.course || ''),
        session_type: String(args.session_type || 'lecture'),
        location: String(args.location || ''),
        instructor: String(args.instructor || ''),
        group_section: String(args.group_section || 'All'),
        target_groups: args.target_groups ? String(args.target_groups) : undefined,
        group_rooms_json: args.group_rooms && typeof args.group_rooms === 'object' ? JSON.stringify(args.group_rooms) : '{}',
        exam_date: args.exam_date ? String(args.exam_date) : null,
        notes: String(args.notes || ''),
      });
      return JSON.stringify({ added: true, id });
    }

    case 'admin_bulk_replace_schedule': {
      const raw = Array.isArray(args.entries) ? (args.entries as Array<Record<string, unknown>>) : [];
      if (!raw.length) return JSON.stringify({ error: 'entries required' });
      const count = await ctx.db.bulkReplaceSchedule(
        raw.map((e) => ({
          day_of_week: String(e.day_of_week || 'Sunday'),
          session_date: e.session_date ? String(e.session_date) : null,
          week_label: e.week_label ? String(e.week_label) : '',
          start_time: String(e.start_time || ''),
          end_time: String(e.end_time || ''),
          course: String(e.course || ''),
          session_type: String(e.session_type || 'lecture'),
          location: String(e.location || ''),
          instructor: String(e.instructor || ''),
          group_section: String(e.group_section || 'All'),
          target_groups: e.target_groups ? String(e.target_groups) : undefined,
          group_rooms_json: e.group_rooms && typeof e.group_rooms === 'object' ? JSON.stringify(e.group_rooms) : '{}',
          exam_date: e.exam_date ? String(e.exam_date) : null,
          notes: String(e.notes || ''),
        }))
      );
      return JSON.stringify({ replaced: true, totalEntries: count });
    }

    case 'admin_list_schedule': {
      const rawDay = String(args.day || '').trim().toLowerCase();
      const groupNumber =
        args.group_number != null && Number.isFinite(Number(args.group_number))
          ? Math.trunc(Number(args.group_number))
          : null;
      const tz = 'Africa/Cairo';
      const ownerAuc = ctx.ownerChatJid ? await ctx.db.getSetting(`auc_day:${ctx.ownerChatJid}`) : null;
      let entries;
      let aucDates: string[] = [];
      if (!rawDay || rawDay === 'all') {
        entries = await ctx.db.listSchedule({ groupNumber });
        aucDates = dateRangeIso(0, 14, tz);
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(rawDay)) {
        entries = await ctx.db.listSchedule({ date: rawDay, groupNumber });
        aucDates = [rawDay];
      } else if (rawDay === 'today' || rawDay === 'النهاردة' || rawDay === 'النهارده' || rawDay === 'اليوم') {
        const dStr = cairoDateStr(0, tz);
        entries = await ctx.db.listSchedule({ date: dStr, groupNumber });
        aucDates = [dStr];
      } else if (rawDay === 'tomorrow' || rawDay === 'بكرة' || rawDay === 'بكره' || rawDay === 'غدا' || rawDay === 'غداً') {
        const dStr = cairoDateStr(1, tz);
        entries = await ctx.db.listSchedule({ date: dStr, groupNumber });
        aucDates = [dStr];
      } else if (rawDay === 'yesterday' || rawDay === 'امبارح' || rawDay === 'أمس' || rawDay === 'امس') {
        const dStr = cairoDateStr(-1, tz);
        entries = await ctx.db.listSchedule({ date: dStr, groupNumber });
        aucDates = [dStr];
      } else if (rawDay === 'this_week' || rawDay === 'week') {
        entries = await ctx.db.listSchedule({ dateFrom: cairoDateStr(0, tz), dateTo: cairoDateStr(6, tz), groupNumber });
        aucDates = dateRangeIso(0, 7, tz);
      } else {
        entries = await ctx.db.listSchedule({ day: String(args.day), groupNumber });
      }
      if (ownerAuc && aucDates.length) {
        const aucRows = buildAucScheduleEntries(ownerAuc, aucDates);
        if (aucRows.length) {
          entries = [...entries, ...aucRows].sort((a, b) => a.start_time.localeCompare(b.start_time));
        }
      }
      return JSON.stringify({
        time_format: '12h',
        count: entries.length,
        entries: entries.slice(0, 40).map((e) => ({
          ...e,
          start_time: formatTime12h(e.start_time),
          end_time: formatTime12h(e.end_time),
        })),
      });
    }

    case 'admin_delete_schedule_entry': {
      return JSON.stringify({ deleted: (await ctx.db.deleteScheduleEntry(Number(args.id))) > 0 });
    }

    case 'admin_add_playlist': {
      const id = await ctx.db.addPlaylist({
        subject: String(args.subject || 'General'),
        title: String(args.title || 'Playlist'),
        instructor: args.instructor ? String(args.instructor) : '',
        url: String(args.url || ''),
      });
      return JSON.stringify({ added: true, id });
    }

    case 'admin_list_playlists': {
      const list = await ctx.db.listPlaylists(args.subject ? String(args.subject) : undefined);
      return JSON.stringify({ count: list.length, playlists: list });
    }

    case 'admin_delete_playlist': {
      return JSON.stringify({ deleted: (await ctx.db.deletePlaylist(Number(args.id))) > 0 });
    }

    case 'admin_set_user_group': {
      const chatJid = String(args.chat_jid || '').trim();
      const g = Math.trunc(Number(args.group_number));
      if (!chatJid || g < 1 || g > 14) return JSON.stringify({ error: 'Valid chat_jid and 1-14 group required' });
      await ctx.db.setUserGroup(chatJid, g);
      return JSON.stringify({ updated: true, chat_jid: chatJid, group_number: g });
    }

    case 'admin_add_bot_rule': {
      const rule = String(args.rule || '').trim();
      if (!rule) return JSON.stringify({ error: 'rule required' });
      const id = await ctx.db.addRule(rule);
      return JSON.stringify({ added: true, id, rule });
    }

    case 'admin_list_bot_rules': {
      const rules = await ctx.db.listRules(true);
      return JSON.stringify({ count: rules.length, rules });
    }

    case 'admin_delete_bot_rule': {
      return JSON.stringify({ deleted: (await ctx.db.deleteRule(Number(args.id))) > 0 });
    }

    case 'admin_set_setting': {
      const key = String(args.key || '').trim();
      const value = String(args.value || '').trim();
      if (!key) return JSON.stringify({ error: 'key required' });
      if (key === 'access_mode' && value !== 'owner_only' && value !== 'open') {
        return JSON.stringify({ error: 'access_mode must be owner_only or open' });
      }
      await ctx.db.setSetting(key, value);
      return JSON.stringify({ updated: true, key, value });
    }

    case 'admin_post_announcement': {
      const title = String(args.title || '').trim();
      const body = String(args.body || '').trim();
      if (!title || !body) return JSON.stringify({ error: 'title and body required' });
      const id = await ctx.db.addAnnouncement(title, body);
      return JSON.stringify({ posted: true, id });
    }

    case 'admin_list_announcements': {
      const announcements = await ctx.db.listAnnouncements(true);
      return JSON.stringify({ count: announcements.length, announcements });
    }

    case 'admin_delete_announcement': {
      return JSON.stringify({ deleted: (await ctx.db.deleteAnnouncement(Number(args.id))) > 0 });
    }

    case 'admin_broadcast': {
      const rawMsg = formatAnnouncementText(String(args.message || ''));
      if (!rawMsg) return JSON.stringify({ error: 'message required' });
      const rawFilter = String(args.target_filter || 'all').trim() || 'all';
      const validFilter =
        /^(all|unmuted|ai_active|ungrouped|group:(?:[1-9]|1[0-4])|auc:(?:Sunday|Tuesday))$/i.test(rawFilter)
          ? rawFilter
          : 'all';
      const bannedSet = new Set((await readBannedUsers(ctx.db)).map((b) => b.chat_jid));
      const probe = await ctx.db.listBroadcastRecipients(0, 1, validFilter);
      if (!args.confirmed_by_admin) {
        return JSON.stringify({
          sent: false,
          requires_confirmation: true,
          target_filter: validFilter,
          recipientCount: probe.total,
          draft: rawMsg,
        });
      }
      const jobId = `bcast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await ctx.db.createBroadcastJob({
        id: jobId,
        kind: 'text',
        payload_json: JSON.stringify({ text: rawMsg, verbatim: true }),
        target_filter: validFilter,
        scheduled_for: Date.now(),
        total_targets: probe.total,
      });
      // Send initial chunk of up to 20 synchronously; remaining batches run on the 5-min cron tick
      const batch = await ctx.db.listBroadcastRecipients(0, 20, validFilter);
      let sent = 0;
      let failed = 0;
      for (const u of batch.users) {
        if (bannedSet.has(u.chat_jid)) continue;
        try {
          await ctx.sendMainMessage(u.chat_jid, rawMsg, {
            verbatim: true,
            replyMarkup: { inline_keyboard: [[{ text: '✅ Got it', callback_data: `cb:bcast:ack:${jobId}` }]] },
          });
          sent++;
        } catch {
          failed++;
        }
      }
      const remaining = Math.max(0, batch.total - batch.users.length);
      await ctx.db.advanceBroadcastJob(jobId, {
        status: remaining === 0 ? 'completed' : 'running',
        cursor_offset: batch.users.length,
        total_targets: batch.total,
        sent_count: sent,
        failed_count: failed,
      });
      return JSON.stringify({
        jobId,
        target_filter: validFilter,
        status: remaining === 0 ? 'completed' : 'running',
        sentNow: sent,
        failedNow: failed,
        totalRecipients: batch.total,
        remainingQueuedForCron: remaining,
      });
    }

    case 'admin_schedule_broadcast': {
      const rawMsg = formatAnnouncementText(String(args.message || ''));
      if (!rawMsg) return JSON.stringify({ error: 'message required' });
      let scheduledFor = 0;
      if (args.scheduled_iso) {
        scheduledFor = Date.parse(String(args.scheduled_iso));
      } else if (args.delay_minutes != null && Number.isFinite(Number(args.delay_minutes))) {
        scheduledFor = Date.now() + Math.max(1, Number(args.delay_minutes)) * 60_000;
      }
      if (!Number.isFinite(scheduledFor) || scheduledFor <= 0) {
        return JSON.stringify({ error: 'Provide valid scheduled_iso (e.g. 2026-12-06T09:00:00+02:00) or delay_minutes.' });
      }
      const rawFilter = String(args.target_filter || 'all').trim() || 'all';
      const validFilter =
        /^(all|unmuted|ai_active|ungrouped|group:(?:[1-9]|1[0-4])|auc:(?:Sunday|Tuesday))$/i.test(rawFilter)
          ? rawFilter
          : 'all';
      const probe = await ctx.db.listBroadcastRecipients(0, 1, validFilter);
      if (!args.confirmed_by_admin) {
        return JSON.stringify({
          scheduled: false,
          requires_confirmation: true,
          target_filter: validFilter,
          recipientCount: probe.total,
          scheduledForIso: new Date(scheduledFor).toISOString(),
          draft: rawMsg,
        });
      }
      const jobId = `bcast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await ctx.db.createBroadcastJob({
        id: jobId,
        kind: 'text',
        payload_json: JSON.stringify({ text: rawMsg, verbatim: true }),
        target_filter: validFilter,
        scheduled_for: scheduledFor,
        total_targets: probe.total,
      });
      return JSON.stringify({
        scheduled: true,
        jobId,
        target_filter: validFilter,
        recipientCount: probe.total,
        scheduledForIso: new Date(scheduledFor).toISOString(),
      });
    }

    case 'admin_list_broadcasts': {
      const jobs = await ctx.db.listBroadcastJobs(20);
      const ackMap = await ctx.db.countBroadcastAcksMap(jobs.map((j) => j.id));
      return JSON.stringify({
        count: jobs.length,
        jobs: jobs.map((j) => ({
          id: j.id,
          kind: j.kind,
          status: j.status,
          target_filter: j.target_filter,
          scheduled_cairo: new Date(j.scheduled_for).toLocaleString('en-US', {
            timeZone: 'Africa/Cairo',
            hour12: true,
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          }),
          sent_count: j.sent_count,
          confirmed_got_it: ackMap[j.id] ?? 0,
          total_targets: j.total_targets,
          failed_count: j.failed_count,
        })),
      });
    }

    case 'admin_get_broadcast_acks': {
      let jobId = String(args.job_id || '').trim();
      const jobs = await ctx.db.listBroadcastJobs(20);
      const targetJob = jobId ? jobs.find((j) => j.id === jobId) : jobs.find((j) => j.id.startsWith('bcast_')) || jobs[0];
      if (!jobId && targetJob) jobId = targetJob.id;
      if (!jobId) return JSON.stringify({ error: 'No broadcast job found' });
      const acks = await ctx.db.listBroadcastAcks(jobId);
      return JSON.stringify({
        job_id: jobId,
        sent_count: targetJob?.sent_count ?? null,
        confirmed_count: acks.length,
        students: acks.map((a) => ({
          name: a.first_name,
          username: a.username ? `@${a.username}` : '',
          group: a.group_number ? `G${a.group_number}` : '—',
          confirmed_at_cairo: new Date(a.acked_at).toLocaleString('en-US', {
            timeZone: 'Africa/Cairo',
            hour12: true,
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          }),
        })),
      });
    }

    case 'admin_cancel_broadcast': {
      if (args.cancel_all === true) {
        const cancelledIds = await ctx.db.cancelAllActiveBroadcastJobs();
        return JSON.stringify({ cancelledAll: true, count: cancelledIds.length, cancelledIds });
      }
      const id = String(args.id || '').trim();
      if (!id) return JSON.stringify({ error: 'id or cancel_all=true required' });
      const ok = await ctx.db.cancelBroadcastJob(id);
      return JSON.stringify({ cancelled: ok, id });
    }

    case 'admin_get_stats': {
      const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
      const yestKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(Date.now() - 86_400_000));
      const [stats, allUsers, habits, digest] = await Promise.all([
        ctx.db.getStats(),
        ctx.db.listUsersWithAuc('all', undefined, 250),
        ctx.db.getRichHabitAnalytics(todayKey, yestKey),
        ctx.db.getDailyAdminDigest(todayKey),
      ]);
      const topUsers = [...allUsers]
        .sort((a, b) => Number(b.messages_count || 0) - Number(a.messages_count || 0))
        .slice(0, 15)
        .map((u) => ({
          name: u.first_name || u.username || u.chat_jid,
          username: u.username ? `@${u.username}` : '',
          chat_jid: u.chat_jid,
          group_number: u.group_number,
          auc_day: u.auc_day,
          messages_count: u.messages_count,
          is_owner: Boolean(ctx.ownerChatJid && u.chat_jid === ctx.ownerChatJid),
        }));
      return JSON.stringify({
        stats,
        realActiveUsers: {
          today: digest.activeToday,
          chattedToday: digest.chattedToday,
          tappedToday: digest.tappedToday,
          last24h: digest.active24h,
          last7d: digest.active7d,
          totalRegistered: digest.totalRegistered,
        },
        topUsers,
        habitsSummary: {
          activeValidStreaks: habits.activeValidStreaks,
          playedToday: habits.playedToday,
          accuracyPct: habits.accuracyPct,
          dueSrsTotal: habits.dueSrsTotal,
        },
      });
    }

    case 'admin_get_daily_summary': {
      const rawDay = String(args.day_key || '').trim();
      const dayKey = /^\d{4}-\d{2}-\d{2}$/.test(rawDay)
        ? rawDay
        : new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
      return JSON.stringify(await ctx.db.getDailyAdminDigest(dayKey));
    }

    case 'admin_run_checkup': {
      const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
      return JSON.stringify(await ctx.db.getMidnightCheckupReport(todayKey));
    }

    case 'admin_get_habit_analytics': {
      const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
      const yestKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(Date.now() - 86_400_000));
      return JSON.stringify(await ctx.db.getRichHabitAnalytics(todayKey, yestKey));
    }

    case 'admin_get_ui_activity': {
      const targetRaw = String(args.chat_jid || '').trim();
      if (targetRaw) {
        const jid = await resolveTargetChatJid(ctx.db, { chat_jid: targetRaw, name: targetRaw }, ctx.ownerChatJid);
        if (!jid) return JSON.stringify({ error: 'Student not found for ui activity lookup.' });
        const [user, ua] = await Promise.all([ctx.db.getUser(jid), ctx.db.getUserUiActivity(jid, 25)]);
        return JSON.stringify({
          chat_jid: jid,
          user: user ? { first_name: user.first_name, group_number: user.group_number, messages_count: user.messages_count } : null,
          totalCmds: ua.totalCmds,
          totalTaps: ua.totalTaps,
          topActions: ua.topActions.map((a) => ({ key: a.key, label: humanizeUiEventKey(a.key), cnt: a.cnt })),
          recent: ua.recent.map((r) => ({ ...r, label: humanizeUiEventKey(r.event_key) })),
        });
      }
      const days = Math.min(365, Math.max(1, Number(args.days || 30)));
      const sinceMs = Date.now() - days * 86_400_000;
      const summary = await ctx.db.getUiEventSummary(sinceMs);
      return JSON.stringify({
        windowDays: days,
        ...summary,
        topTaps: summary.topTaps.map((t) => ({ ...t, label: humanizeUiEventKey(t.key) })),
        recentFeed: summary.recentFeed.map((f) => ({ ...f, label: humanizeUiEventKey(f.event_key) })),
      });
    }

    case 'admin_list_users': {
      const fArg = String(args.filter || '').trim().toLowerCase();
      const search = args.search ? String(args.search).trim() : undefined;
      const limit = Math.min(300, Math.max(1, Number(args.limit || 200)));
      const groupNumber =
        args.group_number != null && Number.isFinite(Number(args.group_number)) ? Number(args.group_number) : undefined;
      const activeOnly = Boolean(args.active_only);

      const poolFilter = fArg === 'ungrouped' || fArg === 'grouped' ? fArg : 'all';
      let users = await ctx.db.listUsersWithAuc(poolFilter, undefined, 350);
      if (groupNumber !== undefined) {
        users = users.filter((u) => Number(u.group_number) === groupNumber);
      }
      if (activeOnly) {
        users = users.filter((u) => Number(u.messages_count || 0) > 0);
      }
      if (search) {
        const ranked = users
          .map((u) => ({ user: u, score: fuzzyScoreStudent(u, search) }))
          .filter((r) => r.score >= 16)
          .sort((a, b) => b.score - a.score || Number(b.user.messages_count || 0) - Number(a.user.messages_count || 0));
        return JSON.stringify({
          count: Math.min(limit, ranked.length),
          filter: poolFilter,
          search,
          fuzzyMatched: true,
          users: ranked.slice(0, limit).map((r) => ({ ...r.user, match_score: r.score })),
        });
      }
      return JSON.stringify({
        count: Math.min(limit, users.length),
        filter: groupNumber !== undefined ? { poolFilter, groupNumber, activeOnly } : poolFilter,
        users: users.slice(0, limit),
      });
    }

    case 'admin_reset_user_group': {
      let jid = String(args.chat_jid || '').trim();
      const nameQ = String(args.name || '').trim().toLowerCase();
      if (!jid && nameQ) {
        const found = (await ctx.db.listUsers(100)).find(
          (u) =>
            u.first_name.toLowerCase().includes(nameQ) ||
            u.username.toLowerCase().includes(nameQ) ||
            u.chat_jid.toLowerCase().includes(nameQ)
        );
        if (found) jid = found.chat_jid;
      }
      if (!jid) return JSON.stringify({ error: 'User not found; provide chat_jid or name.' });
      await ctx.db.resetUserGroup(jid);
      return JSON.stringify({ reset: true, chat_jid: jid });
    }

    case 'admin_delete_user': {
      const jid = await resolveTargetChatJid(ctx.db, args, undefined);
      if (!jid) return JSON.stringify({ error: 'User not found; provide chat_jid or name.' });
      if (ctx.ownerChatJid && jid === ctx.ownerChatJid) {
        return JSON.stringify({ error: 'Refused: cannot delete owner account.' });
      }
      const deletedRows = await ctx.db.deleteUserCompletely(jid);
      return JSON.stringify({ deleted: true, chat_jid: jid, deletedRows });
    }

    case 'admin_get_chat_logs': {
      const lim = Math.min(80, Math.max(1, Number(args.limit || 20)));
      const kind = args.bot_kind ? String(args.bot_kind).trim() : undefined;
      const errorsOnly = Boolean(args.errors_only);
      const rawFilter = args.chat_jid ? String(args.chat_jid).trim() : '';
      if (errorsOnly || rawFilter) {
        let jid: string | undefined;
        if (rawFilter) {
          jid = (await resolveTargetChatJid(ctx.db, { chat_jid: rawFilter, name: rawFilter }, ctx.ownerChatJid)) || rawFilter;
        }
        const res = await ctx.db.searchAllChats({
          botKind: kind || 'all',
          chatJid: jid,
          errorsOnly,
          limit: Math.min(60, lim),
        });
        return JSON.stringify({ count: res.chatLogHits.length, filteredBy: { kind: kind || 'all', errorsOnly, chatJid: jid || null }, logs: res.chatLogHits });
      }
      const logs = await ctx.db.listChatLogs(lim, kind);
      return JSON.stringify({ count: logs.length, logs });
    }

    case 'admin_read_user_chat': {
      const jid = await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid);
      if (!jid) return JSON.stringify({ error: 'User not found; provide chat_jid or name.' });
      const lim = Math.min(100, Math.max(1, Number(args.limit || 35)));
      const offset = Math.max(0, Math.trunc(Number(args.offset || 0)));
      const includeArchived = args.include_archived !== false;
      const search = args.search ? String(args.search).trim() : undefined;
      const [user, fullProfile, paged, facts, uiActivity] = await Promise.all([
        ctx.db.getUser(jid),
        ctx.db.getUserFullProfile(jid),
        ctx.db.getMessagesPaged(jid, lim, offset, { includeArchived, search }),
        ctx.db.listFacts(30, jid),
        ctx.db.getUserUiActivity(jid, 20),
      ]);
      return JSON.stringify({
        chat_jid: jid,
        user: user || null,
        profile: fullProfile,
        facts: facts.map((f) => ({ category: f.category, fact: f.fact })),
        ui_activity: {
          totalCmds: uiActivity.totalCmds,
          totalTaps: uiActivity.totalTaps,
          topActions: uiActivity.topActions.map((a) => ({ key: a.key, label: humanizeUiEventKey(a.key), cnt: a.cnt })),
          recent: uiActivity.recent.map((r) => ({ ...r, label: humanizeUiEventKey(r.event_key) })),
        },
        totalMessages: paged.total,
        returnedMessages: paged.messages.length,
        offset,
        messages: paged.messages.map((m) => ({
          role: m.role,
          source: m.source,
          media: m.media_type,
          text: m.content.length > 500 ? `${m.content.slice(0, 499)}…` : m.content,
          created_at: m.created_at,
        })),
      });
    }

    case 'admin_manage_user_facts': {
      const jid = await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid);
      if (!jid) return JSON.stringify({ error: 'User not found; provide chat_jid or name.' });
      const action = String(args.action || 'list').trim().toLowerCase();
      if (action === 'list') {
        const facts = await ctx.db.listFacts(30, jid);
        return JSON.stringify({ chat_jid: jid, count: facts.length, facts });
      }
      if (action === 'upsert') {
        const cat = String(args.category || 'general').trim() || 'general';
        const fact = String(args.fact || '').trim();
        if (!fact) return JSON.stringify({ error: 'fact is required for upsert' });
        await ctx.db.upsertFact(cat, fact, 0.95, jid);
        return JSON.stringify({ saved: true, chat_jid: jid, category: cat, fact });
      }
      if (action === 'delete') {
        const q = String(args.query || args.fact || '').trim();
        if (!q) return JSON.stringify({ error: 'query is required for delete' });
        const removed = await ctx.db.deleteFactByMatch(q, jid);
        return JSON.stringify({ deleted: true, chat_jid: jid, query: q, removed });
      }
      return JSON.stringify({ error: 'action must be "list", "upsert", or "delete"' });
    }

    case 'admin_ban_user': {
      const action = String(args.action || 'list').trim().toLowerCase();
      const current = await readBannedUsers(ctx.db);
      if (action === 'list') {
        return JSON.stringify({ count: current.length, banned: current });
      }
      const jid = await resolveTargetChatJid(ctx.db, args, undefined);
      if (!jid) return JSON.stringify({ error: 'Target user not found; provide chat_jid or name.' });
      if (action === 'ban') {
        if (ctx.ownerChatJid && jid === ctx.ownerChatJid) {
          return JSON.stringify({ error: 'Refused: cannot ban owner account.' });
        }
        const reason = String(args.reason || '').trim();
        const filtered = current.filter((b) => b.chat_jid !== jid);
        filtered.push({ chat_jid: jid, reason, banned_at: Date.now() });
        await ctx.db.setSetting('banned_users', JSON.stringify(filtered));
        return JSON.stringify({ banned: true, chat_jid: jid, reason, totalBanned: filtered.length });
      }
      if (action === 'unban') {
        const next = current.filter((b) => b.chat_jid !== jid);
        await ctx.db.setSetting('banned_users', JSON.stringify(next));
        return JSON.stringify({ unbanned: next.length < current.length, chat_jid: jid, totalBanned: next.length });
      }
      return JSON.stringify({ error: 'action must be "list", "ban", or "unban"' });
    }

    case 'admin_set_user_model_queue': {
      const jid = await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid);
      if (!jid) return JSON.stringify({ error: 'User not found; provide chat_jid or name.' });
      const models = resolveModelTokens(args.models);
      await Promise.all([
        ctx.db.setSetting(`model_queue:${jid}`, JSON.stringify(models)),
        ctx.db.setSetting(`preferred_model:${jid}`, models[0] || 'auto'),
      ]);
      return JSON.stringify({
        updated: true,
        chat_jid: jid,
        mode: models.length ? 'custom_queue' : 'auto',
        queue: models,
      });
    }

    case 'admin_send_direct_message': {
      const jid = await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid);
      const message = String(args.message || '').replace(/^\r?\n+|\r?\n+$/g, '');
      if (!jid || !message.trim()) return JSON.stringify({ error: 'Target user (chat_jid/name) and non-empty message required.' });
      await ctx.sendMainMessage(jid, message, { verbatim: true });
      await ctx.db.addMessage(jid, 'assistant', message, 'text');
      return JSON.stringify({ sent: true, chat_jid: jid, length: message.length, verbatim: true });
    }

    case 'admin_update_schedule_entry': {
      const id = Number(args.id || 0);
      if (!id) return JSON.stringify({ error: 'Valid numeric id is required.' });
      const ok = await ctx.db.updateScheduleEntry(id, {
        day_of_week: args.day_of_week !== undefined ? String(args.day_of_week) : undefined,
        start_time: args.start_time !== undefined ? String(args.start_time) : undefined,
        end_time: args.end_time !== undefined ? String(args.end_time) : undefined,
        course: args.course !== undefined ? String(args.course) : undefined,
        session_type: args.session_type !== undefined ? String(args.session_type) : undefined,
        location: args.location !== undefined ? String(args.location) : undefined,
        instructor: args.instructor !== undefined ? String(args.instructor) : undefined,
        group_section: args.group_section !== undefined ? String(args.group_section) : undefined,
        session_date: args.session_date !== undefined ? String(args.session_date) : undefined,
        week_label: args.week_label !== undefined ? String(args.week_label) : undefined,
        notes: args.notes !== undefined ? String(args.notes) : undefined,
        target_groups: args.target_groups !== undefined ? String(args.target_groups) : undefined,
      });
      return JSON.stringify({ updated: ok, id });
    }

    case 'admin_update_bot_rule': {
      const id = Number(args.id || 0);
      const rule = String(args.rule || '').trim();
      if (!id || !rule) return JSON.stringify({ error: 'Valid numeric id and rule text are required.' });
      const ok = await ctx.db.updateRule(id, rule);
      return JSON.stringify({ updated: ok, id, rule });
    }

    case 'admin_search_lectures': {
      const query = String(args.query || '').trim();
      if (!query) return JSON.stringify({ error: 'query is required.' });
      const lim = Math.min(12, Math.max(1, Number(args.limit || 6)));
      const hits = await ctx.db.searchLectures(
        query,
        args.subject ? String(args.subject).trim() : undefined,
        lim,
        args.resource_type ? String(args.resource_type).trim() : undefined
      );
      return JSON.stringify({ count: hits.length, hits });
    }

    case 'admin_set_bot_config': {
      const key = String(args.key || '').trim().toLowerCase();
      const rawVal = String(args.value ?? '').trim();
      if (key === 'access_mode') {
        if (rawVal !== 'open' && rawVal !== 'owner_only') {
          return JSON.stringify({ error: 'access_mode must be "open" or "owner_only".' });
        }
        await ctx.db.setSetting('access_mode', rawVal);
        return JSON.stringify({ saved: true, key, value: rawVal });
      }
      if (
        key === 'maintenance_mode' ||
        key === 'reactions_enabled' ||
        key === 'voice_enabled' ||
        key === 'upload_alerts_enabled' ||
        key === 'admin_proactive_alerts'
      ) {
        const norm = normalizeToggle(rawVal);
        if (!norm) return JSON.stringify({ error: `${key} must be "on" or "off".` });
        await ctx.db.setSetting(key, norm);
        return JSON.stringify({ saved: true, key, value: norm });
      }
      if (key === 'daily_msg_limit_per_user') {
        const n = Number(rawVal);
        if (!Number.isFinite(n) || n < 0) {
          return JSON.stringify({ error: 'daily_msg_limit_per_user must be a non-negative integer (0 = unlimited).' });
        }
        const capped = String(Math.trunc(n));
        await ctx.db.setSetting(key, capped);
        return JSON.stringify({ saved: true, key, value: capped });
      }
      if (key === 'global_temperature') {
        const n = Number(rawVal);
        if (!Number.isFinite(n)) return JSON.stringify({ error: 'global_temperature must be a number between 0.1 and 1.2.' });
        const clamped = Math.min(1.2, Math.max(0.1, n)).toFixed(2);
        await ctx.db.setSetting(key, clamped);
        return JSON.stringify({ saved: true, key, value: clamped });
      }
      if (key === 'global_default_queue') {
        const models = resolveModelTokens(rawVal);
        await ctx.db.setSetting(key, JSON.stringify(models));
        return JSON.stringify({ saved: true, key, value: models });
      }
      if (key === 'schedule_time_format') {
        const s = rawVal.toLowerCase();
        const norm = ['12', '12h', 'ampm', 'am/pm'].includes(s)
          ? '12h'
          : ['24', '24h', 'military'].includes(s)
            ? '24h'
            : null;
        if (!norm) return JSON.stringify({ error: 'schedule_time_format must be "12h" or "24h".' });
        await ctx.db.setSetting(key, norm);
        return JSON.stringify({ saved: true, key, value: norm });
      }
      if (key === 'schedule_item_spacing') {
        const s = rawVal.toLowerCase();
        const norm = ['spaced', 'newline', 'newlines', 'wide', 'on'].includes(s)
          ? 'spaced'
          : ['compact', 'tight', 'off'].includes(s)
            ? 'compact'
            : null;
        if (!norm) return JSON.stringify({ error: 'schedule_item_spacing must be "spaced" or "compact".' });
        await ctx.db.setSetting(key, norm);
        return JSON.stringify({ saved: true, key, value: norm });
      }
      if (key === 'maintenance_message' || key === 'system_prompt_addon') {
        await ctx.db.setSetting(key, rawVal);
        return JSON.stringify({ saved: true, key, value: rawVal });
      }
      return JSON.stringify({
        error:
          'Unknown config key. Allowed: access_mode, maintenance_mode, maintenance_message, reactions_enabled, voice_enabled, upload_alerts_enabled, admin_proactive_alerts, schedule_time_format, schedule_item_spacing, daily_msg_limit_per_user, global_temperature, global_default_queue, system_prompt_addon.',
      });
    }

    case 'admin_get_bot_config': {
      const [
        accessMode,
        maintenanceMode,
        maintenanceMsg,
        reactionsEnabled,
        voiceEnabled,
        uploadAlertsEnabled,
        adminAlertsEnabled,
        scheduleTimeFmt,
        scheduleItemSpacing,
        dailyLimit,
        globalTemp,
        globalQueueRaw,
        promptAddon,
        banned,
      ] = await Promise.all([
        ctx.db.getSetting('access_mode'),
        ctx.db.getSetting('maintenance_mode'),
        ctx.db.getSetting('maintenance_message'),
        ctx.db.getSetting('reactions_enabled'),
        ctx.db.getSetting('voice_enabled'),
        ctx.db.getSetting('upload_alerts_enabled'),
        ctx.db.getSetting('admin_proactive_alerts'),
        ctx.db.getSetting('schedule_time_format'),
        ctx.db.getSetting('schedule_item_spacing'),
        ctx.db.getSetting('daily_msg_limit_per_user'),
        ctx.db.getSetting('global_temperature'),
        ctx.db.getSetting('global_default_queue'),
        ctx.db.getSetting('system_prompt_addon'),
        readBannedUsers(ctx.db),
      ]);
      return JSON.stringify({
        access_mode: accessMode || 'owner_only',
        maintenance_mode: maintenanceMode === 'on' ? 'on' : 'off',
        maintenance_message: maintenanceMsg || '',
        reactions_enabled: reactionsEnabled === 'off' ? 'off' : 'on',
        voice_enabled: voiceEnabled === 'off' ? 'off' : 'on',
        upload_alerts_enabled: uploadAlertsEnabled === 'off' ? 'off' : 'on',
        admin_proactive_alerts: adminAlertsEnabled === 'off' ? 'off' : 'on',
        schedule_time_format: scheduleTimeFmt === '24h' ? '24h' : '12h',
        schedule_item_spacing: scheduleItemSpacing === 'compact' ? 'compact' : 'spaced',
        daily_msg_limit_per_user: Number(dailyLimit || 0) || 0,
        global_temperature: globalTemp ? Number(globalTemp) : 0.45,
        global_default_queue: resolveModelTokens(globalQueueRaw),
        system_prompt_addon: promptAddon || '',
        banned_users: banned,
      });
    }

    case 'admin_query_db': {
      const sql = String(args.sql || '').trim();
      const res = await ctx.db.runReadOnlySql(sql);
      return JSON.stringify(res);
    }

    case 'admin_reset_daily_counters': {
      const dayKey = String(args.day_key || '').trim() || cairoTodayKey();
      const cleared = await ctx.db.resetDailyUsage(dayKey);
      return JSON.stringify({ day_key: dayKey, cleared_rows: cleared });
    }

    case 'admin_list_code_files': {
      const raw = args.path === undefined ? 'worker/src' : String(args.path);
      const safe = sanitizeRepoPath(raw);
      if (!safe.ok) return JSON.stringify({ error: safe.error });
      const branch = (ctx.github?.branch || 'main').trim() || 'main';
      const ep = encodeGithubPath(safe.path);
      const suffix = ep ? `/${ep}` : '';
      const res = await githubApi(ctx, `/contents${suffix}?ref=${encodeURIComponent(branch)}`);
      if (!res.ok) return JSON.stringify({ error: res.error });
      if (!Array.isArray(res.data)) {
        return JSON.stringify({
          type: 'file',
          path: res.data?.path || safe.path,
          size: res.data?.size || 0,
        });
      }
      return JSON.stringify({
        branch,
        path: safe.path || '/',
        entries: res.data.map((item: any) => ({
          name: item.name,
          type: item.type,
          path: item.path,
          size: item.size || 0,
        })),
      });
    }

    case 'admin_read_code_file': {
      const safe = sanitizeRepoPath(String(args.path || ''));
      if (!safe.ok || !safe.path) return JSON.stringify({ error: !safe.ok ? safe.error : 'File path is required.' });
      const branch = (ctx.github?.branch || 'main').trim() || 'main';
      const res = await githubApi(ctx, `/contents/${encodeGithubPath(safe.path)}?ref=${encodeURIComponent(branch)}`);
      if (!res.ok) return JSON.stringify({ error: res.error });
      if (Array.isArray(res.data) || res.data?.type !== 'file') {
        return JSON.stringify({ error: `"${safe.path}" is a directory, not a file. Use admin_list_code_files.` });
      }
      const fullText = base64ToUtf8(res.data.content || '');
      const lines = fullText.split(/\r?\n/);
      const start = Math.max(1, Number(args.start_line || 1));
      const requestedEnd = args.end_line ? Number(args.end_line) : start + 149;
      const end = Math.min(lines.length, Math.max(start, Math.min(requestedEnd, start + 249)));
      const numbered = lines
        .slice(start - 1, end)
        .map((ln, idx) => `${start + idx}: ${ln}`)
        .join('\n');
      return JSON.stringify({
        path: safe.path,
        branch,
        total_lines: lines.length,
        start_line: start,
        end_line: end,
        content: numbered.length > 4800 ? `${numbered.slice(0, 4780)}\n...[truncated]` : numbered,
      });
    }

    case 'admin_edit_code_file': {
      const safe = sanitizeRepoPath(String(args.path || ''));
      if (!safe.ok || !safe.path) return JSON.stringify({ error: !safe.ok ? safe.error : 'File path is required.' });
      const target = String(args.target || '');
      const replacement = String(args.replacement ?? '');
      const commitMsg = String(args.commit_message || `Update ${safe.path}`).trim();
      if (!target) return JSON.stringify({ error: 'target string cannot be empty.' });
      const branch = (ctx.github?.branch || 'main').trim() || 'main';
      const ep = encodeGithubPath(safe.path);
      const getRes = await githubApi(ctx, `/contents/${ep}?ref=${encodeURIComponent(branch)}`);
      if (!getRes.ok) return JSON.stringify({ error: getRes.error });
      if (Array.isArray(getRes.data) || getRes.data?.type !== 'file') {
        return JSON.stringify({ error: `"${safe.path}" is not a regular file.` });
      }
      const currentText = base64ToUtf8(getRes.data.content || '');
      const parts = currentText.split(target);
      const matchCount = parts.length - 1;
      if (matchCount === 0) {
        return JSON.stringify({ error: 'Target snippet not found in file. Read the exact lines first via admin_read_code_file.' });
      }
      if (matchCount > 1 && !args.replace_all) {
        return JSON.stringify({
          error: `Target matched ${matchCount} occurrences. Include more surrounding context lines or set replace_all: true.`,
        });
      }
      const nextText = args.replace_all ? parts.join(replacement) : currentText.replace(target, replacement);
      if (nextText === currentText) {
        return JSON.stringify({ edited: false, reason: 'No changes made (replacement matches target).' });
      }
      const putRes = await githubApi(ctx, `/contents/${ep}`, {
        method: 'PUT',
        body: JSON.stringify({
          message: commitMsg,
          content: utf8ToBase64(nextText),
          sha: getRes.data.sha,
          branch,
        }),
      });
      if (!putRes.ok) return JSON.stringify({ error: putRes.error });
      return JSON.stringify({
        edited: true,
        path: safe.path,
        branch,
        commit_sha: String(putRes.data?.commit?.sha || '').slice(0, 7),
        replacements: args.replace_all ? matchCount : 1,
        auto_deploy: 'Committed to GitHub; GitHub Actions deploy-worker workflow will run tsc & wrangler deploy automatically.',
      });
    }

    case 'admin_create_or_update_code_file': {
      const safe = sanitizeRepoPath(String(args.path || ''));
      if (!safe.ok || !safe.path) return JSON.stringify({ error: !safe.ok ? safe.error : 'File path is required.' });
      const content = String(args.content ?? '');
      const commitMsg = String(args.commit_message || `Update ${safe.path}`).trim();
      const branch = (ctx.github?.branch || 'main').trim() || 'main';
      const ep = encodeGithubPath(safe.path);
      const existing = await githubApi(ctx, `/contents/${ep}?ref=${encodeURIComponent(branch)}`);
      const sha = existing.ok && !Array.isArray(existing.data) ? existing.data.sha : undefined;
      if (!existing.ok && existing.status !== 404) {
        return JSON.stringify({ error: existing.error });
      }
      const putRes = await githubApi(ctx, `/contents/${ep}`, {
        method: 'PUT',
        body: JSON.stringify({
          message: commitMsg,
          content: utf8ToBase64(content),
          ...(sha ? { sha } : {}),
          branch,
        }),
      });
      if (!putRes.ok) return JSON.stringify({ error: putRes.error });
      return JSON.stringify({
        saved: true,
        created: !sha,
        path: safe.path,
        branch,
        commit_sha: String(putRes.data?.commit?.sha || '').slice(0, 7),
        auto_deploy: 'Committed to GitHub; GitHub Actions deploy-worker workflow triggered.',
      });
    }

    case 'admin_get_deploy_status': {
      const lim = Math.min(10, Math.max(1, Number(args.limit || 5)));
      const res = await githubApi(ctx, `/actions/runs?per_page=${lim}`);
      if (!res.ok) return JSON.stringify({ error: res.error });
      const runs = Array.isArray(res.data?.workflow_runs) ? res.data.workflow_runs : [];
      return JSON.stringify({
        count: runs.length,
        runs: runs.map((r: any) => ({
          id: r.id,
          name: r.name,
          status: r.status,
          conclusion: r.conclusion,
          branch: r.head_branch,
          sha: String(r.head_sha || '').slice(0, 7),
          commit_message: String(r.head_commit?.message || '').split('\n')[0],
          updated_at: r.updated_at,
        })),
      });
    }

    case 'admin_search_code': {
      const query = String(args.query || '').trim();
      if (!query) return JSON.stringify({ error: 'query is required.' });
      const defaultFiles = [
        'worker/src/index.ts',
        'worker/src/format.ts',
        'worker/src/persona.ts',
        'worker/src/router.ts',
        'worker/src/tools.ts',
        'worker/src/admin-tools.ts',
      ];
      let targetFiles = defaultFiles;
      if (args.path !== undefined) {
        const safe = sanitizeRepoPath(String(args.path));
        if (!safe.ok) return JSON.stringify({ error: safe.error });
        const sp = safe.path;
        if (!sp || sp === 'worker' || sp === 'worker/src' || !/\.(ts|js|mjs|json|sql|yml|yaml|toml|md)$/i.test(sp)) {
          const filtered = sp ? defaultFiles.filter((f) => f.startsWith(`${sp}/`)) : [];
          targetFiles = filtered.length ? filtered : defaultFiles;
        } else {
          targetFiles = [sp];
        }
      }
      const branch = (ctx.github?.branch || 'main').trim() || 'main';
      const qLow = query.toLowerCase();
      let regex: RegExp | null = null;
      if (query.includes('|')) {
        try {
          regex = new RegExp(query, 'i');
        } catch {
          regex = null;
        }
      } else {
        const tokens = query.split(/[\s_-]+/).filter(Boolean);
        if (tokens.length > 0) {
          const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
          try {
            regex = new RegExp(escaped.join('[\\s_-]*'), 'i');
          } catch {
            regex = null;
          }
        }
      }
      const hits: Array<{ file: string; line: number; snippet: string }> = [];
      const fetched = await Promise.all(
        targetFiles.map(async (fp) => {
          const res = await githubApi(ctx, `/contents/${encodeGithubPath(fp)}?ref=${encodeURIComponent(branch)}`);
          return { fp, res };
        })
      );
      for (const { fp, res } of fetched) {
        if (!res.ok) {
          if (targetFiles.length === 1) return JSON.stringify({ error: res.error });
          continue;
        }
        if (Array.isArray(res.data) || res.data?.type !== 'file') continue;
        const lines = base64ToUtf8(res.data.content || '').split(/\r?\n/);
        let lastCapturedLine = -10;
        for (let i = 0; i < lines.length; i++) {
          const ln = lines[i];
          const matched = regex ? regex.test(ln) : ln.toLowerCase().includes(qLow);
          if (!matched || i - lastCapturedLine < 4) continue;
          lastCapturedLine = i;
          const start = Math.max(0, i - 2);
          const end = Math.min(lines.length - 1, i + 2);
          const snippet = lines
            .slice(start, end + 1)
            .map((s, off) => `${start + off + 1}: ${s}`)
            .join('\n');
          hits.push({ file: fp, line: i + 1, snippet });
          if (hits.length >= 12) break;
        }
        if (hits.length >= 12) break;
      }
      return JSON.stringify({ query, count: hits.length, hits });
    }

    case 'admin_sync_drive': {
      const wkArg = args.week_num != null ? Number(args.week_num) : undefined;
      const subjArg = args.subject ? String(args.subject).trim() : undefined;
      const rawMode = String(args.mode || '').trim().toLowerCase();
      let mode: 'auto' | 'full' | 'week' | 'subject' | 'formative' = 'auto';
      if (wkArg && wkArg >= 11 && wkArg <= 15) {
        mode = 'week';
      } else if (subjArg) {
        mode = 'subject';
      } else if (rawMode === 'formative') {
        mode = 'formative';
      } else if (rawMode === 'full') {
        await ctx.db.setSetting('drive_sync_state', '');
        mode = 'full';
      }
      const res = await runAutonomousDriveSync(ctx.db, {
        mode,
        weekNum: wkArg,
        subjectQuery: subjArg,
        currentWeekNum: 11,
        maxFetches: 40,
      });
      return JSON.stringify(res);
    }

    case 'admin_search_all_chats': {
      let chatJid: string | undefined;
      if (args.chat_jid || args.name) {
        chatJid = (await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid)) || undefined;
        if (!chatJid) return JSON.stringify({ error: 'Student not found for chat search.' });
      }
      const res = await ctx.db.searchAllChats({
        query: args.query ? String(args.query) : undefined,
        botKind: args.bot_kind ? String(args.bot_kind).trim().toLowerCase() : 'all',
        chatJid,
        errorsOnly: Boolean(args.errors_only),
        days: args.days != null ? Number(args.days) : undefined,
        limit: args.limit != null ? Number(args.limit) : 25,
      });
      return JSON.stringify({
        messagesCount: res.messagesHits.length,
        chatLogsCount: res.chatLogHits.length,
        messagesHits: res.messagesHits.map((m) => ({
          source: m.source,
          chat_jid: m.chat_jid,
          role: m.role,
          text: m.content.length > 350 ? `${m.content.slice(0, 349)}…` : m.content,
          at: new Date(m.created_at).toISOString(),
        })),
        chatLogHits: res.chatLogHits.map((l) => ({
          id: l.id,
          bot_kind: l.bot_kind,
          chat_jid: l.chat_jid,
          model: l.model,
          latency_ms: l.latency_ms,
          had_error: l.had_error,
          error_detail: l.error_detail ? l.error_detail.slice(0, 220) : '',
          user_text: l.user_text.slice(0, 220),
          assistant_text: l.assistant_text.slice(0, 240),
          at: new Date(l.created_at).toISOString(),
        })),
      });
    }

    case 'admin_audit_system': {
      return JSON.stringify(await ctx.db.getSystemAuditReport());
    }

    case 'admin_manage_scheduled_jobs': {
      const action = String(args.action || 'list').trim().toLowerCase();
      if (action === 'list') {
        let jid: string | undefined;
        if (args.chat_jid || args.name) {
          jid = (await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid)) || undefined;
        }
        const jobs = await ctx.db.listJobs(false, jid);
        const dupMap = new Map<string, number>();
        for (const j of jobs) {
          if (j.enabled === 1 && j.cron_expr) {
            const key = `${j.chat_jid}|${j.name.trim().toLowerCase()}|${j.cron_expr.trim()}`;
            dupMap.set(key, (dupMap.get(key) || 0) + 1);
          }
        }
        return JSON.stringify({
          count: jobs.length,
          jobs: jobs.map((j) => ({
            id: j.id,
            chat_jid: j.chat_jid,
            name: j.name,
            kind: j.kind,
            cron_expr: j.cron_expr,
            enabled: j.enabled === 1,
            last_run_at: j.last_run_at ? new Date(j.last_run_at).toISOString() : null,
            duplicate: Boolean(j.enabled === 1 && j.cron_expr && (dupMap.get(`${j.chat_jid}|${j.name.trim().toLowerCase()}|${j.cron_expr.trim()}`) || 0) > 1),
          })),
        });
      }
      if (action === 'toggle') {
        const id = String(args.id || '').trim();
        if (!id) return JSON.stringify({ error: 'id required for toggle' });
        const ok = await ctx.db.toggleScheduledJob(id, Boolean(args.enabled));
        return JSON.stringify({ updated: ok, id, enabled: Boolean(args.enabled) });
      }
      if (action === 'delete') {
        const id = String(args.id || '').trim();
        if (!id) return JSON.stringify({ error: 'id required for delete' });
        await ctx.db.deleteJob(id);
        return JSON.stringify({ deleted: true, id });
      }
      if (action === 'create') {
        const jid = await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid);
        const jobName = String(args.job_name || args.name || 'Admin Reminder').trim();
        const cronExpr = args.cron_expr ? String(args.cron_expr).trim() : null;
        const promptOrMessage = String(args.prompt_or_message || jobName).trim();
        const kind = args.kind === 'agent_task' ? 'agent_task' : 'reminder_burst';
        if (!jid) return JSON.stringify({ error: 'Valid target chat_jid or student name required.' });
        const jobId = `job_${crypto.randomUUID().slice(0, 8)}`;
        await ctx.db.upsertJob({
          id: jobId,
          chat_jid: jid,
          name: jobName,
          kind,
          cron_expr: cronExpr,
          run_at: cronExpr ? null : Date.now() + 60_000,
          payload_json: JSON.stringify({ promptOrMessage, burstCount: 1 }),
          enabled: 1,
        });
        return JSON.stringify({ created: true, jobId, chat_jid: jid, name: jobName, kind, cron_expr: cronExpr });
      }
      return JSON.stringify({ error: 'action must be "list", "toggle", "delete", or "create"' });
    }

    case 'admin_manage_drive_files': {
      const action = String(args.action || 'search').trim().toLowerCase();
      if (action === 'sync_status') {
        const [summary, alerts, lastAt, announced] = await Promise.all([
          ctx.db.getSetting('drive_last_sync_summary'),
          ctx.db.getSetting('upload_alerts_enabled'),
          ctx.db.getSetting('drive_last_sync_at'),
          ctx.db.getSetting('announced_drive_ids'),
        ]);
        let announcedCount = 0;
        try {
          const p = announced ? JSON.parse(announced) : [];
          if (Array.isArray(p)) announcedCount = p.length;
        } catch {
          announcedCount = 0;
        }
        return JSON.stringify({
          uploadAlertsEnabled: alerts !== 'off',
          lastSyncAt: lastAt ? new Date(Number(lastAt)).toISOString() : null,
          announcedDriveIdsCount: announcedCount,
          lastSummary: summary ? (() => { try { return JSON.parse(summary); } catch { return summary; } })() : null,
        });
      }
      return JSON.stringify(
        await ctx.db.manageDriveFileAdmin({
          action: action === 'list' || action === 'update' || action === 'delete' ? action : 'search',
          id: args.id != null ? Number(args.id) : undefined,
          query: args.query ? String(args.query) : undefined,
          moduleCode: args.module_code ? String(args.module_code) : undefined,
          weekNum: args.week_num != null ? Number(args.week_num) : undefined,
          subject: args.subject ? String(args.subject) : undefined,
          kind: args.kind ? String(args.kind) : undefined,
          title: args.title ? String(args.title) : undefined,
          driveUrl: args.drive_url ? String(args.drive_url) : undefined,
          limit: args.limit != null ? Number(args.limit) : 25,
        })
      );
    }

    case 'admin_manage_mcqs': {
      const action = String(args.action || 'search').trim().toLowerCase();
      return JSON.stringify(
        await ctx.db.manageMcqAdmin({
          action: action === 'get' || action === 'update' || action === 'delete' ? action : 'search',
          id: args.id ? String(args.id) : undefined,
          query: args.query ? String(args.query) : undefined,
          subject: args.subject ? String(args.subject) : undefined,
          weekNum: args.week_num != null ? Number(args.week_num) : undefined,
          updates: args.updates && typeof args.updates === 'object' ? (args.updates as Record<string, any>) : undefined,
          limit: args.limit != null ? Number(args.limit) : 15,
        })
      );
    }

    case 'admin_send_media_dm': {
      const jid = await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid);
      if (!jid) return JSON.stringify({ error: 'Target student not found; provide chat_jid or name.' });
      if (!ctx.sendMainMedia) {
        return JSON.stringify({ error: 'Media DM sender is not configured in this context.' });
      }
      const useLatest = Boolean(args.use_latest_upload);
      const rawType = String(args.media_type || (useLatest ? ctx.latestUpload?.mediaType : '') || 'voice')
        .trim()
        .toLowerCase();
      const mediaType: 'voice' | 'audio' | 'photo' | 'document' =
        rawType === 'audio' || rawType === 'photo' || rawType === 'document' ? rawType : 'voice';
      const ttsText = args.tts_text ? String(args.tts_text).trim() : undefined;
      const fileId = args.file_id ? String(args.file_id).trim() : useLatest ? ctx.latestUpload?.fileId : undefined;
      const caption = args.caption ? String(args.caption).trim() : undefined;
      if (!ttsText && !fileId) {
        return JSON.stringify({ error: 'Provide tts_text (for voice note), file_id, or upload media first with use_latest_upload=true.' });
      }
      const res = await ctx.sendMainMedia(jid, { mediaType, fileId, ttsText, caption });
      if (res.ok) {
        await ctx.db.addMessage(jid, 'assistant', caption || ttsText || `[Sent ${mediaType}]`, mediaType);
      }
      return JSON.stringify({ ...res, chat_jid: jid, media_type: mediaType });
    }

    case 'admin_exec_db_write': {
      if (args.confirmed_by_admin !== true) {
        return JSON.stringify({
          executed: false,
          requires_confirmation: true,
          error: 'Must pass confirmed_by_admin=true after explicit owner confirmation.',
        });
      }
      const sql = String(args.sql || '').trim();
      return JSON.stringify(await ctx.db.runGuardedWriteSql(sql));
    }

    case 'admin_manage_extra_materials': {
      const action = String(args.action || 'search').trim().toLowerCase();
      return JSON.stringify(
        await ctx.db.manageExtraMaterialAdmin({
          action: action === 'list' || action === 'add' || action === 'delete' ? action : 'search',
          id: args.id != null ? Number(args.id) : undefined,
          category: args.category ? String(args.category) : undefined,
          subcategory: args.subcategory ? String(args.subcategory) : undefined,
          title: args.title ? String(args.title) : undefined,
          description: args.description ? String(args.description) : undefined,
          url: args.url ? String(args.url) : undefined,
          sourceTag: args.source_tag ? String(args.source_tag) : undefined,
          moduleCode: args.module_code ? String(args.module_code) : undefined,
          query: args.query ? String(args.query) : undefined,
          limit: args.limit != null ? Number(args.limit) : 20,
        })
      );
    }

    case 'admin_export_user_transcript': {
      const jid = await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid);
      if (!jid) return JSON.stringify({ error: 'Student not found; provide chat_jid or name.' });
      if (!ctx.sendAdminDocument) return JSON.stringify({ error: 'Document export unavailable in this context.' });
      const [user, profile, facts, paged] = await Promise.all([
        ctx.db.getUser(jid),
        ctx.db.getUserFullProfile(jid),
        ctx.db.listFacts(50, jid),
        ctx.db.getMessagesPaged(jid, 100, 0, { includeArchived: true }),
      ]);
      const olderBatches: typeof paged.messages = [];
      for (let off = 100; off < paged.total && off < 1000; off += 100) {
        const more = await ctx.db.getMessagesPaged(jid, 100, off, { includeArchived: true });
        if (!more.messages.length) break;
        olderBatches.unshift(...more.messages);
      }
      const allMsgs = [...olderBatches, ...paged.messages];
      const safeName = (user?.first_name || user?.username || jid).replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32) || 'student';
      const header = [
        `NASU AI Full Transcript — ${user?.first_name || user?.username || jid} (${jid})`,
        `Group: ${user?.group_number ?? 'Unset'} | Total Messages: ${paged.total} | Exported: ${allMsgs.length}`,
        `Profile: ${JSON.stringify(profile)}`,
        `Facts (${facts.length}): ${facts.map((f) => `[${f.category}] ${f.fact}`).join(' ; ') || 'None'}`,
        '='.repeat(60),
      ].join('\n');
      const body = allMsgs
        .map((m) => {
          const ts = new Date(m.created_at).toLocaleString('en-US', { timeZone: 'Africa/Cairo', hour12: true });
          return `[${ts}] (${m.source}/${m.role})\n${m.content}`;
        })
        .join('\n\n---\n\n');
      const up = await ctx.sendAdminDocument(`${safeName}_full_chat.txt`, `${header}\n\n${body}`, `Full transcript for ${user?.first_name || jid} (${allMsgs.length}/${paged.total} msgs)`);
      return JSON.stringify({ ...up, chat_jid: jid, exportedMessages: allMsgs.length, totalMessages: paged.total });
    }

    case 'admin_set_user_auc_day': {
      const jid = await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid);
      if (!jid) return JSON.stringify({ error: 'Student not found; provide chat_jid or name.' });
      const rawDay = String(args.auc_day || '').trim().toLowerCase();
      if (rawDay === 'sunday') {
        await ctx.db.setSetting(`auc_day:${jid}`, 'Sunday');
        return JSON.stringify({ updated: true, chat_jid: jid, auc_day: 'Sunday' });
      }
      if (rawDay === 'tuesday') {
        await ctx.db.setSetting(`auc_day:${jid}`, 'Tuesday');
        return JSON.stringify({ updated: true, chat_jid: jid, auc_day: 'Tuesday' });
      }
      if (rawDay === 'none' || rawDay === 'clear' || rawDay === '') {
        await ctx.db.setSetting(`auc_day:${jid}`, '');
        return JSON.stringify({ updated: true, chat_jid: jid, auc_day: null });
      }
      return JSON.stringify({ error: 'auc_day must be "Sunday", "Tuesday", or "none".' });
    }

    case 'admin_set_user_dnd_or_mute': {
      const jid = await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid);
      if (!jid) return JSON.stringify({ error: 'Student not found; provide chat_jid or name.' });
      const applied: Record<string, unknown> = { chat_jid: jid };
      if (args.checkins_muted !== undefined) {
        const t = normalizeToggle(args.checkins_muted);
        if (t) {
          await ctx.db.setSetting(`checkins_muted:${jid}`, t);
          applied.checkins_muted = t;
        }
      }
      if (args.ai_mode !== undefined) {
        const t = normalizeToggle(args.ai_mode);
        if (t) {
          await ctx.db.setSetting(`ai_mode:${jid}`, t);
          applied.ai_mode = t;
        }
      }
      if (args.dnd_hours !== undefined && Number.isFinite(Number(args.dnd_hours))) {
        const hrs = Math.max(0, Math.min(168, Number(args.dnd_hours)));
        const until = hrs > 0 ? Date.now() + hrs * 3_600_000 : 0;
        await ctx.db.setSetting(`dnd_until:${jid}`, until > 0 ? String(until) : '');
        applied.dnd_until = until > 0 ? new Date(until).toISOString() : null;
      }
      if (args.reset_today_quota === true) {
        const dk = cairoTodayKey();
        await ctx.db.runGuardedWriteSql(`DELETE FROM usage_counters WHERE day_key = '${dk}' AND bucket IN ('user_text:${jid.replace(/'/g, '')}', 'user_voice:${jid.replace(/'/g, '')}')`);
        applied.reset_today_quota = dk;
      }
      return JSON.stringify({ ok: true, ...applied });
    }

    case 'admin_bulk_group_lookup': {
      return JSON.stringify(await ctx.db.getGroupRosterSummary());
    }

    case 'admin_manage_lecture_videos': {
      const action = String(args.action || 'search').trim().toLowerCase();
      return JSON.stringify(
        await ctx.db.manageLectureVideoAdmin({
          action: action === 'list' || action === 'add' || action === 'delete' ? action : 'search',
          id: args.id != null ? Number(args.id) : undefined,
          moduleCode: args.module_code ? String(args.module_code) : undefined,
          subject: args.subject ? String(args.subject) : undefined,
          weekLabel: args.week_label ? String(args.week_label) : undefined,
          lectureTitle: args.lecture_title ? String(args.lecture_title) : undefined,
          videoTitle: args.video_title ? String(args.video_title) : undefined,
          videoUrl: args.video_url ? String(args.video_url) : undefined,
          channelName: args.channel_name ? String(args.channel_name) : undefined,
          tier: args.tier ? String(args.tier) : undefined,
          query: args.query ? String(args.query) : undefined,
          limit: args.limit != null ? Number(args.limit) : 20,
        })
      );
    }

    case 'admin_preview_cron_card': {
      const rawKind = String(args.kind || '').trim().toLowerCase();
      const kind: 'evening_poll' | 'morning_agenda' | 'weather_brief' =
        rawKind === 'morning_agenda' ? 'morning_agenda' : rawKind === 'weather_brief' ? 'weather_brief' : 'evening_poll';
      if (!ctx.previewCronCard) return JSON.stringify({ error: 'Cron preview callback not configured.' });
      return JSON.stringify(await ctx.previewCronCard(kind));
    }

    default:
      return JSON.stringify({ error: `Unknown admin tool: ${name}` });
  }
}
