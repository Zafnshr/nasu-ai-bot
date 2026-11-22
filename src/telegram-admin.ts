import fs from 'node:fs/promises';
import path from 'node:path';
import { getConfig, LECTURES_DIR, updateEnvKeys } from './config.js';
import type { NasuDatabase } from './db.js';
import type { ChatMessage, FreeModelRouter, MediaPart } from './router.js';
import { humanizeText } from './persona.js';
import { transcribeAudio } from './media/stt.js';
import { extractPdfText } from './media/pdf.js';
import { ADMIN_TOOL_DEFINITIONS, executeAdminTool, type AdminUploadState } from './admin-tools.js';
import type { TelegramBridge } from './telegram.js';

interface TgMessage {
  message_id: number;
  from?: { id: number; is_bot?: boolean; username?: string; first_name?: string };
  chat: { id: number; type: string };
  text?: string;
  caption?: string;
  photo?: Array<{ file_id: string }>;
  voice?: { file_id: string };
  audio?: { file_id: string };
  document?: { file_id: string; file_name?: string; mime_type?: string };
}

interface TgUpdate {
  update_id: number;
  message?: TgMessage;
}

export type AdminBotStatus = 'unconfigured' | 'connecting' | 'polling' | 'stopped' | 'error';

export class TelegramAdminBridge {
  private status: AdminBotStatus = 'unconfigured';
  private botUsername: string | null = null;
  private lastError: string | null = null;
  private stopped = true;
  private pollAbort: AbortController | null = null;
  private offset = 0;
  private latestUpload: AdminUploadState | null = null;
  private processedIds = new Set<string>();

  constructor(
    private readonly db: NasuDatabase,
    private readonly router: FreeModelRouter,
    private readonly tg: TelegramBridge
  ) {}

  getState() {
    const cfg = getConfig();
    return {
      configured: Boolean(cfg.telegramAdminBotToken),
      status: this.status,
      botUsername: this.botUsername,
      adminLockedId: cfg.telegramAdminId || null,
      hasPendingUpload: Boolean(this.latestUpload),
      pendingUploadName: this.latestUpload?.fileName || null,
      lastError: this.lastError,
    };
  }

  async start(): Promise<void> {
    const cfg = getConfig();
    if (!cfg.telegramAdminBotToken) {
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
      const me = await this.callJson<{ username?: string }>('getMe');
      this.botUsername = me.username || null;
      this.status = 'polling';
      console.log(`[Telegram Admin] Connected as @${this.botUsername} (Admin Control Active!)`);
      void this.pollLoop();
    } catch (err) {
      this.status = 'error';
      this.lastError = err instanceof Error ? err.message : String(err);
      console.error(`[Telegram Admin] Startup error: ${this.lastError}`);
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
  }

  private async pollLoop(): Promise<void> {
    while (!this.stopped) {
      const cfg = getConfig();
      if (!cfg.telegramAdminBotToken) {
        this.status = 'unconfigured';
        this.stopped = true;
        return;
      }

      this.pollAbort = new AbortController();
      const timeoutTimer = setTimeout(() => this.pollAbort?.abort(), 35_000);

      try {
        const res = await fetch(`https://api.telegram.org/bot${cfg.telegramAdminBotToken}/getUpdates`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ offset: this.offset, timeout: 25, allowed_updates: ['message'] }),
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

        const data = (await res.json()) as { ok: boolean; result?: TgUpdate[] };
        this.status = 'polling';
        this.lastError = null;

        for (const upd of data.result || []) {
          this.offset = Math.max(this.offset, upd.update_id + 1);
          if (upd.message) {
            void this.onMessage(upd.message).catch((err) => {
              console.error('[Telegram Admin] Error:', err);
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

  private async onMessage(msg: TgMessage): Promise<void> {
    if (!msg.from || msg.from.is_bot) return;
    if (msg.chat.type !== 'private') return;

    const dedupeKey = `${msg.chat.id}:${msg.message_id}`;
    if (this.processedIds.has(dedupeKey)) return;
    this.processedIds.add(dedupeKey);

    const cfg = getConfig();
    const senderId = String(msg.from.id);
    const chatId = String(msg.chat.id);

    if (cfg.telegramAdminId && cfg.telegramAdminId !== senderId) {
      console.warn(`[Telegram Admin] Blocked unauthorized admin attempt from ${senderId}`);
      await this.sendText(chatId, 'Access denied. This Admin Bot is locked to the owner.');
      return;
    }
    if (!cfg.telegramAdminId) {
      updateEnvKeys({ TELEGRAM_ADMIN_ID: senderId });
      console.log(`[Telegram Admin] Auto-locked admin owner ID: ${senderId}`);
    }

    const adminJid = `tg-admin:${chatId}`;
    let userText = (msg.text || msg.caption || '').trim();
    const mediaParts: MediaPart[] = [];

    if (userText === '/start') {
      const s = this.db.getStats();
      await this.sendText(
        chatId,
        `NASU AI Admin Panel active.\n\nJust talk naturally or drop files:\n• Drop any lecture PDF/file and say what subject/lecture it is\n• Drop a schedule screenshot or type schedule changes (14 groups supported)\n• Say "add rule: ..." to change how NASU AI behaves live\n• Say "set user group" / "allow friends" / "lock to me only"\n• Say "post announcement: ..." or "broadcast: ..."\n\nVault right now: ${s.lectures} lectures, ${s.textbooks} textbooks, ${s.playlists} playlists, ${s.scheduleEntries} schedule entries, ${s.rules} rules, access=${s.accessMode}.`
      );
      return;
    }

    if (userText === '/stats') {
      const s = this.db.getStats();
      await this.sendText(
        chatId,
        `Stats:\n• Users: ${s.users}\n• Messages: ${s.messages}\n• Lectures: ${s.lectures} | Textbooks: ${s.textbooks} (${s.lectureChunks} indexed chunks)\n• Playlists: ${s.playlists}\n• Schedule entries: ${s.scheduleEntries}\n• Active rules: ${s.rules}\n• Announcements: ${s.announcements}\n• Access mode: ${s.accessMode}`
      );
      return;
    }

    if (userText === '/schedule') {
      const entries = this.db.listSchedule();
      const lines = entries.slice(0, 25).map(
        (e) =>
          `• [${e.session_date || e.day_of_week}] ${e.start_time}${e.end_time ? `-${e.end_time}` : ''} | ${e.course} (${e.session_type}) [G:${e.target_groups}]`
      );
      await this.sendText(
        chatId,
        entries.length
          ? `Schedule (${entries.length} total, showing first ${lines.length}):\n\n${lines.join('\n')}`
          : 'No schedule entries saved yet.'
      );
      return;
    }

    if (userText === '/lectures') {
      const list = this.db.listLectures();
      const lines = list.slice(0, 30).map((l) => `• [${l.subject} | ${l.resource_type}] ${l.title} (${l.id})`);
      await this.sendText(
        chatId,
        list.length ? `Lectures & Textbooks (${list.length}):\n\n${lines.join('\n')}` : 'No lectures indexed yet.'
      );
      return;
    }

    if (userText === '/playlists') {
      const pls = this.db.listPlaylists();
      const lines = pls.slice(0, 25).map((p) => `• [${p.subject}] ${p.title} (${p.url})`);
      await this.sendText(
        chatId,
        pls.length ? `Study Playlists (${pls.length}):\n\n${lines.join('\n')}` : 'No playlists saved yet.'
      );
      return;
    }

    if (userText === '/rules') {
      const rules = this.db.listRules(true);
      const lines = rules.map((r) => `• #${r.id}: ${r.rule}`);
      await this.sendText(chatId, rules.length ? `Active Rules (${rules.length}):\n\n${lines.join('\n')}` : 'No custom rules active.');
      return;
    }

    if (userText === '/users') {
      const users = this.db.listUsers(30);
      const lines = users.map(
        (u) => `• ${u.first_name || u.username || u.chat_jid} (${u.chat_jid}) | Group ${u.group_number ?? 'unset'} | ${u.messages_count} msgs`
      );
      await this.sendText(chatId, users.length ? `Registered Users (${users.length}):\n\n${lines.join('\n')}` : 'No users yet.');
      return;
    }

    if (userText.startsWith('/mode')) {
      const arg = userText.replace(/^\/mode\S*/i, '').trim().toLowerCase();
      if (arg === 'open' || arg === 'owner_only') {
        this.db.setSetting('access_mode', arg);
        await this.sendText(chatId, `Access mode updated to: ${arg}`);
      } else {
        const cur = this.db.getSetting('access_mode') || 'owner_only';
        await this.sendText(chatId, `Current access_mode: ${cur}\nSend "/mode open" or "/mode owner_only" to switch.`);
      }
      return;
    }

    await this.callJson('sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {});

    if (msg.voice || msg.audio) {
      const fileId = (msg.voice || msg.audio)!.file_id;
      try {
        const { buffer, filePath } = await this.downloadFile(fileId);
        const ext = path.extname(filePath).replace('.', '') || 'ogg';
        const { text: transcript } = await transcribeAudio(buffer, ext);
        userText = transcript + (userText ? `\n${userText}` : '');
      } catch (err) {
        userText = `[Voice note transcription failed: ${err instanceof Error ? err.message : String(err)}]`;
      }
    }

    if (msg.photo && msg.photo.length > 0) {
      const largest = msg.photo[msg.photo.length - 1];
      try {
        const { buffer } = await this.downloadFile(largest.file_id);
        const part: MediaPart = { mimeType: 'image/jpeg', base64: buffer.toString('base64') };
        mediaParts.push(part);
        const imgName = `upload_${Date.now()}.jpg`;
        const imgPath = path.join(LECTURES_DIR, imgName);
        await fs.writeFile(imgPath, new Uint8Array(buffer));
        this.latestUpload = {
          fileName: imgName,
          filePath: imgPath,
          mimeType: 'image/jpeg',
          extractedText: '',
          mediaPart: part,
          uploadedAt: Date.now(),
        };
        if (!userText) {
          userText = 'Look at this image I uploaded. If it is a class/exam schedule table, extract all entries clearly or save them; if it is lecture slides/notes, summarize/ask what subject & title to index it under.';
        }
      } catch {
        userText = userText || '[Image upload failed]';
      }
    }

    if (msg.document) {
      const fileName = msg.document.file_name || `doc_${Date.now()}`;
      const mime = msg.document.mime_type || '';
      try {
        const { buffer } = await this.downloadFile(msg.document.file_id);
        const safeName = fileName.replace(/[^a-zA-Z0-9._\u0600-\u06FF -]/g, '_');
        const savedPath = path.join(LECTURES_DIR, `${Date.now()}_${safeName}`);
        await fs.writeFile(savedPath, new Uint8Array(buffer));

        let extracted = '';
        if (mime === 'application/pdf' || safeName.toLowerCase().endsWith('.pdf')) {
          extracted = await extractPdfText(savedPath, 120_000).catch(() => '');
          if (buffer.length <= 4 * 1024 * 1024) {
            mediaParts.push({ mimeType: 'application/pdf', base64: buffer.toString('base64') });
          }
        } else if (mime.startsWith('text/') || /\.(txt|md|json|csv|html)$/i.test(safeName)) {
          extracted = buffer.toString('utf8').slice(0, 120_000);
        }

        this.latestUpload = {
          fileName: safeName,
          filePath: savedPath,
          mimeType: mime || 'application/octet-stream',
          extractedText: extracted,
          uploadedAt: Date.now(),
        };

        const preview = extracted ? `\nPreview:\n${extracted.slice(0, 1500)}` : '\n(No selectable text extracted — ask admin or inspect visually.)';
        userText = `${userText ? `${userText}\n` : ''}[ADMIN UPLOADED FILE "${safeName}" (${buffer.length} bytes, ${extracted.length} extracted chars) saved cleanly as latest upload]${preview}`;
      } catch (err) {
        userText = `${userText}\n[File download failed: ${err instanceof Error ? err.message : String(err)}]`;
      }
    }

    if (!userText && mediaParts.length === 0) return;

    this.db.addMessage(adminJid, 'user', userText, 'text');
    const history: ChatMessage[] = this.db.getRecentMessages(adminJid, 8).map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));
    if (mediaParts.length > 0 && history.length > 0) {
      history[history.length - 1] = {
        ...history[history.length - 1],
        media: mediaParts,
      };
    }

    const s = this.db.getStats();
    const systemPrompt = `You are the private Admin Control Assistant for NASU AI.
Match the admin's language seamlessly (English, Egyptian Arabic, MSA, or Franco). Talk concisely and clearly — zero corporate filler.

CURRENT LIVE STATE:
- Lectures indexed: ${s.lectures} | Textbooks: ${s.textbooks} (${s.lectureChunks} chunks)
- Study playlists indexed: ${s.playlists}
- Schedule entries: ${s.scheduleEntries} (14-group aware)
- Active custom rules: ${s.rules}
- Active announcements: ${s.announcements}
- Registered Telegram users: ${s.users}
- Access mode: ${s.accessMode} ("owner_only" = only owner, "open" = anyone can chat with isolated memory)
${this.latestUpload ? `- Pending uploaded file ready to index: "${this.latestUpload.fileName}" (${this.latestUpload.extractedText.length} extracted chars)` : ''}

CAPABILITIES:
- Whenever the admin uploads a PDF/file AND gives a subject & title (in caption or follow-up message), immediately call \`admin_index_lecture\` (with \`use_latest_upload=true\`). If they didn't specify subject/title yet, briefly ask just for the subject & title.
- If the admin sends a timetable screenshot or lists schedule classes/exams (or group room swaps across groups 1-14), parse all dates/days/times/courses/locations/target_groups/group_rooms cleanly and call \`admin_bulk_replace_schedule\` or \`admin_add_schedule_entry\`.
- You can manage playlists (\`admin_add_playlist\`, \`admin_list_playlists\`, \`admin_delete_playlist\`), assign user groups (\`admin_set_user_group\`), add/remove rules (\`admin_add_bot_rule\` / \`admin_delete_bot_rule\`), update settings (\`admin_set_setting\`), or broadcast messages (\`admin_broadcast\` — NEVER set \`confirmed_by_admin=true\` until explicitly approved).`;

    const conversation: ChatMessage[] = history;
    let reply = '';
    try {
      for (let step = 0; step < 8; step++) {
        const res = await this.router.chatWithTools({
          system: systemPrompt,
          messages: conversation,
          tools: ADMIN_TOOL_DEFINITIONS,
        });
        if (res.toolCalls.length === 0) {
          reply = res.text;
          break;
        }
        conversation.push({
          role: 'assistant',
          content: res.text || '',
          toolCalls: res.toolCalls,
        });
        for (const tc of res.toolCalls) {
          let resultStr: string;
          try {
            resultStr = await executeAdminTool(tc.name, tc.arguments, {
              db: this.db,
              tg: this.tg,
              latestUpload: this.latestUpload,
              clearLatestUpload: () => {
                this.latestUpload = null;
              },
            });
          } catch (err) {
            resultStr = JSON.stringify({ error: err instanceof Error ? err.message : String(err) });
          }
          conversation.push({
            role: 'tool',
            toolCallId: tc.id,
            toolName: tc.name,
            content: resultStr.length > 6000 ? `${resultStr.slice(0, 5950)}\n...[truncated]` : resultStr,
          });
        }
      }
      const clean = humanizeText(reply) || 'Done.';
      this.db.addMessage(adminJid, 'assistant', clean, 'text');
      await this.sendText(chatId, clean);
    } catch (err) {
      await this.sendText(chatId, `Admin error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private async sendText(chatId: string, text: string): Promise<void> {
    await this.callJson('sendMessage', { chat_id: chatId, text: text.slice(0, 4096) });
  }

  private async callJson<T = unknown>(method: string, body?: Record<string, unknown>): Promise<T> {
    const cfg = getConfig();
    if (!cfg.telegramAdminBotToken) throw new Error('TELEGRAM_ADMIN_BOT_TOKEN is not configured.');
    const res = await fetch(`https://api.telegram.org/bot${cfg.telegramAdminBotToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: AbortSignal.timeout(20_000),
    });
    const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!res.ok || !json.ok) {
      throw new Error(`Telegram Admin ${method} failed (${res.status}): ${json.description || 'Unknown error'}`);
    }
    return json.result as T;
  }

  private async downloadFile(fileId: string): Promise<{ buffer: Buffer; filePath: string }> {
    const cfg = getConfig();
    const info = await this.callJson<{ file_path?: string }>('getFile', { file_id: fileId });
    if (!info.file_path) throw new Error('Telegram Admin getFile returned no file_path');
    const res = await fetch(`https://api.telegram.org/file/bot${cfg.telegramAdminBotToken}/${info.file_path}`, {
      signal: AbortSignal.timeout(40_000),
    });
    if (!res.ok) throw new Error(`Telegram Admin download HTTP ${res.status}`);
    const arr = new Uint8Array(await res.arrayBuffer());
    return { buffer: Buffer.from(arr), filePath: info.file_path };
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
