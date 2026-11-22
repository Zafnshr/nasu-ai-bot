import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { getConfig, TMP_DIR } from '../config.js';

const execFileAsync = promisify(execFile);

export const GEMINI_VOICES = [
  'Zephyr',
  'Puck',
  'Charon',
  'Kore',
  'Fenrir',
  'Leda',
  'Orus',
  'Aoede',
  'Callirrhoe',
  'Autonoe',
  'Enceladus',
  'Iapetus',
  'Umbriel',
  'Algieba',
  'Despina',
  'Erinome',
  'Algenib',
  'Rasalgethi',
  'Laomedeia',
  'Achernar',
  'Alnilam',
  'Schedar',
  'Gacrux',
  'Pulcherrima',
  'Achird',
  'Zubenelgenubi',
  'Vindemiatrix',
  'Sadachbia',
  'Sadaltager',
  'Sulafat',
] as const;

export const EDGE_VOICES = {
  egyptianMale: 'ar-EG-ShakirNeural',
  egyptianFemale: 'ar-EG-SalmaNeural',
  saudiMale: 'ar-SA-HamedNeural',
  englishWarmMale: 'en-US-AndrewNeural',
  englishFemale: 'en-US-AriaNeural',
} as const;

let cachedFishArabicVoiceId: string | null | undefined = undefined;

export function cleanForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[*_`~#>\[\]]+/g, '')
    .replace(/\s*<<<SPLIT>>>\s*/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

function isFemaleHint(hint?: string): boolean {
  const h = (hint || '').toLowerCase();
  return h.includes('female') || h.includes('salma') || h.includes('kore') || h.includes('aoede') || h.includes('leda') || h.includes('huda') || h.includes('lulwa') || h.includes('autumn');
}

function pickEdgeVoice(text: string, hint?: string): string {
  const h = (hint || '').toLowerCase();
  if (isFemaleHint(hint)) {
    return hasArabic(text) ? EDGE_VOICES.egyptianFemale : EDGE_VOICES.englishFemale;
  }
  if (!hasArabic(text)) {
    return EDGE_VOICES.englishWarmMale;
  }
  if (h.includes('msa') || h.includes('formal')) {
    return EDGE_VOICES.saudiMale;
  }
  return EDGE_VOICES.egyptianMale;
}

function pickGeminiVoice(hint?: string): string {
  if (hint) {
    const found = GEMINI_VOICES.find((v) => v.toLowerCase() === hint.trim().toLowerCase());
    if (found) return found;
  }
  const h = (hint || '').toLowerCase();
  if (h.includes('story') || h.includes('حكاية') || h.includes('drama')) return 'Charon';
  if (h.includes('calm') || h.includes('هادي')) return 'Orus';
  if (h.includes('female')) return 'Aoede';
  return 'Puck';
}

async function resolveFishArabicVoiceId(apiKey: string): Promise<string | null> {
  if (cachedFishArabicVoiceId !== undefined) return cachedFishArabicVoiceId;
  try {
    const res = await fetch('https://api.fish.audio/model?language=ar&page_size=5', {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) {
      const j = (await res.json()) as { items?: Array<{ _id?: string; id?: string }> };
      const firstId = j.items?.[0]?._id || j.items?.[0]?.id || null;
      cachedFishArabicVoiceId = firstId;
      return firstId;
    }
  } catch {
    // ignore lookup error
  }
  cachedFishArabicVoiceId = null;
  return null;
}

async function synthesizeSegmentWav(opts: {
  text: string;
  voice?: string;
  stylePrompt?: string;
  outWavPath: string;
  preferEdge?: boolean;
}): Promise<string> {
  const cfg = getConfig();
  const clean = cleanForSpeech(opts.text);
  if (!clean) throw new Error('Cannot synthesize empty speech text.');

  // Tier 1: Gemini 3.8 / 3.1 / 2.5 Flash TTS (40 RPD combined, x-goog-api-key header)
  const gemKeys = [cfg.geminiApiKey, cfg.geminiApiKeyBackup].filter(
    (k, i, arr) => Boolean(k) && arr.indexOf(k) === i
  );
  if (gemKeys.length > 0 && !opts.preferEdge) {
    const voiceName = pickGeminiVoice(opts.voice);
    const arabic = hasArabic(clean);
    const promptPrefix = opts.stylePrompt?.trim()
      ? `${opts.stylePrompt.trim()}. Speak these lines naturally in ${arabic ? 'spoken Arabic / Egyptian Arabic rhythm' : 'conversational English'} without adding commentary:\n\n`
      : arabic
        ? 'Speak naturally like a real human sending a warm, expressive WhatsApp voice note in spoken Arabic / Egyptian Arabic. Keep natural pauses and pacing:\n\n'
        : 'Speak naturally like a real human sending a warm, expressive WhatsApp voice note in everyday conversational English. Keep natural pauses and pacing:\n\n';

    const geminiTtsModels = [
      'gemini-3.8-flash-tts',
      'gemini-3.8-flash-lite-tts',
      'gemini-3.1-flash-tts-preview',
      'gemini-2.5-flash-preview-tts',
    ];

    for (const gemKey of gemKeys) {
      for (const ttsModel of geminiTtsModels) {
        let tmpIn = '';
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': gemKey,
              },
              body: JSON.stringify({
                contents: [{ parts: [{ text: `${promptPrefix}${clean}` }] }],
                generationConfig: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName },
                    },
                  },
                },
              }),
              signal: AbortSignal.timeout(40_000),
            }
          );

          if (!res.ok) continue;

          const json = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
            }>;
          };
          const inline = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
          if (!inline?.data) continue;

          const mime = (inline.mimeType || '').toLowerCase();
          const rawBytes = Buffer.from(inline.data, 'base64');

          if (mime.includes('wav') || mime.includes('mpeg') || mime.includes('mp3') || mime.includes('ogg')) {
            const ext = mime.includes('mp3') || mime.includes('mpeg') ? 'mp3' : mime.includes('ogg') ? 'ogg' : 'wav';
            tmpIn = path.join(TMP_DIR, `gem_${randomUUID()}.${ext}`);
            await fs.writeFile(tmpIn, rawBytes);
            await execFileAsync('ffmpeg', ['-y', '-i', tmpIn, '-ar', '24000', '-ac', '1', opts.outWavPath]);
          } else {
            const rateMatch = mime.match(/rate=(\d+)/);
            const rate = rateMatch ? rateMatch[1] : '24000';
            tmpIn = path.join(TMP_DIR, `gem_${randomUUID()}.pcm`);
            await fs.writeFile(tmpIn, rawBytes);
            await execFileAsync('ffmpeg', [
              '-y',
              '-f',
              's16le',
              '-ar',
              rate,
              '-ac',
              '1',
              '-i',
              tmpIn,
              opts.outWavPath,
            ]);
          }
          return `${ttsModel}:${voiceName}`;
        } catch {
          // try next Gemini TTS model
        } finally {
          if (tmpIn) await fs.unlink(tmpIn).catch(() => {});
        }
      }
    }
  }

  // Tier 2: Fish Audio s2.1-pro-free ($0 free tier, opus format, Arabic + English)
  if (cfg.fishAudioApiKey && !opts.preferEdge) {
    const tmpOpus = path.join(TMP_DIR, `fish_${randomUUID()}.opus`);
    try {
      const arabic = hasArabic(clean);
      const customRef = opts.voice && /^[a-f0-9]{24,36}$/i.test(opts.voice.trim()) ? opts.voice.trim() : null;
      const arRef = customRef || (arabic ? await resolveFishArabicVoiceId(cfg.fishAudioApiKey) : null);
      const bodyPayload: Record<string, unknown> = {
        text: clean,
        format: 'opus',
        language: arabic ? 'ar-EG' : 'en',
        latency: 'balanced',
        normalize: true,
      };
      if (arRef) bodyPayload.reference_id = arRef;

      const res = await fetch('https://api.fish.audio/v1/tts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.fishAudioApiKey}`,
          'Content-Type': 'application/json',
          model: 's2.1-pro-free',
        },
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(35_000),
      });
      if (res.ok) {
        const arr = new Uint8Array(await res.arrayBuffer());
        if (arr.byteLength > 500) {
          await fs.writeFile(tmpOpus, arr);
          await execFileAsync('ffmpeg', ['-y', '-i', tmpOpus, '-ar', '24000', '-ac', '1', opts.outWavPath]);
          return 'fish-audio:s2.1-pro-free';
        }
      }
    } catch {
      // fall through
    } finally {
      await fs.unlink(tmpOpus).catch(() => {});
    }
  }

  // Tier 3: Cartesia Sonic 3.6 / 3 (API 2026-08-14, Bearer auth, Arabic Huda voice)
  if (cfg.cartesiaApiKey && !opts.preferEdge) {
    const tmpWav = path.join(TMP_DIR, `cart_${randomUUID()}.wav`);
    const arabic = hasArabic(clean);
    const voiceId = arabic ? '002622d8-19d0-4567-a16a-f99c7397c062' : 'a0e99841-438c-4a64-b679-ae501e7d6091';
    for (const modelId of ['sonic-3.6', 'sonic-3']) {
      try {
        const res = await fetch('https://api.cartesia.ai/tts/bytes', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.cartesiaApiKey}`,
            'Cartesia-Version': '2026-08-14',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model_id: modelId,
            transcript: clean,
            voice: { mode: 'id', id: voiceId },
            output_format: { container: 'wav', encoding: 'pcm_s16le', sample_rate: 24000 },
            language: arabic ? 'ar' : 'en',
          }),
          signal: AbortSignal.timeout(30_000),
        });
        if (res.ok) {
          const arr = new Uint8Array(await res.arrayBuffer());
          if (arr.byteLength > 500) {
            await fs.writeFile(tmpWav, arr);
            await execFileAsync('ffmpeg', ['-y', '-i', tmpWav, '-ar', '24000', '-ac', '1', opts.outWavPath]);
            await fs.unlink(tmpWav).catch(() => {});
            return `cartesia:${modelId}`;
          }
        }
      } catch {
        // try next Cartesia model
      } finally {
        await fs.unlink(tmpWav).catch(() => {});
      }
    }
  }

  // Tier 4: Groq Canopy Labs Orpheus TTS (100 RPD free, max 200 chars/request)
  if (cfg.groqApiKey && !opts.preferEdge && clean.length <= 195) {
    const tmpWav = path.join(TMP_DIR, `orpheus_${randomUUID()}.wav`);
    const arabic = hasArabic(clean);
    const fem = isFemaleHint(opts.voice || opts.stylePrompt);
    const model = arabic ? 'canopylabs/orpheus-arabic-saudi' : 'canopylabs/orpheus-v1-english';
    const voice = arabic ? (fem ? 'lulwa' : 'abdullah') : (fem ? 'autumn' : 'troy');
    try {
      const res = await fetch('https://api.groq.com/openai/v1/audio/speech', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.groqApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          voice,
          input: clean,
          response_format: 'wav',
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (res.ok) {
        const arr = new Uint8Array(await res.arrayBuffer());
        if (arr.byteLength > 500) {
          await fs.writeFile(tmpWav, arr);
          await execFileAsync('ffmpeg', ['-y', '-i', tmpWav, '-ar', '24000', '-ac', '1', opts.outWavPath]);
          return `groq-orpheus:${voice}`;
        }
      }
    } catch {
      // fall through
    } finally {
      await fs.unlink(tmpWav).catch(() => {});
    }
  }

  // Tier 5: 100% Free Unlimited Microsoft Edge Neural Voices (with fallback voice retry)
  const primaryEdgeVoice = pickEdgeVoice(clean, opts.voice || opts.stylePrompt);
  const backupEdgeVoice = hasArabic(clean) ? EDGE_VOICES.saudiMale : EDGE_VOICES.englishFemale;
  const edgeCandidates = Array.from(new Set([primaryEdgeVoice, backupEdgeVoice]));
  const tmpMp3 = path.join(TMP_DIR, `edge_${randomUUID()}.mp3`);
  let lastEdgeErr: unknown;
  try {
    for (const candidateVoice of edgeCandidates) {
      try {
        await execFileAsync(
          'python',
          ['-m', 'edge_tts', '--voice', candidateVoice, '--text', clean, '--write-media', tmpMp3],
          { env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, timeout: 45_000 }
        );
        await execFileAsync('ffmpeg', ['-y', '-i', tmpMp3, '-ar', '24000', '-ac', '1', opts.outWavPath]);
        return `edge-tts:${candidateVoice}`;
      } catch (err) {
        lastEdgeErr = err;
      }
    }
    throw lastEdgeErr;
  } finally {
    await fs.unlink(tmpMp3).catch(() => {});
  }
}

export async function synthesizeVoiceNote(opts: {
  text: string;
  voice?: string;
  stylePrompt?: string;
  preferEdge?: boolean;
}): Promise<{ buffer: Buffer; engine: string }> {
  const id = randomUUID();
  const wavPath = path.join(TMP_DIR, `voice_${id}.wav`);
  const opusPath = path.join(TMP_DIR, `voice_${id}.opus`);

  try {
    const engine = await synthesizeSegmentWav({
      text: opts.text,
      voice: opts.voice,
      stylePrompt: opts.stylePrompt,
      outWavPath: wavPath,
      preferEdge: opts.preferEdge,
    });
    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      wavPath,
      '-c:a',
      'libopus',
      '-ar',
      '48000',
      '-ac',
      '1',
      '-b:a',
      '32k',
      '-vbr',
      'on',
      '-application',
      'voip',
      '-f',
      'ogg',
      opusPath,
    ]);
    const buffer = await fs.readFile(opusPath);
    return { buffer, engine };
  } finally {
    await Promise.all([fs.unlink(wavPath).catch(() => {}), fs.unlink(opusPath).catch(() => {})]);
  }
}

export interface MultiVoiceSegment {
  speaker: string;
  voice?: string;
  stylePrompt?: string;
  text: string;
}

export async function synthesizeMultiVoiceNote(
  segments: MultiVoiceSegment[],
  preferEdge = false
): Promise<{ buffer: Buffer; engines: string[] }> {
  if (segments.length === 0) throw new Error('At least one voice segment is required.');

  const batchId = randomUUID();
  const tempFiles: string[] = [];
  const engines: string[] = [];
  const silencePath = path.join(TMP_DIR, `sil_${batchId}.wav`);
  const concatListPath = path.join(TMP_DIR, `concat_${batchId}.txt`);
  const outOpusPath = path.join(TMP_DIR, `multi_${batchId}.opus`);
  tempFiles.push(silencePath, concatListPath, outOpusPath);

  try {
    await execFileAsync('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=24000:cl=mono',
      '-t',
      '0.25',
      silencePath,
    ]);

    const concatEntries: string[] = [];
    const fallbackEdgeCycle = [EDGE_VOICES.egyptianMale, EDGE_VOICES.egyptianFemale, EDGE_VOICES.saudiMale];

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const segWav = path.join(TMP_DIR, `seg_${batchId}_${i}.wav`);
      tempFiles.push(segWav);

      const defaultVoice =
        seg.voice || (preferEdge ? fallbackEdgeCycle[i % fallbackEdgeCycle.length] : GEMINI_VOICES[i % GEMINI_VOICES.length]);
      const engine = await synthesizeSegmentWav({
        text: seg.text,
        voice: defaultVoice,
        stylePrompt: seg.stylePrompt,
        outWavPath: segWav,
        preferEdge,
      });
      engines.push(engine);

      const safeWav = segWav.replace(/'/g, "'\\''");
      concatEntries.push(`file '${safeWav}'`);
      if (i < segments.length - 1) {
        concatEntries.push(`file '${silencePath.replace(/'/g, "'\\''")}'`);
      }
    }

    await fs.writeFile(concatListPath, concatEntries.join('\n'), 'utf8');
    await execFileAsync('ffmpeg', [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-c:a',
      'libopus',
      '-ar',
      '48000',
      '-ac',
      '1',
      '-b:a',
      '32k',
      '-vbr',
      'on',
      '-application',
      'voip',
      '-f',
      'ogg',
      outOpusPath,
    ]);

    const buffer = await fs.readFile(outOpusPath);
    return { buffer, engines };
  } finally {
    await Promise.all(tempFiles.map((f) => fs.unlink(f).catch(() => {})));
  }
}
