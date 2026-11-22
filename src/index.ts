import { getConfig, getProviderSummary } from './config.js';
import { NasuDatabase } from './db.js';
import { FreeModelRouter } from './router.js';
import { AgentService } from './agent.js';
import { SchedulerService } from './scheduler.js';
import { WhatsAppBridge } from './whatsapp.js';
import { WhatsAppCloudBridge } from './whatsapp-cloud.js';
import { TelegramBridge } from './telegram.js';
import { TelegramAdminBridge } from './telegram-admin.js';
import { DashboardServer } from './dashboard.js';

async function main(): Promise<void> {
  const cfg = getConfig();
  const db = new NasuDatabase();
  db.pruneOldSentIds();

  const router = new FreeModelRouter();
  const agent = new AgentService(db, router);
  const scheduler = new SchedulerService(db, agent);
  const wa = new WhatsAppBridge(agent);
  const cloud = new WhatsAppCloudBridge(agent);
  const tg = new TelegramBridge(agent);
  const tgAdmin = new TelegramAdminBridge(db, router, tg);

  agent.setScheduleChangedHandler(() => scheduler.reload());
  scheduler.setDeliveryResolver(
    (jid) => {
      if (jid.startsWith('tg:')) {
        return tg.createDeliveryForChat(jid.slice('tg:'.length));
      }
      if (jid.startsWith('cloud:')) {
        return cloud.createDeliveryForPhone(jid.slice('cloud:'.length));
      }
      return wa.createDeliveryForJid(jid);
    },
    () => {
      const mode = getConfig().waTransport;
      if (mode === 'telegram') {
        const tgTarget = tg.getActiveTargetChatJid();
        if (tgTarget) return tgTarget;
      }
      const cloudPhone = cloud.getActiveTargetPhone();
      if (cloudPhone && mode === 'cloud') {
        return `cloud:${cloudPhone}`;
      }
      return wa.getActiveTargetJid() || tg.getActiveTargetChatJid();
    }
  );

  const dashboard = new DashboardServer(db, agent, scheduler, wa, cloud, tg, tgAdmin);
  const port = await dashboard.start();

  scheduler.reload();
  if (cfg.telegramBotToken) {
    await tg.start();
  }
  if (cfg.telegramAdminBotToken) {
    await tgAdmin.start();
  }
  if (cfg.waTransport === 'baileys') {
    await wa.start();
  }

  const summary = getProviderSummary();
  const transportLabel =
    cfg.waTransport === 'telegram'
      ? 'Telegram Bot (Separate Contact, Long-Polling)'
      : cfg.waTransport === 'cloud'
        ? 'Official Meta Cloud API (Separate Contact)'
        : 'Baileys (Dedicated Group / Custom)';
  console.log('====================================================');
  console.log(`  ${cfg.botName} is LIVE (Blank-Slate Mode)`);
  console.log(`  Control Center: http://localhost:${port}`);
  console.log(`  Messaging Mode: ${transportLabel}`);
  console.log(`  Admin Bot:      ${cfg.telegramAdminBotToken ? 'ACTIVE' : 'Not configured yet (add TELEGRAM_ADMIN_BOT_TOKEN)'}`);
  console.log(`  AI Keys Ready:  ${summary.hasAnyLlm ? 'YES' : 'Add keys in NTFS-locked bot/.env'}`);
  console.log('====================================================');

  const shutdown = async () => {
    console.log('\nShutting down NASU AI...');
    scheduler.stopAll();
    cloud.stopPublicTunnel();
    await tgAdmin.stop();
    await tg.stop();
    await wa.stop();
    await dashboard.stop();
    db.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
