import type { Env } from './env.js';
import { cleanCourseTitle, D1NasuDatabase, getGroupPair, normalizeDayName, resolveRoomForGroup, type ScheduleEntry } from './db.js';
import { generateImageEdge, readWebpageEdge, smartWebSearchEdge, synthesizeVoiceEdge } from './media.js';
import type { ToolDefinition } from './router.js';

export interface EdgeToolContext {
  chatJid: string;
  chatId: string;
  env: Env;
  db: D1NasuDatabase;
  deliverText: (text: string) => Promise<void>;
  deliverAudio: (bytes: Uint8Array, fileName: string, mimeType: string, method: 'sendVoice' | 'sendAudio') => Promise<void>;
  deliverPhoto: (bytes: Uint8Array, caption?: string) => Promise<void>;
  deliverDocument: (bytes: Uint8Array, fileName: string, mimeType: string, caption?: string) => Promise<void>;
  runInBackground: (taskName: string, fn: () => Promise<void>) => void;
  sendAction?: (action: string) => Promise<void>;
  reactToMessage?: (emoji: string) => Promise<void>;
}

const REACTION_EMOJIS = ['👍', '❤️', '🔥', '😂', '👏', '🤯', '🎉', '👌', '🤔', '😢', '🙏', '💯', '⚡', '🫡'];

// 12-second dedup guard so quick follow-up messages ("الوووو") don't trigger duplicate voice notes
const ACTIVE_VOICE_LOCKS = new Map<string, number>();

export const STUDENT_TOOLS: ToolDefinition[] = [
  {
    name: 'set_my_group',
    description: 'Save or update the student group number (1-14) for this user so schedule cards and study bundles filter sessions and exact rooms automatically.',
    parameters: {
      type: 'object',
      properties: { group_number: { type: 'number', description: 'Student group number 1-14' } },
      required: ['group_number'],
    },
  },
  {
    name: 'get_schedule',
    description: 'Read the structured 14-group CVS class schedule, SGDs, labs, advisory rooms, flipped lectures, and exams with exact group filtering.',
    parameters: {
      type: 'object',
      properties: {
        day: { type: 'string', description: '"today", "tomorrow", "yesterday", "this_week", "upcoming", "exams", "all", YYYY-MM-DD, or weekday name' },
        course: { type: 'string' },
        group_number: { type: 'number' },
        week: { type: 'string' },
      },
    },
  },
  {
    name: 'list_lectures',
    description: 'List indexed university lectures, practicals, and study guides stored in the NASU Knowledge Vault.',
    parameters: {
      type: 'object',
      properties: {
        subject: { type: 'string' },
        resource_type: { type: 'string', description: '"lecture" | "practical" | "guide"' },
      },
    },
  },
  {
    name: 'search_lectures',
    description: 'Search inside all indexed lecture PDFs and practicals to explain concepts, answer exam questions, or generate MCQ quizzes.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        subject: { type: 'string' },
        resource_type: { type: 'string' },
        limit: { type: 'number' },
      },
      required: ['query'],
    },
  },
  {
    name: 'search_playlists',
    description: 'Search YouTube study playlists (Dr. Ahmed Farid, DRs IRAQI ASU, Dr. Nagi, Dr. Abdelrahman Khalifa, etc.) by subject or topic.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        subject: { type: 'string' },
        limit: { type: 'number' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_study_bundle',
    description: 'Fetch an interconnected study pack combining matching schedule sessions (with exact group room), lecture slides, and YouTube playlist videos.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        subject: { type: 'string' },
        date: { type: 'string' },
        group_number: { type: 'number' },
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
    description: 'Search the live web (Tavily / Serper / DuckDuckGo) for current facts, news, or verification.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' }, limit: { type: 'number' } },
      required: ['query'],
    },
  },
  {
    name: 'read_webpage',
    description: 'Read clean Markdown content of any URL via Jina Reader.',
    parameters: {
      type: 'object',
      properties: { url: { type: 'string' } },
      required: ['url'],
    },
  },
  {
    name: 'send_voice_note',
    description: 'Generate and send a natural spoken voice note (zero markdown or URLs inside text).',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        voice: { type: 'string' },
        style_prompt: { type: 'string' },
      },
      required: ['text'],
    },
  },
  {
    name: 'create_file',
    description: 'Create and send a downloadable text/markdown/csv/html file.',
    parameters: {
      type: 'object',
      properties: { file_name: { type: 'string' }, content: { type: 'string' }, caption: { type: 'string' } },
      required: ['file_name', 'content'],
    },
  },
  {
    name: 'generate_image',
    description: 'Generate an image from a visual prompt and send it immediately.',
    parameters: {
      type: 'object',
      properties: { prompt: { type: 'string' }, caption: { type: 'string' } },
      required: ['prompt'],
    },
  },
  {
    name: 'remember_fact',
    description: 'Store a durable user preference or personal fact.',
    parameters: {
      type: 'object',
      properties: { category: { type: 'string' }, fact: { type: 'string' } },
      required: ['category', 'fact'],
    },
  },
  {
    name: 'forget_fact',
    description: 'Remove saved user facts matching a keyword.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
    },
  },
  {
    name: 'save_callback',
    description: 'Save or update a real shared inside joke/callback from chat.',
    parameters: {
      type: 'object',
      properties: { key: { type: 'string' }, detail: { type: 'string' }, mood: { type: 'string' }, active: { type: 'boolean' } },
      required: ['key', 'detail'],
    },
  },
  {
    name: 'schedule_job',
    description: 'Schedule a one-shot reminder or recurring cron task (confirmed_by_user=true required for recurring crons).',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        kind: { type: 'string', description: '"reminder_burst" or "agent_task"' },
        cron_expr: { type: 'string' },
        delay_minutes: { type: 'number' },
        burst_count: { type: 'number' },
        prompt_or_message: { type: 'string' },
        confirmed_by_user: { type: 'boolean' },
      },
      required: ['name', 'kind'],
    },
  },
  {
    name: 'list_scheduled_jobs',
    description: 'List active reminders and recurring jobs for this user.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'cancel_scheduled_job',
    description: 'Cancel/delete a scheduled job by id.',
    parameters: {
      type: 'object',
      properties: { job_id: { type: 'string' } },
      required: ['job_id'],
    },
  },
  {
    name: 'react_to_message',
    description: 'Place an emoji reaction on the user message. Use sparingly only when genuinely fitting (never on routine questions or every turn).',
    parameters: {
      type: 'object',
      properties: {
        emoji: {
          type: 'string',
          enum: REACTION_EMOJIS,
          description: 'Single Telegram reaction emoji',
        },
      },
      required: ['emoji'],
    },
  },
];

export function cairoDateStr(offsetDays = 0, timeZone = 'Africa/Cairo'): string {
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

export function formatTime12h(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/\b(?:am|pm)\b/i.test(trimmed)) return trimmed;
  const m = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return trimmed;
  const h24 = Number(m[1]);
  const mm = m[2];
  if (!Number.isFinite(h24) || h24 < 0 || h24 > 23) return trimmed;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${suffix}`;
}

export function dateRangeIso(startOffset: number, count: number, timeZone = 'Africa/Cairo'): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(cairoDateStr(startOffset + i, timeZone));
  }
  return out;
}

export function buildAucScheduleEntries(aucDay: string | null | undefined, dates: string[]): ScheduleEntry[] {
  const clean = (aucDay || '').trim().toLowerCase();
  const targetWd = clean === 'sunday' ? 0 : clean === 'tuesday' ? 2 : -1;
  if (targetWd < 0) return [];
  const dayLabel = targetWd === 0 ? 'Sunday' : 'Tuesday';
  const uniqueDates = Array.from(new Set(dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))).sort();
  const out: ScheduleEntry[] = [];
  uniqueDates.forEach((iso, idx) => {
    const [y, m, d] = iso.split('-').map(Number);
    const wd = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1)).getUTCDay();
    if (wd === targetWd) {
      out.push({
        id: -9000 - idx,
        day_of_week: dayLabel,
        start_time: '17:00',
        end_time: '20:00',
        course: 'AUC — Business Leadership in Healthcare',
        session_type: 'lecture',
        location: 'Falaky Building',
        instructor: 'AUC',
        group_section: 'All',
        exam_date: null,
        notes: 'Selected AUC course date (5:00 PM – 8:00 PM)',
        session_date: iso,
        week_label: 'AUC Course',
        module_name: 'AUC',
        target_groups: 'all',
        group_rooms_json: '{}',
        updated_at: 0,
      });
    }
  });
  return out;
}

export async function executeStudentTool(
  name: string,
  args: Record<string, unknown>,
  ctx: EdgeToolContext
): Promise<string> {
  const tz = (ctx.env.TIMEZONE || 'Africa/Cairo').trim();

  switch (name) {
    case 'set_my_group': {
      const g = Math.trunc(Number(args.group_number));
      if (!Number.isInteger(g) || g < 1 || g > 14) {
        return JSON.stringify({ error: 'group_number must be between 1 and 14' });
      }
      await ctx.db.setUserGroup(ctx.chatJid, g);
      const pair = getGroupPair(g);
      return JSON.stringify({ saved: true, group_number: g, pair });
    }

    case 'get_schedule': {
      const explicitGroup = args.group_number != null && Number.isFinite(Number(args.group_number)) ? Math.trunc(Number(args.group_number)) : null;
      const groupNum = explicitGroup && explicitGroup >= 1 && explicitGroup <= 14 ? explicitGroup : await ctx.db.getUserGroup(ctx.chatJid);
      const rawDay = String(args.day || 'all').trim().toLowerCase();
      const courseFilter = args.course ? String(args.course) : undefined;
      const weekFilter = args.week ? String(args.week) : undefined;
      const [all, aucDay] = await Promise.all([
        ctx.db.listSchedule(),
        ctx.db.getSetting(`auc_day:${ctx.chatJid}`),
      ]);
      const hasDated = all.some((r) => Boolean(r.session_date || r.exam_date));

      let requested = rawDay;
      let rows: ScheduleEntry[];
      let aucDates: string[] = [];
      let isExamQuery = false;

      if (rawDay === 'exams' || rawDay === 'exam' || rawDay === 'امتحانات' || rawDay === 'الامتحانات') {
        isExamQuery = true;
        rows = (await ctx.db.listSchedule({ course: courseFilter, week: weekFilter, groupNumber: groupNum })).filter(
          (e) => e.session_type === 'exam' || Boolean(e.exam_date) || /\bexam\b/i.test(e.course)
        );
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(rawDay)) {
        rows = await ctx.db.listSchedule({ date: rawDay, course: courseFilter, week: weekFilter, groupNumber: groupNum });
        aucDates = [rawDay];
      } else if (rawDay === 'today' || rawDay === 'النهاردة' || rawDay === 'النهارده' || rawDay === 'اليوم') {
        const dStr = cairoDateStr(0, tz);
        const wday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: tz }).format(new Date());
        requested = hasDated ? `${dStr} (${wday})` : wday;
        aucDates = [dStr];
        rows = hasDated
          ? await ctx.db.listSchedule({ date: dStr, course: courseFilter, week: weekFilter, groupNumber: groupNum })
          : await ctx.db.listSchedule({ day: wday, course: courseFilter, week: weekFilter, groupNumber: groupNum });
      } else if (rawDay === 'tomorrow' || rawDay === 'بكرة' || rawDay === 'بكره' || rawDay === 'غدا' || rawDay === 'غداً') {
        const dStr = cairoDateStr(1, tz);
        const wday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: tz }).format(new Date(Date.now() + 86_400_000));
        requested = hasDated ? `${dStr} (${wday})` : wday;
        aucDates = [dStr];
        rows = hasDated
          ? await ctx.db.listSchedule({ date: dStr, course: courseFilter, week: weekFilter, groupNumber: groupNum })
          : await ctx.db.listSchedule({ day: wday, course: courseFilter, week: weekFilter, groupNumber: groupNum });
      } else if (rawDay === 'yesterday' || rawDay === 'امبارح' || rawDay === 'أمس' || rawDay === 'امس') {
        const dStr = cairoDateStr(-1, tz);
        const wday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: tz }).format(new Date(Date.now() - 86_400_000));
        requested = hasDated ? `${dStr} (${wday})` : wday;
        aucDates = [dStr];
        rows = hasDated
          ? await ctx.db.listSchedule({ date: dStr, course: courseFilter, week: weekFilter, groupNumber: groupNum })
          : await ctx.db.listSchedule({ day: wday, course: courseFilter, week: weekFilter, groupNumber: groupNum });
      } else if (rawDay === 'this_week' || rawDay === 'week' || rawDay === 'الاسبوع' || rawDay === 'الأسبوع') {
        rows = await ctx.db.listSchedule({
          dateFrom: cairoDateStr(0, tz),
          dateTo: cairoDateStr(6, tz),
          course: courseFilter,
          week: weekFilter,
          groupNumber: groupNum,
        });
        aucDates = dateRangeIso(0, 7, tz);
      } else if (rawDay === 'upcoming' || rawDay === 'next' || rawDay === 'الجاي') {
        rows = await ctx.db.listSchedule({ dateFrom: cairoDateStr(0, tz), course: courseFilter, week: weekFilter, groupNumber: groupNum });
        aucDates = dateRangeIso(0, 21, tz);
      } else if (rawDay === 'all') {
        rows = await ctx.db.listSchedule({ course: courseFilter, week: weekFilter, groupNumber: groupNum });
        aucDates = dateRangeIso(0, 21, tz);
      } else {
        requested = normalizeDayName(rawDay);
        const allDayRows = await ctx.db.listSchedule({ day: requested, course: courseFilter, week: weekFilter, groupNumber: groupNum });
        const cutoff = cairoDateStr(-1, tz);
        const futureDates = Array.from(new Set(allDayRows.map((r) => r.session_date || '').filter((d) => d && d >= cutoff))).sort();
        if (futureDates.length > 0) {
          rows = allDayRows.filter((r) => r.session_date === futureDates[0]);
          aucDates = [futureDates[0]];
        } else {
          const pastDates = Array.from(new Set(allDayRows.map((r) => r.session_date || '').filter(Boolean))).sort();
          const lastDate = pastDates[pastDates.length - 1];
          rows = lastDate ? allDayRows.filter((r) => r.session_date === lastDate) : allDayRows;
          const upcomingWeek = dateRangeIso(0, 7, tz).find((iso) => {
            const [y, m, d] = iso.split('-').map(Number);
            const wdName = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(
              new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1))
            );
            return wdName.toLowerCase() === requested.toLowerCase();
          });
          aucDates = upcomingWeek ? [upcomingWeek] : lastDate ? [lastDate] : [];
        }
      }

      if (!isExamQuery && !weekFilter && (!courseFilter || /auc|business|leadership/i.test(courseFilter))) {
        const aucRows = buildAucScheduleEntries(aucDay, aucDates);
        if (aucRows.length) {
          rows = [...rows, ...aucRows].sort((a, b) => {
            const da = a.session_date || a.exam_date || '9999-99-99';
            const db = b.session_date || b.exam_date || '9999-99-99';
            if (da !== db) return da.localeCompare(db);
            return a.start_time.localeCompare(b.start_time);
          });
        }
      }

      return JSON.stringify({
        requested,
        group_number: groupNum,
        auc_day: aucDay || null,
        time_format: '12h',
        display_hint: 'Present each session vertically on separate lines (bold title on line 1, 🕒 12h time on line 2, 📍 location on line 3) with a blank line between every session. Never put title, time, and location on one line.',
        count: rows.length,
        entries: rows.slice(0, 35).map((e) => ({
          id: e.id,
          week: e.week_label,
          date: e.session_date,
          day: e.day_of_week,
          start_time: formatTime12h(e.start_time),
          end_time: formatTime12h(e.end_time),
          course: cleanCourseTitle(e.course),
          session_type: e.session_type,
          location: resolveRoomForGroup(e.location, e.group_rooms_json, groupNum),
          instructor: e.instructor,
          group_section: e.group_section,
          exam_date: e.exam_date,
          notes: e.notes,
        })),
      });
    }

    case 'list_lectures': {
      const list = await ctx.db.listLectures(args.subject ? String(args.subject) : undefined, args.resource_type ? String(args.resource_type) : undefined);
      return JSON.stringify({
        count: list.length,
        lectures: list.map((l) => ({
          id: l.id,
          subject: l.subject,
          resource_type: l.resource_type,
          lecture_no: l.lecture_no,
          title: l.title,
          instructor: l.instructor,
        })),
      });
    }

    case 'search_lectures': {
      const hits = await ctx.db.searchLectures(
        String(args.query || '*'),
        args.subject ? String(args.subject) : undefined,
        Math.min(10, Math.max(1, Number(args.limit || 6))),
        args.resource_type ? String(args.resource_type) : undefined
      );
      return JSON.stringify({ count: hits.length, hits });
    }

    case 'search_playlists': {
      const hits = await ctx.db.searchPlaylists(
        String(args.query || '*'),
        args.subject ? String(args.subject) : undefined,
        Math.min(10, Math.max(1, Number(args.limit || 6)))
      );
      return JSON.stringify({ count: hits.length, playlists: hits });
    }

    case 'get_study_bundle': {
      const explicitGroup = args.group_number != null && Number.isFinite(Number(args.group_number)) ? Math.trunc(Number(args.group_number)) : null;
      const groupNum = explicitGroup && explicitGroup >= 1 && explicitGroup <= 14 ? explicitGroup : await ctx.db.getUserGroup(ctx.chatJid);
      const b = await ctx.db.getStudyBundle({
        query: args.query ? String(args.query) : undefined,
        subject: args.subject ? String(args.subject) : undefined,
        date: args.date ? String(args.date) : undefined,
        groupNumber: groupNum,
      });
      return JSON.stringify({
        group_number: groupNum,
        schedule: b.schedule.map((e) => ({
          date: e.session_date,
          day: e.day_of_week,
          time: `${formatTime12h(e.start_time)}${e.end_time ? `-${formatTime12h(e.end_time)}` : ''}`,
          course: cleanCourseTitle(e.course),
          type: e.session_type,
          location: e.resolved_location,
          instructor: e.instructor,
        })),
        lectures: b.lectures,
        textbooks: b.textbooks,
        playlists: b.playlists,
      });
    }

    case 'get_announcements': {
      const list = await ctx.db.listAnnouncements(true);
      return JSON.stringify({ count: list.length, announcements: list });
    }

    case 'web_search': {
      const data = await smartWebSearchEdge(String(args.query || ''), Math.min(8, Number(args.limit || 5)), ctx.env);
      await ctx.db.incrementUsage(cairoDateStr(0, tz), 'web_search');
      return JSON.stringify(data);
    }

    case 'read_webpage': {
      const md = await readWebpageEdge(String(args.url || ''), ctx.env);
      return JSON.stringify({ markdown: md });
    }

    case 'send_voice_note': {
      const text = String(args.text || '').trim();
      if (!text) return JSON.stringify({ error: 'text required' });
      const lockUntil = ACTIVE_VOICE_LOCKS.get(ctx.chatJid) || 0;
      if (Date.now() < lockUntil) {
        return JSON.stringify({ already_in_progress: true, note: 'Voice note is already generating.' });
      }
      ACTIVE_VOICE_LOCKS.set(ctx.chatJid, Date.now() + 12_000);
      const voice = args.voice ? String(args.voice) : undefined;
      const stylePrompt = args.style_prompt ? String(args.style_prompt) : undefined;
      void ctx.sendAction?.('record_voice').catch(() => {});
      ctx.runInBackground('send_voice_note', async () => {
        try {
          const res = await synthesizeVoiceEdge({ text, voice, stylePrompt }, ctx.env);
          await ctx.deliverAudio(res.bytes, res.fileName, res.mimeType, res.method);
          await ctx.db.incrementUsage(cairoDateStr(0, tz), 'voice_tts');
        } finally {
          ACTIVE_VOICE_LOCKS.delete(ctx.chatJid);
        }
      });
      return JSON.stringify({ queued: true, background: true });
    }

    case 'create_file': {
      const fname = String(args.file_name || 'notes.txt').replace(/[^a-zA-Z0-9._-]/g, '-');
      const content = String(args.content || '');
      const caption = args.caption ? String(args.caption) : undefined;
      void ctx.sendAction?.('upload_document').catch(() => {});
      ctx.runInBackground('create_file', async () => {
        const bytes = new TextEncoder().encode(content);
        await ctx.deliverDocument(bytes, fname, 'text/plain; charset=utf-8', caption);
        await ctx.db.incrementUsage(cairoDateStr(0, tz), 'files_pdf');
      });
      return JSON.stringify({ queued: true, background: true, file_name: fname });
    }

    case 'generate_image': {
      const prompt = String(args.prompt || '').trim();
      if (!prompt) return JSON.stringify({ error: 'prompt required' });
      const caption = args.caption ? String(args.caption) : undefined;
      void ctx.sendAction?.('upload_photo').catch(() => {});
      ctx.runInBackground('generate_image', async () => {
        const img = await generateImageEdge(prompt, ctx.env);
        await ctx.deliverPhoto(img.bytes, caption);
        await ctx.db.incrementUsage(cairoDateStr(0, tz), 'images');
      });
      return JSON.stringify({ queued: true, background: true });
    }

    case 'remember_fact': {
      const fact = String(args.fact || '').trim();
      if (!fact) return JSON.stringify({ error: 'fact required' });
      await ctx.db.upsertFact(String(args.category || 'general'), fact, 0.9, ctx.chatJid);
      return JSON.stringify({ saved: true, fact });
    }

    case 'forget_fact': {
      const deleted = await ctx.db.deleteFactByMatch(String(args.query || ''), ctx.chatJid);
      return JSON.stringify({ deletedCount: deleted });
    }

    case 'save_callback': {
      const key = String(args.key || '').trim();
      const detail = String(args.detail || '').trim();
      if (!key || !detail) return JSON.stringify({ error: 'key and detail required' });
      await ctx.db.upsertCallback(key, detail, String(args.mood || 'playful'), args.active !== false, ctx.chatJid);
      return JSON.stringify({ saved: true, key });
    }

    case 'schedule_job': {
      const jobName = String(args.name || 'Reminder').trim();
      const kind = args.kind === 'reminder_burst' ? 'reminder_burst' : 'agent_task';
      const cronExpr = args.cron_expr ? String(args.cron_expr).trim() : null;
      const delayMinutes = args.delay_minutes != null ? Number(args.delay_minutes) : null;
      const burstCount = Math.min(5, Math.max(1, Number(args.burst_count || 1)));
      const promptOrMessage = String(args.prompt_or_message || jobName).trim();
      const confirmed = Boolean(args.confirmed_by_user);

      if (cronExpr && !confirmed) {
        const approvalId = `appr_${crypto.randomUUID().slice(0, 8)}`;
        await ctx.db.createPendingApproval(approvalId, ctx.chatJid, 'schedule_recurring', `${jobName} (${cronExpr})`, JSON.stringify({ jobName, kind, cronExpr, promptOrMessage }));
        return JSON.stringify({ activated: false, requires_user_approval: true, approval_id: approvalId });
      }

      const jobId = `job_${crypto.randomUUID().slice(0, 8)}`;
      const runAt = !cronExpr && delayMinutes != null ? Date.now() + Math.max(0.5, delayMinutes) * 60_000 : null;
      await ctx.db.upsertJob({
        id: jobId,
        chat_jid: ctx.chatJid,
        name: jobName,
        kind,
        cron_expr: cronExpr,
        run_at: runAt,
        payload_json: JSON.stringify({ burstCount, promptOrMessage }),
        enabled: 1,
      });
      const pending = await ctx.db.getLatestPendingApproval(ctx.chatJid);
      if (pending && pending.action_type === 'schedule_recurring') {
        await ctx.db.resolvePendingApproval(pending.id, 'approved');
      }
      return JSON.stringify({ activated: true, jobId, cron_expr: cronExpr, run_at: runAt });
    }

    case 'list_scheduled_jobs': {
      return JSON.stringify({ jobs: await ctx.db.listJobs(true, ctx.chatJid) });
    }

    case 'cancel_scheduled_job': {
      const id = String(args.job_id || '').trim();
      await ctx.db.deleteJob(id);
      return JSON.stringify({ cancelled: true, jobId: id });
    }

    case 'react_to_message': {
      const raw = String(args.emoji || '').trim();
      const picked = REACTION_EMOJIS.includes(raw) ? raw : '👍';
      await ctx.reactToMessage?.(picked);
      return JSON.stringify({ reacted: true, emoji: picked });
    }

    default:
      return JSON.stringify({ error: `Unknown tool: ${name}` });
  }
}
