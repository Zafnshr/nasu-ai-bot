import type { Env } from './env.js';
import type { D1NasuDatabase } from './db.js';
import { uint8ToBase64 } from './media.js';

const STRONG_VISION_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-3.5-flash',
  'gemini-3.1-pro-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];

async function downloadDrivePdfBytes(driveId: string): Promise<Uint8Array> {
  const urls = [
    `https://drive.google.com/uc?export=download&id=${driveId}`,
    `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=t`,
  ];
  for (const url of urls) {
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) continue;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
      if (buf.byteLength > 15 * 1024 * 1024) {
        throw new Error(`PDF exceeds 15MB worker limit (${Math.round(buf.byteLength / (1024 * 1024))}MB)`);
      }
      return buf;
    }
    let head = '';
    for (let i = 0; i < Math.min(buf.byteLength, 4096); i++) head += String.fromCharCode(buf[i]);
    const confirmMatch = head.match(/confirm=([0-9A-Za-z_-]+)/) || head.match(/uuid=([0-9A-Za-z_-]+)/);
    if (confirmMatch) {
      const r2 = await fetch(
        `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=${confirmMatch[1]}`,
        { redirect: 'follow' }
      );
      if (r2.ok) {
        const b2 = new Uint8Array(await r2.arrayBuffer());
        if (b2.byteLength >= 4 && b2[0] === 0x25 && b2[1] === 0x50 && b2[2] === 0x44 && b2[3] === 0x46) {
          if (b2.byteLength > 15 * 1024 * 1024) {
            throw new Error(`PDF exceeds 15MB worker limit (${Math.round(b2.byteLength / (1024 * 1024))}MB)`);
          }
          return b2;
        }
      }
    }
  }
  throw new Error('Could not download valid PDF bytes from Google Drive');
}

async function extractPdfSlidesStrongVision(
  pdfBytes: Uint8Array,
  meta: { title: string; subject: string; weekNum: number },
  env: Env
): Promise<{ text: string; model: string }> {
  const keys = [env.GEMINI_API_KEY, env.GEMINI_API_KEY_BACKUP].filter((k): k is string => Boolean(k?.trim()));
  if (!keys.length) throw new Error('No Gemini API key configured');
  const b64 = uint8ToBase64(pdfBytes);
  const prompt = `You are building a complete slide-by-slide medical study knowledge base (NotebookLM quality) for "${meta.title}" (${meta.subject}, Week ${meta.weekNum || 'RS'}).
Extract EVERY slide/page accurately (including every heading, bullet point, equation, number, table, clinical pearl, histology micrograph, and diagram).
Format cleanly:
--- Slide N ---
[All text, bullets, equations, values, and tables on this slide]
[DIAGRAM / PHOTO / GRAPH: Describe every visual diagram, curve axis, shift direction, anatomical label, arrow, or histology finding in complete medical detail.]
Do not summarize away details or invent anything not present in the PDF.`;

  let lastErr = '';
  for (const model of STRONG_VISION_MODELS) {
    for (const key of keys) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    { inline_data: { mime_type: 'application/pdf', data: b64 } },
                    { text: prompt },
                  ],
                },
              ],
              generationConfig: { temperature: 0.1, maxOutputTokens: 16384 },
            }),
          }
        );
        const j = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          error?: { message?: string };
        };
        const outText = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
        if (res.ok && outText.trim().length > 100) {
          return { text: outText.trim(), model };
        }
        lastErr = `${model} (${res.status}): ${(j?.error?.message || '').slice(0, 140)}`;
      } catch (e) {
        lastErr = `${model}: ${e instanceof Error ? e.message : String(e)}`;
      }
    }
  }
  throw new Error(lastErr || 'All strong Gemini vision models failed');
}

export async function indexNextUnindexedRsPdf(
  db: D1NasuDatabase,
  env: Env
): Promise<{ status: 'indexed' | 'none' | 'skipped' | 'error'; title?: string; chunks?: number; model?: string; error?: string }> {
  const [rsFiles, indexedIds] = await Promise.all([db.listModuleDriveFiles('RS'), db.listIndexedLectureIds('rs_df_')]);
  const candidates = rsFiles
    .filter(
      (f) =>
        f.drive_id &&
        !f.drive_id.startsWith('video_only:') &&
        !f.drive_id.startsWith('rs_vid_') &&
        (!f.mime_type || f.mime_type === 'application/pdf') &&
        !/flipped lectures links/i.test(f.subject || '') &&
        !indexedIds.has(`rs_df_${f.id}`)
    )
    .sort((a, b) => {
      const aPhys = /physio/i.test(a.subject) ? 0 : 1;
      const bPhys = /physio/i.test(b.subject) ? 0 : 1;
      if (aPhys !== bPhys) return aPhys - bPhys;
      const wa = a.week_num > 0 ? a.week_num : 99;
      const wb = b.week_num > 0 ? b.week_num : 99;
      return wa - wb || a.id - b.id;
    });

  for (const f of candidates) {
    const skipKey = `lecture_index_fails:${f.id}`;
    const fails = Number((await db.getSetting(skipKey)) || 0);
    if (fails >= 3) continue;
    try {
      const pdfBytes = await downloadDrivePdfBytes(f.drive_id);
      const { text, model } = await extractPdfSlidesStrongVision(
        pdfBytes,
        { title: f.title, subject: f.subject || 'RS', weekNum: f.week_num || 0 },
        env
      );
      const rec = await db.addLectureWithChunks(
        {
          id: `rs_df_${f.id}`,
          subject: f.subject || 'RS',
          lecture_no: f.week_num ? `W${f.week_num}` : '',
          title: f.title,
          file_name: f.title,
          file_path: f.drive_url,
          resource_type: f.kind || 'lecture',
          module_name: 'RS',
        },
        text
      );
      if (fails > 0) await db.setSetting(skipKey, '0').catch(() => {});
      return { status: 'indexed', title: f.title, chunks: rec.chunk_count, model };
    } catch (err) {
      await db.setSetting(skipKey, String(fails + 1)).catch(() => {});
      return { status: 'error', title: f.title, error: err instanceof Error ? err.message : String(err) };
    }
  }
  return { status: 'none' };
}
