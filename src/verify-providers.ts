import { getConfig } from './config.js';
import { NasuDatabase } from './db.js';
import { AgentService, type DeliveryAdapter } from './agent.js';
import { FreeModelRouter } from './router.js';
import { synthesizeVoiceNote } from './media/tts.js';
import { readWebpageMarkdown, smartWebSearch } from './browser.js';
import path from 'node:path';
import { TMP_DIR } from './config.js';

async function check(name: string, fn: () => Promise<string>): Promise<void> {
  try {
    const detail = await fn();
    console.log(`PASS | ${name} | ${detail}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.log(`FAIL | ${name} | ${msg.slice(0, 220)}`);
  }
}

async function run(): Promise<void> {
  const c = getConfig();

  await check('Google AI Studio Primary (x-goog-api-key)', async () => {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.geminiApiKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'Say OK in 1 word.' }] }] }),
      signal: AbortSignal.timeout(15_000),
    });
    const txt = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 140)}`);
    return `HTTP ${res.status}`;
  });

  if (c.geminiApiKeyBackup && c.geminiApiKeyBackup !== c.geminiApiKey) {
    await check('Google AI Studio Backup (x-goog-api-key)', async () => {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.geminiApiKeyBackup },
        body: JSON.stringify({ contents: [{ parts: [{ text: 'Say OK in 1 word.' }] }] }),
        signal: AbortSignal.timeout(15_000),
      });
      const txt = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 140)}`);
      return `HTTP ${res.status}`;
    });
  }

  await check('Groq Chat (qwen/qwen3.8-27b)', async () => {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.groqApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'qwen/qwen3.8-27b', messages: [{ role: 'user', content: 'Say ok' }], max_tokens: 10 }),
      signal: AbortSignal.timeout(15_000),
    });
    const txt = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 140)}`);
    return `HTTP ${res.status}`;
  });

  await check('Groq Orpheus TTS (orpheus-v1-english)', async () => {
    const res = await fetch('https://api.groq.com/openai/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.groqApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'canopylabs/orpheus-v1-english', voice: 'troy', input: 'Testing ok.', response_format: 'wav' }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 140)}`);
    const ab = await res.arrayBuffer();
    return `${ab.byteLength} bytes WAV`;
  });

  await check('NVIDIA NIM (nvidia/nemotron-3.5-lightning-30b-a3b)', async () => {
    const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.nvidiaApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'nvidia/nemotron-3.5-lightning-30b-a3b', messages: [{ role: 'user', content: 'Say ok' }], max_tokens: 16 }),
      signal: AbortSignal.timeout(20_000),
    });
    const txt = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 140)}`);
    return `HTTP ${res.status}`;
  });

  for (const ocModel of ['deepseek-v4.1-flash-free', 'nemotron-3.5-super-vl-free', 'big-pickle']) {
    await check(`OpenCode Zen (${ocModel})`, async () => {
      const res = await fetch('https://opencode.ai/zen/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${c.opencodeApiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: ocModel, messages: [{ role: 'user', content: 'Say ok' }], max_tokens: 8 }),
        signal: AbortSignal.timeout(20_000),
      });
      const txt = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 140)}`);
      return `HTTP ${res.status}`;
    });
  }

  await check('Cloudflare Workers AI LLM (@cf/meta/llama-3.3-70b-instruct-fp8-fast)', async () => {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${c.cloudflareAccountId}/ai/v1/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.cloudflareApiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', messages: [{ role: 'user', content: 'Say ok' }], max_tokens: 8 }),
      signal: AbortSignal.timeout(20_000),
    });
    const txt = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 140)}`);
    return `HTTP ${res.status}`;
  });

  await check('Stable Horde Key Check', async () => {
    const res = await fetch('https://stablehorde.net/api/v2/find_user', {
      headers: { apikey: c.stableHordeApiKey, 'Client-Agent': 'NASUInstinct:1.0:local' },
      signal: AbortSignal.timeout(12_000),
    });
    const txt = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 140)}`);
    const j = JSON.parse(txt) as { username?: string; kudos?: number };
    return `user=${j.username || 'ok'}, kudos=${j.kudos ?? '?'}`;
  });

  await check('Fish Audio (s2.1-pro-free Arabic opus)', async () => {
    const res = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.fishAudioApiKey}`, 'Content-Type': 'application/json', model: 's2.1-pro-free' },
      body: JSON.stringify({ text: 'أهلاً يا صاحبي، كله تمام.', format: 'opus', language: 'ar-EG', latency: 'balanced' }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 140)}`);
    const ab = await res.arrayBuffer();
    return `${ab.byteLength} bytes opus`;
  });

  await check('Cartesia (sonic-3.6 Arabic WAV)', async () => {
    const res = await fetch('https://api.cartesia.ai/tts/bytes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.cartesiaApiKey}`, 'Cartesia-Version': '2026-08-14', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model_id: 'sonic-3.6',
        transcript: 'أهلاً، تجربة الصوت.',
        voice: { mode: 'id', id: '002622d8-19d0-4567-a16a-f99c7397c062' },
        output_format: { container: 'wav', encoding: 'pcm_s16le', sample_rate: 24000 },
        language: 'ar',
      }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 140)}`);
    const ab = await res.arrayBuffer();
    return `${ab.byteLength} bytes WAV`;
  });

  await check('Tavily + Serper + Jina Search/Reader', async () => {
    const t = await smartWebSearch('Node.js LTS release', 2);
    const md = await readWebpageMarkdown('https://example.com', 300);
    const serpRes = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: { 'X-API-KEY': c.serperApiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: 'Node.js LTS', num: 2 }),
      signal: AbortSignal.timeout(12_000),
    });
    const jinaRes = await fetch('https://s.jina.ai/Node.js+LTS', {
      headers: { Authorization: `Bearer ${c.jinaApiKey}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(25_000),
    });
    if (!t.results.length || !md.includes('Example Domain')) throw new Error(`Search=${t.engine} len=${t.results.length}`);
    return `tavily=${t.engine} (${t.results.length}), serper=${serpRes.status}, jinaSearch=${jinaRes.status}, reader=${md.length} chars`;
  });

  await check('Voice Synth Pipeline (.opus PTT)', async () => {
    const v = await synthesizeVoiceNote({ text: 'الحمد لله كله تمام يا سيدي، إنت أخبارك إيه؟', preferEdge: false });
    return `${v.engine}, ${v.buffer.length} bytes, OggS=${v.buffer.subarray(0, 4).toString('ascii')}`;
  });

  await check('Instinct Persona Tone Check ("ازيك عامل ايه")', async () => {
    const toneDbPath = path.join(TMP_DIR, `tone_${Date.now()}.sqlite`);
    const db = new NasuDatabase(toneDbPath);
    const router = new FreeModelRouter();
    const agent = new AgentService(db, router);
    const dummyDelivery: DeliveryAdapter = {
      sendText: async () => {},
      sendVoice: async () => {},
      sendImage: async () => {},
      sendSticker: async () => {},
      sendDocument: async () => {},
      setPresence: async () => {},
    };
    const r = await agent.handleUserTurn({
      chatJid: 'tone-check@local',
      userText: 'ازيك عامل ايه',
      channel: 'whatsapp',
      delivery: dummyDelivery,
      skipStoreUserMessage: true,
    });
    db.close();
    const fs = await import('node:fs/promises');
    await Promise.all([
      fs.unlink(toneDbPath).catch(() => {}),
      fs.unlink(`${toneDbPath}-wal`).catch(() => {}),
      fs.unlink(`${toneDbPath}-shm`).catch(() => {}),
    ]);
    const reply = r.bubbles.join(' | ');
    const bad = /(أهل[اًًا]?\s*بي?ك|أقدر أساعدك|كيف يمكنني مساعدتك|تحت أمرك|يسعدني مساعدتك)/i.test(reply);
    if (bad) throw new Error(`Robotic customer-service phrase leaked: ${reply}`);
    return `[${r.provider}/${r.model}] "${reply}"`;
  });
}

void run();
