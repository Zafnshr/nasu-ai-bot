import { Cron } from 'croner';
import { getConfig } from './config.js';
import type { NasuDatabase } from './db.js';
import type { AgentService, DeliveryAdapter } from './agent.js';

export class SchedulerService {
  private crons = new Map<string, Cron>();
  private timers = new Map<string, NodeJS.Timeout>();
  private running = new Set<string>();
  private getDeliveryForJid: (jid: string) => DeliveryAdapter | null = () => null;
  private getFallbackJid: () => string | null = () => null;

  constructor(
    private readonly db: NasuDatabase,
    private readonly agent: AgentService
  ) {}

  setDeliveryResolver(
    byJid: (jid: string) => DeliveryAdapter | null,
    fallbackJid: () => string | null
  ): void {
    this.getDeliveryForJid = byJid;
    this.getFallbackJid = fallbackJid;
  }

  reload(): void {
    for (const c of this.crons.values()) c.stop();
    this.crons.clear();
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();

    const cfg = getConfig();
    const jobs = this.db.listJobs(true);
    for (const job of jobs) {
      if (job.cron_expr) {
        const cron = new Cron(
          job.cron_expr,
          { timezone: cfg.timezone, protect: true },
          () => {
            void this.executeJob(job.id);
          }
        );
        this.crons.set(job.id, cron);
      } else if (job.run_at) {
        const ms = job.run_at - Date.now();
        if (ms <= -300_000) {
          this.db.markJobRun(job.id, true);
          continue;
        }
        const wait = Math.max(500, ms);
        const timer = setTimeout(() => {
          this.timers.delete(job.id);
          void this.executeJob(job.id);
        }, wait);
        this.timers.set(job.id, timer);
      }
    }
  }

  async executeJob(jobId: string): Promise<void> {
    if (this.running.has(jobId)) return;
    const job = this.db.getJob(jobId);
    if (!job || !job.enabled) return;

    this.running.add(jobId);
    const isOneShot = !job.cron_expr;
    try {
      const jid = job.chat_jid || this.getFallbackJid();
      if (!jid) return;
      const delivery = this.getDeliveryForJid(jid);
      if (!delivery) return;

      let payload: { burstCount?: number; promptOrMessage?: string } = {};
      try {
        payload = JSON.parse(job.payload_json) as { burstCount?: number; promptOrMessage?: string };
      } catch {
        payload = { promptOrMessage: job.name };
      }

      if (job.kind === 'reminder_burst') {
        const count = Math.min(5, Math.max(1, payload.burstCount || 1));
        const baseText = payload.promptOrMessage || job.name;
        for (let i = 0; i < count; i++) {
          const line = count > 1 ? `⏰ ${baseText} (${i + 1}/${count})` : `⏰ ${baseText}`;
          await delivery.sendText(line);
          if (i < count - 1) await new Promise((r) => setTimeout(r, 1500));
        }
      } else {
        const prompt = payload.promptOrMessage || job.name;
        await this.agent.handleUserTurn({
          chatJid: jid,
          userText: `[SCHEDULED TASK TRIGGERED: ${job.name}] Carry out this scheduled instruction naturally as discussed with the user: ${prompt}`,
          channel: jid.startsWith('tg:') ? 'telegram' : 'whatsapp',
          delivery,
          skipStoreUserMessage: true,
        });
      }
    } catch (err) {
      console.error(`[Scheduler] Job ${jobId} error:`, err);
    } finally {
      this.db.markJobRun(jobId, isOneShot);
      this.running.delete(jobId);
    }
  }

  stopAll(): void {
    for (const c of this.crons.values()) c.stop();
    this.crons.clear();
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }
}
