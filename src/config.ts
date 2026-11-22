import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BOT_ROOT = path.resolve(__dirname, '..');
export const ENV_PATH = path.join(BOT_ROOT, '.env');
export const DATA_DIR = path.join(BOT_ROOT, 'data');
export const TMP_DIR = path.join(BOT_ROOT, 'tmp');
export const MEDIA_DIR = path.join(DATA_DIR, 'media');
export const INBOX_DIR = path.join(DATA_DIR, 'inbox');
export const LECTURES_DIR = path.join(DATA_DIR, 'lectures');
export const CVS_SOURCE_DIR = path.resolve(
  (process.env.CVS_SOURCE_DIR || '').trim() || path.join(BOT_ROOT, '..', '..', 'CVS - Copy')
);
export const AUTH_DIR = path.join(DATA_DIR, 'auth_info');

for (const dir of [DATA_DIR, TMP_DIR, MEDIA_DIR, INBOX_DIR, LECTURES_DIR, AUTH_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

if (fs.existsSync(ENV_PATH)) {
  dotenv.config({ path: ENV_PATH });
}

export interface BotConfig {
  port: number;
  bindHost: string;
  timezone: string;
  botName: string;
  ownerName: string;
  waTransport: 'telegram' | 'cloud' | 'baileys';
  telegramBotToken: string;
  telegramOwnerId: string;
  telegramAdminBotToken: string;
  telegramAdminId: string;
  whatsappToken: string;
  whatsappPhoneNumberId: string;
  whatsappVerifyToken: string;
  whatsappAppSecret: string;
  whatsappOwnerPhone: string;
  baileysTargetJid: string;
  selfChatOnly: boolean;
  allowedJids: string[];
  debounceMs: number;
  // Verified Zero-Card Core LLM & Multimodal Providers (read strictly from NTFS-locked .env)
  geminiApiKey: string;
  geminiApiKeyBackup: string;
  groqApiKey: string;
  nvidiaApiKey: string;
  opencodeApiKey: string;
  cloudflareAccountId: string;
  cloudflareApiToken: string;
  // Voice & Images
  fishAudioApiKey: string;
  cartesiaApiKey: string;
  stableHordeApiKey: string;
  // Search & Reading
  tavilyApiKey: string;
  serperApiKey: string;
  jinaApiKey: string;
}

export interface ProviderSummary {
  telegram: boolean;
  telegramAdmin: boolean;
  gemini: boolean;
  geminiBackup: boolean;
  groq: boolean;
  nvidia: boolean;
  opencode: boolean;
  cloudflare: boolean;
  fishAudio: boolean;
  cartesia: boolean;
  stableHorde: boolean;
  tavily: boolean;
  serper: boolean;
  jina: boolean;
  whatsappCloud: boolean;
  hasAnyLlm: boolean;
}

export function getConfig(): BotConfig {
  const allowedRaw = process.env.ALLOWED_JIDS || '';
  const rawTransport = (process.env.WA_TRANSPORT || 'baileys').trim().toLowerCase();
  const waTransport: BotConfig['waTransport'] =
    rawTransport === 'cloud' ? 'cloud' : rawTransport === 'telegram' ? 'telegram' : 'baileys';
  return {
    port: Number(process.env.PORT || 3847),
    bindHost: (process.env.BIND_HOST || '127.0.0.1').trim() || '127.0.0.1',
    timezone: (process.env.TIMEZONE || 'UTC').trim(),
    botName: (process.env.BOT_NAME || 'NASU AI').trim(),
    ownerName: (process.env.OWNER_NAME || '').trim(),
    waTransport,
    telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
    telegramOwnerId: (process.env.TELEGRAM_OWNER_ID || '').trim(),
    telegramAdminBotToken: (process.env.TELEGRAM_ADMIN_BOT_TOKEN || '').trim(),
    telegramAdminId: (process.env.TELEGRAM_ADMIN_ID || '').trim(),
    whatsappToken: (process.env.WHATSAPP_TOKEN || '').trim(),
    whatsappPhoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim(),
    whatsappVerifyToken: (process.env.WHATSAPP_VERIFY_TOKEN || 'nasu_instinct_verify').trim(),
    whatsappAppSecret: (process.env.WHATSAPP_APP_SECRET || '').trim(),
    whatsappOwnerPhone: (process.env.WHATSAPP_OWNER_PHONE || '').replace(/\D/g, ''),
    baileysTargetJid: (process.env.BAILEYS_TARGET_JID || '').trim(),
    selfChatOnly: String(process.env.SELF_CHAT_ONLY ?? 'false').toLowerCase() === 'true',
    allowedJids: allowedRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    debounceMs: Math.max(500, Number(process.env.DEBOUNCE_MS || 1800)),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiApiKeyBackup: (process.env.GEMINI_API_KEY_BACKUP || '').trim(),
    groqApiKey: (process.env.GROQ_API_KEY || '').trim(),
    nvidiaApiKey: (process.env.NVIDIA_API_KEY || '').trim(),
    opencodeApiKey: (process.env.OPENCODE_API_KEY || '').trim(),
    cloudflareAccountId: (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim(),
    cloudflareApiToken: (process.env.CLOUDFLARE_API_TOKEN || '').trim(),
    fishAudioApiKey: (process.env.FISH_AUDIO_API_KEY || '').trim(),
    cartesiaApiKey: (process.env.CARTESIA_API_KEY || '').trim(),
    stableHordeApiKey: (process.env.STABLE_HORDE_API_KEY || '').trim(),
    tavilyApiKey: (process.env.TAVILY_API_KEY || '').trim(),
    serperApiKey: (process.env.SERPER_API_KEY || '').trim(),
    jinaApiKey: (process.env.JINA_API_KEY || '').trim(),
  };
}

export function getProviderSummary(): ProviderSummary {
  const c = getConfig();
  const telegram = Boolean(c.telegramBotToken);
  const telegramAdmin = Boolean(c.telegramAdminBotToken);
  const gemini = Boolean(c.geminiApiKey);
  const geminiBackup = Boolean(c.geminiApiKeyBackup && c.geminiApiKeyBackup !== c.geminiApiKey);
  const groq = Boolean(c.groqApiKey);
  const nvidia = Boolean(c.nvidiaApiKey);
  const opencode = Boolean(c.opencodeApiKey);
  const cloudflare = Boolean(c.cloudflareAccountId && c.cloudflareApiToken);
  const fishAudio = Boolean(c.fishAudioApiKey);
  const cartesia = Boolean(c.cartesiaApiKey);
  const stableHorde = Boolean(c.stableHordeApiKey);
  const tavily = Boolean(c.tavilyApiKey);
  const serper = Boolean(c.serperApiKey);
  const jina = Boolean(c.jinaApiKey);
  const whatsappCloud = Boolean(c.whatsappToken && c.whatsappPhoneNumberId);
  return {
    telegram,
    telegramAdmin,
    gemini,
    geminiBackup,
    groq,
    nvidia,
    opencode,
    cloudflare,
    fishAudio,
    cartesia,
    stableHorde,
    tavily,
    serper,
    jina,
    whatsappCloud,
    hasAnyLlm: gemini || geminiBackup || groq || nvidia || opencode || cloudflare,
  };
}

// Non-secret runtime settings editable from the local Control Center (secret API keys NEVER allowed here)
export const ALLOWED_WEB_SETTINGS = new Set([
  'PORT',
  'TIMEZONE',
  'BOT_NAME',
  'OWNER_NAME',
  'WA_TRANSPORT',
  'TELEGRAM_OWNER_ID',
  'TELEGRAM_ADMIN_ID',
  'WHATSAPP_PHONE_NUMBER_ID',
  'WHATSAPP_VERIFY_TOKEN',
  'WHATSAPP_OWNER_PHONE',
  'BAILEYS_TARGET_JID',
  'SELF_CHAT_ONLY',
  'ALLOWED_JIDS',
  'DEBOUNCE_MS',
]);

export const ALL_MANAGED_ENV_KEYS = new Set([
  ...ALLOWED_WEB_SETTINGS,
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_ADMIN_BOT_TOKEN',
  'WHATSAPP_TOKEN',
  'WHATSAPP_APP_SECRET',
  'GEMINI_API_KEY',
  'GEMINI_API_KEY_BACKUP',
  'GROQ_API_KEY',
  'NVIDIA_API_KEY',
  'OPENCODE_API_KEY',
  'CLOUDFLARE_ACCOUNT_ID',
  'CLOUDFLARE_API_TOKEN',
  'FISH_AUDIO_API_KEY',
  'CARTESIA_API_KEY',
  'STABLE_HORDE_API_KEY',
  'TAVILY_API_KEY',
  'SERPER_API_KEY',
  'JINA_API_KEY',
]);

export function updateEnvKeys(updates: Record<string, string>, allowedSet: Set<string> = ALL_MANAGED_ENV_KEYS): string[] {
  const updatedKeys: string[] = [];
  const existingLines = fs.existsSync(ENV_PATH)
    ? fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)
    : [];

  const sanitized: Record<string, string> = {};
  for (const [k, rawVal] of Object.entries(updates)) {
    if (!allowedSet.has(k)) continue;
    const cleanVal = String(rawVal ?? '').replace(/[\r\n]/g, '').trim();
    sanitized[k] = cleanVal;
    if (cleanVal) {
      process.env[k] = cleanVal;
    } else {
      delete process.env[k];
    }
    updatedKeys.push(k);
  }

  const seen = new Set<string>();
  const outLines = existingLines.map((line) => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=/);
    if (!m) return line;
    const key = m[1];
    if (Object.prototype.hasOwnProperty.call(sanitized, key)) {
      seen.add(key);
      return `${key}=${sanitized[key]}`;
    }
    return line;
  });

  for (const [k, v] of Object.entries(sanitized)) {
    if (!seen.has(k)) {
      outLines.push(`${k}=${v}`);
    }
  }

  fs.writeFileSync(ENV_PATH, outLines.join('\n').replace(/\n*$/, '\n'), 'utf8');
  return updatedKeys;
}
