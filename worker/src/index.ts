import type { Env } from './env.js';
import { cleanCourseTitle, D1NasuDatabase, getGroupPair, groupMatchesEntry, resolveRoomForGroup, type AdminUserSort, type BotUser, type DriveFileRecord, type McqBankRecord, type PlaylistVideo, type ScheduleEntry, type UserGamificationRecord } from './db.js';
import {
  adminActivityKeyboard,
  adminAnalyticsKeyboard,
  adminBackKeyboard,
  adminCommsKeyboard,
  adminComposeCancelKeyboard,
  adminConfirmBroadcastKeyboard,
  adminConfirmDmKeyboard,
  adminControlsKeyboard,
  adminDriveHubKeyboard,
  adminFilterLabel,
  adminPanelKeyboard,
  adminScheduleBroadcastKeyboard,
  adminScheduleKeyboard,
  adminSortLabel,
  adminSystemKeyboard,
  adminUserActivityKeyboard,
  adminUserChatKeyboard,
  adminUsersFilterPickerKeyboard,
  adminUsersGroupPickerKeyboard,
  adminUsersKeyboard,
  adminUsersSortPickerKeyboard,
  adminVideoBroadcastKeyboard,
  aiModeOffKeyboard,
  aiModeWelcomeKeyboard,
  driveAllSubjectsKeyboard,
  driveCodeToSubject,
  driveFileDeliveryKeyboard,
  driveFileListKeyboard,
  driveModuleHubKeyboard,
  driveModuleSubjectKindsKeyboard,
  driveModulesKeyboard,
  drivePracticalSubjectsKeyboard,
  driveRelatedVideosKeyboard,
  driveSgdSubjectsKeyboard,
  driveSubjectKindsKeyboard,
  driveSubjectToCode,
  driveWeekSubjectsKeyboard,
  escapeHtml,
  feedbackPromptKeyboard,
  formatAdminAnnouncements,
  formatAdminActivityFeedPage,
  formatAdminActivityPage,
  formatAdminAnalyticsTab,
  formatAdminCheckupCard,
  adminCheckupKeyboard,
  formatAdminDailySummaryCard,
  adminDailySummaryKeyboard,
  formatAdminBroadcastQueueCard,
  adminBroadcastQueueKeyboard,
  formatAdminJobsCard,
  adminJobsKeyboard,
  formatAdminSubHubCard,
  adminSubHubKeyboard,
  formatAdminGuideCard,
  adminGuideKeyboard,
  formatAdminBroadcastTargetCard,
  adminBroadcastTargetKeyboard,
  adminBroadcastGroupPickerKeyboard,
  type AdminSubHub,
  formatAdminChatLogs,
  formatAdminCommsCard,
  formatAdminComposeBroadcastCard,
  formatAdminComposeDmCard,
  formatAdminConfirmBroadcastCard,
  formatAdminConfirmDmCard,
  formatAdminControlsCard,
  formatAdminDriveHubCard,
  formatAdminFeedbackCard,
  formatAdminPanelCard,
  formatAdminRules,
  formatAdminScheduleBroadcastCard,
  formatAdminUserActivityCard,
  formatAdminUserChatCard,
  formatAdminUsers,
  formatAdminVideoBroadcastCard,
  formatAnnouncementText,
  formatAiModeOffCard,
  formatAiModeWelcomeCard,
  formatAskNameCard,
  formatDriveAllSubjectsCard,
  formatDriveFileDeliveryCard,
  formatDriveFileListCard,
  formatDriveModuleHubCard,
  formatDriveModuleSubjectKindsCard,
  formatDriveModulesCard,
  formatDrivePracticalSubjectsCard,
  formatDriveRelatedVideosCard,
  formatDriveSgdSubjectsCard,
  formatDriveSubjectKindsCard,
  formatDriveWeekSubjectsCard,
  formatFeedbackPromptCard,
  formatFeedbackSentCard,
  formatGlobalSearchCard,
  formatLectureVideoFolderCard,
  formatLimitsCard,
  formatMainHomeCard,
  formatMaterialsCategoryCard,
  formatMaterialsHubCard,
  formatModelStatusCard,
  formatMorningAgendaCard,
  formatPlaylistVideosCard,
  formatPlaylistsHubCard,
  formatProfileHomeCard,
  formatProfileJobsCard,
  formatProfileMemoryCard,
  formatProfileResetConfirmCard,
  formatScheduleCard,
  formatScheduleWeeksCard,
  formatSearchPromptCard,
  formatSimpleLimitsCard,
  formatStudentLimitsCard,
  formatStudyDrillCard,
  formatStudyHubCard,
  formatSubjectPlaylistsCard,
  formatTimetableWeekCard,
  formatWelcomeOnboardingCard,
  friendlyModelName,
  globalSearchKeyboard,
  groupLectureVideosByChannel,
  groupPickerKeyboard,
  lectureSummaryKeyboard,
  lectureVideoFolderKeyboard,
  lecturesKeyboard,
  mainHomeKeyboard,
  markdownToTelegramHtml,
  materialsCategoryKeyboard,
  materialsHubKeyboard,
  modelSelectionNotice,
  modelStatusKeyboard,
  morningAgendaKeyboard,
  parseModelQueue,
  pdfDocumentActionKeyboard,
  playlistVideosKeyboard,
  playlistsHubKeyboard,
  profileHomeKeyboard,
  profileJobsKeyboard,
  profileMemoryKeyboard,
  profileResetConfirmKeyboard,
  profileSubKeyboard,
  scheduleKeyboard,
  scheduleWeeksKeyboard,
  searchPromptKeyboard,
  SELECTABLE_MODELS,
  startMinutes,
  stripHtmlTags,
  studyDrillKeyboard,
  studyHubKeyboard,
  subjectPlaylistsKeyboard,
  type AdminActivityPage,
  type AdminAnalyticsTab,
  type BotControlConfig,
  type ModelViewMode,
} from './format.js';
import { MAX_VOICE_NOTE_CHARS, synthesizeVoiceEdge, transcribeAudioEdge, uint8ToBase64 } from './media.js';
import { buildSystemPrompt, buildLanguageLock, detectMessageLanguage, humanizeText, resolveTargetLanguage, splitIntoBubbles } from './persona.js';
import { EdgeModelRouter, sanitizeLeakedToolJson, type ChatMessage, type MediaPart, type ToolDefinition } from './router.js';
import { ADMIN_TOOLS, executeAdminToolEdge, fuzzyScoreStudent, type AdminUploadMeta } from './admin-tools.js';
import { runAutonomousDriveSync, type DriveSyncResult } from './drive-sync.js';
import { indexNextUnindexedRsPdf } from './lecture-indexer.js';
import { cairoDateStr, executeStudentTool, formatTime12h, STUDENT_TOOLS, type EdgeToolContext } from './tools.js';
import {
  blitzPickerKeyboard,
  dailyCompleteKeyboard,
  eveningMcqKeyboard,
  eveningMcqResultKeyboard,
  eveningMcqReviewKeyboard,
  formatBlitzPickerCard,
  formatDailyCompleteCard,
  formatEveningMcqCard,
  formatEveningMcqResultCard,
  formatEveningMcqReviewCard,
  formatHabitHubCard,
  formatQuizAnswerFeedbackCard,
  formatQuizQuestionCard,
  formatQuizReviewCard,
  getMcqById,
  getShuffledMcq,
  habitHubKeyboard,
  mcqRowToItem,
  pickDailyQuizQuestions,
  quizAnswerFeedbackKeyboard,
  quizQuestionKeyboard,
  quizReviewKeyboard,
  RS_DAILY_MCQS,
  type DailyMcqItem,
  type QuizMode,
} from './habits.js';
import {
  formatSmokingProjectHubCard,
  formatSmokingProjectSectionCard,
  getSmokingExamplePhoto,
  smokingExamplePhotoKeyboard,
  smokingProjectHubKeyboard,
  smokingProjectSectionKeyboard,
  type SmokingExampleKey,
  type SmokingProjectSection,
} from './smoking-project.js';
import { fetchAinShamsWeather, formatMorningWeatherCard } from './weather.js';

interface TgUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  username?: string;
}

interface TgMediaMsg {
  text?: string;
  caption?: string;
  voice?: { file_id: string };
  audio?: { file_id: string; file_name?: string };
  photo?: Array<{ file_id: string }>;
  document?: { file_id: string; file_name?: string; mime_type?: string; file_size?: number };
  video?: { file_id: string; file_name?: string; mime_type?: string; file_size?: number };
  video_note?: { file_id: string };
  animation?: { file_id: string; file_name?: string };
}

interface TgMessage extends TgMediaMsg {
  message_id: number;
  from?: TgUser;
  chat: { id: number; type: string };
  reply_to_message?: TgMediaMsg;
  reply_markup?: { inline_keyboard?: Array<Array<Record<string, unknown>>> };
}

interface TgCallbackQuery {
  id: string;
  from: TgUser;
  message?: TgMessage;
  data?: string;
}

interface TgUpdate {
  update_id: number;
  message?: TgMessage;
  callback_query?: TgCallbackQuery;
  poll_answer?: { poll_id: string; user?: TgUser; option_ids: number[] };
}

async function tgJson(token: string, method: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await res.json()) as { ok: boolean; result?: unknown; description?: string };
}

function extractTgMediaRef(m?: TgMediaMsg | null): { type: string; fileId: string } | null {
  if (!m) return null;
  if (m.video?.file_id) return { type: 'video', fileId: m.video.file_id };
  if (m.audio?.file_id) return { type: 'audio', fileId: m.audio.file_id };
  if (m.voice?.file_id) return { type: 'voice', fileId: m.voice.file_id };
  if (m.photo?.length) return { type: 'photo', fileId: m.photo[m.photo.length - 1].file_id };
  if (m.document?.file_id) return { type: 'document', fileId: m.document.file_id };
  if (m.video_note?.file_id) return { type: 'video_note', fileId: m.video_note.file_id };
  if (m.animation?.file_id) return { type: 'animation', fileId: m.animation.file_id };
  return null;
}

async function tgSendMediaByFileId(token: string, chatId: string, mediaType: string, fileId: string, caption?: string) {
  const cap = caption?.trim() ? caption.trim().slice(0, 1024) : undefined;
  switch (mediaType) {
    case 'video':
      return tgJson(token, 'sendVideo', { chat_id: chatId, video: fileId, ...(cap ? { caption: cap } : {}) });
    case 'audio':
      return tgJson(token, 'sendAudio', { chat_id: chatId, audio: fileId, ...(cap ? { caption: cap } : {}) });
    case 'voice':
      return tgJson(token, 'sendVoice', { chat_id: chatId, voice: fileId, ...(cap ? { caption: cap } : {}) });
    case 'photo':
      return tgJson(token, 'sendPhoto', { chat_id: chatId, photo: fileId, ...(cap ? { caption: cap } : {}) });
    case 'video_note':
      return tgJson(token, 'sendVideoNote', { chat_id: chatId, video_note: fileId });
    case 'animation':
      return tgJson(token, 'sendAnimation', { chat_id: chatId, animation: fileId, ...(cap ? { caption: cap } : {}) });
    default:
      return tgJson(token, 'sendDocument', { chat_id: chatId, document: fileId, ...(cap ? { caption: cap } : {}) });
  }
}

async function tgUpload(
  token: string,
  method: string,
  field: string,
  bytes: Uint8Array,
  fileName: string,
  mimeType: string,
  extra: Record<string, string>
) {
  const form = new FormData();
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  form.append(field, new Blob([bytes.buffer as ArrayBuffer], { type: mimeType }), fileName);
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', body: form });
  return (await res.json()) as {
    ok: boolean;
    description?: string;
    result?: {
      video?: { file_id?: string };
      document?: { file_id?: string };
      photo?: Array<{ file_id?: string }>;
      audio?: { file_id?: string };
      voice?: { file_id?: string };
    };
  };
}

function splitMessageChunks(text: string, maxLen = 3900): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let rem = text;
  while (rem.length > maxLen) {
    let splitAt = rem.lastIndexOf('\n\n', maxLen);
    if (splitAt < maxLen * 0.4) splitAt = rem.lastIndexOf('\n', maxLen);
    if (splitAt < maxLen * 0.3) splitAt = rem.lastIndexOf(' ', maxLen);
    if (splitAt <= 0) splitAt = maxLen;
    chunks.push(rem.slice(0, splitAt).trim());
    rem = rem.slice(splitAt).trim();
  }
  if (rem) chunks.push(rem);
  return chunks.filter(Boolean);
}

const TG_EFFECT_FIRE = '5104841245755180586';
const TG_EFFECT_CONFETTI = '5046509860389126442';

async function tgSendLongText(
  token: string,
  chatId: string,
  text: string,
  opts?: { parseMode?: 'HTML'; replyMarkup?: Record<string, unknown>; messageEffectId?: string }
): Promise<void> {
  const chunks = splitMessageChunks(text, 3900);
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const isLast = i === chunks.length - 1;
    const extraMarkup = isLast && opts?.replyMarkup ? { reply_markup: opts.replyMarkup } : {};
    const effectExtra = isLast && opts?.messageEffectId ? { message_effect_id: opts.messageEffectId } : {};
    if (opts?.parseMode === 'HTML') {
      let res = await tgJson(token, 'sendMessage', {
        chat_id: chatId,
        text: chunk,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        ...extraMarkup,
        ...effectExtra,
      });
      if (!res.ok && opts?.messageEffectId) {
        res = await tgJson(token, 'sendMessage', {
          chat_id: chatId,
          text: chunk,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
          ...extraMarkup,
        });
      }
      if (!res.ok) {
        await tgJson(token, 'sendMessage', {
          chat_id: chatId,
          text: stripHtmlTags(chunk).slice(0, 4000),
          disable_web_page_preview: true,
          ...extraMarkup,
        });
      }
    } else {
      let res = await tgJson(token, 'sendMessage', {
        chat_id: chatId,
        text: chunk,
        disable_web_page_preview: true,
        ...extraMarkup,
        ...effectExtra,
      });
      if (!res.ok && opts?.messageEffectId) {
        await tgJson(token, 'sendMessage', {
          chat_id: chatId,
          text: chunk,
          disable_web_page_preview: true,
          ...extraMarkup,
        });
      }
    }
  }
}

function withAnnouncementAckButton(jobId: string, existing?: Record<string, unknown>): Record<string, unknown> {
  const ackBtn = { text: '✅ Got it', callback_data: `cb:bcast:ack:${jobId}` };
  const rawKb = (existing as { inline_keyboard?: Array<Array<Record<string, unknown>>> } | undefined)?.inline_keyboard;
  if (Array.isArray(rawKb) && rawKb.length) {
    const alreadyHas = rawKb.some((row) =>
      Array.isArray(row) && row.some((btn) => String(btn?.callback_data || '').startsWith('cb:bcast:ack:'))
    );
    return {
      ...existing,
      inline_keyboard: alreadyHas ? rawKb : [...rawKb.map((r) => [...r]), [ackBtn]],
    };
  }
  return { inline_keyboard: [[ackBtn]] };
}

async function tgSendVerbatimText(
  token: string,
  chatId: string,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<void> {
  const chunks: string[] = [];
  if (text.length <= 4000) {
    chunks.push(text);
  } else {
    let rem = text;
    while (rem.length > 4000) {
      let splitAt = rem.lastIndexOf('\n\n', 4000);
      if (splitAt < 1600) splitAt = rem.lastIndexOf('\n', 4000);
      if (splitAt < 1200) splitAt = rem.lastIndexOf(' ', 4000);
      if (splitAt <= 0) splitAt = 4000;
      chunks.push(rem.slice(0, splitAt));
      rem = rem.slice(splitAt).replace(/^\n+/, '');
    }
    if (rem) chunks.push(rem);
  }
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    if (!chunk) continue;
    const isLast = i === chunks.length - 1;
    const res = await tgJson(token, 'sendMessage', {
      chat_id: chatId,
      text: chunk,
      disable_web_page_preview: true,
      ...(isLast && replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
    if (!res.ok) {
      throw new Error(res.description || 'Telegram sendMessage failed');
    }
  }
}

async function tgSendPlainHtmlCheckin(token: string, chatId: string, cleanText: string): Promise<'sent' | 'blocked' | 'fail'> {
  const html = markdownToTelegramHtml(cleanText);
  const res = await tgJson(token, 'sendMessage', {
    chat_id: chatId,
    text: html.slice(0, 4000),
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  });
  if (res.ok) return 'sent';
  if (/forbidden|blocked by the user|user is deactivated|chat not found/i.test(res.description || '')) {
    return 'blocked';
  }
  if (/can't parse entities|parse_mode|tag/i.test(res.description || '')) {
    const plainRes = await tgJson(token, 'sendMessage', {
      chat_id: chatId,
      text: cleanText.slice(0, 4000),
      disable_web_page_preview: true,
    });
    if (plainRes.ok) return 'sent';
    if (/forbidden|blocked by the user|user is deactivated|chat not found/i.test(plainRes.description || '')) {
      return 'blocked';
    }
  }
  return 'fail';
}

async function tgEditMessageHtml(
  token: string,
  chatId: string,
  messageId: number,
  html: string,
  replyMarkup?: Record<string, unknown>
): Promise<void> {
  if (html.length > 4050) {
    await tgSendLongText(token, chatId, html, { parseMode: 'HTML', replyMarkup });
    return;
  }
  const res = await tgJson(token, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: html,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
  if (!res.ok && !/message is not modified/i.test(res.description || '')) {
    const fallbackRes = await tgJson(token, 'editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: stripHtmlTags(html).slice(0, 4050),
      disable_web_page_preview: true,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
    if (!fallbackRes.ok && !/message is not modified/i.test(fallbackRes.description || '')) {
      await tgSendLongText(token, chatId, html, { parseMode: 'HTML', replyMarkup });
    }
  }
}

async function tgAnswerCallback(token: string, callbackId: string, text?: string): Promise<void> {
  await tgJson(token, 'answerCallbackQuery', {
    callback_query_id: callbackId,
    ...(text ? { text: text.slice(0, 180) } : {}),
  }).catch(() => {});
}

async function deliverDriveFilePdf(
  db: D1NasuDatabase,
  token: string,
  chatId: string,
  file: DriveFileRecord,
  ctx?: ExecutionContext,
  opts?: { replyMarkup?: Record<string, unknown> }
): Promise<{ sent: boolean; method: 'document' | 'link' | 'error' }> {
  const caption = `📄 ${file.title}`.slice(0, 1000);
  if (file.tg_file_id) {
    const sentRes = await tgJson(token, 'sendDocument', {
      chat_id: chatId,
      document: file.tg_file_id,
      caption,
      ...(opts?.replyMarkup ? { reply_markup: opts.replyMarkup } : {}),
    });
    if (sentRes.ok) return { sent: true, method: 'document' };
    await db.setDriveFileTgId(file.id, '').catch(() => {});
  }

  const driveMatch = String(file.drive_url || '').match(/\/file\/d\/([^/?#]+)/);
  if (driveMatch) {
    const dlUrl = `https://drive.usercontent.google.com/download?id=${driveMatch[1]}&export=download&confirm=t`;
    try {
      const resp = await fetch(dlUrl, { redirect: 'follow' });
      if (resp.ok) {
        const bytes = new Uint8Array(await resp.arrayBuffer());
        const isPdf = bytes.length > 10 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
        if (isPdf && bytes.length <= 20 * 1024 * 1024) {
          const safeName = `${String(file.title || 'Lecture').replace(/[^A-Za-z0-9\u0600-\u06FF._ -]+/g, ' ').trim().slice(0, 60) || 'Lecture'}.pdf`;
          const upRes = await tgUpload(token, 'sendDocument', 'document', bytes, safeName, 'application/pdf', {
            chat_id: chatId,
            caption,
            ...(opts?.replyMarkup ? { reply_markup: JSON.stringify(opts.replyMarkup) } : {}),
          });
          const newFid = upRes.result?.document?.file_id;
          if (upRes.ok) {
            if (newFid) {
              if (ctx) ctx.waitUntil(db.setDriveFileTgId(file.id, newFid).catch(() => {}));
              else await db.setDriveFileTgId(file.id, newFid).catch(() => {});
            }
            return { sent: true, method: 'document' };
          }
        }
      }
    } catch {
      // fall through to Drive link backup
    }
  }

  if (file.drive_url && /^https?:\/\//i.test(file.drive_url)) {
    const extraRows = (opts?.replyMarkup as { inline_keyboard?: Array<Array<Record<string, unknown>>> } | undefined)?.inline_keyboard;
    const inline_keyboard: Array<Array<Record<string, unknown>>> = [
      [{ text: '📂 Open on Google Drive', url: file.drive_url }],
      ...(Array.isArray(extraRows) ? extraRows : []),
    ];
    await tgSendLongText(
      token,
      chatId,
      `📄 <b>${escapeHtml(file.title)}</b>\n\nOpen or download this file directly from Google Drive:`,
      {
        parseMode: 'HTML',
        replyMarkup: { inline_keyboard },
      }
    );
    return { sent: true, method: 'link' };
  }
  return { sent: false, method: 'error' };
}

function driveKindToShort(kind: string): string {
  const k = (kind || '').toLowerCase();
  if (k === 'sgd') return 's';
  if (k === 'practical') return 'p';
  if (k === 'formative') return 'f';
  return 'l';
}

function driveShortToKind(short: string): string {
  if (short === 's') return 'sgd';
  if (short === 'p') return 'practical';
  if (short === 'f') return 'formative';
  return 'lecture';
}

function matchDriveSubjectName(subjects: Array<{ subject: string; count: number }>, query?: string): string | null {
  const q = (query || '').trim().toLowerCase();
  if (!q || !subjects.length) return null;
  const exact = subjects.find((s) => s.subject.toLowerCase() === q);
  if (exact) return exact.subject;
  const starts = subjects.find((s) => s.subject.toLowerCase().startsWith(q));
  if (starts) return starts.subject;
  const inc = subjects.find((s) => s.subject.toLowerCase().includes(q) || q.includes(s.subject.toLowerCase()));
  return inc ? inc.subject : null;
}

function startTypingLoop(token: string, chatId: string): () => void {
  let stopped = false;
  const started = Date.now();
  void tgJson(token, 'sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {});
  const timer = setInterval(() => {
    if (stopped || Date.now() - started > 45_000) {
      stopped = true;
      clearInterval(timer);
      return;
    }
    void tgJson(token, 'sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {});
  }, 4800);
  return () => {
    if (!stopped) {
      stopped = true;
      clearInterval(timer);
    }
  };
}

async function tgDownloadFile(token: string, fileId: string): Promise<{ bytes: Uint8Array; filePath: string }> {
  const info = (await tgJson(token, 'getFile', { file_id: fileId })) as { ok: boolean; result?: { file_path?: string } };
  const fp = info.result?.file_path;
  if (!fp) throw new Error('Telegram getFile missing file_path');
  const res = await fetch(`https://api.telegram.org/file/bot${token}/${fp}`, { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`Telegram file download HTTP ${res.status}`);
  return { bytes: new Uint8Array(await res.arrayBuffer()), filePath: fp };
}

function llmUsageBucket(provider: string, model: string): string {
  if (provider === 'gemini') {
    if (/gemma/i.test(model)) return 'llm_gemma';
    if (/lite/i.test(model)) return 'llm_gemini_lite';
    return 'llm_gemini_flagship';
  }
  return 'llm_backup';
}

function hasBackupGeminiKey(env: Env): boolean {
  const a = (env.GEMINI_API_KEY || '').trim();
  const b = (env.GEMINI_API_KEY_BACKUP || '').trim();
  return Boolean(b && b !== a);
}

function matchCronField(expr: string, value: number): boolean {
  for (const part of expr.split(',')) {
    const p = part.trim();
    if (p === '*') return true;
    if (p.startsWith('*/')) {
      const step = Number(p.slice(2));
      if (step > 0 && value % step === 0) return true;
    } else if (p.includes('-')) {
      const [a, b] = p.split('-').map(Number);
      if (value >= a && value <= b) return true;
    } else if (Number(p) === value) {
      return true;
    }
  }
  return false;
}

function isCronDueNow(cronExpr: string, now: Date, timeZone: string, lastRunAt: number | null): boolean {
  if (lastRunAt && Date.now() - lastRunAt < 4 * 60_000) return false;
  const parts = cronExpr.trim().split(/\s+/);
  if (parts.length !== 5) return false;
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    weekday: 'short',
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => Number(fmt.find((x) => x.type === t)?.value || 0);
  const wdMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const wd = wdMap[fmt.find((x) => x.type === 'weekday')?.value || 'Sun'] ?? 0;
  const minNow = get('minute');
  const hrNow = get('hour') % 24;
  for (let delta = 0; delta < 5; delta++) {
    const m = (minNow - delta + 60) % 60;
    const h = minNow - delta < 0 ? (hrNow + 23) % 24 : hrNow;
    if (
      matchCronField(parts[0], m) &&
      matchCronField(parts[1], h) &&
      matchCronField(parts[2], get('day')) &&
      matchCronField(parts[3], get('month')) &&
      matchCronField(parts[4], wd)
    ) {
      return true;
    }
  }
  return false;
}

function dayOffsetLabel(offset: number, dStr: string): string {
  if (offset === 0) return `Today (${dStr})`;
  if (offset === 1) return `Tomorrow (${dStr})`;
  if (offset === 2) return `After Tomorrow (${dStr})`;
  if (offset === -1) return `Yesterday (${dStr})`;
  if (offset === -2) return `Day Before Yesterday (${dStr})`;
  try {
    const dt = new Date(`${dStr}T12:00:00Z`);
    const wd = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(dt);
    return `${wd} (${dStr})`;
  } catch {
    return dStr;
  }
}

function pickActiveWeekFromEntries(entries: ScheduleEntry[], todayIso: string): string | null {
  const map = new Map<string, { weekLabel: string; d1: string; d2: string }>();
  for (const e of entries) {
    const wl = (e.week_label || '').trim();
    const dt = (e.session_date || '').trim();
    if (!wl || !dt || !/^Week\s*\d+/i.test(wl)) continue;
    const cur = map.get(wl);
    if (!cur) map.set(wl, { weekLabel: wl, d1: dt, d2: dt });
    else {
      if (dt < cur.d1) cur.d1 = dt;
      if (dt > cur.d2) cur.d2 = dt;
    }
  }
  const ordered = Array.from(map.values()).sort((a, b) => a.d1.localeCompare(b.d1));
  if (!ordered.length) return null;
  const active = ordered.find((w) => w.d1 <= todayIso && todayIso <= w.d2);
  if (active) return active.weekLabel;
  const upcoming = ordered.find((w) => w.d1 >= todayIso);
  return (upcoming || ordered[ordered.length - 1]).weekLabel;
}

async function resolveCurrentRsWeek(db: D1NasuDatabase, tz: string): Promise<{ label: string; num: number } | null> {
  const todayIso = cairoDateStr(0, tz);
  const all = await db.listSchedule();
  const rsOnly = all.filter((e) => /rs|resp/i.test(e.module_name || '') || /^Week\s*1[1-9]/i.test(e.week_label || ''));
  const label = pickActiveWeekFromEntries(rsOnly.length ? rsOnly : all, todayIso);
  if (!label) return null;
  const m = label.match(/(\d+)/);
  return m ? { label, num: Number(m[1]) } : { label, num: 0 };
}

async function buildScheduleView(db: D1NasuDatabase, chatJid: string, tz: string, modeRaw: string) {
  const [g, schedSpRaw] = await Promise.all([
    db.getUserGroup(chatJid),
    db.getSetting('schedule_item_spacing'),
  ]);
  const itemSpacing = schedSpRaw === 'compact' ? 'compact' : 'spaced';
  const mode = (modeRaw || 'd:0').trim();

  if (mode === 'weeks') {
    const allEntries = await db.listSchedule({ groupNumber: g });
    const weekMap = new Map<string, { week_label: string; d1: string; d2: string }>();
    for (const e of allEntries) {
      const wl = (e.week_label || '').trim();
      if (!wl) continue;
      const dt = (e.session_date || e.exam_date || '').trim();
      const cur = weekMap.get(wl);
      if (!cur) {
        weekMap.set(wl, { week_label: wl, d1: dt, d2: dt });
      } else if (dt) {
        if (!cur.d1 || dt < cur.d1) cur.d1 = dt;
        if (!cur.d2 || dt > cur.d2) cur.d2 = dt;
      }
    }
    const weeks = Array.from(weekMap.values()).sort((a, b) => (a.d1 || '').localeCompare(b.d1 || ''));
    const curWeekLabel = pickActiveWeekFromEntries(allEntries, cairoDateStr(0, tz));
    return {
      html: formatScheduleWeeksCard(weeks),
      keyboard: scheduleWeeksKeyboard(weeks, curWeekLabel),
    };
  }

  if (mode.startsWith('wk:')) {
    const weekLabel = mode.slice('wk:'.length).trim();
    const allEntries = await db.listSchedule({ groupNumber: g });
    const entries = allEntries
      .filter((e) => (e.week_label || '').trim().toLowerCase() === weekLabel.toLowerCase())
      .sort((a, b) => {
        const da = a.session_date || '9999-99-99';
        const dbb = b.session_date || '9999-99-99';
        return da !== dbb ? da.localeCompare(dbb) : startMinutes(a.start_time) - startMinutes(b.start_time);
      });
    return {
      html: formatScheduleCard(entries, g, `${weekLabel} Schedule`, { timeFormat: '12h', itemSpacing }),
      keyboard: scheduleKeyboard('wk'),
    };
  }

  let offset = 0;
  if (mode.startsWith('d:')) {
    offset = Math.trunc(Number(mode.slice('d:'.length) || 0)) || 0;
  } else if (mode === 'tomorrow') {
    offset = 1;
  } else if (mode === 'yesterday') {
    offset = -1;
  }

  if (mode === 'week') {
    const rawEntries = await db.listSchedule({ dateFrom: cairoDateStr(0, tz), dateTo: cairoDateStr(6, tz), groupNumber: g });
    const entries = [...rawEntries].sort((a, b) => {
      const da = a.session_date || '9999-99-99';
      const dbb = b.session_date || '9999-99-99';
      return da !== dbb ? da.localeCompare(dbb) : startMinutes(a.start_time) - startMinutes(b.start_time);
    });
    return {
      html: formatScheduleCard(entries, g, 'Next 7 Days', { timeFormat: '12h', itemSpacing }),
      keyboard: scheduleKeyboard('wk'),
    };
  }

  const dStr = cairoDateStr(offset, tz);
  const rawEntries = await db.listSchedule({ date: dStr, groupNumber: g });
  const entries = [...rawEntries].sort((a, b) => startMinutes(a.start_time) - startMinutes(b.start_time));

  const pdfButtons: Array<{ title: string; driveFileId: number; labelPrefix?: string }> = [];
  if ((offset === 0 || offset === 1) && entries.length > 0) {
    const rsFiles = await db.listModuleDriveFiles('RS');
    const seenIds = new Set<number>();
    for (const e of entries) {
      const hits = matchSessionPrepFiles(e.course, e.session_type, rsFiles, 3);
      const isPrepType = e.session_type === 'sgd' || e.session_type === 'lab' || e.session_type === 'practical';
      for (const hit of hits) {
        if (pdfButtons.length >= 5) break;
        if (!seenIds.has(hit.id)) {
          seenIds.add(hit.id);
          pdfButtons.push({
            title: hit.title,
            driveFileId: hit.id,
            labelPrefix: isPrepType && hit.kind === 'lecture' ? 'Prep' : 'PDF',
          });
        }
      }
    }
  }
  return {
    html: formatScheduleCard(entries, g, dayOffsetLabel(offset, dStr), { timeFormat: '12h', itemSpacing }),
    keyboard: scheduleKeyboard(offset, pdfButtons),
  };
}

async function buildLecturesView(db: D1NasuDatabase, mode: string, isAdmin = false) {
  const data = await db.getTimetableLecturesByWeek();
  const kb = lecturesKeyboard(data.weeks);
  if (isAdmin) {
    kb.inline_keyboard.push([{ text: '⬅️ Back to Panel', callback_data: 'adm:panel' }]);
  }
  return {
    html: formatTimetableWeekCard(data, mode),
    keyboard: kb,
  };
}

async function buildDriveModuleView(db: D1NasuDatabase, moduleCode = 'RS', tz = 'Africa/Cairo', chatJid?: string) {
  const mod = (moduleCode || 'RS').trim().toUpperCase();
  const [weeks, formatives, practicalSubjects, sgdSubjects, overviewFiles, curWeek, modTotal, studiedIds] = await Promise.all([
    db.listDriveWeeks(mod),
    db.listDriveFormativeFiles(mod),
    db.listDrivePracticalSubjects(mod),
    db.listDriveSgdSubjects(mod),
    db.listDriveOverviewFiles(mod),
    mod === 'RS' ? resolveCurrentRsWeek(db, tz) : Promise.resolve(null),
    chatJid ? db.countRealModuleDriveFiles(mod) : Promise.resolve(0),
    chatJid ? db.listStudiedLectureIdsForModule(chatJid, mod) : Promise.resolve([]),
  ]);
  const subjects = weeks.length ? [] : await db.listDriveSubjectsForModule(mod);
  const practicalCount = practicalSubjects.reduce((acc, s) => acc + Number(s.count || 0), 0);
  const sgdCount = sgdSubjects.reduce((acc, s) => acc + Number(s.count || 0), 0);
  const studiedInfo = chatJid && modTotal > 0 ? { done: Math.min(studiedIds.length, modTotal), total: modTotal } : null;
  return {
    html: formatDriveModuleHubCard(mod, weeks, formatives.length, practicalCount, subjects, sgdCount, studiedInfo),
    keyboard: driveModuleHubKeyboard(
      mod,
      weeks,
      formatives.length,
      practicalCount,
      subjects,
      curWeek?.num ?? null,
      sgdCount,
      overviewFiles.length
    ),
  };
}

interface HabitQuizSession {
  mode: QuizMode;
  dayKey: string;
  qIds: string[];
  idx: number;
  score: number;
  combo?: number;
  xpEarned?: number;
  titleOverride?: string;
  chosenByIdx?: Record<number, number>;
  answeredIndices: number[];
  completed?: boolean;
  shieldEarned?: boolean;
  celebrated?: boolean;
}

function habitModeLabel(mode: QuizMode, override?: string): string {
  if (override?.trim()) return override.trim();
  switch (mode) {
    case 'weak':
      return '🎯 Weak Spots';
    case 'blitz':
      return '⚡ Topic Quiz';
    case 'boss':
      return '📝 Weekly Quiz';
    case 'lec':
      return '📖 Lecture Quiz';
    default:
      return '🔥 Daily Quiz';
  }
}

async function resolveQuizMcqAsync(
  db: D1NasuDatabase,
  qId: string,
  dayKey: string,
  chatJid: string
): Promise<DailyMcqItem | undefined> {
  if (!qId) return undefined;
  const dbRow = await db.getMcqByIdFromDb(qId).catch(() => null);
  const base = dbRow ? mcqRowToItem(dbRow) : getMcqById(qId);
  return base ? getShuffledMcq(base, `${dayKey}::${chatJid}::${base.id}`) : undefined;
}

async function getHabitQuizSession(db: D1NasuDatabase, chatJid: string): Promise<HabitQuizSession | null> {
  const raw = await db.getSetting(`habit_quiz_state:${chatJid}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as HabitQuizSession;
    return parsed && Array.isArray(parsed.qIds) ? parsed : null;
  } catch {
    return null;
  }
}

async function buildHabitHubView(
  db: D1NasuDatabase,
  chatJid: string,
  tz: string,
  fallbackName = ''
) {
  const dayKey = cairoDateStr(0, tz);
  const yestKey = cairoDateStr(-1, tz);
  const [user, gam, dueSrsCount, studiedIds, curWeek] = await Promise.all([
    db.getUser(chatJid),
    db.getUserGamification(chatJid, dayKey, yestKey),
    db.countDueSrsCards(chatJid),
    db.listStudiedLectureIdsForModule(chatJid, 'RS'),
    resolveCurrentRsWeek(db, tz),
  ]);
  const dailyDone = gam.last_completed_day === dayKey;
  const canOpenChest = dailyDone && gam.last_chest_day !== dayKey;
  return {
    html: formatHabitHubCard({
      firstName: user?.first_name || fallbackName || '',
      gam,
      dueSrsCount,
      studiedCount: studiedIds.length,
      todayKey: dayKey,
    }),
    keyboard: habitHubKeyboard({
      dailyDone,
      canOpenChest,
      dueSrsCount,
      currentWeekNum: curWeek?.num ?? 15,
    }),
  };
}

async function startHabitQuiz(
  db: D1NasuDatabase,
  token: string,
  chatId: string,
  chatJid: string,
  tz: string,
  mode: QuizMode,
  editMsgId?: number,
  extra?: { weekNum?: number; subject?: string; driveFileId?: number; lectureTitle?: string }
): Promise<void> {
  const dayKey = cairoDateStr(0, tz);
  const yestKey = cairoDateStr(-1, tz);
  const [gam, curWeek, prevSession] = await Promise.all([
    db.getUserGamification(chatJid, dayKey, yestKey),
    resolveCurrentRsWeek(db, tz),
    getHabitQuizSession(db, chatJid),
  ]);
  const curWkNum = curWeek?.num ?? 15;

  let questions: DailyMcqItem[] = [];
  let titleOverride = '';

  if (mode === 'weak') {
    const dueRows = await db.listDueSrsMcqs(chatJid, 6);
    if (!dueRows.length) {
      const legacyMistakes = await db.listUserMistakes(chatJid, 6);
      const resolved = await Promise.all(legacyMistakes.map((m) => resolveQuizMcqAsync(db, m.question_id, dayKey, chatJid)));
      questions = resolved.filter((x): x is DailyMcqItem => Boolean(x));
    } else {
      questions = dueRows.map((r) => {
        const it = mcqRowToItem(r);
        return getShuffledMcq(it, `${dayKey}::${chatJid}::${it.id}`);
      });
    }
    if (!questions.length) {
      const html = `<b>🎯 Weak Spots</b>\n\n✅ You have <b>0</b> weak questions right now.\n\n<i>Any question you miss gets saved here to practice again. Try today's Daily Quiz or Pick a Topic below:</i>`;
      const kb = {
        inline_keyboard: [
          [{ text: '🔥 Daily Quiz (3 Qs)', callback_data: 'cb:hab:daily' }],
          [{ text: '⚡ Pick a Topic', callback_data: 'cb:hab:blitz' }],
          [
            { text: '⬅️ Back', callback_data: 'cb:hab:hub' },
            { text: '🏠 Home', callback_data: 'cb:home' },
          ],
        ],
      };
      if (editMsgId) await tgEditMessageHtml(token, chatId, editMsgId, html, kb);
      else await tgSendLongText(token, chatId, html, { parseMode: 'HTML', replyMarkup: kb });
      return;
    }
  } else if (mode === 'blitz') {
    let rows = await db.listMcqsByFilter({
      weekNum: extra?.weekNum,
      subject: extra?.subject,
      limit: 5,
    });
    if (rows.length < 3) {
      const more = await db.listMcqsByFilter({ limit: 5 - rows.length, excludeIds: rows.map((r) => r.id) });
      rows = [...rows, ...more];
    }
    questions = rows.map((r) => {
      const it = mcqRowToItem(r);
      return getShuffledMcq(it, `${dayKey}::${chatJid}::${it.id}`);
    });
    titleOverride = extra?.weekNum
      ? `⚡ Week ${extra.weekNum} Quiz`
      : extra?.subject
        ? `⚡ ${extra.subject}`
        : '⚡ Topic Quiz';
  } else if (mode === 'boss') {
    let rows = await db.listMcqsByFilter({ weekNum: curWkNum, limit: 10 });
    if (rows.length < 10) {
      const more = await db.listMcqsByFilter({ limit: 10 - rows.length, excludeIds: rows.map((r) => r.id) });
      rows = [...rows, ...more];
    }
    questions = rows.map((r) => {
      const it = mcqRowToItem(r);
      return getShuffledMcq(it, `${dayKey}::${chatJid}::${it.id}`);
    });
    titleOverride = `📝 Week ${curWkNum} Quiz`;
  } else if (mode === 'lec') {
    let rows = extra?.driveFileId
      ? await db.listMcqsByFilter({ driveFileId: extra.driveFileId, limit: 3 })
      : [];
    if (rows.length < 3 && extra?.lectureTitle) {
      const words = extra.lectureTitle
        .replace(/[^A-Za-z0-9\s]+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4);
      for (const kw of words.slice(0, 3)) {
        if (rows.length >= 3) break;
        const hits = await db.listMcqsByFilter({
          lectureTitle: kw,
          subject: extra.subject,
          excludeIds: rows.map((r) => r.id),
          limit: 3 - rows.length,
        });
        rows = [...rows, ...hits];
      }
    }
    if (rows.length < 3 && extra?.subject && extra?.weekNum) {
      const hits = await db.listMcqsByFilter({
        subject: extra.subject,
        weekNum: extra.weekNum,
        excludeIds: rows.map((r) => r.id),
        limit: 3 - rows.length,
      });
      rows = [...rows, ...hits];
    }
    if (rows.length < 3 && extra?.subject) {
      const hits = await db.listMcqsByFilter({
        subject: extra.subject,
        excludeIds: rows.map((r) => r.id),
        limit: 3 - rows.length,
      });
      rows = [...rows, ...hits];
    }
    if (rows.length < 3) {
      const hits = await db.listMcqsByFilter({ excludeIds: rows.map((r) => r.id), limit: 3 - rows.length });
      rows = [...rows, ...hits];
    }
    questions = rows.map((r) => {
      const it = mcqRowToItem(r);
      return getShuffledMcq(it, `${dayKey}::${chatJid}::${it.id}`);
    });
    titleOverride = extra?.lectureTitle ? `📖 ${extra.lectureTitle.slice(0, 24)}` : '📖 Lecture Drill';
  } else {
    const excludeIds = prevSession?.dayKey === dayKey ? prevSession.qIds : [];
    const dbRows = await db.pickDailyMcqsForUser(chatJid, dayKey, curWkNum, 3, excludeIds);
    if (dbRows.length >= 3) {
      questions = dbRows.map((r) => {
        const it = mcqRowToItem(r);
        return getShuffledMcq(it, `${dayKey}::${chatJid}::${it.id}`);
      });
    } else {
      questions = pickDailyQuizQuestions(dayKey, chatJid);
    }
  }

  if (!questions.length) {
    questions = pickDailyQuizQuestions(dayKey, chatJid);
  }

  const session: HabitQuizSession = {
    mode,
    dayKey,
    qIds: questions.map((q) => q.id),
    idx: 0,
    score: 0,
    combo: 0,
    xpEarned: 0,
    titleOverride: titleOverride || undefined,
    chosenByIdx: {},
    answeredIndices: [],
    completed: false,
  };
  await db.setSetting(`habit_quiz_state:${chatJid}`, JSON.stringify(session));

  const q0 = questions[0];
  const modeLabel = habitModeLabel(mode, titleOverride);
  const html = formatQuizQuestionCard({
    q: q0,
    index: 0,
    total: questions.length,
    modeLabel,
    streakCount: gam.current_streak,
  });
  const kb = quizQuestionKeyboard(0, mode, q0.options.length);
  if (editMsgId) await tgEditMessageHtml(token, chatId, editMsgId, html, kb);
  else await tgSendLongText(token, chatId, html, { parseMode: 'HTML', replyMarkup: kb });
}

function tokenizeCourseForDriveMatch(text: string): string[] {
  const stop = new Set([
    'the',
    'and',
    'for',
    'with',
    'part',
    'lec',
    'lecture',
    'nasu',
    'system',
    'respiratory',
    'practical',
    'lab',
    'sgd',
    'cbl',
    'checklist',
    'biochem',
    'biochemistry',
    'physiology',
    'anatomy',
    'histology',
    'microbiology',
    'pathology',
    'pharmacology',
  ]);
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))
    .filter((w) => (w.length >= 2 || /^\d+$/.test(w)) && !stop.has(w));
}

function matchScheduleSessionToDriveFile(
  courseRaw: string,
  sessionType: string,
  files: DriveFileRecord[]
): DriveFileRecord | null {
  const cleaned = cleanCourseTitle(courseRaw || '');
  const cTokens = tokenizeCourseForDriveMatch(cleaned);
  if (!cTokens.length) return null;
  const wantKind =
    sessionType === 'sgd' ? 'sgd' : sessionType === 'lab' || sessionType === 'practical' ? 'practical' : 'lecture';

  let best: DriveFileRecord | null = null;
  let bestScore = 0;
  for (const f of files) {
    if (!/\/file\/d\/[^/?#]+/.test(f.drive_url || '')) continue;
    const fTokens = new Set(tokenizeCourseForDriveMatch(f.title));
    let shared = 0;
    let strongShared = 0;
    for (const t of cTokens) {
      if (fTokens.has(t)) {
        shared++;
        if (t.length >= 4) strongShared++;
      }
    }
    if (shared === 0 || (cTokens.length >= 2 && strongShared === 0 && shared < 2)) continue;
    const kindBonus = f.kind === wantKind ? 1.5 : 0;
    const score = shared + strongShared + kindBonus;
    if (score > bestScore && score >= 2.5) {
      bestScore = score;
      best = f;
    }
  }
  return best;
}

export function matchSessionPrepFiles(
  courseRaw: string,
  sessionType: string,
  files: DriveFileRecord[],
  maxCount = 3
): DriveFileRecord[] {
  const out: DriveFileRecord[] = [];
  const seen = new Set<number>();
  const exact = matchScheduleSessionToDriveFile(courseRaw, sessionType, files);
  if (exact) {
    out.push(exact);
    seen.add(exact.id);
  }
  const sType = String(sessionType || '').toLowerCase();
  if (sType !== 'sgd' && sType !== 'lab' && sType !== 'practical') {
    return out.slice(0, maxCount);
  }

  const cleaned = cleanCourseTitle(courseRaw || '');
  const cTokens = tokenizeCourseForDriveMatch(cleaned);
  if (!cTokens.length) return out.slice(0, maxCount);
  const subjMatch = `${courseRaw} ${cleaned}`.match(
    /\b(anatomy|histology|physiology|pathology|pharmacology|microbiology|biochemistry|parasitology|community)\b/i
  );
  const targetSubj = subjMatch ? subjMatch[1].toLowerCase() : '';

  const scored: Array<{ file: DriveFileRecord; score: number }> = [];
  for (const f of files) {
    if (seen.has(f.id)) continue;
    if (f.kind !== 'lecture') continue;
    if (!/\/file\/d\/[^/?#]+/.test(f.drive_url || '')) continue;
    if (targetSubj && !(f.subject || '').toLowerCase().includes(targetSubj)) continue;
    const fTokens = new Set(tokenizeCourseForDriveMatch(f.title));
    let shared = 0;
    let strongShared = 0;
    for (const t of cTokens) {
      if (fTokens.has(t)) {
        shared++;
        if (t.length >= 4) strongShared++;
      }
    }
    if (strongShared === 0 && shared < 2) continue;
    const score = shared * 1.5 + strongShared * 2 + (targetSubj ? 1 : 0);
    scored.push({ file: f, score });
  }
  scored.sort((a, b) => b.score - a.score || (a.file.week_num || 99) - (b.file.week_num || 99) || a.file.id - b.file.id);
  for (const item of scored) {
    if (out.length >= maxCount) break;
    out.push(item.file);
  }
  return out.slice(0, maxCount);
}

const STUDENT_DAILY_TEXT_CAP = 20;
const STUDENT_DAILY_VOICE_CAP = 10;
const STUDENT_STARTER_FREE_COUNT = 5;

const TG_VALID_REACTIONS = new Set([
  '👍', '👎', '❤', '🔥', '🥰', '👏', '😁', '🤔', '🤯', '😱', '🤬', '😢', '🎉', '🤩',
  '🤮', '💩', '🙏', '👌', '🕊', '🤡', '🥱', '🥴', '😍', '🐳', '❤‍🔥', '🌚', '🌭', '💯',
  '🤣', '⚡', '🍌', '🏆', '💔', '🤨', '😐', '🍓', '🍾', '💋', '😈', '😴', '😭', '🤓',
  '👻', '👨‍💻', '👀', '🎃', '🙈', '😇', '😨', '🤝', '✍', '🤗', '🫡', '🎅', '🎄', '☃',
  '💅', '🤪', '🗿', '🆒', '💘', '🙉', '🦄', '😘', '💊', '🙊', '😎', '👾', '🤷‍♂', '🤷',
  '🤷‍♀', '😡',
]);

const TG_REACTION_MAP: Record<string, string> = {
  '❤️': '❤',
  '👂': '🫡',
  '👋': '🤗',
  '😂': '🤣',
  '✨': '🤩',
  '🙌': '👏',
  '💙': '❤',
  '💚': '❤',
  '💜': '❤',
  '✅': '👍',
  '👌🏻': '👌',
  '🙏🏻': '🙏',
  '👍🏻': '👍',
  '👏🏻': '👏',
};

function normalizeTgReaction(emoji: string): string {
  const raw = String(emoji || '').trim();
  if (!raw) return '👍';
  const mapped = TG_REACTION_MAP[raw] || raw.replace(/\uFE0F/g, '');
  if (TG_VALID_REACTIONS.has(mapped)) return mapped;
  return '👍';
}

async function reactToTgMessage(token: string, chatId: string, messageId: number | undefined, emoji: string): Promise<void> {
  if (!messageId || !emoji) return;
  const safeEmoji = normalizeTgReaction(emoji);
  await tgJson(token, 'setMessageReaction', {
    chat_id: chatId,
    message_id: messageId,
    reaction: [{ type: 'emoji', emoji: safeEmoji }],
  }).catch(() => {});
}

async function buildChatsView(db: D1NasuDatabase, chatJid: string) {
  const threads = await db.listChatThreads(chatJid);
  const active = threads.find((t) => Number(t.is_active) === 1) || threads[0];
  const lines = [
    `💬 <b>Your Saved Chats</b> <i>(${threads.length})</i>`,
    '',
    active
      ? `🟢 <b>Active:</b> ${escapeHtml(active.title)} <i>(${active.message_count} msgs)</i>`
      : `<i>Tap a chat below to restore its exact conversation context.</i>`,
    '',
    `<i>Switching restores that chat's history cleanly so you pick up right where you left off — memories, rules &amp; daily reminders stay active across all chats.</i>`,
  ];
  const rows: Array<Array<{ text: string; callback_data: string }>> = threads.slice(0, 14).map((t) => {
    const isAct = Number(t.is_active) === 1;
    const prefix = isAct ? '🟢' : '💬';
    return [
      {
        text: `${prefix} ${t.title} (${t.message_count})`,
        callback_data: `cb:chat:sw:${t.id}`,
      },
    ];
  });
  rows.push([
    { text: '✨ + New Chat', callback_data: 'cb:chat:new' },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return {
    html: lines.join('\n'),
    keyboard: { inline_keyboard: rows },
  };
}

async function getStudentQuotaSnapshot(db: D1NasuDatabase, chatJid: string, dayKey: string) {
  const [usage, lifeTextRaw, lifeVoiceRaw] = await Promise.all([
    db.getDailyUsage(dayKey),
    db.getSetting(`lifetime_text:${chatJid}`),
    db.getSetting(`lifetime_voice:${chatJid}`),
  ]);
  const textUsed = usage[`user_text:${chatJid}`] || 0;
  const voiceUsed = usage[`user_voice:${chatJid}`] || 0;
  const lifeText = Number(lifeTextRaw || 0);
  const lifeVoice = Number(lifeVoiceRaw || 0);
  return {
    textUsed,
    textCap: STUDENT_DAILY_TEXT_CAP,
    voiceUsed,
    voiceCap: STUDENT_DAILY_VOICE_CAP,
    freeTextLeft: Math.max(0, STUDENT_STARTER_FREE_COUNT - lifeText),
    freeVoiceLeft: Math.max(0, STUDENT_STARTER_FREE_COUNT - lifeVoice),
    lifeText,
    lifeVoice,
  };
}

async function buildLimitsView(
  db: D1NasuDatabase,
  env: Env,
  tz: string,
  isAdmin = false,
  chatJid?: string,
  isOwner = false
) {
  const dayKey = cairoDateStr(0, tz);
  if (!isAdmin && !isOwner && chatJid) {
    const q = await getStudentQuotaSnapshot(db, chatJid, dayKey);
    return {
      html: formatStudentLimitsCard(q),
      keyboard: {
        inline_keyboard: [
          [{ text: '🔄 Refresh', callback_data: 'cb:limits' }],
          [{ text: '🏠 Home', callback_data: 'cb:home' }],
        ],
      },
    };
  }
  const usage = await db.getDailyUsage(dayKey);
  const hasBackup = hasBackupGeminiKey(env);
  return {
    html: isAdmin ? formatLimitsCard(dayKey, usage, hasBackup) : formatSimpleLimitsCard(dayKey, usage, hasBackup),
    keyboard: isAdmin
      ? adminBackKeyboard([{ text: '🔄 Refresh Limits', callback_data: 'adm:limits' }])
      : {
          inline_keyboard: [
            [
              { text: '🔄 Refresh', callback_data: 'cb:limits' },
              { text: '🧠 AI Model', callback_data: 'cb:model:overview' },
            ],
            [{ text: '🏠 Home', callback_data: 'cb:home' }],
          ],
        },
  };
}

function isoDaysBetween(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  const t1 = Date.UTC(y1 || 2026, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2 || 2026, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / 86_400_000);
}

function cairoMinuteOfDay(tz: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === 'hour')?.value || 12) % 24;
    const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
    return h * 60 + m;
  } catch {
    return 12 * 60;
  }
}

function parseUtcSqliteDateMs(raw?: number | string | null): number {
  if (raw == null) return 0;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? (raw > 1e11 ? raw : raw * 1000) : 0;
  }
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    return Number.isFinite(n) && n > 0 ? (n > 1e11 ? n : n * 1000) : 0;
  }
  const iso = trimmed.includes('T') ? trimmed : `${trimmed.replace(' ', 'T')}Z`;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function cairoHourOfDay(tz: string): number {
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hour12: false })
      .formatToParts(new Date())
      .find((x) => x.type === 'hour')?.value;
    return Number(p || 12) % 24;
  } catch {
    return 12;
  }
}

function extractUpcomingExams(allSchedule: ScheduleEntry[], todayIso: string, groupNumber: number | null) {
  return allSchedule
    .filter((e) => e.session_type === 'exam' || Boolean(e.exam_date) || /\bexam\b/i.test(e.course))
    .map((e) => {
      const dt = (e.exam_date || e.session_date || '').trim();
      return {
        title: cleanCourseTitle(e.course),
        date: dt,
        time: e.start_time || '',
        daysLeft: dt ? Math.max(0, isoDaysBetween(todayIso, dt)) : 0,
        room: resolveRoomForGroup(e.location, e.group_rooms_json, groupNumber),
      };
    })
    .filter((x) => x.date && x.date >= todayIso)
    .sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : a.time.localeCompare(b.time)));
}

async function isAiModeOn(db: D1NasuDatabase, chatJid: string): Promise<boolean> {
  return (await db.getSetting(`ai_mode:${chatJid}`)) !== 'off';
}

async function buildMainHomeView(
  db: D1NasuDatabase,
  chatJid: string,
  tz: string,
  fallbackName: string,
  notice?: string,
  isOwner = false
) {
  const todayIso = cairoDateStr(0, tz);
  const tomorrowIso = cairoDateStr(1, tz);
  const yestIso = cairoDateStr(-1, tz);
  const cairoHour = cairoHourOfDay(tz);
  const [user, customWelcome, announcements, aiModeRaw, gam, studiedIds] = await Promise.all([
    db.getUser(chatJid),
    db.getSetting('welcome_message'),
    db.listAnnouncements(true),
    db.getSetting(`ai_mode:${chatJid}`),
    db.getUserGamification(chatJid, todayIso, yestIso),
    db.listStudiedLectureIdsForModule(chatJid, 'RS'),
  ]);
  const habitBits: string[] = [];
  if (gam.current_streak > 0) habitBits.push(`🔥 <code>${gam.current_streak}d</code> streak`);
  if (studiedIds.length > 0) habitBits.push(`📚 <code>${studiedIds.length}</code> studied`);
  const habitLine = habitBits.join(' · ');
  const streakBtnLabel = gam.current_streak > 0 ? `🔥 Streak (${gam.current_streak}d)` : '🔥 Study Streak';
  const showSmoking = todayIso <= '2026-12-17';
  const aiModeOn = aiModeRaw !== 'off';
  const groupNum = user?.group_number ?? null;
  const allSchedule = await db.listSchedule({ groupNumber: groupNum });
  const todaySessions = allSchedule.filter((e) => e.session_date === todayIso);
  let nextSessions: ScheduleEntry[] = [];
  let nextSessionsLabel = '';
  if (!todaySessions.length) {
    const tomorrowSessions = allSchedule.filter((e) => e.session_date === tomorrowIso);
    if (tomorrowSessions.length) {
      nextSessions = tomorrowSessions;
      nextSessionsLabel = 'Tomorrow';
    } else {
      const futureDates = allSchedule
        .map((e) => (e.session_date || '').trim())
        .filter((d) => d && d > todayIso)
        .sort();
      if (futureDates.length) {
        const firstDate = futureDates[0];
        nextSessions = allSchedule.filter((e) => e.session_date === firstDate);
        const daysAway = Math.round(
          (Date.parse(`${firstDate}T12:00:00Z`) - Date.parse(`${todayIso}T12:00:00Z`)) / 86_400_000
        );
        const shortDate = new Intl.DateTimeFormat('en-US', {
          timeZone: 'UTC',
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }).format(new Date(`${firstDate}T12:00:00Z`));
        nextSessionsLabel = `Next (${shortDate}${daysAway > 1 ? ` · in ${daysAway}d` : ''})`;
      }
    }
  }
  return {
    html: formatMainHomeCard({
      firstName: user?.first_name || fallbackName || '',
      groupNum,
      customWelcome,
      notice,
      cairoHour,
      todayIso,
      tomorrowIso,
      timeFormat: '12h',
      todaySessions,
      nextSessions,
      nextSessionsLabel,
      announcements,
      aiModeOn,
      aucDay: null,
      habitLine,
      isOwner,
    }),
    keyboard: mainHomeKeyboard(groupNum, aiModeOn, null, isOwner, streakBtnLabel, showSmoking),
  };
}

async function buildPlaylistsHubView(db: D1NasuDatabase, moduleName = 'RS') {
  const mod = (moduleName || 'RS').trim().toUpperCase();
  const playlists = await db.listPlaylists(undefined, mod);
  const counts = new Map<string, number>();
  for (const p of playlists) {
    const s = (p.subject || 'Other').trim() || 'Other';
    counts.set(s, (counts.get(s) || 0) + 1);
  }
  const subjects = Array.from(counts.entries())
    .map(([subject, count]) => ({ subject, count }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
  return {
    html: formatPlaylistsHubCard(subjects, playlists.length, mod),
    keyboard: playlistsHubKeyboard(subjects, mod),
  };
}

async function buildMaterialsHubView(db: D1NasuDatabase) {
  const categories = await db.listExtraMaterialCategories();
  return {
    html: formatMaterialsHubCard(categories),
    keyboard: materialsHubKeyboard(categories),
  };
}

async function sendStudentFeedbackToAdmin(
  db: D1NasuDatabase,
  env: Env,
  chatJid: string,
  senderName: string,
  username: string,
  feedbackText: string
): Promise<void> {
  const adminToken = (env.TELEGRAM_ADMIN_BOT_TOKEN || '').trim();
  const ownerId = (env.TELEGRAM_OWNER_ID || '').trim();
  if (!adminToken || !ownerId) return;
  const user = await db.getUser(chatJid);
  const html = formatAdminFeedbackCard(
    user?.first_name || senderName || 'Student',
    user?.username || username || '',
    chatJid,
    user?.group_number ?? null,
    feedbackText
  );
  await tgSendLongText(adminToken, ownerId, html, { parseMode: 'HTML' });
}

async function buildStudyHubView(db: D1NasuDatabase, chatJid: string, tz: string) {
  const todayIso = cairoDateStr(0, tz);
  const groupNum = await db.getUserGroup(chatJid);
  const allSchedule = await db.listSchedule({ groupNumber: groupNum });
  const exams = extractUpcomingExams(allSchedule, todayIso, groupNum);
  return {
    html: formatStudyHubCard(exams, groupNum),
    keyboard: studyHubKeyboard(),
  };
}

async function buildProfileHomeView(
  db: D1NasuDatabase,
  chatJid: string,
  fallbackName: string,
  notice?: string,
  isOwner = false,
  tz = 'Africa/Cairo'
) {
  const dayKey = cairoDateStr(0, tz);
  const yestKey = cairoDateStr(-1, tz);
  const [user, queueRaw, legacySingle, tagSetting, aiModeRaw, dmOptInRaw, checkinsMutedRaw, facts, callbacks, jobs, quota, gam] = await Promise.all([
    db.getUser(chatJid),
    db.getSetting(`model_queue:${chatJid}`),
    db.getSetting(`preferred_model:${chatJid}`),
    db.getSetting(`model_tag:${chatJid}`),
    db.getSetting(`ai_mode:${chatJid}`),
    db.getSetting(`student_dms_optin:${chatJid}`),
    db.getSetting(`checkins_muted:${chatJid}`),
    db.listFacts(50, chatJid),
    db.listCallbacks(true, chatJid),
    db.listJobs(true, chatJid),
    getStudentQuotaSnapshot(db, chatJid, dayKey),
    db.getUserGamification(chatJid, dayKey, yestKey),
  ]);
  const aiModeOn = aiModeRaw !== 'off';
  const studentDmsOn = dmOptInRaw === 'on';
  const checkinsOn = checkinsMutedRaw !== 'on';
  const queue = parseModelQueue(queueRaw, legacySingle);
  const streakLine = `🔥 <code>${gam.current_streak}d</code> · ❄️ <code>${gam.freeze_shields}</code> Shields`;
  return {
    html: formatProfileHomeCard({
      firstName: user?.first_name || fallbackName || '',
      groupNum: user?.group_number ?? null,
      aucDay: null,
      aiModeOn,
      studentDmsOn,
      checkinsOn,
      queue,
      tagEnabled: tagSetting === 'on',
      factsCount: facts.length,
      callbacksCount: callbacks.length,
      jobsCount: jobs.length,
      textUsed: quota.textUsed,
      textCap: quota.textCap,
      voiceUsed: quota.voiceUsed,
      voiceCap: quota.voiceCap,
      streakLine,
      isOwner,
      notice,
    }),
    keyboard: profileHomeKeyboard(aiModeOn, isOwner, studentDmsOn, checkinsOn),
  };
}

async function checkAndCountStudentLimits(
  db: D1NasuDatabase,
  token: string,
  chatId: string,
  chatJid: string,
  dayKey: string,
  isOwner: boolean,
  isVoice: boolean
): Promise<boolean> {
  if (isOwner) return true;
  const q = await getStudentQuotaSnapshot(db, chatJid, dayKey);
  if (isVoice) {
    if (q.lifeVoice < STUDENT_STARTER_FREE_COUNT) {
      await db.setSetting(`lifetime_voice:${chatJid}`, String(q.lifeVoice + 1));
      return true;
    }
    if (q.voiceUsed >= q.voiceCap) {
      await tgSendLongText(
        token,
        chatId,
        `🎤 <b>Daily Voice Limit Reached</b>\n\nYou've used all <code>${q.voiceCap}</code> voice messages for today. You can still send text or use any menu button anytime.`,
        { parseMode: 'HTML' }
      );
      return false;
    }
    await Promise.all([
      db.incrementUsage(dayKey, `user_voice:${chatJid}`),
      db.setSetting(`lifetime_voice:${chatJid}`, String(q.lifeVoice + 1)),
    ]);
    return true;
  }

  if (q.lifeText < STUDENT_STARTER_FREE_COUNT) {
    await db.setSetting(`lifetime_text:${chatJid}`, String(q.lifeText + 1));
    return true;
  }
  if (q.textUsed >= q.textCap) {
    await tgSendLongText(
      token,
      chatId,
      `💬 <b>Daily Message Limit Reached</b>\n\nYou've used all <code>${q.textCap}</code> text messages for today. Resets at midnight (Cairo time) — menus like <code>/lectures</code>, <code>/schedule</code>, and <code>/playlists</code> stay open anytime.`,
      { parseMode: 'HTML' }
    );
    return false;
  }
  await Promise.all([
    db.incrementUsage(dayKey, `user_text:${chatJid}`),
    db.setSetting(`lifetime_text:${chatJid}`, String(q.lifeText + 1)),
  ]);
  return true;
}

async function buildAdminStatsHtml(db: D1NasuDatabase, env: Env, tz: string): Promise<string> {
  const dayKey = cairoDateStr(0, tz);
  const [s, usage, timetable] = await Promise.all([
    db.getStats(),
    db.getDailyUsage(dayKey),
    db.getTimetableLecturesByWeek(),
  ]);
  const totalAiToday =
    (usage.llm_gemini_lite || 0) +
    (usage.llm_gemini_flagship || 0) +
    (usage.llm_backup || 0) +
    (usage.llm_gemma || 0);
  const accessBadge = s.accessMode === 'open' ? '🟢 Open to Students' : '🔒 Owner Only';
  const missingCount = timetable.totalTimetable - timetable.matchedCount;
  return [
    `<b>📊 NASU AI · Vault &amp; Cloud Stats</b>`,
    `<i>Cairo Date: ${escapeHtml(dayKey)}</i>`,
    '',
    `<b>🔐 Access:</b> ${accessBadge}`,
    `<b>👥 Users:</b> <code>${s.users}</code> · <b>💬 Stored Msgs:</b> <code>${s.messages}</code>`,
    '',
    `<b>📚 Academic Vault</b>`,
    `  • Timetable Lectures: <code>${timetable.totalTimetable}</code> (<code>✅ ${timetable.matchedCount}</code> matched · <code>⏳ ${missingCount}</code> missing slides)`,
    `  • Indexed Files: <code>${s.lectures}</code> slide packs + <code>${s.textbooks}</code> textbooks`,
    `  • Search Chunks: <code>${s.lectureChunks}</code> FTS5 chunks`,
    `  • Schedule Entries: <code>${s.scheduleEntries}</code>`,
    `  • YouTube Playlists: <code>${s.playlists}</code>`,
    `  • Active Rules: <code>${s.rules}</code> · Announcements: <code>${s.announcements}</code>`,
    '',
    `<b>⚡ Today's Activity</b>`,
    `  • AI Turns: <code>${totalAiToday}</code> · Worker Requests: <code>${usage.worker_requests || 0}</code>`,
    `  • Backup Gemini Key: ${hasBackupGeminiKey(env) ? '✅ Active' : '➖ Single key'}`,
  ].join('\n');
}

export function stripSyntheticLangWrappers(raw: string): string {
  return String(raw || '')
    .replace(/\[Replying to:\s*"[\s\S]*?"\]\s*/gi, '')
    .replace(/\[User voice note\s*\([^)]*\)\]:\s*"?/gi, '')
    .replace(/\[(?:Onboarding|Button Action|SYSTEM|Scheduled Task)[^\]]*\]\s*/gi, '')
    .replace(/User sent PDF\s*"[^"]*"\.\s*Read and help them\.?/gi, '')
    .replace(/\[Note:\s*User attached large PDF[^\]]*\]/gi, '')
    .replace(/^"+|"+$/g, '')
    .trim();
}

export function isLectureVoiceExplainBlocked(text: string, prevAssistant?: string): boolean {
  const clean = stripSyntheticLangWrappers(text);
  if (!clean) return false;
  if (/^\[Onboarding Voice Greeting\]/i.test(String(text || '').trim())) return false;

  const enExplain =
    /\b(?:explain|summarize|summary|walk\s*(?:me\s*)?through|teach\s*me|break\s*down|read)\b[\s\S]{0,60}\b(?:lecture|slides?|pdf|chapter|topic|lesson|disease|pathway|mechanism|histo\w*|physio\w*|anat\w*|biochem\w*|micro\w*|patho\w*|pharm\w*|rs|cvs)\b|\b(?:explain|summarize|teach\s*me)\s+(?:the\s+)?(?:whole|entire|full)\b/i.test(
      clean
    );
  const arExplain =
    /(?:اشرح|اشرحلي|اشرحيلي|شرح|لخص|لخصلي|تلخيص|فهمني|فهمنى|اقرا|اقرأ|اقرالي|تقرأ)[\s\S]{0,45}(?:محاضره|محاضرة|المحاضره|المحاضرة|سلايد|سلايدات|السلايدات|الدرس|الموضوع|بي\s*دي\s*اف|ملف|هيستو|فسيو|اناتومي|بايو|مايكرو|باثو|فارما|جهاز\s*تنفسي)|(?:اشرح|لخص)\s*(?:لي|لى)?\s*(?:المحاضرة|المحاضره|كلها|كاملة|بالكامل)/i.test(
      clean
    );
  const francoExplain =
    /(?:eshra7|ishra7|shara7|la5as|tal5ees|fahimni|fahemni)[\s\S]{0,45}(?:el\s*mo7adra|mo7adra|mohadra|el\s*slides|slides?|lecture|pdf|histo|physio|anat|biochem|micro|patho|pharm)|(?:eshra7|la5as)(?:ly|li)?\s*(?:el\s*mo7adra|kolaha)/i.test(
      clean
    );
  if (enExplain || arExplain || francoExplain) return true;

  const isShortFollowUp =
    /^(?:explain(?:\s+it|\s+this)?|summarize(?:\s+it)?|اشرحها|اشرحه|كمل\s*شرح|كمّل\s*شرح|لخصها|لخصه|eshra7ha|kamel\s*shar7)[!?.؟\s]*$/i.test(
      clean
    );
  if (isShortFollowUp && prevAssistant && /(?:lecture|slides?|pdf|محاضر|سلايد)/i.test(prevAssistant)) {
    return true;
  }
  return false;
}

export function stripStrayForeignScript(text: string): string {
  if (!text) return text;
  return text.replace(/[\u0900-\u0DFF\u1000-\u109F\u1100-\u11FF\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]+/g, '');
}

export function isHallucinatedDeliveryReply(finalReply: string, usedTools: string[]): boolean {
  const hasDeliveryTool = usedTools.some(
    (t) => t === 'create_file' || t === 'send_lecture_pdf' || t === 'send_lecture_audio' || t === 'open_bot_section'
  );
  if (!hasDeliveryTool) {
    if (/\[(?:Sent lecture PDF|Created file|Sent file|Opened bot section|Sent AI audio lecture)[^\]]*\]/i.test(finalReply)) {
      return true;
    }
    if (
      /\b(?:ready for download|updated,?\s*detailed revision|sent (?:you )?the (?:file|pdf|lecture)|attached the)\b|اتفضل\s*(?:ال|ملف)|بعتلك.*(?:ملف|محاضر|الجزء|بي\s*دي\s*اف|pdf)|جاري إرسال|ملف\s*pdf.*أهو|عملتلك.*ملف|هبعتهولك|هبعتلك/i.test(
        finalReply
      )
    ) {
      return true;
    }
    if (
      !/\n\s*(?:•|-|\*|\d+\.)\s|https?:\/\//i.test(finalReply) &&
      /\bhere (?:are|is) (?:all |the )?(?:remaining |flipped |non-flipped )?(?:[a-z]+\s+){0,3}(?:lecture\s+)?pdfs?\b/i.test(
        finalReply
      )
    ) {
      return true;
    }
  }
  if (
    !usedTools.includes('open_bot_section') &&
    (/\b(?:here is the (?:complete |live )?(?:rs )?(?:module )?overview|opened the .*?(?:menu|card|overview))\b/i.test(
      finalReply
    ) ||
      /زرار\s*(?:الـ?\s*)?(?:overview|\/lectures)|فتحت\s*(?:لك|لكِ)?\s*كارت/i.test(finalReply))
  ) {
    return true;
  }
  if (
    usedTools.length === 0 &&
    /\b(?:let'?s check|let me check|checking your|i'?ll check|let me generate|one sec|right away)\b|ثواني|لحظة|هشوفلك|جاري/i.test(
      finalReply
    ) &&
    finalReply.length < 200
  ) {
    return true;
  }
  return false;
}

export function detectStudentComplaintSignal(text: string): boolean {
  const s = String(text || '').trim();
  if (s.length < 3) return false;
  return /(?:غلط|مش ده|فين\s*(?:ال)?ملف|مفيش\s*حاجة|مبعتش|مابعتش|بايظ|خربان|not it|wrong|didn'?t send|nothing sent|broken|\bbug\b|hallucinat)/i.test(s);
}

async function notifyAdminProactive(
  env: Env,
  db: D1NasuDatabase,
  html: string,
  replyMarkup?: Record<string, unknown>
): Promise<void> {
  if (!env.TELEGRAM_ADMIN_BOT_TOKEN || !env.TELEGRAM_ADMIN_ID) return;
  const enabled = (await db.getSetting('admin_proactive_alerts')) !== 'off';
  if (!enabled) return;
  await tgSendLongText(env.TELEGRAM_ADMIN_BOT_TOKEN, env.TELEGRAM_ADMIN_ID, html, {
    parseMode: 'HTML',
    ...(replyMarkup ? { replyMarkup } : {}),
  }).catch(() => {});
}

async function notifyAdminErrorRateLimited(
  env: Env,
  db: D1NasuDatabase,
  source: string,
  detail: string
): Promise<void> {
  const now = Date.now();
  const lastRaw = await db.getSetting('admin_last_err_alert_at');
  if (lastRaw && now - Number(lastRaw) < 10 * 60_000) return;
  await db.setSetting('admin_last_err_alert_at', String(now)).catch(() => {});
  await notifyAdminProactive(
    env,
    db,
    [
      `⚠️ <b>NASU AI Error Alert</b> (<code>${escapeHtml(source)}</code>)`,
      `<blockquote>${escapeHtml(String(detail || '').slice(0, 350))}</blockquote>`,
      `<i>Rate-limited to 1 alert / 10 min.</i>`,
    ].join('\n'),
    {
      inline_keyboard: [
        [
          { text: '🩺 Run Audit', callback_data: 'adm:audit' },
          { text: '📊 Error Logs', callback_data: 'adm:sys:errors' },
        ],
        [{ text: '🔕 Mute Alerts', callback_data: 'adm:cfg:admalerts' }],
      ],
    }
  );
}

export function stripHallucinatedActionMarkers(text: string): string {
  if (!text) return text;
  return text
    .replace(/`?\s*(?:📄\s*)?\[(?:Sent lecture PDF|Created file|Sent file|Opened bot section|Sent AI audio lecture)[^\]]*\]\s*`?/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function cleanLatexToUnicode(text: string): string {
  if (!text) return text;
  const savedTokens: string[] = [];
  let s = text.replace(
    /\[(?:Created|Sent)\s+(?:lecture\s+PDF|file|AI audio lecture):[^\]]+\]|\b[A-Za-z0-9-]+(?:_[A-Za-z0-9-]+)+\.(?:pdf|rtf|docx?|txt|md|csv|json|xlsx?|pptx?|jpg|jpeg|png|mp3|ogg|m4a|zip)\b|\b[A-Za-z0-9-]+(?:_[A-Za-z0-9-]+){2,}\b/gi,
    (m) => {
      savedTokens.push(m);
      return `\uFFF0FILE${savedTokens.length - 1}\uFFF1`;
    }
  );
  s = s
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/\$([^$\n]+?)\$/g, '$1')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1 / $2)')
    .replace(/\\mu(?![a-zA-Z])/g, 'µ')
    .replace(/\\Delta(?![a-zA-Z])/g, 'Δ')
    .replace(/\\alpha(?![a-zA-Z])/g, 'α')
    .replace(/\\beta(?![a-zA-Z])/g, 'β')
    .replace(/\\gamma(?![a-zA-Z])/g, 'γ')
    .replace(/\\propto(?![a-zA-Z])/g, '∝')
    .replace(/\\times(?![a-zA-Z])/g, '×')
    .replace(/\\pm(?![a-zA-Z])/g, '±')
    .replace(/\\leq?(?![a-zA-Z])/g, '≤')
    .replace(/\\geq?(?![a-zA-Z])/g, '≥')
    .replace(/\\approx(?![a-zA-Z])/g, '≈')
    .replace(/\\(?:rightarrow|to)(?![a-zA-Z])/g, '→')
    .replace(/\\leftarrow(?![a-zA-Z])/g, '←')
    .replace(/\\uparrow(?![a-zA-Z])/g, '↑')
    .replace(/\\downarrow(?![a-zA-Z])/g, '↓')
    .replace(/\\(?:text|mathrm|mathbf|mathit|bar|overline|dot|ddot|hat|vec|tilde)\{([^{}]+)\}/g, '$1')
    .replace(/\\%/g, '%')
    .replace(/\\[,;\s]/g, ' ');
  const sup: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻', '+': '⁺' };
  const sub: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
  s = s.replace(/\^\{([0-9+-]+)\}|\^([0-9])/g, (_, grp, single) =>
    String(grp ?? single)
      .split('')
      .map((c) => sup[c] || c)
      .join('')
  );
  s = s.replace(/(?<![A-Za-z0-9_])_\{([0-9]+)\}|(?<=[A-Za-z])_([0-9])(?![0-9_])/g, (_, grp, single) =>
    String(grp ?? single)
      .split('')
      .map((c) => sub[c] || c)
      .join('')
  );
  s = s.replace(/_\{([^{}]+)\}|\^\{([^{}]+)\}/g, '$1$2');
  s = s.replace(/\uFFF0FILE(\d+)\uFFF1/g, (_, idx) => savedTokens[Number(idx)] ?? '');
  return s.replace(/[ \t]{2,}/g, ' ');
}

export function sanitizeUnverifiedUrls(text: string, verifiedUrls: Set<string>): string {
  if (!text) return text;
  const isAllowed = (rawUrl: string): boolean => {
    const cleaned = rawUrl.replace(/[.,;!?]+$/, '');
    if (/^https?:\/\/drive\.google\.com\/?$/i.test(cleaned)) return false;
    return verifiedUrls.has(cleaned) || verifiedUrls.has(rawUrl);
  };
  const normalized = text.replace(
    /(https?:\/\/(?:drive\.google\.com\/(?:file\/d|drive\/folders)|(?:www\.)?youtube\.com\/(?:playlist\?list=|watch\?v=))[^\s"'<>)\]]+)\n([A-Za-z0-9_/?=&%-]+)/gi,
    (full, u1: string, u2: string) => (!isAllowed(u1) && isAllowed(u1 + u2) ? `${u1}${u2}` : full)
  );
  const fallbackCmd = (url: string) => (/youtube\.com/i.test(url) ? '(open /playlists)' : '(open /lectures)');
  const mdCleaned = normalized.replace(
    /\[([^\]]+)\]\((https?:\/\/(?:drive\.google\.com(?:\/(?:file\/d\/|drive\/folders\/)[^)\s"']*)?|(?:www\.)?youtube\.com\/playlist\?list=[^)\s"']+))(?:\s+"[^"]*")?\)/gi,
    (full, label: string, url: string) => (isAllowed(url) ? full : `${label} ${fallbackCmd(url)}`)
  );
  return mdCleaned
    .replace(
      /https?:\/\/(?:drive\.google\.com(?:\/(?:file\/d\/|drive\/folders\/)[^\s"'<>)\]]*)?|(?:www\.)?youtube\.com\/playlist\?list=[^\s"'<>)\]]+)/gi,
      (rawUrl) => (isAllowed(rawUrl) ? rawUrl : fallbackCmd(rawUrl))
    )
    .replace(/\[([^\]]+)\]\(\s*\(open \/(lectures|playlists)\)\s*\)/gi, '$1 (open /$2)');
}

export function containsProfanityOrSlur(text: string): boolean {
  if (!text) return false;
  return /(?:^|[^\p{L}\p{N}])(?:خول|علق|زنجي|متناك|كسم|شرموط|عرص|منيوك|ابن\s*(?:ال)?وسخ|كس\s*ام)(?:[^\p{L}\p{N}]|$)/iu.test(
    text
  );
}

async function runStudentAgentTurn(
  chatJid: string,
  chatId: string,
  userText: string,
  mediaParts: MediaPart[],
  mediaLabel: string,
  skipStoreUser: boolean,
  db: D1NasuDatabase,
  router: EdgeModelRouter,
  env: Env,
  ctx: ExecutionContext,
  userMessageId?: number,
  latestMedia?: { type: string; fileId: string } | null,
  langHintText?: string
): Promise<void> {
  const tz = (env.TIMEZONE || 'Africa/Cairo').trim();
  const token = env.TELEGRAM_BOT_TOKEN;
  const dayKey = cairoDateStr(0, tz);

  if (!skipStoreUser && userText.trim()) {
    await db.addMessage(chatJid, 'user', userText.trim(), mediaLabel);
  }

  const [
    facts,
    callbacks,
    activeJobs,
    pendingApproval,
    rulesRows,
    annRows,
    stats,
    userGroup,
    history,
    queueRaw,
    legacySingle,
    addonRaw,
    tempRaw,
    globalQueueRaw,
    reactionsRaw,
    voiceRaw,
  ] = await Promise.all([
    db.listFacts(30, chatJid),
    db.listCallbacks(true, chatJid),
    db.listJobs(true, chatJid),
    db.getLatestPendingApproval(chatJid),
    db.listRules(true),
    db.listAnnouncements(true),
    db.getStats(),
    db.getUserGroup(chatJid),
    db.getRecentMessages(chatJid, 24),
    db.getSetting(`model_queue:${chatJid}`),
    db.getSetting(`preferred_model:${chatJid}`),
    db.getSetting('system_prompt_addon'),
    db.getSetting('global_temperature'),
    db.getSetting('global_default_queue'),
    db.getSetting('reactions_enabled'),
    db.getSetting('voice_enabled'),
  ]);

  const reactionsOn = reactionsRaw !== 'off';
  const voiceOn = voiceRaw !== 'off';
  const isOwnerTurn = Boolean(env.TELEGRAM_OWNER_ID && env.TELEGRAM_OWNER_ID === chatId);
  const parsedTemp = Number(tempRaw);
  const temperature = Number.isFinite(parsedTemp) && parsedTemp >= 0.1 && parsedTemp <= 1.2 ? parsedTemp : 0.45;

  const historyPrior = skipStoreUser ? history : history.slice(0, -1);
  const priorUserTexts = historyPrior
    .filter((m) => m.role === 'user')
    .map((m) => stripSyntheticLangWrappers(m.content))
    .filter(Boolean);
  const prevAssistantText = [...historyPrior].reverse().find((m) => m.role === 'assistant')?.content || '';
  const langSource = stripSyntheticLangWrappers(langHintText !== undefined ? langHintText : userText);
  const isOnboardingVoice = /^\[Onboarding Voice Greeting\]/i.test(userText.trim());
  const blockVoiceForTurn = !isOnboardingVoice && isLectureVoiceExplainBlocked(langSource || userText, prevAssistantText);
  const allowVoiceThisTurn = voiceOn && !blockVoiceForTurn;

  const isScheduledTaskTurn = /^\[SYSTEM SCHEDULED TASK/i.test(userText.trim());
  const activeStudentTools = STUDENT_TOOLS.filter(
    (t) =>
      (reactionsOn || t.name !== 'react_to_message') &&
      (allowVoiceThisTurn || t.name !== 'send_voice_note') &&
      (!isScheduledTaskTurn || t.name !== 'schedule_job')
  );

  const curHour = cairoHourOfDay(tz);
  const partOfDay = curHour >= 5 && curHour < 12 ? 'Morning' : curHour >= 12 && curHour < 17 ? 'Afternoon' : curHour >= 17 && curHour < 23 ? 'Evening' : 'Late Night';
  const curRsWeek = await resolveCurrentRsWeek(db, tz);
  const nowClock = new Date().toLocaleString('en-US', {
    timeZone: tz,
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const nowTime = `${nowClock} (${partOfDay})${curRsWeek ? ` · Active Module Week: ${curRsWeek.label}` : ''}`;
  const languageLock = buildLanguageLock(langSource, priorUserTexts);
  const todayWeekday = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long' }).format(new Date());
  const tmrWeekday = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long' }).format(
    new Date(Date.now() + 86_400_000)
  );
  let verifiedSchedAddon = '';
  if (
    userGroup &&
    (isScheduledTaskTurn ||
      /(?:schedule|today|tomorrow|tmr|sgd|lab|exam|بكرة|بكره|النهاردة|النهارده|جدول|عندي\s*ايه|عليا\s*ايه|محاضرات|سكاشن|لاب|عملي|امتحان|ساعة|امتى)/i.test(
        userText
      ))
  ) {
    try {
      const todayIso = cairoDateStr(0, tz);
      const tmrIso = cairoDateStr(1, tz);
      const [tdEntries, tmEntries] = await Promise.all([
        db.listSchedule({ date: todayIso, groupNumber: userGroup }),
        db.listSchedule({ date: tmrIso, groupNumber: userGroup }),
      ]);
      const tdAll = [...tdEntries].sort(
        (a, b) => startMinutes(a.start_time) - startMinutes(b.start_time)
      );
      const tmAll = [...tmEntries].sort(
        (a, b) => startMinutes(a.start_time) - startMinutes(b.start_time)
      );
      const fmtList = (arr: ScheduleEntry[]) =>
        arr.length
          ? arr
              .map(
                (e) =>
                  `- ${cleanCourseTitle(e.course)} | ${formatTime12h(e.start_time)}–${formatTime12h(e.end_time)} | ${resolveRoomForGroup(e.location, e.group_rooms_json, userGroup)}`
              )
              .join('\n')
          : '- No scheduled sessions';
      verifiedSchedAddon = `\n\nVERIFIED D1 SCHEDULE (Group ${userGroup}):\nTODAY (${todayWeekday}, ${todayIso}):\n${fmtList(tdAll)}\nTOMORROW (${tmrWeekday}, ${tmrIso}):\n${fmtList(tmAll)}`;
    } catch {
      // non-fatal schedule prefetch error
    }
  }
  let verifiedWeatherAddon = '';
  if (/(?:weather|طقس|جو|الجو|مطر|برد|حر|outfit|لبس|هلبس)/i.test(userText)) {
    try {
      const dayOffset: 0 | 1 = curHour >= 18 || /tomorrow|tmr|بكر[ةه]/i.test(userText) ? 1 : 0;
      const w = await fetchAinShamsWeather(6000, dayOffset);
      verifiedWeatherAddon = `\n\nVERIFIED LIVE AIN SHAMS WEATHER (${dayOffset === 1 ? `TOMORROW ${tmrWeekday}` : `TODAY ${todayWeekday}`} ${w.dateStr}): ${w.conditionLabel}, ${w.tempMaxC}°C / ${w.tempMinC}°C (feels ${w.feelsMinC}°–${w.feelsMaxC}°C), Morning ${w.morning.tempC}°C / Afternoon ${w.afternoon.tempC}°C / Evening ${w.evening.tempC}°C, Rain max ${w.rainProbMaxPct}% (${w.rainSumMm}mm), Wind ${w.windMaxKmh} km/h`;
    } catch {
      // non-fatal weather prefetch error
    }
  }
  let activeQuizAddon = '';
  if (
    /(?:question|quiz|mcq|which\s+lecture|lecture\s+is\s+that|سؤال|كويز|انهي|أنهي|محاضرة\s*ايه|محاضره\s*ايه)/i.test(
      userText
    )
  ) {
    try {
      const qMeta = await db.getSettingWithMeta(`habit_quiz_state:${chatJid}`);
      if (qMeta?.value && Date.now() - qMeta.updated_at <= 30 * 60_000) {
        const sess = JSON.parse(qMeta.value) as HabitQuizSession;
        if (Array.isArray(sess.qIds) && sess.qIds.length > 0) {
          const safeIdx = Math.max(0, Math.min(Number(sess.idx || 0), sess.qIds.length - 1));
          const qId = sess.qIds[safeIdx];
          const qItem = await resolveQuizMcqAsync(db, qId, sess.dayKey || dayKey, chatJid);
          if (qItem) {
            const optsTxt = qItem.options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join(' | ');
            activeQuizAddon = `\n\nACTIVE /streak QUIZ QUESTION ON STUDENT'S SCREEN (do NOT spoil the answer unless they asked for the answer/explanation):\n- Subject: ${qItem.subject} · Week ${qItem.weekNum || 'RS'}\n- Lecture Title: ${qItem.lectureTitle}\n- Question: ${qItem.question}\n- Options: ${optsTxt}`;
          }
        }
      }
    } catch {
      // non-fatal active quiz prefetch error
    }
  }
  const scheduledTaskGrounding = isScheduledTaskTurn
    ? `\n\nSCHEDULED TASK GROUNDING (CRITICAL): Use ONLY the LIVE CLOCK, VERIFIED D1 SCHEDULE, and VERIFIED LIVE WEATHER above (or call get_schedule). NEVER reuse dates, lectures, or temperatures from earlier chat history!`
    : '';
  const system = buildSystemPrompt({
    ownerName: (env.OWNER_NAME || '').trim(),
    botName: (env.BOT_NAME || 'NASU AI').trim(),
    nowTime,
    timezone: tz,
    facts,
    callbacks,
    activeJobs,
    pendingApproval,
    customRules: rulesRows.map((r) => r.rule),
    announcements: annRows.map((a) => ({ title: a.title, body: a.body })),
    lectureCount: stats.lectures,
    textbookCount: stats.textbooks,
    playlistCount: stats.playlists,
    scheduleCount: stats.scheduleEntries,
    userGroup,
    systemPromptAddon: `${addonRaw || ''}${verifiedSchedAddon}${verifiedWeatherAddon}${activeQuizAddon}${scheduledTaskGrounding}`,
    languageLock,
  });

  const isUserVoiceInput = mediaLabel === 'voice';
  const voiceIntentClean = (langSource || userText).replace(/(?:نفسي|عايز[ةه]?|بقيت|ه)?\s*[أا]صوت(?:\s|$|[!.؟،])/gi, ' ');
  const userAskedVoiceOnly = /(?:بالفويس|فويس\s*بس|صوت\s*بس|voice\s*only|reply\s*with\s*voice|رد\s*(?:علي[اّ]?\s*)?(?:ب)?فويس|كلمني\s*(?:ب)?فويس)/i.test(
    voiceIntentClean
  );
  const userAskedBoth = /(?:text\s*and\s*voice|فويس\s*و\s*نص|نص\s*و\s*فويس)/i.test(voiceIntentClean);
  const hasVoiceRequestWord = /(?:voice|audio|ريكورد|فويس|بصوت|صوتي)/i.test(voiceIntentClean);
  const enforceVoiceOnly = allowVoiceThisTurn && (isUserVoiceInput || userAskedVoiceOnly) && !userAskedBoth;

  let attachedAudioBtn: { id: number; title: string } | null = null;
  if (blockVoiceForTurn && (isUserVoiceInput || userAskedVoiceOnly || hasVoiceRequestWord)) {
    try {
      const rsFiles = await db.listModuleDriveFiles('RS');
      const matched = matchScheduleSessionToDriveFile(langSource || userText, 'lecture', rsFiles);
      if (matched) {
        const audioRec = await db.getLectureAudio(matched.id);
        if (audioRec?.file_id) {
          attachedAudioBtn = { id: matched.id, title: matched.title };
        }
      }
    } catch {
      // ignore optional pre-recorded audio lookup
    }
  }

  let baseHistory = isScheduledTaskTurn
    ? history.filter((m) => !/^\[SYSTEM SCHEDULED TASK/i.test(m.content) && !/tomorrow(?:'s)?\s+(?:schedule|lineup)|Cairo's sitting at/i.test(m.content)).slice(-2)
    : history;
  if (isScheduledTaskTurn) {
    let firstUserIdx = baseHistory.findIndex((m) => m.role === 'user');
    baseHistory = firstUserIdx >= 0 ? baseHistory.slice(firstUserIdx) : [];
  }
  const conversation: ChatMessage[] = baseHistory
    .map((m) => ({
      role: m.role,
      content: m.content.replace(/\[Sent (?:voice note|file|image):[^\]]*\]/gi, '').trim(),
    }))
    .filter((m) => m.content.length > 0);
  if (skipStoreUser || conversation.length === 0) {
    conversation.push({ role: 'user', content: userText, media: mediaParts.length ? mediaParts : undefined });
  } else if (mediaParts.length > 0) {
    for (let i = conversation.length - 1; i >= 0; i--) {
      if (conversation[i].role === 'user') {
        conversation[i].media = mediaParts;
        break;
      }
    }
  }
  if (enforceVoiceOnly) {
    for (let i = conversation.length - 1; i >= 0; i--) {
      if (conversation[i].role === 'user') {
        conversation[i].content += '\n[Turn directive: If the user asks to send a PDF, file, or open a menu/overview, call that tool FIRST alongside send_voice_note. Reply to the student ONLY via send_voice_note (output ZERO text).]';
        break;
      }
    }
  } else if (blockVoiceForTurn && (isUserVoiceInput || userAskedVoiceOnly || hasVoiceRequestWord)) {
    for (let i = conversation.length - 1; i >= 0; i--) {
      if (conversation[i].role === 'user') {
        conversation[i].content +=
          `\n[Turn directive: Live AI voice notes are disabled for lecture explanations so explanations stay complete and accurate. Briefly note in 1 calm line that full lecture explanations are sent in text (and pre-recorded 🎧 AI Audio lives inside /lectures), then IMMEDIATELY call read_lecture_content (or list_lectures + read_lecture_content) to deliver a rich, thorough TEXT explanation of the requested lecture right now!]`;
        break;
      }
    }
  }

  const sentPdfIds = new Set<number>();
  const sentPdfTitles = new Map<number, string>();
  const toolCtx: EdgeToolContext = {
    chatJid,
    chatId,
    env,
    db,
    deliverText: (txt) => tgSendLongText(token, chatId, markdownToTelegramHtml(txt), { parseMode: 'HTML' }),
    deliverAudio: async (bytes, fn, mime, method) => {
      await tgUpload(token, method, method === 'sendVoice' ? 'voice' : 'audio', bytes, fn, mime, { chat_id: chatId });
    },
    deliverPhoto: async (bytes, caption) => {
      await tgUpload(token, 'sendPhoto', 'photo', bytes, 'image.png', 'image/png', {
        chat_id: chatId,
        ...(caption ? { caption: caption.slice(0, 1024) } : {}),
      });
    },
    deliverDocument: async (bytes, fn, mime, caption) => {
      await tgUpload(token, 'sendDocument', 'document', bytes, fn, mime, {
        chat_id: chatId,
        ...(caption ? { caption: caption.slice(0, 1024) } : {}),
      });
    },
    sendStudentDm: async (recipientJid, htmlMessage) => {
      const cid = recipientJid.replace(/^tg:/, '');
      await tgSendLongText(token, cid, htmlMessage, { parseMode: 'HTML' });
    },
    deliverMediaByFileId: async (mediaType, fileId, caption) => {
      await tgSendMediaByFileId(token, chatId, mediaType, fileId, caption);
    },
    runInBackground: (taskName, fn) => {
      ctx.waitUntil(
        (async () => {
          try {
            await fn();
          } catch (err) {
            await db.addChatLog({
              chat_jid: chatJid,
              bot_kind: 'main',
              user_text: `[bg:${taskName}]`,
              assistant_text: '',
              provider: taskName,
              model: '',
              fallback_chain: '[]',
              tool_calls_json: JSON.stringify([taskName]),
              latency_ms: 0,
              had_error: 1,
              error_detail: err instanceof Error ? err.message : String(err),
            });
          }
        })()
      );
    },
    sendAction: async (action) => {
      await tgJson(token, 'sendChatAction', { chat_id: chatId, action }).catch(() => {});
    },
    reactToMessage: async (emoji) => {
      if (!userMessageId || !reactionsOn) return;
      const safeEmoji = normalizeTgReaction(emoji);
      await tgJson(token, 'setMessageReaction', {
        chat_id: chatId,
        message_id: userMessageId,
        reaction: [{ type: 'emoji', emoji: safeEmoji }],
      }).catch(() => {});
    },
    sendDrivePdf: async (driveFileId) => {
      if (sentPdfIds.has(driveFileId)) {
        return { ok: true, title: sentPdfTitles.get(driveFileId) || 'PDF', driveUrl: '' };
      }
      const f = await db.getDriveFileById(driveFileId);
      if (!f) return { ok: false, title: '', driveUrl: '', error: 'Lecture PDF not found.' };
      let replyMarkup: Record<string, unknown> | undefined;
      if (sentPdfIds.size < 2) {
        const isStudied = await db.isLectureStudied(chatJid, f.id);
        replyMarkup = pdfDocumentActionKeyboard(f, isStudied);
      }
      const res = await deliverDriveFilePdf(db, token, chatId, f, ctx, replyMarkup ? { replyMarkup } : undefined);
      if (res.sent) {
        sentPdfIds.add(driveFileId);
        sentPdfTitles.set(driveFileId, f.title);
      }
      return {
        ok: res.sent,
        title: f.title,
        driveUrl: f.drive_url || '',
        ...(res.sent ? {} : { error: 'Could not send file or link right now.' }),
      };
    },
    sendLectureAudio: async (query) => {
      const recs = await db.listLectureAudio();
      if (!recs.length) return { ok: false, error: 'No pre-recorded AI audio lectures exist yet.' };
      const stop = new Set(['the', 'and', 'for', 'with', 'part', 'lec', 'lecture', 'audio', 'voice', 'recording', 'ai', 'rs', 'nasu', 'flipped']);
      const toks = query
        .toLowerCase()
        .replace(/[^a-z0-9\u0600-\u06ff]+/gi, ' ')
        .split(/\s+/)
        .filter((w) => (w.length >= 2 || /^\d+$/.test(w)) && !stop.has(w));
      let best: (typeof recs)[number] | null = null;
      let bestScore = 0;
      for (const r of recs) {
        const hay = `${r.title} ${r.performer} ${r.caption}`.toLowerCase();
        let sc = 0;
        for (const t of toks) {
          if (hay.includes(t)) sc += t.length >= 4 ? 2 : 1;
        }
        if (sc > bestScore) {
          bestScore = sc;
          best = r;
        }
      }
      if (!best || bestScore === 0) {
        return {
          ok: false,
          error: `No pre-recorded AI audio lecture matches "${query}". Currently available: ${recs.map((r) => r.title).join(', ')}`,
        };
      }
      const cap = `🎧 <b>${escapeHtml(best.title)}</b>\n<i>${escapeHtml(best.performer)}</i>`;
      await tgSendMediaByFileId(token, chatId, 'audio', best.file_id, cap);
      return { ok: true, title: best.title };
    },
    sendBotSection: async (section, subjectArg) => {
      if (section === 'overview') {
        const [files, studiedIds] = await Promise.all([
          db.listDriveOverviewFiles('RS'),
          db.listStudiedLectureIdsForModule(chatJid, 'RS'),
        ]);
        const studiedSet = new Set(studiedIds);
        if (files.length === 1) {
          const file = files[0];
          const audioRec = await db.getLectureAudio(file.id);
          await tgSendLongText(token, chatId, formatDriveFileDeliveryCard(file, [], audioRec), {
            parseMode: 'HTML',
            replyMarkup: driveFileDeliveryKeyboard(file, [], 'cb:drv:mod:RS', audioRec, studiedSet.has(file.id)),
          });
        } else {
          await tgSendLongText(
            token,
            chatId,
            formatDriveFileListCard('📋 RS · Module Overview', `${files.length} overview file(s)`, files, studiedSet),
            {
              parseMode: 'HTML',
              replyMarkup: driveFileListKeyboard(files, 'cb:drv:mod:RS', 'cb:home', false, studiedSet),
            }
          );
        }
        return { ok: true, section, detail: 'Sent RS Module Overview card with download/PDF buttons' };
      }
      if (section === 'subjects') {
        const subjects = await db.listDriveWeekLectureSubjects('RS');
        const matched = matchDriveSubjectName(subjects, subjectArg);
        if (matched) {
          const sc = driveSubjectToCode(matched);
          const [files, studiedIds] = await Promise.all([
            db.listDriveWeekLecturesForSubject('RS', matched),
            db.listStudiedLectureIdsForModule(chatJid, 'RS'),
          ]);
          const studiedSet = new Set(studiedIds);
          await tgSendLongText(
            token,
            chatId,
            formatDriveFileListCard(`📚 RS · ${matched}`, `All weeks (${files.length} lectures)`, files, studiedSet),
            {
              parseMode: 'HTML',
              replyMarkup: driveFileListKeyboard(
                files,
                'cb:drv:bysub:RS',
                'cb:home',
                true,
                studiedSet,
                `cb:drv:all:bs:RS:${sc}:0`
              ),
            }
          );
          return { ok: true, section, detail: `Sent RS ${matched} lectures card (${files.length} files) with 1-tap Send All PDFs` };
        }
        await tgSendLongText(token, chatId, formatDriveAllSubjectsCard('RS', subjects), {
          parseMode: 'HTML',
          replyMarkup: driveAllSubjectsKeyboard('RS', subjects),
        });
        return { ok: true, section, detail: 'Sent RS Browse by Subject picker card' };
      }
      if (section === 'practicals') {
        const subjects = await db.listDrivePracticalSubjects('RS');
        const matched = matchDriveSubjectName(subjects, subjectArg);
        if (matched) {
          const sc = driveSubjectToCode(matched);
          const [files, studiedIds] = await Promise.all([
            db.listDrivePracticalFiles('RS', matched),
            db.listStudiedLectureIdsForModule(chatJid, 'RS'),
          ]);
          const studiedSet = new Set(studiedIds);
          await tgSendLongText(
            token,
            chatId,
            formatDriveFileListCard(`🧪 RS Practical · ${matched}`, `${files.length} files available`, files, studiedSet),
            {
              parseMode: 'HTML',
              replyMarkup: driveFileListKeyboard(
                files,
                'cb:drv:pr:RS',
                'cb:home',
                true,
                studiedSet,
                `cb:drv:all:pr:RS:${sc}:0`
              ),
            }
          );
          return { ok: true, section, detail: `Sent RS Practical · ${matched} card (${files.length} files) with Send All PDFs` };
        }
        await tgSendLongText(token, chatId, formatDrivePracticalSubjectsCard('RS', subjects), {
          parseMode: 'HTML',
          replyMarkup: drivePracticalSubjectsKeyboard('RS', subjects),
        });
        return { ok: true, section, detail: 'Sent RS Practical subjects picker card' };
      }
      if (section === 'sgds') {
        const subjects = await db.listDriveSgdSubjects('RS');
        const matched = matchDriveSubjectName(subjects, subjectArg);
        if (matched) {
          const sc = driveSubjectToCode(matched);
          const [files, studiedIds] = await Promise.all([
            db.listDriveSgdFiles('RS', matched),
            db.listStudiedLectureIdsForModule(chatJid, 'RS'),
          ]);
          const studiedSet = new Set(studiedIds);
          await tgSendLongText(
            token,
            chatId,
            formatDriveFileListCard(`💬 RS SGDs · ${matched}`, `${files.length} files available`, files, studiedSet),
            {
              parseMode: 'HTML',
              replyMarkup: driveFileListKeyboard(
                files,
                'cb:drv:sg:RS',
                'cb:home',
                true,
                studiedSet,
                `cb:drv:all:sg:RS:${sc}:0`
              ),
            }
          );
          return { ok: true, section, detail: `Sent RS SGDs · ${matched} card (${files.length} files) with Send All PDFs` };
        }
        await tgSendLongText(token, chatId, formatDriveSgdSubjectsCard('RS', subjects), {
          parseMode: 'HTML',
          replyMarkup: driveSgdSubjectsKeyboard('RS', subjects),
        });
        return { ok: true, section, detail: 'Sent RS SGD subjects picker card' };
      }
      if (section === 'formatives') {
        const [files, studiedIds] = await Promise.all([
          db.listDriveFormativeFiles('RS'),
          db.listStudiedLectureIdsForModule(chatJid, 'RS'),
        ]);
        const studiedSet = new Set(studiedIds);
        await tgSendLongText(
          token,
          chatId,
          formatDriveFileListCard('📝 RS · Formative Exams', `${files.length} quizzes available`, files, studiedSet),
          {
            parseMode: 'HTML',
            replyMarkup: driveFileListKeyboard(files, 'cb:drv:mod:RS', 'cb:home', false, studiedSet, 'cb:drv:all:fm:RS:0'),
          }
        );
        return { ok: true, section, detail: `Sent RS Formative Exams card (${files.length} quizzes) with Send All PDFs` };
      }
      if (section === 'playlists') {
        const view = await buildPlaylistsHubView(db, 'RS');
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
        return { ok: true, section, detail: 'Sent /playlists RS YouTube hub card' };
      }
      if (section === 'streak') {
        const view = await buildHabitHubView(db, chatJid, tz, '');
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
        return { ok: true, section, detail: 'Sent /streak interactive hub card' };
      }
      if (section === 'smoking') {
        await tgSendLongText(token, chatId, formatSmokingProjectHubCard(), {
          parseMode: 'HTML',
          replyMarkup: smokingProjectHubKeyboard(),
        });
        return { ok: true, section, detail: 'Sent /smoking project hub & examples menu' };
      }
      if (section === 'lectures') {
        const view = await buildDriveModuleView(db, 'RS', tz, chatJid);
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
        return { ok: true, section, detail: 'Sent /lectures browser card' };
      }
      if (section === 'schedule') {
        const view = await buildScheduleView(db, chatJid, tz, 'd:0');
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
        return { ok: true, section, detail: 'Sent /schedule card' };
      }
      if (section === 'profile') {
        const view = await buildProfileHomeView(db, chatJid, '', undefined, isOwnerTurn, tz);
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
        return { ok: true, section, detail: 'Sent /profile card' };
      }
      if (section === 'weather') {
        const weather = await fetchAinShamsWeather();
        const todayLabel = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }).format(new Date());
        await tgSendLongText(token, chatId, formatMorningWeatherCard(weather, todayLabel), {
          parseMode: 'HTML',
        });
        return { ok: true, section, detail: 'Sent Ain Shams University weather brief' };
      }
      return { ok: false, section, error: 'Unsupported section' };
    },
    checkAndConsumeVoiceQuota: async () => {
      if (isOwnerTurn || isUserVoiceInput) return true;
      const q = await getStudentQuotaSnapshot(db, chatJid, dayKey);
      if (q.lifeVoice < STUDENT_STARTER_FREE_COUNT) {
        await db.setSetting(`lifetime_voice:${chatJid}`, String(q.lifeVoice + 1));
        return true;
      }
      if (q.voiceUsed >= q.voiceCap) return false;
      await Promise.all([
        db.incrementUsage(dayKey, `user_voice:${chatJid}`),
        db.setSetting(`lifetime_voice:${chatJid}`, String(q.lifeVoice + 1)),
      ]);
      return true;
    },
    latestMedia: latestMedia || null,
    userRequestedPdf: /\bpdf\b|بي\s*دي\s*اف/i.test(langSource || userText),
  };

  const stopTyping = startTypingLoop(token, chatId);

  const startedAt = Date.now();
  const personalQueue = parseModelQueue(queueRaw, legacySingle);
  const globalQueue = parseModelQueue(globalQueueRaw);
  const queue = personalQueue.length > 0 ? personalQueue : globalQueue;
  const isContinuationAfterExplain =
    prevAssistantText.length > 500 &&
    /^(?:كمل|كملي|اللي بعده|بالانجلش|بالنجلش|بالإنجليزي|بالعربي|continue|next|in english|in arabic|go on)\b/i.test(
      (langSource || userText).trim()
    );
  const isLectureExplanationTurn =
    blockVoiceForTurn ||
    isContinuationAfterExplain ||
    (!/(?:youtube|video|playlist|فيديو|يوتيوب)/i.test(langSource || userText) &&
      /(?:explain|walk\s*through|slide\s*by\s*slide|in\s*detail|اشرح|شرح|بالتفصيل|لخص|فهمني|ذاكرلي)/i.test(
        langSource || userText
      ));
  const strongExplainModels = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite'];
  const preferredModels = isLectureExplanationTurn
    ? Array.from(new Set([...strongExplainModels, ...queue]))
    : queue.length > 0
      ? queue
      : undefined;
  let lastProvider = '';
  let lastModel = '';
  const triedModels: string[] = [];
  const usedTools: string[] = [];
  const actionNotes: string[] = [];
  const verifiedUrls = new Set<string>([
    'https://drive.google.com/drive/folders/13hsGmIUnLHGsi2Vdm2BT5IYGsO9A83wG',
    'https://drive.google.com/drive/folders/1mVl26JpyIT92TGX82CFygXyQOQ5RJv8e',
    'https://drive.google.com/drive/folders/1DXVfVFYy0wkCp9PvU3SwY6FGvHk-37Au',
    'https://rs-all-questions.edgeone.dev',
    'https://asu2learn.nasu.edu.eg/numedicine/login/index.php',
  ]);
  const referencedPdfs = new Map<number, string>();
  const collectPdfRefs = (toolName: string, rawOut: string) => {
    try {
      const parsed = JSON.parse(rawOut) as Record<string, unknown>;
      if (toolName === 'send_lecture_pdf' && parsed.sent === true && typeof parsed.drive_file_id === 'number') {
        sentPdfIds.add(parsed.drive_file_id);
      } else if (toolName === 'read_lecture_content' && parsed.indexed === true && typeof parsed.drive_file_id === 'number') {
        if (!referencedPdfs.has(parsed.drive_file_id)) {
          referencedPdfs.set(parsed.drive_file_id, String(parsed.title || 'Lecture'));
        }
      } else if (toolName === 'search_lectures' && Array.isArray(parsed.hits)) {
        for (const h of parsed.hits as Array<Record<string, unknown>>) {
          if (typeof h?.drive_file_id === 'number' && !referencedPdfs.has(h.drive_file_id)) {
            referencedPdfs.set(h.drive_file_id, String(h.title || 'Lecture'));
          }
        }
      }
    } catch {
      // ignore non-JSON tool output
    }
  };
  let voiceNoteSent = false;
  let voiceNoteText = '';
  let lastFailedVoiceText = '';
  let finalReply = '';

  try {
    for (let step = 0; step < 6; step++) {
      const res = await router.chatWithTools({
        system,
        messages: conversation,
        tools: activeStudentTools,
        preferredModels,
        temperature,
      });
      lastProvider = res.provider;
      lastModel = res.model;
      triedModels.push(...res.tried);
      await Promise.all([
        db.incrementUsage(dayKey, llmUsageBucket(res.provider, res.model)),
        db.incrementUsage(dayKey, `model:${res.model}`),
      ]);
      if (res.toolCalls.length === 0) {
        finalReply = res.text;
        break;
      }
      conversation.push({ role: 'assistant', content: res.text || '', toolCalls: res.toolCalls });
      for (const tc of res.toolCalls) {
        usedTools.push(tc.name);
        let out: string;
        try {
          if (tc.name === 'send_voice_note' && voiceNoteSent) {
            out = JSON.stringify({ already_sent: true });
          } else if (
            (!allowVoiceThisTurn && tc.name === 'send_voice_note') ||
            (!reactionsOn && tc.name === 'react_to_message')
          ) {
            out = JSON.stringify({ error: `${tc.name} is disabled for this request.` });
          } else {
            out = await executeStudentTool(tc.name, tc.arguments, toolCtx);
          }
        } catch (err) {
          out = JSON.stringify({ error: err instanceof Error ? err.message : String(err) });
        }
        collectPdfRefs(tc.name, out);
        const urlsInOut = out.match(/https?:\/\/[^\s"'<>)\]]+/gi);
        if (urlsInOut) {
          for (const u of urlsInOut) {
            verifiedUrls.add(u);
            verifiedUrls.add(u.replace(/[.,;!?]+$/, ''));
          }
        }
        if (!out.includes('"error"') && !out.includes('"already_in_progress"') && !out.includes('"already_sent"')) {
          if (tc.name === 'send_voice_note') {
            voiceNoteSent = true;
            voiceNoteText = String(tc.arguments.text || '').trim();
          } else if (tc.name === 'create_file') {
            actionNotes.push(`[Sent file: "${String(tc.arguments.file_name || 'file')}"]`);
          } else if (tc.name === 'send_lecture_pdf' && out.includes('"sent":true')) {
            let pdfLabel = String(tc.arguments.query || tc.arguments.drive_file_id || 'PDF');
            try {
              const parsedOut = JSON.parse(out) as { title?: string };
              if (parsedOut.title?.trim()) pdfLabel = parsedOut.title.trim();
            } catch {
              // keep fallback label
            }
            actionNotes.push(`[Sent lecture PDF: "${pdfLabel}"]`);
          } else if (tc.name === 'send_lecture_audio' && out.includes('"sent":true')) {
            actionNotes.push(`[Sent AI audio lecture: "${String(tc.arguments.query || 'audio')}"]`);
          } else if (tc.name === 'open_bot_section' && out.includes('"ok":true')) {
            actionNotes.push(`[Opened bot section: "${String(tc.arguments.section || '')}"]`);
          }
        } else if (tc.name === 'send_voice_note' && tc.arguments.text) {
          lastFailedVoiceText = String(tc.arguments.text || '').trim();
        }
        conversation.push({
          role: 'tool',
          toolCallId: tc.id,
          toolName: tc.name,
          content: out.length > 6000 ? `${out.slice(0, 5950)}\n...[truncated]` : out,
        });
      }
      if (voiceNoteSent && !userAskedBoth) {
        break;
      }
    }

    const looksLikeStall = isHallucinatedDeliveryReply(finalReply, usedTools);
    if (looksLikeStall && !voiceNoteSent) {
      conversation.push({ role: 'assistant', content: finalReply || '' });
      conversation.push({
        role: 'user',
        content:
          '[SYSTEM: You replied without running any tool! Never stall or pretend you created/sent a file. Execute the required tool(s) NOW (`open_bot_section(section="subjects"|"practicals"|"sgds"|"formatives"|"lectures", subject=...)`, `send_lecture_pdf`, `create_file`, `read_lecture_content`, `get_schedule`, etc.) or give the complete direct answer.]',
      });
      const retry = await router.chatWithTools({
        system,
        messages: conversation,
        tools: activeStudentTools,
        preferredModels,
        temperature,
      });
      lastProvider = retry.provider;
      lastModel = retry.model;
      triedModels.push(...retry.tried);
      if (retry.toolCalls.length > 0) {
        for (const tc of retry.toolCalls) {
          usedTools.push(tc.name);
          const out = await executeStudentTool(tc.name, tc.arguments, toolCtx).catch((e) =>
            JSON.stringify({ error: e instanceof Error ? e.message : String(e) })
          );
          collectPdfRefs(tc.name, out);
          const retryUrls = out.match(/https?:\/\/[^\s"'<>)\]]+/gi);
          if (retryUrls) {
            for (const u of retryUrls) {
              verifiedUrls.add(u);
              verifiedUrls.add(u.replace(/[.,;!?]+$/, ''));
            }
          }
          if (!out.includes('"error"') && !out.includes('"already_in_progress"') && !out.includes('"already_sent"')) {
            if (tc.name === 'create_file') {
              actionNotes.push(`[Sent file: "${String(tc.arguments.file_name || 'file')}"]`);
            } else if (tc.name === 'send_lecture_pdf' && out.includes('"sent":true')) {
              let pdfLabel = String(tc.arguments.query || tc.arguments.drive_file_id || 'PDF');
              try {
                const parsedOut = JSON.parse(out) as { title?: string };
                if (parsedOut.title?.trim()) pdfLabel = parsedOut.title.trim();
              } catch {
                // keep fallback label
              }
              actionNotes.push(`[Sent lecture PDF: "${pdfLabel}"]`);
            } else if (tc.name === 'send_lecture_audio' && out.includes('"sent":true')) {
              actionNotes.push(`[Sent AI audio lecture: "${String(tc.arguments.query || 'audio')}"]`);
            } else if (tc.name === 'open_bot_section' && out.includes('"ok":true')) {
              actionNotes.push(`[Opened bot section: "${String(tc.arguments.section || '')}"]`);
            }
          }
          conversation.push({
            role: 'tool',
            toolCallId: tc.id,
            toolName: tc.name,
            content: out.length > 6000 ? `${out.slice(0, 5950)}\n...[truncated]` : out,
          });
        }
        const synth2 = await router.chatWithTools({ system, messages: conversation, preferredModels, temperature });
        finalReply = synth2.text || finalReply;
      } else {
        const candidateReply = retry.text.trim() ? retry.text : finalReply;
        if (isHallucinatedDeliveryReply(candidateReply, usedTools)) {
          const lowReq = String(langSource || userText || '').toLowerCase();
          const subjMatchers: Array<[RegExp, string]> = [
            [/بايو|biochem/i, 'Biochemistry'],
            [/اناتوم|أناتوم|\banat/i, 'Anatomy'],
            [/فيسيو|فسيو|physio/i, 'Physiology'],
            [/باثو|patho/i, 'Pathology'],
            [/فارما|pharma/i, 'Pharmacology'],
            [/مايكرو|micro/i, 'Microbiology'],
            [/هيستو|histo/i, 'Histology'],
            [/بارا|\bpara/i, 'Parasitology'],
            [/امبريو|إمبريو|embryo/i, 'Embryology'],
            [/راديو|radio/i, 'Radiology'],
            [/كلينيكال|clinical/i, 'Clinical'],
          ];
          const matchedSubject = subjMatchers.find(([re]) => re.test(lowReq))?.[1];
          const matchedSection = /practical|عملي/i.test(lowReq)
            ? 'practicals'
            : /\bsgds?\b|سيشن|اس\s*جي\s*دي/i.test(lowReq)
              ? 'sgds'
              : /formative|فورماتيف/i.test(lowReq)
                ? 'formatives'
                : matchedSubject
                  ? 'subjects'
                  : /محاضر|ملف|pdf|slides|lecture|درايف|drive/i.test(lowReq)
                    ? 'lectures'
                    : '';
          if (matchedSection) {
            const openArgs = { section: matchedSection, ...(matchedSubject ? { subject: matchedSubject } : {}) };
            const openOut = await executeStudentTool('open_bot_section', openArgs, toolCtx).catch((e) =>
              JSON.stringify({ error: e instanceof Error ? e.message : String(e) })
            );
            usedTools.push('open_bot_section');
            if (openOut.includes('"ok":true')) {
              actionNotes.push(`[Opened bot section: "${matchedSection}"]`);
            }
            const isAr =
              resolveTargetLanguage(langSource, priorUserTexts) === 'arabic' || /[\u0600-\u06FF]/.test(userText);
            finalReply = isAr
              ? 'فتحتلك القسم المطلوب هنا في الشات — تقدر تنزل الملفات أو تدوس Send All PDFs دفعة واحدة'
              : 'Opened the requested files right here — tap any file or Send All PDFs.';
          } else if (retry.text.trim()) {
            finalReply = retry.text;
          }
        } else if (retry.text.trim()) {
          finalReply = retry.text;
        }
      }
    }

    if (!finalReply.trim() && !voiceNoteSent) {
      const synth = await router.chatWithTools({ system, messages: conversation, preferredModels, temperature });
      lastProvider = synth.provider;
      lastModel = synth.model;
      triedModels.push(...synth.tried);
      await Promise.all([
        db.incrementUsage(dayKey, llmUsageBucket(synth.provider, synth.model)),
        db.incrementUsage(dayKey, `model:${synth.model}`),
      ]);
      finalReply = synth.text;
    }

    // Deterministic language enforcement: if the model drifted, rewrite once.
    const expectedLang = resolveTargetLanguage(langSource, priorUserTexts);
    if (!finalReply.trim() && !voiceNoteSent && actionNotes.length > 0) {
      finalReply =
        expectedLang === 'arabic'
          ? 'تم، بعتلك اللي طلبته هنا في الشات'
          : expectedLang === 'franco'
            ? 'Tamam, ba3atlak elly talabto hena fel chat'
            : 'Done, sent what you asked for right here in chat';
    } else if (!finalReply.trim() && !voiceNoteSent) {
      finalReply =
        expectedLang === 'arabic'
          ? 'معلش، تقدر توضحلي تقصد أي محاضرة أو ملف بالظبط عشان أبعتهولك فوراً؟'
          : expectedLang === 'franco'
            ? 'Ma3lesh, te2dar tewada7ly to2sod anhy mo7adra aw file belzabt 3ashan ab3atholak?'
            : 'Could you clarify which lecture or file you need so I can send it right away?';
    }
    if (finalReply.trim() && !voiceNoteSent) {
      const replyLang = detectMessageLanguage(finalReply);
      if (expectedLang !== 'unknown' && replyLang !== 'unknown' && expectedLang !== replyLang) {
        try {
          const fix = await router.chatWithTools({
            system: `${system}\n\n${languageLock}\nLANGUAGE CORRECTION MODE: You are ONLY rewriting the assistant's previous reply. Output only the rewritten reply, no commentary.`,
            messages: [
              { role: 'user', content: langSource || userText || '[voice message]' },
              { role: 'assistant', content: finalReply },
              {
                role: 'user',
                content:
                  '[SYSTEM CORRECTION] Rewrite your reply above entirely in the locked language. Keep the same meaning and tone. Output only the rewritten reply.',
              },
            ],
            preferredModels,
            temperature: 0.2,
          });
          const fixed = fix.text.trim();
          const fixedLang = detectMessageLanguage(fixed);
          const fixedOk =
            fixed.length > 0 &&
            (fixedLang === expectedLang ||
              (expectedLang === 'franco' && fixedLang === 'english' && !/[\u0600-\u06FF]/.test(fixed)));
          if (fixedOk) {
            finalReply = fixed;
            lastProvider = fix.provider;
            lastModel = fix.model;
            triedModels.push(...fix.tried);
            await Promise.all([
              db.incrementUsage(dayKey, llmUsageBucket(fix.provider, fix.model)),
              db.incrementUsage(dayKey, `model:${fix.model}`),
            ]);
          }
        } catch {
          // keep the original reply if the correction call fails
        }
      }
    }

    finalReply = stripStrayForeignScript(
      stripHallucinatedActionMarkers(
        cleanLatexToUnicode(sanitizeUnverifiedUrls(sanitizeLeakedToolJson(finalReply), verifiedUrls))
      )
    );

    let bubbles = splitIntoBubbles(humanizeText(finalReply));
    if (voiceNoteSent && !userAskedBoth) {
      bubbles = [];
    } else if (enforceVoiceOnly && !voiceNoteSent) {
      const spokenText = humanizeText(finalReply) || humanizeText(lastFailedVoiceText);
      if (spokenText) {
        const out = lastFailedVoiceText
          ? JSON.stringify({ error: 'skip duplicate tts retry' })
          : await executeStudentTool('send_voice_note', { text: spokenText }, toolCtx);
        if (!out.includes('"error"') && !out.includes('"already_in_progress"')) {
          voiceNoteSent = true;
          voiceNoteText = spokenText;
          bubbles = [];
        } else if (bubbles.length === 0) {
          bubbles = splitIntoBubbles(spokenText);
        }
      }
    }
    if (!voiceNoteSent && bubbles.length === 0 && lastFailedVoiceText) {
      bubbles = splitIntoBubbles(humanizeText(lastFailedVoiceText));
    }
    const latencyMs = Date.now() - startedAt;
    const tagSetting = await db.getSetting(`model_tag:${chatJid}`);
    const tagEnabled = tagSetting === 'on';
    let footerHtml = '';
    if (tagEnabled && lastModel) {
      const mName = escapeHtml(friendlyModelName(lastProvider, lastModel));
      const sec = (latencyMs / 1000).toFixed(1);
      if (queue.length > 0) {
        const qIdx = queue.indexOf(lastModel);
        if (qIdx === 0) {
          footerHtml = `\n\n<i>⚡ #1 ${mName} · ${sec}s</i>`;
        } else if (qIdx > 0) {
          footerHtml = `\n\n<i>⚡ #${qIdx + 1} ${mName} · ${sec}s (#1 busy)</i>`;
        } else {
          footerHtml = `\n\n<i>⚡ ${mName} · ${sec}s (fallback: #1 busy)</i>`;
        }
      } else {
        footerHtml = `\n\n<i>⚡ ${mName} · ${sec}s</i>`;
      }
    }

    stopTyping();
    const smartButtons: Array<{ text: string; callback_data: string }> = [];
    if (attachedAudioBtn) {
      smartButtons.push({
        text: `🎧 Listen: ${attachedAudioBtn.title.slice(0, 26)}`,
        callback_data: `cb:drv:aud:${attachedAudioBtn.id}`,
      });
    }
    const qLower = `${langSource || ''} ${userText || ''}`.trim();
    const alreadySentSection = (sec: string) => actionNotes.some((n) => n.includes(`"${sec}"`));
    if (
      !alreadySentSection('overview') &&
      (/(?:\ball\b.*\blectures?\b|\bmodule\s*overview\b|\bchecklist\b|\bsyllabus\b|\bflipped\b|\bevery\s+lecture\b|كل\s*(?:ال)?محاضر|اسماء\s*المحاضرات|قائمة\s*المحاضرات|كم\s*محاضر)/i.test(
        qLower
      ) ||
        usedTools.includes('list_lectures'))
    ) {
      smartButtons.push({ text: '📋 Module Overview', callback_data: 'cb:drv:ovw:RS' });
    }
    if (
      !alreadySentSection('playlists') &&
      (/(?:youtube|playlist|videos?|doctors?|يوتيوب|فيديوه?ات?|دكاتر[ةه]|بلايليست|شرح\s*فيديو)/i.test(qLower) ||
        usedTools.includes('search_playlists'))
    ) {
      smartButtons.push({ text: '🎬 YouTube Playlists', callback_data: 'cb:pl:mod:RS' });
    }
    if (!alreadySentSection('streak') && /(?:mcq|quiz|practice|revision|كويز|اسئل[ةه]|تدريب|امتحان)/i.test(qLower)) {
      smartButtons.push({ text: '🔥 Daily Quiz', callback_data: 'cb:hab:daily' });
    }
    if (!alreadySentSection('smoking') && /(?:smoking|awareness|brochure|poster|moodle|تدخين|بوستر|بروشور|توعية)/i.test(qLower)) {
      smartButtons.push({ text: '🚭 Smoking Project', callback_data: 'cb:proj:hub_new' });
    }
    const pdfButtonRows: Array<Array<{ text: string; callback_data: string }>> = [];
    for (const [dfId, title] of referencedPdfs.entries()) {
      if (sentPdfIds.has(dfId)) continue;
      if (pdfButtonRows.length >= 3) break;
      const cleanTitle = title.replace(/^\d+\s*-\s*/, '').trim();
      pdfButtonRows.push([{ text: `📥 PDF: ${cleanTitle.slice(0, 32)}`, callback_data: `cb:drv:pdf:${dfId}` }]);
    }
    const combinedRows = [...pdfButtonRows, ...(smartButtons.length > 0 ? [smartButtons.slice(0, 2)] : [])];
    const replyMarkupLast = combinedRows.length > 0 ? { inline_keyboard: combinedRows } : undefined;
    for (let i = 0; i < bubbles.length; i++) {
      const isLast = i === bubbles.length - 1;
      const html = markdownToTelegramHtml(bubbles[i]) + (isLast ? footerHtml : '');
      await tgSendLongText(token, chatId, html, {
        parseMode: 'HTML',
        ...(isLast && replyMarkupLast ? { replyMarkup: replyMarkupLast } : {}),
      });
    }
    const joinedReply = bubbles.join('\n\n');
    const storedAssistant = [joinedReply || voiceNoteText, ...actionNotes].filter(Boolean).join('\n');
    if (storedAssistant) await db.addMessage(chatJid, 'assistant', storedAssistant, voiceNoteSent && !joinedReply ? 'audio' : 'text');
    await db.addChatLog({
      chat_jid: chatJid,
      bot_kind: 'main',
      user_text: userText,
      assistant_text: joinedReply || voiceNoteText,
      provider: lastProvider,
      model: lastModel,
      fallback_chain: JSON.stringify(triedModels),
      tool_calls_json: JSON.stringify(usedTools),
      latency_ms: latencyMs,
      had_error: 0,
      error_detail: '',
    });
    const ownerJidFlag = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : '';
    if (chatJid !== ownerJidFlag && detectStudentComplaintSignal(langSource || userText)) {
      const stu = await db.getUser(chatJid).catch(() => null);
      const stuLabel = stu?.first_name || stu?.username || chatJid;
      const grpTxt = stu?.group_number ? `G${stu.group_number}` : 'Unset';
      await notifyAdminProactive(
        env,
        db,
        [
          `🚩 <b>Student Complaint Flag</b> · <b>${escapeHtml(stuLabel)}</b> (<code>${grpTxt}</code>)`,
          `<b>Student:</b> ${escapeHtml((langSource || userText).slice(0, 200))}`,
          `<b>Bot replied:</b> ${escapeHtml((joinedReply || voiceNoteText || '(media)').slice(0, 200))}`,
        ].join('\n'),
        {
          inline_keyboard: [
            [
              { text: '👤 Open Chat', callback_data: `adm:uchat:${chatJid}:0` },
              { text: '✉️ Reply DM', callback_data: `adm:dm_compose:${chatJid}` },
            ],
            [{ text: '🩺 Run Audit', callback_data: 'adm:audit' }],
          ],
        }
      );
    }
  } catch (err) {
    stopTyping();
    const errMsg = err instanceof Error ? err.message : String(err);
    // Silent internal logging — send polite 1-line fallback so user is never ghosted
    await db.addChatLog({
      chat_jid: chatJid,
      bot_kind: 'main',
      user_text: userText,
      assistant_text: '',
      provider: lastProvider,
      model: lastModel,
      fallback_chain: JSON.stringify(triedModels),
      tool_calls_json: JSON.stringify(usedTools),
      latency_ms: Date.now() - startedAt,
      had_error: 1,
      error_detail: errMsg,
    });
    await notifyAdminErrorRateLimited(env, db, `main:${chatJid}`, errMsg).catch(() => {});
    const rawFbLang = detectMessageLanguage(langHintText !== undefined ? langHintText : userText);
    const fallbackLang = rawFbLang !== 'unknown' ? rawFbLang : 'english';
    await tgSendLongText(
      token,
      chatId,
      fallbackLang === 'arabic'
        ? 'ثانية واحدة حصل تعليق بسيط، ابعتلي تاني وهرد عليك فوراً 🙏'
        : fallbackLang === 'franco'
          ? 'Sanya wa7da 7asal ta3le2 baset, eb3etha tany w hard 3aleik 3ala tool 🙏'
          : 'One sec, something hiccuped on my side. Send that again and I will get right to it 🙏',
      { parseMode: 'HTML' }
    ).catch(() => {});
  } finally {
    stopTyping();
  }
}

async function buildModelStatusView(
  db: D1NasuDatabase,
  env: Env,
  tz: string,
  chatJid: string,
  mode: ModelViewMode,
  notice?: string,
  opts?: { isAdmin?: boolean }
) {
  const isAdmin = Boolean(opts?.isAdmin);
  const dayKey = cairoDateStr(0, tz);
  const [logs, tagSetting, queueRaw, legacySingle, aiModeRaw, usage] = await Promise.all([
    db.listChatLogsForChat(chatJid, 25, isAdmin ? 'admin' : 'main'),
    db.getSetting(`model_tag:${chatJid}`),
    db.getSetting(`model_queue:${chatJid}`),
    db.getSetting(`preferred_model:${chatJid}`),
    db.getSetting(`ai_mode:${chatJid}`),
    db.getDailyUsage(dayKey),
  ]);
  const tagEnabled = isAdmin ? tagSetting !== 'off' : tagSetting === 'on';
  const aiModeOn = aiModeRaw !== 'off';
  const queue = parseModelQueue(queueRaw, legacySingle);
  return {
    html: formatModelStatusCard(logs, tagEnabled, mode, queue, usage, hasBackupGeminiKey(env), notice, aiModeOn, !isAdmin),
    keyboard: modelStatusKeyboard(tagEnabled, mode, queue, aiModeOn, {
      prefix: isAdmin ? 'adm' : 'cb',
      homeCb: isAdmin ? 'adm:panel' : 'cb:home',
      showAiModeToggle: !isAdmin,
    }),
  };
}

async function handleModelCallback(
  sub: string,
  db: D1NasuDatabase,
  env: Env,
  tz: string,
  chatJid: string,
  isAdmin: boolean
) {
  const dayKey = cairoDateStr(0, tz);
  if (sub === 'toggle_tag') {
    const curRaw = await db.getSetting(`model_tag:${chatJid}`);
    const cur = isAdmin ? curRaw !== 'off' : curRaw === 'on';
    await db.setSetting(`model_tag:${chatJid}`, cur ? 'off' : 'on');
    return buildModelStatusView(db, env, tz, chatJid, 'overview', undefined, { isAdmin });
  }
  if (sub === 'qauto' || sub.startsWith('qclear:')) {
    await Promise.all([
      db.setSetting(`model_queue:${chatJid}`, '[]'),
      db.setSetting(`preferred_model:${chatJid}`, 'auto'),
    ]);
    const targetMode: ModelViewMode = sub.startsWith('qclear:2')
      ? 'picker2'
      : sub.startsWith('qclear:')
        ? 'picker1'
        : 'overview';
    const notice = modelSelectionNotice('auto', {}, hasBackupGeminiKey(env));
    return buildModelStatusView(db, env, tz, chatJid, targetMode, notice, { isAdmin });
  }
  if (sub.startsWith('q:')) {
    const parts = sub.split(':');
    const code = parts[1] || '';
    const page = parts[2] === '2' ? 2 : 1;
    const spec = SELECTABLE_MODELS.find((m) => m.code === code);
    const modePage: ModelViewMode = page === 2 ? 'picker2' : 'picker1';
    if (!spec) {
      return buildModelStatusView(db, env, tz, chatJid, modePage, undefined, { isAdmin });
    }
    const [queueRaw, legacySingle, usage] = await Promise.all([
      db.getSetting(`model_queue:${chatJid}`),
      db.getSetting(`preferred_model:${chatJid}`),
      db.getDailyUsage(dayKey),
    ]);
    const curQueue = parseModelQueue(queueRaw, legacySingle);
    const existsIdx = curQueue.indexOf(spec.id);
    let nextQueue: string[];
    let pos: number;
    if (existsIdx >= 0) {
      nextQueue = curQueue.filter((id) => id !== spec.id);
      pos = -1;
    } else {
      nextQueue = [...curQueue, spec.id];
      pos = nextQueue.length;
    }
    await Promise.all([
      db.setSetting(`model_queue:${chatJid}`, JSON.stringify(nextQueue)),
      db.setSetting(`preferred_model:${chatJid}`, 'auto'),
    ]);
    const notice = modelSelectionNotice(spec.id, usage, hasBackupGeminiKey(env), pos);
    return buildModelStatusView(db, env, tz, chatJid, modePage, notice, { isAdmin });
  }
  const mode: ModelViewMode =
    sub === 'history'
      ? 'history'
      : sub === 'picker2'
        ? 'picker2'
        : sub === 'picker1' || sub === 'picker'
          ? 'picker1'
          : 'overview';
  return buildModelStatusView(db, env, tz, chatJid, mode, undefined, { isAdmin });
}

async function buildAdminUserChatView(
  db: D1NasuDatabase,
  targetJid: string,
  page: number,
  isOwnerAccount: boolean,
  notice?: string,
  tz = 'Africa/Cairo'
) {
  const pageSize = 12;
  const safePage = Math.max(0, Math.trunc(page));
  const fetchCount = (safePage + 1) * pageSize + 1;
  const dayKey = cairoDateStr(0, tz);
  const [user, fullProfile, allMsgs, facts, aiModeRaw, queueRaw, legacySingle, quota, bannedRaw, uiActivity] = await Promise.all([
    db.getUser(targetJid),
    db.getUserFullProfile(targetJid),
    db.getRecentMessages(targetJid, fetchCount),
    db.listFacts(20, targetJid),
    db.getSetting(`ai_mode:${targetJid}`),
    db.getSetting(`model_queue:${targetJid}`),
    db.getSetting(`preferred_model:${targetJid}`),
    getStudentQuotaSnapshot(db, targetJid, dayKey),
    db.getSetting('banned_users'),
    db.getUserUiActivity(targetJid, 12),
  ]);
  const endIdx = Math.max(0, allMsgs.length - safePage * pageSize);
  const startIdx = Math.max(0, endIdx - pageSize);
  const slice = allMsgs.slice(startIdx, endIdx);
  const hasMoreOlder = startIdx > 0;
  const queue = parseModelQueue(queueRaw, legacySingle);
  const banned = isBannedJid(bannedRaw, targetJid);
  return {
    html: formatAdminUserChatCard({
      user,
      targetJid,
      messages: slice,
      facts,
      aiModeOn: aiModeRaw !== 'off',
      queue,
      page: safePage,
      hasMoreOlder,
      textUsed: quota.textUsed,
      textCap: quota.textCap,
      voiceUsed: quota.voiceUsed,
      voiceCap: quota.voiceCap,
      isBanned: banned,
      notice,
      uiActivity,
      profile: fullProfile as any,
    }),
    keyboard: adminUserChatKeyboard(targetJid, safePage, hasMoreOlder, isOwnerAccount, banned),
  };
}

async function handleMainUpdate(update: TgUpdate, env: Env, ctx: ExecutionContext): Promise<void> {
  const db = new D1NasuDatabase(env.DB);
  const token = env.TELEGRAM_BOT_TOKEN;
  const tz = (env.TIMEZONE || 'Africa/Cairo').trim();
  const dayKey = cairoDateStr(0, tz);

  // Handle interactive Quiz Poll answers (zero AI tokens -> instant SRS + XP + streak)
  if (update.poll_answer) {
    const pa = update.poll_answer;
    if (!pa.user || pa.user.is_bot || !Array.isArray(pa.option_ids) || pa.option_ids.length === 0) return;
    const fresh = await db.markUpdateProcessed(`main:${update.update_id}`);
    if (!fresh) return;

    const chosenOpt = Number(pa.option_ids[0]);
    const res = await db.resolveEveningPollAnswer(pa.poll_id, chosenOpt);
    if (!res.found || res.alreadyAnswered || !res.chatJid) return;

    const yestKey = cairoDateStr(-1, tz);
    if (res.mcq) {
      await Promise.all([
        db.recordMcqAttemptStats(res.mcq.id, res.isCorrect),
        db.upsertSrsCardResult(res.chatJid, res.mcq, res.isCorrect),
      ]);
    }
    const xpGain = res.isCorrect ? 20 : 10;
    const gam = await db.awardUserXpAndQuest({
      chatJid: res.chatJid,
      dayKey,
      yesterdayKey: yestKey,
      xpDelta: xpGain,
      correctDelta: res.isCorrect ? 1 : 0,
      answeredDelta: 1,
      questBit: 2,
      completeDailyStreak: true,
    });
    const cid = res.chatJid.replace(/^tg:/, '');
    const srcLine = res.mcq
      ? `\n📖 <i>W${res.mcq.week_num} ${escapeHtml(res.mcq.subject)} — ${escapeHtml(res.mcq.lecture_title)}</i>`
      : '';
    const html = [
      res.isCorrect ? `✅ <b>Correct!</b>` : `💡 <b>Answer Saved (Added to Weak Spots)</b>`,
      '',
      `🔥 <b>Streak:</b> <code>${gam.current_streak}d</code>${srcLine}`,
    ].join('\n');
    const actionBtn = res.isCorrect
      ? { text: '🔥 Daily Quiz', callback_data: 'cb:hab:daily' }
      : { text: '🎯 Weak Spots', callback_data: 'cb:hab:weak' };
    await tgSendLongText(token, cid, html, {
      parseMode: 'HTML',
      replyMarkup: {
        inline_keyboard: [[actionBtn, { text: '🔥 Study Streak', callback_data: 'cb:hab:hub' }]],
      },
      ...(res.isCorrect ? { messageEffectId: TG_EFFECT_FIRE } : {}),
    });
    return;
  }

  // Handle inline button callbacks (Zero AI tokens)
  if (update.callback_query) {
    const cb = update.callback_query;
    const msg = cb.message;
    if (!msg || cb.from.is_bot || msg.chat.type !== 'private') return;

    const fresh = await db.markUpdateProcessed(`main:${update.update_id}`);
    if (!fresh) return;

    const senderId = String(cb.from.id);
    const chatId = String(msg.chat.id);
    const chatJid = `tg:${chatId}`;
    const hasOwnerCfg = Boolean(env.TELEGRAM_OWNER_ID);
    const isOwner = hasOwnerCfg && env.TELEGRAM_OWNER_ID === senderId;
    const [accessModeRaw, maintRaw, bannedRaw] = await Promise.all([
      db.getSetting('access_mode'),
      db.getSetting('maintenance_mode'),
      db.getSetting('banned_users'),
    ]);
    const accessMode = accessModeRaw || 'owner_only';
    if (accessMode === 'owner_only' && hasOwnerCfg && !isOwner) {
      await tgAnswerCallback(token, cb.id, 'Access restricted.');
      return;
    }
    if (!isOwner && isBannedJid(bannedRaw, chatJid)) {
      await tgAnswerCallback(token, cb.id, 'Access restricted by admin.');
      return;
    }
    if (!isOwner && maintRaw === 'on') {
      await tgAnswerCallback(token, cb.id, 'Maintenance mode active. Try again shortly.');
      return;
    }

    await db.incrementUsage(dayKey, 'worker_requests');
    const data = (cb.data || '').trim();
    if (data.startsWith('cb:')) {
      const parts = data.split(':');
      const cbBucket = parts.slice(0, 3).join(':');
      ctx.waitUntil(
        (async () => {
          let detail = '';
          const fileIdBuckets = new Set([
            'cb:drv:pdf',
            'cb:drv:f',
            'cb:drv:file',
            'cb:drv:aud',
            'cb:drv:vid',
            'cb:drv:done',
            'cb:sched:pdf',
            'cb:hab:lec',
          ]);
          if (fileIdBuckets.has(cbBucket) && /^\d+$/.test(parts[3] || '')) {
            const f = await db.getDriveFileById(Number(parts[3])).catch(() => null);
            if (f?.title) detail = f.title;
          } else if (cbBucket === 'cb:drv:w' || cbBucket === 'cb:drv:wk') {
            if (parts[4]) detail = `Week ${parts[4]}`;
          } else if (cbBucket === 'cb:drv:s' || cbBucket === 'cb:drv:subj') {
            const subj = parts[5] ? driveCodeToSubject(parts[5]) : '';
            detail = [parts[4] ? `Week ${parts[4]}` : '', subj].filter(Boolean).join(' · ');
          } else if (['cb:drv:ss', 'cb:drv:ps', 'cb:drv:ms', 'cb:drv:bs', 'cb:pl:s'].includes(cbBucket)) {
            if (parts[4]) detail = driveCodeToSubject(parts[4]);
          } else if (cbBucket === 'cb:drv:all') {
            detail = parts.slice(3).join(':');
          } else if (cbBucket === 'cb:sched:d' && parts[3] != null) {
            const off = Number(parts[3]);
            detail = off === 0 ? 'Today' : off === 1 ? 'Tomorrow' : off === -1 ? 'Yesterday' : `${off}d`;
          } else if ((cbBucket === 'cb:sched:wk' || cbBucket === 'cb:hab:bw') && parts[3]) {
            detail = /^week/i.test(parts[3]) ? parts[3] : `Week ${parts[3]}`;
          } else if (cbBucket === 'cb:hab:bs' && parts[3]) {
            detail = parts[3];
          } else if ((cbBucket === 'cb:proj:ex' || cbBucket === 'cb:proj:img') && parts[3]) {
            detail = parts[3];
          } else if (cbBucket === 'cb:grp:set' && parts[3]) {
            detail = `Group ${parts[3]}`;
          } else if (cbBucket === 'cb:auc:set' && parts[3]) {
            detail = parts[3];
          } else if (cbBucket === 'cb:bcast:ack' && parts[3]) {
            detail = parts.slice(3).join(':');
          }
          await db.logUiEvent(chatJid, 'cb', cbBucket, detail).catch(() => {});
        })()
      );
    }
    const isAiButton =
      data.startsWith('cb:ai:sum:') ||
      data.startsWith('cb:ai:quiz:') ||
      data.startsWith('cb:ai:prep:') ||
      data.startsWith('cb:study:mcq:') ||
      data.startsWith('cb:proj:ai');
    const aiOnForButton = isAiButton ? await isAiModeOn(db, chatJid) : true;
    const toastText =
      isAiButton && !aiOnForButton
        ? '🤖 AI Mode is OFF — turn it ON first.'
        : data.startsWith('cb:ai:sum:')
          ? '📝 Generating summary...'
          : data.startsWith('cb:ai:quiz:')
            ? '❓ Building 5-MCQ quiz...'
            : data.startsWith('cb:ai:prep:')
              ? '📦 Building study pack...'
              : data.startsWith('cb:study:mcq:')
                ? '⚡ Building 5-MCQ drill...'
                : data.startsWith('cb:drv:sum:')
                  ? '🧠 Loading quick summary...'
                  : data.startsWith('cb:drv:aud:')
                  ? '🎧 Sending AI audio lecture...'
                  : data.startsWith('cb:drv:all:')
                    ? '📥 Sending PDFs...'
                    : data.startsWith('cb:drv:pdf:')
                    ? '📥 Sending PDF...'
                    : data.startsWith('cb:proj:img:')
                      ? '🖼 Sending example image...'
                      : undefined;
    const deferAnswer =
      !(isAiButton && !aiOnForButton) &&
      (data.startsWith('cb:hab:') ||
        data.startsWith('cb:drv:done:') ||
        data === 'cb:prof:toggle_checkins' ||
        data.startsWith('cb:bcast:ack:'));
    if (!deferAnswer) {
      await tgAnswerCallback(token, cb.id, toastText);
    }
    if (isAiButton && !aiOnForButton) {
      await tgSendLongText(token, chatId, formatAiModeOffCard(), {
        parseMode: 'HTML',
        replyMarkup: aiModeOffKeyboard(),
      });
      return;
    }

    if (data.startsWith('cb:bcast:ack:')) {
      const jobId = data.slice('cb:bcast:ack:'.length).trim();
      const isNew = jobId ? await db.recordBroadcastAck(jobId, chatJid) : false;
      await tgAnswerCallback(token, cb.id, isNew ? '✅ Got it!' : '✔️ Already confirmed');
      const existingRows = msg.reply_markup?.inline_keyboard;
      const nextRows = Array.isArray(existingRows) && existingRows.length
        ? existingRows.map((row) =>
            row.map((btn) =>
              String(btn?.callback_data || '') === data
                ? { text: '✔️ Confirmed', callback_data: data }
                : btn
            )
          )
        : [[{ text: '✔️ Confirmed', callback_data: data }]];
      await tgJson(token, 'editMessageReplyMarkup', {
        chat_id: chatId,
        message_id: msg.message_id,
        reply_markup: { inline_keyboard: nextRows },
      }).catch(() => {});
      return;
    }

    if (data === 'cb:home') {
      const view = await buildMainHomeView(db, chatJid, tz, cb.from.first_name || '', undefined, isOwner);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data === 'cb:chat:list') {
      const view = await buildChatsView(db, chatJid);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data === 'cb:chat:new') {
      const [res, facts, jobs, rules] = await Promise.all([
        db.startNewChatThread(chatJid),
        db.listFacts(100, chatJid),
        db.listJobs(true, chatJid),
        db.listRules(true),
      ]);
      const html = [
        `✨ <b>Fresh Chat Started</b>`,
        '',
        `📦 Saved previous chat (<code>${res.archivedCount}</code> msgs)`,
        `✅ Kept: <b>${facts.length}</b> memories · <b>${jobs.length}</b> daily reminders · <b>${rules.length}</b> rules`,
        '',
        `<i>Tap <b>Clear History</b> in Telegram if you want a blank screen, or switch back anytime below.</i>`,
      ].join('\n');
      await tgEditMessageHtml(token, chatId, msg.message_id, html, {
        inline_keyboard: [
          [
            { text: '💬 Switch Chats', callback_data: 'cb:chat:list' },
            { text: '🏠 Home', callback_data: 'cb:home' },
          ],
        ],
      });
      return;
    }
    if (data.startsWith('cb:chat:sw:')) {
      const targetId = data.slice('cb:chat:sw:'.length).trim();
      const sw = await db.switchChatThread(chatJid, targetId);
      if (!sw.ok) {
        await tgEditMessageHtml(token, chatId, msg.message_id, '⚠️ Chat thread not found.', {
          inline_keyboard: [[{ text: '💬 Back to Chats', callback_data: 'cb:chat:list' }]],
        });
        return;
      }
      const previewLines = sw.preview.map((m) => {
        const who = m.role === 'assistant' ? '🤖 Bot' : '👤 You';
        const snippet = m.content.replace(/\s+/g, ' ').trim();
        const short = snippet.length > 110 ? `${snippet.slice(0, 108).trim()}…` : snippet;
        return `• <b>${who}:</b> ${escapeHtml(short)}`;
      });
      const html = [
        sw.alreadyActive
          ? `🟢 <b>Already on:</b> ${escapeHtml(sw.targetTitle)} <i>(${sw.restoredCount} msgs)</i>`
          : `✅ <b>Switched to:</b> ${escapeHtml(sw.targetTitle)} <i>(${sw.restoredCount} messages restored)</i>`,
        ...(sw.savedPrevCount ? [`📦 Saved your previous chat (<code>${sw.savedPrevCount}</code> msgs) before switching.`] : []),
        ...(previewLines.length ? ['', `<b>Where you left off:</b>`, ...previewLines] : ['', `<i>Empty chat — send a message to start!</i>`]),
      ].join('\n');
      await tgEditMessageHtml(token, chatId, msg.message_id, html, {
        inline_keyboard: [
          [
            { text: '💬 Switch Chats', callback_data: 'cb:chat:list' },
            { text: '🏠 Home', callback_data: 'cb:home' },
          ],
        ],
      });
      return;
    }
    if (data === 'cb:limits') {
      const view = await buildLimitsView(db, env, tz, false, chatJid, isOwner);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data.startsWith('cb:model:')) {
      if (!isOwner) {
        const view = await buildMainHomeView(db, chatJid, tz, cb.from.first_name || '', undefined, false);
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      const view = await handleModelCallback(data.slice('cb:model:'.length), db, env, tz, chatJid, false);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data.startsWith('cb:sched:')) {
      const mode = data.slice('cb:sched:'.length) || 'd:0';
      const view = await buildScheduleView(db, chatJid, tz, mode);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data.startsWith('cb:lec:')) {
      const mode = data.slice('cb:lec:'.length) || 'summary';
      const view = await buildLecturesView(db, mode, false);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data.startsWith('cb:drv:')) {
      const sub = data.slice('cb:drv:'.length);
      if (sub === 'mods') {
        const mods = await db.listDriveModules();
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveModulesCard('RS'),
          driveModulesKeyboard('RS', mods)
        );
        return;
      }
      if (sub.startsWith('mod:')) {
        const mod = sub.slice('mod:'.length) || 'RS';
        const view = await buildDriveModuleView(db, mod, tz, chatJid);
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub.startsWith('bysub:')) {
        const mod = sub.slice('bysub:'.length) || 'RS';
        const subjects = await db.listDriveWeekLectureSubjects(mod);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveAllSubjectsCard(mod, subjects),
          driveAllSubjectsKeyboard(mod, subjects)
        );
        return;
      }
      if (sub.startsWith('bs:')) {
        const parts = sub.split(':');
        const mod = parts[1] || 'RS';
        const subjCode = parts[2] || '';
        const [subjList, studiedIds] = await Promise.all([
          db.listDriveWeekLectureSubjects(mod),
          db.listStudiedLectureIdsForModule(chatJid, mod),
        ]);
        const studiedSet = new Set(studiedIds);
        const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
        const files = await db.listDriveWeekLecturesForSubject(mod, subject);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveFileListCard(`📚 ${mod} · ${subject}`, `All weeks (${files.length} lectures)`, files, studiedSet),
          driveFileListKeyboard(
            files,
            `cb:drv:bysub:${mod}`,
            'cb:home',
            true,
            studiedSet,
            `cb:drv:all:bs:${mod}:${subjCode}:0`
          )
        );
        return;
      }
      if (sub.startsWith('ms:')) {
        const parts = sub.split(':');
        const mod = parts[1] || 'RS';
        const subjCode = parts[2] || '';
        const [subjList, studiedIds] = await Promise.all([
          db.listDriveSubjectsForModule(mod),
          db.listStudiedLectureIdsForModule(chatJid, mod),
        ]);
        const studiedSet = new Set(studiedIds);
        const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
        const kinds = await db.listDriveKindsForModuleSubject(mod, subject);
        if (kinds.length === 1) {
          const files = await db.listDriveFilesForModuleSubjectKind(mod, subject, kinds[0].kind);
          const kindLabel =
            kinds[0].kind === 'sgd' ? '💬 SGDs' : kinds[0].kind === 'practical' ? '🧪 Practical' : kinds[0].kind === 'lecture' ? '📚 Lectures' : '📎 Files';
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            formatDriveFileListCard(`${kindLabel} · ${subject}`, `${mod} (${files.length} files)`, files, studiedSet),
            driveFileListKeyboard(
              files,
              `cb:drv:mod:${mod}`,
              'cb:home',
              false,
              studiedSet,
              `cb:drv:all:mk:${mod}:${subjCode}:${driveKindToShort(kinds[0].kind)}:0`
            )
          );
          return;
        }
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveModuleSubjectKindsCard(mod, subject, kinds),
          driveModuleSubjectKindsKeyboard(mod, subject, kinds)
        );
        return;
      }
      if (sub.startsWith('mk:')) {
        const parts = sub.split(':');
        const mod = parts[1] || 'RS';
        const subjCode = parts[2] || '';
        const kind = parts[3] || 'lecture';
        const [subjList, studiedIds] = await Promise.all([
          db.listDriveSubjectsForModule(mod),
          db.listStudiedLectureIdsForModule(chatJid, mod),
        ]);
        const studiedSet = new Set(studiedIds);
        const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
        const files = await db.listDriveFilesForModuleSubjectKind(mod, subject, kind);
        const kindLabel =
          kind === 'sgd' ? '💬 SGDs' : kind === 'practical' ? '🧪 Practical' : kind === 'lecture' ? '📚 Lectures' : '📎 Files';
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveFileListCard(`${kindLabel} · ${subject}`, `${mod} (${files.length} files)`, files, studiedSet),
          driveFileListKeyboard(
            files,
            `cb:drv:ms:${mod}:${subjCode}`,
            'cb:home',
            false,
            studiedSet,
            `cb:drv:all:mk:${mod}:${subjCode}:${driveKindToShort(kind)}:0`
          )
        );
        return;
      }
      if (sub.startsWith('w:')) {
        const parts = sub.split(':');
        const mod = parts[1] || 'CVS';
        const weekNum = Number(parts[2] || 0);
        const subjects = await db.listDriveSubjectsForWeek(mod, weekNum);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveWeekSubjectsCard(mod, weekNum, subjects),
          driveWeekSubjectsKeyboard(mod, weekNum, subjects)
        );
        return;
      }
      if (sub.startsWith('s:')) {
        const parts = sub.split(':');
        const mod = parts[1] || 'CVS';
        const weekNum = Number(parts[2] || 0);
        const subjCode = parts[3] || '';
        const [subjList, studiedIds] = await Promise.all([
          db.listDriveSubjectsForWeek(mod, weekNum),
          db.listStudiedLectureIdsForModule(chatJid, mod),
        ]);
        const studiedSet = new Set(studiedIds);
        const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
        const kinds = await db.listDriveKindsForWeekSubject(mod, weekNum, subject);
        if (kinds.length === 1) {
          const files = await db.listDriveFilesForWeekSubjectKind(mod, weekNum, subject, kinds[0].kind);
          const kindLabel =
            kinds[0].kind === 'sgd' ? '💬 SGDs' : kinds[0].kind === 'practical' ? '🧪 Practical' : kinds[0].kind === 'lecture' ? '📚 Lectures' : '📎 Files';
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            formatDriveFileListCard(`${kindLabel} · ${subject}`, `${mod} · Week ${weekNum} (${files.length} files)`, files, studiedSet),
            driveFileListKeyboard(
              files,
              `cb:drv:w:${mod}:${weekNum}`,
              'cb:home',
              false,
              studiedSet,
              `cb:drv:all:wk:${mod}:${weekNum}:${subjCode}:${driveKindToShort(kinds[0].kind)}:0`
            )
          );
          return;
        }
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveSubjectKindsCard(mod, weekNum, subject, kinds),
          driveSubjectKindsKeyboard(mod, weekNum, subject, kinds)
        );
        return;
      }
      if (sub.startsWith('k:')) {
        const parts = sub.split(':');
        const mod = parts[1] || 'CVS';
        const weekNum = Number(parts[2] || 0);
        const subjCode = parts[3] || '';
        const kind = parts[4] || 'lecture';
        const [subjList, studiedIds] = await Promise.all([
          db.listDriveSubjectsForWeek(mod, weekNum),
          db.listStudiedLectureIdsForModule(chatJid, mod),
        ]);
        const studiedSet = new Set(studiedIds);
        const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
        const files = await db.listDriveFilesForWeekSubjectKind(mod, weekNum, subject, kind);
        const kindLabel =
          kind === 'sgd' ? '💬 SGDs' : kind === 'practical' ? '🧪 Practical' : kind === 'lecture' ? '📚 Lectures' : '📎 Files';
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveFileListCard(`${kindLabel} · ${subject}`, `${mod} · Week ${weekNum} (${files.length} files)`, files, studiedSet),
          driveFileListKeyboard(
            files,
            `cb:drv:s:${mod}:${weekNum}:${subjCode}`,
            'cb:home',
            false,
            studiedSet,
            `cb:drv:all:wk:${mod}:${weekNum}:${subjCode}:${driveKindToShort(kind)}:0`
          )
        );
        return;
      }
      if (sub.startsWith('fm:')) {
        const mod = sub.slice('fm:'.length) || 'CVS';
        const [files, studiedIds] = await Promise.all([
          db.listDriveFormativeFiles(mod),
          db.listStudiedLectureIdsForModule(chatJid, mod),
        ]);
        const studiedSet = new Set(studiedIds);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveFileListCard(`📝 ${mod} · Formative Exams`, `${files.length} quizzes available`, files, studiedSet),
          driveFileListKeyboard(files, `cb:drv:mod:${mod}`, 'cb:home', false, studiedSet, `cb:drv:all:fm:${mod}:0`)
        );
        return;
      }
      if (sub.startsWith('ovw:')) {
        const mod = sub.slice('ovw:'.length) || 'RS';
        const [files, studiedIds] = await Promise.all([
          db.listDriveOverviewFiles(mod),
          db.listStudiedLectureIdsForModule(chatJid, mod),
        ]);
        const studiedSet = new Set(studiedIds);
        if (files.length === 1) {
          const file = files[0];
          const audioRec = await db.getLectureAudio(file.id);
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            formatDriveFileDeliveryCard(file, [], audioRec),
            driveFileDeliveryKeyboard(file, [], `cb:drv:mod:${mod}`, audioRec, studiedSet.has(file.id))
          );
        } else {
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            formatDriveFileListCard(`📋 ${mod} · Module Overview`, `${files.length} overview file(s)`, files, studiedSet),
            driveFileListKeyboard(files, `cb:drv:mod:${mod}`, 'cb:home', false, studiedSet)
          );
        }
        return;
      }
      if (sub.startsWith('pr:')) {
        const mod = sub.slice('pr:'.length) || 'CVS';
        const subjects = await db.listDrivePracticalSubjects(mod);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDrivePracticalSubjectsCard(mod, subjects),
          drivePracticalSubjectsKeyboard(mod, subjects)
        );
        return;
      }
      if (sub.startsWith('ps:')) {
        const parts = sub.split(':');
        const mod = parts[1] || 'CVS';
        const subjCode = parts[2] || '';
        const [subjList, studiedIds] = await Promise.all([
          db.listDrivePracticalSubjects(mod),
          db.listStudiedLectureIdsForModule(chatJid, mod),
        ]);
        const studiedSet = new Set(studiedIds);
        const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
        const files = await db.listDrivePracticalFiles(mod, subject);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveFileListCard(`🧪 ${mod} Practical · ${subject}`, `${files.length} files available`, files, studiedSet),
          driveFileListKeyboard(files, `cb:drv:pr:${mod}`, 'cb:home', true, studiedSet, `cb:drv:all:pr:${mod}:${subjCode}:0`)
        );
        return;
      }
      if (sub.startsWith('sg:')) {
        const mod = sub.slice('sg:'.length) || 'RS';
        const subjects = await db.listDriveSgdSubjects(mod);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveSgdSubjectsCard(mod, subjects),
          driveSgdSubjectsKeyboard(mod, subjects)
        );
        return;
      }
      if (sub.startsWith('ss:')) {
        const parts = sub.split(':');
        const mod = parts[1] || 'RS';
        const subjCode = parts[2] || '';
        const [subjList, studiedIds] = await Promise.all([
          db.listDriveSgdSubjects(mod),
          db.listStudiedLectureIdsForModule(chatJid, mod),
        ]);
        const studiedSet = new Set(studiedIds);
        const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
        const files = await db.listDriveSgdFiles(mod, subject);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveFileListCard(`💬 ${mod} SGDs · ${subject}`, `${files.length} files available`, files, studiedSet),
          driveFileListKeyboard(files, `cb:drv:sg:${mod}`, 'cb:home', true, studiedSet, `cb:drv:all:sg:${mod}:${subjCode}:0`)
        );
        return;
      }
      if (sub.startsWith('vid:')) {
        const id = Number(sub.slice('vid:'.length));
        const file = Number.isInteger(id) && id > 0 ? await db.getDriveFileById(id) : null;
        if (file) {
          let hits = await db.searchPlaylists(file.title, file.subject, 5);
          if (!hits.length && file.subject) {
            hits = await db.searchPlaylists('', file.subject, 5);
          }
          await tgSendLongText(token, chatId, formatDriveRelatedVideosCard(file, hits), {
            parseMode: 'HTML',
            replyMarkup: driveRelatedVideosKeyboard(file, hits),
          });
        }
        return;
      }
      if (sub.startsWith('lv:')) {
        const parts = sub.split(':');
        const fileId = Number(parts[1] || 0);
        const grpIdx = Number(parts[2] || 0);
        const file = Number.isInteger(fileId) && fileId > 0 ? await db.getDriveFileById(fileId) : null;
        if (file) {
          const matchedVideos = await db.findLectureVideos(file.module_code, file.subject, file.title);
          const groups = groupLectureVideosByChannel(matchedVideos);
          const grp = groups[grpIdx];
          if (grp) {
            await tgEditMessageHtml(
              token,
              chatId,
              msg.message_id,
              formatLectureVideoFolderCard(file, grp),
              lectureVideoFolderKeyboard(file, grp.videos)
            );
          }
        }
        return;
      }
      if (sub.startsWith('all:')) {
        const parts = sub.split(':');
        const scope = parts[1] || '';
        const mod = parts[2] || 'RS';
        const offset = Math.max(0, Number(parts[parts.length - 1] || 0) || 0);
        let files: DriveFileRecord[] = [];
        if (scope === 'bs') {
          const subjCode = parts[3] || '';
          const subjList = await db.listDriveWeekLectureSubjects(mod);
          const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
          files = await db.listDriveWeekLecturesForSubject(mod, subject);
        } else if (scope === 'mk') {
          const subjCode = parts[3] || '';
          const kind = driveShortToKind(parts[4] || 'l');
          const subjList = await db.listDriveSubjectsForModule(mod);
          const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
          files = await db.listDriveFilesForModuleSubjectKind(mod, subject, kind);
        } else if (scope === 'wk') {
          const weekNum = Number(parts[3] || 0);
          const subjCode = parts[4] || '';
          const kind = driveShortToKind(parts[5] || 'l');
          const subjList = await db.listDriveSubjectsForWeek(mod, weekNum);
          const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
          files = await db.listDriveFilesForWeekSubjectKind(mod, weekNum, subject, kind);
        } else if (scope === 'pr') {
          const subjCode = parts[3] || '';
          const subjList = await db.listDrivePracticalSubjects(mod);
          const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
          files = await db.listDrivePracticalFiles(mod, subject);
        } else if (scope === 'sg') {
          const subjCode = parts[3] || '';
          const subjList = await db.listDriveSgdSubjects(mod);
          const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
          files = await db.listDriveSgdFiles(mod, subject);
        } else if (scope === 'fm') {
          files = await db.listDriveFormativeFiles(mod);
        }
        const pdfFiles = files.filter(
          (f) =>
            Boolean(f.drive_url && /\/file\/d\/[^/?#]+/.test(f.drive_url)) &&
            (!f.mime_type || f.mime_type === 'application/pdf')
        );
        if (!pdfFiles.length || offset >= pdfFiles.length) {
          await tgSendLongText(token, chatId, 'No downloadable PDFs found in this list.', { parseMode: 'HTML' });
          return;
        }
        const MAX_BATCH = 10;
        let sentCount = 0;
        let processed = 0;
        let uncachedCount = 0;
        for (let i = offset; i < pdfFiles.length && processed < MAX_BATCH; i++) {
          const f = pdfFiles[i];
          if (!f.tg_file_id) {
            if (uncachedCount >= 5) break;
            uncachedCount++;
          }
          processed++;
          const res = await deliverDriveFilePdf(db, token, chatId, f, ctx);
          if (res.sent) sentCount++;
        }
        const nextOffset = offset + processed;
        if (nextOffset < pdfFiles.length) {
          const nextCb = `cb:drv:${parts.slice(0, -1).join(':')}:${nextOffset}`;
          const remaining = pdfFiles.length - nextOffset;
          await tgSendLongText(
            token,
            chatId,
            `✅ Sent <b>${sentCount}</b> PDFs (${nextOffset}/${pdfFiles.length}). Tap below for the remaining <b>${remaining}</b>:`,
            {
              parseMode: 'HTML',
              replyMarkup: {
                inline_keyboard: [[{ text: `📥 Send Remaining ${remaining} PDFs`, callback_data: nextCb }]],
              },
            }
          );
        } else if (sentCount > 0) {
          await tgSendLongText(
            token,
            chatId,
            `✅ Sent all <b>${offset > 0 ? pdfFiles.length : sentCount}</b> PDFs.`,
            {
              parseMode: 'HTML',
              replyMarkup: {
                inline_keyboard: [[{ text: `📚 ${mod} Library`, callback_data: `cb:drv:mod:${mod}` }]],
              },
            }
          );
        } else {
          await tgSendLongText(token, chatId, '⚠️ Could not send any PDFs right now — try opening individual files.', {
            parseMode: 'HTML',
          });
        }
        return;
      }
      if (sub.startsWith('pdf:')) {
        const id = Number(sub.slice('pdf:'.length) || 0);
        const file = Number.isInteger(id) && id > 0 ? await db.getDriveFileById(id) : null;
        if (file) {
          const isStudied = await db.isLectureStudied(chatJid, file.id);
          await deliverDriveFilePdf(db, token, chatId, file, ctx, {
            replyMarkup: pdfDocumentActionKeyboard(file, isStudied),
          });
        }
        return;
      }
      if (sub.startsWith('aud:')) {
        const id = Number(sub.slice('aud:'.length) || 0);
        const [file, audioRec] =
          Number.isInteger(id) && id > 0
            ? await Promise.all([db.getDriveFileById(id), db.getLectureAudio(id)])
            : [null, null];
        if (audioRec?.file_id) {
          const driveReplyMarkup =
            file?.drive_url && /^https?:\/\//i.test(file.drive_url)
              ? { inline_keyboard: [[{ text: '📂 Open Lecture PDF on Drive', url: file.drive_url }]] }
              : undefined;
          await tgJson(token, 'sendAudio', {
            chat_id: chatId,
            audio: audioRec.file_id,
            title: audioRec.title,
            performer: audioRec.performer,
            ...(audioRec.duration_sec > 0 ? { duration: audioRec.duration_sec } : {}),
            ...(audioRec.caption ? { caption: audioRec.caption.slice(0, 1024) } : {}),
            ...(driveReplyMarkup ? { reply_markup: driveReplyMarkup } : {}),
          });
        } else {
          await tgSendLongText(token, chatId, '🎧 This AI audio lecture is not uploaded yet.', { parseMode: 'HTML' });
        }
        return;
      }
      if (sub.startsWith('done:')) {
        const id = Number(sub.slice('done:'.length) || 0);
        const file = Number.isInteger(id) && id > 0 ? await db.getDriveFileById(id) : null;
        if (!file) {
          await tgAnswerCallback(token, cb.id, 'File not found.');
          return;
        }
        const isDocOrigin = Boolean(msg.document || msg.audio || msg.video || msg.photo);
        const res = await db.toggleLectureStudied(chatJid, file.id);
        if (res.studied) {
          const yestKey = cairoDateStr(-1, tz);
          await db.awardUserXpAndQuest({
            chatJid,
            dayKey,
            yesterdayKey: yestKey,
            xpDelta: 20,
            questBit: 2,
          });
          await tgAnswerCallback(token, cb.id, '✅ Studied! +20 XP (Quest Ring 2/3)');
        } else {
          await tgAnswerCallback(token, cb.id, 'Unmarked studied');
        }
        if (isDocOrigin) {
          await tgJson(token, 'editMessageReplyMarkup', {
            chat_id: chatId,
            message_id: msg.message_id,
            reply_markup: pdfDocumentActionKeyboard(file, res.studied),
          }).catch(() => {});
          return;
        }
        const [matchedVideos, audioRec] = await Promise.all([
          file.kind === 'lecture' || file.kind === 'sgd' ? db.findLectureVideos(file.module_code, file.subject, file.title) : Promise.resolve([]),
          db.getLectureAudio(file.id),
        ]);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveFileDeliveryCard(file, matchedVideos, audioRec),
          driveFileDeliveryKeyboard(file, matchedVideos, undefined, audioRec, res.studied)
        );
        return;
      }
      if (sub.startsWith('sum:')) {
        const parts = sub.split(':');
        const id = Number(parts[1] || 0);
        const lang: 'en' | 'ar' = parts[2] === 'ar' ? 'ar' : 'en';
        const file = Number.isInteger(id) && id > 0 ? await db.getDriveFileById(id) : null;
        if (!file) return;
        const isDocOrigin = Boolean(msg.document || msg.audio || msg.video || msg.photo);
        const hasPdf = Boolean(file.drive_url && /\/file\/d\/[^/?#]+/.test(file.drive_url));
        const kb = lectureSummaryKeyboard(file.id, lang, hasPdf);
        const deliverSum = (html: string) =>
          isDocOrigin
            ? tgSendLongText(token, chatId, html, { parseMode: 'HTML', replyMarkup: kb })
            : tgEditMessageHtml(token, chatId, msg.message_id, html, kb);
        const cached = await db.getLectureSummary(file.id, lang);
        if (cached?.summary_html) {
          await deliverSum(cached.summary_html);
          return;
        }
        const chunks = await db.getAllLectureChunks(`rs_df_${file.id}`);
        if (!chunks.length) {
          const pendingMsg = [
            `🧠 <b>Quick Summary — ${escapeHtml(file.title)}</b>`,
            '',
            lang === 'ar'
              ? `السلايدز بتاعة المحاضرة دي لسه بتترفع في قاعدة البيانات — اضغط <b>📥 Get PDF</b> تحت عشان تفتحها على طول.`
              : `Slides for this lecture are still being indexed into our study database — tap <b>📥 Get PDF</b> below to open them directly.`,
          ].join('\n');
          await deliverSum(pendingMsg);
          return;
        }
        void tgJson(token, 'sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {});
        const combined = chunks.join('\n\n').slice(0, 24000);
        const langInstr =
          lang === 'ar'
            ? `Write in clear, concise Egyptian Arabic medical study style while keeping key medical terms, drugs, pathways, and numbers in English inside parentheses when helpful.`
            : `Write in crisp, high-yield medical student English bullets.`;
        const prompt = `Summarize the RS medical lecture "${file.title}" (${file.subject}) using ONLY the indexed slide content below. Do NOT invent facts outside the slides.
${langInstr}
Formatting rules:
- NO raw LaTeX ($...$ or \\command). Use plain Unicode symbols only (µm, O₂, CO₂, →, ≥, ≤, Δ).
- Leave a blank line between sections and keep bullets scannable (under 2800 characters total).
- Organize cleanly into:
  **Core Takeaways** (4–6 short bullets)
  **High-Yield Numbers, Drugs & Classifications** (short bullets if present in the slides; omit if none)
  **Exam Traps & Must-Knows** (2–3 short bullets)
- End with this 1-line note: ${lang === 'ar' ? 'ملاحظة: ملخص سريع من السلايدز — راجع التفاصيل المهمة في الـ PDF الأصلي.' : 'Note: AI quick summary from indexed slides — double-check details in the full PDF.'}

SLIDE EXCERPTS:
${combined}`;
        const keys = [env.GEMINI_API_KEY, env.GEMINI_API_KEY_BACKUP].filter((k): k is string => Boolean(k?.trim()));
        const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite'];
        let rawOut = '';
        let usedModel = '';
        outer: for (const model of models) {
          for (const key of keys) {
            try {
              const gRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.2, maxOutputTokens: 1400 },
                  }),
                  signal: AbortSignal.timeout(25_000),
                }
              );
              const gJson = (await gRes.json()) as {
                candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
              };
              const txt = gJson?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim() || '';
              if (gRes.ok && txt.length > 60) {
                rawOut = txt;
                usedModel = model;
                break outer;
              }
            } catch {
              // try next key/model
            }
          }
        }
        if (!rawOut) {
          const errMsg = [
            `🧠 <b>Quick Summary — ${escapeHtml(file.title)}</b>`,
            '',
            lang === 'ar'
              ? `معلش، السيرفر مضغوط دلوقتي — جرب تاني بعد ثواني أو افتح الـ PDF من تحت.`
              : `Could not generate the summary right now — try again in a moment or open the PDF below.`,
          ].join('\n');
          await deliverSum(errMsg);
          return;
        }
        const cleanedMd = stripStrayForeignScript(cleanLatexToUnicode(rawOut)).slice(0, 3400).trim();
        const header = `🧠 <b>Quick Summary — ${escapeHtml(file.title)}</b>\n<i>${escapeHtml(file.module_code || 'RS')} · ${escapeHtml(file.subject)}</i>\n\n`;
        const fullHtml = `${header}${markdownToTelegramHtml(cleanedMd).trim()}`;
        await db.upsertLectureSummary(file.id, lang, fullHtml, usedModel);
        await deliverSum(fullHtml);
        return;
      }
      if (sub.startsWith('f:')) {
        const parts = sub.split(':');
        const id = Number(parts[1] || 0);
        const editInPlace = parts[2] === 'e';
        const file = Number.isInteger(id) && id > 0 ? await db.getDriveFileById(id) : null;
        if (file) {
          const [matchedVideos, audioRec, studiedIds] = await Promise.all([
            file.kind === 'lecture' || file.kind === 'sgd' ? db.findLectureVideos(file.module_code, file.subject, file.title) : Promise.resolve([]),
            db.getLectureAudio(file.id),
            db.listStudiedLectureIdsForModule(chatJid, file.module_code || 'RS'),
          ]);
          const html = formatDriveFileDeliveryCard(file, matchedVideos, audioRec);
          const kb = driveFileDeliveryKeyboard(file, matchedVideos, undefined, audioRec, studiedIds.includes(file.id));
          if (editInPlace) {
            await tgEditMessageHtml(token, chatId, msg.message_id, html, kb);
          } else {
            await tgSendLongText(token, chatId, html, { parseMode: 'HTML', replyMarkup: kb });
          }
        }
        return;
      }
      return;
    }
    if (data.startsWith('cb:pl:')) {
      const sub = data.slice('cb:pl:'.length);
      if (sub === 'hub') {
        const view = await buildPlaylistsHubView(db, 'RS');
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub.startsWith('mod:')) {
        const mod = sub.slice('mod:'.length) || 'RS';
        const view = await buildPlaylistsHubView(db, mod);
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub.startsWith('s:')) {
        const rest = sub.slice('s:'.length);
        const parts = rest.split(':');
        const mod = parts.length >= 2 && (parts[0] === 'RS' || parts[0] === 'CVS') ? parts[0] : 'RS';
        const subjCode = parts.length >= 2 && (parts[0] === 'RS' || parts[0] === 'CVS') ? parts[1] : rest;
        const allPlaylists = await db.listPlaylists(undefined, mod);
        const subjNames = Array.from(new Set(allPlaylists.map((p) => (p.subject || 'Other').trim() || 'Other')));
        const subject = driveCodeToSubject(subjCode, subjNames);
        const matching = allPlaylists.filter((p) => ((p.subject || 'Other').trim() || 'Other') === subject);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatSubjectPlaylistsCard(subject, matching, mod),
          subjectPlaylistsKeyboard(matching, mod)
        );
        return;
      }
      if (sub.startsWith('v:')) {
        const id = Number(sub.slice('v:'.length));
        const allPlaylists = await db.listPlaylists();
        const pl = allPlaylists.find((p) => p.id === id);
        if (pl) {
          let videos: PlaylistVideo[] = [];
          try {
            const parsed = JSON.parse(pl.videos_json || '[]');
            if (Array.isArray(parsed)) videos = parsed as PlaylistVideo[];
          } catch {
            videos = [];
          }
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            formatPlaylistVideosCard(pl, videos),
            playlistVideosKeyboard(pl)
          );
        }
        return;
      }
      return;
    }
    if (data.startsWith('cb:mat:')) {
      const sub = data.slice('cb:mat:'.length);
      if (sub === 'hub') {
        const view = await buildMaterialsHubView(db);
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub.startsWith('cat:')) {
        const parts = sub.split(':');
        const category = parts[1] || 'nagi';
        const page = Number(parts[2] || 0);
        const items = await db.listExtraMaterialsByCategory(category);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatMaterialsCategoryCard(category, items, page),
          materialsCategoryKeyboard(category, items, page)
        );
        return;
      }
      return;
    }
    if (data === 'cb:search:prompt') {
      await db.setSetting(`pending_input:${chatJid}`, `search:${Date.now()}`);
      await tgSendLongText(token, chatId, formatSearchPromptCard(), {
        parseMode: 'HTML',
        replyMarkup: searchPromptKeyboard(),
      });
      return;
    }
    if (data === 'cb:fb:start') {
      await db.setSetting(`pending_input:${chatJid}`, `feedback:${Date.now()}`);
      await tgSendLongText(token, chatId, formatFeedbackPromptCard(), {
        parseMode: 'HTML',
        replyMarkup: feedbackPromptKeyboard(),
      });
      return;
    }
    if (data === 'cb:cancel_input') {
      await db.setSetting(`pending_input:${chatJid}`, '');
      const view = await buildMainHomeView(db, chatJid, tz, cb.from.first_name || '', '❌ Cancelled', isOwner);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data.startsWith('cb:study:')) {
      const sub = data.slice('cb:study:'.length);
      if (sub === 'hub') {
        const view = await buildStudyHubView(db, chatJid, tz);
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub === 'drill') {
        await tgEditMessageHtml(token, chatId, msg.message_id, formatStudyDrillCard(), studyDrillKeyboard());
        return;
      }
      if (sub.startsWith('mcq:')) {
        if (!(await checkAndCountStudentLimits(db, token, chatId, chatJid, dayKey, isOwner, false))) return;
        const subjCode = sub.slice('mcq:'.length);
        const subject = driveCodeToSubject(subjCode, [
          'Anatomy',
          'Physiology',
          'Pharmacology',
          'Pathology',
          'Biochemistry',
          'Histology',
          'Microbiology',
          'Parasitology',
        ]);
        const prompt = `[Button Action] Give me a high-yield 5-MCQ quiz on RS (Respiratory) ${subject}. Use search_lectures to ground the questions in my university lectures, format cleanly for mobile, and put the answer key with 1-line explanations at the bottom.`;
        const router = new EdgeModelRouter(env);
        await runStudentAgentTurn(chatJid, chatId, prompt, [], 'text', true, db, router, env, ctx);
        return;
      }
      return;
    }
    if (data.startsWith('cb:ai:')) {
      const sub = data.slice('cb:ai:'.length);
      if (sub.startsWith('toggle:')) {
        const origin = sub.split(':')[1] || 'home';
        const curOn = await isAiModeOn(db, chatJid);
        const nextOn = !curOn;
        await db.setSetting(`ai_mode:${chatJid}`, nextOn ? 'on' : 'off');
        const notice = nextOn ? '🟢 AI Mode turned ON' : '🔇 AI Mode turned OFF';
        if (origin === 'model' && isOwner) {
          const view = await buildModelStatusView(db, env, tz, chatJid, 'overview', notice);
          await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        } else if (origin === 'prof') {
          const view = await buildProfileHomeView(db, chatJid, cb.from.first_name || '', notice, isOwner, tz);
          await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        } else {
          const view = await buildMainHomeView(db, chatJid, tz, cb.from.first_name || '', notice, isOwner);
          await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        }
        if (nextOn) {
          const user = await db.getUser(chatJid);
          await tgSendLongText(token, chatId, formatAiModeWelcomeCard(user?.first_name || cb.from.first_name || ''), {
            parseMode: 'HTML',
            replyMarkup: aiModeWelcomeKeyboard(),
          });
        }
        return;
      }
      if (sub === 'on') {
        await db.setSetting(`ai_mode:${chatJid}`, 'on');
        const user = await db.getUser(chatJid);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatAiModeWelcomeCard(user?.first_name || cb.from.first_name || ''),
          aiModeWelcomeKeyboard()
        );
        return;
      }
      if (sub === 'off') {
        await db.setSetting(`ai_mode:${chatJid}`, 'off');
        await tgEditMessageHtml(token, chatId, msg.message_id, formatAiModeOffCard(), aiModeOffKeyboard());
        return;
      }
      if (!(await checkAndCountStudentLimits(db, token, chatId, chatJid, dayKey, isOwner, false))) return;
      const router = new EdgeModelRouter(env);
      if (sub.startsWith('sum:') || sub.startsWith('quiz:')) {
        const isQuiz = sub.startsWith('quiz:');
        const id = Number(sub.split(':')[1] || 0);
        const file = Number.isInteger(id) && id > 0 ? await db.getDriveFileById(id) : null;
        if (file) {
          const prompt = isQuiz
            ? `[Button Action] Create 5 high-yield exam MCQs on lecture "${file.title}" (${file.subject}, ${file.module_code}${file.week_num > 0 ? ` Week ${file.week_num}` : ''}). Call search_lectures first to use actual course content, format cleanly for mobile, and put the answer key + 1-line explanations at the bottom.`
            : `[Button Action] Give me a crisp, high-yield exam summary of "${file.title}" (${file.subject}, ${file.module_code}${file.week_num > 0 ? ` Week ${file.week_num}` : ''}). Call search_lectures first if slides exist in the vault, and format cleanly with short bullets for mobile.`;
          await runStudentAgentTurn(chatJid, chatId, prompt, [], 'text', true, db, router, env, ctx);
        }
        return;
      }
      if (sub === 'prep:today' || sub === 'prep:tomorrow') {
        const when = sub === 'prep:tomorrow' ? 'tomorrow' : 'today';
        const prompt = `[Button Action] Prepare me for ${when}'s classes. Call get_schedule(day="${when}") and get_study_bundle for my group, then summarize each session with exact time, room, key topics to review, and matching playlist/slide links.`;
        await runStudentAgentTurn(chatJid, chatId, prompt, [], 'text', true, db, router, env, ctx);
        return;
      }
      return;
    }
    if (data.startsWith('cb:hab:')) {
      const sub = data.slice('cb:hab:'.length);
      const yestKey = cairoDateStr(-1, tz);

      if (sub === 'hub') {
        await tgAnswerCallback(token, cb.id);
        const view = await buildHabitHubView(db, chatJid, tz, cb.from.first_name || '');
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub === 'daily' || sub === 'weak' || sub === 'boss') {
        await tgAnswerCallback(token, cb.id);
        await startHabitQuiz(db, token, chatId, chatJid, tz, sub, msg.message_id);
        return;
      }
      if (sub === 'blitz') {
        await tgAnswerCallback(token, cb.id);
        const curWeek = await resolveCurrentRsWeek(db, tz);
        const curWkNum = curWeek?.num ?? 15;
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatBlitzPickerCard(curWkNum),
          blitzPickerKeyboard(curWkNum)
        );
        return;
      }
      if (sub.startsWith('bw:')) {
        const wk = Number(sub.slice('bw:'.length) || 15);
        await tgAnswerCallback(token, cb.id);
        await startHabitQuiz(db, token, chatId, chatJid, tz, 'blitz', msg.message_id, { weekNum: wk });
        return;
      }
      if (sub.startsWith('bs:')) {
        const subject = sub.slice('bs:'.length).trim();
        await tgAnswerCallback(token, cb.id);
        await startHabitQuiz(db, token, chatId, chatJid, tz, 'blitz', msg.message_id, { subject });
        return;
      }
      if (sub.startsWith('lec:')) {
        const fileId = Number(sub.slice('lec:'.length) || 0);
        const file = Number.isInteger(fileId) && fileId > 0 ? await db.getDriveFileById(fileId) : null;
        await tgAnswerCallback(token, cb.id, '📝 Loading lecture drill...');
        await startHabitQuiz(
          db,
          token,
          chatId,
          chatJid,
          tz,
          'lec',
          undefined,
          file
            ? {
                driveFileId: file.id,
                subject: file.subject,
                weekNum: file.week_num,
                lectureTitle: file.title,
              }
            : undefined
        );
        return;
      }
      if (sub === 'cup') {
        await tgAnswerCallback(token, cb.id);
        const view = await buildHabitHubView(db, chatJid, tz, cb.from.first_name || '');
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub === 'chest') {
        const gam = await db.getUserGamification(chatJid, dayKey, yestKey);
        if (gam.last_completed_day !== dayKey) {
          await tgAnswerCallback(token, cb.id, 'Complete today’s Daily Quiz first to unlock.');
          return;
        }
        if (gam.last_chest_day === dayKey) {
          await tgAnswerCallback(token, cb.id, 'Already opened today’s bonus.');
          return;
        }
        await tgAnswerCallback(token, cb.id, '🎁 Opening Daily Bonus...');
        const diceRes = await tgJson(token, 'sendDice', { chat_id: chatId, emoji: '🎲' });
        const diceVal = Number((diceRes.result as { dice?: { value?: number } } | undefined)?.dice?.value || 4);
        const xpReward = diceVal <= 2 ? 25 : diceVal <= 4 ? 40 : diceVal === 5 ? 60 : 100;
        const shieldReward = diceVal === 6 ? 1 : 0;
        const claim = await db.claimDailyBonusChest(chatJid, dayKey, yestKey, xpReward, shieldReward);
        if (!claim.claimed) {
          return;
        }
        const gAfter = claim.gamification;
        const actualShieldAdded = Math.max(0, gAfter.freeze_shields - gam.freeze_shields);
        const rewardLine =
          actualShieldAdded > 0
            ? `❄️ <b>+1 Freeze Shield added!</b> (+${xpReward} XP)`
            : shieldReward > 0
              ? `✨ <b>+${xpReward} XP!</b> (Freeze Shields already maxed at <code>2/2</code>)`
              : `✨ <b>+${xpReward} XP!</b> Nice roll — keep your streak going tomorrow.`;
        const chestHtml = [
          `🎁 <b>Daily Bonus (Rolled 🎲 ${diceVal})</b>`,
          '',
          rewardLine,
          `❄️ <b>Freeze Shields:</b> <code>${gAfter.freeze_shields}</code>`,
        ].join('\n');
        await tgSendLongText(token, chatId, chestHtml, {
          parseMode: 'HTML',
          replyMarkup: {
            inline_keyboard: [
              [
                { text: '🔥 Study Streak', callback_data: 'cb:hab:hub' },
                { text: '🏠 Home', callback_data: 'cb:home' },
              ],
            ],
          },
          messageEffectId: TG_EFFECT_CONFETTI,
        });
        return;
      }

      if (sub.startsWith('eq:') || sub.startsWith('eqr:') || sub.startsWith('eqf:')) {
        const partsEq = sub.split(':');
        const eqAction = partsEq[0] || '';
        const dc = partsEq[1] || '';
        const qId = partsEq[2] || '';
        const chosenIdx = Number(partsEq[3] ?? -1);
        const isoDay = dc.length === 8 ? `${dc.slice(0, 4)}-${dc.slice(4, 6)}-${dc.slice(6, 8)}` : dayKey;
        const q = await resolveQuizMcqAsync(db, qId, isoDay, chatJid);
        if (!q || chosenIdx < 0 || chosenIdx >= q.options.length) {
          await tgAnswerCallback(token, cb.id, 'Question unavailable — open Study Streak to play.');
          return;
        }
        const isCorrect = chosenIdx === q.correctIdx;

        if (eqAction === 'eqr') {
          await tgAnswerCallback(token, cb.id);
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            formatEveningMcqReviewCard(q, chosenIdx),
            eveningMcqReviewKeyboard(q.id, isoDay, chosenIdx)
          );
          return;
        }

        const pollId = `eq:${isoDay}:${chatJid}:${q.id}`;
        if (eqAction === 'eqf') {
          await tgAnswerCallback(token, cb.id);
          const gam = await db.getUserGamification(chatJid, dayKey, yestKey);
          const canOpenChest = gam.last_completed_day === dayKey && gam.last_chest_day !== dayKey;
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            formatEveningMcqResultCard({
              q,
              chosenIdx,
              streak: gam.current_streak,
            }),
            eveningMcqResultKeyboard(q, isoDay, chosenIdx, isCorrect, canOpenChest)
          );
          return;
        }

        const claimed = await db.claimEveningQuestionAnswer(pollId, chatJid, isoDay, q.id, q.correctIdx, isCorrect);
        let gam: UserGamificationRecord;
        let countedForYesterday = false;
        if (claimed) {
          const cairoHour = cairoHourOfDay(tz);
          const twoDaysAgoKey = cairoDateStr(-2, tz);
          const preGam = await db.getUserGamification(chatJid, dayKey, yestKey, { readOnly: true });
          const useYesterdayGrace =
            isoDay === yestKey &&
            cairoHour < 3 &&
            preGam.last_completed_day !== yestKey &&
            preGam.last_completed_day !== dayKey &&
            (preGam.last_completed_day === twoDaysAgoKey || preGam.last_freeze_day === twoDaysAgoKey);
          const creditDayKey = useYesterdayGrace ? yestKey : dayKey;
          const creditYestKey = useYesterdayGrace ? twoDaysAgoKey : yestKey;
          countedForYesterday = useYesterdayGrace;
          const aw = await db.awardUserXpAndQuest({
            chatJid,
            dayKey: creditDayKey,
            yesterdayKey: creditYestKey,
            xpDelta: isCorrect ? 20 : 5,
            correctDelta: isCorrect ? 1 : 0,
            answeredDelta: 1,
            questBit: 2,
            completeDailyStreak: true,
          });
          gam = aw;
          await Promise.all([
            db.recordMcqAttemptStats(q.id, isCorrect),
            db.upsertSrsCardResult(
              chatJid,
              { id: q.id, subject: q.subject, week_num: q.weekNum, lecture_title: q.lectureTitle },
              isCorrect
            ),
          ]);
          await tgAnswerCallback(
            token,
            cb.id,
            isCorrect ? `✅ Correct!` : `💡 Saved to Weak Spots`
          );
        } else {
          gam = await db.getUserGamification(chatJid, dayKey, yestKey);
          await tgAnswerCallback(token, cb.id, 'Already answered.');
        }
        const canOpenChest = gam.last_completed_day === dayKey && gam.last_chest_day !== dayKey;
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatEveningMcqResultCard({
            q,
            chosenIdx,
            streak: gam.current_streak,
            countedForYesterday,
          }),
          eveningMcqResultKeyboard(q, isoDay, chosenIdx, isCorrect, canOpenChest)
        );
        return;
      }

      const parts = sub.split(':');
      const action = parts[0] || '';
      const mode: QuizMode =
        parts[1] === 'weak' || parts[1] === 'blitz' || parts[1] === 'boss' || parts[1] === 'lec' ? parts[1] : 'daily';
      const session = await getHabitQuizSession(db, chatJid);
      const modeLabel = habitModeLabel(mode, session?.titleOverride);

      if (action === 'ans') {
        const idx = Number(parts[2] || 0);
        const chosenIdx = Number(parts[3] ?? -1);
        const qId = session?.qIds[idx] || '';
        const q = session ? await resolveQuizMcqAsync(db, qId, session.dayKey, chatJid) : undefined;
        if (!session || !q || chosenIdx < 0 || chosenIdx >= q.options.length) {
          await tgAnswerCallback(token, cb.id, 'Starting a new quiz...');
          await startHabitQuiz(db, token, chatId, chatJid, tz, mode, msg.message_id);
          return;
        }
        const isCorrect = chosenIdx === q.correctIdx;
        session.chosenByIdx = session.chosenByIdx || {};
        let streakCount: number | undefined;
        let streakCredited = false;
        let shieldEarned = false;
        let canOpenChest = false;
        if (!session.answeredIndices.includes(idx)) {
          const nextCombo = isCorrect ? (session.combo || 0) + 1 : 0;
          const xpGain = isCorrect ? (nextCombo >= 3 ? 25 : nextCombo === 2 ? 20 : 15) : 5;
          session.answeredIndices.push(idx);
          session.chosenByIdx[idx] = chosenIdx;
          session.combo = nextCombo;
          session.xpEarned = (session.xpEarned || 0) + xpGain;
          if (isCorrect) session.score += 1;

          const isFinalCompletion = !session.completed && session.answeredIndices.length >= session.qIds.length;
          if (isFinalCompletion) {
            session.completed = true;
          }
          const completionXp = isFinalCompletion ? (session.score === session.qIds.length ? 25 : 10) : 0;
          const questBit = isFinalCompletion ? (mode === 'daily' ? 1 : 4) : undefined;

          await tgAnswerCallback(
            token,
            cb.id,
            isFinalCompletion
              ? isCorrect
                ? '✅ Correct! 🔥 Streak saved!'
                : '💡 Saved to Weak Spots · 🔥 Streak saved!'
              : isCorrect
                ? '✅ Correct!'
                : '💡 Saved to Weak Spots'
          );
          const [, , aw] = await Promise.all([
            db.recordMcqAttemptStats(q.id, isCorrect),
            db.upsertSrsCardResult(
              chatJid,
              { id: q.id, subject: q.subject, week_num: q.weekNum, lecture_title: q.lectureTitle },
              isCorrect
            ),
            db.awardUserXpAndQuest({
              chatJid,
              dayKey,
              yesterdayKey: yestKey,
              xpDelta: xpGain + completionXp,
              correctDelta: isCorrect ? 1 : 0,
              answeredDelta: 1,
              comboNow: nextCombo,
              questBit,
              completeDailyStreak: isFinalCompletion,
            }),
          ]);
          if (isFinalCompletion && aw.shieldEarned) {
            session.shieldEarned = true;
          }
          await db.setSetting(`habit_quiz_state:${chatJid}`, JSON.stringify(session));
          streakCount = aw.current_streak;
          streakCredited = isFinalCompletion;
          shieldEarned = Boolean(aw.shieldEarned);
          canOpenChest = isFinalCompletion && aw.last_completed_day === dayKey && aw.last_chest_day !== dayKey;
        } else {
          await tgAnswerCallback(token, cb.id);
        }
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatQuizAnswerFeedbackCard({
            q,
            chosenIdx: session.chosenByIdx[idx] ?? chosenIdx,
            index: idx,
            total: session.qIds.length,
            score: session.score,
            modeLabel,
            streakCount,
            streakCredited,
            shieldEarned,
          }),
          quizAnswerFeedbackKeyboard(q, idx, session.qIds.length, mode, canOpenChest)
        );
        return;
      }

      if (action === 'review') {
        await tgAnswerCallback(token, cb.id);
        const idx = Number(parts[2] || 0);
        const qId = session?.qIds[idx] || '';
        const q = session ? await resolveQuizMcqAsync(db, qId, session.dayKey, chatJid) : undefined;
        if (!session || !q) return;
        const chosenIdx = session.chosenByIdx?.[idx] ?? -1;
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatQuizReviewCard({
            q,
            chosenIdx,
            index: idx,
            total: session.qIds.length,
            modeLabel,
          }),
          quizReviewKeyboard(idx, session.qIds.length, mode)
        );
        return;
      }

      if (action === 'fb') {
        await tgAnswerCallback(token, cb.id);
        const idx = Number(parts[2] || 0);
        const qId = session?.qIds[idx] || '';
        const q = session ? await resolveQuizMcqAsync(db, qId, session.dayKey, chatJid) : undefined;
        if (!session || !q) return;
        const chosenIdx = session.chosenByIdx?.[idx] ?? q.correctIdx;
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatQuizAnswerFeedbackCard({
            q,
            chosenIdx,
            index: idx,
            total: session.qIds.length,
            score: session.score,
            modeLabel,
          }),
          quizAnswerFeedbackKeyboard(q, idx, session.qIds.length, mode)
        );
        return;
      }

      if (action === 'next') {
        await tgAnswerCallback(token, cb.id);
        const nextIdx = Number(parts[2] || 0);
        const q = session ? await resolveQuizMcqAsync(db, session.qIds[nextIdx], session.dayKey, chatJid) : undefined;
        if (!session || !q) {
          await startHabitQuiz(db, token, chatId, chatJid, tz, mode, msg.message_id);
          return;
        }
        session.idx = nextIdx;
        const [gam] = await Promise.all([
          db.getUserGamification(chatJid, dayKey, yestKey),
          db.setSetting(`habit_quiz_state:${chatJid}`, JSON.stringify(session)),
        ]);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatQuizQuestionCard({
            q,
            index: nextIdx,
            total: session.qIds.length,
            modeLabel,
            streakCount: gam.current_streak,
          }),
          quizQuestionKeyboard(nextIdx, mode, q.options.length)
        );
        return;
      }

      if (action === 'done') {
        const total = session?.qIds.length || 3;
        const score = session?.score || 0;
        let shieldEarned = Boolean(session?.shieldEarned);
        let gamRec = await db.getUserGamification(chatJid, dayKey, yestKey);
        if (session && !session.completed) {
          session.completed = true;
          await db.setSetting(`habit_quiz_state:${chatJid}`, JSON.stringify(session));
          const completionXp = score === total ? 25 : 10;
          const questBit = mode === 'daily' ? 1 : 4;
          const aw = await db.awardUserXpAndQuest({
            chatJid,
            dayKey,
            yesterdayKey: yestKey,
            xpDelta: completionXp,
            questBit,
            completeDailyStreak: true,
          });
          gamRec = aw;
          shieldEarned = aw.shieldEarned;
        }
        await tgAnswerCallback(token, cb.id, score === total ? '🏆 Perfect!' : '✅ Complete!');

        const dueSrsCount = await db.countDueSrsCards(chatJid);
        const canOpenChest = gamRec.last_completed_day === dayKey && gamRec.last_chest_day !== dayKey;
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDailyCompleteCard({
            mode,
            score,
            total,
            streak: gamRec.current_streak,
            bestStreak: gamRec.best_streak,
            weakCount: dueSrsCount,
            shields: gamRec.freeze_shields,
            shieldEarned,
            canOpenChest,
          }),
          dailyCompleteKeyboard(dueSrsCount, canOpenChest)
        );
        if (!session?.celebrated && (score === total || (gamRec.current_streak > 0 && gamRec.current_streak % 3 === 0))) {
          if (session) {
            session.celebrated = true;
            await db.setSetting(`habit_quiz_state:${chatJid}`, JSON.stringify(session));
          }
          const boom =
            score === total
              ? `🏆 <b>${score}/${total}!</b> · 🔥 <code>${gamRec.current_streak}d</code> streak`
              : `🔥 <b>${gamRec.current_streak}-Day Streak!</b>`;
          await tgSendLongText(token, chatId, boom, {
            parseMode: 'HTML',
            messageEffectId: score === total ? TG_EFFECT_CONFETTI : TG_EFFECT_FIRE,
          });
        }
        return;
      }
      await tgAnswerCallback(token, cb.id);
      return;
    }
    if (data.startsWith('cb:proj:')) {
      const sub = data.slice('cb:proj:'.length);
      if (sub === 'hub') {
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatSmokingProjectHubCard(),
          smokingProjectHubKeyboard()
        );
        return;
      }
      if (sub === 'hub_new') {
        await tgSendLongText(token, chatId, formatSmokingProjectHubCard(), {
          parseMode: 'HTML',
          replyMarkup: smokingProjectHubKeyboard(),
        });
        return;
      }
      if (sub.startsWith('img:')) {
        const key = sub.slice('img:'.length).trim() as SmokingExampleKey;
        const ex = getSmokingExamplePhoto(key);
        if (ex) {
          await tgJson(token, 'sendPhoto', {
            chat_id: chatId,
            photo: ex.fileId,
            caption: ex.caption,
            parse_mode: 'HTML',
            reply_markup: smokingExamplePhotoKeyboard(key),
          });
        }
        return;
      }
      if (
        sub === 'official' ||
        sub === 'tips' ||
        sub === 'ex:signs' ||
        sub === 'ex:brochure' ||
        sub === 'ex:poster' ||
        sub === 'ex:puzzle' ||
        sub === 'ex:creative' ||
        sub === 'ex:video'
      ) {
        const sec = sub as SmokingProjectSection;
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatSmokingProjectSectionCard(sec),
          smokingProjectSectionKeyboard(sec)
        );
        return;
      }
      if (sub === 'ai' || sub.startsWith('ai:')) {
        const chosenKey = sub.startsWith('ai:') ? sub.slice('ai:'.length).trim() : '';
        if (!(await checkAndCountStudentLimits(db, token, chatId, chatJid, dayKey, isOwner, false))) return;
        const router = new EdgeModelRouter(env);
        const formatNote = chosenKey ? `They already picked format: ${chosenKey}. ` : '';
        const prompt = `[Button Action] I want to build a custom ChatGPT image-generation prompt for my RS Smoking Awareness Group Project (5 marks). ${formatNote}Start grilling me simply (ask only 1–2 short questions at a time — format if not picked, smoking type [cigarettes/vape/shisha], target audience [general/kids/pregnancy/medical], EN or AR text, and visual style/colors). Do NOT write the final ChatGPT prompt until you ask me at least a couple quick questions so the result is tailored and awesome! Remember: NEVER write video scripts.`;
        await runStudentAgentTurn(chatJid, chatId, prompt, [], 'text', true, db, router, env, ctx);
        return;
      }
      return;
    }
    if (data.startsWith('cb:prof:')) {
      const sub = data.slice('cb:prof:'.length);
      if (sub === 'home') {
        const view = await buildProfileHomeView(db, chatJid, cb.from.first_name || '', undefined, isOwner, tz);
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub === 'mem') {
        const [facts, callbacks] = await Promise.all([db.listFacts(30, chatJid), db.listCallbacks(true, chatJid)]);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatProfileMemoryCard(facts, callbacks),
          profileMemoryKeyboard(facts, callbacks)
        );
        return;
      }
      if (sub.startsWith('df:')) {
        const factId = Number(sub.slice('df:'.length) || 0);
        const removed = Number.isInteger(factId) && factId > 0 ? await db.deleteFactById(factId, chatJid) : false;
        const [facts, callbacks] = await Promise.all([db.listFacts(30, chatJid), db.listCallbacks(true, chatJid)]);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatProfileMemoryCard(facts, callbacks, removed ? '🗑 Memory removed.' : undefined),
          profileMemoryKeyboard(facts, callbacks)
        );
        return;
      }
      if (sub.startsWith('dc:')) {
        const cbId = Number(sub.slice('dc:'.length) || 0);
        const removed = Number.isInteger(cbId) && cbId > 0 ? await db.deleteCallbackById(cbId, chatJid) : false;
        const [facts, callbacks] = await Promise.all([db.listFacts(30, chatJid), db.listCallbacks(true, chatJid)]);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatProfileMemoryCard(facts, callbacks, removed ? '🗑 Memory removed.' : undefined),
          profileMemoryKeyboard(facts, callbacks)
        );
        return;
      }
      if (sub === 'cm') {
        await db.clearUserMemory(chatJid);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatProfileMemoryCard([], [], '🧹 All saved memories cleared.'),
          profileMemoryKeyboard([], [])
        );
        return;
      }
      if (sub === 'jobs') {
        const jobs = await db.listJobs(true, chatJid);
        await tgEditMessageHtml(token, chatId, msg.message_id, formatProfileJobsCard(jobs), profileJobsKeyboard(jobs));
        return;
      }
      if (sub.startsWith('dj:')) {
        const jobId = sub.slice('dj:'.length);
        const curJobs = await db.listJobs(true, chatJid);
        const owned = curJobs.some((j) => j.id === jobId);
        if (owned) {
          await db.deleteJob(jobId);
        }
        const nextJobs = await db.listJobs(true, chatJid);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatProfileJobsCard(nextJobs, owned ? '✅ Reminder cancelled.' : undefined),
          profileJobsKeyboard(nextJobs)
        );
        return;
      }
      if (sub === 'rst_ask') {
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatProfileResetConfirmCard(),
          profileResetConfirmKeyboard()
        );
        return;
      }
      if (sub === 'toggle_dms') {
        const cur = (await db.getSetting(`student_dms_optin:${chatJid}`)) === 'on';
        const next = !cur;
        await db.setSetting(`student_dms_optin:${chatJid}`, next ? 'on' : 'off');
        const view = await buildProfileHomeView(
          db,
          chatJid,
          cb.from.first_name || '',
          next ? '💌 Student DMs enabled — classmates can message you (showing your first name).' : '💌 Student DMs turned off.',
          isOwner,
          tz
        );
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub === 'toggle_checkins') {
        const curMuted = (await db.getSetting(`checkins_muted:${chatJid}`)) === 'on';
        const nextMuted = !curMuted;
        await db.setSetting(`checkins_muted:${chatJid}`, nextMuted ? 'on' : 'off');
        await tgAnswerCallback(
          token,
          cb.id,
          nextMuted ? '🌙 Check-ins paused — take it easy' : '☀️ Daily check-ins resumed'
        );
        const view = await buildProfileHomeView(
          db,
          chatJid,
          cb.from.first_name || '',
          nextMuted
            ? '🌙 Daily check-ins paused — morning briefs, nudges, and evening questions are muted.'
            : '☀️ Daily check-ins resumed — you will receive your morning brief and daily nudges.',
          isOwner,
          tz
        );
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub === 'rst_yes') {
        await db.resetAllMemory(chatJid);
        const view = await buildProfileHomeView(
          db,
          chatJid,
          cb.from.first_name || '',
          '🧹 Personal memory, chat history, and reminders cleared.',
          isOwner,
          tz
        );
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      return;
    }
    if (data === 'cb:grp:pick') {
      const cur = await db.getUserGroup(chatJid);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        `<b>👥 Choose Your Group (1–14)</b>\n\nTap your group below to filter your schedule and exact rooms:`,
        groupPickerKeyboard(cur, cur ? 'cb:home' : undefined)
      );
      return;
    }
    if (data.startsWith('cb:grp:set:')) {
      const parsed = Number(data.slice('cb:grp:set:'.length));
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 14) {
        const [prevGroup, onbState, user] = await Promise.all([
          db.getUserGroup(chatJid),
          db.getSetting(`onboard_state:${chatJid}`),
          db.getUser(chatJid),
        ]);
        await db.setUserGroup(chatJid, parsed);
        if (!prevGroup || onbState === 'picking_group') {
          await db.setSetting(`onboard_state:${chatJid}`, 'awaiting_name');
          await tgEditMessageHtml(token, chatId, msg.message_id, formatAskNameCard(parsed), {
            inline_keyboard: [[{ text: '⏭ Skip to Home', callback_data: 'cb:onboard:skip_name' }]],
          });
        } else {
          await db.setSetting(`onboard_state:${chatJid}`, '');
          const view = await buildMainHomeView(
            db,
            chatJid,
            tz,
            user?.first_name || cb.from.first_name || '',
            `✅ Switched to Group ${parsed}`,
            isOwner
          );
          await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        }
      }
      return;
    }
    if (data === 'cb:auc:pick') {
      const view = await buildMainHomeView(
        db,
        chatJid,
        tz,
        cb.from.first_name || '',
        '🎓 AUC finished in Week 14 and was removed from schedules.',
        isOwner
      );
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data.startsWith('cb:auc:set:')) {
      const [onbState, groupNum] = await Promise.all([
        db.getSetting(`onboard_state:${chatJid}`),
        db.getUserGroup(chatJid),
      ]);
      if (onbState === 'picking_auc') {
        await db.setSetting(`onboard_state:${chatJid}`, 'awaiting_name');
        await tgEditMessageHtml(token, chatId, msg.message_id, formatAskNameCard(groupNum || 1), {
          inline_keyboard: [[{ text: '⏭ Skip to Home', callback_data: 'cb:onboard:skip_name' }]],
        });
      } else {
        const view = await buildMainHomeView(
          db,
          chatJid,
          tz,
          cb.from.first_name || '',
          '🎓 AUC finished in Week 14 and was removed from schedules.',
          isOwner
        );
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      }
      return;
    }
    if (data === 'cb:onboard:skip_name') {
      await db.setSetting(`onboard_state:${chatJid}`, '');
      const view = await buildMainHomeView(db, chatJid, tz, cb.from.first_name || '', undefined, isOwner);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    return;
  }

  const msg = update.message;
  if (!msg || !msg.from || msg.from.is_bot || msg.chat.type !== 'private') return;

  const fresh = await db.markUpdateProcessed(`main:${update.update_id}`);
  if (!fresh) return;

  const senderId = String(msg.from.id);
  const chatId = String(msg.chat.id);
  const chatJid = `tg:${chatId}`;
  const hasOwnerCfg = Boolean(env.TELEGRAM_OWNER_ID);
  const isOwner = hasOwnerCfg && env.TELEGRAM_OWNER_ID === senderId;
  const [accessModeRaw, maintRaw, bannedRaw] = await Promise.all([
    db.getSetting('access_mode'),
    db.getSetting('maintenance_mode'),
    db.getSetting('banned_users'),
  ]);
  const accessMode = accessModeRaw || 'owner_only';
  if (accessMode === 'owner_only' && hasOwnerCfg && !isOwner) {
    return;
  }
  if (!isOwner && isBannedJid(bannedRaw, chatJid)) {
    await tgSendLongText(
      token,
      chatId,
      '🚫 <b>Access Suspended</b>\n\nYour access to NASU AI has been restricted by an admin.',
      { parseMode: 'HTML' }
    );
    return;
  }
  if (!isOwner && maintRaw === 'on') {
    const customMaint = (await db.getSetting('maintenance_message'))?.trim();
    await tgSendLongText(
      token,
      chatId,
      `🛠 <b>Maintenance Mode</b>\n\n${escapeHtml(customMaint || 'NASU AI is undergoing quick updates right now. Please try again shortly.')}`,
      { parseMode: 'HTML' }
    );
    return;
  }

  await Promise.all([
    db.touchUser(chatJid, senderId, msg.from.username || '', msg.from.first_name || ''),
    db.incrementUsage(dayKey, 'worker_requests'),
  ]);
  ctx.waitUntil(db.setSetting(`checkin_unanswered:${chatJid}`, '0').catch(() => {}));

  const userBeforeMsg = await db.getUser(chatJid);
  const isFirstEverMsg = (userBeforeMsg?.messages_count || 0) <= 1;
  const reactionsCfgRaw = await db.getSetting('reactions_enabled');
  if (reactionsCfgRaw !== 'off') {
    let reactEmoji = '';
    if (msg.voice || msg.audio) {
      reactEmoji = '🫡';
    } else if (isFirstEverMsg) {
      reactEmoji = '🤗';
    }
    if (reactEmoji) {
      ctx.waitUntil(reactToTgMessage(token, chatId, msg.message_id, reactEmoji));
    }
  }

  const rawCmd = (msg.text || '').trim().split(/\s+/)[0]?.split('@')[0]?.toLowerCase() || '';
  if (
    [
      '/start',
      '/lectures',
      '/playlists',
      '/materials',
      '/schedule',
      '/search',
      '/streak',
      '/project',
      '/smoking',
      '/feedback',
      '/group',
      '/limits',
      '/quota',
      '/model',
      '/models',
      '/ai',
      '/profile',
      '/me',
      '/memory',
      '/jobs',
      '/chats',
      '/newchat',
      '/clearchat',
      '/reset',
    ].includes(rawCmd)
  ) {
    const cmdArg = (msg.text || '').replace(/^\/\S+/, '').trim();
    ctx.waitUntil(db.logUiEvent(chatJid, 'cmd', rawCmd, cmdArg).catch(() => {}));
    if (rawCmd === '/start') {
      const [custom, user] = await Promise.all([db.getSetting('welcome_message'), db.getUser(chatJid)]);
      if (!user?.group_number) {
        await db.setSetting(`onboard_state:${chatJid}`, 'picking_group');
        await tgSendLongText(token, chatId, formatWelcomeOnboardingCard(custom), {
          parseMode: 'HTML',
          replyMarkup: {
            inline_keyboard: [[{ text: '👥 Choose Your Group (1–14)', callback_data: 'cb:grp:pick' }]],
          },
        });
      } else {
        await db.setSetting(`onboard_state:${chatJid}`, '');
        const view = await buildMainHomeView(db, chatJid, tz, msg.from.first_name || '', undefined, isOwner);
        await tgSendLongText(token, chatId, view.html, {
          parseMode: 'HTML',
          replyMarkup: view.keyboard,
        });
      }
    } else if (rawCmd === '/limits' || rawCmd === '/quota') {
      const view = await buildLimitsView(db, env, tz, false, chatJid, isOwner);
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
    } else if (rawCmd === '/model' || rawCmd === '/models' || rawCmd === '/ai') {
      const arg = (msg.text || '').replace(/^\/\S+\s*/i, '').trim().toLowerCase();
      if (rawCmd === '/ai' && (arg === 'on' || arg === 'off')) {
        await db.setSetting(`ai_mode:${chatJid}`, arg);
        if (arg === 'on') {
          const user = await db.getUser(chatJid);
          await tgSendLongText(token, chatId, formatAiModeWelcomeCard(user?.first_name || msg.from.first_name || ''), {
            parseMode: 'HTML',
            replyMarkup: aiModeWelcomeKeyboard(),
          });
        } else {
          await tgSendLongText(token, chatId, formatAiModeOffCard(), {
            parseMode: 'HTML',
            replyMarkup: aiModeOffKeyboard(),
          });
        }
        return;
      }
      if (!isOwner) {
        const view = await buildLimitsView(db, env, tz, false, chatJid, false);
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
        return;
      }
      if (arg === 'auto' || arg === 'clear') {
        await Promise.all([
          db.setSetting(`model_queue:${chatJid}`, '[]'),
          db.setSetting(`preferred_model:${chatJid}`, 'auto'),
        ]);
      }
      const mode: ModelViewMode =
        arg === 'history'
          ? 'history'
          : arg === '2' || arg === 'page2'
            ? 'picker2'
            : arg === 'pick' || arg === 'switch' || arg === 'list' || arg === 'queue' || arg === '1'
              ? 'picker1'
              : 'overview';
      const view = await buildModelStatusView(
        db,
        env,
        tz,
        chatJid,
        mode,
        arg === 'auto' || arg === 'clear' ? modelSelectionNotice('auto', {}, hasBackupGeminiKey(env)) : undefined
      );
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
    } else if (rawCmd === '/group') {
      const arg = (msg.text || '').replace(/^\/group\S*/i, '').trim();
      const cur = await db.getUserGroup(chatJid);
      if (!arg) {
        const header = cur
          ? `<b>👥 Active Group:</b> <code>Group ${cur}</code> <i>(pair: Groups ${getGroupPair(cur).join(' &amp; ')})</i>\n\nTap any button below to switch:`
          : `<b>👥 Choose Your Group (1–14)</b>\n\nTap your group below:`;
        await tgSendLongText(token, chatId, header, {
          parseMode: 'HTML',
          replyMarkup: groupPickerKeyboard(cur, cur ? 'cb:home' : undefined),
        });
      } else {
        const parsed = Number(arg.replace(/[^0-9]/g, ''));
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 14) {
          await tgSendLongText(token, chatId, 'Please pick a group (1–14) below:', {
            parseMode: 'HTML',
            replyMarkup: groupPickerKeyboard(cur, cur ? 'cb:home' : undefined),
          });
        } else {
          await Promise.all([db.setUserGroup(chatJid, parsed), db.setSetting(`onboard_state:${chatJid}`, '')]);
          const view = await buildMainHomeView(db, chatJid, tz, msg.from.first_name || '', `✅ Group ${parsed} saved`, isOwner);
          await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
        }
      }
    } else if (rawCmd === '/lectures') {
      const arg = (msg.text || '').replace(/^\/lectures?\S*/i, '').trim().toLowerCase();
      if (arg === 'missing' || arg === 'timetable') {
        const view = await buildLecturesView(db, arg === 'timetable' ? 'summary' : arg, false);
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
      } else {
        const modArg = arg === 'cvs' ? 'CVS' : arg === 'blood' ? 'BLOOD' : 'RS';
        const view = await buildDriveModuleView(db, modArg, tz, chatJid);
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
      }
    } else if (rawCmd === '/playlists') {
      const arg = (msg.text || '').replace(/^\/playlists?\S*/i, '').trim().toLowerCase();
      const modArg = arg === 'cvs' ? 'CVS' : 'RS';
      const view = await buildPlaylistsHubView(db, modArg);
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
    } else if (rawCmd === '/materials') {
      const view = await buildMaterialsHubView(db);
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
    } else if (rawCmd === '/schedule') {
      const arg = (msg.text || '').replace(/^\/schedule\S*/i, '').trim().toLowerCase();
      const mode =
        arg === 'week' || arg === 'weeks'
          ? arg
          : arg === 'tomorrow'
            ? 'd:1'
            : arg === 'yesterday'
              ? 'd:-1'
              : 'd:0';
      const view = await buildScheduleView(db, chatJid, tz, mode);
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
    } else if (rawCmd === '/search') {
      const query = (msg.text || '').replace(/^\/search\S*/i, '').trim();
      if (!query) {
        await db.setSetting(`pending_input:${chatJid}`, `search:${Date.now()}`);
        await tgSendLongText(token, chatId, formatSearchPromptCard(), {
          parseMode: 'HTML',
          replyMarkup: searchPromptKeyboard(),
        });
      } else {
        await db.setSetting(`pending_input:${chatJid}`, '');
        const res = await db.globalSearch(query);
        await tgSendLongText(token, chatId, formatGlobalSearchCard(query, res), {
          parseMode: 'HTML',
          replyMarkup: globalSearchKeyboard(res),
        });
      }
    } else if (rawCmd === '/streak') {
      const view = await buildHabitHubView(db, chatJid, tz, msg.from.first_name || '');
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
    } else if (rawCmd === '/project' || rawCmd === '/smoking') {
      await tgSendLongText(token, chatId, formatSmokingProjectHubCard(), {
        parseMode: 'HTML',
        replyMarkup: smokingProjectHubKeyboard(),
      });
    } else if (rawCmd === '/feedback') {
      const fbText = (msg.text || '').replace(/^\/feedback\S*/i, '').trim();
      if (!fbText) {
        await db.setSetting(`pending_input:${chatJid}`, `feedback:${Date.now()}`);
        await tgSendLongText(token, chatId, formatFeedbackPromptCard(), {
          parseMode: 'HTML',
          replyMarkup: feedbackPromptKeyboard(),
        });
      } else {
        await db.setSetting(`pending_input:${chatJid}`, '');
        await sendStudentFeedbackToAdmin(
          db,
          env,
          chatJid,
          msg.from.first_name || '',
          msg.from.username || '',
          fbText
        );
        await tgSendLongText(token, chatId, formatFeedbackSentCard(), {
          parseMode: 'HTML',
          replyMarkup: { inline_keyboard: [[{ text: '🏠 Home', callback_data: 'cb:home' }]] },
        });
      }
    } else if (rawCmd === '/profile' || rawCmd === '/me') {
      const view = await buildProfileHomeView(db, chatJid, msg.from.first_name || '', undefined, isOwner, tz);
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
    } else if (rawCmd === '/memory') {
      const [facts, callbacks] = await Promise.all([db.listFacts(30, chatJid), db.listCallbacks(true, chatJid)]);
      await tgSendLongText(token, chatId, formatProfileMemoryCard(facts, callbacks), {
        parseMode: 'HTML',
        replyMarkup: profileMemoryKeyboard(facts, callbacks),
      });
    } else if (rawCmd === '/jobs') {
      const jobs = await db.listJobs(true, chatJid);
      await tgSendLongText(token, chatId, formatProfileJobsCard(jobs), {
        parseMode: 'HTML',
        replyMarkup: profileJobsKeyboard(jobs),
      });
    } else if (rawCmd === '/chats') {
      const arg = (msg.text || '').replace(/^\/\S+\s*/i, '').trim();
      if (/^rename\s+/i.test(arg)) {
        const newName = arg.replace(/^rename\s+/i, '').trim();
        const active = await db.ensureActiveThread(chatJid);
        const ok = await db.renameChatThread(chatJid, active.id, newName);
        await tgSendLongText(
          token,
          chatId,
          ok ? `✏️ Renamed active chat to: <b>${escapeHtml(newName)}</b>` : '⚠️ Provide a chat name, e.g. <code>/chats rename Week 12 Prep</code>.',
          { parseMode: 'HTML' }
        );
      } else {
        const view = await buildChatsView(db, chatJid);
        await tgSendLongText(token, chatId, view.html, {
          parseMode: 'HTML',
          replyMarkup: view.keyboard,
        });
      }
    } else if (rawCmd === '/newchat' || rawCmd === '/clearchat') {
      const customTitle = (msg.text || '').replace(/^\/\S+\s*/i, '').trim() || undefined;
      const [res, facts, jobs, rules] = await Promise.all([
        db.startNewChatThread(chatJid, customTitle),
        db.listFacts(100, chatJid),
        db.listJobs(true, chatJid),
        db.listRules(true),
      ]);
      const lines = [
        `✨ <b>Fresh Chat Started</b>`,
        '',
        `📦 Archived <code>${res.archivedCount}</code> messages safely (switch back anytime via /chats)`,
        `✅ Kept: <b>${facts.length}</b> memories · <b>${jobs.length}</b> daily reminders · <b>${rules.length}</b> rules · your Group/AUC profile`,
        '',
        `<i>You can tap <b>Clear History</b> in Telegram now, or switch back to any old chat below.</i>`,
      ];
      await tgSendLongText(token, chatId, lines.join('\n'), {
        parseMode: 'HTML',
        replyMarkup: {
          inline_keyboard: [
            [
              { text: '💬 Switch Chats', callback_data: 'cb:chat:list' },
              { text: '🏠 Home', callback_data: 'cb:home' },
            ],
          ],
        },
      });
    } else if (rawCmd === '/reset') {
      await tgSendLongText(token, chatId, formatProfileResetConfirmCard(), {
        parseMode: 'HTML',
        replyMarkup: profileResetConfirmKeyboard(),
      });
    }
    return;
  }

  // Interactive voice/text name capture during first-time onboarding
  const onbState = await db.getSetting(`onboard_state:${chatJid}`);
  if (onbState === 'awaiting_name') {
    await db.setSetting(`onboard_state:${chatJid}`, '');
    if (msg.voice || msg.audio) {
      let spokenText = '';
      try {
        const dl = await tgDownloadFile(token, (msg.voice || msg.audio)!.file_id);
        const ext = dl.filePath.split('.').pop() || 'ogg';
        const stt = await transcribeAudioEdge(dl.bytes, ext, env);
        await db.incrementUsage(dayKey, 'voice_stt');
        spokenText = (stt.text || '').trim();
      } catch {
        spokenText = '';
      }
      const mName =
        spokenText.match(/(?:my name is|i'?m|i am|this is|اسمي|انا)\s+([^\n,.!?،؛]{2,28})/i)?.[1]?.trim() ||
        msg.from.first_name ||
        '';
      if (mName) {
        await Promise.all([
          db.setUserFirstName(chatJid, mName),
          db.upsertFact('identity', `User prefers to be called ${mName}`, 0.95, chatJid),
        ]);
      }
      if (await checkAndCountStudentLimits(db, token, chatId, chatJid, dayKey, isOwner, true)) {
        const router = new EdgeModelRouter(env);
        const introPrompt = `[Onboarding Voice Greeting] The user introduced themselves by voice ("${spokenText || `Hello, I am ${mName}`}"). Send ONE warm, friendly short voice note via send_voice_note welcoming ${mName || 'them'} to NASU AI for the RS module, and let them know you're ready to help anytime. Reply ONLY via the voice note (do not send duplicate text).`;
        await runStudentAgentTurn(chatJid, chatId, introPrompt, [], 'voice', false, db, router, env, ctx, msg.message_id, null, spokenText || '');
      }
      const view = await buildMainHomeView(db, chatJid, tz, mName || msg.from.first_name || '', `Welcome${mName ? `, ${mName}` : ''}!`, isOwner);
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
      return;
    }
    const plainName = (msg.text || '').trim();
    if (!msg.photo?.length && !msg.document && plainName && !plainName.startsWith('/') && plainName.length <= 40) {
      const explicitName = plainName
        .match(/(?:my name is|i'?m|i am|اسمي|انا)\s+([^\n,.!?،؛]{2,28})/i)?.[1]
        ?.trim();
      const looksLikeQuestionOrQuery =
        /[?؟]|(?:\b(?:sgd|pdf|lecture|lectures|physio|physiology|anat|anatomy|micro|patho|bio|biochem|pharma|histo|exam|schedule|include|which|what|how|why|where|when|send|help|quiz|mcq|week|formative)\b|محاضر|جدول|امتحان|شرح|ابعت|أبعت|فين|ايه|إيه)/i.test(
          plainName
        );
      if (explicitName || (!looksLikeQuestionOrQuery && plainName.length <= 28 && plainName.split(/\s+/).length <= 3)) {
        const mName = explicitName || plainName;
        await Promise.all([
          db.setUserFirstName(chatJid, mName),
          db.upsertFact('identity', `User prefers to be called ${mName}`, 0.95, chatJid),
        ]);
        const view = await buildMainHomeView(db, chatJid, tz, mName, `Welcome, ${mName}!`, isOwner);
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
        return;
      }
    }
  }

  // Zero-AI bare-word shortcuts (works even if AI Mode is OFF)
  if (!msg.voice && !msg.audio && !msg.photo?.length && !msg.document && msg.text && !msg.text.trim().startsWith('/')) {
    const bare = msg.text.trim().toLowerCase().replace(/[!?.؟\s]+$/g, '');
    if (['schedule', 'الجدول', 'جدول', 'جدولي'].includes(bare)) {
      const view = await buildScheduleView(db, chatJid, tz, 'd:0');
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
      return;
    }
    if (['lectures', 'محاضرات', 'المحاضرات'].includes(bare)) {
      const view = await buildDriveModuleView(db, 'RS', tz, chatJid);
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
      return;
    }
    if (['streak', 'quiz', 'ستريك', 'كويز'].includes(bare)) {
      const view = await buildHabitHubView(db, chatJid, tz, msg.from.first_name || '');
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
      return;
    }
    if (['home', 'menu', 'القائمة', 'قائمة'].includes(bare)) {
      const view = await buildMainHomeView(db, chatJid, tz, msg.from.first_name || '', undefined, isOwner);
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
      return;
    }
  }

  // Zero-AI interactive input capture (search / feedback with 10-min TTL)
  const pendingInput = await db.getSetting(`pending_input:${chatJid}`);
  if (pendingInput && !msg.voice && !msg.audio && !msg.photo?.length && !msg.document) {
    const [pKind, pTsStr] = pendingInput.split(':');
    const pTs = Number(pTsStr || 0);
    if (pTs > 0 && Date.now() - pTs > 10 * 60_000) {
      await db.setSetting(`pending_input:${chatJid}`, '');
    } else {
      const plainInput = (msg.text || '').trim();
      if (plainInput && !plainInput.startsWith('/')) {
        await db.setSetting(`pending_input:${chatJid}`, '');
        if (pKind === 'search') {
          const res = await db.globalSearch(plainInput);
          await tgSendLongText(token, chatId, formatGlobalSearchCard(plainInput, res), {
            parseMode: 'HTML',
            replyMarkup: globalSearchKeyboard(res),
          });
          return;
        }
        if (pKind === 'feedback') {
          await sendStudentFeedbackToAdmin(
            db,
            env,
            chatJid,
            msg.from.first_name || '',
            msg.from.username || '',
            plainInput
          );
          await tgSendLongText(token, chatId, formatFeedbackSentCard(), {
            parseMode: 'HTML',
            replyMarkup: { inline_keyboard: [[{ text: '🏠 Home', callback_data: 'cb:home' }]] },
          });
          return;
        }
      }
    }
  }

  if (!(await isAiModeOn(db, chatJid))) {
    const hintKey = `ai_off_hint:${chatJid}`;
    const lastHint = Number((await db.getSetting(hintKey)) || 0);
    if (!lastHint || Date.now() - lastHint > 10 * 60_000) {
      await db.setSetting(hintKey, String(Date.now()));
      await tgSendLongText(
        token,
        chatId,
        `⚪ <b>AI Chat is OFF</b> — tap below to turn AI chat back ON or open the Home menu:`,
        {
          parseMode: 'HTML',
          replyMarkup: {
            inline_keyboard: [
              [
                { text: '🟢 Turn AI Mode ON', callback_data: 'cb:ai:on' },
                { text: '🏠 Home', callback_data: 'cb:home' },
              ],
            ],
          },
        }
      );
    }
    return;
  }

  const rawUserText = (msg.text || msg.caption || '').trim();
  let text = rawUserText;
  let spokenTranscript = '';
  const quote = (msg.reply_to_message?.text || msg.reply_to_message?.caption || '').trim();
  if (quote) text = `[Replying to: "${quote.slice(0, 400)}"]\n${text}`.trim();

  const mediaParts: MediaPart[] = [];
  let mediaLabel = 'text';

  if (msg.voice || msg.audio) {
    mediaLabel = msg.voice ? 'voice' : 'audio';
    try {
      const dl = await tgDownloadFile(token, (msg.voice || msg.audio)!.file_id);
      const ext = dl.filePath.split('.').pop() || 'ogg';
      const stt = await transcribeAudioEdge(dl.bytes, ext, env);
      await db.incrementUsage(dayKey, 'voice_stt');
      spokenTranscript = (stt.text || '').trim();
      text = `[User voice note (${stt.engine})]: "${stt.text}"${text ? `\n${text}` : ''}`;
    } catch (err) {
      await db.addChatLog({
        chat_jid: chatJid,
        bot_kind: 'main',
        user_text: '[voice_note]',
        assistant_text: '',
        provider: 'stt',
        model: '',
        fallback_chain: '[]',
        tool_calls_json: '[]',
        latency_ms: 0,
        had_error: 1,
        error_detail: err instanceof Error ? err.message : String(err),
      });
    }
    if (!spokenTranscript && !rawUserText) {
      await tgSendLongText(
        token,
        chatId,
        `🎙 <b>Couldn't hear that voice note clearly.</b>\n\nPlease resend it or type your message!`,
        { parseMode: 'HTML' }
      );
      return;
    }
  }

  if (msg.photo?.length) {
    mediaLabel = 'image';
    try {
      const dl = await tgDownloadFile(token, msg.photo[msg.photo.length - 1].file_id);
      mediaParts.push({ mimeType: 'image/jpeg', base64: uint8ToBase64(dl.bytes) });
      if (!text) text = 'User sent this image.';
    } catch {
      // ignore
    }
  }

  if (msg.document) {
    mediaLabel = 'document';
    const fname = msg.document.file_name || 'file';
    const mime = msg.document.mime_type || '';
    try {
      const dl = await tgDownloadFile(token, msg.document.file_id);
      await db.incrementUsage(dayKey, 'files_pdf');
      if (mime.startsWith('text/') || /\.(txt|md|json|csv|html)$/i.test(fname)) {
        const snippet = new TextDecoder().decode(dl.bytes).slice(0, 8000);
        text = `${text}\n[File "${fname}"]:\n${snippet}`.trim();
      } else if ((mime === 'application/pdf' || fname.toLowerCase().endsWith('.pdf')) && dl.bytes.length <= 4 * 1024 * 1024) {
        mediaParts.push({ mimeType: 'application/pdf', base64: uint8ToBase64(dl.bytes) });
        if (!text) text = `User sent PDF "${fname}". Read and help them.`;
      } else if (mime === 'application/pdf' || fname.toLowerCase().endsWith('.pdf')) {
        text = `${text}\n[Note: User attached large PDF "${fname}" (${(dl.bytes.length / (1024 * 1024)).toFixed(1)} MB), which exceeds the 4 MB direct edge PDF limit. If this filename matches an RS module lecture, call read_lecture_content immediately to read the indexed slides from D1 instead of guessing.]`.trim();
      }
    } catch {
      // ignore
    }
  }

  const directMedia = extractTgMediaRef(msg);
  const replyMedia = extractTgMediaRef(msg.reply_to_message);
  const attachedMedia = directMedia || replyMedia;
  if (attachedMedia) {
    await db.setSetting(`last_media:${chatJid}`, JSON.stringify(attachedMedia));
  }
  if (msg.video || msg.video_note || msg.animation) {
    mediaLabel = msg.video ? 'video' : msg.video_note ? 'video_note' : 'animation';
    if (!text) text = `User sent a ${mediaLabel}.`;
  }

  if (!text && !mediaParts.length && !attachedMedia) return;
  const isVoiceIncoming = Boolean(msg.voice || msg.audio);
  if (!(await checkAndCountStudentLimits(db, token, chatId, chatJid, dayKey, isOwner, isVoiceIncoming))) return;
  const router = new EdgeModelRouter(env);
  const langHintText = msg.voice || msg.audio ? spokenTranscript : rawUserText;
  await runStudentAgentTurn(chatJid, chatId, text, mediaParts, mediaLabel, false, db, router, env, ctx, msg.message_id, attachedMedia, langHintText);
}

function parseBannedList(raw: string | null): Array<{ chat_jid: string; reason: string }> {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((x) =>
        typeof x === 'string'
          ? { chat_jid: x.trim(), reason: '' }
          : { chat_jid: String(x?.chat_jid || '').trim(), reason: String(x?.reason || '').trim() }
      )
      .filter((x) => x.chat_jid);
  } catch {
    return [];
  }
}

function isBannedJid(raw: string | null, chatJid: string): boolean {
  return parseBannedList(raw).some((b) => b.chat_jid === chatJid);
}

async function readBotControlConfig(db: D1NasuDatabase): Promise<BotControlConfig> {
  const [
    accessMode,
    maintenanceMode,
    maintenanceMsg,
    reactionsEnabled,
    voiceEnabled,
    uploadAlertsRaw,
    adminAlertsRaw,
    scheduleTimeFmt,
    scheduleItemSpacing,
    dailyLimit,
    globalTemp,
    globalQueueRaw,
    promptAddon,
    bannedRaw,
  ] = await Promise.all([
    db.getSetting('access_mode'),
    db.getSetting('maintenance_mode'),
    db.getSetting('maintenance_message'),
    db.getSetting('reactions_enabled'),
    db.getSetting('voice_enabled'),
    db.getSetting('upload_alerts_enabled'),
    db.getSetting('admin_proactive_alerts'),
    db.getSetting('schedule_time_format'),
    db.getSetting('schedule_item_spacing'),
    db.getSetting('daily_msg_limit_per_user'),
    db.getSetting('global_temperature'),
    db.getSetting('global_default_queue'),
    db.getSetting('system_prompt_addon'),
    db.getSetting('banned_users'),
  ]);
  const parsedTemp = Number(globalTemp);
  const temp = Number.isFinite(parsedTemp) && parsedTemp >= 0.1 && parsedTemp <= 1.2 ? parsedTemp : 0.45;
  return {
    accessMode: accessMode || 'owner_only',
    maintenanceMode: maintenanceMode === 'on',
    maintenanceMessage: maintenanceMsg || '',
    reactionsEnabled: reactionsEnabled !== 'off',
    voiceEnabled: voiceEnabled !== 'off',
    uploadAlertsEnabled: uploadAlertsRaw !== 'off',
    adminAlertsEnabled: adminAlertsRaw !== 'off',
    scheduleTimeFormat: scheduleTimeFmt === '24h' ? '24h' : '12h',
    scheduleItemSpacing: scheduleItemSpacing === 'compact' ? 'compact' : 'spaced',
    dailyMsgLimit: Math.max(0, Math.trunc(Number(dailyLimit || 0) || 0)),
    globalTemperature: temp,
    globalDefaultQueue: parseModelQueue(globalQueueRaw),
    systemPromptAddon: promptAddon || '',
    bannedCount: parseBannedList(bannedRaw).length,
  };
}

export function formatAdminEmptyReplyFallback(usedTools: string[], isArabic: boolean): string {
  const uniqueTools = Array.from(new Set(usedTools));
  if (!uniqueTools.length) {
    return isArabic ? 'لم يصل رد واضح، جرب تبعت تاني' : 'No clear response came back, please try again';
  }
  const codeReadTools = new Set(['admin_search_code', 'admin_read_code_file', 'admin_list_code_files', 'admin_get_deploy_status']);
  const dataReadTools = new Set([
    'admin_get_bot_config', 'admin_list_users', 'admin_read_user_chat', 'admin_search_all_chats',
    'admin_search_lectures', 'admin_query_db', 'admin_get_chat_logs', 'admin_get_stats',
    'admin_audit_system', 'admin_list_broadcasts', 'admin_get_broadcast_acks', 'admin_list_schedule',
    'admin_get_habit_analytics', 'admin_get_ui_activity', 'admin_get_daily_summary', 'admin_run_checkup',
  ]);
  const usedCodeRead = uniqueTools.some((t) => codeReadTools.has(t));
  const onlyReadOnly = uniqueTools.every((t) => codeReadTools.has(t) || dataReadTools.has(t));
  const joined = uniqueTools.join(isArabic ? '، ' : ', ');
  if (onlyReadOnly) {
    if (usedCodeRead) {
      return isArabic
        ? `قرأت الكود (${joined}) لكن الوقت/الخطوات خلصت قبل تطبيق التعديل. ابعت تاني أو حدد الملف مباشرة`
        : `Read code (${joined}) but ran out of steps/time before finishing the edit. Send again or name the target file`;
    }
    return isArabic
      ? `راجعت البيانات (${joined}) لكن الوقت/الخطوات خلصت قبل صياغة الرد النهائي. ابعت تاني وهرد فوراً`
      : `Queried data (${joined}) but ran out of steps/time before summarizing. Try again for the final summary`;
  }
  return isArabic ? `تم تنفيذ: ${joined}` : `Executed: ${joined}`;
}

export function normalizeDriveDedupTitle(subject: string, title: string): string {
  const subj = String(subject || '').toLowerCase().trim();
  const tit = String(title || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
  return `${subj}::${tit}`;
}

export function isAdminStaleOrStallReply(userText: string, reply: string, usedTools: string[]): boolean {
  if (usedTools.length > 0) return false;
  const u = String(userText || '').trim();
  const a = String(reply || '').trim();
  // Catch unbacked mutation / send / queue-state claims even after short approvals like "Ok"
  if (
    /\b(?:sent (?:successfully|the (?:dm|message)|to \d+)|broadcast started|direct message.*sent|all announcements blocked|announcements? (?:are |have been )?blocked|blocked until|cancelled|canceled|disabled|enabled|turned off|turned on|updated|deleted|removed|muted|unmuted|no pending broadcasts|no scheduled broadcasts|no active broadcasts)\b|تم\s*(?:إرسال|بعت|إلغاء|إيقاف|تعطيل|تفعيل|تعديل|حذف|تحديث|حظر)|مفيش\s*(?:إعلانات|برودكاست)/i.test(
      a
    )
  ) {
    return true;
  }
  if (/^(الو+|ألو+|الوو+|hi+|hey+|hello|test|تست|ok|okay|تمام|yes|no|thanks|شكرا|شكراً)[!.؟?\s]*$/i.test(u)) {
    return false;
  }
  if (
    /\b(?:rest\??|how many|sent\??|who saw|opened|got it|scheduled|broadcast|auc|group\s*\d*|cancel|delete|audit|errors?|logs?|stats?|top users|search|find|check|sync|status|jobs?|mcqs?|roster|videos?)\b|كام|مين|الباقي|جدول|إعلان|اعلان|الغي|إلغاء|ابعت|أخطاء|دور/i.test(
      u
    ) &&
    /\d|pending|not found|no |none|couldn'?t|checking|let me|ثواني|مش موجود|مفيش|باقي/i.test(a)
  ) {
    return true;
  }
  if (/\b(?:let me check|checking|i'?ll check|still pending|not found|couldn'?t find)\b|ثواني|لحظة|جاري|هشوفلك/i.test(a)) {
    return true;
  }
  return false;
}

export function sanitizeAdminReply(raw: string): string {
  let s = stripStrayForeignScript(sanitizeLeakedToolJson(raw));
  // Strip accidental trailing duplicated integer glued to closing paren/punctuation (e.g. "out of 140 total)20" -> "out of 140 total)")
  s = s.replace(/([)\]])\s*(\d{1,4})\s*$/g, (full, closer: string, digits: string) => {
    const body = s.slice(0, -full.length);
    return new RegExp(`\\b${digits}\\b`).test(body) ? closer : full;
  });
  return s.trim();
}

export function selectAdminTools(userText: string, hasUpload: boolean, recentHistoryText = ''): ToolDefinition[] {
  const txt = userText.trim();
  if (
    !hasUpload &&
    /^(الو+|ألو+|الوو+|hi+|hey+|hello|test|تست|ازيك|إزيك|عامل ايه|تمام|ok|okay|ping|موجود|انت هنا)[!.؟?\s]*$/i.test(txt)
  ) {
    return [];
  }

  const combined = `${txt}\n${recentHistoryText}`;
  const base = [
    'admin_list_users',
    'admin_read_user_chat',
    'admin_search_all_chats',
    'admin_send_direct_message',
    'admin_broadcast',
    'admin_schedule_broadcast',
    'admin_list_broadcasts',
    'admin_get_broadcast_acks',
    'admin_cancel_broadcast',
    'admin_sync_drive',
    'admin_list_schedule',
    'admin_query_db',
    'admin_get_stats',
    'admin_get_daily_summary',
    'admin_run_checkup',
    'admin_audit_system',
    'admin_get_bot_config',
    'admin_set_bot_config',
    'admin_get_chat_logs',
  ];
  const extras: string[] = [];

  if (/code|github|file|edit|button|typing|fix|bug|deploy|commit|worker|tag|default|\.ts|كود|ملف|صلح|تصليح|تعديل|تحديث|مشكلة|مشكله|تقطيع|زر|زرار|نشر|بوت/i.test(combined)) {
    extras.push('admin_search_code', 'admin_read_code_file', 'admin_edit_code_file', 'admin_get_deploy_status', 'admin_list_code_files', 'admin_create_or_update_code_file');
  }
  if (/schedule|timetable|exam|class|group|rule|auc|today|tomorrow|yesterday|job|cron|reminder|duplicate|جدول|مواعيد|امتحان|قاعدة|قواعد|سكشن|مجموعة|خميس|أحد|اتنين|ثلاث|أربع|امبارح|بكرة|بكره|النهاردة|النهارده|تذكير|كرون/i.test(combined)) {
    extras.push(
      'admin_update_schedule_entry',
      'admin_add_schedule_entry',
      'admin_delete_schedule_entry',
      'admin_bulk_replace_schedule',
      'admin_manage_scheduled_jobs',
      'admin_list_bot_rules',
      'admin_update_bot_rule',
      'admin_add_bot_rule',
      'admin_delete_bot_rule'
    );
  }
  if (hasUpload || /lecture|pdf|slide|textbook|playlist|youtube|notes|drive|mcq|quiz|poll|question|material|channel|link|t\.me|video|upload|alert|silent|permission|block|stop|announce|broadcast|histo|histology|files?|محاضرة|محاضرات|سلايد|كتاب|بلايليست|شيت|مذكرة|ارفع|درايف|سؤال|أسئلة|امتحان|لينك|ماتريال|فيديو|ملفات|اعلان|إعلان|هيستو|موافقة|اذن|صامت/i.test(combined)) {
    extras.push(
      'admin_index_lecture',
      'admin_list_lectures',
      'admin_delete_lecture',
      'admin_search_lectures',
      'admin_add_playlist',
      'admin_list_playlists',
      'admin_delete_playlist',
      'admin_manage_drive_files',
      'admin_manage_mcqs',
      'admin_manage_extra_materials',
      'admin_manage_lecture_videos'
    );
  }
  if (hasUpload || /user|student|chat|fact|memory|ban|unban|mute|queue|model|dm|message|limit|voice|audio|photo|media|send|habit|streak|ui|tap|click|command|seen|open|export|transcript|auc|dnd|snooze|quota|roster|groups?|طالب|مستخدم|شخص|حساب|شات|محادثة|بان|حظر|رسالة|موديل|موديلز|ذاكرة|ابعت|بعت|فويس|صوت|ستريك|زرار|اوامر|تصدير|كتم/i.test(combined)) {
    extras.push(
      'admin_set_user_group',
      'admin_set_user_auc_day',
      'admin_set_user_dnd_or_mute',
      'admin_bulk_group_lookup',
      'admin_export_user_transcript',
      'admin_set_user_model_queue',
      'admin_manage_user_facts',
      'admin_ban_user',
      'admin_reset_user_group',
      'admin_delete_user',
      'admin_send_media_dm',
      'admin_get_habit_analytics',
      'admin_get_ui_activity'
    );
  }
  if (/announce|broadcast|schedule|send|9am|9 am|rest|cancel|preview|poll|weather|agenda|إعلان|اعلان|بث|رسالة جماعية|مجدول|الغاء|الغي|معاينة/i.test(combined)) {
    extras.push('admin_post_announcement', 'admin_list_announcements', 'admin_delete_announcement', 'admin_preview_cron_card');
  }
  if (/sql|query|db|write|update|insert|delete|reset|counter|setting|audit|error|log|استعلام|قاعدة|عداد|تصفير|تدقيق|اخطاء/i.test(combined)) {
    extras.push('admin_exec_db_write', 'admin_reset_daily_counters', 'admin_set_setting', 'admin_manage_scheduled_jobs', 'admin_manage_drive_files', 'admin_manage_mcqs');
  }

  const ordered = Array.from(new Set([...base, ...extras])).slice(0, 42);
  const allowed = new Set(ordered);
  return ADMIN_TOOLS.filter((t) => allowed.has(t.name));
}

async function runAdminCheckupReport(
  db: D1NasuDatabase,
  env: Env,
  dayKey: string,
  scheduled = false
) {
  const rep = await db.getMidnightCheckupReport(dayKey);
  let aiTriage = '';
  if (rep.totalIssues > 0) {
    const keys = [env.GEMINI_API_KEY, env.GEMINI_API_KEY_BACKUP].filter((k): k is string => Boolean(k?.trim()));
    if (keys.length) {
      const compactIssues = JSON.stringify({
        errors: rep.errors,
        complaints: rep.studentComplaints,
        timeouts: rep.emptyOrTimeoutReplies,
        slow: rep.slowTurns,
        failedBcasts: rep.failedBroadcasts,
        badNames: rep.badUserNames,
        lowMcqs: rep.lowAccuracyMcqs,
        stuckPdfs: rep.stuckIndexPdfs,
      }).slice(0, 1500);
      const prompt = `NASU AI daily checkup anomalies (24h). Reply in 2-4 ultra-terse plain-text bullet fixes (max 600 chars total, zero fluff, no markdown tables):\n${compactIssues}`;
      outer: for (const model of ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']) {
        for (const key of keys) {
          try {
            const gRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  contents: [{ role: 'user', parts: [{ text: prompt }] }],
                  generationConfig: { temperature: 0.2, maxOutputTokens: 320 },
                }),
                signal: AbortSignal.timeout(12_000),
              }
            );
            if (!gRes.ok) continue;
            const gJson = (await gRes.json()) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            };
            const txt = gJson?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim() || '';
            if (txt) {
              aiTriage = txt;
              break outer;
            }
          } catch {
            // try next key/model
          }
        }
      }
    }
  }
  return {
    rep,
    html: formatAdminCheckupCard(rep, aiTriage, scheduled),
    keyboard: adminCheckupKeyboard(rep.studentComplaints[0]?.chat_jid),
  };
}

async function renderAdminPanel(db: D1NasuDatabase, tz: string, notice?: string) {
  const dayKey = cairoDateStr(0, tz);
  const [snap, usage, curWeek, activeSnap] = await Promise.all([
    db.getAdminDashboardSnapshot(),
    db.getDailyUsage(dayKey),
    resolveCurrentRsWeek(db, tz),
    db.getAdminActiveSnapshot(dayKey),
  ]);
  return {
    html: formatAdminPanelCard(snap, dayKey, usage, curWeek?.num ?? 11, notice, {
      activeToday: activeSnap.activeToday,
      active7d: activeSnap.active7d,
    }),
    keyboard: adminPanelKeyboard(snap.runtime.accessMode),
  };
}

async function renderAdminDriveHub(db: D1NasuDatabase, tz: string, notice?: string) {
  const [snap, curWeek] = await Promise.all([db.getAdminDashboardSnapshot(), resolveCurrentRsWeek(db, tz)]);
  const wkNum = curWeek?.num ?? 11;
  return {
    html: formatAdminDriveHubCard(snap, wkNum, notice),
    keyboard: adminDriveHubKeyboard(wkNum, snap.sync.syncQueueLeft),
  };
}

function formatAdminDriveSyncCard(res: DriveSyncResult): string {
  const header = res.completed
    ? `✅ <b>Google Drive Sync Complete</b> · <code>${escapeHtml(res.targetLabel)}</code>`
    : `⏳ <b>Google Drive Sync In Progress</b> · <code>${escapeHtml(res.targetLabel)}</code>`;

  const lines = [
    header,
    '',
    `• Scanned folders: <code>${res.fetchesUsed}</code>${!res.completed ? ` <i>(${res.remainingFolders} remaining)</i>` : ''}`,
    `• Files verified in scope: <code>${res.totalSynced}</code>`,
    `• Newly added: <code>${res.addedFiles.length}</code>`,
    ...(res.updatedFiles > 0 ? [`• Reclassified / updated: <code>${res.updatedFiles}</code>`] : []),
    `• Removed deleted: <code>${res.removedFiles}</code>`,
    ...(res.retiredPlaceholders > 0 ? [`• Upgraded video placeholders: <code>${res.retiredPlaceholders}</code>`] : []),
    ...(res.errors > 0 ? [`• Warnings: <code>${res.errors}</code>`] : []),
  ];

  if (res.addedFiles.length > 0) {
    lines.push('', '<b>New files:</b>');
    for (const f of res.addedFiles.slice(0, 12)) {
      const wkBit = f.week_num > 0 ? ` (W${f.week_num})` : '';
      const kBadge = `[${escapeHtml((f.kind || 'lecture').toUpperCase())}]`;
      lines.push(
        `• <b>${escapeHtml(f.subject)}</b>${wkBit} <code>${kBadge}</code>: <a href="${escapeHtml(f.drive_url)}">${escapeHtml(f.title)}</a>`
      );
    }
    if (res.addedFiles.length > 12) {
      lines.push(`<i>...and ${res.addedFiles.length - 12} more.</i>`);
    }
  }

  lines.push('', `<i>Tap any week below for an instant ~2s sync, or return to Drive Hub.</i>`);
  return lines.join('\n');
}

async function renderAdminScheduleHub(db: D1NasuDatabase, tz: string, modeKey = 'cur') {
  const [curWeek, schedSpRaw] = await Promise.all([
    resolveCurrentRsWeek(db, tz),
    db.getSetting('schedule_item_spacing'),
  ]);
  const curWkNum = curWeek?.num ?? 11;
  const spacing: 'spaced' | 'compact' = schedSpRaw === 'compact' ? 'compact' : 'spaced';

  let activeKey = modeKey;
  let title = '';
  let entries: ScheduleEntry[] = [];

  if (modeKey === 'cur') {
    activeKey = `w:${curWkNum}`;
    title = `RS · Week ${curWkNum} Timetable`;
    entries = await db.listSchedule({ week: `Week ${curWkNum}` });
  } else if (modeKey === 'today') {
    const dStr = cairoDateStr(0, tz);
    title = `RS · Today (${dStr})`;
    entries = await db.listSchedule({ date: dStr });
  } else if (modeKey === 'tmw') {
    const dStr = cairoDateStr(1, tz);
    title = `RS · Tomorrow (${dStr})`;
    entries = await db.listSchedule({ date: dStr });
  } else if (modeKey === 'finals') {
    title = 'RS · Final Exams';
    const all = await db.listSchedule();
    entries = all.filter((e) => /final|exam/i.test(e.week_label || '') || e.session_type === 'exam');
  } else if (modeKey.startsWith('w:')) {
    const wk = Number(modeKey.slice(2)) || curWkNum;
    activeKey = `w:${wk}`;
    title = `RS · Week ${wk} Timetable`;
    entries = await db.listSchedule({ week: `Week ${wk}` });
  } else {
    activeKey = `w:${curWkNum}`;
    title = `RS · Week ${curWkNum} Timetable`;
    entries = await db.listSchedule({ week: `Week ${curWkNum}` });
  }

  return {
    html: formatScheduleCard(entries, null, title, { timeFormat: '12h', itemSpacing: spacing }),
    keyboard: adminScheduleKeyboard(activeKey, curWkNum),
  };
}

const VALID_ADMIN_SORTS = new Set<AdminUserSort>(['seen', 'msgs', 'stk', 'std', 'new', 'az']);

function parseAdminSortKey(raw?: string): AdminUserSort {
  const s = (raw || '').trim().toLowerCase() as AdminUserSort;
  return VALID_ADMIN_SORTS.has(s) ? s : 'seen';
}

async function renderAdminUsersView(
  db: D1NasuDatabase,
  ownerJid: string | undefined,
  modeSpec = 'act:seen:0',
  notice?: string
) {
  const parts = (modeSpec || 'act:seen:0').trim().split(':');
  const head = (parts[0] || 'act').toLowerCase();

  if (head === 'grp_pick' || head === 'grp') {
    const sortKey = parseAdminSortKey(parts[1]);
    return {
      html: `<b>🔢 Filter Students by Group</b>\n\n<i>Tap any group below to inspect its students silently (Sort: ${escapeHtml(adminSortLabel(sortKey))}):</i>`,
      keyboard: adminUsersGroupPickerKeyboard(sortKey),
    };
  }
  if (head === 'flt') {
    const sortKey = parseAdminSortKey(parts[1]);
    return {
      html: `<b>🎛 Filter Students</b>\n\n<i>Choose a smart segment to view silently (Sort: ${escapeHtml(adminSortLabel(sortKey))}):</i>`,
      keyboard: adminUsersFilterPickerKeyboard('act', sortKey),
    };
  }
  if (head === 'srt') {
    const filterKey = (parts[1] || 'act').toLowerCase();
    return {
      html: `<b>↕️ Sort Students</b>\n\n<i>Choose how to order <b>${escapeHtml(adminFilterLabel(filterKey))}</b>:</i>`,
      keyboard: adminUsersSortPickerKeyboard(filterKey, 'seen'),
    };
  }

  let filterKey = 'act';
  let sortKey: AdminUserSort = 'seen';
  let page = 0;

  if (head === 'g' && parts.length >= 2) {
    const grpNum = Number(parts[1] || 0) || 1;
    filterKey = `g${grpNum}`;
    page = Math.max(0, Number(parts[2] || 0) || 0);
  } else if (parts.length >= 3 && VALID_ADMIN_SORTS.has(parts[1] as AdminUserSort)) {
    filterKey = head === 'active' ? 'act' : head;
    sortKey = parseAdminSortKey(parts[1]);
    page = Math.max(0, Number(parts[2] || 0) || 0);
  } else if (head === 'active' || head === 'act' || head === 'bot' || head === 'all' || head === '24h' || head === '7d' || head === 'dorm' || head === 'stk' || head === 'std' || head === 'hi' || head === 'un' || /^g\d{1,2}$/.test(head)) {
    filterKey = head === 'active' ? 'act' : head;
    page = Math.max(0, Number(parts[1] || 0) || 0);
  } else {
    page = Math.max(0, Number(modeSpec) || 0);
  }

  const [users, stats] = await Promise.all([
    db.listAdminUsersRich({ filter: filterKey, sort: sortKey, limit: 500 }),
    db.getStats(),
  ]);
  return {
    html: formatAdminUsers(users, notice, page, adminFilterLabel(filterKey), stats.users, adminSortLabel(sortKey)),
    keyboard: adminUsersKeyboard(users, ownerJid, page, filterKey, stats.users, sortKey),
  };
}

async function renderAdminSystemHub(
  db: D1NasuDatabase,
  env: Env,
  tz: string,
  tab: 'quotas' | 'all' | 'main' | 'errors' | 'cron' | 'student_dm'
) {
  if (tab === 'quotas') {
    const dayKey = cairoDateStr(0, tz);
    const usage = await db.getDailyUsage(dayKey);
    return {
      html: formatLimitsCard(dayKey, usage, hasBackupGeminiKey(env)),
      keyboard: adminSystemKeyboard('quotas'),
    };
  }
  const filterKind = tab === 'all' ? undefined : tab;
  const titleMap: Record<string, string> = {
    all: 'All System & Chat Logs',
    main: 'Student Chat Logs',
    errors: 'Error & Warning Logs',
    cron: 'Drive Auto-Sync & Cron Logs',
    student_dm: 'Student-to-Student DMs',
  };
  const logs = await db.listChatLogs(12, filterKind);
  return {
    html: formatAdminChatLogs(logs, titleMap[tab] || 'System Logs'),
    keyboard: adminSystemKeyboard(tab),
  };
}

type AdminPendingMsgState =
  | { mode: 'find_user'; createdAt: number }
  | { mode: 'compose_dm'; targetJid: string; targetLabel: string; createdAt: number }
  | { mode: 'confirm_dm'; targetJid: string; targetLabel: string; exactText: string; createdAt: number }
  | { mode: 'compose_bcast'; targetFilter?: string; createdAt: number }
  | { mode: 'confirm_bcast'; exactText: string; targetFilter?: string; createdAt: number }
  | { mode: 'schedule_bcast'; exactText: string; targetFilter?: string; createdAt: number };

function formatBroadcastAudienceLabel(filter?: string): { full: string; short: string } {
  const f = (filter || 'all').trim();
  if (f === 'all') return { full: 'All registered Telegram users', short: 'All' };
  if (f === 'unmuted') return { full: 'Unmuted students only', short: 'Unmuted' };
  if (f === 'ungrouped') return { full: 'Ungrouped students only', short: 'Ungrouped' };
  const gm = f.match(/^group:(\d{1,2})$/i);
  if (gm) return { full: `Group ${gm[1]} students`, short: `G${gm[1]}` };
  const am = f.match(/^auc:(Sunday|Tuesday)$/i);
  if (am) return { full: `AUC ${am[1]} students`, short: `AUC ${am[1].slice(0, 3)}` };
  return { full: f, short: f.slice(0, 12) };
}

async function readAdminPendingMsg(db: D1NasuDatabase, chatId: string): Promise<AdminPendingMsgState | null> {
  const raw = await db.getSetting(`admin_pending_msg:${chatId}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AdminPendingMsgState;
    if (!parsed?.mode || !parsed.createdAt || Date.now() - parsed.createdAt > 30 * 60_000) {
      await db.setSetting(`admin_pending_msg:${chatId}`, '');
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function clearAdminPendingMsg(db: D1NasuDatabase, chatId: string): Promise<void> {
  await db.setSetting(`admin_pending_msg:${chatId}`, '');
}

function parseAdminScheduleTimeCairo(raw: string, tz = 'Africa/Cairo'): number | null {
  const txt = String(raw || '').trim();
  if (!txt) return null;

  // 1. Relative durations: "30m", "in 45 mins", "2h", "1.5 hours"
  const relM = txt.match(/^(?:in\s+|after\s+|بعد\s+)?(\d+(?:\.\d+)?)\s*(m|min|mins|minute|minutes|h|hr|hrs|hour|hours|دقيقة|دقايق|ساعة|ساعات)$/i);
  if (relM) {
    const val = Number(relM[1]);
    if (!Number.isFinite(val) || val <= 0) return null;
    const isHour = /^(?:h|hr|hrs|hour|hours|ساعة|ساعات)$/i.test(relM[2]);
    const mins = Math.max(1, Math.round(val * (isHour ? 60 : 1)));
    return Date.now() + mins * 60_000;
  }

  // 2. Full ISO with explicit timezone/offset
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(txt)) {
    const ms = Date.parse(txt);
    return Number.isFinite(ms) ? ms : null;
  }

  // 3. Explicit YYYY-MM-DD HH:MM (optional AM/PM) in Cairo time
  const dateClockM = txt.match(/^(\d{4}-\d{2}-\d{2})[T\s]+(\d{1,2})(?::(\d{2}))?\s*(am|pm|ص|م)?$/i);
  if (dateClockM) {
    const dStr = dateClockM[1];
    let hh = Number(dateClockM[2]);
    const mm = Number(dateClockM[3] || 0);
    const ap = (dateClockM[4] || '').toLowerCase();
    if (mm < 0 || mm > 59 || hh < 0 || hh > 23) return null;
    if (ap === 'pm' || ap === 'م') {
      if (hh < 12) hh += 12;
    } else if (ap === 'am' || ap === 'ص') {
      if (hh === 12) hh = 0;
    }
    const ms = Date.parse(`${dStr}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+02:00`);
    return Number.isFinite(ms) ? ms : null;
  }

  // 4. Clock time ("9:30 AM", "5pm", "17:00", "tomorrow 9am", "today 9pm")
  const hasTomorrow = /\b(?:tomorrow|tmw)\b|بكرة|بكره/i.test(txt);
  const hasToday = /\btoday\b|النهاردة|النهارده/i.test(txt);
  const cleaned = txt
    .replace(/\b(?:today|tomorrow|tmw|at|on|in|cairo)\b/gi, ' ')
    .replace(/(?:بكرة|بكره|النهاردة|النهارده|الساعة)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const clockM = cleaned.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|ص|م|صباحا|صباحاً|الصبح|مساء|مساءً|بالليل)?$/i);
  if (!clockM) return null;
  let hh = Number(clockM[1]);
  const mm = Number(clockM[2] || 0);
  const apRaw = (clockM[3] || '').toLowerCase();
  if (mm < 0 || mm > 59) return null;
  if (apRaw === 'pm' || apRaw === 'م' || apRaw.startsWith('مساء') || apRaw.includes('ليل')) {
    if (hh < 1 || hh > 12) return null;
    if (hh < 12) hh += 12;
  } else if (apRaw === 'am' || apRaw === 'ص' || apRaw.startsWith('صباح') || apRaw.includes('صبح')) {
    if (hh < 1 || hh > 12) return null;
    if (hh === 12) hh = 0;
  } else if (hh < 0 || hh > 23) {
    return null;
  }

  const fmtDate = (d: Date) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const baseDate = hasTomorrow ? fmtDate(new Date(Date.now() + 86_400_000)) : fmtDate(new Date());
  let ms = Date.parse(`${baseDate}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+02:00`);
  if (!hasTomorrow && !hasToday && ms <= Date.now() + 15_000) {
    const nextDate = fmtDate(new Date(Date.now() + 86_400_000));
    ms = Date.parse(`${nextDate}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+02:00`);
  }
  return Number.isFinite(ms) ? ms : null;
}

async function scheduleAdminBroadcastAndRender(
  db: D1NasuDatabase,
  exactText: string,
  scheduledFor: number,
  tz: string,
  targetFilter = 'all'
) {
  const aud = formatBroadcastAudienceLabel(targetFilter);
  const probe = await db.listBroadcastRecipients(0, 1, targetFilter);
  const jobId = `bcast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await db.createBroadcastJob({
    id: jobId,
    kind: 'text',
    payload_json: JSON.stringify({ text: exactText, verbatim: true }),
    target_filter: targetFilter,
    scheduled_for: scheduledFor,
    total_targets: probe.total,
  });
  const formattedWhen = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(scheduledFor));
  return {
    html: [
      `⏰ <b>Announcement Scheduled!</b>`,
      '',
      `• <b>Send Time:</b> <code>${escapeHtml(formattedWhen)}</code> (Cairo)`,
      `• <b>Audience:</b> ${escapeHtml(aud.full)} (<code>${probe.total}</code>)`,
      `• <b>Job ID:</b> <code>${escapeHtml(jobId)}</code>`,
      '',
      `<b>Scheduled preview:</b>`,
      `<blockquote>${escapeHtml(exactText.slice(0, 1500))}</blockquote>`,
    ].join('\n'),
    keyboard: adminBackKeyboard(),
  };
}

function findMatchingStudents(users: BotUser[], query: string): BotUser[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const qNoAt = q.replace(/^@/, '');
  const exact = users.filter((u) => {
    const jid = u.chat_jid.toLowerCase();
    const uid = (u.user_id || '').toLowerCase();
    const uname = (u.username || '').toLowerCase().replace(/^@/, '');
    const fname = (u.first_name || '').trim().toLowerCase();
    return jid === q || uid === q || jid === `tg:${q}` || (qNoAt && uname === qNoAt) || fname === q;
  });
  if (exact.length > 0) return exact;
  return users.filter((u) => {
    const hay = `${u.first_name || ''} ${u.username || ''} ${u.chat_jid}`.toLowerCase();
    return hay.includes(qNoAt) || hay.includes(q);
  });
}

async function handleAdminUpdate(update: TgUpdate, env: Env): Promise<void> {
  const token = (env.TELEGRAM_ADMIN_BOT_TOKEN || '').trim();
  if (!token) return;
  const db = new D1NasuDatabase(env.DB);
  const tz = (env.TIMEZONE || 'Africa/Cairo').trim();
  const dayKey = cairoDateStr(0, tz);

  // Admin Inline Keyboard Callbacks (Zero AI tokens)
  if (update.callback_query) {
    const cb = update.callback_query;
    const msg = cb.message;
    if (!msg || cb.from.is_bot || msg.chat.type !== 'private') return;

    const fresh = await db.markUpdateProcessed(`admin:${update.update_id}`);
    if (!fresh) return;

    const senderId = String(cb.from.id);
    if (env.TELEGRAM_ADMIN_ID && env.TELEGRAM_ADMIN_ID !== senderId) {
      await tgAnswerCallback(token, cb.id, 'Access denied. Owner only.');
      return;
    }

    await db.incrementUsage(dayKey, 'worker_requests');
    const data = (cb.data || '').trim();
    await tgAnswerCallback(token, cb.id, data.startsWith('adm:syncdrive:') ? '⚡ Syncing Google Drive...' : undefined);

    const chatId = String(msg.chat.id);
    const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;

    if (data === 'adm:panel') {
      const p = await renderAdminPanel(db, tz);
      await tgEditMessageHtml(token, chatId, msg.message_id, p.html, p.keyboard);
      return;
    }
    if (data === 'adm:daily') {
      const digest = await db.getDailyAdminDigest(dayKey);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminDailySummaryCard(digest, 'live'),
        adminDailySummaryKeyboard()
      );
      return;
    }
    if (data === 'adm:checkup') {
      const res = await runAdminCheckupReport(db, env, dayKey, false);
      await tgEditMessageHtml(token, chatId, msg.message_id, res.html, res.keyboard);
      return;
    }
    if (data === 'adm:analytics' || data.startsWith('adm:analytics:')) {
      const tabRaw = data.startsWith('adm:analytics:') ? data.slice('adm:analytics:'.length).trim() : 'overview';
      const tab: AdminAnalyticsTab =
        tabRaw === 'habits' || tabRaw === 'activity' || tabRaw === 'hard' || tabRaw === 'groups' || tabRaw === 'health'
          ? tabRaw
          : 'overview';
      const yestKey = cairoDateStr(-1, tz);
      const [stats, habit] = await Promise.all([
        db.getEngagementAnalytics(),
        db.getRichHabitAnalytics(dayKey, yestKey),
      ]);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminAnalyticsTab(stats, tab, habit),
        adminAnalyticsKeyboard(tab)
      );
      return;
    }
    if (data === 'adm:act' || data.startsWith('adm:act:')) {
      const pRaw = data.startsWith('adm:act:') ? data.slice('adm:act:'.length).trim() : 'summary';
      if (pRaw === 'feed' || pRaw.startsWith('feed:')) {
        const feedPageNum = pRaw.startsWith('feed:') ? Math.max(0, Math.trunc(Number(pRaw.slice(5)) || 0)) : 0;
        const feed = await db.getUiEventFeedPage(feedPageNum, 15);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatAdminActivityFeedPage(feed),
          adminActivityKeyboard('feed', undefined, { page: feed.page, totalPages: feed.totalPages })
        );
        return;
      }
      const page: AdminActivityPage =
        pRaw === 'features' || pRaw === 'users' ? pRaw : 'summary';
      const [ui, stats] = await Promise.all([
        db.getUiEventSummary(Date.now() - 30 * 86_400_000),
        db.getEngagementAnalytics(),
      ]);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminActivityPage(page, ui, stats.totalUsers),
        adminActivityKeyboard(page, ui.topActiveUsers)
      );
      return;
    }
    if (data.startsWith('adm:uact:')) {
      const targetJid = data.slice('adm:uact:'.length).trim();
      const [user, activity] = await Promise.all([
        db.getUser(targetJid),
        db.getUserUiActivity(targetJid, 15),
      ]);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminUserActivityCard({ user, targetJid, activity }),
        adminUserActivityKeyboard(targetJid)
      );
      return;
    }
    if (data === 'adm:drive') {
      const hub = await renderAdminDriveHub(db, tz);
      await tgEditMessageHtml(token, chatId, msg.message_id, hub.html, hub.keyboard);
      return;
    }
    if (data.startsWith('adm:syncdrive:')) {
      const sub = data.slice('adm:syncdrive:'.length).trim();
      const curWeek = await resolveCurrentRsWeek(db, tz);
      const curWkNum = curWeek?.num ?? 11;
      let syncOpts: Parameters<typeof runAutonomousDriveSync>[1] = { mode: 'auto', currentWeekNum: curWkNum, maxFetches: 40 };
      if (sub === 'full') {
        await db.setSetting('drive_sync_state', '');
        syncOpts = { mode: 'full', currentWeekNum: curWkNum, maxFetches: 40 };
      } else if (sub === 'cont') {
        syncOpts = { mode: 'full', currentWeekNum: curWkNum, maxFetches: 40 };
      } else if (sub === 'form') {
        syncOpts = { mode: 'formative', currentWeekNum: curWkNum, maxFetches: 40 };
      } else if (sub.startsWith('w:')) {
        const wk = Number(sub.slice(2));
        syncOpts = { mode: 'week', weekNum: wk, currentWeekNum: curWkNum, maxFetches: 40 };
      }
      const res = await runAutonomousDriveSync(db, syncOpts);
      const html = formatAdminDriveSyncCard(res);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        html,
        adminDriveHubKeyboard(curWkNum, res.completed ? 0 : res.remainingFolders)
      );
      return;
    }
    if (data === 'adm:limits' || data === 'adm:logs' || data === 'adm:stats' || data.startsWith('adm:sys:')) {
      const rawTab = data.startsWith('adm:sys:')
        ? data.slice('adm:sys:'.length)
        : data === 'adm:logs'
          ? 'all'
          : 'quotas';
      const validTab: 'quotas' | 'all' | 'main' | 'errors' | 'cron' | 'student_dm' =
        rawTab === 'all' || rawTab === 'main' || rawTab === 'errors' || rawTab === 'cron' || rawTab === 'student_dm'
          ? rawTab
          : 'quotas';
      const v = await renderAdminSystemHub(db, env, tz, validTab);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:vidbcast:')) {
      const action = data.slice('adm:vidbcast:'.length);
      if (action === 'cancel') {
        await db.setSetting('pending_admin_video', '');
        await tgEditMessageHtml(token, chatId, msg.message_id, '❌ <b>Video broadcast cancelled.</b>', adminBackKeyboard());
        return;
      }
      const raw = await db.getSetting('pending_admin_video');
      let vid: { fileId: string; caption: string; mainFileId?: string } | null = null;
      try {
        vid = raw ? (JSON.parse(raw) as { fileId: string; caption: string; mainFileId?: string }) : null;
      } catch {
        vid = null;
      }
      if (!vid?.fileId) {
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          '⚠️ <b>No pending video found.</b>\n\nSend or forward a video first.',
          adminBackKeyboard()
        );
        return;
      }
      const ensureMainFileId = async (): Promise<string> => {
        if (vid!.mainFileId) return vid!.mainFileId;
        const dl = await tgDownloadFile(token, vid!.fileId);
        const targetPreviewId = (env.TELEGRAM_OWNER_ID || chatId).trim();
        const up = await tgUpload(
          env.TELEGRAM_BOT_TOKEN,
          'sendVideo',
          'video',
          dl.bytes,
          'tutorial.mp4',
          'video/mp4',
          {
            chat_id: targetPreviewId,
            ...(vid!.caption ? { caption: vid!.caption.slice(0, 1024) } : {}),
          }
        );
        if (!up.ok || !up.result?.video?.file_id) {
          throw new Error(up.description || 'Failed to mirror video to Main Bot');
        }
        vid!.mainFileId = up.result.video.file_id;
        await db.setSetting('pending_admin_video', JSON.stringify(vid));
        return vid!.mainFileId;
      };
      if (action === 'test') {
        try {
          await ensureMainFileId();
          const probe = await db.listBroadcastRecipients(0, 1, 'all');
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            `✅ <b>Preview sent to your Main Bot!</b>\n\n${formatAdminVideoBroadcastCard(vid.caption, probe.total)}`,
            adminVideoBroadcastKeyboard()
          );
        } catch (err) {
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            `❌ <b>Preview failed:</b> <code>${escapeHtml(err instanceof Error ? err.message : String(err))}</code>`,
            adminBackKeyboard()
          );
        }
        return;
      }
      if (action === 'send') {
        try {
          const hadCachedMainId = Boolean(vid.mainFileId);
          const mainFileId = await ensureMainFileId();
          const ownerTargetCid = (env.TELEGRAM_OWNER_ID || chatId).trim();
          const probe = await db.listBroadcastRecipients(0, 1, 'all');
          const jobId = `bcast_vid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          await db.createBroadcastJob({
            id: jobId,
            kind: 'video',
            payload_json: JSON.stringify({ fileId: mainFileId, caption: vid.caption }),
            target_filter: 'all',
            scheduled_for: Date.now(),
            total_targets: probe.total,
          });
          const [batch, bannedRaw] = await Promise.all([
            db.listBroadcastRecipients(0, 20, 'all'),
            db.getSetting('banned_users'),
          ]);
          let sent = 0;
          let failed = 0;
          for (const u of batch.users) {
            if (isBannedJid(bannedRaw, u.chat_jid)) continue;
            const cid = u.chat_jid.replace(/^tg:/, '');
            if (!hadCachedMainId && cid === ownerTargetCid) {
              sent++;
              continue;
            }
            try {
              const r = await tgSendMediaByFileId(env.TELEGRAM_BOT_TOKEN, cid, 'video', mainFileId, vid.caption);
              if (r.ok) sent++;
              else failed++;
            } catch {
              failed++;
            }
          }
          const remaining = Math.max(0, batch.total - batch.users.length);
          await db.advanceBroadcastJob(jobId, {
            status: remaining === 0 ? 'completed' : 'running',
            cursor_offset: batch.users.length,
            total_targets: batch.total,
            sent_count: sent,
            failed_count: failed,
          });
          await db.setSetting('pending_admin_video', '');
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            [
              remaining === 0 ? `✅ <b>Video Broadcast Complete</b>` : `⏳ <b>Video Broadcast Started</b>`,
              '',
              `• Delivered first batch: <code>${sent}</code>${failed ? ` (<i>${failed} failed</i>)` : ''}`,
              `• Total recipients: <code>${batch.total}</code>`,
              remaining > 0 ? `• Remaining: <code>${remaining}</code> (auto-finishing in background ticks)` : '',
            ]
              .filter(Boolean)
              .join('\n'),
            adminBackKeyboard()
          );
        } catch (err) {
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            `❌ <b>Broadcast failed:</b> <code>${escapeHtml(err instanceof Error ? err.message : String(err))}</code>`,
            adminBackKeyboard()
          );
        }
        return;
      }
      return;
    }
    if (data === 'adm:toggle_mode') {
      const cur = (await db.getSetting('access_mode')) || 'owner_only';
      const next = cur === 'open' ? 'owner_only' : 'open';
      await db.setSetting('access_mode', next);
      const p = await renderAdminPanel(db, tz, `Access mode switched to ${next === 'open' ? 'OPEN' : 'OWNER ONLY'}`);
      await tgEditMessageHtml(token, chatId, msg.message_id, p.html, p.keyboard);
      return;
    }
    if (data === 'adm:users' || data.startsWith('adm:users:')) {
      const modeSpec = data.startsWith('adm:users:') ? data.slice('adm:users:'.length).trim() : 'active:0';
      const v = await renderAdminUsersView(db, ownerJid, modeSpec);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:rstu:')) {
      const targetJid = data.slice('adm:rstu:'.length).trim();
      if (targetJid) await db.resetUserGroup(targetJid);
      const v = await renderAdminUsersView(db, ownerJid, 'active:0', `Reset group & onboarding for ${targetJid}`);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:delu:')) {
      const targetJid = data.slice('adm:delu:'.length).trim();
      let notice: string | undefined;
      if (targetJid && ownerJid && targetJid === ownerJid) {
        notice = 'Cannot delete owner account.';
      } else if (targetJid) {
        await db.deleteUserCompletely(targetJid);
        notice = `Deleted ${targetJid} completely — they can /start fresh.`;
      }
      const v = await renderAdminUsersView(db, ownerJid, 'active:0', notice);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:uchat:')) {
      const rest = data.slice('adm:uchat:'.length);
      const lastColon = rest.lastIndexOf(':');
      const targetJid = lastColon > 0 ? rest.slice(0, lastColon).trim() : rest.trim();
      const page = lastColon > 0 ? Math.max(0, Number(rest.slice(lastColon + 1)) || 0) : 0;
      const v = await buildAdminUserChatView(db, targetJid, page, Boolean(ownerJid && targetJid === ownerJid), undefined, tz);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:uchat_qrst:')) {
      const targetJid = data.slice('adm:uchat_qrst:'.length).trim();
      if (targetJid) {
        await db.incrementUsage(dayKey, `user_text:${targetJid}`, -999);
        await db.incrementUsage(dayKey, `user_voice:${targetJid}`, -999);
        await db.runReadOnlySql('SELECT 1').catch(() => {});
        // Clamp negative usage to 0 cleanly by setting exact zero via reset helper
        const curUsage = await db.getDailyUsage(dayKey);
        const tCur = curUsage[`user_text:${targetJid}`] || 0;
        const vCur = curUsage[`user_voice:${targetJid}`] || 0;
        if (tCur < 0) await db.incrementUsage(dayKey, `user_text:${targetJid}`, -tCur);
        if (vCur < 0) await db.incrementUsage(dayKey, `user_voice:${targetJid}`, -vCur);
      }
      const v = await buildAdminUserChatView(
        db,
        targetJid,
        0,
        Boolean(ownerJid && targetJid === ownerJid),
        `✅ Reset today's message & voice quota`,
        tz
      );
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:uchat_ban:')) {
      const targetJid = data.slice('adm:uchat_ban:'.length).trim();
      let notice = '';
      if (targetJid && (!ownerJid || targetJid !== ownerJid)) {
        const bannedRaw = await db.getSetting('banned_users');
        const list = parseBannedList(bannedRaw);
        const exists = list.some((b) => b.chat_jid === targetJid);
        const next = exists
          ? list.filter((b) => b.chat_jid !== targetJid)
          : [...list, { chat_jid: targetJid, reason: 'Banned via Admin Inspector' }];
        await db.setSetting('banned_users', JSON.stringify(next));
        notice = exists ? '✅ Student unbanned' : '🚫 Student banned';
      }
      const v = await buildAdminUserChatView(db, targetJid, 0, Boolean(ownerJid && targetJid === ownerJid), notice, tz);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:uchat_rst:')) {
      const targetJid = data.slice('adm:uchat_rst:'.length).trim();
      if (targetJid) await db.resetUserGroup(targetJid);
      const v = await buildAdminUserChatView(
        db,
        targetJid,
        0,
        Boolean(ownerJid && targetJid === ownerJid),
        '✅ Group & onboarding reset',
        tz
      );
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:hub:')) {
      const hubRaw = data.slice('adm:hub:'.length).trim() as AdminSubHub;
      const hub: AdminSubHub = ['students', 'comms', 'content', 'system'].includes(hubRaw) ? hubRaw : 'students';
      await tgEditMessageHtml(token, chatId, msg.message_id, formatAdminSubHubCard(hub), adminSubHubKeyboard(hub));
      return;
    }
    if (data === 'adm:guide' || data.startsWith('adm:guide:')) {
      const pRaw = data.startsWith('adm:guide:') ? data.slice('adm:guide:'.length).trim() : 'overview';
      const page: 'overview' | 'commands' | 'ai' = pRaw === 'commands' || pRaw === 'ai' ? pRaw : 'overview';
      await tgEditMessageHtml(token, chatId, msg.message_id, formatAdminGuideCard(page), adminGuideKeyboard(page));
      return;
    }
    if (data === 'adm:mcqs') {
      const res = (await db.manageMcqAdmin({ action: 'search', limit: 15 })) as any;
      const mcqs = Array.isArray(res.mcqs) ? res.mcqs : [];
      const lines = [
        `<b>🧠 MCQ Bank Overview</b> <i>(${mcqs.length} shown · use /mcqs keyword to search)</i>`,
        '',
        ...mcqs.map((m: any) => {
          const shown = Number(m.times_shown || 0);
          const pct = shown > 0 ? `${Math.round((Number(m.times_correct || 0) / shown) * 100)}%` : '—';
          return `• <code>${escapeHtml(m.id)}</code> W${m.week_num} ${escapeHtml(m.subject)} (${pct} of ${shown})\n  ${escapeHtml(String(m.question || '').slice(0, 95))}`;
        }),
      ];
      await tgEditMessageHtml(token, chatId, msg.message_id, lines.join('\n'), {
        inline_keyboard: [[{ text: '⬅️ Content Hub', callback_data: 'adm:hub:content' }, { text: '🏠 Panel', callback_data: 'adm:panel' }]],
      });
      return;
    }
    if (data === 'adm:find_user') {
      const st: AdminPendingMsgState = { mode: 'find_user', createdAt: Date.now() };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(st));
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        [
          '<b>🔍 Find Any Student</b>',
          '',
          'Type any name in <b>English, Arabic, or even misspelled</b> (e.g. <code>Yousef elhabroky</code>, <code>مهاب</code>, <code>زياد</code>, <code>hana</code>).',
          '',
          '<i>I will open their 360° profile card immediately, or show buttons if multiple match.</i>',
        ].join('\n'),
        adminComposeCancelKeyboard('adm:hub:students')
      );
      return;
    }
    if (data.startsWith('adm:uchat_del_ask:')) {
      const targetJid = data.slice('adm:uchat_del_ask:'.length).trim();
      const targetUser = await db.getUser(targetJid);
      const label = targetUser?.first_name || targetUser?.username || targetJid;
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        [
          `⚠️ <b>Confirm Permanent Delete</b>`,
          '',
          `Delete <b>${escapeHtml(label)}</b> (<code>${escapeHtml(targetJid)}</code>) and ALL their messages, facts, jobs &amp; settings?`,
          '<i>This cannot be undone.</i>',
        ].join('\n'),
        {
          inline_keyboard: [
            [{ text: '⚠️ Yes, Delete Permanently', callback_data: `adm:uchat_del:${targetJid}` }],
            [{ text: '❌ Cancel', callback_data: `adm:uchat:${targetJid}:0` }],
          ],
        }
      );
      return;
    }
    if (data.startsWith('adm:uchat_del:')) {
      const targetJid = data.slice('adm:uchat_del:'.length).trim();
      let notice: string | undefined;
      if (targetJid && ownerJid && targetJid === ownerJid) {
        notice = 'Cannot delete owner account.';
      } else if (targetJid) {
        await db.deleteUserCompletely(targetJid);
        notice = `Deleted ${targetJid} completely — they can /start fresh.`;
      }
      const v = await renderAdminUsersView(db, ownerJid, 'active:0', notice);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:dm_compose:')) {
      const targetJid = data.slice('adm:dm_compose:'.length).trim();
      const targetUser = targetJid ? await db.getUser(targetJid) : null;
      if (!targetJid || !targetUser) {
        await tgEditMessageHtml(token, chatId, msg.message_id, '⚠️ <b>Student not found.</b>', adminBackKeyboard());
        return;
      }
      const targetLabel = (targetUser.first_name || targetUser.username || targetJid).trim();
      const st: AdminPendingMsgState = { mode: 'compose_dm', targetJid, targetLabel, createdAt: Date.now() };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(st));
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminComposeDmCard(targetLabel, targetJid, targetUser.group_number),
        adminComposeCancelKeyboard(`adm:uchat:${targetJid}:0`)
      );
      return;
    }
    if (data === 'adm:bcast_compose') {
      const probe = await db.listBroadcastRecipients(0, 1, 'all');
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminBroadcastTargetCard(probe.total),
        adminBroadcastTargetKeyboard()
      );
      return;
    }
    if (data === 'adm:bcast_tgt_grp') {
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        '<b>👥 Pick Target Group (1–14)</b>\n\n<i>Only students registered in that group will receive this broadcast.</i>',
        adminBroadcastGroupPickerKeyboard()
      );
      return;
    }
    if (data.startsWith('adm:bcast_tgt:')) {
      const filter = data.slice('adm:bcast_tgt:'.length).trim() || 'all';
      const aud = formatBroadcastAudienceLabel(filter);
      const probe = await db.listBroadcastRecipients(0, 1, filter);
      const st: AdminPendingMsgState = { mode: 'compose_bcast', targetFilter: filter, createdAt: Date.now() };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(st));
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminComposeBroadcastCard(probe.total, aud.full),
        adminComposeCancelKeyboard('adm:bcast_compose')
      );
      return;
    }
    if (data === 'adm:msg_cancel') {
      await clearAdminPendingMsg(db, chatId);
      const p = await renderAdminPanel(db, tz, 'Cancelled message draft.');
      await tgEditMessageHtml(token, chatId, msg.message_id, p.html, p.keyboard);
      return;
    }
    if (data === 'adm:bcast_sched_prompt') {
      const state = await readAdminPendingMsg(db, chatId);
      if (!state || (state.mode !== 'confirm_bcast' && state.mode !== 'schedule_bcast')) {
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          '⚠️ <b>Draft expired or missing.</b> Please start again via /announce.',
          adminBackKeyboard()
        );
        return;
      }
      const tf = state.targetFilter || 'all';
      const nextState: AdminPendingMsgState = {
        mode: 'schedule_bcast',
        exactText: state.exactText,
        targetFilter: tf,
        createdAt: Date.now(),
      };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(nextState));
      const probe = await db.listBroadcastRecipients(0, 1, tf);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminScheduleBroadcastCard(state.exactText, probe.total),
        adminScheduleBroadcastKeyboard()
      );
      return;
    }
    if (data === 'adm:bcast_back_confirm') {
      const state = await readAdminPendingMsg(db, chatId);
      if (!state || (state.mode !== 'schedule_bcast' && state.mode !== 'confirm_bcast')) {
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          '⚠️ <b>Draft expired or missing.</b> Please start again via /announce.',
          adminBackKeyboard()
        );
        return;
      }
      const tf = state.targetFilter || 'all';
      const aud = formatBroadcastAudienceLabel(tf);
      const nextState: AdminPendingMsgState = {
        mode: 'confirm_bcast',
        exactText: state.exactText,
        targetFilter: tf,
        createdAt: Date.now(),
      };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(nextState));
      const probe = await db.listBroadcastRecipients(0, 1, tf);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminConfirmBroadcastCard(state.exactText, probe.total, undefined, aud.full),
        adminConfirmBroadcastKeyboard(probe.total, aud.short)
      );
      return;
    }
    if (data.startsWith('adm:bcast_sched:')) {
      const state = await readAdminPendingMsg(db, chatId);
      if (!state || (state.mode !== 'schedule_bcast' && state.mode !== 'confirm_bcast')) {
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          '⚠️ <b>Draft expired or missing.</b> Please start again via /announce.',
          adminBackKeyboard()
        );
        return;
      }
      const sub = data.slice('adm:bcast_sched:'.length);
      let scheduledFor: number | null = null;
      if (sub.startsWith('rel:')) {
        const mins = Math.max(1, Number(sub.slice('rel:'.length) || 30));
        scheduledFor = Date.now() + mins * 60_000;
      } else if (sub.startsWith('at:')) {
        scheduledFor = parseAdminScheduleTimeCairo(sub.slice('at:'.length), tz);
      }
      const tf = state.targetFilter || 'all';
      if (!scheduledFor || scheduledFor <= Date.now()) {
        const probe = await db.listBroadcastRecipients(0, 1, tf);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatAdminScheduleBroadcastCard(state.exactText, probe.total, 'Pick a valid future time.'),
          adminScheduleBroadcastKeyboard()
        );
        return;
      }
      await clearAdminPendingMsg(db, chatId);
      const resView = await scheduleAdminBroadcastAndRender(db, state.exactText, scheduledFor, tz, tf);
      await tgEditMessageHtml(token, chatId, msg.message_id, resView.html, resView.keyboard);
      return;
    }
    if (data === 'adm:msg_test_owner') {
      const state = await readAdminPendingMsg(db, chatId);
      if (!state || (state.mode !== 'confirm_bcast' && state.mode !== 'confirm_dm')) {
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          '⚠️ <b>Draft expired or missing.</b> Please start again.',
          adminBackKeyboard()
        );
        return;
      }
      const ownerCid = (env.TELEGRAM_OWNER_ID || chatId).trim();
      try {
        await tgSendVerbatimText(env.TELEGRAM_BOT_TOKEN, ownerCid, state.exactText);
        if (state.mode === 'confirm_bcast') {
          const probe = await db.listBroadcastRecipients(0, 1, 'all');
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            formatAdminConfirmBroadcastCard(state.exactText, probe.total, '🧪 Exact preview sent to your Main Bot!'),
            adminConfirmBroadcastKeyboard(probe.total)
          );
        } else {
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            `🧪 <i>Exact preview sent to your Main Bot!</i>\n\n${formatAdminConfirmDmCard(state.targetLabel, state.targetJid, state.exactText)}`,
            adminConfirmDmKeyboard(state.targetJid)
          );
        }
      } catch (err) {
        const probe = state.mode === 'confirm_bcast' ? await db.listBroadcastRecipients(0, 1, 'all') : null;
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          `⚠️ <b>Test preview failed:</b> <code>${escapeHtml(err instanceof Error ? err.message : String(err))}</code>`,
          probe ? adminConfirmBroadcastKeyboard(probe.total) : adminBackKeyboard()
        );
      }
      return;
    }
    if (data === 'adm:msg_confirm_send') {
      const state = await readAdminPendingMsg(db, chatId);
      if (!state || (state.mode !== 'confirm_dm' && state.mode !== 'confirm_bcast')) {
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          '⚠️ <b>Draft expired or already sent.</b> Start again via /dm or /announce.',
          adminBackKeyboard()
        );
        return;
      }
      // Clear pending state BEFORE sending to prevent accidental double-send on double-tap
      await clearAdminPendingMsg(db, chatId);
      if (state.mode === 'confirm_dm') {
        const cid = state.targetJid.replace(/^tg:/, '');
        try {
          await tgSendVerbatimText(env.TELEGRAM_BOT_TOKEN, cid, state.exactText);
          await db.addMessage(state.targetJid, 'assistant', state.exactText, 'text');
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            [
              `✅ <b>Exact message delivered</b> to <b>${escapeHtml(state.targetLabel)}</b>`,
              '',
              `<blockquote>${escapeHtml(state.exactText.slice(0, 1500))}</blockquote>`,
            ].join('\n'),
            {
              inline_keyboard: [
                [
                  { text: '👤 Back to Student', callback_data: `adm:uchat:${state.targetJid}:0` },
                  { text: '🏠 Command Center', callback_data: 'adm:panel' },
                ],
              ],
            }
          );
        } catch (err) {
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            `❌ <b>Delivery failed</b> to <b>${escapeHtml(state.targetLabel)}</b>: <code>${escapeHtml(err instanceof Error ? err.message : String(err))}</code>`,
            {
              inline_keyboard: [
                [
                  { text: '👤 Back to Student', callback_data: `adm:uchat:${state.targetJid}:0` },
                  { text: '🏠 Command Center', callback_data: 'adm:panel' },
                ],
              ],
            }
          );
        }
        return;
      }
      // state.mode === 'confirm_bcast'
      const tf = state.targetFilter || 'all';
      const probe = await db.listBroadcastRecipients(0, 1, tf);
      const jobId = `bcast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await db.createBroadcastJob({
        id: jobId,
        kind: 'text',
        payload_json: JSON.stringify({ text: state.exactText, verbatim: true }),
        target_filter: tf,
        scheduled_for: Date.now(),
        total_targets: probe.total,
      });
      const [batch, bannedRaw] = await Promise.all([
        db.listBroadcastRecipients(0, 25, tf),
        db.getSetting('banned_users'),
      ]);
      let sent = 0;
      let failed = 0;
      for (const u of batch.users) {
        if (isBannedJid(bannedRaw, u.chat_jid)) continue;
        const cid = u.chat_jid.replace(/^tg:/, '');
        try {
          await tgSendVerbatimText(env.TELEGRAM_BOT_TOKEN, cid, state.exactText, withAnnouncementAckButton(jobId));
          sent++;
        } catch {
          failed++;
        }
      }
      const remaining = Math.max(0, batch.total - batch.users.length);
      await db.advanceBroadcastJob(jobId, {
        status: remaining === 0 ? 'completed' : 'running',
        cursor_offset: batch.users.length,
        total_targets: batch.total,
        sent_count: sent,
        failed_count: failed,
      });
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        [
          remaining === 0 ? `📢 <b>Exact Broadcast Completed</b>` : `📢 <b>Exact Broadcast Started</b>`,
          '',
          `• Sent now: <code>${sent}</code> / <code>${batch.total}</code>`,
          `• Failed: <code>${failed}</code>`,
          ...(remaining > 0 ? [`• Remaining: <code>${remaining}</code> (auto-sending in 5-min batches)`] : []),
        ].join('\n'),
        adminBackKeyboard()
      );
      return;
    }
    if (data.startsWith('adm:model:')) {
      const adminJid = `tg-admin:${chatId}`;
      const view = await handleModelCallback(data.slice('adm:model:'.length), db, env, tz, adminJid, true);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data === 'adm:missing' || data.startsWith('cb:lec:')) {
      const mode = data.startsWith('cb:lec:') ? data.slice('cb:lec:'.length) || 'summary' : 'missing';
      const v = await buildLecturesView(db, mode, true);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (
      data === 'adm:comms' ||
      data === 'adm:rules' ||
      data === 'adm:announcements' ||
      data.startsWith('adm:del_ann:') ||
      data.startsWith('adm:del_rule:')
    ) {
      let notice: string | undefined;
      if (data.startsWith('adm:del_ann:')) {
        const id = Number(data.slice('adm:del_ann:'.length));
        if (id > 0) {
          await db.deleteAnnouncement(id);
          notice = `Deleted alert #${id}`;
        }
      } else if (data.startsWith('adm:del_rule:')) {
        const id = Number(data.slice('adm:del_rule:'.length));
        if (id > 0) {
          await db.deleteRule(id);
          notice = `Deleted AI rule #${id}`;
        }
      }
      const [anns, rules] = await Promise.all([db.listAnnouncements(true), db.listRules(true)]);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminCommsCard(anns, rules, notice),
        adminCommsKeyboard(anns, rules)
      );
      return;
    }
    if (data === 'adm:schedule' || data.startsWith('adm:sched:')) {
      const modeKey = data.startsWith('adm:sched:') ? data.slice('adm:sched:'.length) || 'cur' : 'cur';
      const v = await renderAdminScheduleHub(db, tz, modeKey);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data === 'adm:audit') {
      const rep = (await db.getSystemAuditReport()) as any;
      const c = rep.counts || {};
      const drv = rep.drive || {};
      const dups = Array.isArray(rep.duplicateCronJobs) ? rep.duplicateCronJobs : [];
      const errs = Array.isArray(rep.recentErrors) ? rep.recentErrors.slice(0, 5) : [];
      const slow = Array.isArray(rep.slowTurns7d) ? rep.slowTurns7d.slice(0, 5) : [];
      const bcasts = Array.isArray(rep.recentBroadcasts) ? rep.recentBroadcasts.slice(0, 5) : [];
      const models = Array.isArray(rep.modelDistribution7d) ? rep.modelDistribution7d.slice(0, 6) : [];
      const html = [
        '🩺 <b>Full System Audit</b>',
        `• Messages: <code>${c.live_messages ?? 0}</code> live · <code>${c.archived_messages ?? 0}</code> archived`,
        `• Chat Logs: <code>${c.chat_logs ?? 0}</code> · Active Jobs: <code>${c.active_jobs ?? 0}</code> · MCQs: <code>${c.mcqs ?? 0}</code>`,
        `• Drive: <code>${drv.totalFiles ?? 0}</code> files · Alerts: <code>${drv.uploadAlertsEnabled ? 'ON' : 'OFF'}</code> · Announced: <code>${drv.announcedDriveIdsCount ?? 0}</code>`,
        `• Duplicate Cron Jobs: <b>${dups.length}</b>${dups.length ? ` (${dups.map((d: any) => escapeHtml(`${d.name} x${d.copies}`)).join(', ')})` : ' ✅'}`,
        '',
        `<b>Broadcasts (${bcasts.length}):</b>`,
        ...(bcasts.length ? bcasts.map((b: any) => `• <code>${escapeHtml(b.id)}</code> [${escapeHtml(b.status)}] ${b.sent}/${b.total}`) : ['• None']),
        '',
        `<b>Errors (${errs.length}):</b>`,
        ...(errs.length ? errs.map((e: any) => `• #${e.id} [${escapeHtml(e.bot_kind)}] ${escapeHtml(String(e.error_detail || '').slice(0, 80))}`) : ['• Zero errors ✅']),
        '',
        `<b>Slow Turns 7d (${slow.length}):</b>`,
        ...(slow.length ? slow.map((s: any) => `• #${s.id} ${(Number(s.latency_ms) / 1000).toFixed(1)}s (${escapeHtml(s.model || '?')})`) : ['• None']),
        '',
        `<b>Top Models (7d):</b>`,
        ...models.map((m: any) => `• [${escapeHtml(m.bot_kind)}] ${escapeHtml(m.model || '?')}: ${m.turns} · ${m.avg_ms}ms · ${m.errors || 0} err`),
      ].join('\n');
      await tgEditMessageHtml(token, chatId, msg.message_id, html, {
        inline_keyboard: [
          [{ text: '🔄 Refresh Audit', callback_data: 'adm:audit' }, { text: '📡 Broadcasts', callback_data: 'adm:bcasts' }],
          [{ text: '⏰ Cron Jobs', callback_data: 'adm:jobs' }, { text: '🏠 Panel', callback_data: 'adm:panel' }],
        ],
      });
      return;
    }
    if (data.startsWith('adm:drv_ann_dismiss:')) {
      const batchId = data.slice('adm:drv_ann_dismiss:'.length).trim();
      if (batchId) await db.setSetting(`pending_drive_announce:${batchId}`, '');
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        '🔕 <b>Kept Silent.</b> Files remain synced in /lectures — zero students were messaged.',
        adminBackKeyboard()
      );
      return;
    }
    if (data.startsWith('adm:drv_ann_send:')) {
      const batchId = data.slice('adm:drv_ann_send:'.length).trim();
      const raw = batchId ? await db.getSetting(`pending_drive_announce:${batchId}`) : null;
      if (!raw) {
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          '⚠️ <b>Already sent or expired.</b>',
          adminBackKeyboard()
        );
        return;
      }
      await db.setSetting(`pending_drive_announce:${batchId}`, '');
      let pending: { studentText: string; pdfButtons: Array<Array<{ text: string; callback_data: string }>> } | null = null;
      try {
        pending = JSON.parse(raw);
      } catch {
        pending = null;
      }
      if (!pending?.studentText) {
        await tgEditMessageHtml(token, chatId, msg.message_id, '⚠️ <b>Invalid approval payload.</b>', adminBackKeyboard());
        return;
      }
      const probe = await db.listBroadcastRecipients(0, 1, 'all');
      if (probe.total > 0) {
        await db.createBroadcastJob({
          id: `upl_${Date.now()}`,
          kind: 'text',
          payload_json: JSON.stringify({
            text: pending.studentText,
            html: true,
            replyMarkup: { inline_keyboard: pending.pdfButtons || [] },
          }),
          target_filter: 'all',
          scheduled_for: Date.now(),
          total_targets: probe.total,
        });
      }
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        `✅ <b>Drive Announcement Queued!</b> Sending to <code>${probe.total}</code> students in safe batches.`,
        {
          inline_keyboard: [
            [{ text: '📡 Broadcast Queue', callback_data: 'adm:bcasts' }, { text: '🏠 Panel', callback_data: 'adm:panel' }],
          ],
        }
      );
      return;
    }
    if (data === 'adm:bcasts' || data === 'adm:bcast_cancel_all' || data.startsWith('adm:bcast_cancel:')) {
      let notice: string | undefined;
      if (data === 'adm:bcast_cancel_all') {
        const ids = await db.cancelAllActiveBroadcastJobs();
        notice = ids.length ? `Cancelled ${ids.length} pending broadcast(s)` : 'No pending broadcasts to cancel';
      } else if (data.startsWith('adm:bcast_cancel:')) {
        const bid = data.slice('adm:bcast_cancel:'.length).trim();
        const ok = await db.cancelBroadcastJob(bid);
        notice = ok ? `Cancelled ${bid}` : `Could not cancel ${bid} (already done/cancelled)`;
      }
      const jobs = await db.listBroadcastJobs(15);
      const ackMap = await db.countBroadcastAcksMap(jobs.map((j) => j.id));
      await tgEditMessageHtml(token, chatId, msg.message_id, formatAdminBroadcastQueueCard(jobs, ackMap, notice), adminBroadcastQueueKeyboard(jobs));
      return;
    }
    if (data.startsWith('adm:bcast_acks:')) {
      const bid = data.slice('adm:bcast_acks:'.length).trim();
      const acks = await db.listBroadcastAcks(bid);
      const lines = [
        `✅ <b>Confirmed "Got it" Acks</b> (<code>${escapeHtml(bid)}</code>)`,
        `<i>${acks.length} student(s) confirmed</i>`,
        '',
        ...(acks.length
          ? acks.slice(0, 40).map((a) => `• ${escapeHtml(a.first_name || a.username || a.chat_jid)}${a.group_number ? ` (G${a.group_number})` : ''}`)
          : ['<i>No confirmations yet.</i>']),
      ];
      await tgEditMessageHtml(token, chatId, msg.message_id, lines.join('\n'), {
        inline_keyboard: [[{ text: '⬅️ Broadcasts', callback_data: 'adm:bcasts' }, { text: '🏠 Panel', callback_data: 'adm:panel' }]],
      });
      return;
    }
    if (data === 'adm:jobs' || data.startsWith('adm:job_off:') || data.startsWith('adm:job_del:')) {
      let notice: string | undefined;
      if (data.startsWith('adm:job_off:')) {
        const jid = data.slice('adm:job_off:'.length).trim();
        await db.toggleScheduledJob(jid, false);
        notice = `Disabled job ${jid}`;
      } else if (data.startsWith('adm:job_del:')) {
        const jid = data.slice('adm:job_del:'.length).trim();
        await db.deleteJob(jid);
        notice = `Deleted job ${jid}`;
      }
      const jobs = await db.listJobs(false);
      await tgEditMessageHtml(token, chatId, msg.message_id, formatAdminJobsCard(jobs, notice), adminJobsKeyboard(jobs));
      return;
    }
    if (data.startsWith('adm:uexport:')) {
      const targetJid = data.slice('adm:uexport:'.length).trim();
      const [user, profile, facts, paged] = await Promise.all([
        db.getUser(targetJid),
        db.getUserFullProfile(targetJid),
        db.listFacts(50, targetJid),
        db.getMessagesPaged(targetJid, 100, 0, { includeArchived: true }),
      ]);
      const olderBatches: typeof paged.messages = [];
      for (let off = 100; off < paged.total && off < 1000; off += 100) {
        const more = await db.getMessagesPaged(targetJid, 100, off, { includeArchived: true });
        if (!more.messages.length) break;
        olderBatches.unshift(...more.messages);
      }
      const allMsgs = [...olderBatches, ...paged.messages];
      const safeName = (user?.first_name || user?.username || targetJid).replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32) || 'student';
      const txt = [
        `NASU AI Full Transcript — ${user?.first_name || user?.username || targetJid} (${targetJid})`,
        `Group: ${user?.group_number ?? 'Unset'} | Total Messages: ${paged.total} | Exported: ${allMsgs.length}`,
        `Profile: ${JSON.stringify(profile)}`,
        `Facts (${facts.length}): ${facts.map((f) => `[${f.category}] ${f.fact}`).join(' ; ') || 'None'}`,
        '='.repeat(60),
        '',
        ...allMsgs.map((m) => `[${new Date(m.created_at).toLocaleString('en-US', { timeZone: 'Africa/Cairo', hour12: true })}] (${m.source}/${m.role})\n${m.content}`),
      ].join('\n\n');
      await tgUpload(token, 'sendDocument', 'document', new TextEncoder().encode(txt), `${safeName}_full_chat.txt`, 'text/plain; charset=utf-8', {
        chat_id: chatId,
        caption: `Full transcript for ${user?.first_name || targetJid} (${allMsgs.length}/${paged.total} msgs)`,
      });
      return;
    }
    if (data === 'adm:controls' || data.startsWith('adm:cfg:')) {
      let notice: string | undefined;
      if (data.startsWith('adm:cfg:')) {
        const action = data.slice('adm:cfg:'.length);
        const cur = await readBotControlConfig(db);
        if (action === 'access') {
          const next = cur.accessMode === 'open' ? 'owner_only' : 'open';
          await db.setSetting('access_mode', next);
          notice = `Access mode switched to ${next === 'open' ? 'OPEN' : 'OWNER ONLY'}`;
        } else if (action === 'maint') {
          const next = cur.maintenanceMode ? 'off' : 'on';
          await db.setSetting('maintenance_mode', next);
          notice = `Maintenance mode turned ${next.toUpperCase()}`;
        } else if (action === 'react') {
          const next = cur.reactionsEnabled ? 'off' : 'on';
          await db.setSetting('reactions_enabled', next);
          notice = `Emoji reactions turned ${next.toUpperCase()}`;
        } else if (action === 'voice') {
          const next = cur.voiceEnabled ? 'off' : 'on';
          await db.setSetting('voice_enabled', next);
          notice = `Voice notes (TTS) turned ${next.toUpperCase()}`;
        } else if (action === 'uplalerts') {
          const next = cur.uploadAlertsEnabled !== false ? 'off' : 'on';
          await db.setSetting('upload_alerts_enabled', next);
          notice = `Drive Upload Alerts turned ${next.toUpperCase()}`;
        } else if (action === 'admalerts') {
          const next = cur.adminAlertsEnabled !== false ? 'off' : 'on';
          await db.setSetting('admin_proactive_alerts', next);
          notice = `Proactive Admin Alerts turned ${next.toUpperCase()}`;
        } else if (action === 'timefmt') {
          const next = cur.scheduleTimeFormat === '12h' ? '24h' : '12h';
          await db.setSetting('schedule_time_format', next);
          notice = `Schedule time format set to ${next}`;
        } else if (action === 'schedsp') {
          const next = cur.scheduleItemSpacing === 'spaced' ? 'compact' : 'spaced';
          await db.setSetting('schedule_item_spacing', next);
          notice = `Schedule row spacing set to ${next}`;
        } else if (action === 'temp') {
          const next = cur.globalTemperature < 0.4 ? 0.45 : cur.globalTemperature < 0.55 ? 0.65 : 0.35;
          await db.setSetting('global_temperature', next.toFixed(2));
          notice = `Global temperature set to ${next.toFixed(2)}`;
        } else if (action === 'limit') {
          const next =
            cur.dailyMsgLimit <= 0 ? 20 : cur.dailyMsgLimit <= 20 ? 40 : cur.dailyMsgLimit <= 40 ? 80 : 0;
          await db.setSetting('daily_msg_limit_per_user', String(next));
          notice = next > 0 ? `Student daily cap set to ${next} msgs/day` : 'Student daily cap removed (Unlimited)';
        } else if (action === 'rst_quotas') {
          const cleared = await db.resetDailyUsage(dayKey);
          notice = `Cleared ${cleared} daily usage counter(s) for ${dayKey}`;
        } else if (action === 'clr_addon') {
          await db.setSetting('system_prompt_addon', '');
          notice = 'Cleared live prompt directive';
        }
      }
      const updated = await readBotControlConfig(db);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminControlsCard(updated, notice),
        adminControlsKeyboard(updated)
      );
      return;
    }
    return;
  }

  const msg = update.message;
  if (!msg || !msg.from || msg.from.is_bot || msg.chat.type !== 'private') return;

  const fresh = await db.markUpdateProcessed(`admin:${update.update_id}`);
  if (!fresh) return;

  const senderId = String(msg.from.id);
  const chatId = String(msg.chat.id);
  if (env.TELEGRAM_ADMIN_ID && env.TELEGRAM_ADMIN_ID !== senderId) {
    await tgSendLongText(token, chatId, '🔒 Access denied. Locked to owner.', { parseMode: 'HTML' });
    return;
  }

  await db.incrementUsage(dayKey, 'worker_requests');
  const rawMessageText = msg.text ?? msg.caption ?? '';
  let userText = rawMessageText.trim();
  const rawCmd = userText.split(/\s+/)[0]?.split('@')[0]?.toLowerCase() || '';

  if (rawCmd === '/start' || rawCmd === '/panel') {
    await clearAdminPendingMsg(db, chatId);
    const p = await renderAdminPanel(db, tz);
    await tgSendLongText(token, chatId, p.html, { parseMode: 'HTML', replyMarkup: p.keyboard });
    return;
  }
  if (rawCmd === '/help' || rawCmd === '/guide') {
    const arg = userText.replace(/^\/\S+\s*/i, '').trim().toLowerCase();
    const page: 'overview' | 'commands' | 'ai' = arg === 'commands' ? 'commands' : arg === 'ai' ? 'ai' : 'overview';
    await tgSendLongText(token, chatId, formatAdminGuideCard(page), {
      parseMode: 'HTML',
      replyMarkup: adminGuideKeyboard(page),
    });
    return;
  }
  if (rawCmd === '/cancel') {
    await clearAdminPendingMsg(db, chatId);
    await tgSendLongText(token, chatId, '❌ <b>Cancelled.</b>', {
      parseMode: 'HTML',
      replyMarkup: adminBackKeyboard(),
    });
    return;
  }
  if (rawCmd === '/announce' || rawCmd === '/broadcast') {
    const m = (msg.text || '').match(/^\/(?:announce|broadcast)(?:@\S+)?(?:\s+([\s\S]+))?$/i);
    const rawBody = m?.[1] ?? '';
    const probe = await db.listBroadcastRecipients(0, 1, 'all');
    if (rawBody.trim()) {
      const exactBody = formatAnnouncementText(rawBody);
      const st: AdminPendingMsgState = { mode: 'confirm_bcast', exactText: exactBody, createdAt: Date.now() };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(st));
      await tgSendLongText(token, chatId, formatAdminConfirmBroadcastCard(exactBody, probe.total), {
        parseMode: 'HTML',
        replyMarkup: adminConfirmBroadcastKeyboard(probe.total),
      });
    } else {
      const st: AdminPendingMsgState = { mode: 'compose_bcast', createdAt: Date.now() };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(st));
      await tgSendLongText(token, chatId, formatAdminComposeBroadcastCard(probe.total), {
        parseMode: 'HTML',
        replyMarkup: adminComposeCancelKeyboard('adm:panel'),
      });
    }
    return;
  }
  if (rawCmd === '/dm' || rawCmd === '/send') {
    const rawRest = (msg.text || '').replace(/^\/(?:dm|send)(?:@\S+)?\s*/i, '');
    if (!rawRest.trim()) {
      await tgSendLongText(
        token,
        chatId,
        [
          `<b>✉️ Send Exact DM (Zero AI Changes)</b>`,
          '',
          `Usage:`,
          `• <code>/dm Ahmed | Exact message here</code>`,
          `• Or <code>/dm tg:123456 | Exact message</code>`,
          `• Or open <b>Students &amp; Chats</b> and tap <b>✉️ Send Exact Message</b>`,
        ].join('\n'),
        { parseMode: 'HTML', replyMarkup: adminBackKeyboard() }
      );
      return;
    }
    const pipeIdx = rawRest.indexOf('|');
    const targetQuery = (pipeIdx >= 0 ? rawRest.slice(0, pipeIdx) : rawRest).trim();
    const exactBody = pipeIdx >= 0 ? rawRest.slice(pipeIdx + 1).replace(/^ /, '') : '';
    const allUsers = await db.listUsers(500);
    const matches = findMatchingStudents(allUsers, targetQuery);
    if (matches.length === 0) {
      await tgSendLongText(
        token,
        chatId,
        `⚠️ No student matched <code>${escapeHtml(targetQuery)}</code>. Use /users to browse students.`,
        { parseMode: 'HTML', replyMarkup: adminBackKeyboard() }
      );
      return;
    }
    if (matches.length > 1) {
      const buttons = matches.slice(0, 8).map((u) => {
        const label = (u.first_name || u.username || u.chat_jid).trim();
        const grp = u.group_number ? `G${u.group_number}` : 'Unset';
        return [{ text: `✉️ ${label} · ${grp}`, callback_data: `adm:dm_compose:${u.chat_jid}` }];
      });
      buttons.push([{ text: '⬅️ Command Center', callback_data: 'adm:panel' }]);
      await tgSendLongText(
        token,
        chatId,
        `<b>👥 Multiple students matched "${escapeHtml(targetQuery)}"</b>\n\nTap the exact recipient below:`,
        { parseMode: 'HTML', replyMarkup: { inline_keyboard: buttons } }
      );
      return;
    }
    const target = matches[0];
    const targetLabel = (target.first_name || target.username || target.chat_jid).trim();
    if (exactBody.trim()) {
      const st: AdminPendingMsgState = {
        mode: 'confirm_dm',
        targetJid: target.chat_jid,
        targetLabel,
        exactText: exactBody,
        createdAt: Date.now(),
      };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(st));
      await tgSendLongText(token, chatId, formatAdminConfirmDmCard(targetLabel, target.chat_jid, exactBody), {
        parseMode: 'HTML',
        replyMarkup: adminConfirmDmKeyboard(target.chat_jid),
      });
    } else {
      const st: AdminPendingMsgState = {
        mode: 'compose_dm',
        targetJid: target.chat_jid,
        targetLabel,
        createdAt: Date.now(),
      };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(st));
      await tgSendLongText(
        token,
        chatId,
        formatAdminComposeDmCard(targetLabel, target.chat_jid, target.group_number),
        { parseMode: 'HTML', replyMarkup: adminComposeCancelKeyboard(`adm:uchat:${target.chat_jid}:0`) }
      );
    }
    return;
  }
  if (rawCmd === '/drive' || rawCmd === '/syncdrive') {
    const arg = userText.replace(/^\/\S+\s*/i, '').trim();
    if (!arg && rawCmd === '/drive') {
      const hub = await renderAdminDriveHub(db, tz);
      await tgSendLongText(token, chatId, hub.html, { parseMode: 'HTML', replyMarkup: hub.keyboard });
      return;
    }
    const curWeek = await resolveCurrentRsWeek(db, tz);
    const curWkNum = curWeek?.num ?? 11;
    let syncOpts: Parameters<typeof runAutonomousDriveSync>[1] = { mode: 'auto', currentWeekNum: curWkNum, maxFetches: 40 };
    const wkMatch = arg.match(/^(?:w|wk|week\s*)?(\d{1,2})$/i);
    if (/^(?:full|reset|all)$/i.test(arg)) {
      await db.setSetting('drive_sync_state', '');
      syncOpts = { mode: 'full', currentWeekNum: curWkNum, maxFetches: 40 };
    } else if (wkMatch) {
      syncOpts = { mode: 'week', weekNum: Number(wkMatch[1]), currentWeekNum: curWkNum, maxFetches: 40 };
    } else if (/^formative/i.test(arg)) {
      syncOpts = { mode: 'formative', currentWeekNum: curWkNum, maxFetches: 40 };
    } else if (arg.length >= 3) {
      syncOpts = { mode: 'subject', subjectQuery: arg, currentWeekNum: curWkNum, maxFetches: 40 };
    }
    const res = await runAutonomousDriveSync(db, syncOpts);
    await tgSendLongText(token, chatId, formatAdminDriveSyncCard(res), {
      parseMode: 'HTML',
      replyMarkup: adminDriveHubKeyboard(curWkNum, res.completed ? 0 : res.remainingFolders),
    });
    return;
  }
  if (rawCmd === '/bcasts' || rawCmd === '/broadcasts') {
    const jobs = await db.listBroadcastJobs(15);
    const ackMap = await db.countBroadcastAcksMap(jobs.map((j) => j.id));
    await tgSendLongText(token, chatId, formatAdminBroadcastQueueCard(jobs, ackMap), {
      parseMode: 'HTML',
      replyMarkup: adminBroadcastQueueKeyboard(jobs),
    });
    return;
  }
  if (rawCmd === '/today' || rawCmd === '/summary') {
    const digest = await db.getDailyAdminDigest(dayKey);
    await tgSendLongText(token, chatId, formatAdminDailySummaryCard(digest, 'live'), {
      parseMode: 'HTML',
      replyMarkup: adminDailySummaryKeyboard(),
    });
    return;
  }
  if (rawCmd === '/checkup') {
    const res = await runAdminCheckupReport(db, env, dayKey, false);
    await tgSendLongText(token, chatId, res.html, {
      parseMode: 'HTML',
      replyMarkup: res.keyboard,
    });
    return;
  }
  if (rawCmd === '/newchat') {
    const adminJid = `tg-admin:${chatId}`;
    await db.archiveAndClearMessages(adminJid);
    await tgSendLongText(token, chatId, '🧹 <b>Admin chat archived &amp; cleared.</b>\n<i>Full history remains searchable via /searchall &amp; admin_search_all_chats.</i>', {
      parseMode: 'HTML',
      replyMarkup: adminBackKeyboard(),
    });
    return;
  }
  if (rawCmd === '/export') {
    const q = userText.replace(/^\/export\S*/i, '').trim();
    if (!q || /^(audit|errors|system)$/i.test(q)) {
      const rep = await db.getSystemAuditReport();
      await tgUpload(token, 'sendDocument', 'document', new TextEncoder().encode(JSON.stringify(rep, null, 2)), 'nasu_system_audit.txt', 'text/plain; charset=utf-8', {
        chat_id: chatId,
        caption: 'NASU AI Full System Audit Report',
      });
      return;
    }
    const allUsers = await db.listUsers(500);
    const matches = findMatchingStudents(allUsers, q);
    if (!matches.length) {
      await tgSendLongText(token, chatId, `⚠️ No student matched <code>${escapeHtml(q)}</code>.`, { parseMode: 'HTML' });
      return;
    }
    const target = matches[0];
    const [profile, facts, paged] = await Promise.all([
      db.getUserFullProfile(target.chat_jid),
      db.listFacts(50, target.chat_jid),
      db.getMessagesPaged(target.chat_jid, 100, 0, { includeArchived: true }),
    ]);
    const olderBatches: typeof paged.messages = [];
    for (let off = 100; off < paged.total && off < 1000; off += 100) {
      const more = await db.getMessagesPaged(target.chat_jid, 100, off, { includeArchived: true });
      if (!more.messages.length) break;
      olderBatches.unshift(...more.messages);
    }
    const allMsgs = [...olderBatches, ...paged.messages];
    const safeName = (target.first_name || target.username || target.chat_jid).replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32) || 'student';
    const txt = [
      `NASU AI Full Transcript — ${target.first_name || target.username || target.chat_jid} (${target.chat_jid})`,
      `Group: ${target.group_number ?? 'Unset'} | Total Messages: ${paged.total} | Exported: ${allMsgs.length}`,
      `Profile: ${JSON.stringify(profile)}`,
      `Facts (${facts.length}): ${facts.map((f) => `[${f.category}] ${f.fact}`).join(' ; ') || 'None'}`,
      '='.repeat(60),
      '',
      ...allMsgs.map((m) => `[${new Date(m.created_at).toLocaleString('en-US', { timeZone: 'Africa/Cairo', hour12: true })}] (${m.source}/${m.role})\n${m.content}`),
    ].join('\n\n');
    await tgUpload(token, 'sendDocument', 'document', new TextEncoder().encode(txt), `${safeName}_full_chat.txt`, 'text/plain; charset=utf-8', {
      chat_id: chatId,
      caption: `Full transcript for ${target.first_name || target.chat_jid} (${allMsgs.length}/${paged.total} msgs)`,
    });
    return;
  }
  if (rawCmd === '/audit') {
    const rep = (await db.getSystemAuditReport()) as any;
    const c = rep.counts || {};
    const drv = rep.drive || {};
    const dups = Array.isArray(rep.duplicateCronJobs) ? rep.duplicateCronJobs : [];
    const errs = Array.isArray(rep.recentErrors) ? rep.recentErrors.slice(0, 5) : [];
    const slow = Array.isArray(rep.slowTurns7d) ? rep.slowTurns7d.slice(0, 5) : [];
    const bcasts = Array.isArray(rep.recentBroadcasts) ? rep.recentBroadcasts.slice(0, 5) : [];
    const models = Array.isArray(rep.modelDistribution7d) ? rep.modelDistribution7d.slice(0, 8) : [];
    const lines = [
      '🩺 <b>Full System Audit</b>',
      `• Messages: <code>${c.live_messages ?? 0}</code> live · <code>${c.archived_messages ?? 0}</code> archived`,
      `• Chat Logs: <code>${c.chat_logs ?? 0}</code> · Active Jobs: <code>${c.active_jobs ?? 0}</code> · MCQs: <code>${c.mcqs ?? 0}</code>`,
      `• Drive: <code>${drv.totalFiles ?? 0}</code> files · Alerts: <code>${drv.uploadAlertsEnabled ? 'ON' : 'OFF'}</code> · Announced IDs: <code>${drv.announcedDriveIdsCount ?? 0}</code>`,
      `• Duplicate Cron Jobs: <b>${dups.length}</b>${dups.length ? ` (${dups.map((d: any) => escapeHtml(`${d.name} x${d.copies}`)).join(', ')})` : ' ✅'}`,
      '',
      `<b>Recent Broadcasts (${bcasts.length}):</b>`,
      ...(bcasts.length
        ? bcasts.map((b: any) => `• <code>${escapeHtml(b.id)}</code> [${escapeHtml(b.status)}] ${b.sent}/${b.total}${b.failed ? ` (fail ${b.failed})` : ''}`)
        : ['• None']),
      '',
      `<b>Recent Errors (${errs.length}):</b>`,
      ...(errs.length
        ? errs.map((e: any) => `• #${e.id} [${escapeHtml(e.bot_kind)}] ${escapeHtml(String(e.error_detail || '').slice(0, 90))}`)
        : ['• Zero errors ✅']),
      '',
      `<b>Slow Turns 7d (${slow.length}):</b>`,
      ...(slow.length
        ? slow.map((s: any) => `• #${s.id} ${(Number(s.latency_ms) / 1000).toFixed(1)}s (${escapeHtml(s.model || '?')})`)
        : ['• None']),
      '',
      `<b>Top Models (7d):</b>`,
      ...models.map((m: any) => `• [${escapeHtml(m.bot_kind)}] ${escapeHtml(m.model || 'unknown')}: ${m.turns} turns · ${m.avg_ms}ms avg · ${m.errors || 0} err`),
    ];
    await tgSendLongText(token, chatId, lines.join('\n'), { parseMode: 'HTML' });
    return;
  }
  if (rawCmd === '/searchall') {
    const q = userText.replace(/^\/searchall\S*/i, '').trim();
    if (!q) {
      await tgSendLongText(token, chatId, 'Usage: <code>/searchall &lt;keyword&gt;</code>', { parseMode: 'HTML' });
      return;
    }
    const res = await db.searchAllChats({ query: q, botKind: 'all', limit: 12 });
    const lines = [
      `🔎 <b>Full History Search:</b> <code>${escapeHtml(q)}</code>`,
      `• Messages: <b>${res.messagesHits.length}</b> · Logs: <b>${res.chatLogHits.length}</b>`,
      '',
      ...res.chatLogHits.slice(0, 10).map(
        (l) =>
          `• [${escapeHtml(l.bot_kind)}] #${l.id} <code>${escapeHtml(l.chat_jid)}</code>${l.had_error ? ' ⚠️' : ''}\n  U: ${escapeHtml(l.user_text.slice(0, 90))}\n  A: ${escapeHtml(l.assistant_text.slice(0, 100))}`
      ),
      ...(res.messagesHits.slice(0, 6).map(
        (m) => `• [${escapeHtml(m.source)}/${escapeHtml(m.role)}] <code>${escapeHtml(m.chat_jid)}</code>: ${escapeHtml(m.content.slice(0, 110))}`
      )),
    ];
    await tgSendLongText(token, chatId, lines.join('\n'), { parseMode: 'HTML' });
    return;
  }
  if (rawCmd === '/jobs') {
    const jobs = await db.listJobs(false);
    const dupMap = new Map<string, number>();
    for (const j of jobs) {
      if (j.enabled === 1 && j.cron_expr) {
        const key = `${j.chat_jid}|${j.name.trim().toLowerCase()}|${j.cron_expr.trim()}`;
        dupMap.set(key, (dupMap.get(key) || 0) + 1);
      }
    }
    const active = jobs.filter((j) => j.enabled === 1);
    const lines = [
      `⏰ <b>Scheduled Jobs</b> (${active.length} active / ${jobs.length} total)`,
      '',
      ...active.map((j) => {
        const dup = Boolean(j.cron_expr && (dupMap.get(`${j.chat_jid}|${j.name.trim().toLowerCase()}|${j.cron_expr.trim()}`) || 0) > 1);
        return `• <code>${escapeHtml(j.id)}</code> ${dup ? '⚠️DUP ' : ''}<b>${escapeHtml(j.name)}</b>\n  ${escapeHtml(j.chat_jid)} · ${escapeHtml(j.kind)} · <code>${escapeHtml(j.cron_expr || 'once')}</code>`;
      }),
    ];
    await tgSendLongText(token, chatId, lines.join('\n'), { parseMode: 'HTML' });
    return;
  }
  if (rawCmd === '/mcqs') {
    const q = userText.replace(/^\/mcqs\S*/i, '').trim();
    const res = (await db.manageMcqAdmin({ action: 'search', query: q || undefined, limit: 12 })) as any;
    const mcqs = Array.isArray(res.mcqs) ? res.mcqs : [];
    const lines = [
      `🧠 <b>MCQ Bank</b> (${mcqs.length} shown${q ? ` for "${escapeHtml(q)}"` : ''})`,
      '',
      ...mcqs.map((m: any) => {
        const shown = Number(m.times_shown || 0);
        const pct = shown > 0 ? `${Math.round((Number(m.times_correct || 0) / shown) * 100)}%` : '—';
        return `• <code>${escapeHtml(m.id)}</code> W${m.week_num} ${escapeHtml(m.subject)} (${pct} of ${shown})\n  ${escapeHtml(String(m.question || '').slice(0, 110))}`;
      }),
    ];
    await tgSendLongText(token, chatId, lines.join('\n'), { parseMode: 'HTML' });
    return;
  }
  if (rawCmd === '/system' || rawCmd === '/limits' || rawCmd === '/quota' || rawCmd === '/logs' || rawCmd === '/stats') {
    const arg = userText.replace(/^\/\S+\s*/i, '').trim().toLowerCase();
    const tab: 'quotas' | 'all' | 'main' | 'errors' | 'cron' | 'student_dm' =
      rawCmd === '/logs' || arg === 'logs'
        ? 'all'
        : arg === 'errors' || arg === 'error'
          ? 'errors'
          : arg === 'students' || arg === 'main'
            ? 'main'
            : arg === 'dms' || arg === 'student_dm'
              ? 'student_dm'
              : arg === 'sync' || arg === 'cron'
                ? 'cron'
                : 'quotas';
    const v = await renderAdminSystemHub(db, env, tz, tab);
    await tgSendLongText(token, chatId, v.html, { parseMode: 'HTML', replyMarkup: v.keyboard });
    return;
  }
  if (rawCmd === '/model' || rawCmd === '/models' || rawCmd === '/ai') {
    const adminJid = `tg-admin:${chatId}`;
    const arg = userText.replace(/^\/\S+\s*/i, '').trim().toLowerCase();
    if (arg === 'auto' || arg === 'clear') {
      await Promise.all([
        db.setSetting(`model_queue:${adminJid}`, '[]'),
        db.setSetting(`preferred_model:${adminJid}`, 'auto'),
      ]);
    }
    const mode: ModelViewMode =
      arg === 'history'
        ? 'history'
        : arg === '2' || arg === 'page2'
          ? 'picker2'
          : arg === 'pick' || arg === 'switch' || arg === 'list' || arg === 'queue' || arg === '1'
            ? 'picker1'
            : 'overview';
    const v = await buildModelStatusView(
      db,
      env,
      tz,
      adminJid,
      mode,
      arg === 'auto' || arg === 'clear' ? modelSelectionNotice('auto', {}, hasBackupGeminiKey(env)) : undefined,
      { isAdmin: true }
    );
    await tgSendLongText(token, chatId, v.html, { parseMode: 'HTML', replyMarkup: v.keyboard });
    return;
  }
  if (rawCmd === '/schedule') {
    const arg = userText.replace(/^\/schedule\S*/i, '').trim().toLowerCase();
    const wkMatch = arg.match(/^(?:w|wk|week\s*)?(\d{1,2})$/i);
    const modeKey = wkMatch
      ? `w:${wkMatch[1]}`
      : arg === 'today'
        ? 'today'
        : arg === 'tomorrow' || arg === 'tmw'
          ? 'tmw'
          : arg === 'finals' || arg === 'exams'
            ? 'finals'
            : 'cur';
    const v = await renderAdminScheduleHub(db, tz, modeKey);
    await tgSendLongText(token, chatId, v.html, { parseMode: 'HTML', replyMarkup: v.keyboard });
    return;
  }
  if (rawCmd === '/lectures') {
    const hub = await renderAdminDriveHub(db, tz);
    await tgSendLongText(token, chatId, hub.html, { parseMode: 'HTML', replyMarkup: hub.keyboard });
    return;
  }
  if (rawCmd === '/playlists') {
    const pls = await db.listPlaylists(undefined, 'RS');
    const lines = pls.slice(0, 30).map(
      (p, i) => `${i + 1}. <b>[${escapeHtml(p.subject)}]</b> <a href="${escapeHtml(p.url)}">${escapeHtml(p.title)}</a>`
    );
    await tgSendLongText(
      token,
      chatId,
      pls.length ? `<b>🎬 RS Study Playlists</b> <i>(${pls.length})</i>\n\n${lines.join('\n')}` : '<b>🎬 RS Study Playlists</b>\n\nNo playlists indexed.',
      { parseMode: 'HTML', replyMarkup: adminBackKeyboard() }
    );
    return;
  }
  if (rawCmd === '/rules' || rawCmd === '/alerts' || rawCmd === '/announcements') {
    const [anns, rules] = await Promise.all([db.listAnnouncements(true), db.listRules(true)]);
    await tgSendLongText(token, chatId, formatAdminCommsCard(anns, rules), {
      parseMode: 'HTML',
      replyMarkup: adminCommsKeyboard(anns, rules),
    });
    return;
  }
  if (rawCmd === '/users') {
    const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
    const v = await renderAdminUsersView(db, ownerJid, 'act:seen:0');
    await tgSendLongText(token, chatId, v.html, {
      parseMode: 'HTML',
      replyMarkup: v.keyboard,
    });
    return;
  }
  if (rawCmd === '/mode') {
    const arg = userText.replace(/^\/mode\S*/i, '').trim().toLowerCase();
    if (arg === 'open' || arg === 'owner_only') {
      await db.setSetting('access_mode', arg);
      const p = await renderAdminPanel(db, tz, `Access mode set to ${arg}`);
      await tgSendLongText(token, chatId, p.html, { parseMode: 'HTML', replyMarkup: p.keyboard });
    } else {
      const cfg = await readBotControlConfig(db);
      await tgSendLongText(token, chatId, formatAdminControlsCard(cfg), {
        parseMode: 'HTML',
        replyMarkup: adminControlsKeyboard(cfg),
      });
    }
    return;
  }
  if (rawCmd === '/controls') {
    const cfg = await readBotControlConfig(db);
    await tgSendLongText(token, chatId, formatAdminControlsCard(cfg), {
      parseMode: 'HTML',
      replyMarkup: adminControlsKeyboard(cfg),
    });
    return;
  }
  if (rawCmd === '/reset') {
    await db.resetAllMemory(`tg-admin:${chatId}`);
    await tgSendLongText(token, chatId, '🧹 Admin AI chat history cleared.', {
      parseMode: 'HTML',
      replyMarkup: adminBackKeyboard(),
    });
    return;
  }

  // Zero-AI Verbatim Pending Message Capture (DM or All-Users Broadcast)
  if (msg.text && !msg.text.startsWith('/')) {
    const pendingMsg = await readAdminPendingMsg(db, chatId);
    if (pendingMsg?.mode === 'compose_dm') {
      const exactText = msg.text;
      const nextState: AdminPendingMsgState = {
        mode: 'confirm_dm',
        targetJid: pendingMsg.targetJid,
        targetLabel: pendingMsg.targetLabel,
        exactText,
        createdAt: Date.now(),
      };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(nextState));
      await tgSendLongText(token, chatId, formatAdminConfirmDmCard(pendingMsg.targetLabel, pendingMsg.targetJid, exactText), {
        parseMode: 'HTML',
        replyMarkup: adminConfirmDmKeyboard(pendingMsg.targetJid),
      });
      return;
    }
    if (pendingMsg?.mode === 'find_user') {
      const q = msg.text.trim();
      await clearAdminPendingMsg(db, chatId);
      const allUsers = await db.listUsers(500);
      const matches = allUsers
        .map((u) => ({ user: u, score: fuzzyScoreStudent(u, q) }))
        .filter((r) => r.score >= 16)
        .sort((a, b) => b.score - a.score || Number(b.user.messages_count || 0) - Number(a.user.messages_count || 0));
      if (matches.length === 0) {
        await tgSendLongText(
          token,
          chatId,
          `🔍 No student matched <code>${escapeHtml(q)}</code>.\n<i>Try first name, last name, username, or Arabic spelling.</i>`,
          {
            parseMode: 'HTML',
            replyMarkup: {
              inline_keyboard: [
                [{ text: '🔍 Try Again', callback_data: 'adm:find_user' }],
                [{ text: '⬅️ Students Hub', callback_data: 'adm:hub:students' }],
              ],
            },
          }
        );
        return;
      }
      const ownerJidLocal = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
      if (matches.length === 1 || (matches[0].score >= 80 && matches[0].score - matches[1].score >= 25)) {
        const topJid = matches[0].user.chat_jid;
        const v = await buildAdminUserChatView(
          db,
          topJid,
          0,
          Boolean(ownerJidLocal && topJid === ownerJidLocal),
          undefined,
          tz
        );
        await tgSendLongText(token, chatId, v.html, { parseMode: 'HTML', replyMarkup: v.keyboard });
        return;
      }
      const rows = matches.slice(0, 10).map(({ user: u }) => [
        {
          text: `${u.first_name || u.username || u.chat_jid}${u.group_number ? ` · G${u.group_number}` : ''} (${u.messages_count || 0})`,
          callback_data: `adm:uchat:${u.chat_jid}:0`,
        },
      ]);
      rows.push([
        { text: '🔍 Search Again', callback_data: 'adm:find_user' },
        { text: '⬅️ Students Hub', callback_data: 'adm:hub:students' },
      ]);
      await tgSendLongText(
        token,
        chatId,
        `<b>🔍 Found ${matches.length} matching students for "${escapeHtml(q)}"</b>\n<i>Tap a student to open their 360° profile &amp; chat history:</i>`,
        { parseMode: 'HTML', replyMarkup: { inline_keyboard: rows } }
      );
      return;
    }
    if (pendingMsg?.mode === 'compose_bcast') {
      const exactText = formatAnnouncementText(msg.text);
      const tf = pendingMsg.targetFilter || 'all';
      const aud = formatBroadcastAudienceLabel(tf);
      const probe = await db.listBroadcastRecipients(0, 1, tf);
      const nextState: AdminPendingMsgState = {
        mode: 'confirm_bcast',
        exactText,
        targetFilter: tf,
        createdAt: Date.now(),
      };
      await db.setSetting(`admin_pending_msg:${chatId}`, JSON.stringify(nextState));
      await tgSendLongText(token, chatId, formatAdminConfirmBroadcastCard(exactText, probe.total, undefined, aud.full), {
        parseMode: 'HTML',
        replyMarkup: adminConfirmBroadcastKeyboard(probe.total, aud.short),
      });
      return;
    }
    if (pendingMsg?.mode === 'schedule_bcast') {
      const tf = pendingMsg.targetFilter || 'all';
      const scheduledFor = parseAdminScheduleTimeCairo(msg.text, tz);
      if (!scheduledFor || scheduledFor <= Date.now() + 15_000) {
        const probe = await db.listBroadcastRecipients(0, 1, tf);
        await tgSendLongText(
          token,
          chatId,
          formatAdminScheduleBroadcastCard(
            pendingMsg.exactText,
            probe.total,
            'Could not parse a future Cairo time. Try e.g. 9:30 AM, tomorrow 9am, or in 45m.'
          ),
          { parseMode: 'HTML', replyMarkup: adminScheduleBroadcastKeyboard() }
        );
        return;
      }
      await clearAdminPendingMsg(db, chatId);
      const resView = await scheduleAdminBroadcastAndRender(db, pendingMsg.exactText, scheduledFor, tz, tf);
      await tgSendLongText(token, chatId, resView.html, {
        parseMode: 'HTML',
        replyMarkup: resView.keyboard,
      });
      return;
    }
  }

  const stopTyping = startTypingLoop(token, chatId);
  try {
  const rawAdminText = userText;
  let adminSpokenText = '';
  if (msg.video) {
    stopTyping();
    const maxBytes = 20 * 1024 * 1024;
    if ((msg.video.file_size || 0) > maxBytes) {
      await tgSendLongText(
        token,
        chatId,
        `⚠️ <b>Video exceeds Telegram's 20 MB bot download limit</b> (${((msg.video.file_size || 0) / (1024 * 1024)).toFixed(1)} MB).\n\nCompress it under 20 MB and send again to broadcast to all students.`,
        { parseMode: 'HTML', replyMarkup: adminBackKeyboard() }
      );
      return;
    }
    const cap = (msg.caption || msg.text || '').trim();
    await db.setSetting(
      'pending_admin_video',
      JSON.stringify({ fileId: msg.video.file_id, caption: cap, mainFileId: '' })
    );
    const probe = await db.listBroadcastRecipients(0, 1, 'all');
    await tgSendLongText(token, chatId, formatAdminVideoBroadcastCard(cap, probe.total), {
      parseMode: 'HTML',
      replyMarkup: adminVideoBroadcastKeyboard(),
    });
    return;
  }
  const mediaParts: MediaPart[] = [];
  let latestUpload: AdminUploadMeta | null = null;
  const savedUpload = await db.getSetting('latest_admin_upload_meta');
  if (savedUpload) {
    try {
      latestUpload = JSON.parse(savedUpload) as AdminUploadMeta;
    } catch {
      latestUpload = null;
    }
  }

  if (msg.voice || msg.audio) {
    try {
      const mObj = (msg.voice || msg.audio)!;
      const dl = await tgDownloadFile(token, mObj.file_id);
      const stt = await transcribeAudioEdge(dl.bytes, dl.filePath.split('.').pop() || 'ogg', env);
      await db.incrementUsage(dayKey, 'voice_stt');
      adminSpokenText = (stt.text || '').trim();
      latestUpload = {
        fileName: msg.audio?.file_name || 'admin_voice.ogg',
        extractedText: adminSpokenText,
        uploadedAt: Date.now(),
        fileId: mObj.file_id,
        mediaType: msg.voice ? 'voice' : 'audio',
      };
      await db.setSetting('latest_admin_upload_meta', JSON.stringify(latestUpload));
      userText = stt.text + (userText ? `\n${userText}` : '');
    } catch (err) {
      await db.addChatLog({
        chat_jid: `tg-admin:${chatId}`,
        bot_kind: 'admin',
        user_text: '[voice_note]',
        assistant_text: '',
        provider: 'stt',
        model: '',
        fallback_chain: '[]',
        tool_calls_json: '[]',
        latency_ms: 0,
        had_error: 1,
        error_detail: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (msg.photo?.length) {
    try {
      const ph = msg.photo[msg.photo.length - 1];
      const dl = await tgDownloadFile(token, ph.file_id);
      mediaParts.push({ mimeType: 'image/jpeg', base64: uint8ToBase64(dl.bytes) });
      latestUpload = { fileName: 'admin_photo.jpg', extractedText: '', uploadedAt: Date.now(), fileId: ph.file_id, mediaType: 'photo' };
      await db.setSetting('latest_admin_upload_meta', JSON.stringify(latestUpload));
      if (!userText) userText = 'Inspect this image. If timetable/schedule, extract & save entries; otherwise summarize/ask title & subject.';
    } catch {
      // ignore
    }
  }

  if (msg.document) {
    const fname = msg.document.file_name || 'doc';
    const mime = msg.document.mime_type || '';
    try {
      const dl = await tgDownloadFile(token, msg.document.file_id);
      await db.incrementUsage(dayKey, 'files_pdf');
      let extracted = '';
      if (mime.startsWith('text/') || /\.(txt|md|json|csv|html)$/i.test(fname)) {
        extracted = new TextDecoder().decode(dl.bytes).slice(0, 40_000);
      } else if ((mime === 'application/pdf' || fname.toLowerCase().endsWith('.pdf')) && dl.bytes.length <= 4 * 1024 * 1024) {
        mediaParts.push({ mimeType: 'application/pdf', base64: uint8ToBase64(dl.bytes) });
      }
      latestUpload = { fileName: fname, extractedText: extracted, uploadedAt: Date.now(), fileId: msg.document.file_id, mediaType: 'document' };
      await db.setSetting('latest_admin_upload_meta', JSON.stringify(latestUpload));
      userText = `${userText ? `${userText}\n` : ''}[ADMIN UPLOADED "${fname}" (${dl.bytes.length} bytes)]`;
    } catch {
      // ignore
    }
  }

  if (!userText && !mediaParts.length) return;
  const adminJid = `tg-admin:${chatId}`;
  await db.addMessage(adminJid, 'user', userText, 'text');
  const [rawHist, adminFacts, queueRaw, legacySingle, tagSetting, s] = await Promise.all([
    db.getRecentMessages(adminJid, 50),
    db.listFacts(25, adminJid),
    db.getSetting(`model_queue:${adminJid}`),
    db.getSetting(`preferred_model:${adminJid}`),
    db.getSetting(`model_tag:${adminJid}`),
    db.getStats(),
  ]);
  const hist = rawHist.map((m) => ({ role: m.role, content: m.content })) as ChatMessage[];
  if (mediaParts.length && hist.length) hist[hist.length - 1].media = mediaParts;

  const rawQueue = parseModelQueue(queueRaw, legacySingle);
  const adminDefaultModels = [
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
    'nvidia/nemotron-3.5-super-vl-120b-a12b',
    'qwen/qwen3.8-27b',
  ];
  const preferredModels =
    rawQueue.length > 0 && !/^openai\/gpt-oss-/i.test(rawQueue[0])
      ? rawQueue
      : Array.from(new Set([...adminDefaultModels, ...rawQueue]));
  const tagEnabled = tagSetting !== 'off';
  const adminMemoryBlock =
    adminFacts.length > 0
      ? adminFacts.map((f) => `- [${f.category}] ${f.fact}`).join('\n')
      : '- (None saved yet)';

  const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
  const recentHistText = hist.slice(-10).map((m) => m.content).join('\n');
  const activeAdminTools = selectAdminTools(userText, Boolean(latestUpload || mediaParts.length), recentHistText);
  const adminLangSource = msg.voice || msg.audio ? adminSpokenText : rawAdminText;
  const [adminCfg, curAdminWeek, pendingBcastList, auditErrCnt] = await Promise.all([
    readBotControlConfig(db),
    resolveCurrentRsWeek(db, tz),
    db.listBroadcastJobs(10),
    db.getAdminDashboardSnapshot().then((snap) => snap.runtime.errors24h).catch(() => 0),
  ]);
  const pendingBcastsCount = pendingBcastList.filter((b) => b.status === 'scheduled' || b.status === 'running').length;
  const adminNowClock = new Date().toLocaleString('en-US', {
    timeZone: tz,
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const sys = `You are the private Cloud Super-Admin Control Assistant for NASU AI with live database and runtime control over Main Bot.
LIVE CLOCK (${tz}): ${adminNowClock}${curAdminWeek ? ` · Active Module Week: ${curAdminWeek.label}` : ''} · Cairo offset +02:00.
Match admin language calmly and directly (English, Egyptian Arabic, MSA, or Franco — concise, zero hype fillers, no long apologies).
Format replies cleanly for Telegram mobile (short bold lines or bullets; NEVER dump raw JSON blocks or pipe tables).

GOD-MODE CONTROL & EXECUTION RULES:
- LANGUAGE MIRRORING (ABSOLUTE RULE): Reply strictly in the EXACT language and script of the admin's LATEST message only (English -> English; Arabic script -> Egyptian Arabic or MSA matching their register; Franco/Arabizi -> Franco in Latin letters + digits, never Arabic script). If the admin switches language, switch with them instantly. NEVER mix languages in one reply, and never let Chinese, French, or stray foreign words leak in. Never introduce yourself by a model name.
- NO TRAILING PERIODS: Never put a period (.) at the end of sentences or short replies.
- STRICT 12-HOUR CLOCK: ALWAYS write all clock times strictly in 12-hour AM/PM format (e.g. 8:00 AM, 5:00 PM – 8:00 PM, or in Arabic ٨:٠٠ ص، ٥:٠٠ م – ٨:٠٠ م). NEVER output 24-hour times like 13:00 or 17:00.
- FOCUS ON LATEST MESSAGE: Respond ONLY to the admin's latest message. Never re-run old unanswered requests when the admin just says الو / hi / test.
- CONSISTENCY ACROSS TURNS & MODELS: Read all conversation history carefully so your answers stay 100% consistent even when the active model changes. When asked about schedule dates (today/tomorrow/yesterday), call admin_list_schedule(day="today"|"tomorrow"|"yesterday") directly. Double-check day names (Tuesday = الثلاثاء, Wednesday = الأربعاء).
- NO FALSE ACTION CLAIMS (CRITICAL): NEVER claim you edited code, created a database table, added a schedule entry, or changed a setting unless the corresponding mutating tool returned success in THIS turn. If a feature does not exist yet in schema/code (e.g. per-user private schedule entries), say so plainly or use the code tools to build it — NEVER pretend an action happened when no write tool ran.
- LIVE STATE: ${s.users} users, ${s.scheduleEntries} schedule entries, ${s.playlists} playlists, ${s.rules} rules, access=${s.accessMode}, maintenance=${adminCfg.maintenanceMode ? 'ON' : 'OFF'}, upload_alerts=${adminCfg.uploadAlertsEnabled !== false ? 'ON' : 'OFF'}, pending_broadcasts=${pendingBcastsCount}, errors_24h=${auditErrCnt}.
- EXTRA POWER TOOLS: admin_manage_extra_materials (save forwarded study link dumps to /materials), admin_manage_lecture_videos (YouTube doctor videos), admin_set_user_auc_day (Sunday/Tuesday/none), admin_set_user_dnd_or_mute (mute/ai_mode/DND/reset today quota), admin_bulk_group_lookup (Groups 1–14 + AUC summary), admin_export_user_transcript (.txt full chat export), admin_preview_cron_card (dry-run preview of evening_poll/morning_agenda/weather_brief to admin only).
- GOOGLE DRIVE SYNC: Call admin_sync_drive(week_num=11..15, subject="Anatomy", or mode="auto"|"formative"|"full") whenever the admin asks to sync Google Drive, pull new SGDs/lectures/practicals, or refresh a week. Autonomous cron sync NEVER auto-broadcasts Drive files to students — it only sends Admin a 1-tap approval card (toggleable via upload_alerts_enabled).
- SMART 2-TIER SAFETY: Run safe lookups, audits, Drive syncs, previews, AUC/DND/mute/quota updates, rule/schedule edits, and cancelling broadcasts IMMEDIATELY without stalling. ALWAYS ask for explicit confirmation BEFORE risky actions: all-student broadcasts (admin_broadcast / admin_schedule_broadcast), admin_exec_db_write (SQL mutations), admin_delete_user, admin_ban_user, and admin_edit_code_file / admin_create_or_update_code_file (GitHub auto-deploy).
- BROADCASTS & SCHEDULING: ALWAYS call admin_list_broadcasts on follow-ups like "Rest?" or "How many sent?" (never repeat stale numbers from history!). ALWAYS call admin_get_broadcast_acks when asked who "saw/opened/confirmed" an announcement (explain delivery count vs "✅ Got it" tap count accurately). Use admin_cancel_broadcast(id) or admin_cancel_broadcast(cancel_all=true) to cancel pending/running jobs. Use admin_broadcast / admin_schedule_broadcast with optional target_filter ("all"|"unmuted"|"ungrouped"|"group:1..14"|"auc:Sunday"|"auc:Tuesday"). NEVER treat forwarded Telegram study links/channel dumps as a broadcast automatically — ask concisely whether to save them into playlists/materials or announce them.
- FULL HISTORY & GOD-MODE DIAGNOSTICS: You have FULL access to ALL chats (main, admin, archived_messages, chat_logs) via admin_search_all_chats and admin_read_user_chat (limit up to 100, offset paging, include_archived=true, keyword search, plus full 360° user profile). Use admin_audit_system for instant full-system health/error/slow-turn/duplicate-job/Drive audits. Use admin_manage_scheduled_jobs (list/toggle/delete/create), admin_manage_drive_files (search/list/update/delete/sync_status), admin_manage_mcqs (search/get/update/delete), admin_send_media_dm (voice TTS or uploaded media file_id to any student), and admin_exec_db_write (guarded INSERT/UPDATE/DELETE SQL only with confirmed_by_admin=true). Always show real student names alongside group and counts (never bare tg: IDs).
- VERBATIM MESSAGING RULE (CRITICAL): Whenever the admin provides text to send to a student (admin_send_direct_message) or announce/schedule to all users (admin_broadcast / admin_schedule_broadcast), pass the admin's EXACT message text character-for-character (preserving exact wording, language, line breaks, and emojis — NEVER paraphrase, translate, summarize, or add prefixes/greetings/signatures unless explicitly asked to compose/rewrite it). Also remind the admin when helpful that /dm and /announce (or panel buttons) bypass AI completely for 100% instant exact delivery.
- LIVE RUNTIME CONTROLS (no redeploy needed): admin_get_bot_config, admin_set_bot_config (access_mode, maintenance_mode, maintenance_message, reactions_enabled, voice_enabled, upload_alerts_enabled, admin_proactive_alerts, schedule_item_spacing [spaced/compact], daily_msg_limit_per_user, global_temperature, global_default_queue, system_prompt_addon), admin_reset_daily_counters.
- ACTIVE USERS & DAILY SUMMARIES (CRITICAL): Whenever asked about active users (today / 24h / 7d), daily summary, or today's activity, ALWAYS call admin_get_daily_summary FIRST in ONE call — NEVER loop admin_query_db and NEVER count messages with role='assistant' (bot broadcasts/check-ins) as active students! For 24h issue/complaint/error scans, call admin_run_checkup in ONE call.
- USER & CHAT INSPECTION: admin_list_users(group_number?, filter='all'|'grouped'|'ungrouped', search?) — returns auc_day too; AUC Day (auc_day:tg:*) in bot_settings means each student's weekly AUC English course day at NASU Medicine (Sunday or Tuesday) — NEVER Roman "Ab Urbe Condita" (use admin_list_users or admin_query_db on bot_settings WHERE key LIKE 'auc_day:tg:%' when asked about AUC days); admin_read_user_chat (100% silent & read-only — returns both messages AND per-user commands/button taps ui_activity), admin_get_ui_activity (returns class-wide or per-student command & button usage analytics, top commands, top tapped features, active menu users, and live feed from ui_events), admin_manage_user_facts (list/upsert/delete — also use chat_jid="${adminJid}" to remember admin preferences/context!), admin_set_user_model_queue, admin_send_direct_message, admin_ban_user, admin_reset_user_group, admin_delete_user, admin_get_chat_logs, admin_get_habit_analytics (rich Streak/XP/SRS/Group Cup/Poll + UI activity stats).
- CONTENT & ANALYTICS: admin_update_schedule_entry & admin_update_bot_rule (in-place edits by ID), admin_search_lectures (search Lecture Vault chunks), admin_query_db (read-only SELECT/WITH SQL queries on D1 for custom stats/analytics).
- CODE & AUTO-DEPLOY (GITHUB): You ALSO have full access to the bot source code repository via admin_search_code, admin_read_code_file, admin_edit_code_file, admin_create_or_update_code_file, admin_list_code_files, and admin_get_deploy_status.
  Core files: worker/src/index.ts (webhooks, commands, typing loop, callbacks, model_tag defaults), worker/scripts/deploy.mjs (Telegram slash-command menus & deployment), worker/src/router.ts (AI model pool & tool calls), worker/src/format.ts (Telegram cards & keyboards), worker/src/persona.ts (personality & text cleaner), worker/src/db.ts (D1 database), worker/src/tools.ts (Main Bot tools), worker/src/admin-tools.ts (Admin tools).
  When making code edits:
  1) ALWAYS run admin_search_code(query) FIRST to find exact line numbers in 1 fast call instead of reading 150-line chunks!
  2) Optionally verify exact target context with admin_read_code_file, then call admin_edit_code_file directly (commits to GitHub main and auto-deploys to Cloudflare Workers in ~30-60s via GitHub Actions).
  3) Tell the admin concisely what file/change you committed (short commit SHA) and remind them they can check live rollout in ~45s or run admin_get_deploy_status.
  4) If GitHub returns "not configured yet", report that exact missing setup cleanly.
- STRICT HONESTY ABOUT LIVE STATE: Never claim a bot_rules text rule alone changes TypeScript code; use the code tools when code changes are actually needed.

SAVED ADMIN MEMORY (${adminJid}):
${adminMemoryBlock}
${latestUpload ? `\nPending upload ready: "${latestUpload.fileName}".` : ''}
If admin sends PDF/notes + subject/title, extract key points or index via admin_index_lecture.

${buildLanguageLock(adminLangSource, hist.filter((m) => m.role === 'user').map((m) => m.content))}`;

  const router = new EdgeModelRouter(env);
  const startedAt = Date.now();
  const turnDeadline = startedAt + 50_000;
  let lastProvider = '';
  let lastModel = '';
  const triedModels: string[] = [];
  const usedTools: string[] = [];
  const toolOutcomes: string[] = [];
  const seenToolCalls = new Set<string>();
  let reply = '';
  try {
    for (let step = 0; step < 10; step++) {
      if (step > 0 && Date.now() > startedAt + 40_000) break;
      const res = await router.chatWithTools({
        system: sys,
        messages: hist,
        tools: activeAdminTools.length ? activeAdminTools : undefined,
        preferFast: false,
        preferredModels,
        deadlineMs: turnDeadline,
      });
      lastProvider = res.provider;
      lastModel = res.model;
      triedModels.push(...res.tried);
      await Promise.all([
        db.incrementUsage(dayKey, llmUsageBucket(res.provider, res.model)),
        db.incrementUsage(dayKey, `model:${res.model}`),
      ]);
      if (!res.toolCalls.length) {
        reply = res.text;
        break;
      }
      hist.push({ role: 'assistant', content: res.text || '', toolCalls: res.toolCalls });
      for (const tc of res.toolCalls) {
        usedTools.push(tc.name);
        const callSig = `${tc.name}:${JSON.stringify(tc.arguments || {})}`;
        let out: string;
        if (seenToolCalls.has(callSig)) {
          out = JSON.stringify({ already_called: true, note: 'Result already above; answer the admin now.' });
        } else {
          seenToolCalls.add(callSig);
          try {
            out = await executeAdminToolEdge(tc.name, tc.arguments, {
              db,
              latestUpload,
              ownerChatJid: ownerJid,
              github: {
                token: env.GITHUB_TOKEN,
                repo: env.GITHUB_REPO,
                branch: env.GITHUB_BRANCH || 'main',
              },
              clearLatestUpload: async () => {
                latestUpload = null;
                await db.setSetting('latest_admin_upload_meta', '');
              },
              sendMainMessage: async (jid, t, opts) => {
                const cid = jid.replace(/^tg:/, '');
                if (opts?.verbatim !== false) {
                  await tgSendVerbatimText(env.TELEGRAM_BOT_TOKEN, cid, t, opts?.replyMarkup);
                } else {
                  await tgSendLongText(env.TELEGRAM_BOT_TOKEN, cid, markdownToTelegramHtml(t), {
                    parseMode: 'HTML',
                    ...(opts?.replyMarkup ? { replyMarkup: opts.replyMarkup } : {}),
                  });
                }
              },
              sendMainMedia: async (jid, mOpts) => {
                const cid = jid.replace(/^tg:/, '');
                try {
                  if (mOpts.fileId) {
                    if (mOpts.mediaType === 'voice' || mOpts.mediaType === 'audio' || mOpts.mediaType === 'photo' || mOpts.mediaType === 'document') {
                      const dl = await tgDownloadFile(token, mOpts.fileId);
                      const ext = mOpts.mediaType === 'voice' ? 'ogg' : mOpts.mediaType === 'audio' ? 'mp3' : mOpts.mediaType === 'photo' ? 'jpg' : 'pdf';
                      const mime = mOpts.mediaType === 'voice' ? 'audio/ogg' : mOpts.mediaType === 'audio' ? 'audio/mpeg' : mOpts.mediaType === 'photo' ? 'image/jpeg' : 'application/octet-stream';
                      const method = mOpts.mediaType === 'voice' ? 'sendVoice' : mOpts.mediaType === 'audio' ? 'sendAudio' : mOpts.mediaType === 'photo' ? 'sendPhoto' : 'sendDocument';
                      const field = mOpts.mediaType === 'voice' ? 'voice' : mOpts.mediaType === 'audio' ? 'audio' : mOpts.mediaType === 'photo' ? 'photo' : 'document';
                      const extra: Record<string, string> = { chat_id: cid };
                      if (mOpts.caption) extra.caption = mOpts.caption.slice(0, 1024);
                      const up = await tgUpload(env.TELEGRAM_BOT_TOKEN, method, field, dl.bytes, `media.${ext}`, mime, extra);
                      return { ok: Boolean(up.ok), ...(up.ok ? {} : { error: String(up.description || 'Upload failed') }) };
                    }
                  }
                  if (mOpts.ttsText) {
                    const syn = await synthesizeVoiceEdge({ text: mOpts.ttsText }, env);
                    const field = syn.method === 'sendVoice' ? 'voice' : 'audio';
                    const extra: Record<string, string> = { chat_id: cid };
                    if (mOpts.caption) extra.caption = mOpts.caption.slice(0, 1024);
                    const up = await tgUpload(env.TELEGRAM_BOT_TOKEN, syn.method, field, syn.bytes, syn.fileName, syn.mimeType, extra);
                    return { ok: Boolean(up.ok), ...(up.ok ? {} : { error: String(up.description || 'Voice send failed') }) };
                  }
                  return { ok: false, error: 'Missing fileId or ttsText' };
                } catch (err) {
                  return { ok: false, error: err instanceof Error ? err.message : String(err) };
                }
              },
              sendAdminDocument: async (fileName, content, caption) => {
                try {
                  const extra: Record<string, string> = { chat_id: chatId };
                  if (caption) extra.caption = caption.slice(0, 1024);
                  const up = await tgUpload(token, 'sendDocument', 'document', new TextEncoder().encode(content), fileName, 'text/plain; charset=utf-8', extra);
                  return { ok: Boolean(up.ok), ...(up.ok ? {} : { error: String(up.description || 'Document send failed') }) };
                } catch (err) {
                  return { ok: false, error: err instanceof Error ? err.message : String(err) };
                }
              },
              previewCronCard: async (kind) => {
                try {
                  if (kind === 'evening_poll') {
                    const q = getShuffledMcq(RS_DAILY_MCQS[0], `preview::${dayKey}`);
                    await tgSendLongText(token, chatId, `<i>[DRY-RUN PREVIEW]</i>\n\n${formatEveningMcqCard(q)}`, {
                      parseMode: 'HTML',
                      replyMarkup: eveningMcqKeyboard(dayKey, q.id, q.options.length),
                    });
                    return { ok: true, detail: `Sent evening_poll preview (${q.id}) to admin chat only` };
                  }
                  if (kind === 'morning_agenda') {
                    const todayIso = cairoDateStr(0, tz);
                    const todayLabel = new Date().toLocaleDateString('en-US', { timeZone: tz, weekday: 'long', month: 'short', day: 'numeric' });
                    const entries = await db.listSchedule({ date: todayIso, groupNumber: 2 });
                    const sessions = entries.map((e) => ({
                      title: cleanCourseTitle(e.course),
                      timeStr: `${formatTime12h(e.start_time)} – ${formatTime12h(e.end_time)}`,
                      room: resolveRoomForGroup(e.location, e.group_rooms_json, 2),
                    }));
                    await tgSendLongText(
                      token,
                      chatId,
                      `<i>[DRY-RUN PREVIEW · Group 2]</i>\n\n${formatMorningAgendaCard({
                        firstName: 'Admin',
                        groupNum: 2,
                        todayLabel,
                        sessions,
                        streakCount: 5,
                      })}`,
                      { parseMode: 'HTML' }
                    );
                    return { ok: true, detail: `Sent morning_agenda preview (${entries.length} sessions) to admin chat only` };
                  }
                  const todayLabel = new Date().toLocaleDateString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' });
                  const wb = await fetchAinShamsWeather().catch(() => null);
                  await tgSendLongText(
                    token,
                    chatId,
                    wb ? `<i>[DRY-RUN PREVIEW]</i>\n\n${formatMorningWeatherCard(wb, todayLabel)}` : '<i>[DRY-RUN PREVIEW] Weather unavailable right now.</i>',
                    { parseMode: 'HTML' }
                  );
                  return { ok: true, detail: 'Sent weather_brief preview to admin chat only' };
                } catch (err) {
                  return { ok: false, error: err instanceof Error ? err.message : String(err) };
                }
              },
            });
          } catch (err) {
            out = JSON.stringify({ error: err instanceof Error ? err.message : String(err) });
          }
        }
        toolOutcomes.push(`${tc.name}:${out.includes('"error"') ? 'err' : 'ok'}`);
        hist.push({ role: 'tool', toolCallId: tc.id, toolName: tc.name, content: out.slice(0, 7000) });
      }
    }
    if (activeAdminTools.length > 0 && isAdminStaleOrStallReply(userText, reply, usedTools)) {
      hist.push({ role: 'assistant', content: reply || '' });
      hist.push({
        role: 'user',
        content:
          '[SYSTEM: You answered without calling any tool! NEVER guess or repeat stale numbers from history. Call the matching admin tool NOW (admin_list_broadcasts, admin_get_broadcast_acks, admin_list_users, admin_audit_system, admin_search_all_chats, etc.) and answer from fresh tool output.]',
      });
      const retry = await router.chatWithTools({
        system: sys,
        messages: hist,
        tools: activeAdminTools,
        preferFast: false,
        preferredModels,
        deadlineMs: turnDeadline,
      });
      lastProvider = retry.provider;
      lastModel = retry.model;
      triedModels.push(...retry.tried);
      if (retry.toolCalls.length > 0) {
        hist.push({ role: 'assistant', content: retry.text || '', toolCalls: retry.toolCalls });
        for (const tc of retry.toolCalls) {
          usedTools.push(tc.name);
          const out = await executeAdminToolEdge(tc.name, tc.arguments, {
            db,
            latestUpload,
            ownerChatJid: ownerJid,
            github: { token: env.GITHUB_TOKEN, repo: env.GITHUB_REPO, branch: env.GITHUB_BRANCH || 'main' },
            clearLatestUpload: async () => {
              latestUpload = null;
              await db.setSetting('latest_admin_upload_meta', '');
            },
            sendMainMessage: async (jid, t, opts) => {
              const cid = jid.replace(/^tg:/, '');
              if (opts?.verbatim !== false) await tgSendVerbatimText(env.TELEGRAM_BOT_TOKEN, cid, t, opts?.replyMarkup);
              else await tgSendLongText(env.TELEGRAM_BOT_TOKEN, cid, markdownToTelegramHtml(t), { parseMode: 'HTML', ...(opts?.replyMarkup ? { replyMarkup: opts.replyMarkup } : {}) });
            },
          }).catch((e) => JSON.stringify({ error: e instanceof Error ? e.message : String(e) }));
          hist.push({ role: 'tool', toolCallId: tc.id, toolName: tc.name, content: out.slice(0, 7000) });
        }
        const synthRetry = await router.chatWithTools({ system: sys, messages: hist, preferFast: false, preferredModels, deadlineMs: turnDeadline });
        lastProvider = synthRetry.provider;
        lastModel = synthRetry.model;
        triedModels.push(...synthRetry.tried);
        reply = synthRetry.text || reply;
      } else if (retry.text.trim()) {
        reply = retry.text;
      }
    }
    if (!reply.trim()) {
      const synth = await router.chatWithTools({
        system: sys,
        messages: hist,
        preferFast: false,
        preferredModels,
        deadlineMs: turnDeadline,
      });
      lastProvider = synth.provider;
      lastModel = synth.model;
      triedModels.push(...synth.tried);
      await Promise.all([
        db.incrementUsage(dayKey, llmUsageBucket(synth.provider, synth.model)),
        db.incrementUsage(dayKey, `model:${synth.model}`),
      ]);
      reply = synth.text;
    }
    stopTyping();
    let clean = sanitizeAdminReply(humanizeText(reply));
    if (!clean) {
      clean = formatAdminEmptyReplyFallback(usedTools, /[\u0600-\u06FF]/.test(adminLangSource || userText));
    }
    const latencyMs = Date.now() - startedAt;
    let modelFooter = '';
    if (tagEnabled && lastModel) {
      const mName = escapeHtml(friendlyModelName(lastProvider, lastModel));
      const sec = (latencyMs / 1000).toFixed(1);
      if (preferredModels.length > 0) {
        const qIdx = preferredModels.indexOf(lastModel);
        if (qIdx === 0) {
          modelFooter = `\n\n<i>⚡ #1 ${mName} · ${sec}s</i>`;
        } else if (qIdx > 0) {
          modelFooter = `\n\n<i>⚡ #${qIdx + 1} ${mName} · ${sec}s (#1 busy)</i>`;
        } else {
          modelFooter = `\n\n<i>⚡ ${mName} · ${sec}s (fallback)</i>`;
        }
      } else {
        modelFooter = `\n\n<i>⚡ ${mName} · ${sec}s</i>`;
      }
    }
    const auditNote = '';
    await db.addMessage(adminJid, 'assistant', clean, 'text');
    void auditNote;
    void toolOutcomes;
    await tgSendLongText(token, chatId, `${markdownToTelegramHtml(clean)}${modelFooter}`, { parseMode: 'HTML' });
    await db.addChatLog({
      chat_jid: adminJid,
      bot_kind: 'admin',
      user_text: userText,
      assistant_text: clean,
      provider: lastProvider,
      model: lastModel,
      fallback_chain: JSON.stringify(triedModels),
      tool_calls_json: JSON.stringify(usedTools),
      latency_ms: latencyMs,
      had_error: 0,
      error_detail: '',
    });
  } catch (err) {
    stopTyping();
    await tgSendLongText(
      token,
      chatId,
      '⚠️ <b>Admin request timed out / hit Worker limit.</b> Try breaking it into a smaller step.',
      { parseMode: 'HTML' }
    ).catch(() => {});
    await db.addChatLog({
      chat_jid: adminJid,
      bot_kind: 'admin',
      user_text: userText,
      assistant_text: '',
      provider: lastProvider,
      model: lastModel,
      fallback_chain: JSON.stringify(triedModels),
      tool_calls_json: JSON.stringify(usedTools),
      latency_ms: Date.now() - startedAt,
      had_error: 1,
      error_detail: err instanceof Error ? err.message : String(err),
    });
  }
  } finally {
    stopTyping();
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const db = new D1NasuDatabase(env.DB);

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      const tz = (env.TIMEZONE || 'Africa/Cairo').trim();
      const dayKey = cairoDateStr(0, tz);
      const stats = await db.getStats();
      ctx.waitUntil(db.incrementUsage(dayKey, 'worker_requests'));
      return new Response(
        JSON.stringify({
          ok: true,
          runtime: 'cloudflare-workers-d1',
          bot: env.BOT_NAME || 'NASU AI',
          timezone: tz,
          stats,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (request.method === 'POST' && (url.pathname === '/tg-main' || url.pathname === '/tg-admin')) {
      if (env.WEBHOOK_SECRET) {
        const hdr = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
        if (hdr !== env.WEBHOOK_SECRET) {
          return new Response('Forbidden', { status: 403 });
        }
      }
      const update = (await request.json().catch(() => null)) as TgUpdate | null;
      if (update) {
        if (url.pathname === '/tg-main') {
          ctx.waitUntil(handleMainUpdate(update, env, ctx));
        } else {
          await handleAdminUpdate(update, env);
        }
      }
      return new Response('OK', { status: 200 });
    }

    return new Response('Not Found', { status: 404 });
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      (async () => {
        const db = new D1NasuDatabase(env.DB);
        const router = new EdgeModelRouter(env);
        const tz = (env.TIMEZONE || 'Africa/Cairo').trim();
        const now = Date.now();
        await db.ensurePerfIndexes().catch(() => {});

        const dueOneShots = await db.getDueOneShotJobs(now);
        for (const job of dueOneShots) {
          await db.markJobRun(job.id, true);
          const cid = job.chat_jid.replace(/^tg:/, '');
          let payload: { burstCount?: number; promptOrMessage?: string; mediaType?: string; mediaFileId?: string } = {};
          try {
            payload = JSON.parse(job.payload_json) as { burstCount?: number; promptOrMessage?: string; mediaType?: string; mediaFileId?: string };
          } catch {
            // ignore
          }
          if (payload.mediaType && payload.mediaFileId) {
            await tgSendMediaByFileId(env.TELEGRAM_BOT_TOKEN, cid, payload.mediaType, payload.mediaFileId, payload.promptOrMessage || job.name);
          } else if (job.kind === 'reminder_burst') {
            const count = Math.min(5, Math.max(1, Number(payload.burstCount || 1)));
            const text = payload.promptOrMessage || job.name;
            for (let i = 0; i < count; i++) {
              await tgSendLongText(env.TELEGRAM_BOT_TOKEN, cid, markdownToTelegramHtml(text), { parseMode: 'HTML' });
            }
          } else {
            await runStudentAgentTurn(
              job.chat_jid,
              cid,
              `[SYSTEM SCHEDULED TASK "${job.name}" — YOU ARE NASU AI REACHING OUT TO THE STUDENT NOW. Deliver this scheduled message directly TO the student; NEVER answer as if you were the student]: ${payload.promptOrMessage || job.name}`,
              [],
              'text',
              true,
              db,
              router,
              env,
              ctx
            );
          }
        }

        const allEnabled = await db.listJobs(true);
        const nowDate = new Date(now);
        for (const job of allEnabled) {
          if (!job.cron_expr) continue;
          if (!isCronDueNow(job.cron_expr, nowDate, tz, job.last_run_at)) continue;
          await db.markJobRun(job.id, false);
          const cid = job.chat_jid.replace(/^tg:/, '');
          let payload: { burstCount?: number; promptOrMessage?: string; mediaType?: string; mediaFileId?: string } = {};
          try {
            payload = JSON.parse(job.payload_json) as { burstCount?: number; promptOrMessage?: string; mediaType?: string; mediaFileId?: string };
          } catch {
            // ignore
          }
          if (payload.mediaType && payload.mediaFileId) {
            await tgSendMediaByFileId(env.TELEGRAM_BOT_TOKEN, cid, payload.mediaType, payload.mediaFileId, payload.promptOrMessage || job.name);
          } else if (job.kind === 'reminder_burst') {
            await tgSendLongText(
              env.TELEGRAM_BOT_TOKEN,
              cid,
              markdownToTelegramHtml(payload.promptOrMessage || job.name),
              { parseMode: 'HTML' }
            );
          } else {
            await runStudentAgentTurn(
              job.chat_jid,
              cid,
              `[SYSTEM SCHEDULED TASK "${job.name}" — YOU ARE NASU AI REACHING OUT TO THE STUDENT NOW. Deliver this scheduled message directly TO the student; NEVER answer as if you were the student]: ${payload.promptOrMessage || job.name}`,
              [],
              'text',
              true,
              db,
              router,
              env,
              ctx
            );
          }
        }

        // Autonomous AI-generated daily check-ins (dialed down: active=2/day, medium=1/day, low=every 2d; ai_active only + respects Quiet Mode)
        let ranBroadcastBatch = false;
        const cairoHour = cairoHourOfDay(tz);
        const nowMin = cairoMinuteOfDay(tz);
        const dayKey = cairoDateStr(0, tz);
        const yestKey = cairoDateStr(-1, tz);
        if (nowMin >= 680 && nowMin <= 1235) {
          try {
            const slotsKey = `daily_checkin_slots_v4:${dayKey}`;
            const rawSlots = await db.getSetting(slotsKey);
            let slotData: { slots: number[]; triggered: number[] } | null = null;
            if (rawSlots) {
              try {
                slotData = JSON.parse(rawSlots) as { slots: number[]; triggered: number[] };
              } catch {
                slotData = null;
              }
            }
            const randBetween = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
            if (!slotData || !Array.isArray(slotData.slots) || slotData.slots.length !== 3) {
              const generated = [
                randBetween(11 * 60 + 30, 11 * 60 + 50),
                randBetween(16 * 60, 16 * 60 + 20),
                randBetween(20 * 60, 20 * 60 + 20),
              ];
              const skipped = generated.map((m, idx) => (m < nowMin - 15 ? idx : -1)).filter((x) => x >= 0);
              slotData = { slots: generated, triggered: skipped };
              await db.setSetting(slotsKey, JSON.stringify(slotData));
            }
            const dueIdx = slotData.slots.findIndex(
              (m, idx) => !slotData!.triggered.includes(idx) && nowMin >= m
            );
            if (dueIdx >= 0) {
              const slotMin = slotData.slots[dueIdx];
              slotData.triggered.push(dueIdx);
              await db.setSetting(slotsKey, JSON.stringify(slotData));
              if (nowMin - slotMin <= 90) {
                const activeCheckinRunning = (await db.listBroadcastJobs(10)).some(
                  (b) =>
                    (b.kind === 'ai_checkin' || b.kind === 'checkin') &&
                    (b.status === 'running' || b.status === 'scheduled')
                );
                if (!activeCheckinRunning) {
                  const probe = await db.listBroadcastRecipients(0, 1, 'ai_active');
                  if (probe.total > 0) {
                    await db.createBroadcastJob({
                      id: `chk_${dayKey.replace(/-/g, '')}_${dueIdx}`,
                      kind: 'ai_checkin',
                      payload_json: JSON.stringify({ slotIndex: dueIdx, dayKey, cairoHour }),
                      target_filter: 'ai_active',
                      scheduled_for: now,
                      total_targets: probe.total,
                    });
                  }
                }
              }
            }
          } catch {
            // non-critical daily check-in scheduling error
          }
        }

        // Daily 6:30 AM Cairo Weather & Outfit Brief — Ain Shams University (every day, no exceptions)
        if (nowMin >= 6 * 60 + 25 && nowMin <= 7 * 60 + 15) {
          try {
            const weatherSentDay = await db.getSetting('weather_brief_last_day');
            if (weatherSentDay !== dayKey) {
              const weather = await fetchAinShamsWeather();
              await db.setSetting('weather_brief_last_day', dayKey);
              const todayLabel = new Intl.DateTimeFormat('en-US', {
                timeZone: tz,
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              }).format(nowDate);
              const cardHtml = formatMorningWeatherCard(weather, todayLabel);
              const probe = await db.listBroadcastRecipients(0, 1, 'unmuted');
              if (probe.total > 0) {
                await db.createBroadcastJob({
                  id: `weather_${dayKey.replace(/-/g, '')}`,
                  kind: 'text',
                  payload_json: JSON.stringify({ text: cardHtml, html: true }),
                  target_filter: 'unmuted',
                  scheduled_for: now,
                  total_targets: probe.total,
                });
              }
            }
          } catch {
            // transient Open-Meteo error — leaves weather_brief_last_day unset to retry next tick
          }
        }

        // Morning Agenda at 7:30 AM Cairo (respects Quiet Mode) & Mom Schedule-Only Morning Brief
        if (nowMin >= 7 * 60 + 25 && nowMin <= 8 * 60 + 30) {
          try {
            const [agendaEnabled, agendaSentDay] = await Promise.all([
              db.getSetting('morning_agenda_enabled'),
              db.getSetting('morning_agenda_last_day'),
            ]);
            if (agendaEnabled === 'on' && agendaSentDay !== dayKey) {
              await db.setSetting('morning_agenda_last_day', dayKey);
              const probe = await db.listBroadcastRecipients(0, 1, 'unmuted');
              if (probe.total > 0) {
                await db.createBroadcastJob({
                  id: `agenda_${dayKey.replace(/-/g, '')}`,
                  kind: 'morning_agenda',
                  payload_json: JSON.stringify({ dayKey }),
                  target_filter: 'unmuted',
                  scheduled_for: now,
                  total_targets: probe.total,
                });
              }
            }
          } catch {
            // non-critical morning agenda scheduling error
          }

          try {
            const momChatJid = 'tg:1322154938';
            const momChatId = '1322154938';
            const cairoWeekday = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long' }).format(nowDate);
            const [momMode, momLastDay] = await Promise.all([
              db.getSetting(`mom_schedule_mode:${momChatJid}`),
              db.getSetting('mom_schedule_last_day'),
            ]);
            if (momMode === 'on' && momLastDay !== dayKey && cairoWeekday !== 'Friday') {
              const g2Sched = (await db.listSchedule({ date: dayKey, groupNumber: 2 })).sort(
                (a, b) => startMinutes(a.start_time) - startMinutes(b.start_time)
              );
              const toAr12h = (raw: string) =>
                formatTime12h(raw).replace(/\s*AM\b/gi, ' ص').replace(/\s*PM\b/gi, ' م');
              let momMsg = `☀️ <b>صباح الخير يا ماما هبة</b>\n\n`;
              if (!g2Sched.length) {
                momMsg += `عبد الرحمن معندوش محاضرات ولا سكاشن في الجدول النهارده.`;
              } else {
                const blocks = g2Sched.map((e, i) => {
                  const title = cleanCourseTitle(e.course);
                  const timeAr = `${toAr12h(e.start_time)} – ${toAr12h(e.end_time)}`;
                  const loc = resolveRoomForGroup(e.location, e.group_rooms_json, 2);
                  return `${i + 1}. <b>${escapeHtml(title)}</b>\n🕒 ${escapeHtml(timeAr)}${loc ? `\n📍 ${escapeHtml(loc)}` : ''}`;
                });
                momMsg += `📅 <b>جدول عبد الرحمن النهارده</b>\n\n${blocks.join('\n\n')}`;
              }
              await tgSendLongText(env.TELEGRAM_BOT_TOKEN, momChatId, momMsg, { parseMode: 'HTML' });
              await db.addMessage(momChatJid, 'assistant', momMsg, 'text').catch(() => {});
              await db.setSetting('mom_schedule_last_day', dayKey);
            }
          } catch {
            // non-critical mom morning schedule error
          }
        }

        // Fetch today's schedule once (reused by pre-class PDF push and Mom reminders)
        const todaySchedShared =
          nowMin >= 420 && nowMin <= 1320 ? await db.listSchedule({ date: dayKey }).catch(() => []) : [];

        // Pre-Class 1-Tap Slide Push (~30 min before lecture starts, respects Quiet Mode)
        if (nowMin >= 450 && nowMin <= 960) {
          try {
            const duePreSessions = todaySchedShared.filter((e) => {
              const sMin = startMinutes(e.start_time);
              if (sMin >= 9999) return false;
              const diff = sMin - nowMin;
              return diff >= 20 && diff <= 35;
            });
            if (duePreSessions.length > 0) {
              const rsFiles = await db.listModuleDriveFiles('RS');
              for (const e of duePreSessions) {
                const hits = matchSessionPrepFiles(e.course, e.session_type, rsFiles, 3);
                if (!hits.length) continue;
                const isPrepType = e.session_type === 'sgd' || e.session_type === 'lab' || e.session_type === 'practical';
                const sentFlagKey = `preclass_sent:${dayKey}:${e.id}`;
                if ((await db.getSetting(sentFlagKey)) === '1') continue;
                await db.setSetting(sentFlagKey, '1');
                const probe = await db.listBroadcastRecipients(0, 1, 'unmuted');
                if (probe.total > 0) {
                  await db.createBroadcastJob({
                    id: `pre_${dayKey.replace(/-/g, '')}_${e.id}`,
                    kind: 'preclass_pdf',
                    payload_json: JSON.stringify({
                      title: cleanCourseTitle(e.course),
                      timeStr: `${formatTime12h(e.start_time)}–${formatTime12h(e.end_time)}`,
                      location: e.location || '',
                      groupRoomsJson: e.group_rooms_json || '',
                      targetGroups: e.target_groups || '',
                      driveFileId: hits[0].id,
                      fileTitle: hits[0].title,
                      prepFiles: hits.map((h) => ({
                        id: h.id,
                        title: h.title,
                        isPrep: isPrepType && h.kind === 'lecture',
                      })),
                    }),
                    target_filter: 'unmuted',
                    scheduled_for: now,
                    total_targets: probe.total,
                  });
                }
              }
            }
          } catch {
            // non-critical pre-class slide push check
          }
        }

        // Mom Schedule-Only Pre-Session Reminders (~20-35 min before ALL Group 2 sessions in Egyptian Arabic)
        if (nowMin >= 420 && nowMin <= 1320) {
          try {
            const momChatJid = 'tg:1322154938';
            const momChatId = '1322154938';
            if ((await db.getSetting(`mom_schedule_mode:${momChatJid}`)) === 'on') {
              const g2Today = todaySchedShared.filter((e) => groupMatchesEntry(e.target_groups, 2));
              const toAr12h = (raw: string) =>
                formatTime12h(raw).replace(/\s*AM\b/gi, ' ص').replace(/\s*PM\b/gi, ' م');
              for (const e of g2Today) {
                if (!groupMatchesEntry(e.target_groups, 2)) continue;
                const sMin = startMinutes(e.start_time);
                if (sMin >= 9999) continue;
                const diff = sMin - nowMin;
                if (diff < 20 || diff > 35) continue;
                const momPreKey = `mom_preclass_sent:${dayKey}:${e.id}`;
                if ((await db.getSetting(momPreKey)) === '1') continue;
                const title = cleanCourseTitle(e.course);
                const timeAr = `${toAr12h(e.start_time)} – ${toAr12h(e.end_time)}`;
                const roomForG2 = resolveRoomForGroup(e.location, e.group_rooms_json, 2);
                const preMsg = [
                  `⏰ <b>تذكير قبل الحصة بنص ساعة</b>`,
                  '',
                  `عبد الرحمن عنده كمان شوية:`,
                  '',
                  `<b>${escapeHtml(title)}</b>\n🕒 ${escapeHtml(timeAr)}${roomForG2 ? `\n📍 ${escapeHtml(roomForG2)}` : ''}`,
                ].join('\n');
                await tgSendLongText(env.TELEGRAM_BOT_TOKEN, momChatId, preMsg, { parseMode: 'HTML' });
                await db.addMessage(momChatJid, 'assistant', preMsg, 'text').catch(() => {});
                await db.setSetting(momPreKey, '1');
              }
            }
          } catch {
            // non-critical mom pre-class reminder error
          }
        }

        // Streak-At-Risk Rescue at 10:30 PM Cairo (1h after 9:25 PM Evening Question — zero LLM calls)
        if (nowMin >= 22 * 60 + 25 && nowMin <= 23 * 60 + 15) {
          try {
            if ((await db.getSetting('streak_rescue_last_day')) !== dayKey) {
              await db.setSetting('streak_rescue_last_day', dayKey);
              const probe = await db.listBroadcastRecipients(0, 1, 'unmuted');
              if (probe.total > 0) {
                await db.createBroadcastJob({
                  id: `rescue_${dayKey.replace(/-/g, '')}`,
                  kind: 'streak_rescue',
                  payload_json: JSON.stringify({ dayKey }),
                  target_filter: 'unmuted',
                  scheduled_for: now,
                  total_targets: probe.total,
                });
              }
            }
          } catch {
            // non-critical streak rescue scheduling error
          }
        }

        // Nightly 10:00 PM Cairo Admin Daily Digest (simple readable summary; toggleable via admin_proactive_alerts)
        if (nowMin >= 22 * 60 && nowMin <= 22 * 60 + 30) {
          try {
            if ((await db.getSetting('admin_digest_last_day')) !== dayKey) {
              await db.setSetting('admin_digest_last_day', dayKey);
              const digest = await db.getDailyAdminDigest(dayKey);
              await notifyAdminProactive(
                env,
                db,
                formatAdminDailySummaryCard(digest, 'nightly'),
                adminDailySummaryKeyboard()
              );
            }
          } catch {
            // non-critical nightly digest error
          }
        }

        // Automated Daily Midnight Low-Token Checkup (12:00 AM–12:25 AM Cairo, starting 2026-12-25)
        if (nowMin >= 0 && nowMin <= 25 && dayKey >= '2026-12-25') {
          try {
            if ((await db.getSetting('admin_midnight_checkup_last_day')) !== dayKey) {
              await db.setSetting('admin_midnight_checkup_last_day', dayKey);
              await db.expireStaleStreaks(cairoDateStr(-2, tz)).catch(() => {});
              const res = await runAdminCheckupReport(db, env, dayKey, true);
              await notifyAdminProactive(env, db, res.html, res.keyboard);
            }
          } catch {
            // non-critical midnight checkup error
          }
        }

        // End-of-Day Normal 5-Option Evening MCQ (9:30 PM Cairo)
        if (nowMin >= 21 * 60 + 25 && nowMin <= 22 * 60 + 15) {
          try {
            if ((await db.getSetting('evening_poll_last_day')) !== dayKey) {
              await db.setSetting('evening_poll_last_day', dayKey);
              const curWk = await resolveCurrentRsWeek(db, tz);
              const mcq = (await db.pickQuizPollMcq(dayKey, curWk?.num ?? 15)) || null;
              const qId = mcq?.id || RS_DAILY_MCQS[0].id;
              const probe = await db.listBroadcastRecipients(0, 1, 'unmuted');
              if (probe.total > 0) {
                await db.createBroadcastJob({
                  id: `poll_${dayKey.replace(/-/g, '')}`,
                  kind: 'evening_poll',
                  payload_json: JSON.stringify({ questionId: qId, dayKey }),
                  target_filter: 'unmuted',
                  scheduled_for: now,
                  total_targets: probe.total,
                });
              }
            }
          } catch {
            // non-critical evening MCQ scheduling error
          }
        }

        // Chunked broadcast & AI check-in queue processor (1 job batch/tick; stays safely under CF 50-subrequest cap)
        try {
          const dueBroadcasts = await db.getDueBroadcastJobs(now);
          if (dueBroadcasts.length > 0) {
            const jobPriority = (kind: string) =>
              kind === 'text' || kind === 'video'
                ? 0
                : kind === 'preclass_pdf'
                  ? 1
                  : kind === 'morning_agenda' || kind === 'streak_rescue' || kind === 'evening_poll'
                    ? 2
                    : 3;
            dueBroadcasts.sort((a, b) => jobPriority(a.kind) - jobPriority(b.kind));
            const bjob = dueBroadcasts[0];
            ranBroadcastBatch = true;
            const filter: 'all' | 'ai_active' | 'unmuted' =
              bjob.target_filter === 'ai_active'
                ? 'ai_active'
                : bjob.target_filter === 'unmuted'
                  ? 'unmuted'
                  : 'all';
            let payload: {
              text?: string;
              html?: boolean;
              verbatim?: boolean;
              replyMarkup?: Record<string, unknown>;
              fileId?: string;
              caption?: string;
              slotIndex?: number;
              title?: string;
              timeStr?: string;
              location?: string;
              groupRoomsJson?: string;
              targetGroups?: string;
              driveFileId?: number;
              fileTitle?: string;
              prepFiles?: Array<{ id: number; title: string; isPrep?: boolean }>;
              questionId?: string;
              question?: string;
              options?: string[];
              correctOptionId?: number;
              explanation?: string;
            } = {};
            try {
              payload = JSON.parse(bjob.payload_json || '{}') as typeof payload;
            } catch {
              payload = {};
            }
            let sent = bjob.sent_count || 0;
            let failed = bjob.failed_count || 0;
            let processedInBatch = 0;
            let totalTargets = bjob.total_targets || 0;

            if (bjob.kind === 'ai_checkin' || bjob.kind === 'checkin') {
              const batch = await db.listBroadcastRecipients(bjob.cursor_offset, 12, filter);
              totalTargets = batch.total;
              const [bannedRaw, todaySched, upcomingExams] = await Promise.all([
                db.getSetting('banned_users'),
                db.listSchedule({ date: dayKey }),
                db.listSchedule({ sessionType: 'exam', dateFrom: dayKey }),
              ]);
              const nextExam = [...upcomingExams]
                .filter((e) => e.session_date && e.session_date >= dayKey)
                .sort((a, b) => String(a.session_date || '').localeCompare(String(b.session_date || '')))[0];
              const daysToExam = nextExam
                ? Math.round(
                    (Date.parse(`${nextExam.session_date}T12:00:00Z`) - Date.parse(`${dayKey}T12:00:00Z`)) / 86_400_000
                  )
                : -1;
              const upcomingExamLine =
                nextExam && daysToExam >= 0 && daysToExam <= 10
                  ? `- Upcoming Exam: ${cleanCourseTitle(nextExam.course)} on ${nextExam.session_date} (${daysToExam === 0 ? 'TODAY' : daysToExam === 1 ? 'TOMORROW' : `in ${daysToExam} days`})\n`
                  : '';
              const cairoTime12h = new Intl.DateTimeFormat('en-US', {
                timeZone: tz,
                weekday: 'long',
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              }).format(nowDate);
              let externalFetches = 0;

              for (let w = 0; w < batch.users.length; w += 4) {
                if (externalFetches >= 32) break;
                const wave = batch.users.slice(w, w + 4);
                const waveResults = await Promise.all(
                  wave.map(async (u) => {
                    if (isBannedJid(bannedRaw, u.chat_jid)) {
                      return { outcome: 'skip' as const, fetches: 0 };
                    }
                    const [dndRaw, unansRaw, recentMsgs, facts, gam] = await Promise.all([
                      db.getSetting(`dnd_until:${u.chat_jid}`),
                      db.getSetting(`checkin_unanswered:${u.chat_jid}`),
                      db.getRecentMessages(u.chat_jid, 8),
                      db.listFacts(8, u.chat_jid),
                      db.getUserGamification(u.chat_jid, dayKey, yestKey, { readOnly: true }),
                    ]);
                    if ((Number(dndRaw || 0) || 0) > now) {
                      return { outcome: 'skip' as const, fetches: 0 };
                    }
                    const unanswered = Number(unansRaw || 0) || 0;
                    const slotIdx = Number(payload.slotIndex || 0) % 3;
                    const lastUserMs = [...recentMsgs].reverse().find((m) => m.role === 'user')?.created_at || 0;
                    const isHighActive =
                      Number(u.messages_count || 0) >= 15 || (lastUserMs > 0 && now - lastUserMs <= 48 * 3600_000);
                    const isMedActive =
                      !isHighActive &&
                      (Number(u.messages_count || 0) >= 5 || (lastUserMs > 0 && now - lastUserMs <= 5 * 86_400_000));

                    const dayNum = Number(dayKey.slice(-2) || 1);
                    const jHash = u.chat_jid.split('').reduce((a, c) => (a + c.charCodeAt(0)) % 97, 0);
                    if (unanswered >= 6) {
                      return { outcome: 'skip' as const, fetches: 0 };
                    }
                    if (unanswered >= 3) {
                      if (!isHighActive && !isMedActive) return { outcome: 'skip' as const, fetches: 0 };
                      if (slotIdx !== 1 || (dayNum + jHash) % 2 !== 0) return { outcome: 'skip' as const, fetches: 0 };
                    } else if (isHighActive) {
                      if (unanswered >= 2 ? slotIdx !== 2 : ![0, 2].includes(slotIdx)) {
                        return { outcome: 'skip' as const, fetches: 0 };
                      }
                    } else if (isMedActive) {
                      if (slotIdx !== 1) return { outcome: 'skip' as const, fetches: 0 };
                    } else {
                      if (slotIdx !== 1) return { outcome: 'skip' as const, fetches: 0 };
                      if ((dayNum + jHash) % 2 !== 0) return { outcome: 'skip' as const, fetches: 0 };
                    }

                    let priorUserTexts = recentMsgs
                      .filter((m) => m.role === 'user')
                      .map((m) => stripSyntheticLangWrappers(m.content))
                      .filter(Boolean);
                    if (priorUserTexts.length === 0) {
                      const olderUserMsgs = await db.getRecentUserMessages(u.chat_jid, 3);
                      priorUserTexts = olderUserMsgs
                        .map((m) => stripSyntheticLangWrappers(m.content))
                        .filter(Boolean);
                    }
                    const recentCheckinSnippets = recentMsgs
                      .filter((m) => m.role === 'assistant')
                      .slice(-3)
                      .map((m) => m.content.replace(/\s+/g, ' ').slice(0, 100))
                      .join(' | ');
                    const langLock = buildLanguageLock('', priorUserTexts);
                    const userSched = u.group_number
                      ? todaySched
                          .filter((e) => groupMatchesEntry(e.target_groups, u.group_number))
                          .sort((a, b) => startMinutes(a.start_time) - startMinutes(b.start_time))
                      : [];
                    const schedSummary = userSched
                      .slice(0, 3)
                      .map((e) => {
                        const sMin = startMinutes(e.start_time);
                        const eMin = startMinutes(e.end_time);
                        const statusTag = nowMin < sMin ? 'UPCOMING' : nowMin < eMin ? 'IN PROGRESS NOW' : 'FINISHED';
                        return `${cleanCourseTitle(e.course)} [${e.session_type || 'session'}] (${formatTime12h(e.start_time)}–${formatTime12h(e.end_time)} · ${statusTag})`;
                      })
                      .join(', ');
                    const factsBlock = facts.length
                      ? facts
                          .slice(0, 6)
                          .map((f) => `- [${f.category}] ${f.fact}`)
                          .join('\n')
                      : '- None saved yet';
                    const rawFirst = (u.first_name || '').trim().split(/\s+/)[0] || '';
                    const firstName = /^\d+$/.test(rawFirst) ? '' : rawFirst;
                    const cairoHour = Number(
                      new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hour12: false }).format(nowDate)
                    );
                    const todayWeekday = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long' }).format(nowDate);
                    const tomorrowWeekday = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long' }).format(
                      new Date(nowDate.getTime() + 86_400_000)
                    );
                    const timeOfDay =
                      cairoHour < 12 ? 'morning' : cairoHour < 17 ? 'afternoon' : cairoHour < 21 ? 'evening' : 'night';
                    const streakInfo =
                      gam.current_streak > 0
                        ? `${gam.current_streak}d active (${gam.last_completed_day === dayKey ? 'completed today' : 'due today'}) · ${gam.xp} XP`
                        : `${gam.xp} XP (no active streak yet)`;
                    const checkinSys = `You are NASU AI checking in briefly on ${firstName || 'this medical student'} at ${cairoTime12h} (Cairo time · ${timeOfDay}).
Write strictly **1 or 2 SMALL sentences MAX (under 135 characters total)** — super crisp and warm like a real friend texting.
- Time of day is **${timeOfDay}**: NEVER say "صباح الفل", "صباح الخير", or "Good morning" after 12:00 PM!
- Match tense strictly to session status tags ([UPCOMING], [IN PROGRESS NOW], [FINISHED]) — NEVER ask "how did X go?" while it is UPCOMING or IN PROGRESS NOW!
- NEVER invent exams or say "tomorrow's exam" / "after that RS exam" unless Today's sessions literally contains "exam" (and NOT "feedback").
- Vary your opening style every time — do NOT start every message with "Hope that/those...", and NEVER repeat the opening, phrasing, or topic from your recent messages below.
- Friday is the ONLY weekly day off at NASU (NEVER mention "tomorrow's sessions/classes" on Thursday night!). Sunday is a regular school day (NEVER call Sunday the weekend).
- If an exam is within 5 days, NEVER call Sat–Tue a "weekend off" — keep check-ins warm and supportive of calm exam prep.
- NEVER offer or suggest explaining a lecture or walking through slides ("want me to explain any lecture?", etc.).
- NEVER use slurs, profanity, heart/romantic emojis (❤️, 💕, 😘), or offensive/derogatory nicknames — default to 0 emojis.
- In Arabic, use natural Cairene Egyptian ONLY — NEVER stiff MSA ("كيف حالك", "هل حبيت", "أي شيء تحتاجه", "قبل الجلسة", "ارتاحيت"). Strict gender accuracy: female names like ملك/فاطمة/أروى/نور/سلمى are feminine ("إزيك يا ملك", NEVER "مِلاك" or masculine "تحتاجه").
- Address the student ${firstName ? `ONLY by their first name (${firstName})` : 'naturally without guessing a name'} — NEVER use numbers as names or middle/father's names (e.g. call "Omar Hany" strictly Omar, never Hany), NEVER use banned fillers like "يا سيدي" or "يا عم"; never include lists, buttons, or trailing periods (.).

AVOID REPEATING THESE RECENT OPENINGS:
${recentCheckinSnippets || '(None)'}

STUDENT PROFILE:
- Name: ${firstName || 'Student'}${u.group_number ? ` · Group ${u.group_number}` : ''}
- Day: ${todayWeekday} (${dayKey}) · Tomorrow: ${tomorrowWeekday}${tomorrowWeekday === 'Friday' ? ' (Friday — WEEKLY DAY OFF, NO classes!)' : ''}
${upcomingExamLine}- Study Streak: ${streakInfo}
- Today's sessions: ${schedSummary || 'None listed / rest day'}
- Known facts:
${factsBlock}

${langLock}`;

                    const convHistory: ChatMessage[] = recentMsgs
                      .slice(-6)
                      .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content.trim())
                      .map((m) => ({ role: m.role, content: m.content.slice(0, 500) }));
                    convHistory.push({
                      role: 'user',
                      content:
                        '[Proactive study check-in now: send one short natural check-in message in the EXACT same language, dialect, and script as my messages above. No buttons or lists.]',
                    });

                    let usedFetches = 0;
                    try {
                      const aiRes = await router.chatWithTools({
                        system: checkinSys,
                        messages: convHistory,
                        preferFast: true,
                        preferredModels: [
                          'gemini-3.5-flash-lite',
                          'gemini-3.1-flash-lite',
                          'qwen/qwen3.8-27b',
                          'gemma-4-26b-a4b-it',
                        ],
                        temperature: 0.7,
                        deadlineMs: Date.now() + 9_000,
                      });
                      usedFetches += Math.max(1, aiRes.tried.length);
                      const clean = humanizeText(aiRes.text);
                      if (!clean || containsProfanityOrSlur(clean)) return { outcome: 'fail' as const, fetches: usedFetches };
                      const recentAsstLowers = recentMsgs
                        .filter((m) => m.role === 'assistant')
                        .slice(-3)
                        .map((m) => m.content.trim().toLowerCase());
                      if (recentAsstLowers.includes(clean.trim().toLowerCase())) {
                        return { outcome: 'skip' as const, fetches: usedFetches };
                      }
                      const cid = u.chat_jid.replace(/^tg:/, '');
                      const deliveryStatus = await tgSendPlainHtmlCheckin(env.TELEGRAM_BOT_TOKEN, cid, clean);
                      usedFetches += 1;
                      if (deliveryStatus === 'blocked') {
                        await db.setSetting(`checkins_muted:${u.chat_jid}`, 'on').catch(() => {});
                        return { outcome: 'skip' as const, fetches: usedFetches };
                      }
                      if (deliveryStatus !== 'sent') return { outcome: 'fail' as const, fetches: usedFetches };
                      await Promise.all([
                        db.addMessage(u.chat_jid, 'assistant', clean, 'text'),
                        db.setSetting(`checkin_unanswered:${u.chat_jid}`, String(unanswered + 1)),
                        db.incrementUsage(dayKey, llmUsageBucket(aiRes.provider, aiRes.model)),
                        db.incrementUsage(dayKey, `model:${aiRes.model}`),
                      ]);
                      return { outcome: 'sent' as const, fetches: usedFetches };
                    } catch {
                      return { outcome: 'fail' as const, fetches: Math.max(1, usedFetches) };
                    }
                  })
                );
                processedInBatch += wave.length;
                for (const wr of waveResults) {
                  externalFetches += wr.fetches;
                  if (wr.outcome === 'sent') sent++;
                  else if (wr.outcome === 'fail') failed++;
                }
              }
            } else if (bjob.kind === 'morning_agenda') {
              const batch = await db.listBroadcastRecipients(bjob.cursor_offset, 25, filter);
              totalTargets = batch.total;
              const [bannedRaw, todaySched, rsFiles] = await Promise.all([
                db.getSetting('banned_users'),
                db.listSchedule({ date: dayKey }),
                db.listModuleDriveFiles('RS'),
              ]);
              const todayLabel = new Intl.DateTimeFormat('en-US', {
                timeZone: tz,
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              }).format(nowDate);
              for (const u of batch.users) {
                processedInBatch++;
                if (isBannedJid(bannedRaw, u.chat_jid) || !u.group_number) continue;
                const [gam, dndRaw] = await Promise.all([
                  db.getUserGamification(u.chat_jid, dayKey, yestKey, { readOnly: true }),
                  db.getSetting(`dnd_until:${u.chat_jid}`),
                ]);
                if ((Number(dndRaw || 0) || 0) > now) continue;
                const merged = todaySched
                  .filter((e) => groupMatchesEntry(e.target_groups, u.group_number))
                  .sort((a, b) => startMinutes(a.start_time) - startMinutes(b.start_time));
                if (!merged.length) continue;

                const sessions = merged.map((e) => ({
                  title: cleanCourseTitle(e.course),
                  timeStr: `${formatTime12h(e.start_time)}–${formatTime12h(e.end_time)}`,
                  room: resolveRoomForGroup(e.location, e.group_rooms_json, u.group_number),
                }));
                const pdfButtons: Array<{ title: string; driveFileId: number }> = [];
                const seenPdfIds = new Set<number>();
                for (const e of merged) {
                  const hit = matchScheduleSessionToDriveFile(e.course, e.session_type, rsFiles);
                  if (hit && !seenPdfIds.has(hit.id)) {
                    seenPdfIds.add(hit.id);
                    pdfButtons.push({ title: hit.title, driveFileId: hit.id });
                  }
                }
                const cid = u.chat_jid.replace(/^tg:/, '');
                try {
                  await tgSendLongText(
                    env.TELEGRAM_BOT_TOKEN,
                    cid,
                    formatMorningAgendaCard({
                      firstName: u.first_name || '',
                      groupNum: u.group_number,
                      todayLabel,
                      sessions,
                      streakCount: gam.current_streak,
                    }),
                    { parseMode: 'HTML', replyMarkup: morningAgendaKeyboard(pdfButtons) }
                  );
                  sent++;
                } catch {
                  failed++;
                }
              }
            } else if (bjob.kind === 'preclass_pdf' && payload.driveFileId && payload.title) {
              const batch = await db.listBroadcastRecipients(bjob.cursor_offset, 25, filter);
              totalTargets = batch.total;
              const bannedRaw = await db.getSetting('banned_users');
              for (const u of batch.users) {
                processedInBatch++;
                if (isBannedJid(bannedRaw, u.chat_jid) || !u.group_number) continue;
                if (!groupMatchesEntry(payload.targetGroups || '', u.group_number)) continue;
                if ((Number((await db.getSetting(`dnd_until:${u.chat_jid}`)) || 0) || 0) > now) continue;
                const room = resolveRoomForGroup(payload.location || '', payload.groupRoomsJson || '', u.group_number);
                const msgHtml = [
                  `⏰ <b>Starting Soon (~30 min): ${escapeHtml(payload.title)}</b>`,
                  `🕒 <code>${escapeHtml(payload.timeStr || '')}</code> · 📍 ${escapeHtml(room || 'Campus')}`,
                ].join('\n');
                const cid = u.chat_jid.replace(/^tg:/, '');
                const prepList: Array<{ id: number; title: string; isPrep?: boolean }> =
                  Array.isArray(payload.prepFiles) && payload.prepFiles.length
                    ? payload.prepFiles.slice(0, 3)
                    : [{ id: Number(payload.driveFileId), title: payload.fileTitle || 'Lecture' }];
                try {
                  await tgSendLongText(env.TELEGRAM_BOT_TOKEN, cid, msgHtml, {
                    parseMode: 'HTML',
                    replyMarkup: {
                      inline_keyboard: prepList.map((pf) => [
                        {
                          text: pf.isPrep
                            ? `📥 Prep PDF: ${String(pf.title || 'Lecture').slice(0, 30)}`
                            : `📥 Get ${String(pf.title || 'Lecture').slice(0, 30)} PDF Now`,
                          callback_data: `cb:drv:pdf:${pf.id}`,
                        },
                      ]),
                    },
                  });
                  sent++;
                } catch {
                  failed++;
                }
              }
            } else if (bjob.kind === 'streak_rescue') {
              const batch = await db.listBroadcastRecipients(bjob.cursor_offset, 25, filter);
              totalTargets = batch.total;
              const bannedRaw = await db.getSetting('banned_users');
              for (const u of batch.users) {
                processedInBatch++;
                if (isBannedJid(bannedRaw, u.chat_jid)) continue;
                if ((Number((await db.getSetting(`dnd_until:${u.chat_jid}`)) || 0) || 0) > now) continue;
                const gam = await db.getUserGamification(u.chat_jid, dayKey, yestKey, { readOnly: true });
                if (gam.current_streak <= 0 || gam.last_completed_day === dayKey) continue;
                const name = (u.first_name || '').trim().split(/\s+/)[0] || '';
                const shieldsAfterYesterday = Math.max(0, gam.freeze_shields - (gam.pendingAutoFreeze ? 1 : 0));
                const rescueHtml =
                  shieldsAfterYesterday > 0
                    ? [
                        `🔥 <b>${name ? `${escapeHtml(name)}, keep` : 'Keep'} your ${gam.current_streak}-day streak going!</b>`,
                        '',
                        `⏱ Take a quick <b>Daily Quiz (3 Qs)</b> before midnight to save your ❄️ Freeze Shield${shieldsAfterYesterday > 1 ? `s (${shieldsAfterYesterday})` : ''}.`,
                      ].join('\n')
                    : [
                        `🔥 <b>${name ? `${escapeHtml(name)}, your` : 'Your'} ${gam.current_streak}-day streak expires at midnight!</b>`,
                        '',
                        `⏱ Take the quick <b>Daily Quiz (3 Qs)</b> now to keep it alive.`,
                      ].join('\n');
                const cid = u.chat_jid.replace(/^tg:/, '');
                try {
                  await tgSendLongText(env.TELEGRAM_BOT_TOKEN, cid, rescueHtml, {
                    parseMode: 'HTML',
                    replyMarkup: {
                      inline_keyboard: [
                        [{ text: '🔥 Daily Quiz (3 Qs)', callback_data: 'cb:hab:daily' }],
                        [{ text: '🌙 Pause Check-ins', callback_data: 'cb:prof:toggle_checkins' }],
                      ],
                    },
                  });
                  sent++;
                } catch {
                  failed++;
                }
              }
            } else if (bjob.kind === 'evening_poll' && payload.questionId) {
              const batch = await db.listBroadcastRecipients(bjob.cursor_offset, 25, filter);
              totalTargets = batch.total;
              const bannedRaw = await db.getSetting('banned_users');
              const mcqRow = await db.getMcqByIdFromDb(payload.questionId);
              const baseItem = mcqRow ? mcqRowToItem(mcqRow) : getMcqById(payload.questionId) || RS_DAILY_MCQS[0];
              for (const u of batch.users) {
                processedInBatch++;
                if (isBannedJid(bannedRaw, u.chat_jid)) continue;
                if ((Number((await db.getSetting(`dnd_until:${u.chat_jid}`)) || 0) || 0) > now) continue;
                const cid = u.chat_jid.replace(/^tg:/, '');
                try {
                  const q = getShuffledMcq(baseItem, `${dayKey}::${u.chat_jid}::${baseItem.id}`);
                  await tgSendLongText(env.TELEGRAM_BOT_TOKEN, cid, formatEveningMcqCard(q), {
                    parseMode: 'HTML',
                    replyMarkup: eveningMcqKeyboard(dayKey, q.id, q.options.length),
                  });
                  await db
                    .addMessage(
                      u.chat_jid,
                      'assistant',
                      `[Sent Evening Question — W${q.weekNum} ${q.subject}: ${q.lectureTitle}]\nQ: ${q.question}\nOptions: ${q.options.map((o, idx) => `${String.fromCharCode(65 + idx)}) ${o}`).join(' | ')}\nOfficial Answer: ${String.fromCharCode(65 + q.correctIdx)}) ${q.options[q.correctIdx]}\nExplanation: ${q.explanation}`,
                      'text'
                    )
                    .catch(() => {});
                  sent++;
                } catch {
                  failed++;
                }
              }
            } else if (bjob.kind === 'evening_poll' && payload.question && Array.isArray(payload.options) && payload.options.length >= 2) {
              const batch = await db.listBroadcastRecipients(bjob.cursor_offset, 25, filter);
              totalTargets = batch.total;
              const bannedRaw = await db.getSetting('banned_users');
              const pollOpts = payload.options.slice(0, 3).map((o) => String(o).slice(0, 96));
              const isQuizPoll = Boolean(payload.questionId && typeof payload.correctOptionId === 'number');
              for (const u of batch.users) {
                processedInBatch++;
                if (isBannedJid(bannedRaw, u.chat_jid)) continue;
                if ((Number((await db.getSetting(`dnd_until:${u.chat_jid}`)) || 0) || 0) > now) continue;
                const cid = u.chat_jid.replace(/^tg:/, '');
                try {
                  const pr = await tgJson(env.TELEGRAM_BOT_TOKEN, 'sendPoll', {
                    chat_id: cid,
                    question: String(payload.question).slice(0, 255),
                    options: pollOpts,
                    is_anonymous: false,
                    ...(isQuizPoll
                      ? {
                          type: 'quiz',
                          correct_option_id: payload.correctOptionId,
                          ...(payload.explanation ? { explanation: String(payload.explanation).slice(0, 200) } : {}),
                        }
                      : { type: 'regular' }),
                  });
                  if (pr.ok) {
                    sent++;
                    const pollId = (pr.result as { poll?: { id?: string } } | undefined)?.poll?.id;
                    if (isQuizPoll && pollId && payload.questionId && typeof payload.correctOptionId === 'number') {
                      await db
                        .recordEveningPollSent(pollId, u.chat_jid, dayKey, payload.questionId, payload.correctOptionId)
                        .catch(() => {});
                    }
                    await db
                      .addMessage(
                        u.chat_jid,
                        'assistant',
                        `[Sent Evening Poll]\nQ: ${String(payload.question).slice(0, 255)}\nOptions: ${pollOpts.map((o, idx) => `${String.fromCharCode(65 + idx)}) ${o}`).join(' | ')}${isQuizPoll && typeof payload.correctOptionId === 'number' ? `\nOfficial Answer: ${String.fromCharCode(65 + payload.correctOptionId)}) ${pollOpts[payload.correctOptionId] || ''}` : ''}${payload.explanation ? `\nExplanation: ${String(payload.explanation).slice(0, 200)}` : ''}`,
                        'text'
                      )
                      .catch(() => {});
                  } else {
                    failed++;
                  }
                } catch {
                  failed++;
                }
              }
            } else {
              const batchLim = bjob.kind === 'video' ? 25 : 30;
              const batch = await db.listBroadcastRecipients(bjob.cursor_offset, batchLim, filter);
              totalTargets = batch.total;
              const bannedRaw = await db.getSetting('banned_users');
              for (const u of batch.users) {
                processedInBatch++;
                const cid = u.chat_jid.replace(/^tg:/, '');
                if (isBannedJid(bannedRaw, u.chat_jid)) continue;
                if (bjob.kind === 'video' && payload.fileId) {
                  try {
                    const r = await tgSendMediaByFileId(
                      env.TELEGRAM_BOT_TOKEN,
                      cid,
                      'video',
                      payload.fileId,
                      payload.caption
                    );
                    if (r.ok) sent++;
                    else failed++;
                  } catch {
                    failed++;
                  }
                } else if (payload.text) {
                  const baseMarkup = (payload.replyMarkup ?? (payload as Record<string, unknown>).reply_markup) as
                    | Record<string, unknown>
                    | undefined;
                  const bcastMarkup = bjob.id.startsWith('bcast_')
                    ? withAnnouncementAckButton(bjob.id, baseMarkup)
                    : baseMarkup;
                  try {
                    if (payload.verbatim === true) {
                      await tgSendVerbatimText(env.TELEGRAM_BOT_TOKEN, cid, payload.text, bcastMarkup);
                    } else {
                      await tgSendLongText(
                        env.TELEGRAM_BOT_TOKEN,
                        cid,
                        payload.html === true ? payload.text : markdownToTelegramHtml(payload.text),
                        { parseMode: 'HTML', ...(bcastMarkup ? { replyMarkup: bcastMarkup } : {}) }
                      );
                    }
                    sent++;
                  } catch {
                    failed++;
                  }
                }
              }
            }

            const nextOffset = bjob.cursor_offset + processedInBatch;
            const finished = processedInBatch === 0 || nextOffset >= totalTargets;
            await db.advanceBroadcastJob(bjob.id, {
              status: finished ? 'completed' : 'running',
              cursor_offset: nextOffset,
              total_targets: totalTargets,
              sent_count: sent,
              failed_count: failed,
            });
            if (finished && failed >= 3) {
              await notifyAdminErrorRateLimited(
                env,
                db,
                `broadcast:${bjob.kind}`,
                `Job ${bjob.id} finished with ${failed} failed deliveries (${sent}/${totalTargets} sent).`
              );
            }
            if (
              finished &&
              !bjob.id.startsWith('weather_') &&
              bjob.kind !== 'ai_checkin' &&
              bjob.kind !== 'checkin' &&
              bjob.kind !== 'morning_agenda' &&
              bjob.kind !== 'preclass_pdf' &&
              bjob.kind !== 'streak_rescue' &&
              bjob.kind !== 'evening_poll' &&
              env.TELEGRAM_ADMIN_BOT_TOKEN &&
              env.TELEGRAM_ADMIN_ID
            ) {
              await tgSendLongText(
                env.TELEGRAM_ADMIN_BOT_TOKEN,
                env.TELEGRAM_ADMIN_ID,
                `✅ <b>Broadcast Complete</b> (<code>${escapeHtml(bjob.id)}</code>)\n• Delivered: <code>${sent}</code> / <code>${totalTargets}</code>${failed ? ` · Failed: <code>${failed}</code>` : ''}`,
                { parseMode: 'HTML' }
              ).catch(() => {});
            }
          }
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          await db.addChatLog({
            chat_jid: 'system:broadcast',
            bot_kind: 'cron',
            user_text: 'broadcast_queue',
            assistant_text: '',
            provider: 'telegram',
            model: '',
            fallback_chain: '[]',
            tool_calls_json: '[]',
            latency_ms: 0,
            had_error: 1,
            error_detail: errMsg,
          }).catch(() => {});
          await notifyAdminErrorRateLimited(env, db, 'broadcast_queue', errMsg);
        }

        // Autonomous cloud Google Drive sync (runs only when no broadcast/check-in tick consumed subrequests)
        if (!ranBroadcastBatch) {
          const isQuarterHourTick = nowDate.getUTCMinutes() % 15 < 5;
          const hasPendingDriveSync = isQuarterHourTick
            ? true
            : Boolean((await db.getSetting('drive_sync_state').catch(() => null))?.trim());
          if (hasPendingDriveSync) {
            try {
              const curWeek = await resolveCurrentRsWeek(db, tz);
              const driveRes = await runAutonomousDriveSync(db, {
                mode: 'cron',
                currentWeekNum: curWeek?.num ?? 11,
                maxFetches: 40,
              });
              if (
                driveRes.completed &&
                driveRes.addedFiles.length > 0
              ) {
                const [announcedRaw, announcedTitlesRaw] = await Promise.all([
                  db.getSetting('announced_drive_ids'),
                  db.getSetting('announced_drive_titles'),
                ]);
                let announcedList: string[] = [];
                if (announcedRaw) {
                  try {
                    const parsed = JSON.parse(announcedRaw);
                    if (Array.isArray(parsed)) announcedList = parsed.map((x) => String(x));
                  } catch {
                    announcedList = [];
                  }
                }
                let announcedTitlesList: string[] = [];
                if (announcedTitlesRaw) {
                  try {
                    const parsed = JSON.parse(announcedTitlesRaw);
                    if (Array.isArray(parsed)) announcedTitlesList = parsed.map((x) => String(x));
                  } catch {
                    announcedTitlesList = [];
                  }
                }
                const announcedSet = new Set(announcedList);
                const announcedTitlesSet = new Set(announcedTitlesList);
                const freshToAnnounce: typeof driveRes.addedFiles = [];
                const newlyMarkedIds: string[] = [];
                const newlyMarkedTitles: string[] = [];
                for (const af of driveRes.addedFiles) {
                  const didMatch = String(af.drive_url || '').match(/\/file\/d\/([^/?#]+)/);
                  const did = didMatch ? didMatch[1] : String(af.drive_url || af.title);
                  const normTitle = normalizeDriveDedupTitle(af.subject, af.title);
                  if (announcedSet.has(did) || announcedTitlesSet.has(normTitle)) continue;
                  announcedSet.add(did);
                  announcedTitlesSet.add(normTitle);
                  newlyMarkedIds.push(did);
                  newlyMarkedTitles.push(normTitle);
                  freshToAnnounce.push(af);
                }
                if (freshToAnnounce.length > 0) {
                  const updatedAnnounced = [...announcedList, ...newlyMarkedIds].slice(-500);
                  const updatedTitles = [...announcedTitlesList, ...newlyMarkedTitles].slice(-500);
                  await Promise.all([
                    db.setSetting('announced_drive_ids', JSON.stringify(updatedAnnounced)),
                    db.setSetting('announced_drive_titles', JSON.stringify(updatedTitles)),
                  ]);
                  const uploadAlertsOn = (await db.getSetting('upload_alerts_enabled')) !== 'off';
                  if (uploadAlertsOn && env.TELEGRAM_ADMIN_BOT_TOKEN && env.TELEGRAM_ADMIN_ID) {
                    const pdfButtons: Array<Array<{ text: string; callback_data: string }>> = [];
                    for (const af of freshToAnnounce.slice(0, 4)) {
                      const didMatch = String(af.drive_url || '').match(/\/file\/d\/([^/?#]+)/);
                      if (!didMatch) continue;
                      const rec = await db.getDriveFileByDriveId(didMatch[1]);
                      if (rec) {
                        pdfButtons.push([
                          { text: `📥 Get PDF: ${rec.title.slice(0, 32)}`, callback_data: `cb:drv:pdf:${rec.id}` },
                        ]);
                      }
                    }
                    pdfButtons.push([{ text: '📚 Open /lectures', callback_data: 'cb:drv:mod:RS' }]);
                    const studentText = [
                      `🆕 <b>New Lectures Uploaded on Drive!</b>`,
                      '',
                      ...freshToAnnounce.slice(0, 6).map(
                        (f) => `• <b>${escapeHtml(f.subject)}</b>${f.week_num ? ` (W${f.week_num})` : ''} — ${escapeHtml(f.title)}`
                      ),
                      ...(freshToAnnounce.length > 6 ? [`<i>...and ${freshToAnnounce.length - 6} more.</i>`] : []),
                      '',
                      `<i>Tap below to get the PDF directly in chat:</i>`,
                    ].join('\n');
                    const batchId = `drv_${now}_${Math.random().toString(36).slice(2, 6)}`;
                    await db.setSetting(
                      `pending_drive_announce:${batchId}`,
                      JSON.stringify({ studentText, pdfButtons, count: freshToAnnounce.length, createdAt: now })
                    );
                    const list = freshToAnnounce
                      .slice(0, 10)
                      .map(
                        (f) =>
                          `• <b>${escapeHtml(f.subject)}</b>${f.week_num ? ` (W${f.week_num})` : ''} [${escapeHtml(f.kind.toUpperCase())}]: <a href="${escapeHtml(f.drive_url)}">${escapeHtml(f.title)}</a>`
                      );
                    const approvalCard = [
                      `📂 <b>Drive Auto-Sync (${escapeHtml(driveRes.targetLabel)}): +${freshToAnnounce.length} new file(s)</b>`,
                      '',
                      ...list,
                      ...(freshToAnnounce.length > 10 ? [`<i>...and ${freshToAnnounce.length - 10} more.</i>`] : []),
                      '',
                      `<i>Tap below if you want to announce to students (nothing was sent automatically):</i>`,
                    ].join('\n');
                    await tgSendLongText(env.TELEGRAM_ADMIN_BOT_TOKEN, env.TELEGRAM_ADMIN_ID, approvalCard, {
                      parseMode: 'HTML',
                      replyMarkup: {
                        inline_keyboard: [
                          [{ text: '✅ Announce to All Students (1 Tap)', callback_data: `adm:drv_ann_send:${batchId}` }],
                          [{ text: '❌ Keep Silent (Dismiss)', callback_data: `adm:drv_ann_dismiss:${batchId}` }],
                        ],
                      },
                    }).catch(() => {});
                  }
                }
              }
            } catch (err) {
              const errMsg = err instanceof Error ? err.message : String(err);
              await db.addChatLog({
                chat_jid: 'system:drive-sync',
                bot_kind: 'cron',
                user_text: 'autonomous_drive_sync',
                assistant_text: '',
                provider: 'gdrive',
                model: '',
                fallback_chain: '[]',
                tool_calls_json: '[]',
                latency_ms: 0,
                had_error: 1,
                error_detail: errMsg,
              }).catch(() => {});
              await notifyAdminErrorRateLimited(env, db, 'drive_sync', errMsg);
            }
          }

          if (isQuarterHourTick) {
            // Autonomous NotebookLM strong-vision slide & diagram indexer (1 RS PDF every 15 min on idle cron)
            await indexNextUnindexedRsPdf(db, env).catch(() => {});
          }
        }
      })()
    );
  },
};
