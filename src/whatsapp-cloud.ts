import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { getConfig, INBOX_DIR } from './config.js';
import type { AgentService, DeliveryAdapter } from './agent.js';
import type { MediaPart } from './router.js';
import { transcribeAudio } from './media/stt.js';
import { extractPdfText } from './media/pdf.js';
import { webpStickerToPng } from './media/sticker.js';

const GRAPH_API = 'https://graph.facebook.com/v22.0';

interface BufferedTurn {
  timer: NodeJS.Timeout;
  firstTs: number;
  texts: string[];
  mediaParts: MediaPart[];
  mediaLabel: string;
}

export class WhatsAppCloudBridge {
  private tunnelProc: ChildProcess | null = null;
  private publicUrl: string | null = null;
  private tunnelError: string | null = null;
  private lastInboundAt: number | null = null;
  private lastSenderPhone: string | null = null;
  private processedIds = new Set<string>();
  private debounceMap = new Map<string, BufferedTurn>();

  constructor(private readonly agent: AgentService) {}

  getState() {
    const cfg = getConfig();
    return {
      configured: Boolean(cfg.whatsappToken && cfg.whatsappPhoneNumberId),
      hasOwnerPhone: Boolean(cfg.whatsappOwnerPhone),
      verifyToken: cfg.whatsappVerifyToken,
      publicUrl: this.publicUrl,
      webhookUrl: this.publicUrl ? `${this.publicUrl}/webhook` : null,
      tunnelRunning: Boolean(this.tunnelProc && !this.tunnelProc.killed),
      tunnelError: this.tunnelError,
      lastInboundAt: this.lastInboundAt,
      lastSenderPhone: this.lastSenderPhone,
    };
  }

  getActiveTargetPhone(): string | null {
    const cfg = getConfig();
    return cfg.whatsappOwnerPhone || this.lastSenderPhone || null;
  }

  async startPublicTunnel(port: number): Promise<string> {
    if (this.publicUrl && this.tunnelProc && !this.tunnelProc.killed) {
      return this.publicUrl;
    }
    this.stopPublicTunnel();
    this.tunnelError = null;

    return new Promise<string>((resolve, reject) => {
      const child = spawn('tunnelmole', [String(port)], {
        shell: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      this.tunnelProc = child;

      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.tunnelError = 'Tunnel timed out waiting for HTTPS URL.';
          reject(new Error(this.tunnelError));
        }
      }, 20_000);

      const scan = (chunk: Buffer | string) => {
        const clean = String(chunk).replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '');
        const match = clean.match(/https:\/\/[a-z0-9.-]+\.tunnelmole\.(?:net|com)/i);
        if (match && !settled) {
          settled = true;
          clearTimeout(timer);
          this.publicUrl = match[0];
          console.log(`[WhatsApp Cloud] Public HTTPS webhook tunnel: ${this.publicUrl}/webhook`);
          resolve(this.publicUrl);
        }
      };

      child.stdout?.on('data', scan);
      child.stderr?.on('data', (d) => {
        scan(d);
        const s = String(d).trim();
        if (s && !settled) this.tunnelError = s.slice(0, 200);
      });
      child.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.tunnelError = err.message;
          reject(err);
        }
      });
      child.on('exit', (code) => {
        this.tunnelProc = null;
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.tunnelError = `tunnelmole exited with code ${code}`;
          reject(new Error(this.tunnelError));
        }
      });
    });
  }

  stopPublicTunnel(): void {
    if (this.tunnelProc && !this.tunnelProc.killed) {
      try {
        this.tunnelProc.kill();
      } catch {
        // ignore
      }
    }
    this.tunnelProc = null;
    this.publicUrl = null;
  }

  verifyWebhook(query: URLSearchParams): { ok: boolean; challenge?: string } {
    const cfg = getConfig();
    const mode = query.get('hub.mode');
    const token = query.get('hub.verify_token');
    const challenge = query.get('hub.challenge') || '';
    if (mode === 'subscribe' && token === cfg.whatsappVerifyToken) {
      return { ok: true, challenge };
    }
    return { ok: false };
  }

  async handleWebhookPost(rawBody: Buffer, signatureHeader?: string): Promise<{ ok: boolean; status: number }> {
    const cfg = getConfig();
    if (cfg.whatsappAppSecret) {
      if (!signatureHeader || !this.verifySignature(rawBody, signatureHeader, cfg.whatsappAppSecret)) {
        return { ok: false, status: 403 };
      }
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
    } catch {
      return { ok: false, status: 400 };
    }

    const entries = (payload.entry as Array<Record<string, unknown>>) || [];
    for (const entry of entries) {
      const changes = (entry.changes as Array<Record<string, unknown>>) || [];
      for (const change of changes) {
        const value = (change.value as Record<string, unknown>) || {};
        const messages = (value.messages as Array<Record<string, unknown>>) || [];
        for (const msg of messages) {
          void this.processCloudMessage(msg).catch((err) => {
            console.error('[WhatsApp Cloud] Message processing error:', err);
          });
        }
      }
    }

    return { ok: true, status: 200 };
  }

  private verifySignature(rawBody: Buffer, header: string, appSecret: string): boolean {
    if (!/^sha256=[a-f0-9]{64}$/i.test(header)) return false;
    const expectedHex = crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
    const expected = Buffer.from(`sha256=${expectedHex}`, 'utf8');
    const received = Buffer.from(header.toLowerCase(), 'utf8');
    return expected.length === received.length && crypto.timingSafeEqual(expected, received);
  }

  private async processCloudMessage(msg: Record<string, unknown>): Promise<void> {
    const cfg = getConfig();
    const msgId = String(msg.id || '');
    const fromPhone = String(msg.from || '').replace(/\D/g, '');
    if (!fromPhone) return;

    if (msgId && (this.processedIds.has(msgId) || this.agent.db.hasSentMessageId(msgId))) {
      return;
    }
    if (msgId) {
      this.processedIds.add(msgId);
      this.agent.db.recordSentMessageId(msgId);
    }

    // Strict owner allowlist when configured
    if (cfg.whatsappOwnerPhone && fromPhone !== cfg.whatsappOwnerPhone) {
      console.warn(`[WhatsApp Cloud] Ignored message from unauthorized phone ${fromPhone}`);
      return;
    }

    this.lastInboundAt = Date.now();
    this.lastSenderPhone = fromPhone;
    const chatJid = `cloud:${fromPhone}`;

    // Mark as read immediately
    if (msgId && cfg.whatsappToken && cfg.whatsappPhoneNumberId) {
      void this.markRead(msgId).catch(() => {});
    }

    const msgType = String(msg.type || 'text');
    const mediaParts: MediaPart[] = [];
    let combinedText = '';
    let mediaLabel = 'text';
    let flushImmediately = false;

    if (msgType === 'text') {
      const textObj = msg.text as { body?: string } | undefined;
      combinedText = (textObj?.body || '').trim();
    } else if (msgType === 'audio') {
      flushImmediately = true;
      mediaLabel = 'audio';
      const audioObj = msg.audio as { id?: string } | undefined;
      if (audioObj?.id) {
        try {
          const { buffer } = await this.downloadMedia(audioObj.id);
          const { text: transcript, engine } = await transcribeAudio(buffer, 'ogg');
          combinedText = `[User sent a voice note (${engine})]: "${transcript}"`;
        } catch (err) {
          combinedText = `[User sent a voice note, transcription failed: ${err instanceof Error ? err.message : String(err)}]`;
        }
      }
    } else if (msgType === 'image') {
      flushImmediately = true;
      mediaLabel = 'image';
      const imgObj = msg.image as { id?: string; mime_type?: string; caption?: string } | undefined;
      if (imgObj?.id) {
        try {
          const { buffer, mimeType } = await this.downloadMedia(imgObj.id);
          mediaParts.push({ mimeType: imgObj.mime_type || mimeType || 'image/jpeg', base64: buffer.toString('base64') });
          combinedText = imgObj.caption?.trim() || '[User sent an image]';
        } catch {
          combinedText = imgObj?.caption?.trim() || '[User sent an image, download failed]';
        }
      }
    } else if (msgType === 'sticker') {
      flushImmediately = true;
      mediaLabel = 'sticker';
      const stkObj = msg.sticker as { id?: string } | undefined;
      if (stkObj?.id) {
        try {
          const { buffer } = await this.downloadMedia(stkObj.id);
          const png = await webpStickerToPng(buffer);
          mediaParts.push({ mimeType: 'image/png', base64: png.toString('base64') });
          combinedText = '[User sent a sticker]';
        } catch {
          combinedText = '[User sent a sticker that could not be decoded]';
        }
      }
    } else if (msgType === 'document') {
      flushImmediately = true;
      mediaLabel = 'document';
      const docObj = msg.document as { id?: string; filename?: string; mime_type?: string; caption?: string } | undefined;
      const fileName = docObj?.filename || `doc_${Date.now()}`;
      if (docObj?.id) {
        try {
          const { buffer, mimeType } = await this.downloadMedia(docObj.id);
          const safeName = fileName.replace(/[^a-zA-Z0-9._\u0600-\u06FF -]/g, '_');
          const savedPath = path.join(INBOX_DIR, `${Date.now()}_${safeName}`);
          await fs.writeFile(savedPath, buffer);
          const mime = docObj.mime_type || mimeType || '';

          if (mime === 'application/pdf' || safeName.toLowerCase().endsWith('.pdf')) {
            const pdfText = await extractPdfText(savedPath, 45_000).catch(() => '');
            if (buffer.length <= 4 * 1024 * 1024) {
              mediaParts.push({ mimeType: 'application/pdf', base64: buffer.toString('base64') });
            }
            combinedText = `[User attached PDF "${fileName}"]\n${pdfText || '(Inspect attached PDF visually.)'}\n${docObj.caption || ''}`.trim();
          } else if (mime.startsWith('text/') || /\.(txt|md|json|csv|ts|js|py|html)$/i.test(safeName)) {
            combinedText = `[User attached file "${fileName}"]\n${buffer.toString('utf8').slice(0, 30_000)}\n${docObj.caption || ''}`.trim();
          } else {
            combinedText = `[User attached file "${fileName}" saved at ${savedPath}]\n${docObj.caption || ''}`.trim();
          }
        } catch (err) {
          combinedText = `[User sent document "${fileName}", download failed: ${err instanceof Error ? err.message : String(err)}]`;
        }
      }
    } else if (msgType === 'interactive') {
      const inter = msg.interactive as { button_reply?: { title?: string }; list_reply?: { title?: string } } | undefined;
      combinedText = (inter?.button_reply?.title || inter?.list_reply?.title || '').trim();
    }

    if (!combinedText && mediaParts.length === 0) return;

    const existing = this.debounceMap.get(chatJid);
    const now = Date.now();
    if (existing) {
      clearTimeout(existing.timer);
      existing.texts.push(combinedText);
      existing.mediaParts.push(...mediaParts);
      if (mediaLabel !== 'text') existing.mediaLabel = mediaLabel;
      const waitMs = flushImmediately || now - existing.firstTs > 5500 ? 50 : cfg.debounceMs;
      existing.timer = setTimeout(() => void this.flushDebounce(chatJid, fromPhone), waitMs);
    } else {
      const waitMs = flushImmediately ? 50 : cfg.debounceMs;
      this.debounceMap.set(chatJid, {
        firstTs: now,
        texts: [combinedText],
        mediaParts,
        mediaLabel,
        timer: setTimeout(() => void this.flushDebounce(chatJid, fromPhone), waitMs),
      });
    }
  }

  private async flushDebounce(chatJid: string, phone: string): Promise<void> {
    const entry = this.debounceMap.get(chatJid);
    if (!entry) return;
    this.debounceMap.delete(chatJid);

    const delivery = this.createDeliveryForPhone(phone);
    await this.agent.handleUserTurn({
      chatJid,
      userText: entry.texts.filter(Boolean).join('\n'),
      mediaParts: entry.mediaParts.length ? entry.mediaParts : undefined,
      mediaTypeLabel: entry.mediaLabel,
      channel: 'whatsapp',
      delivery,
    });
  }

  createDeliveryForPhone(toPhone: string): DeliveryAdapter {
    const cleanTo = toPhone.replace(/^cloud:/, '').replace(/\D/g, '');
    return {
      sendText: async (text: string) => {
        await this.callMessagesApi({
          messaging_product: 'whatsapp',
          to: cleanTo,
          type: 'text',
          text: { body: text.slice(0, 4096) },
        });
      },
      sendVoice: async (buffer: Buffer, fileName: string) => {
        const uploadName = fileName.replace(/\.opus$/i, '.ogg');
        const mediaId = await this.uploadMedia(buffer, 'audio/ogg', uploadName);
        await this.callMessagesApi({
          messaging_product: 'whatsapp',
          to: cleanTo,
          type: 'audio',
          audio: { id: mediaId, voice: true },
        });
      },
      sendImage: async (buffer: Buffer, caption?: string, fileName = 'image.png') => {
        const mediaId = await this.uploadMedia(buffer, 'image/png', fileName);
        await this.callMessagesApi({
          messaging_product: 'whatsapp',
          to: cleanTo,
          type: 'image',
          image: caption ? { id: mediaId, caption } : { id: mediaId },
        });
      },
      sendSticker: async (buffer: Buffer, fileName: string) => {
        const mediaId = await this.uploadMedia(buffer, 'image/webp', fileName);
        await this.callMessagesApi({
          messaging_product: 'whatsapp',
          to: cleanTo,
          type: 'sticker',
          sticker: { id: mediaId },
        });
      },
      sendDocument: async (buffer: Buffer, fileName: string, caption?: string, mimeType = 'application/pdf') => {
        const mediaId = await this.uploadMedia(buffer, mimeType, fileName);
        await this.callMessagesApi({
          messaging_product: 'whatsapp',
          to: cleanTo,
          type: 'document',
          document: caption ? { id: mediaId, filename: fileName, caption } : { id: mediaId, filename: fileName },
        });
      },
      setPresence: async () => {
        // Cloud API doesn't expose typing presence; read receipts are sent on arrival
      },
    };
  }

  private async markRead(messageId: string): Promise<void> {
    await this.callMessagesApi({
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    });
  }

  private async callMessagesApi(body: Record<string, unknown>): Promise<void> {
    const cfg = getConfig();
    if (!cfg.whatsappToken || !cfg.whatsappPhoneNumberId) {
      throw new Error('WhatsApp Cloud API credentials are not configured.');
    }
    const res = await fetch(`${GRAPH_API}/${cfg.whatsappPhoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.whatsappToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Meta Cloud API HTTP ${res.status}: ${txt.slice(0, 200)}`);
    }
  }

  private async uploadMedia(buffer: Buffer, mimeType: string, fileName: string): Promise<string> {
    const cfg = getConfig();
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', mimeType);
    form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), fileName);

    const res = await fetch(`${GRAPH_API}/${cfg.whatsappPhoneNumberId}/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.whatsappToken}` },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Meta Media Upload HTTP ${res.status}: ${txt.slice(0, 200)}`);
    }
    const json = (await res.json()) as { id?: string };
    if (!json.id) throw new Error('Meta Media Upload did not return an ID.');
    return json.id;
  }

  private async downloadMedia(mediaId: string): Promise<{ buffer: Buffer; mimeType: string }> {
    const cfg = getConfig();
    const metaRes = await fetch(`${GRAPH_API}/${mediaId}`, {
      headers: { Authorization: `Bearer ${cfg.whatsappToken}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!metaRes.ok) {
      throw new Error(`Meta media lookup HTTP ${metaRes.status}`);
    }
    const meta = (await metaRes.json()) as { url?: string; mime_type?: string };
    if (!meta.url) throw new Error('Missing media download URL.');

    const binRes = await fetch(meta.url, {
      headers: { Authorization: `Bearer ${cfg.whatsappToken}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (!binRes.ok) {
      throw new Error(`Meta media download HTTP ${binRes.status}`);
    }
    const arr = new Uint8Array(await binRes.arrayBuffer());
    return { buffer: Buffer.from(arr), mimeType: meta.mime_type || 'application/octet-stream' };
  }
}
