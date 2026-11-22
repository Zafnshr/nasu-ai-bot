import fs from 'node:fs/promises';
import path from 'node:path';
import { getConfig, INBOX_DIR, updateEnvKeys } from './config.js';
import { getGroupPair, resolveRoomForGroup } from './db.js';
import type { AgentService, DeliveryAdapter } from './agent.js';
import type { MediaPart } from './router.js';
import { transcribeAudio } from './media/stt.js';
import { extractPdfText } from './media/pdf.js';
import { webpStickerToPng } from './media/sticker.js';

interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  username?: string;
}

interface TelegramPhotoSize {
  file_id: string;
  file_size?: number;
}

interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: { id: number; type: string };
  text?: string;
  caption?: string;
  reply_to_message?: { text?: string; caption?: string };
  voice?: { file_id: string; mime_type?: string };
  audio?: { file_id: string; mime_type?: string; file_name?: string };
  photo?: TelegramPhotoSize[];
  sticker?: { file_id: string; emoji?: string; is_animated?: boolean; is_video?: boolean };
  document?: { file_id: string; file_name?: string; mime_type?: string };
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

interface BufferedTurn {
  timer: NodeJS.Timeout;
  firstTs: number;
  texts: string[];
  mediaParts: MediaPart[];
  mediaLabel: string;
}

export type TgStatus = 'unconfigured' | 'connecting' | 'polling' | 'stopped' | 'error';

export class TelegramBridge {
  private status: TgStatus = 'unconfigured';
  private botUsername: string | null = null;
  private botFirstName: string | null = null;
  private lastChatId: string | null = null;
  private lastInboundAt: number | null = null;
  private lastError: string | null = null;
  private stopped = true;
  private pollAbort: AbortController | null = null;
  private offset = 0;
  private debounceMap = new Map<string, BufferedTurn>();
  private processedIds = new Set<string>();

  constructor(private readonly agent: AgentService) {}

  getState() {
    const cfg = getConfig();
    return {
      configured: Boolean(cfg.telegramBotToken),
      status: this.status,
      botUsername: this.botUsername,
      botFirstName: this.botFirstName,
      ownerLockedId: cfg.telegramOwnerId || null,
      lastChatId: this.lastChatId || cfg.telegramOwnerId || null,
      lastInboundAt: this.lastInboundAt,
      lastError: this.lastError,
    };
  }

  getActiveTargetChatJid(): string | null {
    const cfg = getConfig();
    const id = this.lastChatId || cfg.telegramOwnerId;
    return id ? `tg:${id}` : null;
  }

  async start(): Promise<void> {
    const cfg = getConfig();
    if (!cfg.telegramBotToken) {
      this.status = 'unconfigured';
      return;
    }
    if (!this.stopped && (this.status === 'polling' || this.status === 'connecting')) {
      return;
    }
    this.stopped = false;
    this.status = 'connecting';
    this.lastError = null;

    try {
      const me = await this.callJson<{ username?: string; first_name?: string }>('getMe');
      this.botUsername = me.username || null;
      this.botFirstName = me.first_name || 'NASU AI';
      this.status = 'polling';
      console.log(`[Telegram] Connected as @${this.botUsername} (Separate Contact Ready!)`);
      void this.pollLoop();
    } catch (err) {
      this.status = 'error';
      this.lastError = err instanceof Error ? err.message : String(err);
      console.error(`[Telegram] Startup error: ${this.lastError}`);
      if (!this.stopped) {
        setTimeout(() => {
          if (!this.stopped) void this.start();
        }, 6000);
      }
    }
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.status = 'stopped';
    try {
      this.pollAbort?.abort();
    } catch {
      // ignore
    }
    this.pollAbort = null;
    for (const b of this.debounceMap.values()) clearTimeout(b.timer);
    this.debounceMap.clear();
  }

  private async pollLoop(): Promise<void> {
    while (!this.stopped) {
      const cfg = getConfig();
      if (!cfg.telegramBotToken) {
        this.status = 'unconfigured';
        this.stopped = true;
        return;
      }

      this.pollAbort = new AbortController();
      const timeoutTimer = setTimeout(() => this.pollAbort?.abort(), 35_000);

      try {
        const res = await fetch(`https://api.telegram.org/bot${cfg.telegramBotToken}/getUpdates`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            offset: this.offset,
            timeout: 25,
            allowed_updates: ['message'],
          }),
          signal: this.pollAbort.signal,
        });
        clearTimeout(timeoutTimer);

        if (!res.ok) {
          const txt = await res.text();
          this.lastError = `HTTP ${res.status}: ${txt.slice(0, 140)}`;
          if (res.status === 401 || res.status === 404) {
            this.status = 'error';
            this.stopped = true;
            return;
          }
          await delay(3000);
          continue;
        }

        const data = (await res.json()) as { ok: boolean; result?: TelegramUpdate[] };
        this.status = 'polling';
        this.lastError = null;

        for (const upd of data.result || []) {
          this.offset = Math.max(this.offset, upd.update_id + 1);
          if (upd.message) {
            void this.onIncomingMessage(upd.message).catch((err) => {
              console.error('[Telegram] Message handling error:', err);
            });
          }
        }
      } catch (err) {
        clearTimeout(timeoutTimer);
        if (this.stopped) break;
        const msg = err instanceof Error ? err.message : String(err);
        if (!/aborted/i.test(msg)) {
          this.lastError = msg.slice(0, 140);
          await delay(3000);
        }
      }
    }
  }

  private async onIncomingMessage(msg: TelegramMessage): Promise<void> {
    if (!msg.from || msg.from.is_bot) return;
    if (msg.chat.type !== 'private') return;

    const dedupeKey = `${msg.chat.id}:${msg.message_id}`;
    if (this.processedIds.has(dedupeKey)) return;
    this.processedIds.add(dedupeKey);
    if (this.processedIds.size > 2000) {
      const first = this.processedIds.values().next().value;
      if (first) this.processedIds.delete(first);
    }

    const cfg = getConfig();
    const senderId = String(msg.from.id);
    const chatId = String(msg.chat.id);
    const accessMode = this.agent.db.getSetting('access_mode') || 'owner_only';

    if (accessMode === 'owner_only') {
      if (cfg.telegramOwnerId && cfg.telegramOwnerId !== senderId) {
        console.warn(`[Telegram] Ignored unauthorized user ${senderId} (access_mode=owner_only)`);
        return;
      }
      if (!cfg.telegramOwnerId) {
        updateEnvKeys({ TELEGRAM_OWNER_ID: senderId });
        console.log(`[Telegram] Auto-locked private owner ID: ${senderId} (@${msg.from.username || msg.from.first_name || 'owner'})`);
      }
    }

    this.lastChatId = chatId;
    this.lastInboundAt = Date.now();
    const chatJid = `tg:${chatId}`;
    this.agent.db.touchUser(chatJid, senderId, msg.from.username || '', msg.from.first_name || '');

    const rawCmd = (msg.text || '').trim().split(/\s+/)[0]?.toLowerCase() || '';
    if (
      rawCmd === '/start' ||
      rawCmd === '/group' ||
      rawCmd === '/schedule' ||
      rawCmd === '/lectures' ||
      rawCmd === '/memory' ||
      rawCmd === '/jobs' ||
      rawCmd === '/reset'
    ) {
      const delivery = this.createDeliveryForChat(chatId);
      if (rawCmd === '/start') {
        const customWelcome = this.agent.db.getSetting('welcome_message');
        const grp = this.agent.db.getUserGroup(chatJid);
        await delivery.sendText(
          customWelcome ||
            `Hey — NASU AI is live.${grp ? ` (Group ${grp})` : ''} Talk to me in English, Egyptian Arabic, MSA, or Franco. Ask about your schedule, lecture slides, textbooks, YouTube playlists, MCQ quizzes, voice explanations, or reminders.\n\nUse /group 2 anytime to set your student group (1-14).`
        );
      } else if (rawCmd === '/group') {
        const arg = (msg.text || '').replace(/^\/group\S*/i, '').trim();
        if (!arg) {
          const cur = this.agent.db.getUserGroup(chatJid);
          if (cur) {
            const pair = getGroupPair(cur);
            await delivery.sendText(
              `Your active group is Group ${cur} (usually paired with Group ${pair[0] === cur ? pair[1] : pair[0]}). Send "/group <1-14>" anytime to switch.`
            );
          } else {
            await delivery.sendText('No group set yet. Send "/group 2" (any number 1-14) so I filter your schedule and rooms automatically.');
          }
        } else {
          const parsed = Number(arg.replace(/[^0-9]/g, ''));
          if (!Number.isInteger(parsed) || parsed < 1 || parsed > 14) {
            await delivery.sendText('Please pick a group number between 1 and 14 (e.g. "/group 2").');
          } else {
            this.agent.db.setUserGroup(chatJid, parsed);
            const pair = getGroupPair(parsed);
            await delivery.sendText(
              `Saved! Active group: Group ${parsed} (pair: Groups ${pair[0]} & ${pair[1]}). Your /schedule and study bundles now resolve Group ${parsed} rooms automatically.`
            );
          }
        }
      } else if (rawCmd === '/schedule') {
        const groupNum = this.agent.db.getUserGroup(chatJid);
        const fmtDate = (offsetDays: number) => {
          const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: cfg.timezone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).formatToParts(new Date(Date.now() + offsetDays * 86_400_000));
          const y = parts.find((p) => p.type === 'year')?.value;
          const m = parts.find((p) => p.type === 'month')?.value;
          const d = parts.find((p) => p.type === 'day')?.value;
          return `${y}-${m}-${d}`;
        };
        const todayStr = fmtDate(0);
        const nextWeekStr = fmtDate(7);
        let entries = this.agent.db.listSchedule({
          dateFrom: todayStr,
          dateTo: nextWeekStr,
          groupNumber: groupNum,
        });
        let label = 'Next 7 days';
        if (entries.length === 0) {
          entries = this.agent.db.listSchedule({ groupNumber: groupNum });
          label = 'All scheduled entries';
        }
        if (entries.length === 0) {
          await delivery.sendText('No schedule loaded yet — the Admin can upload or send a schedule anytime.');
        } else {
          const lines = entries.slice(0, 28).map((e) => {
            const room = resolveRoomForGroup(e.location, e.group_rooms_json, groupNum);
            const dateTag = e.session_date ? `${e.session_date} (${e.day_of_week})` : e.day_of_week;
            return `• ${dateTag} ${e.start_time}${e.end_time ? `-${e.end_time}` : ''} — ${e.course} (${e.session_type})${room ? ` @ ${room}` : ''}${e.exam_date && !e.session_date ? ` [Exam: ${e.exam_date}]` : ''}`;
          });
          const grpHeader = groupNum ? ` | Group ${groupNum}` : '';
          await delivery.sendText(`${label}${grpHeader} (${entries.length} entries):\n\n${lines.join('\n')}`);
        }
      } else if (rawCmd === '/lectures') {
        const lecs = this.agent.db.listLectures();
        if (lecs.length === 0) {
          await delivery.sendText('No lectures indexed yet — once added via the Admin Bot, you can search, study, get voice explanations, or download them here.');
        } else {
          const lines = lecs.slice(0, 35).map(
            (l) => `• [${l.subject}${l.resource_type !== 'lecture' ? ` · ${l.resource_type}` : ''}] ${l.lecture_no ? `${l.lecture_no} — ` : ''}${l.title}`
          );
          await delivery.sendText(`Indexed Materials (${lecs.length}, showing ${lines.length}):\n\n${lines.join('\n')}\n\nAsk me about any topic or ask for a specific PDF anytime.`);
        }
      } else if (rawCmd === '/memory') {
        const facts = this.agent.db.listFacts(30, chatJid);
        const callbacks = this.agent.db.listCallbacks(true, chatJid);
        if (facts.length === 0 && callbacks.length === 0) {
          await delivery.sendText('Blank slate right now — 0 saved facts or callbacks.');
        } else {
          const lines = [
            ...facts.map((f) => `• [${f.category}] ${f.fact}`),
            ...callbacks.map((c) => `• [callback: ${c.key}] ${c.detail}`),
          ];
          await delivery.sendText(`What I remember (${facts.length} facts, ${callbacks.length} callbacks):\n\n${lines.join('\n')}`);
        }
      } else if (rawCmd === '/jobs') {
        const jobs = this.agent.db.listJobs(true, chatJid);
        if (jobs.length === 0) {
          await delivery.sendText('No active reminders or scheduled tasks.');
        } else {
          const lines = jobs.map(
            (j) => `• ${j.name} (${j.cron_expr || (j.run_at ? new Date(j.run_at).toLocaleString('en-GB') : 'one-shot')}) [${j.kind}]`
          );
          await delivery.sendText(`Active schedules:\n\n${lines.join('\n')}`);
        }
      } else if (rawCmd === '/reset') {
        this.agent.db.resetAllMemory(chatJid);
        await delivery.sendText('Done — wiped your personal facts, callbacks, chat history, and jobs. Fresh blank slate.');
      }
      return;
    }

    let combinedText = (msg.text || msg.caption || '').trim();
    const quote = (msg.reply_to_message?.text || msg.reply_to_message?.caption || '').trim();
    if (quote) {
      combinedText = `[Replying to: "${quote.slice(0, 500)}"]\n${combinedText}`.trim();
    }

    const mediaParts: MediaPart[] = [];
    let mediaLabel = 'text';
    let flushImmediately = false;

    if (msg.voice || msg.audio) {
      flushImmediately = true;
      mediaLabel = 'audio';
      const audioObj = msg.voice || msg.audio!;
      try {
        const { buffer, filePath } = await this.downloadFile(audioObj.file_id);
        const ext = path.extname(filePath).replace('.', '') || 'ogg';
        const { text: transcript, engine } = await transcribeAudio(buffer, ext);
        combinedText = `[User sent a voice note (${engine})]: "${transcript}"${combinedText ? `\n${combinedText}` : ''}`;
      } catch (err) {
        combinedText = `[User sent a voice note, transcription failed: ${err instanceof Error ? err.message : String(err)}]`;
      }
    }

    if (msg.photo && msg.photo.length > 0) {
      flushImmediately = true;
      mediaLabel = 'image';
      const largest = msg.photo[msg.photo.length - 1];
      try {
        const { buffer } = await this.downloadFile(largest.file_id);
        mediaParts.push({ mimeType: 'image/jpeg', base64: buffer.toString('base64') });
        if (!combinedText) combinedText = '[User sent an image]';
      } catch {
        combinedText = combinedText || '[User sent an image, download failed]';
      }
    }

    if (msg.sticker) {
      flushImmediately = true;
      mediaLabel = 'sticker';
      if (!msg.sticker.is_animated && !msg.sticker.is_video) {
        try {
          const { buffer } = await this.downloadFile(msg.sticker.file_id);
          const png = await webpStickerToPng(buffer);
          mediaParts.push({ mimeType: 'image/png', base64: png.toString('base64') });
          if (!combinedText) combinedText = `[User sent a sticker ${msg.sticker.emoji || ''}]`.trim();
        } catch {
          combinedText = combinedText || `[User sent a sticker ${msg.sticker.emoji || ''}]`.trim();
        }
      } else {
        combinedText = combinedText || `[User sent an animated/video sticker ${msg.sticker.emoji || ''}]`.trim();
      }
    }

    if (msg.document) {
      flushImmediately = true;
      mediaLabel = 'document';
      const fileName = msg.document.file_name || `doc_${Date.now()}`;
      const mime = msg.document.mime_type || '';
      try {
        const { buffer } = await this.downloadFile(msg.document.file_id);
        const safeName = fileName.replace(/[^a-zA-Z0-9._\u0600-\u06FF -]/g, '_');
        const savedPath = path.join(INBOX_DIR, `${Date.now()}_${safeName}`);
        await fs.writeFile(savedPath, new Uint8Array(buffer));

        if (mime === 'application/pdf' || safeName.toLowerCase().endsWith('.pdf')) {
          const pdfText = await extractPdfText(savedPath, 45_000).catch(() => '');
          if (buffer.length <= 4 * 1024 * 1024) {
            mediaParts.push({ mimeType: 'application/pdf', base64: buffer.toString('base64') });
          }
          combinedText = `[User attached PDF "${fileName}"]\n${pdfText || '(Inspect attached PDF visually.)'}\n${combinedText}`.trim();
        } else if (mime.startsWith('text/') || /\.(txt|md|json|csv|ts|js|py|html)$/i.test(safeName)) {
          const bodyText = buffer.toString('utf8').slice(0, 30_000);
          combinedText = `[User attached file "${fileName}"]\n${bodyText}\n${combinedText}`.trim();
        } else {
          combinedText = `[User attached file "${fileName}" saved at ${savedPath}]\n${combinedText}`.trim();
        }
      } catch (err) {
        combinedText = `[User sent file "${fileName}", download failed: ${err instanceof Error ? err.message : String(err)}]`;
      }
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
      existing.timer = setTimeout(() => void this.flushDebounce(chatJid, chatId), waitMs);
    } else {
      const waitMs = flushImmediately ? 50 : cfg.debounceMs;
      this.debounceMap.set(chatJid, {
        firstTs: now,
        texts: [combinedText],
        mediaParts,
        mediaLabel,
        timer: setTimeout(() => void this.flushDebounce(chatJid, chatId), waitMs),
      });
    }
  }

  private async flushDebounce(chatJid: string, chatId: string): Promise<void> {
    const entry = this.debounceMap.get(chatJid);
    if (!entry) return;
    this.debounceMap.delete(chatJid);

    const delivery = this.createDeliveryForChat(chatId);
    await this.agent.handleUserTurn({
      chatJid,
      userText: entry.texts.filter(Boolean).join('\n'),
      mediaParts: entry.mediaParts.length ? entry.mediaParts : undefined,
      mediaTypeLabel: entry.mediaLabel,
      channel: 'telegram',
      delivery,
    });
  }

  async sendBroadcastMessage(rawChatId: string, text: string): Promise<void> {
    const chatId = rawChatId.replace(/^tg:/, '');
    await this.callJson('sendMessage', {
      chat_id: chatId,
      text: text.slice(0, 4096),
    });
  }

  createDeliveryForChat(rawChatId: string): DeliveryAdapter {
    const chatId = rawChatId.replace(/^tg:/, '');
    return {
      sendText: async (text: string) => {
        await this.callJson('sendMessage', {
          chat_id: chatId,
          text: text.slice(0, 4096),
        });
      },
      sendVoice: async (buffer: Buffer, fileName: string) => {
        const cleanName = fileName.endsWith('.opus') || fileName.endsWith('.ogg') ? fileName : `${fileName}.ogg`;
        await this.callMultipart('sendVoice', { chat_id: chatId }, 'voice', buffer, 'audio/ogg', cleanName);
      },
      sendImage: async (buffer: Buffer, caption?: string, fileName = 'image.png') => {
        const fields: Record<string, string> = { chat_id: chatId };
        if (caption) fields.caption = caption.slice(0, 1024);
        await this.callMultipart('sendPhoto', fields, 'photo', buffer, 'image/png', fileName);
      },
      sendSticker: async (buffer: Buffer, fileName = 'sticker.webp') => {
        await this.callMultipart('sendSticker', { chat_id: chatId }, 'sticker', buffer, 'image/webp', fileName);
      },
      sendDocument: async (buffer: Buffer, fileName: string, caption?: string, mimeType = 'application/pdf') => {
        const fields: Record<string, string> = { chat_id: chatId };
        if (caption) fields.caption = caption.slice(0, 1024);
        await this.callMultipart('sendDocument', fields, 'document', buffer, mimeType, fileName);
      },
      setPresence: async (mode) => {
        if (mode === 'paused') return;
        const action = mode === 'recording' ? 'record_voice' : 'typing';
        await this.callJson('sendChatAction', { chat_id: chatId, action }).catch(() => {});
      },
    };
  }

  private async callJson<T = unknown>(method: string, body?: Record<string, unknown>): Promise<T> {
    const cfg = getConfig();
    if (!cfg.telegramBotToken) throw new Error('TELEGRAM_BOT_TOKEN is not configured.');
    const res = await fetch(`https://api.telegram.org/bot${cfg.telegramBotToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: AbortSignal.timeout(20_000),
    });
    const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!res.ok || !json.ok) {
      throw new Error(`Telegram ${method} failed (${res.status}): ${json.description || 'Unknown error'}`);
    }
    return json.result as T;
  }

  private async callMultipart(
    method: string,
    fields: Record<string, string>,
    fileField: string,
    buffer: Buffer,
    mimeType: string,
    fileName: string
  ): Promise<void> {
    const cfg = getConfig();
    if (!cfg.telegramBotToken) throw new Error('TELEGRAM_BOT_TOKEN is not configured.');
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) {
      form.append(k, v);
    }
    form.append(fileField, new Blob([new Uint8Array(buffer)], { type: mimeType }), fileName);

    const res = await fetch(`https://api.telegram.org/bot${cfg.telegramBotToken}/${method}`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(40_000),
    });
    const json = (await res.json()) as { ok: boolean; description?: string };
    if (!res.ok || !json.ok) {
      throw new Error(`Telegram ${method} upload failed (${res.status}): ${json.description || 'Unknown error'}`);
    }
  }

  private async downloadFile(fileId: string): Promise<{ buffer: Buffer; filePath: string }> {
    const cfg = getConfig();
    const info = await this.callJson<{ file_path?: string }>('getFile', { file_id: fileId });
    if (!info.file_path) throw new Error('Telegram getFile returned no file_path');
    const res = await fetch(`https://api.telegram.org/file/bot${cfg.telegramBotToken}/${info.file_path}`, {
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Telegram file download HTTP ${res.status}`);
    const arr = new Uint8Array(await res.arrayBuffer());
    return { buffer: Buffer.from(arr), filePath: info.file_path };
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
