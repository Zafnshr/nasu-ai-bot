import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { getConfig, TMP_DIR } from '../config.js';

const execFileAsync = promisify(execFile);

export async function transcribeAudio(
  audioBuffer: Buffer,
  ext = 'ogg'
): Promise<{ text: string; engine: string }> {
  const cfg = getConfig();
  const safeExt = ext.replace(/[^a-z0-9]/gi, '') || 'ogg';
  const tmpFile = path.join(TMP_DIR, `stt_${randomUUID()}.${safeExt}`);

  await fs.writeFile(tmpFile, audioBuffer);
  try {
    // Tier 1: Groq Whisper (ultra-fast free tier, Egyptian Arabic + English)
    if (cfg.groqApiKey) {
      for (const model of ['whisper-large-v3-turbo', 'whisper-large-v3']) {
        try {
          const form = new FormData();
          const blob = new Blob([new Uint8Array(audioBuffer)], { type: 'audio/ogg' });
          form.append('file', blob, `voice.${safeExt}`);
          form.append('model', model);
          form.append('prompt', 'Egyptian Arabic, Modern Standard Arabic, and English mixed speech.');
          form.append('response_format', 'json');

          const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
            method: 'POST',
            headers: { Authorization: `Bearer ${cfg.groqApiKey}` },
            body: form,
            signal: AbortSignal.timeout(30_000),
          });
          if (res.ok) {
            const j = (await res.json()) as { text?: string };
            if (j.text?.trim()) {
              return { text: j.text.trim(), engine: `groq-${model}` };
            }
          }
        } catch {
          // try next Whisper model
        }
      }
    }

    // Tier 2: Gemini 3.5 Transcribe / Flash-Lite native audio
    if (cfg.geminiApiKey) {
      const mime = safeExt === 'mp3' ? 'audio/mp3' : safeExt === 'wav' ? 'audio/wav' : 'audio/ogg';
      for (const model of ['gemini-3.5-transcribe', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': cfg.geminiApiKey,
              },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      {
                        text: 'Transcribe this voice message accurately verbatim in its original language(s) (Egyptian Arabic, Arabic, or English). Return only the transcript text. If parts are unintelligible, mark [unclear].',
                      },
                      {
                        inlineData: {
                          mimeType: mime,
                          data: audioBuffer.toString('base64'),
                        },
                      },
                    ],
                  },
                ],
              }),
              signal: AbortSignal.timeout(35_000),
            }
          );
          if (res.ok) {
            const j = (await res.json()) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            };
            const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join(' ').trim();
            if (text) return { text, engine: model };
          }
        } catch {
          // try next Gemini audio model
        }
      }
    }

    // Tier 3: 100% Free Unlimited Offline Fallback via local Python faster-whisper
    const pyScript = `
import sys
from faster_whisper import WhisperModel
model = WhisperModel("tiny", device="cpu", compute_type="int8")
segments, _ = model.transcribe(sys.argv[1], vad_filter=True)
print(" ".join(seg.text.strip() for seg in segments).strip())
`.trim();

    const { stdout } = await execFileAsync('python', ['-c', pyScript, tmpFile], {
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      timeout: 120_000,
    });
    const offlineText = stdout.trim();
    if (offlineText) {
      return { text: offlineText, engine: 'local-faster-whisper-tiny' };
    }

    throw new Error('Could not transcribe audio with any configured engine.');
  } finally {
    await fs.unlink(tmpFile).catch(() => {});
  }
}
