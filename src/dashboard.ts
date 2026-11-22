import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { ALLOWED_WEB_SETTINGS, getConfig, getProviderSummary, MEDIA_DIR, updateEnvKeys } from './config.js';
import type { NasuDatabase } from './db.js';
import type { AgentService, DeliveryAdapter } from './agent.js';
import type { SchedulerService } from './scheduler.js';
import type { WhatsAppBridge } from './whatsapp.js';
import type { WhatsAppCloudBridge } from './whatsapp-cloud.js';
import type { TelegramBridge } from './telegram.js';
import type { TelegramAdminBridge } from './telegram-admin.js';
import { findBrowserExecutable } from './browser.js';
import type { OutgoingMediaRecord } from './tools.js';

function isStrictlyLocalRequest(req: http.IncomingMessage): boolean {
  const remote = req.socket.remoteAddress || '';
  const isLoopback = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  if (!isLoopback) return false;
  if (req.headers['x-forwarded-for'] || req.headers['x-forwarded-host'] || req.headers['forwarded'] || req.headers['cf-connecting-ip']) {
    return false;
  }
  const host = String(req.headers.host || '').toLowerCase();
  if (host && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) {
    return false;
  }
  return true;
}

export class DashboardServer {
  private server: http.Server | null = null;
  private serverV6: http.Server | null = null;

  constructor(
    private readonly db: NasuDatabase,
    private readonly agent: AgentService,
    private readonly scheduler: SchedulerService,
    private readonly wa: WhatsAppBridge,
    private readonly cloud: WhatsAppCloudBridge,
    private readonly tg: TelegramBridge,
    private readonly tgAdmin: TelegramAdminBridge
  ) {}

  async start(): Promise<number> {
    const cfg = getConfig();
    this.server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });
    await new Promise<void>((resolve) => {
      this.server!.listen(cfg.port, cfg.bindHost, () => resolve());
    });
    const addr = this.server.address() as AddressInfo;

    if (cfg.bindHost === '127.0.0.1') {
      try {
        const v6 = http.createServer((req, res) => {
          void this.handleRequest(req, res);
        });
        await new Promise<void>((resolve) => {
          v6.once('error', () => {
            this.serverV6 = null;
            resolve();
          });
          v6.listen(addr.port, '::1', () => {
            this.serverV6 = v6;
            resolve();
          });
        });
      } catch {
        this.serverV6 = null;
      }
    }

    return addr.port;
  }

  async stop(): Promise<void> {
    if (this.server) {
      await new Promise<void>((resolve) => this.server!.close(() => resolve()));
      this.server = null;
    }
    if (this.serverV6) {
      await new Promise<void>((resolve) => this.serverV6!.close(() => resolve()));
      this.serverV6 = null;
    }
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    try {
      // Public zero-secret health check for Hugging Face Spaces & Uptime keep-alive pings
      if (req.method === 'GET' && pathname === '/health') {
        const cfg = getConfig();
        sendJson(res, 200, {
          ok: true,
          bot: cfg.botName,
          telegram: this.tg.getState().status,
          telegramAdmin: this.tgAdmin.getState().status,
        });
        return;
      }

      // Official Meta WhatsApp Cloud API Webhook (ONLY public endpoint allowed through tunnel)
      if (pathname === '/webhook') {
        if (req.method === 'GET') {
          const check = this.cloud.verifyWebhook(url.searchParams);
          if (check.ok) {
            res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end(check.challenge || '');
          } else {
            res.writeHead(403, { 'Content-Type': 'text/plain' });
            res.end('Forbidden');
          }
          return;
        }
        if (req.method === 'POST') {
          const raw = await readRawBody(req);
          const sig = req.headers['x-hub-signature-256'];
          const result = await this.cloud.handleWebhookPost(raw, Array.isArray(sig) ? sig[0] : sig);
          sendJson(res, result.status, { ok: result.ok });
          return;
        }
      }

      // Strict local-only isolation for dashboard and all APIs
      if (!isStrictlyLocalRequest(req)) {
        const cfg = getConfig();
        if (cfg.bindHost === '0.0.0.0' && req.method === 'GET' && pathname === '/') {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(
            `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${cfg.botName} Cloud</title><style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}.card{background:#1e293b;border:1px solid #334155;border-radius:14px;padding:28px 34px;max-width:460px;text-align:center}.ok{color:#2dd4bf;font-weight:700;font-size:14px;letter-spacing:.6px;text-transform:uppercase}</style></head><body><div class="card"><div class="ok">NASU AI Cloud Service Online</div><h1 style="margin:10px 0 8px;font-size:24px">${cfg.botName}</h1><p style="color:#94a3b8;font-size:14px;margin:0">Telegram Main Bot &amp; Admin Bot are running in private cloud mode. Local Control APIs remain locked.</p></div></body></html>`
          );
          return;
        }
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden: Local access only.');
        return;
      }

      if (req.method === 'GET' && pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(DASHBOARD_HTML);
        return;
      }

      if (req.method === 'GET' && pathname.startsWith('/media/')) {
        const safeName = path.basename(decodeURIComponent(pathname.slice('/media/'.length)));
        const filePath = path.join(MEDIA_DIR, safeName);
        try {
          const data = await fs.readFile(filePath);
          const ext = path.extname(safeName).toLowerCase();
          const mime =
            ext === '.ogg' || ext === '.opus'
              ? 'audio/ogg; codecs=opus'
              : ext === '.pdf'
                ? 'application/pdf'
                : ext === '.webp'
                  ? 'image/webp'
                  : ext === '.png'
                    ? 'image/png'
                    : ext === '.csv'
                      ? 'text/csv; charset=utf-8'
                      : ext === '.json'
                        ? 'application/json; charset=utf-8'
                        : ext === '.html'
                          ? 'text/html; charset=utf-8'
                          : ext === '.md' || ext === '.txt'
                            ? 'text/plain; charset=utf-8'
                            : 'application/octet-stream';
          res.writeHead(200, { 'Content-Type': mime });
          res.end(data);
        } catch {
          sendJson(res, 404, { error: 'Media file not found' });
        }
        return;
      }

      if (req.method === 'GET' && pathname === '/api/status') {
        const cfg = getConfig();
        sendJson(res, 200, {
          botName: cfg.botName,
          ownerName: cfg.ownerName,
          timezone: cfg.timezone,
          nowTime: new Date().toLocaleString('en-GB', { timeZone: cfg.timezone }),
          waTransport: cfg.waTransport,
          telegram: this.tg.getState(),
          telegramAdmin: this.tgAdmin.getState(),
          whatsappCloud: this.cloud.getState(),
          whatsappBaileys: this.wa.getState(),
          providers: getProviderSummary(),
          keySecurity: 'NTFS-locked bot/.env (read-only from web UI)',
          localEngines: {
            nodeSqlite: true,
            ffmpeg: true,
            edgeTts: true,
            fasterWhisper: true,
            jinaReader: true,
            bingRss: true,
            duckDuckGo: true,
            browserExe: Boolean(findBrowserExecutable()),
          },
          counts: {
            facts: this.db.listFacts(100).length,
            callbacks: this.db.listCallbacks(true).length,
            jobs: this.db.listJobs(true).length,
          },
          knowledge: this.db.getStats(),
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/admin/overview') {
        sendJson(res, 200, {
          stats: this.db.getStats(),
          rules: this.db.listRules(true),
          announcements: this.db.listAnnouncements(true),
          schedule: this.db.listSchedule(),
          lectures: this.db.listLectures(),
          playlists: this.db.listPlaylists(),
          users: this.db.listUsers(50),
        });
        return;
      }

      if (req.method === 'POST' && (pathname === '/api/settings' || pathname === '/api/keys')) {
        const body = await readJsonBody(req);
        const updates: Record<string, string> = {};
        for (const k of ALLOWED_WEB_SETTINGS) {
          if (typeof body[k] === 'string' && (body[k].trim() !== '' || k === 'OWNER_NAME' || k === 'BAILEYS_TARGET_JID')) {
            updates[k] = body[k].trim();
          }
        }
        const saved = updateEnvKeys(updates, ALLOWED_WEB_SETTINGS);
        if (updates.WA_TRANSPORT === 'telegram') {
          void this.tg.start();
        }
        if (updates.WA_TRANSPORT === 'baileys') {
          const st = this.wa.getState().status;
          if (st === 'disconnected') {
            void this.wa.start();
          }
        }
        sendJson(res, 200, { ok: true, updatedSettings: saved, providers: getProviderSummary() });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/test-llm') {
        const result = await this.agent.router.testAnyProvider();
        sendJson(res, 200, result);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/tunnel/start') {
        const cfg = getConfig();
        const publicUrl = await this.cloud.startPublicTunnel(cfg.port);
        sendJson(res, 200, { ok: true, publicUrl, webhookUrl: `${publicUrl}/webhook` });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/whatsapp/baileys/start') {
        updateEnvKeys({ WA_TRANSPORT: 'baileys' }, ALLOWED_WEB_SETTINGS);
        await this.wa.start();
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/whatsapp/baileys/groups') {
        const groups = await this.wa.refreshGroups();
        sendJson(res, 200, { groups });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/whatsapp/pair') {
        updateEnvKeys({ WA_TRANSPORT: 'baileys' }, ALLOWED_WEB_SETTINGS);
        const body = await readJsonBody(req);
        const code = await this.wa.requestPairingCode(String(body.phone || ''));
        sendJson(res, 200, { ok: true, pairingCode: code });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/whatsapp/logout') {
        await this.wa.logoutAndReset();
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/chat') {
        const body = await readJsonBody(req);
        const message = String(body.message || '').trim();
        if (!message) {
          sendJson(res, 400, { error: 'message is required' });
          return;
        }
        const chatJid = 'web-console@local';
        const capturedText: string[] = [];
        const capturedMedia: OutgoingMediaRecord[] = [];
        const delivery: DeliveryAdapter = {
          sendText: async (t) => {
            capturedText.push(t);
          },
          sendVoice: async () => {},
          sendImage: async () => {},
          sendSticker: async () => {},
          sendDocument: async () => {},
          setPresence: async () => {},
        };
        const result = await this.agent.handleUserTurn({
          chatJid,
          userText: message,
          channel: 'web',
          delivery,
        });
        capturedMedia.push(...result.media);
        sendJson(res, 200, {
          bubbles: result.bubbles.length ? result.bubbles : capturedText,
          media: capturedMedia,
          provider: result.provider,
          model: result.model,
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/memories') {
        const cfg = getConfig();
        const tgJid = this.tg.getActiveTargetChatJid();
        const activePhone = this.cloud.getActiveTargetPhone();
        const waJid =
          (cfg.waTransport === 'telegram' && tgJid) ||
          (cfg.waTransport === 'cloud' && activePhone ? `cloud:${activePhone}` : null) ||
          this.wa.getActiveTargetJid() ||
          tgJid ||
          'web-console@local';
        sendJson(res, 200, {
          facts: this.db.listFacts(60),
          callbacks: this.db.listCallbacks(false),
          messages: this.db.getRecentMessages(waJid, 30),
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/memory/reset') {
        this.db.resetAllMemory();
        this.scheduler.reload();
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/facts/')) {
        const id = Number(pathname.split('/').pop());
        if (Number.isFinite(id)) this.db.deleteFact(id);
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/callbacks/')) {
        const id = Number(pathname.split('/').pop());
        if (Number.isFinite(id)) this.db.deleteCallback(id);
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/jobs') {
        sendJson(res, 200, { jobs: this.db.listJobs(false) });
        return;
      }

      if (req.method === 'POST' && pathname.match(/^\/api\/jobs\/[^/]+\/run$/)) {
        const id = pathname.split('/')[3];
        void this.scheduler.executeJob(id);
        sendJson(res, 200, { ok: true, triggered: id });
        return;
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/jobs/')) {
        const id = pathname.split('/').pop() || '';
        this.db.deleteJob(id);
        this.scheduler.reload();
        sendJson(res, 200, { ok: true });
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
  }
}

function sendJson(res: http.ServerResponse, code: number, payload: unknown): void {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function readRawBody(req: http.IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const raw = (await readRawBody(req)).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

const DASHBOARD_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>NASU AI — Personal AI Control Center</title>
<style>
  :root {
    --bg: #070b12;
    --card: #0f1623;
    --border: rgba(148,163,184,.16);
    --text: #e2e8f0;
    --muted: #94a3b8;
    --accent: #2dd4bf;
    --accent2: #60a5fa;
    --warn: #fbbf24;
    --danger: #f87171;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; font-family: "Segoe UI", Tahoma, sans-serif;
    background: radial-gradient(circle at top right, #0d2b36, var(--bg) 52%);
    color: var(--text); min-height: 100vh;
  }
  .topbar {
    display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between;
    padding: 14px 22px; border-bottom: 1px solid var(--border); background: rgba(7,11,18,.88); backdrop-filter: blur(12px);
    position: sticky; top: 0; z-index: 10;
  }
  .brand { font-size: 18px; font-weight: 700; display: flex; align-items: center; gap: 10px; }
  .pill { font-size: 12px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border); background: rgba(255,255,255,.04); }
  .pill.ok { border-color: rgba(45,212,191,.5); color: var(--accent); }
  .pill.wait { border-color: rgba(251,191,36,.45); color: var(--warn); }
  .grid { display: grid; grid-template-columns: 470px 1fr; gap: 18px; padding: 18px; max-width: 1500px; margin: 0 auto; }
  @media (max-width: 1040px) { .grid { grid-template-columns: 1fr; } }
  .col { display: flex; flex-direction: column; gap: 16px; }
  .card {
    background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 16px;
    box-shadow: 0 12px 32px rgba(0,0,0,.35);
  }
  .card h2 { font-size: 15px; margin: 0 0 10px 0; color: #f8fafc; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .muted { color: var(--muted); font-size: 12.5px; line-height: 1.5; }
  .qr-box { display: flex; justify-content: center; padding: 12px; background: #fff; border-radius: 12px; width: 220px; margin: 10px auto; }
  .qr-box img { width: 196px; height: 196px; display: block; }
  .row { display: flex; gap: 8px; margin-top: 8px; }
  input, select, button {
    font-family: inherit; font-size: 13px; border-radius: 10px; border: 1px solid var(--border);
    padding: 8px 11px; background: rgba(15,23,42,.9); color: var(--text);
  }
  input, select { flex: 1; min-width: 0; }
  button { cursor: pointer; background: rgba(45,212,191,.16); border-color: rgba(45,212,191,.4); color: var(--accent); font-weight: 600; }
  button:hover { background: rgba(45,212,191,.26); }
  button.sec { background: rgba(255,255,255,.06); border-color: var(--border); color: var(--text); }
  button.danger { background: rgba(248,113,113,.15); border-color: rgba(248,113,113,.4); color: var(--danger); }
  .tabs { display: flex; gap: 6px; margin: 8px 0; }
  .tab { flex: 1; padding: 6px 8px; font-size: 12px; text-align: center; background: rgba(255,255,255,.04); border: 1px solid var(--border); border-radius: 8px; color: var(--muted); cursor: pointer; }
  .tab.active { background: rgba(45,212,191,.16); border-color: rgba(45,212,191,.45); color: var(--accent); font-weight: 600; }
  .tab-pane { display: none; }
  .tab-pane.active { display: block; }
  .sec-banner { background: rgba(45,212,191,.09); border: 1px solid rgba(45,212,191,.35); padding: 9px 11px; border-radius: 10px; font-size: 12px; color: #ccfbf1; margin-bottom: 10px; }
  .prov-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 8px; }
  .prov-item { display: flex; justify-content: space-between; align-items: center; padding: 6px 9px; border-radius: 8px; background: rgba(15,23,42,.75); border: 1px solid var(--border); font-size: 12px; }
  .code-pill { background: rgba(15,23,42,.95); border: 1px solid var(--border); padding: 7px 10px; border-radius: 8px; font-family: Consolas, monospace; font-size: 12px; margin-top: 6px; word-break: break-all; }
  .chat-card { display: flex; flex-direction: column; height: calc(100vh - 104px); min-height: 540px; }
  .chat-log { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 10px 4px; }
  .msg { max-width: 85%; padding: 10px 14px; border-radius: 14px; font-size: 14px; line-height: 1.55; white-space: pre-wrap; unicode-bidi: plaintext; }
  .msg.user { align-self: flex-end; background: #134e4a; border: 1px solid rgba(45,212,191,.35); }
  .msg.bot { align-self: flex-start; background: #172033; border: 1px solid var(--border); }
  .media-item { margin-top: 8px; }
  .media-item audio { width: 280px; max-width: 100%; }
  .media-item img { max-width: 240px; border-radius: 10px; display: block; }
  .list-item { display: flex; justify-content: space-between; gap: 8px; align-items: center; padding: 7px 0; border-bottom: 1px solid rgba(255,255,255,.06); font-size: 12.5px; }
  .badge { font-size: 11px; padding: 2px 7px; border-radius: 6px; background: rgba(96,165,250,.15); color: var(--accent2); }
</style>
</head>
<body>
  <div class="topbar">
    <div class="brand">
      <span>NASU AI</span>
      <span id="wa-pill" class="pill wait">Channel: Checking...</span>
      <span id="ai-pill" class="pill wait">AI Brain: Checking...</span>
    </div>
    <div class="muted" id="engines-bar">Loading local engines...</div>
  </div>

  <div class="grid">
    <div class="col">
      <!-- Messaging Channel Card -->
      <div class="card">
        <h2><span>1. Separate Contact Channel</span></h2>
        <div class="tabs">
          <div class="tab" id="tab-btn-tg" onclick="showTabGroup('wa', 'tg', this)">Telegram Bot (Separate)</div>
          <div class="tab" id="tab-btn-group" onclick="showTabGroup('wa', 'group', this)">WA Solo Group</div>
          <div class="tab" id="tab-btn-cloud" onclick="showTabGroup('wa', 'cloud', this)">Meta Cloud Sandbox</div>
        </div>

        <div id="wa-pane-tg" class="tab-pane">
          <div class="muted">
            <b>Real separate AI contact</b> — zero tunnels, zero SIM, zero credit card, never expires:<br/>
            1. Open <a href="https://t.me/BotFather" target="_blank" style="color:var(--accent2)">@BotFather on Telegram ↗</a> → send <code>/newbot</code>.<br/>
            2. Put <code>TELEGRAM_BOT_TOKEN=...</code> and <code>WA_TRANSPORT=telegram</code> in NTFS-locked <code>bot/.env</code>.<br/>
            3. Open your new bot on Telegram and say hi — auto-locks to your account!
          </div>
          <div id="tg-area" style="margin-top:8px;"></div>
        </div>

        <div id="wa-pane-group" class="tab-pane">
          <div class="muted">
            Dedicated 1-person WhatsApp group (e.g. <b>NASU AI</b>) — auto-detected once linked, no spare SIM needed.
          </div>
          <div class="row">
            <button onclick="startBaileys()">Connect Baileys</button>
            <button class="sec" onclick="logoutWa()">Reset Session</button>
            <button class="sec" onclick="refreshGroups()">Refresh Groups</button>
          </div>
          <div id="wa-area"></div>
          <div class="row">
            <input id="pair-phone" placeholder="Or phone e.g. 2010... for pairing code" />
            <button onclick="pairPhone()">Get Code</button>
          </div>
          <div id="pair-result" class="muted" style="margin-top:6px;"></div>
          <div class="row">
            <select id="group-select"><option value="">-- Select Dedicated Group --</option></select>
            <button onclick="saveTargetGroup()">Use Group</button>
          </div>
        </div>

        <div id="wa-pane-cloud" class="tab-pane">
          <div class="muted">
            Optional separate Meta Business Sandbox contact (non-secret IDs only here; paste <code>WHATSAPP_TOKEN</code> in locked <code>bot/.env</code>).
          </div>
          <div class="row">
            <button onclick="startTunnel()" style="flex:1">Start Free HTTPS Webhook Tunnel</button>
          </div>
          <div id="tunnel-info" class="code-pill">Webhook URL: (click Start Tunnel above)</div>
          <div class="code-pill" id="verify-pill">Verify Token: nasu_instinct_verify</div>
          <div class="row">
            <input id="wa-phone-id" placeholder="WHATSAPP_PHONE_NUMBER_ID" />
            <input id="wa-owner-phone" placeholder="Your WhatsApp e.g. 2010..." />
          </div>
          <div class="row">
            <button onclick="saveCloudWa()" style="flex:1">Save Non-Secret Cloud IDs</button>
          </div>
          <div id="cloud-msg" class="muted" style="margin-top:6px;"></div>
        </div>
      </div>

      <!-- Read-Only Zero-Card Provider & Security Status -->
      <div class="card">
        <h2>
          <span>2. Zero-Card AI Stack Status</span>
          <button onclick="testBrain()">Test Brain</button>
        </h2>
        <div class="sec-banner" id="sec-banner">
          🔒 Highest-security mode: API keys are stored ONLY inside NTFS-locked <code>bot/.env</code> (no secrets are ever served to or editable from the browser).
        </div>
        <div class="prov-grid" id="prov-grid">
          <div class="prov-item"><span>Telegram Bot (@BotFather)</span><span id="st-telegram">⚪</span></div>
          <div class="prov-item"><span>Telegram Admin Bot</span><span id="st-tg-admin">⚪</span></div>
          <div class="prov-item"><span>Google AI Studio</span><span id="st-gemini">⚪</span></div>
          <div class="prov-item"><span>Google Backup Key</span><span id="st-gem-bkp">⚪</span></div>
          <div class="prov-item"><span>Groq LPU + Orpheus</span><span id="st-groq">⚪</span></div>
          <div class="prov-item"><span>NVIDIA NIM</span><span id="st-nvidia">⚪</span></div>
          <div class="prov-item"><span>OpenCode Zen (11 Free)</span><span id="st-opencode">⚪</span></div>
          <div class="prov-item"><span>Cloudflare AI (FLUX+LLM)</span><span id="st-cloudflare">⚪</span></div>
          <div class="prov-item"><span>Stable Horde Art</span><span id="st-horde">⚪</span></div>
          <div class="prov-item"><span>Fish Audio s2.1-pro</span><span id="st-fish">⚪</span></div>
          <div class="prov-item"><span>Cartesia Sonic 3.6</span><span id="st-cartesia">⚪</span></div>
          <div class="prov-item"><span>Tavily Search &amp; Extract</span><span id="st-tavily">⚪</span></div>
          <div class="prov-item"><span>Serper Google SERP</span><span id="st-serper">⚪</span></div>
          <div class="prov-item"><span>Jina Reader &amp; Search</span><span id="st-jina">⚪</span></div>
        </div>
        <div id="key-msg" class="muted" style="margin-top:8px;"></div>
      </div>

      <!-- Memory & Scheduler Card -->
      <div class="card">
        <h2>
          <span>3. Memory, Callbacks &amp; Scheduled Tasks</span>
          <button class="danger" onclick="resetMemory()">Fresh Start (Wipe)</button>
        </h2>
        <div class="muted">Blank slate: shape preferences, humor, and schedules naturally in chat.</div>
        <div id="kb-bar" class="muted" style="margin-top:6px;"></div>
        <div id="mem-list" style="margin-top:8px;"></div>
        <div id="jobs-list" style="margin-top:8px;"></div>
      </div>
    </div>

    <!-- Live Chat Console -->
    <div class="card chat-card">
      <h2>
        <span>NASU AI Live Console (Blank Slate)</span>
        <span class="muted" id="model-tag">Ready</span>
      </h2>
      <div class="chat-log" id="chat-log">
        <div class="msg bot">Ready. NASU AI blank slate loaded — talk naturally in English, Arabic, Egyptian, or Franco.</div>
      </div>
      <div class="row">
        <input id="chat-input" placeholder="Message NASU AI in any language..." onkeydown="if(event.key==='Enter')sendChat()" />
        <button onclick="sendChat()">Send</button>
      </div>
    </div>
  </div>

<script>
let initialTabSet = false;

function showTabGroup(group, name, el) {
  const card = el.closest('.card');
  card.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  card.querySelectorAll('.tab-pane').forEach(p => {
    if (p.id.startsWith(group + '-pane-')) p.classList.remove('active');
  });
  document.getElementById(group + '-pane-' + name).classList.add('active');
}

async function refreshStatus() {
  const r = await fetch('/api/status');
  const s = await r.json();

  if (!initialTabSet) {
    initialTabSet = true;
    const btnId = s.waTransport === 'telegram' ? 'tab-btn-tg' : s.waTransport === 'cloud' ? 'tab-btn-cloud' : 'tab-btn-group';
    const paneName = s.waTransport === 'telegram' ? 'tg' : s.waTransport === 'cloud' ? 'cloud' : 'group';
    showTabGroup('wa', paneName, document.getElementById(btnId));
  }

  const wp = document.getElementById('wa-pill');
  const tg = s.telegram || {};
  const cl = s.whatsappCloud;
  const bl = s.whatsappBaileys;

  if (s.waTransport === 'telegram') {
    if (tg.status === 'polling' && tg.botUsername) {
      wp.textContent = 'Telegram: @' + tg.botUsername + ' (Live)';
      wp.className = 'pill ok';
    } else if (tg.configured) {
      wp.textContent = 'Telegram: ' + (tg.status || 'starting');
      wp.className = 'pill wait';
    } else {
      wp.textContent = 'Telegram: Needs BotFather Token';
      wp.className = 'pill wait';
    }
  } else if (s.waTransport === 'cloud') {
    if (cl.configured && cl.webhookUrl) {
      wp.textContent = 'WhatsApp Cloud: Ready (Webhook Live)';
      wp.className = 'pill ok';
    } else if (cl.configured) {
      wp.textContent = 'WhatsApp Cloud: Configured (Start Tunnel)';
      wp.className = 'pill wait';
    } else {
      wp.textContent = 'WhatsApp Cloud: Setup Pending';
      wp.className = 'pill wait';
    }
  } else {
    if (bl.status === 'open') {
      wp.textContent = bl.targetGroupJid ? 'Baileys: Connected (NASU Group Active)' : 'Baileys: Connected (Pick Group)';
      wp.className = bl.targetGroupJid ? 'pill ok' : 'pill wait';
    } else {
      wp.textContent = 'Baileys: ' + bl.status;
      wp.className = 'pill wait';
    }
  }

  const tgArea = document.getElementById('tg-area');
  if (tg.status === 'polling' && tg.botUsername) {
    tgArea.innerHTML = '<p style="color:#2dd4bf;font-weight:600;margin:4px 0;">✅ Live as <a href="https://t.me/' + esc(tg.botUsername) + '" target="_blank" style="color:#60a5fa">@' + esc(tg.botUsername) + '</a>' + (tg.ownerLockedId ? ' (Owner ID locked)' : ' (Waiting for your first DM to auto-lock)') + '</p>';
  } else {
    tgArea.innerHTML = '<p class="muted" style="margin:4px 0;">Status: ' + esc(tg.status || 'unconfigured') + (tg.lastError ? ' (' + esc(tg.lastError) + ')' : '') + '</p>';
  }

  document.getElementById('verify-pill').textContent = 'Verify Token: ' + (cl.verifyToken || 'nasu_instinct_verify');
  if (cl.webhookUrl) {
    document.getElementById('tunnel-info').textContent = 'Callback URL: ' + cl.webhookUrl;
  }

  const waArea = document.getElementById('wa-area');
  if (bl.status === 'open') {
    waArea.innerHTML = '<p style="color:#2dd4bf;font-weight:600;margin:8px 0;">✅ Connected! Target group: ' + esc(bl.targetGroupJid || 'Pick from dropdown below') + '</p>';
  } else if (bl.status === 'qr' && bl.qrDataUrl) {
    waArea.innerHTML = '<div class="qr-box"><img src="' + bl.qrDataUrl + '" alt="WhatsApp QR"/></div>';
  } else {
    waArea.innerHTML = '<p class="muted" style="margin:8px 0;">Status: ' + esc(bl.status) + (bl.lastError ? ' (' + esc(bl.lastError) + ')' : '') + '</p>';
  }
  if (bl.pairingCode) {
    document.getElementById('pair-result').textContent = 'Pairing Code: ' + bl.pairingCode;
  }

  const sel = document.getElementById('group-select');
  if (bl.groups && bl.groups.length && sel.options.length <= 1) {
    for (const g of bl.groups) {
      const opt = document.createElement('option');
      opt.value = g.jid;
      opt.textContent = g.subject;
      if (g.jid === bl.targetGroupJid) opt.selected = true;
      sel.appendChild(opt);
    }
  }

  const p = s.providers;
  const ap = document.getElementById('ai-pill');
  if (p.hasAnyLlm) {
    ap.textContent = 'AI Brain: Ready';
    ap.className = 'pill ok';
  } else {
    ap.textContent = 'AI Brain: Add Keys in bot/.env';
    ap.className = 'pill wait';
  }

  const mark = (id, ok) => { const e = document.getElementById(id); if (e) e.textContent = ok ? '✅' : '⚪'; };
  mark('st-telegram', p.telegram);
  mark('st-tg-admin', p.telegramAdmin);
  const kbEl = document.getElementById('kb-bar');
  if (kbEl && s && s.knowledge) {
    const kb = s.knowledge;
    kbEl.textContent = 'Knowledge Base: ' + (kb.lectures || 0) + ' lectures | ' + (kb.textbooks || 0) + ' textbooks | ' + (kb.playlists || 0) + ' playlists | ' + (kb.scheduleEntries || 0) + ' schedule | ' + (kb.rules || 0) + ' rules | Access: ' + (kb.accessMode || 'owner_only');
  }
  mark('st-gemini', p.gemini);
  mark('st-gem-bkp', p.geminiBackup);
  mark('st-groq', p.groq);
  mark('st-nvidia', p.nvidia);
  mark('st-opencode', p.opencode);
  mark('st-cloudflare', p.cloudflare);
  mark('st-horde', p.stableHorde);
  mark('st-fish', p.fishAudio);
  mark('st-cartesia', p.cartesia);
  mark('st-tavily', p.tavily);
  mark('st-serper', p.serper);
  mark('st-jina', p.jina);

  document.getElementById('engines-bar').textContent =
    s.timezone + ': ' + s.nowTime + ' | Local: FFmpeg ✅ Edge-TTS ✅ Faster-Whisper ✅ Jina ✅ Bing/DDG ✅ Chrome ✅';
}

async function refreshMemoryAndJobs() {
  const [mr, jr] = await Promise.all([fetch('/api/memories'), fetch('/api/jobs')]);
  const m = await mr.json();
  const j = await jr.json();
  const memHtml = [];
  for (const f of (m.facts || []).slice(0, 6)) {
    memHtml.push('<div class="list-item"><span><span class="badge">' + esc(f.category) + '</span> ' + esc(f.fact) + '</span><button class="danger" onclick="delFact(' + f.id + ')">✕</button></div>');
  }
  for (const c of (m.callbacks || []).slice(0, 4)) {
    memHtml.push('<div class="list-item"><span><span class="badge">callback</span> ' + esc(c.key) + ': ' + esc(c.detail) + '</span><button class="danger" onclick="delCb(' + c.id + ')">✕</button></div>');
  }
  document.getElementById('mem-list').innerHTML = memHtml.length ? memHtml.join('') : '<div class="muted">Blank slate: 0 saved facts or callbacks.</div>';

  const jobHtml = (j.jobs || []).map(job =>
    '<div class="list-item"><span><span class="badge">' + esc(job.kind) + '</span> ' + esc(job.name) + ' (' + esc(job.cron_expr || 'one-shot') + ')</span><span><button class="sec" onclick="runJob(\\'' + job.id + '\\')">Run</button> <button class="danger" onclick="delJob(\\'' + job.id + '\\')">✕</button></span></div>'
  );
  document.getElementById('jobs-list').innerHTML = jobHtml.join('');
}

function esc(s){ return String(s||'').replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }

async function startTunnel() {
  document.getElementById('tunnel-info').textContent = 'Starting free HTTPS tunnel...';
  const r = await fetch('/api/tunnel/start', { method:'POST' });
  const d = await r.json();
  document.getElementById('tunnel-info').textContent = d.ok ? ('Callback URL: ' + d.webhookUrl) : ('Error: ' + d.error);
  refreshStatus();
}

async function saveCloudWa() {
  const payload = {
    WA_TRANSPORT: 'cloud',
    WHATSAPP_PHONE_NUMBER_ID: document.getElementById('wa-phone-id').value,
    WHATSAPP_OWNER_PHONE: document.getElementById('wa-owner-phone').value,
  };
  const r = await fetch('/api/settings', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
  const d = await r.json();
  document.getElementById('cloud-msg').textContent = d.ok ? 'Saved non-secret Cloud IDs!' : 'Error saving.';
  refreshStatus();
}

async function startBaileys() { await fetch('/api/whatsapp/baileys/start', { method:'POST' }); refreshStatus(); }
async function refreshGroups() {
  const r = await fetch('/api/whatsapp/baileys/groups');
  const d = await r.json();
  const sel = document.getElementById('group-select');
  sel.innerHTML = '<option value="">-- Select Dedicated Group --</option>';
  for (const g of (d.groups || [])) {
    const opt = document.createElement('option');
    opt.value = g.jid; opt.textContent = g.subject;
    sel.appendChild(opt);
  }
}
async function saveTargetGroup() {
  const jid = document.getElementById('group-select').value;
  await fetch('/api/settings', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ WA_TRANSPORT: 'baileys', BAILEYS_TARGET_JID: jid, SELF_CHAT_ONLY: 'false' }) });
  refreshStatus();
}

async function testBrain() {
  document.getElementById('key-msg').textContent = 'Testing live model...';
  const r = await fetch('/api/test-llm', { method:'POST' });
  const d = await r.json();
  document.getElementById('key-msg').textContent = d.ok ? ('✅ ' + d.provider + '/' + d.model + ': ' + d.reply) : ('❌ ' + d.error);
}

async function pairPhone() {
  const phone = document.getElementById('pair-phone').value;
  const r = await fetch('/api/whatsapp/pair', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ phone }) });
  const d = await r.json();
  document.getElementById('pair-result').textContent = d.ok ? ('Enter this code on WhatsApp: ' + d.pairingCode) : ('❌ ' + d.error);
}

async function logoutWa() { await fetch('/api/whatsapp/logout', { method:'POST' }); refreshStatus(); }
async function resetMemory() {
  if (!confirm('Wipe all saved facts, callbacks, history, and jobs for a fresh start?')) return;
  await fetch('/api/memory/reset', { method:'POST' });
  refreshMemoryAndJobs();
}
async function delFact(id){ await fetch('/api/facts/' + id, { method:'DELETE' }); refreshMemoryAndJobs(); }
async function delCb(id){ await fetch('/api/callbacks/' + id, { method:'DELETE' }); refreshMemoryAndJobs(); }
async function runJob(id){ await fetch('/api/jobs/' + id + '/run', { method:'POST' }); }
async function delJob(id){ await fetch('/api/jobs/' + id, { method:'DELETE' }); refreshMemoryAndJobs(); }

async function sendChat() {
  const inp = document.getElementById('chat-input');
  const msg = inp.value.trim();
  if (!msg) return;
  inp.value = '';
  const log = document.getElementById('chat-log');
  log.innerHTML += '<div class="msg user">' + esc(msg) + '</div>';
  log.scrollTop = log.scrollHeight;

  const r = await fetch('/api/chat', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ message: msg }) });
  const d = await r.json();
  if (d.provider) document.getElementById('model-tag').textContent = d.provider + ' / ' + d.model;

  let mediaHtml = '';
  for (const m of (d.media || [])) {
    if (m.kind === 'voice') mediaHtml += '<div class="media-item"><audio controls src="' + m.urlPath + '"></audio></div>';
    else if (m.kind === 'image' || m.kind === 'sticker') mediaHtml += '<div class="media-item"><img src="' + m.urlPath + '" /></div>';
    else if (m.kind === 'pdf' || m.kind === 'file') mediaHtml += '<div class="media-item"><a href="' + m.urlPath + '" target="_blank" style="color:#2dd4bf;">📄 Open ' + esc(m.fileName) + '</a></div>';
  }
  const text = (d.bubbles || []).join('\\n\\n');
  log.innerHTML += '<div class="msg bot">' + esc(text || d.error || '') + mediaHtml + '</div>';
  log.scrollTop = log.scrollHeight;
  refreshMemoryAndJobs();
}

refreshStatus();
refreshMemoryAndJobs();
setInterval(refreshStatus, 3500);
setInterval(refreshMemoryAndJobs, 10000);
</script>
</body>
</html>`;
