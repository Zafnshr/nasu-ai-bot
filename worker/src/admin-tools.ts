import type { D1NasuDatabase } from './db.js';
import { SELECTABLE_MODELS } from './format.js';
import type { ToolDefinition } from './router.js';
import { buildAucScheduleEntries, cairoDateStr, dateRangeIso, formatTime12h } from './tools.js';

export interface AdminUploadMeta {
  fileName: string;
  extractedText: string;
  uploadedAt: number;
}

export interface EdgeAdminContext {
  db: D1NasuDatabase;
  sendMainMessage: (chatJid: string, text: string) => Promise<void>;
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
    return /^\d+$/.test(rawJid) ? `tg:${rawJid}` : rawJid;
  }
  const nameQ = String(args.name || '').trim().toLowerCase();
  if (!nameQ) return null;
  if ((nameQ === 'me' || nameQ === 'owner') && ownerChatJid) return ownerChatJid;
  const users = await db.listUsers(100);
  const found = users.find(
    (u) =>
      u.first_name.toLowerCase().includes(nameQ) ||
      u.username.toLowerCase().includes(nameQ) ||
      u.chat_jid.toLowerCase().includes(nameQ)
  );
  return found ? found.chat_jid : null;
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
    description: 'Broadcast a message to all Telegram users (ONLY with confirmed_by_admin=true after admin approves the draft).',
    parameters: { type: 'object', properties: { message: { type: 'string' }, confirmed_by_admin: { type: 'boolean' } }, required: ['message'] },
  },
  {
    name: 'admin_get_stats',
    description: 'Get live stats and recent users.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_list_users',
    description: 'List registered Telegram users with chat_jid, name, group_number, and message count.',
    parameters: { type: 'object', properties: {} },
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
    description: 'Inspect recent main or admin bot chat_logs including model used, fallback chain, latency, and any silent errors.',
    parameters: {
      type: 'object',
      properties: {
        limit: { type: 'number' },
        bot_kind: { type: 'string', description: '"main" or "admin"' },
      },
    },
  },
  {
    name: 'admin_read_user_chat',
    description: 'Inspect any student or user conversation history (messages table), saved facts, and profile metadata by chat_jid or partial name.',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string', description: 'e.g. tg:1492771946 or "owner"' },
        name: { type: 'string', description: 'Partial first_name or username' },
        limit: { type: 'number', description: 'Number of recent messages (default 20, max 40)' },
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
    description: 'Override or clear the ordered AI model priority queue for a specific user (accepts model IDs like gemini-3-flash-preview, gemma-4-31b-it, openai/gpt-oss-120b or display labels; empty array resets to Auto).',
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
    description: 'Send a direct message from Main Bot (NASU AI) to a specific student by chat_jid or partial name.',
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
    description: 'Live-update Main Bot runtime settings without redeploy: access_mode (open/owner_only), maintenance_mode (on/off), maintenance_message, reactions_enabled (on/off), voice_enabled (on/off), schedule_time_format (12h/24h), schedule_item_spacing (spaced/compact), daily_msg_limit_per_user (integer, 0=unlimited), global_temperature (0.1-1.2), global_default_queue (comma-separated/JSON model IDs or labels, or empty), system_prompt_addon (live prompt instruction or empty to clear).',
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
      const msg = String(args.message || '').trim();
      if (!msg) return JSON.stringify({ error: 'message required' });
      const users = (await ctx.db.listUsers(200)).filter((u) => u.chat_jid.startsWith('tg:'));
      if (!args.confirmed_by_admin) {
        return JSON.stringify({ sent: false, requires_confirmation: true, recipientCount: users.length, draft: msg });
      }
      let sent = 0;
      for (const u of users) {
        try {
          await ctx.sendMainMessage(u.chat_jid, msg);
          sent++;
        } catch {
          // continue others
        }
      }
      return JSON.stringify({ sent, totalRecipients: users.length });
    }

    case 'admin_get_stats': {
      return JSON.stringify({ stats: await ctx.db.getStats(), users: await ctx.db.listUsers(15) });
    }

    case 'admin_list_users': {
      const users = await ctx.db.listUsers(50);
      return JSON.stringify({ count: users.length, users });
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
      const lim = Math.min(30, Math.max(1, Number(args.limit || 12)));
      const kind = args.bot_kind ? String(args.bot_kind).trim() : undefined;
      const logs = await ctx.db.listChatLogs(lim, kind);
      return JSON.stringify({ count: logs.length, logs });
    }

    case 'admin_read_user_chat': {
      const jid = await resolveTargetChatJid(ctx.db, args, ctx.ownerChatJid);
      if (!jid) return JSON.stringify({ error: 'User not found; provide chat_jid or name.' });
      const lim = Math.min(40, Math.max(1, Number(args.limit || 20)));
      const [user, messages, facts] = await Promise.all([
        ctx.db.getUser(jid),
        ctx.db.getRecentMessages(jid, lim),
        ctx.db.listFacts(20, jid),
      ]);
      return JSON.stringify({
        chat_jid: jid,
        user: user || null,
        facts: facts.map((f) => ({ category: f.category, fact: f.fact })),
        messages: messages.map((m) => ({
          role: m.role,
          media: m.media_type,
          text: m.content.length > 420 ? `${m.content.slice(0, 419)}…` : m.content,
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
      const message = String(args.message || '').trim();
      if (!jid || !message) return JSON.stringify({ error: 'Target user (chat_jid/name) and non-empty message required.' });
      await ctx.sendMainMessage(jid, message);
      await ctx.db.addMessage(jid, 'assistant', `[Admin notice sent to student]: ${message}`, 'text');
      return JSON.stringify({ sent: true, chat_jid: jid, length: message.length });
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
      if (key === 'maintenance_mode' || key === 'reactions_enabled' || key === 'voice_enabled') {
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
          'Unknown config key. Allowed: access_mode, maintenance_mode, maintenance_message, reactions_enabled, voice_enabled, schedule_time_format, schedule_item_spacing, daily_msg_limit_per_user, global_temperature, global_default_queue, system_prompt_addon.',
      });
    }

    case 'admin_get_bot_config': {
      const [
        accessMode,
        maintenanceMode,
        maintenanceMsg,
        reactionsEnabled,
        voiceEnabled,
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

    default:
      return JSON.stringify({ error: `Unknown admin tool: ${name}` });
  }
}
