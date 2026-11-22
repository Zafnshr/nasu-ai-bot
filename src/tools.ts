import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { NasuDatabase } from './db.js';
import type { ToolDefinition } from './router.js';
import { CVS_SOURCE_DIR, getConfig, LECTURES_DIR, MEDIA_DIR } from './config.js';
import { getGroupPair, normalizeDayName, resolveRoomForGroup } from './db.js';
import { auditWebsite, readWebpageMarkdown, renderHtmlToPng, smartWebSearch } from './browser.js';
import { synthesizeMultiVoiceNote, synthesizeVoiceNote } from './media/tts.js';
import { createStyledPdf } from './media/pdf.js';
import { imageToWhatsAppSticker } from './media/sticker.js';

export interface OutgoingMediaRecord {
  kind: 'voice' | 'image' | 'sticker' | 'pdf' | 'file';
  filePath: string;
  fileName: string;
  urlPath: string;
  caption?: string;
}

export interface ToolExecutionContext {
  chatJid: string;
  db: NasuDatabase;
  deliverText: (text: string) => Promise<void>;
  deliverVoice: (buffer: Buffer, fileName: string) => Promise<void>;
  deliverImage: (buffer: Buffer, caption?: string, fileName?: string) => Promise<void>;
  deliverSticker: (buffer: Buffer, fileName: string) => Promise<void>;
  deliverDocument: (buffer: Buffer, fileName: string, caption?: string, mimeType?: string) => Promise<void>;
  setPresence: (mode: 'composing' | 'recording' | 'paused') => Promise<void>;
  onScheduleChanged: () => void;
  recordedMedia: OutgoingMediaRecord[];
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'set_my_group',
    description: 'Save or update the student group number (1-14) for this user so /schedule and study bundles filter sessions and exact rooms automatically.',
    parameters: {
      type: 'object',
      properties: {
        group_number: { type: 'number', description: 'Student group number from 1 to 14' },
      },
      required: ['group_number'],
    },
  },
  {
    name: 'get_schedule',
    description: 'Read the structured 14-group CVS class schedule, SGDs, labs, advisory rooms, flipped lectures, and exams with exact group filtering.',
    parameters: {
      type: 'object',
      properties: {
        day: { type: 'string', description: '"today", "tomorrow", "this_week", "upcoming", "exams", "all", YYYY-MM-DD date, or weekday name (Sunday..Saturday / الأحد..السبت)' },
        course: { type: 'string', description: 'Optional course/subject/topic filter' },
        group_number: { type: 'number', description: 'Optional group 1-14 (defaults to saved student group)' },
        week: { type: 'string', description: 'Optional week label e.g. "Week 10"' },
      },
    },
  },
  {
    name: 'list_lectures',
    description: 'List indexed university lectures, practicals, guides, and textbook refs stored in the NASU Knowledge Vault.',
    parameters: {
      type: 'object',
      properties: {
        subject: { type: 'string', description: 'Optional subject filter' },
        resource_type: { type: 'string', description: 'Optional filter: "lecture", "practical", "guide", or "textbook"' },
      },
    },
  },
  {
    name: 'search_lectures',
    description: 'Search inside all indexed lecture PDFs, practicals, and textbooks (BRS, Costanzo, Guyton & Hall) to explain concepts, answer exam questions, or generate MCQ quizzes.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords, concept, or topic (or "*" to sample)' },
        subject: { type: 'string', description: 'Optional subject filter' },
        resource_type: { type: 'string', description: 'Optional filter: "lecture" | "practical" | "guide" | "textbook"' },
        limit: { type: 'number', description: 'Max excerpts (default 6)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'send_lecture_file',
    description: 'Send the original indexed lecture/textbook PDF/file directly to the user.',
    parameters: {
      type: 'object',
      properties: {
        lecture_id: { type: 'string', description: 'ID of the lecture from list_lectures or search_lectures' },
        caption: { type: 'string', description: 'Optional short caption' },
      },
      required: ['lecture_id'],
    },
  },
  {
    name: 'search_playlists',
    description: 'Search YouTube study playlists (Dr. Ahmed Farid, DRs IRAQI ASU, Dr. Nagi, Dr. Abdelrahman Khalifa, etc.) by subject or topic.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Topic, lecture name, or doctor name (or "*" to list)' },
        subject: { type: 'string', description: 'Optional subject filter (Anatomy, Embryology, Physiology, Histology, Biochemistry, Microbiology, Pathology, Pharmacology)' },
        limit: { type: 'number', description: 'Max playlists (default 6)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_study_bundle',
    description: 'Fetch an interconnected study pack combining matching schedule sessions (with exact group room), lecture slides, textbook references, and matching YouTube playlist videos in one call.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Topic or session name (e.g. "Heart Failure", "ECG", "Diuretics", "Ischemic Heart")' },
        subject: { type: 'string', description: 'Optional subject filter' },
        date: { type: 'string', description: 'Optional YYYY-MM-DD date' },
        group_number: { type: 'number', description: 'Optional group 1-14 (defaults to saved student group)' },
      },
    },
  },
  {
    name: 'get_announcements',
    description: 'Read active announcements, exam alerts, or notices posted by the Admin.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'web_search',
    description: 'Search the live web (Tavily / Serper / Jina Search / Bing / DuckDuckGo) for current news, weather, prices, tech docs, or verification. Always use before claiming mutable real-world facts.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query' },
        limit: { type: 'number', description: 'Max results (default 6)' },
        topic: { type: 'string', description: 'Optional focus: "general", "news", or "finance"' },
        time_range: { type: 'string', description: 'Optional freshness filter: "day", "week", "month", or "year"' },
      },
      required: ['query'],
    },
  },
  {
    name: 'read_webpage',
    description: 'Fetch and read the full clean Markdown contents of any URL via Jina Reader.',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Full URL to read' },
      },
      required: ['url'],
    },
  },
  {
    name: 'inspect_website',
    description: 'Open a live URL in real headless Chrome at both Desktop (1366x768) and Mobile (375x812), check console errors, links, buttons, and mobile overflow.',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Full URL to inspect' },
      },
      required: ['url'],
    },
  },
  {
    name: 'send_voice_note',
    description: 'Generate and immediately send an expressive WhatsApp PTT voice note. Write text in natural spoken language matching the user with ZERO markdown symbols.',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Spoken script to voice (no markdown/URLs)' },
        voice: { type: 'string', description: 'Optional voice name (e.g. Puck, Charon, Orus, Aoede, Kore) or hint ("female", "calm", "story")' },
        style_prompt: { type: 'string', description: 'Optional delivery style guidance' },
      },
      required: ['text'],
    },
  },
  {
    name: 'send_multi_voice_audio',
    description: 'Generate and send a stitched multi-speaker WhatsApp voice note with distinct voices.',
    parameters: {
      type: 'object',
      properties: {
        segments: {
          type: 'array',
          description: 'Ordered spoken segments',
          items: {
            type: 'object',
            properties: {
              speaker: { type: 'string' },
              voice: { type: 'string' },
              style_prompt: { type: 'string' },
              text: { type: 'string' },
            },
            required: ['speaker', 'text'],
          },
        },
      },
      required: ['segments'],
    },
  },
  {
    name: 'create_pdf',
    description: 'Create a formatted, styled Arabic/English PDF file and send it directly to the user.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Document title' },
        subtitle: { type: 'string', description: 'Optional subtitle' },
        file_name: { type: 'string', description: 'Output filename ending in .pdf' },
        body_html: { type: 'string', description: 'Clean HTML content (h2, h3, p, ul, li, table, div.callout)' },
        dir: { type: 'string', description: '"rtl" for Arabic, "ltr" for English, or "auto"' },
        caption: { type: 'string', description: 'Optional short caption with the file' },
      },
      required: ['title', 'body_html'],
    },
  },
  {
    name: 'create_file',
    description: 'Create and send any text-based document (.md, .txt, .csv, .json, .html, code files) directly as an attachment.',
    parameters: {
      type: 'object',
      properties: {
        file_name: { type: 'string', description: 'Filename with extension, e.g. notes.md or data.csv' },
        content: { type: 'string', description: 'Full file text content' },
        caption: { type: 'string', description: 'Optional short caption' },
      },
      required: ['file_name', 'content'],
    },
  },
  {
    name: 'generate_image_or_sticker',
    description: 'Create an image or a WhatsApp sticker (512x512 WebP) from a prompt and send it immediately.',
    parameters: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Detailed visual description' },
        as_sticker: { type: 'boolean', description: 'True to send as a WhatsApp sticker, false for regular photo' },
        caption: { type: 'string', description: 'Optional short caption (only used for photos)' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'remember_fact',
    description: 'Store a useful durable preference or personal fact the user explicitly shared.',
    parameters: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'e.g. name, preference, study, city, style, project' },
        fact: { type: 'string', description: 'Concise factual note' },
      },
      required: ['category', 'fact'],
    },
  },
  {
    name: 'forget_fact',
    description: 'Remove saved user facts matching a keyword/topic when the user asks to forget or overwrite something.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keyword or category to forget' },
      },
      required: ['query'],
    },
  },
  {
    name: 'save_callback',
    description: 'Save, update, or retire a real organic inside joke / shared callback that genuinely emerged in conversation.',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string', description: 'Short identifier' },
        detail: { type: 'string', description: 'What actually happened in the chat' },
        mood: { type: 'string', description: 'playful | warm | retired' },
        active: { type: 'boolean', description: 'False to retire the callback' },
      },
      required: ['key', 'detail'],
    },
  },
  {
    name: 'schedule_job',
    description: 'Schedule a one-shot reminder/alarm burst OR a recurring scheduled task requested by the user. IMPORTANT: For recurring cron jobs, confirmed_by_user MUST be true (only after user explicitly approves).',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Human label for the job' },
        kind: { type: 'string', description: '"reminder_burst" (1-5 messages) or "agent_task" (runs any user-defined instruction via the full agent)' },
        cron_expr: { type: 'string', description: 'Standard 5-field cron expression in configured timezone for recurring jobs' },
        delay_minutes: { type: 'number', description: 'Minutes from now for one-shot reminders/alarms' },
        burst_count: { type: 'number', description: 'For reminder_burst: 1 to 5 messages' },
        prompt_or_message: { type: 'string', description: 'Exact reminder text or agent prompt to execute when triggered' },
        confirmed_by_user: { type: 'boolean', description: 'Must be true for recurring cron activation after explicit user approval' },
      },
      required: ['name', 'kind'],
    },
  },
  {
    name: 'list_scheduled_jobs',
    description: 'List all currently saved reminders and recurring scheduled jobs.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'cancel_scheduled_job',
    description: 'Delete/cancel a scheduled job by id.',
    parameters: {
      type: 'object',
      properties: {
        job_id: { type: 'string' },
      },
      required: ['job_id'],
    },
  },
];

async function generateImageBuffer(prompt: string): Promise<{ buffer: Buffer; engine: string }> {
  const cfg = getConfig();

  // Tier 1: Cloudflare Workers AI FLUX.1 Schnell (10,000 free neurons/day)
  if (cfg.cloudflareAccountId && cfg.cloudflareApiToken) {
    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${cfg.cloudflareAccountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.cloudflareApiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ prompt }),
          signal: AbortSignal.timeout(45_000),
        }
      );
      if (res.ok) {
        const j = (await res.json()) as { result?: { image?: string } };
        if (j.result?.image) {
          return { buffer: Buffer.from(j.result.image, 'base64'), engine: 'cloudflare-flux-1-schnell' };
        }
      }
    } catch {
      // fall through
    }
  }

  // Tier 2: Stable Horde (100% Free Community GPU Horde, no card; uses key or anonymous 0000000000)
  try {
    const hordeKey = cfg.stableHordeApiKey || '0000000000';
    const submitRes = await fetch('https://stablehorde.net/api/v2/generate/async', {
      method: 'POST',
      headers: {
        apikey: hordeKey,
        'Content-Type': 'application/json',
        'Client-Agent': 'NASUInstinct:1.0:local',
      },
      body: JSON.stringify({
        prompt,
        params: { width: 512, height: 512, steps: 20, n: 1 },
        r2: true,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (submitRes.ok) {
      const submitted = (await submitRes.json()) as { id?: string };
      if (submitted.id) {
        for (let attempt = 0; attempt < 10; attempt++) {
          await new Promise((r) => setTimeout(r, 2000));
          const chkRes = await fetch(`https://stablehorde.net/api/v2/generate/check/${submitted.id}`, {
            headers: { 'Client-Agent': 'NASUInstinct:1.0:local' },
            signal: AbortSignal.timeout(10_000),
          });
          if (!chkRes.ok) break;
          const chk = (await chkRes.json()) as { done?: boolean; faulted?: boolean };
          if (chk.faulted) break;
          if (chk.done) {
            const stRes = await fetch(`https://stablehorde.net/api/v2/generate/status/${submitted.id}`, {
              headers: { 'Client-Agent': 'NASUInstinct:1.0:local' },
              signal: AbortSignal.timeout(12_000),
            });
            if (stRes.ok) {
              const st = (await stRes.json()) as { generations?: Array<{ img?: string; model?: string }> };
              const gen = st.generations?.[0];
              if (gen?.img) {
                if (gen.img.startsWith('http')) {
                  const imgRes = await fetch(gen.img, { signal: AbortSignal.timeout(15_000) });
                  if (imgRes.ok) {
                    const arr = new Uint8Array(await imgRes.arrayBuffer());
                    return { buffer: Buffer.from(arr), engine: `stable-horde:${gen.model || 'sd'}` };
                  }
                } else {
                  return { buffer: Buffer.from(gen.img, 'base64'), engine: `stable-horde:${gen.model || 'sd'}` };
                }
              }
            }
            break;
          }
        }
      }
    }
  } catch {
    // fall through
  }

  // Tier 3: Gemini image models (if enabled on project tier)
  if (cfg.geminiApiKey) {
    for (const model of ['gemini-3.1-flash-image', 'gemini-nano-banana-2.1', 'gemini-3.1-flash-lite-image']) {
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
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
            }),
            signal: AbortSignal.timeout(40_000),
          }
        );
        if (res.ok) {
          const j = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
            }>;
          };
          const imgPart = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
          if (imgPart?.inlineData?.data) {
            return { buffer: Buffer.from(imgPart.inlineData.data, 'base64'), engine: model };
          }
        }
      } catch {
        // continue
      }
    }
  }

  const safePrompt = prompt.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = `<!DOCTYPE html><html><body style="margin:0;width:768px;height:768px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 20% 20%,#115e59,#0f172a 70%);font-family:'Segoe UI',Tahoma,sans-serif;color:#f8fafc;">
    <div style="padding:42px;border-radius:32px;border:2px solid rgba(45,212,191,.45);background:rgba(15,23,42,.72);max-width:600px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.55);">
      <div style="font-size:15px;letter-spacing:2px;text-transform:uppercase;color:#2dd4bf;margin-bottom:14px;">VISUAL CARD</div>
      <div style="font-size:26px;font-weight:700;line-height:1.45;">${safePrompt.slice(0, 180)}</div>
    </div>
  </body></html>`;
  const png = await renderHtmlToPng(html, 768, 768);
  return { buffer: png, engine: 'local-playwright-card' };
}

function guessMime(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.csv') return 'text/csv';
  if (ext === '.json') return 'application/json';
  if (ext === '.html' || ext === '.htm') return 'text/html';
  if (ext === '.md') return 'text/markdown';
  return 'text/plain';
}

function cairoDateStr(offsetDays = 0, timeZone = 'Africa/Cairo'): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(Date.now() + offsetDays * 86_400_000));
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<string> {
  switch (name) {
    case 'set_my_group': {
      const g = Math.trunc(Number(args.group_number));
      if (!Number.isInteger(g) || g < 1 || g > 14) {
        return JSON.stringify({ error: 'group_number must be an integer between 1 and 14' });
      }
      ctx.db.setUserGroup(ctx.chatJid, g);
      const pair = getGroupPair(g);
      return JSON.stringify({
        saved: true,
        group_number: g,
        pair,
        note: `Group ${g} is typically paired with Group ${pair[0] === g ? pair[1] : pair[0]}, though rooms and SGDs can differ per group.`,
      });
    }

    case 'get_schedule': {
      const cfg = getConfig();
      const explicitGroup =
        args.group_number != null && Number.isFinite(Number(args.group_number))
          ? Math.trunc(Number(args.group_number))
          : null;
      const groupNum =
        explicitGroup && explicitGroup >= 1 && explicitGroup <= 14 ? explicitGroup : ctx.db.getUserGroup(ctx.chatJid);
      const rawDay = String(args.day || 'all').trim().toLowerCase();
      const courseFilter = args.course ? String(args.course) : undefined;
      const weekFilter = args.week ? String(args.week) : undefined;
      const hasDated = ctx.db.listSchedule().some((r) => Boolean(r.session_date || r.exam_date));

      let resolvedQuery = rawDay;
      let rawEntries;

      if (rawDay === 'exams' || rawDay === 'exam' || rawDay === 'امتحانات' || rawDay === 'الامتحانات') {
        resolvedQuery = 'exams';
        rawEntries = ctx.db
          .listSchedule({ course: courseFilter, week: weekFilter, groupNumber: groupNum })
          .filter((e) => e.session_type === 'exam' || Boolean(e.exam_date) || /\bexam\b/i.test(e.course));
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(rawDay)) {
        rawEntries = ctx.db.listSchedule({
          date: rawDay,
          course: courseFilter,
          week: weekFilter,
          groupNumber: groupNum,
        });
      } else if (rawDay === 'today' || rawDay === 'النهاردة' || rawDay === 'النهارده' || rawDay === 'اليوم') {
        const todayDate = cairoDateStr(0, cfg.timezone);
        const todayWeekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: cfg.timezone }).format(
          new Date()
        );
        resolvedQuery = hasDated ? `${todayDate} (${todayWeekday})` : todayWeekday;
        rawEntries = hasDated
          ? ctx.db.listSchedule({ date: todayDate, course: courseFilter, week: weekFilter, groupNumber: groupNum })
          : ctx.db.listSchedule({ day: todayWeekday, course: courseFilter, week: weekFilter, groupNumber: groupNum });
      } else if (rawDay === 'tomorrow' || rawDay === 'بكرة' || rawDay === 'بكره' || rawDay === 'غدا' || rawDay === 'غداً') {
        const tomDate = cairoDateStr(1, cfg.timezone);
        const tomWeekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: cfg.timezone }).format(
          new Date(Date.now() + 86_400_000)
        );
        resolvedQuery = hasDated ? `${tomDate} (${tomWeekday})` : tomWeekday;
        rawEntries = hasDated
          ? ctx.db.listSchedule({ date: tomDate, course: courseFilter, week: weekFilter, groupNumber: groupNum })
          : ctx.db.listSchedule({ day: tomWeekday, course: courseFilter, week: weekFilter, groupNumber: groupNum });
      } else if (rawDay === 'this_week' || rawDay === 'week' || rawDay === 'الاسبوع' || rawDay === 'الأسبوع') {
        resolvedQuery = `${cairoDateStr(0, cfg.timezone)}..${cairoDateStr(6, cfg.timezone)}`;
        rawEntries = ctx.db.listSchedule({
          dateFrom: cairoDateStr(0, cfg.timezone),
          dateTo: cairoDateStr(6, cfg.timezone),
          course: courseFilter,
          week: weekFilter,
          groupNumber: groupNum,
        });
      } else if (rawDay === 'upcoming' || rawDay === 'next' || rawDay === 'الجاي') {
        const from = cairoDateStr(0, cfg.timezone);
        resolvedQuery = `from ${from}`;
        rawEntries = ctx.db.listSchedule({
          dateFrom: from,
          course: courseFilter,
          week: weekFilter,
          groupNumber: groupNum,
        });
      } else if (rawDay === 'all') {
        rawEntries = ctx.db.listSchedule({
          course: courseFilter,
          week: weekFilter,
          groupNumber: groupNum,
        });
      } else {
        resolvedQuery = normalizeDayName(rawDay);
        rawEntries = ctx.db.listSchedule({
          day: resolvedQuery,
          course: courseFilter,
          week: weekFilter,
          groupNumber: groupNum,
        });
      }

      const formatted = rawEntries.slice(0, 35).map((e) => ({
        id: e.id,
        week: e.week_label,
        date: e.session_date,
        day: e.day_of_week,
        start_time: e.start_time,
        end_time: e.end_time,
        course: e.course,
        session_type: e.session_type,
        location: resolveRoomForGroup(e.location, e.group_rooms_json, groupNum),
        instructor: e.instructor,
        group_section: e.group_section,
        target_groups: e.target_groups,
        exam_date: e.exam_date,
        notes: e.notes,
      }));

      return JSON.stringify({
        requested: resolvedQuery,
        group_number: groupNum,
        count: rawEntries.length,
        entries: formatted,
      });
    }

    case 'list_lectures': {
      const subject = args.subject ? String(args.subject) : undefined;
      const resourceType = args.resource_type ? String(args.resource_type) : undefined;
      const lectures = ctx.db.listLectures(subject, resourceType);
      return JSON.stringify({
        count: lectures.length,
        lectures: lectures.map((l) => ({
          id: l.id,
          subject: l.subject,
          resource_type: l.resource_type,
          lecture_no: l.lecture_no,
          title: l.title,
          instructor: l.instructor,
          file_name: l.file_name,
          has_file: Boolean(l.file_path),
        })),
      });
    }

    case 'search_lectures': {
      const query = String(args.query || '*').trim();
      const subject = args.subject ? String(args.subject) : undefined;
      const resourceType = args.resource_type ? String(args.resource_type) : undefined;
      const limit = Math.min(10, Math.max(1, Number(args.limit || 6)));
      const hits = ctx.db.searchLectures(query, subject, limit, resourceType);
      return JSON.stringify({ query, subject: subject || 'all', resource_type: resourceType || 'all', hits });
    }

    case 'send_lecture_file': {
      const lectureId = String(args.lecture_id || '').trim();
      if (!lectureId) return JSON.stringify({ error: 'lecture_id is required' });
      const lec = ctx.db.getLecture(lectureId);
      if (!lec) return JSON.stringify({ error: `Lecture "${lectureId}" not found` });
      if (!lec.file_path && !lec.file_name) {
        return JSON.stringify({ error: 'This lecture was indexed from text only (no original file stored).' });
      }

      const allowedRoots = [path.resolve(LECTURES_DIR), path.resolve(CVS_SOURCE_DIR)];
      const baseName = path.basename((lec.file_name || lec.file_path).replace(/\\/g, '/'));
      const rawCandidates = [
        lec.file_path ? path.resolve(lec.file_path) : '',
        path.join(path.resolve(LECTURES_DIR), baseName),
        path.join(path.resolve(CVS_SOURCE_DIR), baseName),
      ].filter(Boolean);

      let resolvedFile = '';
      for (const cand of rawCandidates) {
        const isAllowed = allowedRoots.some((root) => cand === root || cand.startsWith(root + path.sep));
        if (!isAllowed) continue;
        const exists = await fs.stat(cand).then(
          (st) => st.isFile(),
          () => false
        );
        if (exists) {
          resolvedFile = cand;
          break;
        }
      }

      if (!resolvedFile) {
        return JSON.stringify({
          error: `Raw file "${baseName}" is indexed for FTS5 Q&A in this cloud container, but its binary file is not stored on cloud disk. Answer from search_lectures or generate a summary PDF with create_pdf instead.`,
        });
      }

      const stat = await fs.stat(resolvedFile);
      if (stat.size > 49 * 1024 * 1024) {
        return JSON.stringify({
          error: `File "${lec.file_name}" is ${(stat.size / (1024 * 1024)).toFixed(1)} MB, exceeding Telegram's 50 MB bot limit. Tell the user the exact file name in CVS - Copy or send them a summarized PDF excerpt instead.`,
        });
      }
      const buf = await fs.readFile(resolvedFile);
      const caption = args.caption ? String(args.caption) : `${lec.subject} — ${lec.title}`;
      const mime = (lec.file_name || baseName).toLowerCase().endsWith('.pptx')
        ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        : guessMime(lec.file_name || baseName || '.pdf');
      await ctx.deliverDocument(buf, lec.file_name || baseName || `${lec.id}.pdf`, caption, mime);
      return JSON.stringify({ sent: true, lecture_id: lec.id, file_name: lec.file_name || baseName, bytes: buf.length });
    }

    case 'search_playlists': {
      const query = String(args.query || '*').trim();
      const subject = args.subject ? String(args.subject) : undefined;
      const limit = Math.min(10, Math.max(1, Number(args.limit || 6)));
      const hits = ctx.db.searchPlaylists(query, subject, limit);
      return JSON.stringify({ query, subject: subject || 'all', count: hits.length, playlists: hits });
    }

    case 'get_study_bundle': {
      const explicitGroup =
        args.group_number != null && Number.isFinite(Number(args.group_number))
          ? Math.trunc(Number(args.group_number))
          : null;
      const groupNum =
        explicitGroup && explicitGroup >= 1 && explicitGroup <= 14 ? explicitGroup : ctx.db.getUserGroup(ctx.chatJid);
      const bundle = ctx.db.getStudyBundle({
        query: args.query ? String(args.query) : undefined,
        subject: args.subject ? String(args.subject) : undefined,
        date: args.date ? String(args.date) : undefined,
        groupNumber: groupNum,
      });
      return JSON.stringify({
        group_number: groupNum,
        schedule_count: bundle.schedule.length,
        schedule: bundle.schedule.map((e) => ({
          date: e.session_date,
          day: e.day_of_week,
          time: `${e.start_time}${e.end_time ? `-${e.end_time}` : ''}`,
          course: e.course,
          type: e.session_type,
          location: e.resolved_location,
          instructor: e.instructor,
        })),
        lectures: bundle.lectures,
        textbooks: bundle.textbooks,
        playlists: bundle.playlists,
      });
    }

    case 'get_announcements': {
      const list = ctx.db.listAnnouncements(true);
      return JSON.stringify({ count: list.length, announcements: list });
    }

    case 'web_search': {
      const query = String(args.query || '').trim();
      const limit = Number(args.limit || 6);
      const topic = args.topic === 'news' || args.topic === 'finance' ? args.topic : 'general';
      const timeRange =
        args.time_range === 'day' || args.time_range === 'week' || args.time_range === 'month' || args.time_range === 'year'
          ? args.time_range
          : undefined;
      if (!query) return JSON.stringify({ error: 'query is required' });
      const data = await smartWebSearch(query, limit, { topic, timeRange });
      return JSON.stringify({ query, ...data });
    }

    case 'read_webpage': {
      const url = String(args.url || '').trim();
      if (!url) return JSON.stringify({ error: 'url is required' });
      const markdown = await readWebpageMarkdown(url);
      return JSON.stringify({ url, markdown });
    }

    case 'inspect_website': {
      const url = String(args.url || '').trim();
      if (!url) return JSON.stringify({ error: 'url is required' });
      const audit = await auditWebsite(url);
      return JSON.stringify({
        url: audit.url,
        finalUrl: audit.finalUrl,
        status: audit.status,
        title: audit.title,
        buttonsCount: audit.buttonsCount,
        linksCount: audit.linksCount,
        sampleButtons: audit.sampleButtons,
        sampleLinks: audit.sampleLinks,
        consoleErrors: audit.consoleErrors,
        mobileOverflowPx: audit.mobileOverflowPx,
        desktopTextPreview: audit.desktopTextPreview.slice(0, 2500),
        desktopScreenshotUrl: `/media/${path.basename(audit.desktopScreenshotPath)}`,
        mobileScreenshotUrl: `/media/${path.basename(audit.mobileScreenshotPath)}`,
      });
    }

    case 'send_voice_note': {
      const text = String(args.text || '').trim();
      if (!text) return JSON.stringify({ error: 'text is required' });
      await ctx.setPresence('recording');
      const { buffer, engine } = await synthesizeVoiceNote({
        text,
        voice: args.voice ? String(args.voice) : undefined,
        stylePrompt: args.style_prompt ? String(args.style_prompt) : undefined,
      });
      const fileName = `voice_${Date.now()}_${randomUUID().slice(0, 6)}.opus`;
      const filePath = path.join(MEDIA_DIR, fileName);
      await fs.writeFile(filePath, buffer);
      await ctx.deliverVoice(buffer, fileName);
      ctx.recordedMedia.push({
        kind: 'voice',
        filePath,
        fileName,
        urlPath: `/media/${fileName}`,
      });
      return JSON.stringify({ sent: true, engine, bytes: buffer.length, fileName });
    }

    case 'send_multi_voice_audio': {
      const segments = Array.isArray(args.segments)
        ? (args.segments as Array<{ speaker: string; voice?: string; style_prompt?: string; text: string }>).map((s) => ({
            speaker: String(s.speaker || 'Host'),
            voice: s.voice ? String(s.voice) : undefined,
            stylePrompt: s.style_prompt ? String(s.style_prompt) : undefined,
            text: String(s.text || ''),
          }))
        : [];
      if (segments.length === 0) return JSON.stringify({ error: 'segments array required' });
      await ctx.setPresence('recording');
      const { buffer, engines } = await synthesizeMultiVoiceNote(segments);
      const fileName = `multi_${Date.now()}_${randomUUID().slice(0, 6)}.opus`;
      const filePath = path.join(MEDIA_DIR, fileName);
      await fs.writeFile(filePath, buffer);
      await ctx.deliverVoice(buffer, fileName);
      ctx.recordedMedia.push({
        kind: 'voice',
        filePath,
        fileName,
        urlPath: `/media/${fileName}`,
      });
      return JSON.stringify({ sent: true, segmentCount: segments.length, engines, bytes: buffer.length, fileName });
    }

    case 'create_pdf': {
      const title = String(args.title || 'Document').trim();
      const subtitle = args.subtitle ? String(args.subtitle) : undefined;
      const bodyHtml = String(args.body_html || '').trim();
      const dir = (args.dir === 'rtl' || args.dir === 'ltr' ? args.dir : 'auto') as 'rtl' | 'ltr' | 'auto';
      const rawName = String(args.file_name || `doc-${Date.now()}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '-');
      const fileName = rawName.toLowerCase().endsWith('.pdf') ? rawName : `${rawName}.pdf`;
      const outPath = path.join(MEDIA_DIR, fileName);

      await createStyledPdf({ title, subtitle, bodyHtml, dir, outPath });
      const buffer = await fs.readFile(outPath);
      const caption = args.caption ? String(args.caption) : undefined;
      await ctx.deliverDocument(buffer, fileName, caption, 'application/pdf');
      ctx.recordedMedia.push({
        kind: 'pdf',
        filePath: outPath,
        fileName,
        urlPath: `/media/${fileName}`,
        caption,
      });
      return JSON.stringify({ sent: true, fileName, bytes: buffer.length });
    }

    case 'create_file': {
      const rawName = String(args.file_name || `file-${Date.now()}.txt`).replace(/[^a-zA-Z0-9._-]/g, '-');
      const content = String(args.content || '');
      const outPath = path.join(MEDIA_DIR, rawName);
      const buffer = Buffer.from(content, 'utf8');
      await fs.writeFile(outPath, buffer);
      const caption = args.caption ? String(args.caption) : undefined;
      await ctx.deliverDocument(buffer, rawName, caption, guessMime(rawName));
      ctx.recordedMedia.push({
        kind: 'file',
        filePath: outPath,
        fileName: rawName,
        urlPath: `/media/${rawName}`,
        caption,
      });
      return JSON.stringify({ sent: true, fileName: rawName, bytes: buffer.length });
    }

    case 'generate_image_or_sticker': {
      const prompt = String(args.prompt || '').trim();
      if (!prompt) return JSON.stringify({ error: 'prompt is required' });
      const asSticker = Boolean(args.as_sticker);
      const { buffer: imgBuf, engine } = await generateImageBuffer(prompt);

      if (asSticker) {
        const webp = await imageToWhatsAppSticker(imgBuf, 'png');
        const fileName = `sticker_${Date.now()}_${randomUUID().slice(0, 6)}.webp`;
        const filePath = path.join(MEDIA_DIR, fileName);
        await fs.writeFile(filePath, webp);
        await ctx.deliverSticker(webp, fileName);
        ctx.recordedMedia.push({ kind: 'sticker', filePath, fileName, urlPath: `/media/${fileName}` });
        return JSON.stringify({ sent: true, type: 'sticker', engine, fileName });
      }

      const fileName = `image_${Date.now()}_${randomUUID().slice(0, 6)}.png`;
      const filePath = path.join(MEDIA_DIR, fileName);
      await fs.writeFile(filePath, imgBuf);
      const caption = args.caption ? String(args.caption) : undefined;
      await ctx.deliverImage(imgBuf, caption, fileName);
      ctx.recordedMedia.push({ kind: 'image', filePath, fileName, urlPath: `/media/${fileName}`, caption });
      return JSON.stringify({ sent: true, type: 'image', engine, fileName });
    }

    case 'remember_fact': {
      const category = String(args.category || 'general');
      const fact = String(args.fact || '').trim();
      if (!fact) return JSON.stringify({ error: 'fact required' });
      ctx.db.upsertFact(category, fact, 0.9, ctx.chatJid);
      return JSON.stringify({ saved: true, category, fact });
    }

    case 'forget_fact': {
      const query = String(args.query || '').trim();
      if (!query) return JSON.stringify({ error: 'query required' });
      const deleted = ctx.db.deleteFactByMatch(query, ctx.chatJid);
      return JSON.stringify({ deletedCount: deleted, query });
    }

    case 'save_callback': {
      const key = String(args.key || '').trim();
      const detail = String(args.detail || '').trim();
      const mood = String(args.mood || 'playful');
      const active = args.active !== false;
      if (!key || !detail) return JSON.stringify({ error: 'key and detail required' });
      ctx.db.upsertCallback(key, detail, mood, active, ctx.chatJid);
      return JSON.stringify({ saved: true, key, active });
    }

    case 'schedule_job': {
      const jobName = String(args.name || 'Scheduled task').trim();
      const kind = (args.kind === 'reminder_burst' ? 'reminder_burst' : 'agent_task') as
        | 'reminder_burst'
        | 'agent_task';
      const cronExpr = args.cron_expr ? String(args.cron_expr).trim() : null;
      const delayMinutes = args.delay_minutes != null ? Number(args.delay_minutes) : null;
      const burstCount = Math.min(5, Math.max(1, Number(args.burst_count || 1)));
      const promptOrMessage = String(args.prompt_or_message || jobName).trim();
      const confirmed = Boolean(args.confirmed_by_user);

      if (cronExpr && !confirmed) {
        const approvalId = `appr_${randomUUID().slice(0, 8)}`;
        const payload = { name: jobName, kind, cron_expr: cronExpr, prompt_or_message: promptOrMessage };
        ctx.db.createPendingApproval(
          approvalId,
          ctx.chatJid,
          'schedule_recurring',
          `${jobName} (${cronExpr})`,
          JSON.stringify(payload)
        );
        return JSON.stringify({
          activated: false,
          requires_user_approval: true,
          approval_id: approvalId,
          message: 'Recurring schedule prepared but NOT activated yet. Ask the user to confirm.',
        });
      }

      const cfg = getConfig();
      const jobId = `job_${randomUUID().slice(0, 8)}`;
      const runAt = !cronExpr && delayMinutes != null ? Date.now() + Math.max(0.2, delayMinutes) * 60_000 : null;
      const payloadJson = JSON.stringify({ burstCount, promptOrMessage });

      ctx.db.upsertJob({
        id: jobId,
        chat_jid: ctx.chatJid,
        name: jobName,
        kind,
        cron_expr: cronExpr,
        run_at: runAt,
        payload_json: payloadJson,
        enabled: 1,
      });

      const pending = ctx.db.getLatestPendingApproval(ctx.chatJid);
      if (pending && pending.action_type === 'schedule_recurring') {
        ctx.db.resolvePendingApproval(pending.id, 'approved');
      }

      ctx.onScheduleChanged();
      return JSON.stringify({
        activated: true,
        jobId,
        kind,
        cron_expr: cronExpr,
        run_at: runAt ? new Date(runAt).toLocaleString('en-GB', { timeZone: cfg.timezone }) : null,
      });
    }

    case 'list_scheduled_jobs': {
      return JSON.stringify({ jobs: ctx.db.listJobs(true) });
    }

    case 'cancel_scheduled_job': {
      const id = String(args.job_id || '').trim();
      if (!id) return JSON.stringify({ error: 'job_id required' });
      ctx.db.deleteJob(id);
      ctx.onScheduleChanged();
      return JSON.stringify({ cancelled: true, jobId: id });
    }

    default:
      return JSON.stringify({ error: `Unknown tool: ${name}` });
  }
}
