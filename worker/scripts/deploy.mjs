import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER_DIR = path.resolve(__dirname, '..');
const ROOT_DIR = path.resolve(WORKER_DIR, '..');
const BOT_ENV_PATH = path.join(ROOT_DIR, 'bot', '.env');
const SQLITE_PATH = path.join(ROOT_DIR, 'bot', 'data', 'nasu.sqlite');
const WRANGLER_TOML_PATH = path.join(WORKER_DIR, 'wrangler.toml');
const SCHEMA_PATH = path.join(WORKER_DIR, 'schema.sql');

function parseEnvFile(p) {
  const out = {};
  for (const raw of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const i = line.indexOf('=');
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (k && v) out[k] = v;
  }
  return out;
}

async function cfApi(acc, token, subPath, method = 'GET', body = undefined) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}${subPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(`Cloudflare API ${method} ${subPath} HTTP ${res.status}: ${JSON.stringify(json.errors || json)}`);
  }
  return json.result;
}

async function d1Query(acc, token, dbId, sql, params = []) {
  return cfApi(acc, token, `/d1/database/${dbId}/query`, 'POST', params.length ? { sql, params } : { sql });
}

async function batchInsertRows(acc, token, dbId, table, cols, rows, extraOrReplace = true) {
  if (!rows.length) return 0;
  const maxParams = 80;
  const rowsPerBatch = Math.max(1, Math.floor(maxParams / cols.length));
  const verb = extraOrReplace ? 'INSERT OR REPLACE' : 'INSERT OR IGNORE';
  const colList = cols.join(', ');
  const singleRowPh = `(${cols.map(() => '?').join(', ')})`;

  const batches = [];
  for (let i = 0; i < rows.length; i += rowsPerBatch) {
    batches.push(rows.slice(i, i + rowsPerBatch));
  }

  for (let i = 0; i < batches.length; i += 4) {
    await Promise.all(
      batches.slice(i, i + 4).map((chunk) => {
        const sql = `${verb} INTO ${table} (${colList}) VALUES ${chunk.map(() => singleRowPh).join(', ')}`;
        const params = [];
        for (const r of chunk) {
          for (const c of cols) params.push(r[c] === undefined ? null : r[c]);
        }
        return d1Query(acc, token, dbId, sql, params);
      })
    );
  }
  return rows.length;
}

async function main() {
  const skipData = process.argv.includes('--skip-data');
  if (!fs.existsSync(BOT_ENV_PATH)) throw new Error(`Missing ${BOT_ENV_PATH}`);
  if (!skipData && !fs.existsSync(SQLITE_PATH)) throw new Error(`Missing ${SQLITE_PATH}`);

  const env = parseEnvFile(BOT_ENV_PATH);
  const acc = env.CLOUDFLARE_ACCOUNT_ID;
  const cfTok = env.CLOUDFLARE_API_TOKEN;
  if (!acc || !cfTok) throw new Error('Missing CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN in bot/.env');

  // 1. Ensure D1 database nasu-ai-db
  const existing = await cfApi(acc, cfTok, '/d1/database?name=nasu-ai-db');
  let dbId = Array.isArray(existing) ? existing.find((d) => d.name === 'nasu-ai-db')?.uuid : null;
  if (!dbId) {
    console.log('[Deploy] Creating D1 database nasu-ai-db...');
    const created = await cfApi(acc, cfTok, '/d1/database', 'POST', { name: 'nasu-ai-db' });
    dbId = created.uuid;
  }
  console.log('[Deploy] D1 database ready:', dbId);

  // Update wrangler.toml database_id
  let toml = fs.readFileSync(WRANGLER_TOML_PATH, 'utf8');
  toml = toml.replace(/database_id\s*=\s*"[^"]*"/, `database_id = "${dbId}"`);
  fs.writeFileSync(WRANGLER_TOML_PATH, toml, 'utf8');

  // 2. Apply schema statements cleanly
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  for (const stmt of schemaSql.split(';').map((s) => s.trim()).filter(Boolean)) {
    await d1Query(acc, cfTok, dbId, stmt);
  }

  let hasFts5 = false;
  try {
    await d1Query(
      acc,
      cfTok,
      dbId,
      'CREATE VIRTUAL TABLE IF NOT EXISTS lecture_chunks_fts USING fts5(lecture_id UNINDEXED, subject, title, content)'
    );
    hasFts5 = true;
    console.log('[Deploy] D1 FTS5 enabled!');
  } catch (err) {
    console.log('[Deploy] D1 FTS5 unavailable (using SQL LIKE fallback cleanly).');
  }

  // 3. Migrate CVS Knowledge Vault & settings from local SQLite -> remote D1
  if (skipData) {
    console.log('[Deploy] --skip-data set: keeping existing D1 data intact.');
  } else {
    const localDb = new DatabaseSync(SQLITE_PATH, { readOnly: true });
    try {
      await d1Query(acc, cfTok, dbId, 'DELETE FROM schedule_entries');
      await d1Query(acc, cfTok, dbId, 'DELETE FROM lecture_chunks');
      await d1Query(acc, cfTok, dbId, 'DELETE FROM lectures');
      await d1Query(acc, cfTok, dbId, 'DELETE FROM study_playlists');
      if (hasFts5) await d1Query(acc, cfTok, dbId, 'DELETE FROM lecture_chunks_fts');

      const sched = localDb.prepare('SELECT * FROM schedule_entries').all();
      const lecs = localDb.prepare('SELECT * FROM lectures').all();
      const chunks = localDb.prepare('SELECT * FROM lecture_chunks').all();
      const pls = localDb.prepare('SELECT * FROM study_playlists').all();
      const users = localDb.prepare('SELECT * FROM bot_users').all();
      const settings = localDb.prepare('SELECT * FROM bot_settings').all();
      const rules = localDb.prepare('SELECT * FROM bot_rules').all();
      const anns = localDb.prepare('SELECT * FROM announcements').all();

      await batchInsertRows(
        acc,
        cfTok,
        dbId,
        'schedule_entries',
        ['id', 'day_of_week', 'start_time', 'end_time', 'course', 'session_type', 'location', 'instructor', 'group_section', 'exam_date', 'notes', 'session_date', 'week_label', 'module_name', 'target_groups', 'group_rooms_json', 'updated_at'],
        sched
      );
      await batchInsertRows(
        acc,
        cfTok,
        dbId,
        'lectures',
        ['id', 'subject', 'lecture_no', 'title', 'instructor', 'file_name', 'file_path', 'resource_type', 'module_name', 'char_count', 'chunk_count', 'created_at'],
        lecs
      );
      await batchInsertRows(acc, cfTok, dbId, 'lecture_chunks', ['id', 'lecture_id', 'chunk_index', 'content'], chunks);
      if (hasFts5) {
        const lecMap = new Map(lecs.map((l) => [l.id, l]));
        const ftsRows = chunks.map((ch) => {
          const l = lecMap.get(ch.lecture_id) || { subject: '', title: '' };
          return { lecture_id: ch.lecture_id, subject: l.subject, title: l.title, content: ch.content };
        });
        await batchInsertRows(acc, cfTok, dbId, 'lecture_chunks_fts', ['lecture_id', 'subject', 'title', 'content'], ftsRows, false);
      }
      await batchInsertRows(
        acc,
        cfTok,
        dbId,
        'study_playlists',
        ['id', 'subject', 'title', 'instructor', 'url', 'videos_json', 'module_name', 'created_at'],
        pls
      );
      await batchInsertRows(
        acc,
        cfTok,
        dbId,
        'bot_users',
        ['chat_jid', 'user_id', 'username', 'first_name', 'group_number', 'messages_count', 'first_seen_at', 'last_seen_at'],
        users,
        false
      );
      await batchInsertRows(acc, cfTok, dbId, 'bot_settings', ['key', 'value', 'updated_at'], settings);
      await batchInsertRows(acc, cfTok, dbId, 'bot_rules', ['id', 'rule', 'active', 'created_at'], rules);
      await batchInsertRows(acc, cfTok, dbId, 'announcements', ['id', 'title', 'body', 'active', 'created_at'], anns);

      console.log(
        `[Deploy] Migrated to D1: ${sched.length} schedule, ${lecs.length} lectures/textbooks, ${chunks.length} chunks, ${pls.length} playlists, ${users.length} users.`
      );
    } finally {
      localDb.close();
    }
  }

  // 4. Deploy Worker via wrangler
  const wranglerEnv = {
    ...process.env,
    CLOUDFLARE_API_TOKEN: cfTok,
    CLOUDFLARE_ACCOUNT_ID: acc,
  };
  const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  console.log('[Deploy] Deploying Worker bundle via Wrangler...');
  execFileSync(npxBin, ['wrangler', 'deploy'], {
    cwd: WORKER_DIR,
    env: wranglerEnv,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  // 5. Upload secrets via wrangler secret bulk (never printing or writing secrets)
  const webhookSecret = crypto.randomBytes(24).toString('hex');
  const secretPayload = {};
  for (const k of [
    'TIMEZONE',
    'BOT_NAME',
    'OWNER_NAME',
    'TELEGRAM_BOT_TOKEN',
    'TELEGRAM_OWNER_ID',
    'TELEGRAM_ADMIN_BOT_TOKEN',
    'TELEGRAM_ADMIN_ID',
    'GEMINI_API_KEY',
    'GEMINI_API_KEY_BACKUP',
    'GROQ_API_KEY',
    'NVIDIA_API_KEY',
    'OPENCODE_API_KEY',
    'CLOUDFLARE_ACCOUNT_ID',
    'CLOUDFLARE_API_TOKEN',
    'FISH_AUDIO_API_KEY',
    'CARTESIA_API_KEY',
    'STABLE_HORDE_API_KEY',
    'TAVILY_API_KEY',
    'SERPER_API_KEY',
    'JINA_API_KEY',
    'GITHUB_TOKEN',
    'GITHUB_REPO',
    'GITHUB_BRANCH',
  ]) {
    if (env[k]) secretPayload[k] = env[k];
  }
  secretPayload.WEBHOOK_SECRET = webhookSecret;

  console.log(`[Deploy] Syncing ${Object.keys(secretPayload).length} encrypted Worker secrets...`);
  const secRes = spawnSync(npxBin, ['wrangler', 'secret', 'bulk'], {
    cwd: WORKER_DIR,
    env: wranglerEnv,
    input: JSON.stringify(secretPayload),
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  if (secRes.status !== 0) {
    throw new Error(`wrangler secret bulk failed: ${secRes.stderr || secRes.stdout}`);
  }

  // 6. Register Telegram Webhooks & command menus for both bots
  const sub = await cfApi(acc, cfTok, '/workers/subdomain');
  const baseUrl = `https://nasu-ai.${sub.subdomain}.workers.dev`;

  const mainCommands = [
    { command: 'start', description: 'Open Home dashboard and daily overview' },
    { command: 'lectures', description: 'Browse CVS Module files, exams, and videos' },
    { command: 'group', description: 'Select or switch your student group (1-14)' },
    { command: 'limits', description: 'Check daily remaining quota and limits' },
    { command: 'model', description: 'Manage AI mode, model queue, and reply tag' },
    { command: 'profile', description: 'View memory, reminders, and data reset' },
  ];

  const adminCommands = [
    { command: 'panel', description: 'Open the interactive Admin Control Panel' },
    { command: 'controls', description: 'Manage live bot controls (maintenance, voice, reactions, limits)' },
    { command: 'limits', description: 'View live daily API and worker rate limits' },
    { command: 'model', description: 'Choose Admin Bot AI model, queue, and reply tag' },
    { command: 'stats', description: 'View vault, chunk, and timetable statistics' },
    { command: 'schedule', description: 'View the full CVS timetable' },
    { command: 'lectures', description: 'Audit Week 5-10 lectures and missing slides' },
    { command: 'playlists', description: 'Browse indexed YouTube study playlists' },
    { command: 'rules', description: 'Manage active bot behavior rules' },
    { command: 'users', description: 'View registered users and student groups' },
    { command: 'logs', description: 'Inspect recent chats, models used, and errors' },
    { command: 'mode', description: 'Switch between owner-only and open access mode' },
    { command: 'reset', description: 'Clear Admin Bot conversation history' },
  ];

  const mainProfile = {
    short_description:
      'NASU Medicine assistant — CVS Drive library, group schedules, playlists, exams, and toggleable AI study mode.',
    description: [
      'Welcome to NASU AI — your study companion for NASU Medicine.',
      '',
      '• CVS Module Drive library (weeks, lectures, SGDs, practicals & formative exams)',
      '• Personalized 14-group timetable & exact rooms',
      '• Curated YouTube study playlists by subject',
      '• Exam countdowns & quick study tools',
      '• Toggleable AI Mode (ON/OFF) for explanations, summaries, MCQ quizzes & voice notes',
      '',
      'Tap Start to pick your group and get started.',
    ].join('\n'),
  };

  const adminProfile = {
    short_description:
      'Private control center for managing NASU AI — users, schedule, vault, live controls, and deployments.',
    description:
      'Private NASU AI Admin Panel for managing student access, announcements, timetables, lecture vault, live bot controls, and updates.',
  };

  for (const [label, tok, route, cmds, prof] of [
    ['MainBot', env.TELEGRAM_BOT_TOKEN, '/tg-main', mainCommands, mainProfile],
    ['AdminBot', env.TELEGRAM_ADMIN_BOT_TOKEN, '/tg-admin', adminCommands, adminProfile],
  ]) {
    if (!tok) continue;
    const hookUrl = `${baseUrl}${route}`;
    const res = await fetch(`https://api.telegram.org/bot${tok}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: hookUrl,
        secret_token: webhookSecret,
        allowed_updates: ['message', 'callback_query'],
        drop_pending_updates: true,
      }),
    });
    const j = await res.json();
    console.log(`[Deploy] ${label} setWebhook -> ${hookUrl} | HTTP ${res.status} ok=${j.ok}`);
    if (!j.ok) throw new Error(`setWebhook failed for ${label}: ${JSON.stringify(j)}`);

    const cmdRes = await fetch(`https://api.telegram.org/bot${tok}/setMyCommands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commands: cmds }),
    });
    const cmdJson = await cmdRes.json();
    console.log(`[Deploy] ${label} setMyCommands -> ok=${cmdJson.ok}`);

    const sdRes = await fetch(`https://api.telegram.org/bot${tok}/setMyShortDescription`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ short_description: prof.short_description }),
    });
    const sdJson = await sdRes.json();
    console.log(`[Deploy] ${label} setMyShortDescription -> ok=${sdJson.ok}`);

    const dRes = await fetch(`https://api.telegram.org/bot${tok}/setMyDescription`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: prof.description }),
    });
    const dJson = await dRes.json();
    console.log(`[Deploy] ${label} setMyDescription -> ok=${dJson.ok}`);
  }

  console.log(`\n[Deploy] ALL LIVE AT: ${baseUrl}`);
}

main().catch((err) => {
  console.error('DEPLOY FAILED:', err);
  process.exit(1);
});
