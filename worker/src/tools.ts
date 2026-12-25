import type { Env } from './env.js';
import {
  cleanCourseTitle,
  D1NasuDatabase,
  getGroupPair,
  matchTimetableCourseToDriveFile,
  normalizeDayName,
  normalizeModuleCode,
  resolveRoomForGroup,
  type ScheduleEntry,
} from './db.js';
import { generatePdfBytes, generateWordRtfBytes, hasArabicChars } from './docgen.js';
import { escapeHtml, startMinutes } from './format.js';
import { MAX_VOICE_NOTE_CHARS, readWebpageEdge, smartWebSearchEdge, synthesizeVoiceEdge } from './media.js';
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
  deliverMediaByFileId?: (mediaType: string, fileId: string, caption?: string) => Promise<void>;
  sendStudentDm?: (recipientJid: string, htmlMessage: string) => Promise<void>;
  runInBackground: (taskName: string, fn: () => Promise<void>) => void;
  sendAction?: (action: string) => Promise<void>;
  reactToMessage?: (emoji: string) => Promise<void>;
  sendDrivePdf?: (driveFileId: number) => Promise<{ ok: boolean; title: string; driveUrl: string; error?: string }>;
  userRequestedPdf?: boolean;
  sendLectureAudio?: (query: string) => Promise<{ ok: boolean; title?: string; error?: string }>;
  sendBotSection?: (
    section:
      | 'streak'
      | 'smoking'
      | 'lectures'
      | 'subjects'
      | 'practicals'
      | 'sgds'
      | 'formatives'
      | 'schedule'
      | 'profile'
      | 'weather'
      | 'overview'
      | 'playlists',
    subject?: string
  ) => Promise<{ ok: boolean; section: string; detail?: string; error?: string }>;
  checkAndConsumeVoiceQuota?: () => Promise<boolean>;
  latestMedia?: { type: string; fileId: string } | null;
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
    name: 'set_my_auc_day',
    description: 'Save or clear the student AUC Business Leadership in Healthcare day ("Sunday", "Tuesday", or "none") so AUC 5:00-8:00 PM classes appear on their schedule automatically.',
    parameters: {
      type: 'object',
      properties: { day: { type: 'string', description: '"Sunday", "Tuesday", or "none"' } },
      required: ['day'],
    },
  },
  {
    name: 'get_schedule',
    description: 'Read the structured 14-group RS (MRS-215) & CVS class schedule, SGDs, labs, advisory rooms, flipped lectures, and exams with exact group filtering.',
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
    description: 'List lectures, Drive links, SGDs, practicals, and flipped sessions. Defaults to active RS module (Weeks 11-15); set module="CVS" only if user explicitly asks for old CVS.',
    parameters: {
      type: 'object',
      properties: {
        module: { type: 'string', description: '"RS" (default) or "CVS"' },
        subject: { type: 'string' },
        week_num: { type: 'number', description: 'Optional RS week number 11-15' },
        resource_type: { type: 'string', description: '"lecture" | "practical" | "guide" | "sgd"' },
      },
    },
  },
  {
    name: 'send_lecture_pdf',
    description: 'Send the actual PDF file of any RS lecture, SGD, practical, or formative quiz directly inside Telegram chat. Use whenever a student asks to receive a lecture PDF/slides directly.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Lecture title or topic keywords (e.g. "Oxygen Dissociation Curve", "URTI 1", "Larynx")' },
        subject: { type: 'string', description: 'Optional subject filter (Anatomy, Biochemistry, Histology, Physiology, Pathology, Pharmacology, Microbiology, Embryology, Parasitology, Clinical) — always pass when known!' },
        drive_file_id: { type: 'number', description: 'Optional exact Drive file numeric id from list_lectures' },
        week_num: { type: 'number', description: 'Optional RS week number 11-15' },
        kind: { type: 'string', description: 'Optional resource kind filter: "lecture" | "practical" | "sgd" | "formative"' },
      },
    },
  },
  {
    name: 'mark_lecture_studied',
    description: "Mark (or unmark) an RS lecture/SGD/practical PDF as studied in the student's progress tracker.",
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Lecture title or keywords' },
        drive_file_id: { type: 'number', description: 'Optional exact Drive file id' },
        subject: { type: 'string', description: 'Optional subject filter' },
        studied: { type: 'boolean', description: 'true (default) to mark studied, false to unmark' },
      },
    },
  },
  {
    name: 'get_lecture_summary',
    description: 'Fetch a pre-cached concise RS lecture summary (0 extra AI cost) when available, before reading full slides.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'RS lecture title or topic keywords' },
        lang: { type: 'string', enum: ['en', 'ar'], description: 'Summary language: "en" (default) or "ar"' },
      },
      required: ['query'],
    },
  },
  {
    name: 'send_lecture_audio',
    description: 'Send a pre-recorded AI Audio Lecture directly in Telegram chat when available in lecture_audio_recordings (e.g. Histology Lecture 1). Returns an honest error if no recording exists yet.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Lecture topic or title keywords (e.g. "Histology structure of conducting part", "histology 1")' },
      },
      required: ['query'],
    },
  },
  {
    name: 'open_bot_section',
    description: 'Send any live interactive NASU AI bot menu/card with buttons directly in chat whenever a student asks naturally: "overview" (Module Overview PDF/list), "lectures" (/lectures browser), "subjects" (browse RS lectures by subject across all weeks — pass optional `subject` to drop directly into that subject with 1-tap Send All PDFs!), "practicals" (practical PDFs, optional `subject`), "sgds" (SGD PDFs, optional `subject`), "formatives" (all formative quiz PDFs with 1-tap Send All PDFs), "playlists" (/playlists YouTube channels), "streak" (/streak quizzes & weak spots), "smoking" (/smoking project rules & visual examples), "schedule" (/schedule card), "profile" (/profile settings), or "weather" (Ain Shams weather).',
    parameters: {
      type: 'object',
      properties: {
        section: {
          type: 'string',
          enum: [
            'overview',
            'lectures',
            'subjects',
            'practicals',
            'sgds',
            'formatives',
            'playlists',
            'streak',
            'smoking',
            'schedule',
            'profile',
            'weather',
          ],
          description: 'Which interactive bot section to deliver in chat right now',
        },
        subject: {
          type: 'string',
          description: 'Optional subject filter when section is "subjects", "practicals", or "sgds" (e.g. "Microbiology", "Pathology", "Pharmacology", "Physiology", "Anatomy", "Biochemistry")',
        },
      },
      required: ['section'],
    },
  },
  {
    name: 'read_lecture_content',
    description: 'Read ordered slide-by-slide extracted content, equations, clinical pearls, and [DIAGRAM / PHOTO / GRAPH] descriptions of a specific vision-indexed RS lecture (NotebookLM-style). Always call this FIRST when explaining a whole lecture, diagram, histology photo, or building a slide-accurate summary/quiz.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Lecture title or topic keywords (e.g. "Oxygen transport", "Thoracic wall Part 1", "Conducting part Histology")' },
        subject: { type: 'string', description: 'Optional subject (Physiology, Anatomy, Histology, Biochemistry, Pathology, Pharmacology, Microbiology)' },
        chunk_start: { type: 'number', description: 'Zero-based start chunk index for long decks (default 0)' },
        chunk_limit: { type: 'number', description: 'Number of chunks to return (default 8, max 12)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'search_lectures',
    description: 'Search across all vision-indexed RS lecture slides, practicals, and [DIAGRAM] notes by keywords/concepts.',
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
    description: 'Generate and send a SHORT conversational spoken voice note (1-3 sentences, MAX 500 chars, zero markdown or URLs). NEVER use to explain or summarize lectures.',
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
    description: 'Create and immediately send a real downloadable file: valid binary .pdf (English), Word .rtf/.doc (supports Arabic & English cleanly), .md, .csv, .html, or .txt.',
    parameters: {
      type: 'object',
      properties: { file_name: { type: 'string' }, content: { type: 'string' }, caption: { type: 'string' } },
      required: ['file_name', 'content'],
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
    name: 'send_saved_media',
    description: 'Immediately send back the latest video, audio, voice note, photo, or document the user sent or replied to (use when user says "send it now" / "ابعته دلوقتي").',
    parameters: {
      type: 'object',
      properties: {
        caption: { type: 'string', description: 'Optional caption to attach to the media' },
      },
    },
  },
  {
    name: 'schedule_job',
    description:
      'Schedule a one-shot reminder/media delivery or recurring cron task (confirmed_by_user=true required for recurring crons). Supports sending back any user-attached video, audio, voice, photo, or document at the scheduled time.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        kind: { type: 'string', description: '"reminder_burst" or "agent_task"' },
        cron_expr: { type: 'string' },
        delay_minutes: { type: 'number' },
        run_at_iso: { type: 'string', description: 'Optional ISO-8601 timestamp for one-shot delivery, e.g. 2026-11-30T17:00:00+02:00' },
        burst_count: { type: 'number' },
        prompt_or_message: { type: 'string', description: 'Reminder text or caption to send with scheduled media' },
        attach_last_media: { type: 'boolean', description: 'Set true to attach the latest video/audio/voice/photo/document the user sent or replied to' },
        media_type: { type: 'string', description: 'Optional: video, audio, voice, photo, document, video_note, animation' },
        media_file_id: { type: 'string', description: 'Optional Telegram file_id if known' },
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
    name: 'toggle_checkins',
    description: 'Mute or resume daily natural study check-in messages for this user when they ask to stop/pause or resume check-ins.',
    parameters: {
      type: 'object',
      properties: { enabled: { type: 'boolean', description: 'false to mute/stop check-ins, true to resume them' } },
      required: ['enabled'],
    },
  },
  {
    name: 'set_do_not_disturb',
    description: 'Snooze all proactive messages/check-ins/reminders until a specific time or for N hours, turn on quiet mode, or resume.',
    parameters: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['snooze', 'quiet', 'resume'], description: '"snooze" (timed pause), "quiet" (mute check-ins), or "resume" (re-enable)' },
        hours: { type: 'number', description: 'Optional hours to snooze (e.g. 2, 4, 6) when mode is "snooze"' },
        until_iso: { type: 'string', description: 'Optional ISO-8601 Cairo timestamp (e.g. "2026-12-13T13:30:00+02:00") when mode is "snooze"' },
      },
      required: ['mode'],
    },
  },
  {
    name: 'manage_my_profile',
    description: 'Update the student profile directly in chat: study group (1-14), AUC English day, or daily check-in mute state.',
    parameters: {
      type: 'object',
      properties: {
        group_number: { type: 'number', description: 'Optional NASU group number 1-14' },
        auc_day: { type: 'string', description: 'Optional AUC day ("Sunday"-"Thursday" or "none")' },
        checkins_muted: { type: 'boolean', description: 'Optional true to mute check-ins, false to enable' },
      },
    },
  },
  {
    name: 'get_my_study_dashboard',
    description: 'Read the student live RS study state (group, streak, XP, studied count, unstudied RS lectures, pending mistakes, active reminders) to build personalized catch-up plans.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'toggle_student_dms',
    description: 'Enable or disable receiving & sending named direct messages from/to other opted-in classmates through NASU AI.',
    parameters: {
      type: 'object',
      properties: { enabled: { type: 'boolean' } },
      required: ['enabled'],
    },
  },
  {
    name: 'send_student_message',
    description: 'Send a named direct message to another opted-in student through NASU AI (shows your name & group; recipient can reply or block).',
    parameters: {
      type: 'object',
      properties: {
        recipient_name: { type: 'string', description: 'First name or username of the classmate' },
        message: { type: 'string', description: 'Short friendly message text' },
        group_number: { type: 'number', description: 'Optional group number 1-14 if multiple students share the name' },
      },
      required: ['recipient_name', 'message'],
    },
  },
  {
    name: 'block_student_sender',
    description: 'Block or unblock direct messages from a specific student sender.',
    parameters: {
      type: 'object',
      properties: {
        sender_name: { type: 'string' },
        action: { type: 'string', description: '"block" (default) or "unblock"' },
      },
      required: ['sender_name'],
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

const SUBJECT_ALIASES: Array<{ subject: string; patterns: RegExp[] }> = [
  { subject: 'microbiology', patterns: [/\bmicro(?:biology)?\b/i, /مايكرو|ميكرو/] },
  { subject: 'pharmacology', patterns: [/\bpharma(?:cology)?\b/i, /فارما/] },
  { subject: 'physiology', patterns: [/\bphysio(?:logy)?\b/i, /فسيو|فيزيو/] },
  { subject: 'pathology', patterns: [/\bpatho(?:logy)?\b/i, /باثو/] },
  { subject: 'histology', patterns: [/\bhisto(?:logy)?\b/i, /هيستو/] },
  { subject: 'biochemistry', patterns: [/\bbiochem(?:istry)?\b/i, /بايو/] },
  { subject: 'anatomy', patterns: [/\banat(?:omy)?\b/i, /أناتومي|اناتومي/] },
  { subject: 'clinical', patterns: [/\bclinical\b/i, /كلينيكال/] },
  { subject: 'parasitology', patterns: [/\bpara(?:sitology)?\b/i, /بارا/] },
];

const MEDICAL_SYNONYMS: Array<[RegExp, string[]]> = [
  [/\btb\b|\btuberculosis\b/i, ['tb', 'tuberculosis']],
  [/\burtis?\b|\bupper\b/i, ['urti', 'urtis', 'upper']],
  [/\bcopd\b|\bobstructive\b/i, ['copd', 'obstructive']],
  [/\bpfts?\b|pulmonary\s+function/i, ['pft', 'pulmonary', 'function']],
  [/\bv\/?q\b|ventilation[\s-]+perfusion/i, ['ventilation', 'perfusion']],
  [/\bo2\b|\boxygen\b/i, ['oxygen', 'o2']],
  [/\bco2\b|carbon\s+dioxide/i, ['co2', 'carbon']],
  [/\babg\b|acid[\s-]+base/i, ['abg', 'acid', 'base']],
  [/\betc\b|electron\s+transport/i, ['electron', 'transport', 'chain']],
  [/\basthma\b/i, ['asthma', 'bronchial']],
];

function escapeRegexLiteral(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tokenMatchesText(tok: string, hay: string): boolean {
  if (!tok) return false;
  if (tok.length <= 3 || /^\d+$/.test(tok)) {
    return new RegExp(`(?:^|[^a-z0-9])${escapeRegexLiteral(tok)}(?:$|[^a-z0-9])`, 'i').test(hay);
  }
  return hay.includes(tok);
}

export interface DriveFileMatchResult<T> {
  file: T;
  score: number;
  topicScore: number;
}

export function scoreDriveFileMatch<
  T extends { id?: number; subject: string; title: string; kind?: string; week_num?: number; drive_url?: string }
>(
  files: T[],
  rawQ: string,
  opts?: { weekNum?: number; wantKind?: string; requireFileUrl?: boolean; subject?: string; disambiguateCrossSubject?: boolean }
): { best: DriveFileMatchResult<T> | null; candidates: DriveFileMatchResult<T>[] } {
  const qClean = String(rawQ || '').trim();
  const qLow = qClean.toLowerCase();
  const wantKind = (opts?.wantKind || '').trim().toLowerCase();
  const explicitNonLecture = /\b(?:practical|lab|checklist|sgd|cbl|case|formative|quiz|prelab|museum|ospe)\b|عملي|سكشن|لاب/i.test(qLow);

  const detectedSet = new Set(
    SUBJECT_ALIASES.filter((s) => s.patterns.some((p) => p.test(qClean))).map((s) => s.subject)
  );
  const optSubj = String(opts?.subject || '').trim();
  if (optSubj) {
    const matchedAliases = SUBJECT_ALIASES.filter((s) => s.patterns.some((p) => p.test(optSubj))).map((s) => s.subject);
    if (matchedAliases.length > 0) {
      for (const a of matchedAliases) detectedSet.add(a);
    } else {
      detectedSet.add(optSubj.toLowerCase());
    }
  }
  const detectedSubjects = Array.from(detectedSet);
  const subjectWordSet = new Set([
    'micro', 'microbiology', 'pharma', 'pharmacology', 'physio', 'physiology', 'patho', 'pathology',
    'histo', 'histology', 'biochem', 'biochemistry', 'anat', 'anatomy', 'clinical', 'para', 'parasitology',
    'the', 'and', 'for', 'with', 'part', 'lec', 'lecture', 'lectures', 'nasu', 'pdf', 'slides', 'sheet',
    'file', 'files', 'module', 'rs', 'week', 'w', 'of', 'in', 'on', 'to', 'a', 'an', 'drug', 'therapy',
  ]);
  const rawTokens = qLow
    .replace(/[^a-z0-9\u0600-\u06ff]+/gi, ' ')
    .split(/\s+/)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .filter((w) => w.length >= 2 || /^\d+$/.test(w));

  const topicTokens = new Set(
    rawTokens.filter((w) => !subjectWordSet.has(w) && !/^[\u0600-\u06ff]+$/.test(w))
  );
  // Keep "drug" / "therapy" if no other topic token exists
  if (topicTokens.size === 0) {
    for (const w of rawTokens) {
      if ((w === 'drug' || w === 'therapy' || w === 'cough' || w === 'tb') && !detectedSubjects.includes(w)) {
        topicTokens.add(w);
      }
    }
  }
  // Expand medical synonyms
  const synGroups: string[][] = [];
  for (const [re, expansions] of MEDICAL_SYNONYMS) {
    if (re.test(qClean)) {
      synGroups.push(expansions);
      for (const ex of expansions) topicTokens.add(ex);
    }
  }
  // Extract explicit part/number from query (ignore week numbers like "w12" or "week 12")
  const qNoWeeks = qLow.replace(/\b(?:week|w)\s*\d+\b/gi, ' ').replace(/([a-z])(\d)/gi, '$1 $2');
  const qPartNums = Array.from(new Set(qNoWeeks.match(/\b([1-9])\b/g) || []));

  const scored: DriveFileMatchResult<T>[] = [];
  for (const f of files) {
    if (opts?.requireFileUrl && !/\/file\/d\/[^/?#]+/.test(f.drive_url || '')) continue;
    if (opts?.weekNum && f.week_num !== opts.weekNum) continue;
    const fKind = (f.kind || '').toLowerCase();
    if (wantKind && fKind !== wantKind) continue;

    const titleLow = (f.title || '').toLowerCase().replace(/_/g, ' ').replace(/([a-z])(\d)/gi, '$1 $2');
    const subjLow = (f.subject || '').toLowerCase();

    let subjBonus = 0;
    if (detectedSubjects.length > 0) {
      if (detectedSubjects.some((ds) => subjLow.includes(ds))) {
        subjBonus = 10;
      } else {
        // Strong explicit subject mismatch penalty so "Microbiology TB" never picks Pharmacology TB
        subjBonus = -12;
      }
    }

    let topicScore = 0;
    const matchedSynGroups = new Set<number>();
    if (qClean.length >= 3 && titleLow.includes(qLow) && detectedSubjects.length === 0) {
      topicScore += 6;
    }
    for (const tok of topicTokens) {
      if (/^\d+$/.test(tok)) continue; // handled by part-number logic below
      if (tokenMatchesText(tok, titleLow)) {
        topicScore += tok.length >= 5 ? 4 : tok.length >= 3 ? 3 : 2;
      }
    }
    synGroups.forEach((grp, idx) => {
      if (grp.some((term) => tokenMatchesText(term, titleLow))) {
        matchedSynGroups.add(idx);
      }
    });
    topicScore += matchedSynGroups.size * 3;

    // Part number matching (e.g. "Asthma 2" strongly prefers title with "2", penalizes title with "1" or "3")
    let partScore = 0;
    if (qPartNums.length > 0 && topicScore > 0) {
      const titleNums = Array.from(new Set(titleLow.replace(/\b(?:week|w)\s*\d+\b/gi, ' ').match(/\b([1-9])\b/g) || []));
      if (qPartNums.some((n) => titleNums.includes(n))) {
        partScore += 5;
      } else if (titleNums.length > 0) {
        partScore -= 4;
      }
    }

    let kindBonus = 0;
    if (!wantKind && !explicitNonLecture) {
      if (fKind === 'lecture') kindBonus = 3;
      else if (fKind === 'practical' || fKind === 'sgd' || fKind === 'formative') kindBonus = -3;
    } else if (explicitNonLecture && (fKind === 'practical' || fKind === 'sgd' || fKind === 'formative')) {
      kindBonus = 3;
    }

    const total = topicScore + subjBonus + partScore + kindBonus;
    scored.push({ file: f, score: total, topicScore });
  }

  scored.sort((a, b) => b.score - a.score || b.topicScore - a.topicScore);
  const topTopicMatches = scored.filter((s) => s.topicScore > 0);
  if (opts?.disambiguateCrossSubject && detectedSubjects.length === 0 && topTopicMatches.length >= 2) {
    const first = topTopicMatches[0];
    const second = topTopicMatches[1];
    if (
      (first.file.kind || '').toLowerCase() === 'lecture' &&
      (second.file.kind || '').toLowerCase() === 'lecture' &&
      (first.file.subject || '').toLowerCase() !== (second.file.subject || '').toLowerCase() &&
      first.score - second.score <= 1
    ) {
      return { best: null, candidates: topTopicMatches.slice(0, 5) };
    }
  }
  const best = topTopicMatches.length > 0 ? topTopicMatches[0] : null;
  const fallbackPool =
    detectedSubjects.length > 0
      ? scored.filter((s) => detectedSubjects.some((ds) => (s.file.subject || '').toLowerCase().includes(ds)))
      : scored;
  const candidates = (topTopicMatches.length > 0 ? topTopicMatches : fallbackPool).slice(0, 5);
  return { best, candidates };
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

    case 'set_my_auc_day': {
      const raw = String(args.day || '').trim().toLowerCase();
      const val =
        raw.includes('sun') || raw.includes('احد') || raw.includes('أحد')
          ? 'Sunday'
          : raw.includes('tue') || raw.includes('ثلاث') || raw.includes('تلات')
            ? 'Tuesday'
            : raw === 'none' || raw === 'clear' || raw === 'off'
              ? ''
              : null;
      if (val === null) {
        return JSON.stringify({ error: 'day must be Sunday, Tuesday, or none' });
      }
      await ctx.db.setSetting(`auc_day:${ctx.chatJid}`, val);
      return JSON.stringify({ saved: true, auc_day: val || null });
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
        const cutoff = cairoDateStr(0, tz);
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
            return startMinutes(a.start_time) - startMinutes(b.start_time);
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
      const mod = normalizeModuleCode(args.module ? String(args.module) : 'RS');
      const subj = args.subject ? String(args.subject).trim() : undefined;
      const wk = args.week_num != null && Number.isFinite(Number(args.week_num)) ? Math.trunc(Number(args.week_num)) : undefined;
      if (mod !== 'CVS') {
        const rs = await ctx.db.listRsCurriculum({ weekNum: wk, subject: subj, moduleCode: mod });
        const flippedEntries = rs.timetableLectures.filter((t) => t.session_type.toLowerCase() === 'flipped');
        const driveFiles = args.resource_type
          ? rs.driveFiles.filter((f) => f.kind === String(args.resource_type).trim().toLowerCase())
          : rs.driveFiles;
        return JSON.stringify({
          module: rs.moduleCode,
          drive_files_count: driveFiles.length,
          drive_files: driveFiles.map((f) => ({
            drive_file_id: f.id,
            week: f.week_num || null,
            subject: f.subject,
            kind: f.kind,
            is_flipped:
              /\bflipped\b/i.test(f.title) ||
              ((f.kind || '').toLowerCase() === 'lecture' &&
                flippedEntries.some((t) => matchTimetableCourseToDriveFile(t.course, f))),
            title: f.title,
            drive_url: f.drive_url,
          })),
          timetable_and_flipped_count: rs.timetableLectures.length,
          timetable_and_flipped: rs.timetableLectures,
        });
      }
      const list = await ctx.db.listLectures(subj, args.resource_type ? String(args.resource_type) : undefined);
      const cvsCur = await ctx.db.listRsCurriculum({ subject: subj, moduleCode: 'CVS' });
      return JSON.stringify({
        module: 'CVS',
        drive_files: cvsCur.driveFiles.map((f) => ({
          drive_file_id: f.id,
          subject: f.subject,
          kind: f.kind,
          title: f.title,
          drive_url: f.drive_url,
        })),
        indexed_count: list.length,
        indexed_lectures: list.map((l) => ({
          subject: l.subject,
          resource_type: l.resource_type,
          lecture_no: l.lecture_no,
          title: l.title,
          instructor: l.instructor,
        })),
      });
    }

    case 'send_lecture_pdf': {
      const explicitId = args.drive_file_id != null && Number.isFinite(Number(args.drive_file_id)) ? Math.trunc(Number(args.drive_file_id)) : undefined;
      if (explicitId && ctx.sendDrivePdf) {
        const res = await ctx.sendDrivePdf(explicitId);
        if (res.ok) {
          return JSON.stringify({ sent: true, drive_file_id: explicitId, title: res.title, drive_url: res.driveUrl });
        }
      }
      const rawQ = String(args.query || '').trim();
      const subj = args.subject ? String(args.subject).trim() : undefined;
      const wk = args.week_num != null && Number.isFinite(Number(args.week_num)) ? Math.trunc(Number(args.week_num)) : undefined;
      const wantKind = args.kind ? String(args.kind).trim().toLowerCase() : '';
      if (!rawQ) return JSON.stringify({ sent: false, error: 'query or valid drive_file_id required' });
      const rsFiles = await ctx.db.listModuleDriveFiles('RS');
      let matched = scoreDriveFileMatch(rsFiles, rawQ, {
        subject: subj,
        weekNum: wk,
        wantKind,
        requireFileUrl: true,
        disambiguateCrossSubject: true,
      });
      if (!matched.best && wk != null) {
        matched = scoreDriveFileMatch(rsFiles, rawQ, {
          subject: subj,
          wantKind,
          requireFileUrl: true,
          disambiguateCrossSubject: true,
        });
      }
      if (!matched.best) {
        return JSON.stringify({
          sent: false,
          error: 'No exact matching RS PDF found — pick the right drive_file_id from candidates and retry send_lecture_pdf, or tell student to check /lectures.',
          candidates: matched.candidates.map((c) => ({
            drive_file_id: c.file.id,
            subject: c.file.subject,
            week: c.file.week_num,
            kind: c.file.kind,
            title: c.file.title,
          })),
        });
      }
      const best = matched.best.file;
      if (ctx.sendDrivePdf) {
        const res = await ctx.sendDrivePdf(best.id);
        return JSON.stringify({
          sent: res.ok,
          drive_file_id: best.id,
          title: res.title,
          kind: best.kind,
          week: best.week_num,
          subject: best.subject,
          drive_url: res.driveUrl,
          ...(res.error ? { error: res.error } : {}),
        });
      }
      return JSON.stringify({ sent: false, drive_file_id: best.id, title: best.title, drive_url: best.drive_url });
    }

    case 'mark_lecture_studied': {
      const explicitId =
        args.drive_file_id != null && Number.isFinite(Number(args.drive_file_id))
          ? Math.trunc(Number(args.drive_file_id))
          : undefined;
      const rawQ = String(args.query || '').trim();
      const subj = args.subject ? String(args.subject).trim() : undefined;
      const studied = args.studied === false ? false : true;
      let file = explicitId ? await ctx.db.getDriveFileById(explicitId) : null;
      if (!file && rawQ) {
        const rsFiles = await ctx.db.listModuleDriveFiles('RS');
        const matched = scoreDriveFileMatch(rsFiles, rawQ, { subject: subj });
        file = matched.best?.file || null;
      }
      if (!file) {
        return JSON.stringify({ ok: false, error: 'Could not find matching RS lecture to update progress.' });
      }
      const res = await ctx.db.setLectureStudied(ctx.chatJid, file.id, studied);
      return JSON.stringify({
        ok: true,
        drive_file_id: file.id,
        title: file.title,
        subject: file.subject,
        studied: res.studied,
      });
    }

    case 'get_lecture_summary': {
      const rawQ = String(args.query || '').trim();
      const lang: 'en' | 'ar' = String(args.lang || 'en').toLowerCase() === 'ar' ? 'ar' : 'en';
      if (!rawQ) return JSON.stringify({ found: false, error: 'query required' });
      const rsFiles = await ctx.db.listModuleDriveFiles('RS');
      const matched = scoreDriveFileMatch(rsFiles, rawQ, { wantKind: 'lecture' });
      if (!matched.best) {
        const anyMatched = scoreDriveFileMatch(rsFiles, rawQ);
        if (!anyMatched.best) return JSON.stringify({ found: false });
        const fallbackFile = anyMatched.best.file;
        const cachedAny = await ctx.db.getLectureSummary(fallbackFile.id, lang);
        if (cachedAny?.summary_html) {
          return JSON.stringify({
            found: true,
            cached: true,
            drive_file_id: fallbackFile.id,
            title: fallbackFile.title,
            lang,
            summary: cachedAny.summary_html.replace(/<[^>]+>/g, ''),
          });
        }
        return JSON.stringify({
          found: true,
          cached: false,
          drive_file_id: fallbackFile.id,
          title: fallbackFile.title,
          hint: 'Not cached yet — call read_lecture_content for indexed slides or tell student to tap 🧠 Quick Summary inside /lectures.',
        });
      }
      const best = matched.best.file;
      const cached = await ctx.db.getLectureSummary(best.id, lang);
      if (cached?.summary_html) {
        return JSON.stringify({
          found: true,
          cached: true,
          drive_file_id: best.id,
          title: best.title,
          lang,
          summary: cached.summary_html.replace(/<[^>]+>/g, ''),
        });
      }
      return JSON.stringify({
        found: true,
        cached: false,
        drive_file_id: best.id,
        title: best.title,
        hint: 'Not cached yet — call read_lecture_content for indexed slides or tell student to tap 🧠 Quick Summary inside /lectures.',
      });
    }

    case 'send_lecture_audio': {
      const q = String(args.query || '').trim();
      if (!q) return JSON.stringify({ sent: false, error: 'query required' });
      if (!ctx.sendLectureAudio) {
        return JSON.stringify({ sent: false, error: 'Lecture audio delivery unavailable right now.' });
      }
      const res = await ctx.sendLectureAudio(q);
      return JSON.stringify({
        sent: res.ok,
        ...(res.title ? { title: res.title } : {}),
        ...(res.error ? { error: res.error } : {}),
      });
    }

    case 'open_bot_section': {
      const allowed = [
        'overview',
        'lectures',
        'subjects',
        'practicals',
        'sgds',
        'formatives',
        'playlists',
        'streak',
        'smoking',
        'schedule',
        'profile',
        'weather',
      ] as const;
      type AllowedSection = (typeof allowed)[number];
      const sec = String(args.section || '').trim().toLowerCase() as AllowedSection;
      if (!allowed.includes(sec)) {
        return JSON.stringify({
          ok: false,
          error: `Invalid section. Use ${allowed.join(', ')}.`,
        });
      }
      if (!ctx.sendBotSection) {
        return JSON.stringify({ ok: false, error: 'Section delivery unavailable right now.' });
      }
      const subject = args.subject ? String(args.subject).trim() : undefined;
      const res = await ctx.sendBotSection(sec, subject);
      return JSON.stringify(res);
    }

    case 'read_lecture_content': {
      const q = String(args.query || '').trim();
      if (!q) return JSON.stringify({ indexed: false, error: 'query required' });
      const subj = args.subject ? String(args.subject).trim() : undefined;
      const start = Math.max(0, Math.trunc(Number(args.chunk_start || 0)));
      const lim = Math.min(10, Math.max(1, Math.trunc(Number(args.chunk_limit || 5))));
      const hit = await ctx.db.getLectureChunksByQuery(q, subj, 'RS');
      if (!hit) {
        return JSON.stringify({
          indexed: false,
          error:
            'This RS lecture is not vision-indexed yet. State honestly that you do not have full slide-by-slide access to this specific lecture yet.',
        });
      }
      const dfMatch = hit.lecture.id.match(/^rs_df_(\d+)$/);
      const driveFileId = dfMatch ? Number(dfMatch[1]) : undefined;
      const slice = hit.chunks.slice(start, start + lim);
      let joined = slice.map((c) => c.content).join('\n\n');
      if (joined.length > 12_000) joined = `${joined.slice(0, 11_950)}\n...[truncated chunk window]`;
      return JSON.stringify({
        indexed: true,
        ...(driveFileId ? { drive_file_id: driveFileId } : {}),
        title: hit.lecture.title,
        subject: hit.lecture.subject,
        week: hit.lecture.lecture_no,
        total_chunks: hit.chunks.length,
        returned_chunks: slice.length,
        chunk_start: start,
        has_more: start + slice.length < hit.chunks.length,
        ...(start + slice.length < hit.chunks.length ? { next_chunk_start: start + slice.length } : {}),
        content: joined,
      });
    }

    case 'search_lectures': {
      const hits = await ctx.db.searchLectures(
        String(args.query || '*'),
        args.subject ? String(args.subject) : undefined,
        Math.min(8, Math.max(1, Number(args.limit || 5))),
        args.resource_type ? String(args.resource_type) : undefined,
        undefined,
        'RS'
      );
      return JSON.stringify({
        count: hits.length,
        hits: hits.map(({ lecture_id, ...safe }) => {
          const dfMatch = lecture_id.match(/^rs_df_(\d+)$/);
          return {
            ...safe,
            ...(dfMatch ? { drive_file_id: Number(dfMatch[1]) } : {}),
          };
        }),
      });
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
        drive_files: b.driveFiles,
        lecture_videos: b.videos,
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
      if (text.length > MAX_VOICE_NOTE_CHARS) {
        return JSON.stringify({
          error: 'voice_script_too_long',
          max_chars: MAX_VOICE_NOTE_CHARS,
          note: 'Live voice notes are strictly capped at short 1-3 sentence conversational replies. Reply in clean text instead — never explain lectures in voice.',
        });
      }
      if (ctx.checkAndConsumeVoiceQuota) {
        const okQuota = await ctx.checkAndConsumeVoiceQuota();
        if (!okQuota) {
          return JSON.stringify({
            error: 'voice_quota_reached',
            note: 'Daily voice quota reached. Reply cleanly in text.',
          });
        }
      }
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
        } catch (err) {
          await ctx.deliverText?.(text).catch(() => {});
          throw err;
        } finally {
          ACTIVE_VOICE_LOCKS.delete(ctx.chatJid);
        }
      });
      return JSON.stringify({ queued: true, background: true });
    }

    case 'create_file': {
      let fname = String(args.file_name || 'notes.txt').replace(/[^a-zA-Z0-9._-]/g, '-');
      const content = String(args.content || '');
      if (!content.trim()) return JSON.stringify({ error: 'content cannot be empty' });
      const caption = args.caption ? String(args.caption) : undefined;
      let ext = (fname.split('.').pop() || 'txt').toLowerCase();
      if (ctx.userRequestedPdf && (ext === 'md' || ext === 'txt') && !hasArabicChars(content)) {
        fname = fname.replace(/\.(?:md|txt)$/i, '.pdf');
        ext = 'pdf';
      }
      const docTitle = fname.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');

      void ctx.sendAction?.('upload_document').catch(() => {});

      let bytes: Uint8Array;
      let mime = 'text/plain; charset=utf-8';
      let note = '';

      if (ext === 'pdf') {
        if (hasArabicChars(content)) {
          // Helvetica PDF lacks Arabic glyphs; deliver a real Word-compatible RTL RTF so Arabic renders cleanly without corruption
          fname = fname.replace(/\.pdf$/i, '.rtf');
          bytes = generateWordRtfBytes(docTitle, content);
          mime = 'application/rtf';
          note = 'Sent as .rtf (opens natively in Word/Pages/QuickLook with crisp Arabic text)';
        } else {
          bytes = generatePdfBytes(docTitle, content);
          mime = 'application/pdf';
        }
      } else if (ext === 'doc' || ext === 'docx' || ext === 'rtf') {
        fname = fname.replace(/\.(?:doc|docx)$/i, '.rtf');
        bytes = generateWordRtfBytes(docTitle, content);
        mime = 'application/rtf';
        note = 'Sent as Word-compatible .rtf document';
      } else {
        mime =
          ext === 'html'
            ? 'text/html; charset=utf-8'
            : ext === 'csv'
              ? 'text/csv; charset=utf-8'
              : ext === 'json'
                ? 'application/json; charset=utf-8'
                : 'text/plain; charset=utf-8';
        bytes = new TextEncoder().encode(content);
      }

      await ctx.deliverDocument(bytes, fname, mime, caption);
      await ctx.db.incrementUsage(cairoDateStr(0, tz), 'files_pdf');
      return JSON.stringify({ sent: true, file_name: fname, bytes: bytes.byteLength, ...(note ? { note } : {}) });
    }

    case 'generate_image': {
      return JSON.stringify({
        ok: false,
        error: 'Image generation is disabled. Tell the student honestly you cannot generate images.',
      });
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

    case 'send_saved_media': {
      let mediaType = ctx.latestMedia?.type || '';
      let mediaFileId = ctx.latestMedia?.fileId || '';
      if (!mediaType || !mediaFileId) {
        const savedRaw = await ctx.db.getSetting(`last_media:${ctx.chatJid}`);
        if (savedRaw) {
          try {
            const saved = JSON.parse(savedRaw) as { type?: string; fileId?: string };
            if (saved.type && saved.fileId) {
              mediaType = saved.type;
              mediaFileId = saved.fileId;
            }
          } catch {
            // ignore
          }
        }
      }
      if (!mediaType || !mediaFileId) {
        return JSON.stringify({ error: 'No recent video, audio, photo, or file found to send.' });
      }
      const cap = args.caption ? String(args.caption).trim() : undefined;
      await ctx.deliverMediaByFileId?.(mediaType, mediaFileId, cap);
      return JSON.stringify({ sent_immediately: true, media_type: mediaType });
    }

    case 'schedule_job': {
      const jobName = String(args.name || 'Reminder').trim();
      const kind = args.kind === 'reminder_burst' ? 'reminder_burst' : 'agent_task';
      const cronExpr = args.cron_expr ? String(args.cron_expr).trim() : null;
      const delayMinutes = args.delay_minutes != null ? Number(args.delay_minutes) : null;
      const runAtIso = args.run_at_iso ? String(args.run_at_iso).trim() : null;
      const burstCount = Math.min(5, Math.max(1, Number(args.burst_count || 1)));
      const promptOrMessage = String(args.prompt_or_message || jobName).trim();
      const confirmed = Boolean(args.confirmed_by_user);

      let mediaType = args.media_type ? String(args.media_type).trim() : '';
      let mediaFileId = args.media_file_id ? String(args.media_file_id).trim() : '';
      if ((!mediaType || !mediaFileId) && Boolean(args.attach_last_media)) {
        if (ctx.latestMedia?.type && ctx.latestMedia?.fileId) {
          mediaType = ctx.latestMedia.type;
          mediaFileId = ctx.latestMedia.fileId;
        } else {
          const savedRaw = await ctx.db.getSetting(`last_media:${ctx.chatJid}`);
          if (savedRaw) {
            try {
              const saved = JSON.parse(savedRaw) as { type?: string; fileId?: string };
              if (saved.type && saved.fileId) {
                mediaType = saved.type;
                mediaFileId = saved.fileId;
              }
            } catch {
              // ignore
            }
          }
        }
      }

      if (cronExpr && !confirmed) {
        const approvalId = `appr_${crypto.randomUUID().slice(0, 8)}`;
        await ctx.db.createPendingApproval(
          approvalId,
          ctx.chatJid,
          'schedule_recurring',
          `${jobName} (${cronExpr})`,
          JSON.stringify({ jobName, kind, cronExpr, promptOrMessage, mediaType, mediaFileId })
        );
        return JSON.stringify({ activated: false, requires_user_approval: true, approval_id: approvalId });
      }

      const jobId = `job_${crypto.randomUUID().slice(0, 8)}`;
      let runAt: number | null = null;
      if (cronExpr) {
        const existingJobs = await ctx.db.listJobs(true, ctx.chatJid);
        const dup = existingJobs.find(
          (j) =>
            j.enabled === 1 &&
            (j.cron_expr || '').trim() === cronExpr &&
            j.name.trim().toLowerCase() === jobName.toLowerCase()
        );
        if (dup) {
          await ctx.db.upsertJob({
            id: dup.id,
            chat_jid: ctx.chatJid,
            name: jobName,
            kind,
            cron_expr: cronExpr,
            run_at: null,
            payload_json: JSON.stringify({ promptOrMessage, burstCount, mediaType, mediaFileId }),
            enabled: 1,
          });
          return JSON.stringify({
            activated: true,
            deduplicated: true,
            job_id: dup.id,
            name: jobName,
            kind,
            cron_expr: cronExpr,
            has_media: Boolean(mediaType && mediaFileId),
          });
        }
      }
      if (!cronExpr) {
        if (runAtIso) {
          const parsedTs = Date.parse(runAtIso);
          if (Number.isFinite(parsedTs)) runAt = parsedTs;
        }
        if (runAt === null && delayMinutes != null) {
          if (delayMinutes <= 0.1 && mediaType && mediaFileId && ctx.deliverMediaByFileId) {
            await ctx.deliverMediaByFileId(mediaType, mediaFileId, promptOrMessage);
            return JSON.stringify({ sent_immediately: true, media_type: mediaType });
          }
          runAt = Date.now() + Math.max(0.5, delayMinutes) * 60_000;
        }
        if (runAt === null) {
          return JSON.stringify({ error: 'Invalid schedule timing: provide a valid future run_at_iso, delay_minutes, or cron_expr.' });
        }
      }
      await ctx.db.upsertJob({
        id: jobId,
        chat_jid: ctx.chatJid,
        name: jobName,
        kind,
        cron_expr: cronExpr,
        run_at: runAt,
        payload_json: JSON.stringify({
          burstCount,
          promptOrMessage,
          ...(mediaType && mediaFileId ? { mediaType, mediaFileId } : {}),
        }),
        enabled: 1,
      });
      const pending = await ctx.db.getLatestPendingApproval(ctx.chatJid);
      if (pending && pending.action_type === 'schedule_recurring') {
        await ctx.db.resolvePendingApproval(pending.id, 'approved');
      }
      return JSON.stringify({
        activated: true,
        jobId,
        cron_expr: cronExpr,
        run_at: runAt,
        media_attached: Boolean(mediaType && mediaFileId),
        media_type: mediaType || null,
      });
    }

    case 'list_scheduled_jobs': {
      return JSON.stringify({ jobs: await ctx.db.listJobs(true, ctx.chatJid) });
    }

    case 'cancel_scheduled_job': {
      const id = String(args.job_id || '').trim();
      const myJobs = await ctx.db.listJobs(false, ctx.chatJid);
      if (!myJobs.some((j) => j.id === id)) {
        return JSON.stringify({ cancelled: false, error: 'Job not found in your scheduled reminders.' });
      }
      await ctx.db.deleteJob(id);
      return JSON.stringify({ cancelled: true, jobId: id });
    }

    case 'toggle_checkins': {
      const enabled = Boolean(args.enabled);
      await ctx.db.setSetting(`checkins_muted:${ctx.chatJid}`, enabled ? 'off' : 'on');
      return JSON.stringify({ checkins_enabled: enabled });
    }

    case 'set_do_not_disturb': {
      const mode = String(args.mode || '').trim().toLowerCase();
      if (mode === 'snooze') {
        const nowMs = Date.now();
        let untilMs = 0;
        if (args.until_iso) {
          const parsed = Date.parse(String(args.until_iso));
          if (Number.isFinite(parsed)) untilMs = parsed;
        }
        if (!untilMs) {
          const hrs = Math.max(0.25, Math.min(168, Number(args.hours || 4) || 4));
          untilMs = nowMs + Math.round(hrs * 3600_000);
        }
        untilMs = Math.max(nowMs + 15 * 60_000, Math.min(nowMs + 7 * 86_400_000, untilMs));
        await ctx.db.setSetting(`dnd_until:${ctx.chatJid}`, String(untilMs));
        const untilCairo = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(untilMs));
        return JSON.stringify({ ok: true, mode: 'snooze', dnd_until_ms: untilMs, dnd_until_cairo: untilCairo });
      }
      if (mode === 'quiet') {
        await ctx.db.setSetting(`checkins_muted:${ctx.chatJid}`, 'on');
        return JSON.stringify({ ok: true, mode: 'quiet', checkins_muted: true });
      }
      if (mode === 'resume') {
        await Promise.all([
          ctx.db.setSetting(`dnd_until:${ctx.chatJid}`, '0'),
          ctx.db.setSetting(`checkins_muted:${ctx.chatJid}`, 'off'),
        ]);
        return JSON.stringify({ ok: true, mode: 'resume', checkins_muted: false, dnd_until_ms: 0 });
      }
      return JSON.stringify({ ok: false, error: 'mode must be snooze, quiet, or resume' });
    }

    case 'manage_my_profile': {
      const updated: Record<string, unknown> = {};
      if (args.group_number != null && Number.isFinite(Number(args.group_number))) {
        const g = Math.trunc(Number(args.group_number));
        if (g < 1 || g > 14) return JSON.stringify({ ok: false, error: 'group_number must be between 1 and 14' });
        await ctx.db.setUserGroup(ctx.chatJid, g);
        updated.group_number = g;
      }
      if (args.auc_day != null) {
        const raw = String(args.auc_day).trim().toLowerCase();
        const dayVal =
          raw.includes('sun') || raw.includes('احد') || raw.includes('أحد')
            ? 'Sunday'
            : raw.includes('mon') || raw.includes('اثن') || raw.includes('تن')
              ? 'Monday'
              : raw.includes('tue') || raw.includes('ثلاث') || raw.includes('تلات')
                ? 'Tuesday'
                : raw.includes('wed') || raw.includes('اربع')
                  ? 'Wednesday'
                  : raw.includes('thu') || raw.includes('خميس')
                    ? 'Thursday'
                    : raw === 'none' || raw === 'clear' || raw === 'off' || raw === ''
                      ? ''
                      : null;
        if (dayVal === null) return JSON.stringify({ ok: false, error: 'Invalid auc_day' });
        await ctx.db.setSetting(`auc_day:${ctx.chatJid}`, dayVal);
        updated.auc_day = dayVal || null;
      }
      if (args.checkins_muted != null) {
        const muted = Boolean(args.checkins_muted);
        await ctx.db.setSetting(`checkins_muted:${ctx.chatJid}`, muted ? 'on' : 'off');
        updated.checkins_muted = muted;
      }
      const user = await ctx.db.getUser(ctx.chatJid);
      return JSON.stringify({
        ok: true,
        updated,
        profile: { group_number: user?.group_number ?? null },
      });
    }

    case 'get_my_study_dashboard': {
      const dayKey = cairoDateStr(0, tz);
      const yestKey = cairoDateStr(-1, tz);
      const [user, aucDay, mutedRaw, dndRaw, gam, studiedIds, rsFiles, mistakes, jobs] = await Promise.all([
        ctx.db.getUser(ctx.chatJid),
        ctx.db.getSetting(`auc_day:${ctx.chatJid}`),
        ctx.db.getSetting(`checkins_muted:${ctx.chatJid}`),
        ctx.db.getSetting(`dnd_until:${ctx.chatJid}`),
        ctx.db.getUserGamification(ctx.chatJid, dayKey, yestKey),
        ctx.db.listStudiedLectureIdsForModule(ctx.chatJid, 'RS'),
        ctx.db.listModuleDriveFiles('RS'),
        ctx.db.listUserMistakes(ctx.chatJid, 20),
        ctx.db.listJobs(false, ctx.chatJid),
      ]);
      const studiedSet = new Set(studiedIds);
      const rsLectures = rsFiles.filter(
        (f) => f.kind === 'lecture' && !f.drive_id.startsWith('video_only:') && !f.drive_id.startsWith('rs_vid_')
      );
      const unstudied = rsLectures
        .filter((f) => !studiedSet.has(f.id))
        .sort((a, b) => (a.week_num || 99) - (b.week_num || 99) || a.subject.localeCompare(b.subject));
      const dndUntilMs = Number(dndRaw || 0) || 0;
      return JSON.stringify({
        group_number: user?.group_number ?? null,
        auc_day: aucDay || null,
        checkins_muted: mutedRaw === 'on',
        dnd_until_ms: dndUntilMs > Date.now() ? dndUntilMs : 0,
        streak: gam.current_streak,
        xp: gam.xp,
        studied_count: Math.min(studiedIds.length, rsLectures.length),
        total_rs_lectures: rsLectures.length,
        unstudied_rs_lectures: unstudied.slice(0, 18).map((f) => ({
          id: f.id,
          week: f.week_num,
          subject: f.subject,
          title: f.title,
        })),
        due_mistakes_count: mistakes.length,
        active_reminders: jobs.length,
      });
    }

    case 'toggle_student_dms': {
      const enabled = Boolean(args.enabled);
      await ctx.db.setSetting(`student_dms_optin:${ctx.chatJid}`, enabled ? 'on' : 'off');
      return JSON.stringify({ student_dms_optin: enabled });
    }

    case 'send_student_message': {
      const recName = String(args.recipient_name || '').trim();
      const messageText = String(args.message || '').trim();
      const grpFilter =
        args.group_number != null && Number.isFinite(Number(args.group_number))
          ? Math.trunc(Number(args.group_number))
          : undefined;
      if (!recName || !messageText) {
        return JSON.stringify({ error: 'recipient_name and message are required' });
      }
      if (!ctx.sendStudentDm) {
        return JSON.stringify({ error: 'Student DMs unavailable right now.' });
      }

      const [senderUser, senderOptIn, dayUsage] = await Promise.all([
        ctx.db.getUser(ctx.chatJid),
        ctx.db.getSetting(`student_dms_optin:${ctx.chatJid}`),
        ctx.db.getDailyUsage(cairoDateStr(0, tz)),
      ]);
      if (senderOptIn !== 'on') {
        return JSON.stringify({
          error: 'sender_not_opted_in',
          note: 'Turn on Student DMs in /profile or ask me to enable Student DMs first.',
        });
      }
      const dmUsed = dayUsage[`user_student_dm:${ctx.chatJid}`] || 0;
      if (dmUsed >= 5) {
        return JSON.stringify({ error: 'Daily limit of 5 student messages reached for today.' });
      }

      const candidates = await ctx.db.listUsersFiltered({
        search: recName.replace(/^@/, ''),
        groupNumber: grpFilter,
        limit: 50,
      });
      const optedInMatches: Array<{ chat_jid: string; first_name: string; username: string; group_number: number | null }> = [];
      for (const u of candidates) {
        if (!u.chat_jid.startsWith('tg:') || u.chat_jid === ctx.chatJid) continue;
        const opt = await ctx.db.getSetting(`student_dms_optin:${u.chat_jid}`);
        if (opt === 'on') optedInMatches.push(u);
      }

      if (!optedInMatches.length) {
        return JSON.stringify({
          error: 'no_opted_in_recipient',
          note: `No opted-in classmate matching "${recName}" found (they need Student DMs turned ON in /profile to receive messages).`,
        });
      }
      if (optedInMatches.length > 1) {
        return JSON.stringify({
          multiple_matches: true,
          candidates: optedInMatches.slice(0, 8).map((m) => ({
            name: m.first_name || 'Student',
            username: m.username ? `@${m.username}` : '',
            group_number: m.group_number,
          })),
        });
      }

      const target = optedInMatches[0];
      const blockedRaw = await ctx.db.getSetting(`student_dm_blocked:${target.chat_jid}`);
      let blockedList: string[] = [];
      try {
        if (blockedRaw) blockedList = JSON.parse(blockedRaw) as string[];
      } catch {
        blockedList = [];
      }
      if (Array.isArray(blockedList) && blockedList.includes(ctx.chatJid)) {
        return JSON.stringify({ error: 'This classmate has disabled messages from you.' });
      }

      const senderLabel = senderUser?.first_name || (senderUser?.username ? `@${senderUser.username}` : 'A classmate');
      const senderGrp = senderUser?.group_number ? ` (Group ${senderUser.group_number})` : '';
      const clipped = messageText.slice(0, 800);
      const html = [
        `💬 <b>Message from ${escapeHtml(senderLabel)}${escapeHtml(senderGrp)}</b>`,
        '',
        escapeHtml(clipped),
        '',
        `<i>Reply here to message ${escapeHtml(senderLabel)} back, or say "block ${escapeHtml(senderLabel)}" anytime.</i>`,
      ].join('\n');

      await ctx.sendStudentDm(target.chat_jid, html);
      await Promise.all([
        ctx.db.incrementUsage(cairoDateStr(0, tz), `user_student_dm:${ctx.chatJid}`),
        ctx.db.addChatLog({
          chat_jid: ctx.chatJid,
          bot_kind: 'student_dm',
          user_text: `To ${target.first_name || target.username || target.chat_jid}`,
          assistant_text: clipped,
          provider: 'student_dm',
          model: target.chat_jid,
          fallback_chain: '[]',
          tool_calls_json: '["send_student_message"]',
          latency_ms: 0,
          had_error: 0,
          error_detail: '',
        }),
      ]);
      return JSON.stringify({
        sent: true,
        recipient_name: target.first_name || target.username || 'Classmate',
        recipient_group: target.group_number,
        remaining_today: Math.max(0, 4 - dmUsed),
      });
    }

    case 'block_student_sender': {
      const senderQ = String(args.sender_name || '').trim().toLowerCase();
      const action = String(args.action || 'block').trim().toLowerCase() === 'unblock' ? 'unblock' : 'block';
      if (!senderQ) return JSON.stringify({ error: 'sender_name required' });
      const hits = await ctx.db.listUsersFiltered({ search: senderQ, limit: 20 });
      const target = hits.find((u) => u.chat_jid !== ctx.chatJid && u.chat_jid.startsWith('tg:'));
      if (!target) return JSON.stringify({ error: 'Matching user not found' });

      const raw = await ctx.db.getSetting(`student_dm_blocked:${ctx.chatJid}`);
      let list: string[] = [];
      try {
        if (raw) list = JSON.parse(raw) as string[];
      } catch {
        list = [];
      }
      const next =
        action === 'unblock'
          ? list.filter((j) => j !== target.chat_jid)
          : Array.from(new Set([...list, target.chat_jid]));
      await ctx.db.setSetting(`student_dm_blocked:${ctx.chatJid}`, JSON.stringify(next));
      return JSON.stringify({ ok: true, action, user: target.first_name || senderQ });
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
