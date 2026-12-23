export interface Env {
  DB: D1Database;
  TIMEZONE?: string;
  BOT_NAME?: string;
  OWNER_NAME?: string;
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_OWNER_ID?: string;
  TELEGRAM_ADMIN_BOT_TOKEN?: string;
  TELEGRAM_ADMIN_ID?: string;
  WEBHOOK_SECRET?: string;
  GEMINI_API_KEY?: string;
  GEMINI_API_KEY_BACKUP?: string;
  GROQ_API_KEY?: string;
  NVIDIA_API_KEY?: string;
  OPENCODE_API_KEY?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  FISH_AUDIO_API_KEY?: string;
  CARTESIA_API_KEY?: string;
  VOICETUT_TTS_URL?: string;
  STABLE_HORDE_API_KEY?: string;
  TAVILY_API_KEY?: string;
  SERPER_API_KEY?: string;
  JINA_API_KEY?: string;
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
}
