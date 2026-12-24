#!/usr/bin/env node
/**
 * Low-token daily health & chat checkup for NASU AI.
 * Runs 1 HTTP /health check + 1 batched remote D1 query (0 npm deps, safe under CF rate limits).
 *
 * Usage:
 *   node worker/scripts/daily-checkup.mjs [--hours=24] [--verbose]
 */
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKER_DIR = resolve(__dirname, '..');
const HEALTH_URL = 'https://nasu-ai.abdalrahmanhani30.workers.dev/health';

const args = process.argv.slice(2);
const hoursArg = args.find((a) => a.startsWith('--hours='));
const hours = Math.max(1, Math.min(168, Number(hoursArg?.split('=')[1] || 24) || 24));
const verbose = args.includes('--verbose');

const nowMs = Date.now();
const sinceMs = nowMs - hours * 3_600_000;
const stuckCutoffMs = nowMs - 2 * 3_600_000;
const trim = (s, n = 90) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

async function fetchHealth() {
  try {
    const res = await fetch(HEALTH_URL, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    return { ok: Boolean(data?.ok), data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function runD1Batch() {
  const sql = `
SELECT
  (SELECT COUNT(*) FROM bot_users WHERE chat_jid LIKE 'tg:%') AS users,
  (SELECT COUNT(DISTINCT chat_jid) FROM (
    SELECT chat_jid FROM messages WHERE role = 'user' AND chat_jid LIKE 'tg:%' AND created_at >= ${sinceMs}
    UNION
    SELECT chat_jid FROM ui_events WHERE chat_jid LIKE 'tg:%' AND created_at >= ${sinceMs}
  )) AS active_window,
  (SELECT COUNT(*) FROM messages WHERE role = 'user' AND chat_jid LIKE 'tg:%' AND created_at >= ${sinceMs}) AS student_msgs,
  (SELECT COUNT(*) FROM ui_events WHERE chat_jid LIKE 'tg:%' AND created_at >= ${sinceMs}) AS ui_taps,
  (SELECT COUNT(*) FROM chat_logs WHERE had_error = 1 AND created_at >= ${sinceMs}) AS errors;
SELECT id, chat_jid, bot_kind, model, SUBSTR(error_detail,1,120) AS err, SUBSTR(user_text,1,90) AS u, datetime(created_at/1000,'unixepoch','+2 hours') AS t
  FROM chat_logs WHERE had_error = 1 AND created_at >= ${sinceMs} ORDER BY id DESC LIMIT 6;
SELECT id, chat_jid, bot_kind, model, latency_ms, SUBSTR(user_text,1,90) AS u, datetime(created_at/1000,'unixepoch','+2 hours') AS t
  FROM chat_logs WHERE latency_ms >= 15000 AND created_at >= ${sinceMs} ORDER BY latency_ms DESC LIMIT 6;
SELECT id, chat_jid, bot_kind, model, CASE WHEN json_valid(fallback_chain) THEN json_array_length(fallback_chain) ELSE 0 END AS fb_len, SUBSTR(user_text,1,80) AS u, datetime(created_at/1000,'unixepoch','+2 hours') AS t
  FROM chat_logs WHERE created_at >= ${sinceMs} AND CASE WHEN json_valid(fallback_chain) THEN json_array_length(fallback_chain) ELSE 0 END >= 3 ORDER BY id DESC LIMIT 6;
SELECT id, chat_jid, bot_kind, SUBSTR(user_text,1,90) AS u, SUBSTR(assistant_text,1,90) AS a, datetime(created_at/1000,'unixepoch','+2 hours') AS t
  FROM chat_logs
  WHERE created_at >= ${sinceMs}
    AND ((TRIM(assistant_text) = '' AND tool_calls_json NOT LIKE '%send_voice_note%')
      OR assistant_text LIKE '%ran out of steps/time%')
  ORDER BY id DESC LIMIT 6;
SELECT id, chat_jid, bot_kind, SUBSTR(tool_calls_json,1,120) AS tools, SUBSTR(assistant_text,1,140) AS a, datetime(created_at/1000,'unixepoch','+2 hours') AS t
  FROM chat_logs
  WHERE created_at >= ${sinceMs}
    AND bot_kind = 'main'
    AND (
      (LOWER(assistant_text) LIKE '%not hosted as downloadable%' AND tool_calls_json NOT LIKE '%send_lecture_pdf%')
      OR (LOWER(assistant_text) LIKE '%not hosted as downloadable%' AND tool_calls_json LIKE '%send_lecture_pdf%')
      OR (assistant_text LIKE '%زرار /lectures%' AND tool_calls_json NOT LIKE '%open_bot_section%')
      OR (assistant_text LIKE '%زرار الـ Overview%' AND tool_calls_json NOT LIKE '%open_bot_section%')
      OR (assistant_text LIKE '%زرار الOverview%' AND tool_calls_json NOT LIKE '%open_bot_section%')
      OR (assistant_text LIKE '%مفيش ملف%' AND tool_calls_json NOT LIKE '%send_lecture_pdf%' AND tool_calls_json NOT LIKE '%open_bot_section%')
    )
  ORDER BY id DESC LIMIT 8;
SELECT m.id, m.chat_jid, COALESCE(NULLIF(TRIM(u.first_name),''), m.chat_jid) AS fn, SUBSTR(m.content,1,120) AS c, datetime(m.created_at/1000,'unixepoch','+2 hours') AS t
  FROM messages m LEFT JOIN bot_users u ON u.chat_jid = m.chat_jid
  WHERE m.role = 'user' AND m.chat_jid LIKE 'tg:%' AND m.created_at >= ${sinceMs}
  ORDER BY m.id DESC LIMIT 120;
SELECT id, kind, status, sent_count, total_targets, failed_count, datetime(updated_at/1000,'unixepoch','+2 hours') AS t
  FROM broadcast_jobs
  WHERE (created_at >= ${sinceMs} AND failed_count >= 1)
     OR (status = 'running' AND updated_at < ${stuckCutoffMs})
  ORDER BY created_at DESC LIMIT 6;
SELECT substr(key, 21) AS drive_file_id, CAST(value AS INTEGER) AS fails, datetime(updated_at/1000,'unixepoch','+2 hours') AS t
  FROM bot_settings
  WHERE key LIKE 'lecture_index_fails:%'
    AND CAST(value AS INTEGER) >= 3
    AND CAST(value AS INTEGER) < 99
    AND NOT EXISTS (SELECT 1 FROM lectures WHERE id = 'rs_df_' || substr(key, 21))
  ORDER BY CAST(value AS INTEGER) DESC LIMIT 10;
SELECT chat_jid, first_name
  FROM bot_users
  WHERE chat_jid LIKE 'tg:%'
    AND (length(first_name) > 22 OR first_name LIKE '%?%' OR lower(first_name) LIKE '%sgd%' OR lower(first_name) LIKE '%lecture%' OR lower(first_name) LIKE '%pdf%')
  LIMIT 6;
SELECT id, subject, times_shown, times_correct
  FROM mcq_bank
  WHERE times_shown >= 5 AND (times_correct * 100.0 / times_shown) < 25
  ORDER BY times_shown DESC LIMIT 5;
SELECT id, chat_jid, bot_kind, model, latency_ms, had_error, SUBSTR(user_text,1,90) AS u, SUBSTR(assistant_text,1,90) AS a, SUBSTR(tool_calls_json,1,80) AS tools, datetime(created_at/1000,'unixepoch','+2 hours') AS t
  FROM chat_logs
  ORDER BY id DESC LIMIT ${verbose ? 25 : 15};
`.trim();

  const raw = execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'nasu-ai-db', '--remote', '--json', '--command', sql],
    { cwd: WORKER_DIR, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }
  );
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error(`Unexpected wrangler output: ${raw.slice(0, 200)}`);
  }
  return parsed.map((r) => r?.results || []);
}

const complaintRe = /(?:غلط|مش ده|فين\s*(?:ال)?ملف|^فين[؟?\s]*$|مفيش\s*حاجة|مبعتش|مابعتش|بايظ|خربان|not it|wrong|wring|didn'?t send|nothing sent|broken|\bbug\b|hallucinat)/i;

const health = await fetchHealth();
const [
  statsRows,
  errRows,
  slowRows,
  fbRows,
  emptyRows,
  suspRows,
  stuMsgRows,
  bcastRows,
  stuckRows,
  badNameRows,
  lowMcqRows,
  recentRows,
] = runD1Batch();

const complaints = [];
const seenComp = new Set();
for (const m of stuMsgRows) {
  const txt = trim(m.c, 120);
  if (!txt || !complaintRe.test(txt)) continue;
  const k = `${m.chat_jid}:${txt.slice(0, 40).toLowerCase()}`;
  if (seenComp.has(k)) continue;
  seenComp.add(k);
  complaints.push(m);
  if (complaints.length >= 6) break;
}

const buckets = [
  ['HEALTH_FAIL', health.ok ? [] : [health.error || 'ok=false'], (x) => x],
  ['ERRORS', errRows, (r) => `#${r.id} ${r.t} ${r.bot_kind} ${r.chat_jid} ${r.model}: ${trim(r.err)} | u="${trim(r.u, 60)}"`],
  ['SLOW>=15s', slowRows, (r) => `#${r.id} ${r.t} ${r.bot_kind} ${r.chat_jid} ${r.latency_ms}ms ${r.model} | u="${trim(r.u, 60)}"`],
  ['FALLBACK>=3', fbRows, (r) => `#${r.id} ${r.t} ${r.bot_kind} ${r.chat_jid} fb=${r.fb_len} end=${r.model} | u="${trim(r.u, 60)}"`],
  ['EMPTY/TIMEOUT', emptyRows, (r) => `#${r.id} ${r.t} ${r.bot_kind} ${r.chat_jid} | u="${trim(r.u, 60)}" | a="${trim(r.a, 60)}"`],
  ['SUSPICIOUS_REPLY', suspRows, (r) => `#${r.id} ${r.t} ${r.chat_jid} tools=${trim(r.tools, 60)} | a="${trim(r.a, 90)}"`],
  ['COMPLAINTS', complaints, (r) => `m#${r.id} ${r.t} ${r.chat_jid} (${r.fn}): "${trim(r.c, 90)}"`],
  ['BROADCAST_ISSUES', bcastRows, (r) => `${r.id} ${r.kind} ${r.status} ${r.sent_count}/${r.total_targets} fail=${r.failed_count} upd=${r.t}`],
  ['STUCK_INDEX', stuckRows, (r) => `df=${r.drive_file_id} fails=${r.fails} (${r.t})`],
  ['BAD_NAMES', badNameRows, (r) => `${r.chat_jid}: "${trim(r.first_name, 50)}"`],
  ['LOW_MCQ<25%', lowMcqRows, (r) => `${r.id} (${r.subject}) ${r.times_correct}/${r.times_shown}`],
];

const totalIssues = buckets.reduce((acc, [, arr]) => acc + arr.length, 0);
const st = statsRows[0] || {};
console.log(totalIssues === 0 ? 'STATUS: CLEAN' : `STATUS: ISSUES_FOUND (${totalIssues})`);
console.log(
  `STATS(${hours}h): users=${st.users ?? '?'} active=${st.active_window ?? '?'} msgs=${st.student_msgs ?? '?'} taps=${st.ui_taps ?? '?'} errs=${st.errors ?? '?'} lectures=${health.data?.stats?.lectures ?? '?'} chunks=${health.data?.stats?.lectureChunks ?? '?'}`
);

for (const [label, arr, fmt] of buckets) {
  if (!arr.length) continue;
  console.log(`${label} (${arr.length}):`);
  for (const row of arr) console.log(`  - ${fmt(row)}`);
}

console.log(`RECENT_CHATS (${recentRows.length}):`);
for (const r of recentRows) {
  console.log(
    `  #${r.id} ${r.t} ${r.bot_kind} ${r.chat_jid} ${r.latency_ms}ms${r.had_error ? ' ERR' : ''} | u="${trim(r.u)}" | t=${trim(r.tools, 60)} | a="${trim(r.a)}"`
  );
}
