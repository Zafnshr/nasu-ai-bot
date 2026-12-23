import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER_DIR = path.resolve(__dirname, '..');
const ROOT_DIR = path.resolve(WORKER_DIR, '..');
const BOT_ENV_PATH = path.join(ROOT_DIR, 'bot', '.env');
const WRANGLER_TOML_PATH = path.join(WORKER_DIR, 'wrangler.toml');
const OUT_DIR = path.join(ROOT_DIR, 'data', 'chat_archives');
const CHAT_JID = 'tg:1492771946';
const PAGE_SIZE = 250;

function parseEnvFile(p) {
  const out = {};
  if (!fs.existsSync(p)) return out;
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

function getDatabaseId() {
  const toml = fs.readFileSync(WRANGLER_TOML_PATH, 'utf8');
  const m = toml.match(/database_id\s*=\s*"([^"]+)"/);
  if (!m) throw new Error(`Missing database_id in ${WRANGLER_TOML_PATH}`);
  return m[1];
}

async function d1Query(acc, token, dbId, sql, params = []) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/d1/database/${dbId}/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params.length ? { sql, params } : { sql }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(`D1 API error HTTP ${res.status}: ${JSON.stringify(json.errors || json)}`);
  }
  return json.result?.[0]?.results || [];
}

async function d1FetchAllPaginated(acc, token, dbId, sqlWithLimitOffset, baseParams = []) {
  const all = [];
  let offset = 0;
  while (true) {
    const rows = await d1Query(acc, token, dbId, sqlWithLimitOffset, [...baseParams, PAGE_SIZE, offset]);
    all.push(...rows);
    if (rows.length < PAGE_SIZE) break;
    offset += rows.length;
  }
  return all;
}

function formatIso(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return String(ms || '');
  return new Date(n).toISOString();
}

function toTranscriptMarkdown(batchId, rows) {
  const lines = [
    `# NASU AI Chat Archive — ${CHAT_JID}`,
    '',
    `- **Archive Batch:** \`${batchId}\``,
    `- **Messages:** ${rows.length}`,
    `- **Exported At:** ${new Date().toISOString()}`,
    '',
    '---',
    '',
  ];
  for (const r of rows) {
    const roleLabel = r.role === 'assistant' ? 'Assistant' : 'User';
    const ts = formatIso(r.created_at);
    const mediaBit = r.media_type && r.media_type !== 'text' ? ` _(${r.media_type})_` : '';
    lines.push(`### ${roleLabel}${mediaBit} · \`${ts}\` *(orig id: ${r.original_id ?? r.id})*`);
    lines.push('');
    lines.push(String(r.content || '').trim());
    lines.push('');
  }
  return lines.join('\n');
}

async function main() {
  const archiveNow = process.argv.includes('--archive-now');
  const fileEnv = parseEnvFile(BOT_ENV_PATH);
  const acc = process.env.CLOUDFLARE_ACCOUNT_ID || fileEnv.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN || fileEnv.CLOUDFLARE_API_TOKEN;
  if (!acc || !token) {
    throw new Error(`Missing CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN in env or ${BOT_ENV_PATH}`);
  }
  const dbId = getDatabaseId();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  await d1Query(
    acc,
    token,
    dbId,
    `CREATE TABLE IF NOT EXISTS archived_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      archive_batch TEXT NOT NULL,
      original_id INTEGER,
      chat_jid TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'text',
      created_at INTEGER NOT NULL,
      archived_at INTEGER NOT NULL
    )`
  );
  await d1Query(
    acc,
    token,
    dbId,
    `CREATE INDEX IF NOT EXISTS idx_archived_messages_jid_batch ON archived_messages(chat_jid, archive_batch, created_at)`
  );

  if (archiveNow) {
    const cntRows = await d1Query(
      acc,
      token,
      dbId,
      'SELECT COUNT(*) AS cnt FROM messages WHERE chat_jid = ?',
      [CHAT_JID]
    );
    const liveCount = Number(cntRows[0]?.cnt || 0);
    if (liveCount > 0) {
      const now = Date.now();
      const batchId = new Date(now).toISOString().replace(/[:.]/g, '-');
      await d1Query(
        acc,
        token,
        dbId,
        `INSERT INTO archived_messages (archive_batch, original_id, chat_jid, role, content, media_type, created_at, archived_at)
         SELECT ?, id, chat_jid, role, content, media_type, created_at, ?
         FROM messages WHERE chat_jid = ? ORDER BY id ASC`,
        [batchId, now, CHAT_JID]
      );
      await d1Query(acc, token, dbId, 'DELETE FROM messages WHERE chat_jid = ?', [CHAT_JID]);
      console.log(`[Archive] Moved ${liveCount} live messages into archive batch ${batchId} and cleared active chat.`);
    } else {
      console.log(`[Archive] Active chat for ${CHAT_JID} already has 0 messages.`);
    }
  }

  const batchRows = await d1Query(
    acc,
    token,
    dbId,
    'SELECT DISTINCT archive_batch FROM archived_messages WHERE chat_jid = ? ORDER BY archive_batch ASC',
    [CHAT_JID]
  );

  let exportedBatches = 0;
  for (const { archive_batch: batchId } of batchRows) {
    const safeBatch = String(batchId).replace(/[^a-zA-Z0-9._-]/g, '_');
    const jsonPath = path.join(OUT_DIR, `chat_${safeBatch}.json`);
    const mdPath = path.join(OUT_DIR, `chat_${safeBatch}.md`);
    if (fs.existsSync(jsonPath) && fs.existsSync(mdPath)) continue;

    const rows = await d1FetchAllPaginated(
      acc,
      token,
      dbId,
      'SELECT id, archive_batch, original_id, chat_jid, role, content, media_type, created_at, archived_at FROM archived_messages WHERE chat_jid = ? AND archive_batch = ? ORDER BY id ASC LIMIT ? OFFSET ?',
      [CHAT_JID, batchId]
    );
    fs.writeFileSync(
      jsonPath,
      JSON.stringify({ chat_jid: CHAT_JID, archive_batch: batchId, count: rows.length, messages: rows }, null, 2),
      'utf8'
    );
    fs.writeFileSync(mdPath, toTranscriptMarkdown(batchId, rows), 'utf8');
    exportedBatches++;
    console.log(`[Sync] Exported archive batch ${batchId} (${rows.length} messages) -> ${safeBatch}.{json,md}`);
  }

  const [userFacts, callbacks, botRules, scheduledJobs, botUsers, liveMessages] = await Promise.all([
    d1Query(acc, token, dbId, 'SELECT * FROM user_facts WHERE chat_jid = ? ORDER BY updated_at DESC', [CHAT_JID]),
    d1Query(acc, token, dbId, 'SELECT * FROM callbacks WHERE chat_jid = ? ORDER BY id DESC', [CHAT_JID]),
    d1Query(acc, token, dbId, 'SELECT * FROM bot_rules WHERE active = 1 ORDER BY id ASC'),
    d1Query(acc, token, dbId, 'SELECT * FROM scheduled_jobs WHERE chat_jid = ? ORDER BY created_at DESC', [CHAT_JID]),
    d1Query(acc, token, dbId, 'SELECT * FROM bot_users WHERE chat_jid = ?', [CHAT_JID]),
    d1FetchAllPaginated(
      acc,
      token,
      dbId,
      'SELECT id, chat_jid, role, content, media_type, created_at FROM messages WHERE chat_jid = ? ORDER BY id ASC LIMIT ? OFFSET ?',
      [CHAT_JID]
    ),
  ]);

  fs.writeFileSync(
    path.join(OUT_DIR, 'latest_profile_snapshot.json'),
    JSON.stringify(
      {
        exported_at: new Date().toISOString(),
        chat_jid: CHAT_JID,
        user: botUsers[0] || null,
        counts: {
          user_facts: userFacts.length,
          callbacks: callbacks.length,
          bot_rules: botRules.length,
          scheduled_jobs: scheduledJobs.length,
        },
        user_facts: userFacts,
        callbacks,
        bot_rules: botRules,
        scheduled_jobs: scheduledJobs,
      },
      null,
      2
    ),
    'utf8'
  );

  fs.writeFileSync(
    path.join(OUT_DIR, 'latest_live_messages.json'),
    JSON.stringify(
      {
        exported_at: new Date().toISOString(),
        chat_jid: CHAT_JID,
        count: liveMessages.length,
        messages: liveMessages,
      },
      null,
      2
    ),
    'utf8'
  );

  console.log(
    `[Sync] Done: ${batchRows.length} total archive batch(es) (${exportedBatches} newly written), ${liveMessages.length} active msg(s), ${userFacts.length} memories, ${scheduledJobs.length} reminders, ${botRules.length} rules saved in ${OUT_DIR}`
  );
}

main().catch((err) => {
  console.error('[Sync Error]', err);
  process.exit(1);
});
