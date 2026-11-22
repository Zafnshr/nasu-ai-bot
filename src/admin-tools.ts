import { randomUUID } from 'node:crypto';
import { getProviderSummary } from './config.js';
import type { NasuDatabase } from './db.js';
import type { MediaPart, ToolDefinition } from './router.js';
import type { TelegramBridge } from './telegram.js';

export interface AdminUploadState {
  fileName: string;
  filePath: string;
  mimeType: string;
  extractedText: string;
  mediaPart?: MediaPart;
  uploadedAt: number;
}

export interface AdminToolContext {
  db: NasuDatabase;
  tg: TelegramBridge;
  latestUpload: AdminUploadState | null;
  clearLatestUpload: () => void;
}

export const ADMIN_TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'admin_index_lecture',
    description:
      'Save & index a lecture (PDF/document/notes) into NASU AI Lecture Vault so students/users can search, get explanations, generate quizzes, or download the file. Uses the most recently uploaded PDF/file automatically when use_latest_upload=true.',
    parameters: {
      type: 'object',
      properties: {
        subject: { type: 'string', description: 'Subject/course name, e.g. Physiology, Anatomy, Biochemistry' },
        title: { type: 'string', description: 'Lecture title' },
        lecture_no: { type: 'string', description: 'Optional lecture number or code, e.g. Lec 6' },
        instructor: { type: 'string', description: 'Optional doctor/professor name' },
        raw_text: { type: 'string', description: 'Optional text/notes to index if pasted directly or supplementing an upload' },
        resource_type: { type: 'string', description: '"lecture" | "practical" | "guide" | "textbook" (default "lecture")' },
        use_latest_upload: { type: 'boolean', description: 'True (default) to attach and index the most recently uploaded file' },
      },
      required: ['subject', 'title'],
    },
  },
  {
    name: 'admin_list_lectures',
    description: 'List all currently indexed lectures in NASU AI.',
    parameters: {
      type: 'object',
      properties: {
        subject: { type: 'string', description: 'Optional subject filter' },
      },
    },
  },
  {
    name: 'admin_delete_lecture',
    description: 'Remove an indexed lecture by lecture_id.',
    parameters: {
      type: 'object',
      properties: {
        lecture_id: { type: 'string' },
      },
      required: ['lecture_id'],
    },
  },
  {
    name: 'admin_add_schedule_entry',
    description: 'Add a single class, lab, SGD, advisory, or exam entry to the structured schedule (supports 14 groups & per-group rooms).',
    parameters: {
      type: 'object',
      properties: {
        day_of_week: { type: 'string', description: 'Sunday..Saturday (or Arabic weekday)' },
        session_date: { type: 'string', description: 'Optional exact date YYYY-MM-DD' },
        week_label: { type: 'string', description: 'Optional week label e.g. Week 10' },
        start_time: { type: 'string', description: 'e.g. 09:00 or 10:30 AM' },
        end_time: { type: 'string', description: 'e.g. 11:00' },
        course: { type: 'string', description: 'Subject/course name' },
        session_type: { type: 'string', description: 'lecture | sgd | lab | exam | advisory | flipped' },
        location: { type: 'string', description: 'Default hall/room/building' },
        instructor: { type: 'string', description: 'Doctor/TA name' },
        group_section: { type: 'string', description: 'Human label e.g. "Groups 1, 2" or "All"' },
        target_groups: { type: 'string', description: 'Group numbers e.g. "1,2", "1-4", or "all"' },
        group_rooms: { type: 'object', description: 'Optional map {"1": "Room 101", "2": "Room 102"}' },
        exam_date: { type: 'string', description: 'Optional date for exams e.g. 2026-11-28' },
        notes: { type: 'string' },
      },
      required: ['day_of_week', 'start_time', 'course'],
    },
  },
  {
    name: 'admin_bulk_replace_schedule',
    description: 'Replace the entire weekly timetable in one shot from an uploaded schedule image/PDF/text table.',
    parameters: {
      type: 'object',
      properties: {
        entries: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              day_of_week: { type: 'string' },
              session_date: { type: 'string' },
              week_label: { type: 'string' },
              start_time: { type: 'string' },
              end_time: { type: 'string' },
              course: { type: 'string' },
              session_type: { type: 'string' },
              location: { type: 'string' },
              instructor: { type: 'string' },
              group_section: { type: 'string' },
              target_groups: { type: 'string' },
              group_rooms: { type: 'object' },
              exam_date: { type: 'string' },
              notes: { type: 'string' },
            },
            required: ['day_of_week', 'start_time', 'course'],
          },
        },
      },
      required: ['entries'],
    },
  },
  {
    name: 'admin_list_schedule',
    description: 'View all saved schedule entries.',
    parameters: {
      type: 'object',
      properties: {
        day: { type: 'string' },
      },
    },
  },
  {
    name: 'admin_delete_schedule_entry',
    description: 'Delete a schedule entry by numeric id.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'number' } },
      required: ['id'],
    },
  },
  {
    name: 'admin_add_bot_rule',
    description: 'Add a permanent behavior rule/instruction directly to NASU AI system prompt in real time (no restart needed).',
    parameters: {
      type: 'object',
      properties: {
        rule: { type: 'string', description: 'Clear instruction for how NASU AI should behave or answer' },
      },
      required: ['rule'],
    },
  },
  {
    name: 'admin_list_bot_rules',
    description: 'List all active custom rules on NASU AI.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_delete_bot_rule',
    description: 'Remove a custom rule by numeric id.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'number' } },
      required: ['id'],
    },
  },
  {
    name: 'admin_set_setting',
    description: 'Update live NASU AI settings: "access_mode" ("owner_only" or "open" for friends/batchmates) or "welcome_message".',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string', description: '"access_mode" | "welcome_message"' },
        value: { type: 'string' },
      },
      required: ['key', 'value'],
    },
  },
  {
    name: 'admin_post_announcement',
    description: 'Publish an active announcement visible to NASU AI across all chats.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        body: { type: 'string' },
      },
      required: ['title', 'body'],
    },
  },
  {
    name: 'admin_list_announcements',
    description: 'List active announcements.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_delete_announcement',
    description: 'Remove an announcement by numeric id.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'number' } },
      required: ['id'],
    },
  },
  {
    name: 'admin_broadcast',
    description:
      'Send a message from NASU AI to all registered Telegram users. IMPORTANT: confirmed_by_admin MUST be true only AFTER the admin explicitly confirms the exact message draft.',
    parameters: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        confirmed_by_admin: { type: 'boolean' },
      },
      required: ['message'],
    },
  },
  {
    name: 'admin_get_stats',
    description: 'Inspect live NASU AI stats: users, messages, lectures, textbooks, playlists, schedule entries, custom rules, announcements, access mode, and provider health.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'admin_add_playlist',
    description: 'Add a YouTube study playlist for a subject.',
    parameters: {
      type: 'object',
      properties: {
        subject: { type: 'string' },
        title: { type: 'string' },
        instructor: { type: 'string' },
        url: { type: 'string' },
      },
      required: ['subject', 'title', 'url'],
    },
  },
  {
    name: 'admin_list_playlists',
    description: 'List saved YouTube study playlists.',
    parameters: {
      type: 'object',
      properties: { subject: { type: 'string' } },
    },
  },
  {
    name: 'admin_delete_playlist',
    description: 'Delete a saved study playlist by numeric id.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'number' } },
      required: ['id'],
    },
  },
  {
    name: 'admin_set_user_group',
    description: 'Assign or update a registered student user group number (1-14).',
    parameters: {
      type: 'object',
      properties: {
        chat_jid: { type: 'string', description: 'e.g. tg:1492771946' },
        group_number: { type: 'number', description: '1-14' },
      },
      required: ['chat_jid', 'group_number'],
    },
  },
];

export async function executeAdminTool(
  name: string,
  args: Record<string, unknown>,
  ctx: AdminToolContext
): Promise<string> {
  switch (name) {
    case 'admin_index_lecture': {
      const subject = String(args.subject || '').trim();
      const title = String(args.title || '').trim();
      if (!subject || !title) return JSON.stringify({ error: 'subject and title are required' });

      const useUpload = args.use_latest_upload !== false;
      const up = useUpload ? ctx.latestUpload : null;
      const rawText = String(args.raw_text || '').trim();
      const fullText = [up?.extractedText || '', rawText].filter(Boolean).join('\n\n').trim();
      if (!fullText && !up?.filePath) {
        return JSON.stringify({ error: 'No uploaded PDF/file or text found to index. Ask the admin to attach the file or paste the content.' });
      }

      const id = `lec_${Date.now().toString(36)}_${randomUUID().slice(0, 4)}`;
      const rec = ctx.db.addLectureWithChunks(
        {
          id,
          subject,
          lecture_no: args.lecture_no ? String(args.lecture_no) : '',
          title,
          instructor: args.instructor ? String(args.instructor) : '',
          file_name: up?.fileName || '',
          file_path: up?.filePath || '',
          resource_type: args.resource_type ? String(args.resource_type) : 'lecture',
        },
        fullText || `${subject} - ${title}`
      );
      if (up) ctx.clearLatestUpload();
      return JSON.stringify({ indexed: true, lecture: rec });
    }

    case 'admin_list_lectures': {
      const list = ctx.db.listLectures(args.subject ? String(args.subject) : undefined);
      return JSON.stringify({ count: list.length, lectures: list });
    }

    case 'admin_delete_lecture': {
      const deleted = ctx.db.deleteLecture(String(args.lecture_id || '').trim());
      return JSON.stringify({ deleted: deleted > 0 });
    }

    case 'admin_add_schedule_entry': {
      const groupRooms =
        args.group_rooms && typeof args.group_rooms === 'object' ? JSON.stringify(args.group_rooms) : '{}';
      const id = ctx.db.addScheduleEntry({
        day_of_week: String(args.day_of_week || 'Sunday'),
        session_date: args.session_date ? String(args.session_date) : null,
        week_label: args.week_label ? String(args.week_label) : '',
        start_time: String(args.start_time || ''),
        end_time: String(args.end_time || ''),
        course: String(args.course || ''),
        session_type: String(args.session_type || 'lecture'),
        location: String(args.location || ''),
        instructor: String(args.instructor || ''),
        group_section: String(args.group_section || 'All'),
        target_groups: args.target_groups ? String(args.target_groups) : undefined,
        group_rooms_json: groupRooms,
        exam_date: args.exam_date ? String(args.exam_date) : null,
        notes: String(args.notes || ''),
      });
      return JSON.stringify({ added: true, id });
    }

    case 'admin_bulk_replace_schedule': {
      const rawEntries = Array.isArray(args.entries) ? (args.entries as Array<Record<string, unknown>>) : [];
      if (rawEntries.length === 0) return JSON.stringify({ error: 'entries array must not be empty' });
      const mapped = rawEntries.map((e) => ({
        day_of_week: String(e.day_of_week || 'Sunday'),
        session_date: e.session_date ? String(e.session_date) : null,
        week_label: e.week_label ? String(e.week_label) : '',
        start_time: String(e.start_time || ''),
        end_time: String(e.end_time || ''),
        course: String(e.course || ''),
        session_type: String(e.session_type || 'lecture'),
        location: String(e.location || ''),
        instructor: String(e.instructor || ''),
        group_section: String(e.group_section || 'All'),
        target_groups: e.target_groups ? String(e.target_groups) : undefined,
        group_rooms_json: e.group_rooms && typeof e.group_rooms === 'object' ? JSON.stringify(e.group_rooms) : '{}',
        exam_date: e.exam_date ? String(e.exam_date) : null,
        notes: String(e.notes || ''),
      }));
      const count = ctx.db.bulkReplaceSchedule(mapped);
      return JSON.stringify({ replaced: true, totalEntries: count });
    }

    case 'admin_add_playlist': {
      const id = ctx.db.addPlaylist({
        subject: String(args.subject || 'General'),
        title: String(args.title || 'Playlist'),
        instructor: args.instructor ? String(args.instructor) : '',
        url: String(args.url || ''),
      });
      return JSON.stringify({ added: true, id });
    }

    case 'admin_list_playlists': {
      const list = ctx.db.listPlaylists(args.subject ? String(args.subject) : undefined);
      return JSON.stringify({ count: list.length, playlists: list });
    }

    case 'admin_delete_playlist': {
      const id = Number(args.id);
      const deleted = Number.isFinite(id) ? ctx.db.deletePlaylist(id) : 0;
      return JSON.stringify({ deleted: deleted > 0 });
    }

    case 'admin_set_user_group': {
      const chatJid = String(args.chat_jid || '').trim();
      const g = Math.trunc(Number(args.group_number));
      if (!chatJid || !Number.isInteger(g) || g < 1 || g > 14) {
        return JSON.stringify({ error: 'Valid chat_jid and group_number (1-14) required' });
      }
      ctx.db.setUserGroup(chatJid, g);
      return JSON.stringify({ updated: true, chat_jid: chatJid, group_number: g });
    }

    case 'admin_list_schedule': {
      const entries = ctx.db.listSchedule({ day: args.day ? String(args.day) : undefined });
      return JSON.stringify({ count: entries.length, entries });
    }

    case 'admin_delete_schedule_entry': {
      const id = Number(args.id);
      const deleted = Number.isFinite(id) ? ctx.db.deleteScheduleEntry(id) : 0;
      return JSON.stringify({ deleted: deleted > 0 });
    }

    case 'admin_add_bot_rule': {
      const rule = String(args.rule || '').trim();
      if (!rule) return JSON.stringify({ error: 'rule text is required' });
      const id = ctx.db.addRule(rule);
      return JSON.stringify({ added: true, id, rule });
    }

    case 'admin_list_bot_rules': {
      const rules = ctx.db.listRules(true);
      return JSON.stringify({ count: rules.length, rules });
    }

    case 'admin_delete_bot_rule': {
      const id = Number(args.id);
      const deleted = Number.isFinite(id) ? ctx.db.deleteRule(id) : 0;
      return JSON.stringify({ deleted: deleted > 0 });
    }

    case 'admin_set_setting': {
      const key = String(args.key || '').trim();
      const value = String(args.value || '').trim();
      if (!key) return JSON.stringify({ error: 'key is required' });
      if (key === 'access_mode' && value !== 'owner_only' && value !== 'open') {
        return JSON.stringify({ error: 'access_mode must be "owner_only" or "open"' });
      }
      ctx.db.setSetting(key, value);
      return JSON.stringify({ updated: true, key, value });
    }

    case 'admin_post_announcement': {
      const title = String(args.title || '').trim();
      const body = String(args.body || '').trim();
      if (!title || !body) return JSON.stringify({ error: 'title and body required' });
      const id = ctx.db.addAnnouncement(title, body);
      return JSON.stringify({ posted: true, id, title });
    }

    case 'admin_list_announcements': {
      const announcements = ctx.db.listAnnouncements(true);
      return JSON.stringify({ count: announcements.length, announcements });
    }

    case 'admin_delete_announcement': {
      const id = Number(args.id);
      const deleted = Number.isFinite(id) ? ctx.db.deleteAnnouncement(id) : 0;
      return JSON.stringify({ deleted: deleted > 0 });
    }

    case 'admin_broadcast': {
      const message = String(args.message || '').trim();
      if (!message) return JSON.stringify({ error: 'message is required' });
      const users = ctx.db.listUsers(200).filter((u) => u.chat_jid.startsWith('tg:'));
      if (!args.confirmed_by_admin) {
        return JSON.stringify({
          sent: false,
          requires_confirmation: true,
          recipientCount: users.length,
          draft: message,
          instruction: 'Show this draft and recipient count to the admin and ask them to confirm before calling admin_broadcast with confirmed_by_admin=true.',
        });
      }
      let sent = 0;
      for (const u of users) {
        try {
          await ctx.tg.sendBroadcastMessage(u.chat_jid, message);
          sent++;
        } catch {
          // continue others
        }
      }
      return JSON.stringify({ sent, totalRecipients: users.length });
    }

    case 'admin_get_stats': {
      return JSON.stringify({
        stats: ctx.db.getStats(),
        providers: getProviderSummary(),
        mainBot: ctx.tg.getState(),
        recentUsers: ctx.db.listUsers(15),
      });
    }

    default:
      return JSON.stringify({ error: `Unknown admin tool: ${name}` });
  }
}
