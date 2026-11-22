import { getConfig } from './config.js';
import type { NasuDatabase } from './db.js';
import { buildSystemPrompt, humanizeText, splitIntoWhatsAppBubbles } from './persona.js';
import {
  FreeModelRouter,
  NoConfiguredProviderError,
  type ChatMessage,
  type MediaPart,
} from './router.js';
import { executeTool, TOOL_DEFINITIONS, type OutgoingMediaRecord, type ToolExecutionContext } from './tools.js';

export interface DeliveryAdapter {
  sendText: (text: string) => Promise<void>;
  sendVoice: (buffer: Buffer, fileName: string) => Promise<void>;
  sendImage: (buffer: Buffer, caption?: string, fileName?: string) => Promise<void>;
  sendSticker: (buffer: Buffer, fileName: string) => Promise<void>;
  sendDocument: (buffer: Buffer, fileName: string, caption?: string, mimeType?: string) => Promise<void>;
  setPresence: (mode: 'composing' | 'recording' | 'paused') => Promise<void>;
}

export interface TurnResult {
  bubbles: string[];
  media: OutgoingMediaRecord[];
  provider?: string;
  model?: string;
}

export class AgentService {
  private onScheduleChangedCb: () => void = () => {};

  constructor(
    public readonly db: NasuDatabase,
    public readonly router: FreeModelRouter
  ) {}

  setScheduleChangedHandler(fn: () => void): void {
    this.onScheduleChangedCb = fn;
  }

  async handleUserTurn(opts: {
    chatJid: string;
    userText: string;
    mediaParts?: MediaPart[];
    mediaTypeLabel?: string;
    channel: 'whatsapp' | 'telegram' | 'web';
    delivery: DeliveryAdapter;
    skipStoreUserMessage?: boolean;
  }): Promise<TurnResult> {
    const cfg = getConfig();
    const recordedMedia: OutgoingMediaRecord[] = [];
    const cleanInput = opts.userText.trim();

    if (!opts.skipStoreUserMessage && cleanInput) {
      this.db.addMessage(opts.chatJid, 'user', cleanInput, opts.mediaTypeLabel || 'text');
    }

    const facts = this.db.listFacts(30, opts.chatJid);
    const callbacks = this.db.listCallbacks(true, opts.chatJid);
    const activeJobs = this.db.listJobs(true, opts.chatJid);
    const pendingApproval = this.db.getLatestPendingApproval(opts.chatJid);
    const customRules = this.db.listRules(true).map((r) => r.rule);
    const announcements = this.db.listAnnouncements(true).map((a) => ({ title: a.title, body: a.body }));
    const stats = this.db.getStats();
    const userGroup = this.db.getUserGroup(opts.chatJid);
    const nowTime = new Date().toLocaleString('en-GB', {
      timeZone: cfg.timezone,
      dateStyle: 'full',
      timeStyle: 'short',
    });

    const system = buildSystemPrompt({
      ownerName: cfg.ownerName,
      botName: cfg.botName,
      nowTime,
      timezone: cfg.timezone,
      channel: opts.channel,
      facts,
      callbacks,
      activeJobs,
      pendingApproval,
      customRules,
      announcements,
      lectureCount: stats.lectures,
      textbookCount: stats.textbooks,
      playlistCount: stats.playlists,
      scheduleCount: stats.scheduleEntries,
      userGroup,
    });

    const history = this.db.getRecentMessages(opts.chatJid, 10);
    const conversation: ChatMessage[] = history.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    if (opts.skipStoreUserMessage || conversation.length === 0) {
      conversation.push({
        role: 'user',
        content: cleanInput,
        media: opts.mediaParts,
      });
    } else if (opts.mediaParts && opts.mediaParts.length > 0) {
      for (let i = conversation.length - 1; i >= 0; i--) {
        if (conversation[i].role === 'user') {
          conversation[i].media = opts.mediaParts;
          break;
        }
      }
    }

    const ctx: ToolExecutionContext = {
      chatJid: opts.chatJid,
      db: this.db,
      deliverText: opts.delivery.sendText,
      deliverVoice: opts.delivery.sendVoice,
      deliverImage: opts.delivery.sendImage,
      deliverSticker: opts.delivery.sendSticker,
      deliverDocument: opts.delivery.sendDocument,
      setPresence: opts.delivery.setPresence,
      onScheduleChanged: this.onScheduleChangedCb,
      recordedMedia,
    };

    try {
      await opts.delivery.setPresence('composing');
      let finalResponseText = '';
      let usedProvider = '';
      let usedModel = '';

      for (let step = 0; step < 6; step++) {
        const res = await this.router.chatWithTools({
          system,
          messages: conversation,
          tools: TOOL_DEFINITIONS,
        });
        usedProvider = res.provider;
        usedModel = res.model;

        if (res.toolCalls.length === 0) {
          finalResponseText = res.text;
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
            resultStr = await executeTool(tc.name, tc.arguments, ctx);
          } catch (toolErr) {
            resultStr = JSON.stringify({
              error: toolErr instanceof Error ? toolErr.message : String(toolErr),
            });
          }
          const boundedResult =
            resultStr.length > 6000 ? `${resultStr.slice(0, 5950)}\n...[truncated]` : resultStr;
          conversation.push({
            role: 'tool',
            toolCallId: tc.id,
            toolName: tc.name,
            content: boundedResult,
          });
        }
      }

      const polished = humanizeText(finalResponseText);
      const bubbles = splitIntoWhatsAppBubbles(polished);

      if (bubbles.length > 0) {
        for (let i = 0; i < bubbles.length; i++) {
          if (i > 0) {
            await opts.delivery.setPresence('composing');
            await delay(650 + Math.min(600, bubbles[i].length * 8));
          }
          await opts.delivery.sendText(bubbles[i]);
        }
        this.db.addMessage(opts.chatJid, 'assistant', bubbles.join('\n\n'), recordedMedia.length ? 'mixed' : 'text');
      } else if (recordedMedia.length > 0) {
        this.db.addMessage(
          opts.chatJid,
          'assistant',
          `[Sent ${recordedMedia.map((m) => m.kind).join(', ')}]`,
          recordedMedia[0].kind
        );
      }

      await opts.delivery.setPresence('paused');
      return { bubbles, media: recordedMedia, provider: usedProvider, model: usedModel };
    } catch (err) {
      await opts.delivery.setPresence('paused').catch(() => {});
      if (err instanceof NoConfiguredProviderError) {
        const notice =
          'No active free AI key configured yet. Open http://localhost:3847 and paste at least one free API key (Google AI Studio, Groq, NVIDIA NIM, SambaNova, Cerebras, or OpenRouter).';
        await opts.delivery.sendText(notice);
        return { bubbles: [notice], media: recordedMedia };
      }
      const errMsg = err instanceof Error ? err.message : String(err);
      const safeReply = `Technical issue while generating reply: ${errMsg.slice(0, 180)}`;
      await opts.delivery.sendText(safeReply);
      return { bubbles: [safeReply], media: recordedMedia };
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
