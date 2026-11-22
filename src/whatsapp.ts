import fs from 'node:fs/promises';
import path from 'node:path';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  jidNormalizedUser,
  useMultiFileAuthState,
  type WAMessage,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import QRCode from 'qrcode';
import { AUTH_DIR, getConfig, INBOX_DIR, updateEnvKeys } from './config.js';
import type { AgentService, DeliveryAdapter } from './agent.js';
import type { MediaPart } from './router.js';
import { transcribeAudio } from './media/stt.js';
import { extractPdfText } from './media/pdf.js';
import { webpStickerToPng } from './media/sticker.js';

export type WaStatus = 'disconnected' | 'connecting' | 'qr' | 'open';

interface BufferedTurn {
  timer: NodeJS.Timeout;
  firstTs: number;
  texts: string[];
  mediaParts: MediaPart[];
  mediaLabel: string;
}

export class WhatsAppBridge {
  private sock: ReturnType<typeof makeWASocket> | null = null;
  private status: WaStatus = 'disconnected';
  private qrDataUrl: string | null = null;
  private pairingCode: string | null = null;
  private ownerJid: string | null = null;
  private ownerLid: string | null = null;
  private lastError: string | null = null;
  private reconnectAttempt = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private stopped = false;
  private connectEpoch = 0;
  private isConnecting = false;
  private groupsCache = new Array<{ jid: string; subject: string }>();

  // Anti-loop tracking
  private sentIds = new Set<string>();
  private recentOutgoing = new Array<{ fingerprint: string; expiresAt: number }>();
  private debounceMap = new Map<string, BufferedTurn>();

  constructor(private readonly agent: AgentService) {}

  getState() {
    const cfg = getConfig();
    return {
      status: this.status,
      qrDataUrl: this.qrDataUrl,
      pairingCode: this.pairingCode,
      ownerJid: this.ownerJid,
      targetGroupJid: cfg.baileysTargetJid || null,
      groups: this.groupsCache,
      lastError: this.lastError,
    };
  }

  getActiveTargetJid(): string | null {
    const cfg = getConfig();
    return cfg.baileysTargetJid || (cfg.selfChatOnly ? this.ownerJid : null);
  }

  async start(): Promise<void> {
    if (this.sock && (this.status === 'open' || this.status === 'connecting' || this.status === 'qr' || this.isConnecting)) {
      return;
    }
    this.stopped = false;
    await this.connect();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.isConnecting = false;
    this.connectEpoch++;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    for (const buf of this.debounceMap.values()) clearTimeout(buf.timer);
    this.debounceMap.clear();
    this.teardownSocket(this.sock);
    this.sock = null;
    this.status = 'disconnected';
  }

  private teardownSocket(s: ReturnType<typeof makeWASocket> | null): void {
    if (!s) return;
    try {
      const ev = s.ev as unknown as { removeAllListeners?: (event?: string) => void };
      if (typeof ev.removeAllListeners === 'function') {
        ev.removeAllListeners();
      }
    } catch {
      // ignore
    }
    try {
      s.end(undefined);
    } catch {
      // ignore
    }
  }

  async logoutAndReset(): Promise<void> {
    try {
      await this.sock?.logout();
    } catch {
      // ignore
    }
    await this.stop();
    await fs.rm(AUTH_DIR, { recursive: true, force: true });
    await fs.mkdir(AUTH_DIR, { recursive: true });
    this.ownerJid = null;
    this.ownerLid = null;
    this.qrDataUrl = null;
    this.pairingCode = null;
    this.groupsCache = [];
    this.lastError = null;
    await this.start();
  }

  async refreshGroups(): Promise<Array<{ jid: string; subject: string }>> {
    if (!this.sock || this.status !== 'open') return this.groupsCache;
    try {
      const map = await this.sock.groupFetchAllParticipating();
      this.groupsCache = Object.values(map)
        .map((g) => ({ jid: g.id, subject: g.subject || g.id }))
        .sort((a, b) => a.subject.localeCompare(b.subject));
      this.autoBindDedicatedGroup();
    } catch {
      // ignore
    }
    return this.groupsCache;
  }

  private autoBindDedicatedGroup(): void {
    const cfg = getConfig();
    if (cfg.baileysTargetJid) return;
    const match =
      this.groupsCache.find((g) => /^nasu\s*ai$/i.test(g.subject.trim())) ||
      this.groupsCache.find((g) => /\bnasu\s*(ai|instinct)\b/i.test(g.subject.trim()));
    if (match) {
      updateEnvKeys({
        BAILEYS_TARGET_JID: match.jid,
        WA_TRANSPORT: 'baileys',
        SELF_CHAT_ONLY: 'false',
      });
      console.log(`[Baileys] Auto-bound dedicated solo group: "${match.subject}" (${match.jid})`);
    }
  }

  async requestPairingCode(rawPhone: string): Promise<string> {
    const digits = rawPhone.replace(/\D/g, '');
    if (!digits || digits.length < 8) {
      throw new Error('Enter full phone number with country code, e.g. 2010XXXXXXXX');
    }
    if (!this.sock) {
      await this.start();
    }
    if (!this.sock) {
      throw new Error('WhatsApp socket is not initialized yet.');
    }
    const code = await this.sock.requestPairingCode(digits);
    this.pairingCode = code;
    return code;
  }

  createDeliveryForJid(jid: string): DeliveryAdapter {
    return {
      sendText: async (text: string) => {
        await this.safeSend(jid, { text }, text.trim());
      },
      sendVoice: async (buffer: Buffer) => {
        await this.safeSend(
          jid,
          { audio: buffer, mimetype: 'audio/ogg; codecs=opus', ptt: true },
          '__media_voice__'
        );
      },
      sendImage: async (buffer: Buffer, caption?: string) => {
        await this.safeSend(jid, { image: buffer, caption }, '__media_image__');
      },
      sendSticker: async (buffer: Buffer) => {
        await this.safeSend(jid, { sticker: buffer }, '__media_sticker__');
      },
      sendDocument: async (buffer: Buffer, fileName: string, caption?: string, mimeType = 'application/pdf') => {
        await this.safeSend(
          jid,
          { document: buffer, mimetype: mimeType, fileName, caption },
          '__media_doc__'
        );
      },
      setPresence: async (mode) => {
        try {
          await this.sock?.sendPresenceUpdate(mode, jid);
        } catch {
          // non-fatal
        }
      },
    };
  }

  private async connect(): Promise<void> {
    if (this.stopped || this.isConnecting) return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.isConnecting = true;
    const epoch = ++this.connectEpoch;
    this.status = 'connecting';
    this.lastError = null;

    const oldSock = this.sock;
    this.sock = null;
    this.teardownSocket(oldSock);

    try {
      const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
      const { version } = await fetchLatestBaileysVersion();
      if (epoch !== this.connectEpoch || this.stopped) {
        this.isConnecting = false;
        return;
      }

      const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        browser: Browsers.windows('Chrome'),
        syncFullHistory: false,
        markOnlineOnConnect: false,
      });

      this.sock = sock;

      sock.ev.on('creds.update', async () => {
        if (epoch !== this.connectEpoch || this.sock !== sock) return;
        await saveCreds();
      });

      sock.ev.on('connection.update', async (update) => {
        if (epoch !== this.connectEpoch || this.sock !== sock) return;
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          this.status = 'qr';
          this.isConnecting = false;
          this.qrDataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2 });
        }

        if (connection === 'open') {
          this.status = 'open';
          this.isConnecting = false;
          this.qrDataUrl = null;
          this.pairingCode = null;
          this.reconnectAttempt = 0;
          this.lastError = null;
          if (sock.user?.id) {
            this.ownerJid = jidNormalizedUser(sock.user.id);
          }
          const rawUser = sock.user as unknown as { lid?: string };
          if (rawUser?.lid) {
            this.ownerLid = jidNormalizedUser(rawUser.lid);
          }
          await this.refreshGroups();
          console.log(`[Baileys] Connected! User: ${this.ownerJid} | Groups cached: ${this.groupsCache.length} | Target: ${getConfig().baileysTargetJid || 'not set'}`);
        }

        if (connection === 'close') {
          this.isConnecting = false;
          const err = lastDisconnect?.error as Boom | undefined;
          const code = err?.output?.statusCode;
          this.lastError = err?.message || `Disconnected (${code || 'unknown'})`;
          this.status = 'disconnected';
          this.sock = null;
          this.teardownSocket(sock);

          if (code === DisconnectReason.connectionReplaced || code === 440) {
            this.lastError = 'Connection replaced (440) — stopped auto-reconnect to avoid conflict loop. Click Start QR Link if another session was closed.';
            console.warn('[Baileys] Session replaced (440). Stopping reconnect loop.');
            return;
          }

          if (code === DisconnectReason.loggedOut) {
            await fs.rm(AUTH_DIR, { recursive: true, force: true });
            await fs.mkdir(AUTH_DIR, { recursive: true });
            this.ownerJid = null;
            this.ownerLid = null;
            this.qrDataUrl = null;
            if (!this.stopped) this.scheduleReconnect(2000);
            return;
          }

          if (!this.stopped) {
            const delays = [3000, 6000, 12000, 20000, 30000];
            const wait = delays[Math.min(this.reconnectAttempt, delays.length - 1)];
            this.reconnectAttempt++;
            this.scheduleReconnect(wait);
          }
        }
      });

      sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (epoch !== this.connectEpoch || this.sock !== sock) return;
        if (type !== 'notify') return;
        for (const msg of messages) {
          try {
            await this.onIncomingMessage(msg);
          } catch (err) {
            console.error('[Baileys] Error handling message:', err);
          }
        }
      });
    } catch (err) {
      this.isConnecting = false;
      this.status = 'disconnected';
      this.lastError = err instanceof Error ? err.message : String(err);
      if (!this.stopped) {
        this.scheduleReconnect(5000);
      }
    }
  }

  private scheduleReconnect(ms: number): void {
    if (this.reconnectTimer || this.stopped) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect();
    }, ms);
  }

  private async safeSend(
    jid: string,
    payload: Parameters<ReturnType<typeof makeWASocket>['sendMessage']>[1],
    fingerprint: string
  ): Promise<void> {
    if (!this.sock || this.status !== 'open') {
      throw new Error('Baileys WhatsApp is not connected.');
    }
    this.registerFingerprint(fingerprint);
    const sent = await this.sock.sendMessage(jid, payload);
    const sentId = sent?.key?.id;
    if (sentId) {
      this.sentIds.add(sentId);
      this.agent.db.recordSentMessageId(sentId);
    }
  }

  private registerFingerprint(fp: string): void {
    const now = Date.now();
    this.recentOutgoing = this.recentOutgoing.filter((x) => x.expiresAt > now);
    this.recentOutgoing.push({ fingerprint: fp, expiresAt: now + 20_000 });
  }

  private consumeFingerprint(fp: string): boolean {
    const now = Date.now();
    this.recentOutgoing = this.recentOutgoing.filter((x) => x.expiresAt > now);
    const idx = this.recentOutgoing.findIndex((x) => x.fingerprint === fp);
    if (idx === -1) return false;
    this.recentOutgoing.splice(idx, 1);
    return true;
  }

  private isSelfChat(msg: WAMessage): boolean {
    const key = msg.key as unknown as { remoteJid?: string; remoteJidAlt?: string };
    const candidates = [key.remoteJid, key.remoteJidAlt].filter(Boolean).map((j) => jidNormalizedUser(j));
    if (this.ownerJid && candidates.includes(this.ownerJid)) return true;
    if (this.ownerLid && candidates.includes(this.ownerLid)) return true;
    return false;
  }

  private isAllowedChat(msg: WAMessage): boolean {
    const remoteJid = msg.key.remoteJid;
    if (!remoteJid) return false;
    if (remoteJid === 'status@broadcast' || remoteJid.endsWith('@newsletter')) return false;

    const cfg = getConfig();
    if (cfg.baileysTargetJid && remoteJid === cfg.baileysTargetJid) {
      return true;
    }

    const isSelf = this.isSelfChat(msg);
    if (cfg.selfChatOnly) return isSelf;

    const norm = jidNormalizedUser(remoteJid);
    return cfg.allowedJids.some((allowed) => {
      const clean = allowed.includes('@') ? jidNormalizedUser(allowed) : `${allowed.replace(/\D/g, '')}@s.whatsapp.net`;
      return clean === norm;
    });
  }

  private async onIncomingMessage(msg: WAMessage): Promise<void> {
    if (!msg.message) return;
    const msgId = msg.key.id || '';
    if (msgId && (this.sentIds.has(msgId) || this.agent.db.hasSentMessageId(msgId))) {
      return;
    }

    if (!this.isAllowedChat(msg)) return;
    const cfg = getConfig();
    const isDedicatedGroup = Boolean(cfg.baileysTargetJid && msg.key.remoteJid === cfg.baileysTargetJid);
    const isSelf = this.isSelfChat(msg);
    if (!isSelf && !isDedicatedGroup && msg.key.fromMe) return;

    const chatJid = msg.key.remoteJid!.endsWith('@g.us')
      ? msg.key.remoteJid!
      : jidNormalizedUser(msg.key.remoteJid!);
    const unwrapped = unwrapMessage(msg.message);
    if (!unwrapped) return;

    const rawText =
      unwrapped.conversation ||
      unwrapped.extendedTextMessage?.text ||
      unwrapped.imageMessage?.caption ||
      unwrapped.videoMessage?.caption ||
      unwrapped.documentMessage?.caption ||
      '';

    if (msg.key.fromMe) {
      if (rawText && this.consumeFingerprint(rawText.trim())) return;
      if (unwrapped.audioMessage && this.consumeFingerprint('__media_voice__')) return;
      if (unwrapped.imageMessage && this.consumeFingerprint('__media_image__')) return;
      if (unwrapped.stickerMessage && this.consumeFingerprint('__media_sticker__')) return;
      if (unwrapped.documentMessage && this.consumeFingerprint('__media_doc__')) return;
    }

    const quotedText = extractQuotedText(unwrapped);
    let combinedText = rawText.trim();
    if (quotedText) {
      combinedText = `[Replying to message: "${quotedText.slice(0, 500)}"]\n${combinedText}`.trim();
    }

    const mediaParts: MediaPart[] = [];
    let mediaLabel = 'text';
    let flushImmediately = false;

    if (unwrapped.audioMessage) {
      flushImmediately = true;
      mediaLabel = 'audio';
      try {
        const buf = await downloadMediaMessage(msg, 'buffer', {});
        const { text: transcript, engine } = await transcribeAudio(buf, 'ogg');
        combinedText = `[User sent a voice note (${engine})]: "${transcript}"${combinedText ? `\n${combinedText}` : ''}`;
      } catch (err) {
        combinedText = `[User sent a voice note, transcription failed: ${err instanceof Error ? err.message : String(err)}]`;
      }
    }

    if (unwrapped.imageMessage) {
      flushImmediately = true;
      mediaLabel = 'image';
      try {
        const buf = await downloadMediaMessage(msg, 'buffer', {});
        mediaParts.push({
          mimeType: unwrapped.imageMessage.mimetype || 'image/jpeg',
          base64: buf.toString('base64'),
        });
        if (!combinedText) combinedText = '[User sent an image]';
      } catch {
        combinedText = combinedText || '[User sent an image, but download failed]';
      }
    }

    if (unwrapped.stickerMessage) {
      flushImmediately = true;
      mediaLabel = 'sticker';
      try {
        const webpBuf = await downloadMediaMessage(msg, 'buffer', {});
        const pngBuf = await webpStickerToPng(webpBuf);
        mediaParts.push({ mimeType: 'image/png', base64: pngBuf.toString('base64') });
        if (!combinedText) combinedText = '[User sent a sticker]';
      } catch {
        combinedText = combinedText || '[User sent a sticker that could not be decoded/opened]';
      }
    }

    if (unwrapped.documentMessage) {
      flushImmediately = true;
      mediaLabel = 'document';
      const fileName = unwrapped.documentMessage.fileName || `doc_${Date.now()}`;
      const mime = unwrapped.documentMessage.mimetype || '';
      try {
        const buf = await downloadMediaMessage(msg, 'buffer', {});
        const safeName = fileName.replace(/[^a-zA-Z0-9._\u0600-\u06FF -]/g, '_');
        const savedPath = path.join(INBOX_DIR, `${Date.now()}_${safeName}`);
        await fs.writeFile(savedPath, bufferToUint8(buf));

        if (mime === 'application/pdf' || safeName.toLowerCase().endsWith('.pdf')) {
          const pdfText = await extractPdfText(savedPath, 45_000).catch(() => '');
          if (buf.length <= 4 * 1024 * 1024) {
            mediaParts.push({ mimeType: 'application/pdf', base64: buf.toString('base64') });
          }
          combinedText = `[User attached PDF "${fileName}"]\n${pdfText || '(No selectable text extracted; inspect attached PDF visually.)'}\n${combinedText}`.trim();
        } else if (mime.startsWith('text/') || /\.(txt|md|json|csv|ts|js|py|html)$/i.test(safeName)) {
          const textBody = buf.toString('utf8').slice(0, 30_000);
          combinedText = `[User attached file "${fileName}"]\n${textBody}\n${combinedText}`.trim();
        } else {
          combinedText = `[User attached file "${fileName}" saved at ${savedPath}]\n${combinedText}`.trim();
        }
      } catch (err) {
        combinedText = `[User sent document "${fileName}", download failed: ${err instanceof Error ? err.message : String(err)}]`;
      }
    }

    if (!combinedText && mediaParts.length === 0) return;

    try {
      await this.sock?.readMessages([msg.key]);
    } catch {
      // non-fatal
    }

    const existing = this.debounceMap.get(chatJid);
    const now = Date.now();
    if (existing) {
      clearTimeout(existing.timer);
      existing.texts.push(combinedText);
      existing.mediaParts.push(...mediaParts);
      if (mediaLabel !== 'text') existing.mediaLabel = mediaLabel;

      const elapsed = now - existing.firstTs;
      const waitMs = flushImmediately || elapsed > 5500 ? 50 : cfg.debounceMs;
      existing.timer = setTimeout(() => void this.flushDebounce(chatJid), waitMs);
    } else {
      const waitMs = flushImmediately ? 50 : cfg.debounceMs;
      const entry: BufferedTurn = {
        firstTs: now,
        texts: [combinedText],
        mediaParts,
        mediaLabel,
        timer: setTimeout(() => void this.flushDebounce(chatJid), waitMs),
      };
      this.debounceMap.set(chatJid, entry);
    }
  }

  private async flushDebounce(chatJid: string): Promise<void> {
    const entry = this.debounceMap.get(chatJid);
    if (!entry) return;
    this.debounceMap.delete(chatJid);

    const mergedText = entry.texts.filter(Boolean).join('\n');
    const delivery = this.createDeliveryForJid(chatJid);

    await this.agent.handleUserTurn({
      chatJid,
      userText: mergedText,
      mediaParts: entry.mediaParts.length ? entry.mediaParts : undefined,
      mediaTypeLabel: entry.mediaLabel,
      channel: 'whatsapp',
      delivery,
    });
  }
}

function bufferToUint8(b: Buffer): Uint8Array {
  return new Uint8Array(b);
}

function unwrapMessage(message: WAMessage['message']): NonNullable<WAMessage['message']> | null {
  if (!message) return null;
  if (message.ephemeralMessage?.message) return unwrapMessage(message.ephemeralMessage.message);
  if (message.viewOnceMessage?.message) return unwrapMessage(message.viewOnceMessage.message);
  if (message.viewOnceMessageV2?.message) return unwrapMessage(message.viewOnceMessageV2.message);
  return message;
}

function extractQuotedText(msg: NonNullable<WAMessage['message']>): string {
  const ctx =
    msg.extendedTextMessage?.contextInfo ||
    msg.imageMessage?.contextInfo ||
    msg.audioMessage?.contextInfo ||
    msg.documentMessage?.contextInfo;
  const q = ctx?.quotedMessage;
  if (!q) return '';
  return (
    q.conversation ||
    q.extendedTextMessage?.text ||
    q.imageMessage?.caption ||
    q.documentMessage?.fileName ||
    ''
  );
}
