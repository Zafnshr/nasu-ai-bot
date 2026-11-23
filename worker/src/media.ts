import type { Env } from './env.js';

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const EG_UNITS = ['', 'واحد', 'اتنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'تمانية', 'تسعة'];
const EG_TEENS = ['عشرة', 'حداشر', 'اتناشر', 'تلتاشر', 'أربعتاشر', 'خمستاشر', 'ستاشر', 'سبعتاشر', 'تمنتاشر', 'تسعتاشر'];
const EG_TENS = ['', '', 'عشرين', 'تلاتين', 'أربعين', 'خمسين', 'ستين', 'سبعين', 'تمانين', 'تسعين'];
const EG_HUNDREDS = ['', 'مية', 'ميتين', 'تلتمية', 'ربعمية', 'خمسمية', 'ستمية', 'سبعمية', 'تمنمية', 'تسعمية'];

function subThousandEgyptian(n: number): string {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h > 0) parts.push(EG_HUNDREDS[h]);
  if (rem > 0) {
    if (rem < 10) {
      parts.push(EG_UNITS[rem]);
    } else if (rem < 20) {
      parts.push(EG_TEENS[rem - 10]);
    } else {
      const u = rem % 10;
      const t = Math.floor(rem / 10);
      parts.push(u > 0 ? `${EG_UNITS[u]} و${EG_TENS[t]}` : EG_TENS[t]);
    }
  }
  return parts.join(' و');
}

function numberToEgyptianWords(num: number): string {
  const n = Math.trunc(num);
  if (!Number.isFinite(n) || n < 0) return String(num);
  if (n === 0) return 'صفر';
  if (n > 9999) return String(n);
  if (n < 1000) return subThousandEgyptian(n);
  const th = Math.floor(n / 1000);
  const rem = n % 1000;
  const thWord =
    th === 1 ? 'ألف' : th === 2 ? 'ألفين' : th <= 10 ? `${EG_UNITS[th]} تلاف` : `${subThousandEgyptian(th)} ألف`;
  return rem > 0 ? `${thWord} و${subThousandEgyptian(rem)}` : thWord;
}

function prepareArabicSpeechText(text: string): string {
  let out = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if (!/[\u0600-\u06FF]/.test(out)) return out;

  const hourWord = (h: number) => (h === 1 ? 'واحدة' : h === 2 ? 'اتنين' : numberToEgyptianWords(h));

  out = out
    .replace(/\bGroup\s+(\d+)\b/gi, 'جروب $1')
    .replace(/\bHall\s+(\d+)\b/gi, 'هول $1')
    .replace(/\bRoom\s+(\d+)\b/gi, 'روم $1')
    .replace(/\bLab\s+(\d+)\b/gi, 'لاب $1')
    .replace(/\bWeek\s+(\d+)\b/gi, 'ويك $1')
    .replace(/([A-Za-z])-(\d+)/g, '$1 $2')
    .replace(/\s*[—–]\s*/g, '، ');

  out = out.replace(/\b(\d{1,2}):(\d{2})\b(?:\s*(?:am|pm|ص|م))?/gi, (_m, hStr, mStr) => {
    const h = Number(hStr) % 12 || 12;
    const min = Number(mStr);
    if (min === 0) return hourWord(h);
    if (min === 15) return `${hourWord(h)} وربع`;
    if (min === 30) return `${hourWord(h)} ونص`;
    if (min === 45) return `${hourWord((h % 12) + 1)} إلا ربع`;
    return `${hourWord(h)} و${numberToEgyptianWords(min)} دقيقة`;
  });

  out = out.replace(/\b(\d{1,4})\b/g, (_m, dStr) => numberToEgyptianWords(Number(dStr)));
  return out.replace(/\s+/g, ' ').trim();
}

function cleanSpeechText(text: string): string {
  const base = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[*_`~#>\[\]]+/g, '')
    .replace(/\s*<<<SPLIT>>>\s*/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
  return prepareArabicSpeechText(base);
}

export async function transcribeAudioEdge(bytes: Uint8Array, ext: string, env: Env): Promise<{ text: string; engine: string }> {
  const groqKey = (env.GROQ_API_KEY || '').trim();
  if (groqKey) {
    for (const model of ['whisper-large-v3-turbo', 'whisper-large-v3']) {
      try {
        const form = new FormData();
        form.append('file', new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/ogg' }), `voice.${ext || 'ogg'}`);
        form.append('model', model);
        form.append('prompt', 'Egyptian Arabic, Modern Standard Arabic, and English mixed speech.');
        form.append('response_format', 'json');
        const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${groqKey}` },
          body: form,
          signal: AbortSignal.timeout(25_000),
        });
        if (res.ok) {
          const j = (await res.json()) as { text?: string };
          if (j.text?.trim()) return { text: j.text.trim(), engine: `groq-${model}` };
        }
      } catch {
        // try next
      }
    }
  }

  const gemKey = (env.GEMINI_API_KEY || '').trim();
  if (gemKey) {
    const mime = ext === 'mp3' ? 'audio/mp3' : ext === 'wav' ? 'audio/wav' : 'audio/ogg';
    const b64 = uint8ToBase64(bytes);
    for (const model of ['gemini-3.5-transcribe', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': gemKey },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: 'Transcribe this voice message verbatim in its original language (Egyptian Arabic, Arabic, or English). Return only the transcript.' },
                  { inlineData: { mimeType: mime, data: b64 } },
                ],
              },
            ],
          }),
          signal: AbortSignal.timeout(25_000),
        });
        if (res.ok) {
          const j = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
          const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join(' ').trim();
          if (text) return { text, engine: model };
        }
      } catch {
        // try next
      }
    }
  }
  throw new Error('Audio transcription unavailable right now.');
}

export async function synthesizeVoiceEdge(
  opts: { text: string; voice?: string; stylePrompt?: string },
  env: Env
): Promise<{ bytes: Uint8Array; fileName: string; mimeType: string; method: 'sendVoice' | 'sendAudio'; engine: string }> {
  const clean = cleanSpeechText(opts.text);
  if (!clean) throw new Error('Empty voice script.');
  const arabic = /[\u0600-\u06FF]/.test(clean);

  // Tier 1: Fish Audio with clean Egyptian voice ID + normalize: false (native opus -> sendVoice bubble)
  const fishKey = (env.FISH_AUDIO_API_KEY || '').trim();
  if (fishKey) {
    const refs: Array<string | undefined> = arabic
      ? ['73b2c0703c6c4443949ae97092976ce9', 'b4be6cb9d15c4bf49972f3f52f2c6b98']
      : [undefined];
    for (const refId of refs) {
      for (const model of ['s2.1-pro-free', 's1']) {
        try {
          const payload: Record<string, unknown> = {
            text: clean,
            format: 'opus',
            latency: 'balanced',
            normalize: !arabic,
          };
          if (refId) payload.reference_id = refId;
          const res = await fetch('https://api.fish.audio/v1/tts', {
            method: 'POST',
            headers: { Authorization: `Bearer ${fishKey}`, 'Content-Type': 'application/json', model },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(25_000),
          });
          if (res.ok) {
            const arr = new Uint8Array(await res.arrayBuffer());
            if (arr.byteLength > 500) {
              return {
                bytes: arr,
                fileName: 'voice.opus',
                mimeType: 'audio/ogg; codecs=opus',
                method: 'sendVoice',
                engine: `fish-${model}`,
              };
            }
          }
        } catch {
          // try next Fish ref/model
        }
      }
    }
  }

  // Tier 2: Cartesia Sonic Latest (Daniel voice — clean multilingual pronunciation -> sendVoice)
  const cartKey = (env.CARTESIA_API_KEY || '').trim();
  if (cartKey) {
    try {
      const res = await fetch('https://api.cartesia.ai/tts/bytes', {
        method: 'POST',
        headers: { 'X-API-Key': cartKey, 'Cartesia-Version': '2024-11-13', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model_id: 'sonic-latest',
          transcript: clean,
          voice: { mode: 'id', id: '47c38ca4-5f35-497b-b1a3-415245fb35e1' },
          output_format: { container: 'mp3', bit_rate: 128000, sample_rate: 44100 },
        }),
        signal: AbortSignal.timeout(25_000),
      });
      if (res.ok) {
        const arr = new Uint8Array(await res.arrayBuffer());
        if (arr.byteLength > 500) {
          return { bytes: arr, fileName: 'voice.mp3', mimeType: 'audio/mpeg', method: 'sendVoice', engine: 'cartesia-latest' };
        }
      }
    } catch {
      // fall through
    }
  }

  // Tier 3: Gemini Flash TTS — only accept ogg/opus or mp3/mpeg (never send raw PCM as .wav)
  const gemKeys = [(env.GEMINI_API_KEY || '').trim(), (env.GEMINI_API_KEY_BACKUP || '').trim()].filter(Boolean);
  const voiceName = opts.voice?.trim() || (opts.stylePrompt?.toLowerCase().includes('female') ? 'Aoede' : 'Puck');
  for (const gemKey of gemKeys) {
    for (const model of ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview']) {
      try {
        const promptPrefix = opts.stylePrompt?.trim()
          ? `${opts.stylePrompt.trim()}. Speak naturally:\n\n`
          : arabic
            ? 'Speak naturally like a real Egyptian friend sending a casual voice note:\n\n'
            : 'Speak naturally like a real peer friend sending a crisp voice note:\n\n';
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': gemKey },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${promptPrefix}${clean}` }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
            },
          }),
          signal: AbortSignal.timeout(25_000),
        });
        if (!res.ok) continue;
        const j = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
        };
        const inline = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
        if (!inline?.data) continue;
        const raw = base64ToUint8(inline.data);
        const mime = (inline.mimeType || '').toLowerCase();
        if (mime.includes('ogg') || mime.includes('opus')) {
          return { bytes: raw, fileName: 'voice.ogg', mimeType: 'audio/ogg', method: 'sendVoice', engine: model };
        }
        if (mime.includes('mp3') || mime.includes('mpeg')) {
          return { bytes: raw, fileName: 'voice.mp3', mimeType: 'audio/mpeg', method: 'sendAudio', engine: model };
        }
      } catch {
        // next model
      }
    }
  }

  throw new Error('All cloud TTS quotas failed right now.');
}

export async function generateImageEdge(prompt: string, env: Env): Promise<{ bytes: Uint8Array; engine: string }> {
  const cfAcc = (env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const cfTok = (env.CLOUDFLARE_API_TOKEN || '').trim();
  if (cfAcc && cfTok) {
    try {
      const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfAcc}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
        signal: AbortSignal.timeout(25_000),
      });
      if (res.ok) {
        const j = (await res.json()) as { result?: { image?: string } };
        if (j.result?.image) return { bytes: base64ToUint8(j.result.image), engine: 'cloudflare-flux-1-schnell' };
      }
    } catch {
      // fall through
    }
  }

  const hordeKey = (env.STABLE_HORDE_API_KEY || '0000000000').trim();
  const sub = await fetch('https://stablehorde.net/api/v2/generate/async', {
    method: 'POST',
    headers: { apikey: hordeKey, 'Content-Type': 'application/json', 'Client-Agent': 'NASUAI:1.0:edge' },
    body: JSON.stringify({ prompt, params: { width: 512, height: 512, steps: 20, n: 1 }, r2: true }),
    signal: AbortSignal.timeout(12_000),
  });
  if (sub.ok) {
    const s = (await sub.json()) as { id?: string };
    if (s.id) {
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const chk = await fetch(`https://stablehorde.net/api/v2/generate/check/${s.id}`, { headers: { 'Client-Agent': 'NASUAI:1.0:edge' } });
        if (!chk.ok) break;
        const c = (await chk.json()) as { done?: boolean; faulted?: boolean };
        if (c.faulted) break;
        if (c.done) {
          const st = await fetch(`https://stablehorde.net/api/v2/generate/status/${s.id}`, { headers: { 'Client-Agent': 'NASUAI:1.0:edge' } });
          const stJ = (await st.json()) as { generations?: Array<{ img?: string; model?: string }> };
          const img = stJ.generations?.[0]?.img;
          if (img?.startsWith('http')) {
            const ir = await fetch(img);
            if (ir.ok) return { bytes: new Uint8Array(await ir.arrayBuffer()), engine: 'stable-horde' };
          } else if (img) {
            return { bytes: base64ToUint8(img), engine: 'stable-horde' };
          }
          break;
        }
      }
    }
  }
  throw new Error('Image generation timed out across providers.');
}

export async function smartWebSearchEdge(query: string, limit: number, env: Env) {
  const tavily = (env.TAVILY_API_KEY || '').trim();
  if (tavily) {
    try {
      const res = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: tavily, query, max_results: limit, include_answer: true }),
        signal: AbortSignal.timeout(12_000),
      });
      if (res.ok) {
        const j = (await res.json()) as { answer?: string; results?: Array<{ title: string; url: string; content: string }> };
        if (j.results?.length) {
          return { engine: 'tavily', answer: j.answer, results: j.results.map((r) => ({ title: r.title, url: r.url, snippet: r.content.slice(0, 350) })) };
        }
      }
    } catch {
      // fall through
    }
  }

  const serper = (env.SERPER_API_KEY || '').trim();
  if (serper) {
    try {
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: { 'X-API-KEY': serper, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: query, num: limit }),
        signal: AbortSignal.timeout(12_000),
      });
      if (res.ok) {
        const j = (await res.json()) as { organic?: Array<{ title: string; link: string; snippet: string }> };
        if (j.organic?.length) {
          return { engine: 'serper', results: j.organic.slice(0, limit).map((r) => ({ title: r.title, url: r.link, snippet: r.snippet })) };
        }
      }
    } catch {
      // fall through
    }
  }

  const ddg = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1`, { signal: AbortSignal.timeout(10_000) });
  if (ddg.ok) {
    const j = (await ddg.json()) as { AbstractText?: string; AbstractURL?: string; RelatedTopics?: Array<{ Text?: string; FirstURL?: string }> };
    const results = (j.RelatedTopics || [])
      .filter((t) => t.Text && t.FirstURL)
      .slice(0, limit)
      .map((t) => ({ title: t.Text!.slice(0, 80), url: t.FirstURL!, snippet: t.Text! }));
    if (j.AbstractText && j.AbstractURL) results.unshift({ title: query, url: j.AbstractURL, snippet: j.AbstractText });
    return { engine: 'duckduckgo', results };
  }
  return { engine: 'none', results: [] };
}

export async function readWebpageEdge(url: string, env: Env): Promise<string> {
  const clean = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  const jinaKey = (env.JINA_API_KEY || '').trim();
  try {
    const res = await fetch(`https://r.jina.ai/${clean}`, {
      headers: jinaKey ? { Authorization: `Bearer ${jinaKey}` } : {},
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return (await res.text()).slice(0, 6000);
  } catch {
    // fallback direct
  }
  const direct = await fetch(clean, { signal: AbortSignal.timeout(10_000) });
  const raw = await direct.text();
  return raw.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 5000);
}
