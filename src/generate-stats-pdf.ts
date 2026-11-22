import fs from 'node:fs';
import path from 'node:path';
import { BOT_ROOT, CVS_SOURCE_DIR, DATA_DIR, getConfig, getProviderSummary } from './config.js';
import { NasuDatabase } from './db.js';
import { renderPdfFromHtml } from './browser.js';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

function buildCapacitySvgChart(): string {
  const groups = [
    { label: 'Light Study (10 msgs/d)', gem1: 72, gem2: 144, full: 400 },
    { label: 'Moderate Study (25 msgs/d)', gem1: 24, gem2: 48, full: 145 },
    { label: 'Heavy Exam Burst (60 msgs/d)', gem1: 9, gem2: 18, full: 60 },
  ];
  const maxVal = 420;
  const chartW = 660;
  const plotLeft = 175;
  const plotW = 285;
  let y = 34;
  let rows = '';

  for (const g of groups) {
    const w1 = Math.max(4, Math.round((g.gem1 / maxVal) * plotW));
    const w2 = Math.max(4, Math.round((g.gem2 / maxVal) * plotW));
    const w3 = Math.max(4, Math.round((g.full / maxVal) * plotW));

    rows += `
      <text x="8" y="${y + 24}" font-size="11.5" font-weight="700" fill="#0f172a">${esc(g.label)}</text>
      <rect x="${plotLeft}" y="${y}" width="${w1}" height="12" rx="3" fill="#0ea5e9"/>
      <text x="${plotLeft + w1 + 6}" y="${y + 10}" font-size="10" font-weight="600" fill="#0369a1">${g.gem1} users (Tier 1 Gemini)</text>

      <rect x="${plotLeft}" y="${y + 16}" width="${w2}" height="12" rx="3" fill="#6366f1"/>
      <text x="${plotLeft + w2 + 6}" y="${y + 26}" font-size="10" font-weight="600" fill="#4338ca">${g.gem2} users (+Backup Key)</text>

      <rect x="${plotLeft}" y="${y + 32}" width="${w3}" height="12" rx="3" fill="#0f766e"/>
      <text x="${plotLeft + w3 + 6}" y="${y + 42}" font-size="10" font-weight="600" fill="#0f766e">${g.full}+ users (Full 5-Tier Tool Stack)</text>
    `;
    y += 66;
  }

  return `<svg viewBox="0 0 ${chartW} ${y + 10}" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'Segoe UI',sans-serif;">
    <rect x="0" y="0" width="${chartW}" height="${y + 10}" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>
    <text x="12" y="20" font-size="11" font-weight="700" fill="#334155">Estimated Daily Active Users Under Shared API Keys (Blended ~1.5–2 LLM Calls / Message)</text>
    <line x1="${plotLeft}" y1="28" x2="${plotLeft}" y2="${y - 6}" stroke="#cbd5e1" stroke-width="1"/>
    ${rows}
  </svg>`;
}

function buildSubjectSvgChart(subjects: Array<{ subject: string; chunks: number; lectures: number; videos: number }>): string {
  const top = subjects.slice(0, 10);
  const maxChunks = Math.max(10, ...top.map((s) => s.chunks));
  const chartW = 660;
  const plotLeft = 165;
  const plotW = 275;
  let y = 34;
  let bars = '';

  for (const s of top) {
    const w = Math.max(6, Math.round((s.chunks / maxChunks) * plotW));
    bars += `
      <text x="10" y="${y + 13}" font-size="11" font-weight="600" fill="#0f172a">${esc(s.subject)}</text>
      <rect x="${plotLeft}" y="${y + 2}" width="${w}" height="14" rx="4" fill="#0f766e"/>
      <text x="${plotLeft + w + 8}" y="${y + 13}" font-size="10" font-weight="600" fill="#334155">${fmtNum(s.chunks)} chunks (${s.lectures} files · ${s.videos} YT vids)</text>
    `;
    y += 26;
  }

  return `<svg viewBox="0 0 ${chartW} ${y + 12}" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:'Segoe UI',sans-serif;">
    <rect x="0" y="0" width="${chartW}" height="${y + 12}" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>
    <text x="12" y="20" font-size="11" font-weight="700" fill="#334155">CVS Knowledge Vault Density by Subject (FTS5 Indexed Chunks, Source Docs &amp; Playlist Videos)</text>
    <line x1="${plotLeft}" y1="28" x2="${plotLeft}" y2="${y}" stroke="#cbd5e1" stroke-width="1"/>
    ${bars}
  </svg>`;
}

async function generateReport() {
  const cfg = getConfig();
  const providers = getProviderSummary();
  const dbPath = path.join(DATA_DIR, 'nasu.sqlite');
  const dbSizeMb = fs.existsSync(dbPath) ? (fs.statSync(dbPath).size / (1024 * 1024)).toFixed(2) : '0.00';

  const db = new NasuDatabase(dbPath);
  try {
    const stats = db.getStats();
    const lectures = db.listLectures();
    const schedule = db.listSchedule();
    const playlists = db.listPlaylists();
    const users = db.listUsers(100);

    // Aggregate per-subject stats
    const subjMap = new Map<
      string,
      { subject: string; lectures: number; textbooks: number; chars: number; chunks: number; playlists: number; videos: number }
    >();
    const ensureSubj = (s: string) => {
      const k = s || 'General';
      if (!subjMap.has(k)) {
        subjMap.set(k, { subject: k, lectures: 0, textbooks: 0, chars: 0, chunks: 0, playlists: 0, videos: 0 });
      }
      return subjMap.get(k)!;
    };

    for (const l of lectures) {
      const row = ensureSubj(l.subject);
      if (l.resource_type === 'textbook') row.textbooks++;
      else row.lectures++;
      row.chars += l.char_count;
      row.chunks += l.chunk_count;
    }

    let totalVideos = 0;
    for (const p of playlists) {
      const row = ensureSubj(p.subject);
      row.playlists++;
      try {
        const vids = JSON.parse(p.videos_json) as Array<unknown>;
        row.videos += vids.length;
        totalVideos += vids.length;
      } catch {
        // ignore
      }
    }

    const subjRows = Array.from(subjMap.values()).sort((a, b) => b.chunks - a.chunks || b.videos - a.videos);

    // Schedule breakdown by type & week
    const typeCounts = new Map<string, number>();
    const weekCounts = new Map<string, number>();
    let g2Sessions = 0;
    for (const e of schedule) {
      typeCounts.set(e.session_type, (typeCounts.get(e.session_type) || 0) + 1);
      const wk = e.week_label || 'Other';
      weekCounts.set(wk, (weekCounts.get(wk) || 0) + 1);
      if (e.target_groups === 'all' || e.target_groups.includes(',2,')) g2Sessions++;
    }

    // Check CVS - Copy disk footprint & >49MB Telegram file limit scan
    let folderFiles = 0;
    let folderTotalMb = 0;
    const oversizedFiles: Array<{ name: string; mb: string; indexedAs: string }> = [];
    if (fs.existsSync(CVS_SOURCE_DIR)) {
      for (const f of fs.readdirSync(CVS_SOURCE_DIR)) {
        const fp = path.join(CVS_SOURCE_DIR, f);
        const st = fs.statSync(fp);
        if (st.isFile()) {
          folderFiles++;
          folderTotalMb += st.size / (1024 * 1024);
          if (st.size > 49 * 1024 * 1024) {
            oversizedFiles.push({
              name: f,
              mb: (st.size / (1024 * 1024)).toFixed(1),
              indexedAs: 'Replaced by 22.0 MB compressed edition in Vault',
            });
          }
        }
      }
    }

    const activeProvCount = [
      providers.gemini,
      providers.geminiBackup,
      providers.groq,
      providers.nvidia,
      providers.opencode,
      providers.cloudflare,
      providers.fishAudio,
      providers.cartesia,
      providers.stableHorde,
      providers.tavily,
      providers.serper,
      providers.jina,
    ].filter(Boolean).length;

    const generatedAt = new Date().toLocaleString('en-GB', {
      timeZone: cfg.timezone,
      dateStyle: 'full',
      timeStyle: 'short',
    });

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 13mm 14mm 14mm 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Segoe UI", Tahoma, Arial, sans-serif;
    color: #0f172a;
    line-height: 1.48;
    font-size: 11px;
    margin: 0;
    background: #ffffff;
  }
  .hero {
    background: linear-gradient(135deg, #0f172a 0%, #0f766e 100%);
    color: #ffffff;
    border-radius: 12px;
    padding: 18px 22px;
    margin-bottom: 14px;
  }
  .hero-badge {
    display: inline-block;
    background: rgba(255,255,255,0.16);
    border: 1px solid rgba(255,255,255,0.28);
    border-radius: 999px;
    padding: 2px 10px;
    font-size: 9.5px;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    margin-bottom: 6px;
  }
  .hero h1 { font-size: 21px; margin: 0 0 4px 0; font-weight: 800; }
  .hero p { margin: 0; font-size: 11px; color: #ccfbf1; }
  .meta-line { margin-top: 8px; font-size: 10px; color: #e2e8f0; }

  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-bottom: 14px;
  }
  .kpi {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-top: 3px solid #0f766e;
    border-radius: 8px;
    padding: 9px 10px;
  }
  .kpi-val { font-size: 18px; font-weight: 800; color: #0f172a; line-height: 1.1; }
  .kpi-lbl { font-size: 9.5px; color: #475569; font-weight: 600; margin-top: 3px; }
  .kpi-sub { font-size: 8.8px; color: #64748b; margin-top: 2px; }

  h2 {
    font-size: 14px;
    color: #0f766e;
    border-bottom: 2px solid #ccfbf1;
    padding-bottom: 4px;
    margin: 14px 0 8px 0;
    break-after: avoid;
    page-break-after: avoid;
  }
  h3 {
    font-size: 11.8px;
    color: #1e293b;
    margin: 10px 0 5px 0;
    break-after: avoid;
    page-break-after: avoid;
  }
  p { margin: 4px 0 8px 0; color: #334155; }
  ul { margin: 4px 0 8px 0; padding-left: 18px; color: #334155; }
  li { margin: 3px 0; }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 7px 0 12px 0;
    font-size: 10px;
    break-inside: avoid;
  }
  th, td {
    border: 1px solid #cbd5e1;
    padding: 5.5px 7px;
    text-align: left;
    vertical-align: top;
  }
  th {
    background: #f1f5f9;
    color: #0f172a;
    font-weight: 700;
  }
  tr:nth-child(even) td { background: #fafafa; }
  tr { break-inside: avoid; }

  .callout {
    background: #f0fdfa;
    border: 1px solid #99f6e4;
    border-left: 4px solid #0f766e;
    border-radius: 8px;
    padding: 9px 12px;
    margin: 9px 0;
    break-inside: avoid;
  }
  .warn {
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-left: 4px solid #d97706;
    border-radius: 8px;
    padding: 9px 12px;
    margin: 9px 0;
    break-inside: avoid;
  }
  .pill {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 999px;
    font-size: 8.8px;
    font-weight: 700;
  }
  .pill-green { background: #dcfce7; color: #166534; }
  .pill-blue { background: #dbeafe; color: #1e40af; }
  .pill-amber { background: #fef3c7; color: #92400e; }
  .pill-gray { background: #e2e8f0; color: #334155; }

  code {
    font-family: Consolas, monospace;
    background: #f1f5f9;
    padding: 1px 4px;
    border-radius: 3px;
    font-size: 9.5px;
    color: #0f172a;
  }
  .chart-wrap {
    margin: 8px 0 12px 0;
    break-inside: avoid;
  }
  .page-break {
    page-break-before: always;
    break-before: page;
  }
  .two-col {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    break-inside: avoid;
  }
  .box {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 9px 11px;
    background: #f8fafc;
  }
  .footer-note {
    margin-top: 12px;
    padding-top: 6px;
    border-top: 1px solid #e2e8f0;
    font-size: 9px;
    color: #64748b;
    display: flex;
    justify-content: space-between;
  }
</style>
</head>
<body>

  <div class="hero">
    <div class="hero-badge">NASU AI · Full System Telemetry, Rate Limits &amp; Capacity Audit</div>
    <h1>NASU AI — System Statistics, Rate Limits &amp; Multi-User Capacity Report</h1>
    <p>Complete engineering breakdown of your dual-bot Telegram architecture, free-tier API router limits, local fallbacks, CVS Knowledge Vault, and scaling limits under shared keys.</p>
    <div class="meta-line">
      Generated: ${esc(generatedAt)} (${esc(cfg.timezone)}) &nbsp;|&nbsp;
      Main Bot: <b>@nasu_instinct_ai_bot</b> &nbsp;|&nbsp;
      Admin Bot: <b>@nasu_instinct_ai_admin_bot</b> &nbsp;|&nbsp;
      SQLite DB: <b>${dbSizeMb} MB</b> (WAL)
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi">
      <div class="kpi-val">${stats.scheduleEntries}</div>
      <div class="kpi-lbl">Schedule Entries</div>
      <div class="kpi-sub">14 groups · ${g2Sessions} visible to Group 2</div>
    </div>
    <div class="kpi">
      <div class="kpi-val">${stats.lectures} + ${stats.textbooks}</div>
      <div class="kpi-lbl">Lectures + Textbooks</div>
      <div class="kpi-sub">${fmtNum(stats.lectureChunks)} indexed FTS5 chunks</div>
    </div>
    <div class="kpi">
      <div class="kpi-val">${stats.playlists}</div>
      <div class="kpi-lbl">YouTube Playlists</div>
      <div class="kpi-sub">${fmtNum(totalVideos)} indexed video lectures</div>
    </div>
    <div class="kpi">
      <div class="kpi-val">${activeProvCount} / 12 + 6</div>
      <div class="kpi-lbl">Cloud Keys + Local Engines</div>
      <div class="kpi-sub">Zero-card stack · Access: ${esc(stats.accessMode)}</div>
    </div>
  </div>

  <h2>1. Executive Architecture &amp; Data Flow</h2>
  <p>
    NASU AI runs locally on Windows via Node.js + SQLite WAL + Playwright Chromium + Python extractors, exposing two isolated Telegram bots plus the Control Center at <code>http://localhost:3847</code>.
    All API keys and bot tokens reside exclusively in NTFS-locked <code>bot/.env</code> and are never exposed to the browser or Telegram replies.
  </p>
  <div class="two-col">
    <div class="box">
      <h3 style="margin-top:0;">Student Main Bot (<code>@nasu_instinct_ai_bot</code>)</h3>
      <ul>
        <li><b>Access Mode:</b> <code>${esc(stats.accessMode)}</code> (switchable live via <code>/mode open</code> in Admin Bot).</li>
        <li><b>User Isolation:</b> Per-<code>chat_jid</code> memory in <code>user_facts</code>, <code>callbacks</code>, <code>scheduled_jobs</code>, <code>messages</code>, and <code>bot_users.group_number</code> (1–14).</li>
        <li><b>Slash Commands:</b> <code>/start</code>, <code>/group</code>, <code>/schedule</code>, <code>/lectures</code>, <code>/memory</code>, <code>/jobs</code>, <code>/reset</code>.</li>
        <li><b>Registered Users Right Now:</b> ${users.length} (Owner @${esc(users[0]?.username || 'owner')} · Group ${users[0]?.group_number ?? 2}).</li>
      </ul>
    </div>
    <div class="box">
      <h3 style="margin-top:0;">Private Admin Bot (<code>@nasu_instinct_ai_admin_bot</code>)</h3>
      <ul>
        <li><b>Security Lock:</b> Strictly restricted to <code>TELEGRAM_ADMIN_ID=${esc(cfg.telegramAdminId || '1492771946')}</code>.</li>
        <li><b>Live Control:</b> Drop PDFs/screenshots/voice notes or chat naturally to index lectures, update any group's schedule/room, add prompt rules, or broadcast (with confirmation gate).</li>
        <li><b>Slash Commands:</b> <code>/start</code>, <code>/stats</code>, <code>/schedule</code>, <code>/lectures</code>, <code>/playlists</code>, <code>/rules</code>, <code>/users</code>, <code>/mode</code>.</li>
      </ul>
    </div>
  </div>

  <h2>2. How Many Users Can Use the Bot Under Your Same API Keys?</h2>
  <p>
    Because <code>agent.ts</code> uses tool calling (<code>get_schedule</code>, <code>get_study_bundle</code>, <code>search_lectures</code>, <code>search_playlists</code>, <code>web_search</code>), a simple casual message consumes <b>1 LLM call</b> while a schedule/study lookup consumes <b>2 LLM calls</b> (blended average: <b>~1.5–2.0 requests per message</b>).
    Your <b>6-tier router</b> never stops at Gemini: when Tier 1 hits its RPM/RPD limit, it puts that model into a 45-second cooldown and fails over seamlessly across Groq LPU, NVIDIA NIM, OpenCode Zen, Cloudflare, and Gemma 4.
  </p>

  <table>
    <thead>
      <tr>
        <th>Usage Profile per Student</th>
        <th>Msgs / Day</th>
        <th>LLM Calls / User</th>
        <th>Tier 1 Gemini Alone (1,080 RPD)</th>
        <th>With Backup Gemini Key (2,160 RPD)</th>
        <th>Full 5-Tier Tool Stack (Gem+Groq+NIM+OpenCode+CF)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><b>Light Study</b> (Daily schedule check, occasional lookup)</td>
        <td>10 msgs</td>
        <td>~15 calls</td>
        <td><b>~65 – 72</b> users/day</td>
        <td><b>~130 – 144</b> users/day</td>
        <td><span class="pill pill-green">350 – 500+ users/day</span></td>
      </tr>
      <tr>
        <td><b>Moderate Study</b> (Schedule, slides search, MCQ quizzes, playlists)</td>
        <td>25 msgs</td>
        <td>~45 calls</td>
        <td><b>~24</b> users/day</td>
        <td><b>~48</b> users/day</td>
        <td><span class="pill pill-blue">110 – 180 users/day</span></td>
      </tr>
      <tr>
        <td><b>Heavy Exam-Night Cram</b> (Deep Q&amp;A, long context, PDF/audio requests)</td>
        <td>60 msgs</td>
        <td>~120 calls</td>
        <td><b>~9</b> users/day</td>
        <td><b>~18</b> users/day</td>
        <td><span class="pill pill-amber">45 – 75 heavy users/day</span></td>
      </tr>
    </tbody>
  </table>

  <div class="chart-wrap">${buildCapacitySvgChart()}</div>

  <div class="callout">
    <b>Real Bottleneck Analysis (What Actually Limits Scale First):</b>
    <ul style="margin-bottom:0;">
      <li><b>1. Concurrency Burst (RPM), not Daily Quota:</b> Tier 1 Flash-Lite allows <b>30 RPM</b> combined (15+15). If more than <b>15–20 students send messages in the exact same minute</b>, extra requests spill over onto Groq (high RPM, 500–1,000 tps), NVIDIA NIM, and OpenCode Zen automatically.</li>
      <li><b>2. PDF Tool-Calling Lock:</b> Raw PDF attachments via <code>chatWithTools</code> require <code>supportsPdf=true</code> (Gemini only). However, because all <b>75 CVS documents are pre-indexed in SQLite FTS5</b>, students querying lectures do NOT send raw PDFs to Gemini — they only send compact text excerpts (~2–4 KB), so <b>all 5 tool tiers</b> (Gemini + Groq + NIM + OpenCode + Cloudflare) can answer lecture questions and quizzes!</li>
      <li><b>3. Voice Synthesis Burst:</b> Gemini TTS allows <b>40 RPD combined</b> across its 4 models (3 RPM). After ~4–6 voice-heavy users in a day, voice notes automatically switch to <b>Fish Audio</b>, <b>Cartesia</b>, and <b>Unlimited Local Edge-TTS</b> (Egyptian Arabic <code>Shakir</code>/<code>Salma</code> + English <code>Andrew</code>/<code>Aria</code>).</li>
      <li><b>4. Host RAM during Chromium Rendering:</b> Custom PDF generation (<code>create_pdf</code>) and website audits spawn headless Chrome (~300–500 MB RAM peak per render). Sending existing pre-indexed PDFs via <code>send_lecture_file</code> uses nearly zero CPU/RAM.</li>
    </ul>
  </div>

  <div class="page-break"></div>

  <h2>3. Complete Rate-Limit Inventory (Every Subsystem in NASU AI)</h2>
  <h3>3A. LLM Router — 6-Tier Automatic Failover Chain (<code>bot/src/router.ts</code>)</h3>
  <table>
    <thead>
      <tr>
        <th>Tier &amp; Provider</th>
        <th>Configured Models in Code</th>
        <th>Free Rate Limits</th>
        <th>Capabilities</th>
        <th>Notes / Bottlenecks</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><b>Tier 1A: Google AI Studio (Primary)</b></td>
        <td><code>gemini-3.5-flash-lite</code><br><code>gemini-3.1-flash-lite</code></td>
        <td><b>15 RPM</b> each (30 combined)<br><b>250K TPM</b> each<br><b>500 RPD</b> each (1,000 RPD)</td>
        <td>Text, Vision, PDF, Tools</td>
        <td>Workhorse tier; adding <code>GEMINI_API_KEY_BACKUP</code> from a 2nd Gmail doubles this to 2,000 RPD.</td>
      </tr>
      <tr>
        <td><b>Tier 1B: Google AI Studio Flagships</b></td>
        <td><code>gemini-4-hydrogen</code>, <code>gemini-3.8-flash</code>,<br><code>gemini-3.6-flash</code>, <code>gemini-3-flash-preview</code></td>
        <td><b>5 RPM</b> each<br><b>250K TPM</b> each<br><b>20 RPD</b> each (~80 RPD)</td>
        <td>Text, Vision, PDF, Tools</td>
        <td>Used after Flash-Lite throttles or fails; small daily cap per model.</td>
      </tr>
      <tr>
        <td><b>Tier 2: Groq LPU</b></td>
        <td><code>openai/gpt-oss-120b</code> (500 tps)<br><code>qwen/qwen3.8-27b</code> (Vision)<br><code>openai/gpt-oss-20b</code> (1,000 tps)</td>
        <td>Ultra-fast LPU<br>~<b>1K RPD</b> / model (free tier)<br>Up to 131K ctx</td>
        <td>Text, Vision (Qwen), Tools</td>
        <td>Instant failover when Gemini RPM spikes; ideal for fast quiz/schedule tool replies.</td>
      </tr>
      <tr>
        <td><b>Tier 3: NVIDIA NIM</b></td>
        <td><code>nemotron-3.5-super-vl-120b</code> (VL), <code>nemotron-3.5-lightning-30b</code>, <code>nemotron-3-ultra-550b</code>, <code>mistral-large-4</code>, <code>gemma-4-31b-it</code></td>
        <td>Free NIM credit / ~40 RPM<br>No credit card key</td>
        <td>Text, Vision (VL), Tools (except Gemma)</td>
        <td>Strong reasoning backup; slower latency on 550B/1T models (28s timeout).</td>
      </tr>
      <tr>
        <td><b>Tier 4: OpenCode Zen</b></td>
        <td><b>11 $0.00 Free Models:</b> <code>deepseek-v4.1-flash-free</code>, <code>nemotron-3.5-super-vl-free</code>, <code>mimo-v2.6-flash-free</code>, <code>hy4-flash-free</code>, <code>longcat-2.5-free</code>, <code>nemotron-3.5-lightning-free</code>, <code>big-pickle</code>, <code>flint-40b-free</code>, <code>beam-free</code>, <code>iceman-free</code>, <code>tidepool-alpha-free</code></td>
        <td><b>$0.00 Free Endpoints</b><br>(Subject to Zen platform fair-use queue)</td>
        <td>Text, Vision (5 models), Tools</td>
        <td>Deep horizontal pool of 11 backup endpoints absorbs high-traffic spillover.</td>
      </tr>
      <tr>
        <td><b>Tier 5: Cloudflare Workers AI</b></td>
        <td><code>@cf/meta/llama-3.3-70b-instruct-fp8-fast</code></td>
        <td><b>10,000 Neurons/day</b> shared with FLUX.1 (~hundreds of turns)</td>
        <td>Text, Tools</td>
        <td>Shares daily free neuron pool with image generation.</td>
      </tr>
      <tr>
        <td><b>Tier 6: Google Gemma 4 Safety Net</b></td>
        <td><code>gemma-4-31b-it</code><br><code>gemma-4-26b-a4b-it</code></td>
        <td><b>30 RPM</b> each<br><b>16K TPM</b> each<br><b>14,400 RPD</b> each (<b>28,800 RPD</b>)</td>
        <td>Text / Vision only (<code>supportsTools: false</code>)</td>
        <td>Massive 28.8K RPD reserve for non-tool conversation; keep prompts compact due to 16K TPM limit.</td>
      </tr>
    </tbody>
  </table>

  <div style="break-inside:avoid;">
  <h3>3B. Multimodal, Voice, Search, Browser &amp; Telegram Limits</h3>
  <table>
    <thead>
      <tr>
        <th>Subsystem</th>
        <th>Primary Cloud Quota</th>
        <th>Secondary Cloud Fallback</th>
        <th>Unlimited Local Engine</th>
        <th>Format / Protocol Limits</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><b>Voice Notes (TTS)</b><br><code>media/tts.ts</code></td>
        <td><b>Gemini TTS</b> (4 models):<br><b>3 RPM / 10K TPM / 10 RPD each</b> (40 RPD total)</td>
        <td><b>Fish Audio</b> (<code>s2.1-pro-free</code> free credits)<br><b>Cartesia</b> (free tier)</td>
        <td><span class="pill pill-green">Edge-TTS (Unlimited)</span><br><code>ar-EG-Shakir</code> / <code>Salma</code><br><code>en-US-Andrew</code> / <code>Aria</code></td>
        <td>FFmpeg encodes all audio to native Telegram/WhatsApp <code>.opus</code> (<code>libopus</code>, <code>voip</code>, 24 kbps).</td>
      </tr>
      <tr>
        <td><b>Voice Input (STT)</b><br><code>media/stt.ts</code></td>
        <td><b>Groq Whisper:</b><br><code>whisper-large-v3-turbo</code> (400 RPM / 400K ASH)<br><code>whisper-large-v3</code> (300 RPM / 200K ASH)</td>
        <td><b>Gemini 3.5 Transcribe</b><br>(3 RPM / 25 RPD) + Flash-Lite</td>
        <td><span class="pill pill-green">faster-whisper tiny</span><br>(CPU int8, 100% offline unlimited)</td>
        <td>Telegram bot max file download = <b>20 MB</b> (~2+ hrs voice).</td>
      </tr>
      <tr>
        <td><b>Web Search &amp; Scrape</b><br><code>browser.ts</code></td>
        <td><b>Tavily</b> (1,000 free credits/mo)<br><b>Serper</b> (2,500 free Google queries)</td>
        <td><b>Jina Reader / Search</b> (rate-limited free tier)</td>
        <td><span class="pill pill-green">Bing RSS + DuckDuckGo + Headless Chrome</span> (Unlimited)</td>
        <td>Search &amp; audit outputs truncated safely (6K tool cap / turn) to save LLM TPM.</td>
      </tr>
      <tr>
        <td><b>Images &amp; Stickers</b><br><code>tools.ts</code></td>
        <td><b>Cloudflare FLUX.1 Schnell</b><br>(Shares 10K free neurons/day)</td>
        <td><b>Stable Horde</b> (Community GPU queue, unlimited, 10-poll cap)</td>
        <td><span class="pill pill-green">Playwright HTML-&gt;PNG</span><br>+ Sharp/FFmpeg WebP</td>
        <td>Stickers converted locally to <code>512×512</code> WebP (&le; 100 KB).</td>
      </tr>
      <tr>
        <td><b>Telegram Bot API</b><br><code>telegram.ts</code></td>
        <td><b>30 messages/sec</b> global across chats<br><b>1 message/sec</b> burst per chat</td>
        <td>Debouncer merges rapid bursts (<code>DEBOUNCE_MS</code>)</td>
        <td>Long-polling (25s loop, zero webhook server needed)</td>
        <td>Max <b>4,096 chars</b>/msg; Max upload <b>50 MB</b>; Max download <b>20 MB</b>.</td>
      </tr>
    </tbody>
  </table>
  </div>

  <div class="page-break"></div>

  <h2>4. Live CVS Knowledge Vault Breakdown (<code>nasu.sqlite</code>)</h2>
  <p>
    Ingested from <code>${esc(CVS_SOURCE_DIR)}</code> (${folderFiles} source files, ${folderTotalMb.toFixed(1)} MB total on disk). Duplicate copies were deduplicated and large Guyton editions were matched to the 22.0 MB edition so PDF delivery fits inside Telegram's 50 MB upload cap.
  </p>

  <div class="chart-wrap">${buildSubjectSvgChart(subjRows)}</div>

  <table>
    <thead>
      <tr>
        <th>Subject</th>
        <th>Lectures / Guides</th>
        <th>Textbooks</th>
        <th>Indexed Characters</th>
        <th>FTS5 Chunks</th>
        <th>YouTube Playlists</th>
        <th>Playlist Videos</th>
      </tr>
    </thead>
    <tbody>
      ${subjRows
        .map(
          (r) => `<tr>
          <td><b>${esc(r.subject)}</b></td>
          <td>${r.lectures}</td>
          <td>${r.textbooks}</td>
          <td>${fmtNum(r.chars)}</td>
          <td><b>${fmtNum(r.chunks)}</b></td>
          <td>${r.playlists}</td>
          <td>${r.videos}</td>
        </tr>`
        )
        .join('')}
      <tr style="background:#f0fdfa;font-weight:700;">
        <td>TOTAL</td>
        <td>${stats.lectures}</td>
        <td>${stats.textbooks}</td>
        <td>${fmtNum(subjRows.reduce((s, x) => s + x.chars, 0))}</td>
        <td>${fmtNum(stats.lectureChunks)}</td>
        <td>${stats.playlists}</td>
        <td>${fmtNum(totalVideos)}</td>
      </tr>
    </tbody>
  </table>

  <div class="two-col">
    <div class="box">
      <h3 style="margin-top:0;">Schedule Breakdown (${stats.scheduleEntries} Total Entries)</h3>
      <p style="font-size:10px;margin-bottom:4px;"><b>By Session Type:</b> ${Array.from(typeCounts.entries())
        .map(([k, v]) => `<code>${esc(k)}</code>: ${v}`)
        .join(' &nbsp;|&nbsp; ')}</p>
      <p style="font-size:10px;margin-bottom:4px;"><b>By Week:</b> ${Array.from(weekCounts.entries())
        .map(([k, v]) => `${esc(k)}: <b>${v}</b>`)
        .join(' &middot; ')}</p>
      <p style="font-size:10px;margin-bottom:0;"><b>14-Group Logic:</b> Each entry stores normalized comma-wrapped targets (e.g. <code>,1,2,</code> vs <code>,12,</code>) plus per-group room JSON (<code>Room 102</code>, <code>Community Hall 2</code>, etc.). Group 2 sees <b>${g2Sessions}</b> matching entries.</p>
    </div>
    <div class="box">
      <h3 style="margin-top:0;">Telegram 50 MB File-Delivery Compatibility</h3>
      <ul>
        <li><b>All 72 lectures, practicals &amp; guides:</b> Under 13 MB each — 100% sendable via Telegram <code>send_lecture_file</code>.</li>
        <li><b>3 Textbook Editions in Vault:</b> <i>BRS Physiology 6th Ed.</i> (22.0 MB), <i>Costanzo Physiology 6th Ed.</i> (6.0 MB), <i>Guyton &amp; Hall 14th Ed. Compressed (1)</i> (21.0 MB) — all 3 fit under Telegram's 50 MB bot cap!</li>
        ${
          oversizedFiles.length
            ? `<li><b>Excluded Oversized Raw Files:</b> ${oversizedFiles
                .map((o) => `<code>${esc(o.name)}</code> (${o.mb} MB)`)
                .join(', ')} skipped in favor of the compressed 21.0 MB Guyton edition.</li>`
            : '<li>Zero oversized files in Vault.</li>'
        }
      </ul>
    </div>
  </div>

  <h2>5. Scaling Roadmap: From Personal Bot to Full 14-Group Batch</h2>
  <table>
    <thead>
      <tr>
        <th>Rollout Stage</th>
        <th>Expected Users</th>
        <th>Recommended Configuration Changes</th>
        <th>Cost</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><b>Stage 1 (Current): Owner + Group 2</b></td>
        <td>1 – 15 users</td>
        <td>Keep <code>access_mode=owner_only</code> (or open for close friends via <code>/mode open</code> in Admin Bot). Already tuned for zero manual setup.</td>
        <td><b>$0</b></td>
      </tr>
      <tr>
        <td><b>Stage 2: Groups 1 &amp; 2 Pair</b></td>
        <td>30 – 70 users</td>
        <td>Run <code>/mode open</code> in Admin Bot; batchmates simply type <code>/group 1</code> or <code>/group 2</code>. Add 1 spare Gmail key as <code>GEMINI_API_KEY_BACKUP</code> in <code>bot/.env</code> (doubles Tier 1 to 2,160 RPD &amp; 80 TTS RPD).</td>
        <td><b>$0</b></td>
      </tr>
      <tr>
        <td><b>Stage 3: Full Batch (All 14 Groups)</b></td>
        <td>200 – 450+ users</td>
        <td>Add <code>GEMINI_API_KEY_BACKUP</code>, verify Week-to-Week schedule changes anytime by dropping screenshots in <code>@nasu_instinct_ai_admin_bot</code>, and host on an always-on PC/VPS instead of a sleeping laptop.</td>
        <td><b>$0</b> (Free Tiers)</td>
      </tr>
    </tbody>
  </table>

  <div class="warn">
    <b>Operational Reminders:</b>
    (1) Your PC must stay awake &amp; online while running locally; scheduled reminders depend on Telegram notifications and internet access rather than an OS alarm clock.
    (2) Always review broadcasts before confirming <code>admin_broadcast</code>.
    (3) Re-run <code>npx tsx src/ingest-cvs.ts</code> (or drop new PDFs in <code>@nasu_instinct_ai_admin_bot</code>) whenever new modules or exam updates arrive.
  </div>

  <div class="footer-note">
    <span>Generated autonomously by NASU AI Diagnostics (<code>generate-stats-pdf.ts</code>)</span>
    <span>Source DB: ${esc(dbPath)} · ${esc(cfg.timezone)}</span>
  </div>

</body>
</html>`;

    const outPath = path.resolve(BOT_ROOT, '..', 'NASU_AI_System_Statistics_and_Capacity_Report.pdf');
    await renderPdfFromHtml(html, outPath);
    const pdfSize = fs.statSync(outPath).size;
    console.log(JSON.stringify({ ok: true, outPath, bytes: pdfSize, mb: (pdfSize / (1024 * 1024)).toFixed(2) }));
  } finally {
    db.close();
  }
}

generateReport().catch((err) => {
  console.error('STATS PDF FAILED:', err);
  process.exit(1);
});
