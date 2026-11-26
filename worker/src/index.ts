import type { Env } from './env.js';
import { cleanCourseTitle, D1NasuDatabase, getGroupPair, resolveRoomForGroup, type PlaylistVideo, type ScheduleEntry } from './db.js';
import {
  adminBackKeyboard,
  adminControlsKeyboard,
  adminPanelKeyboard,
  adminUserChatKeyboard,
  adminUsersKeyboard,
  aiModeOffKeyboard,
  aiModeWelcomeKeyboard,
  aucPickerKeyboard,
  driveCodeToSubject,
  driveFileDeliveryKeyboard,
  driveFileListKeyboard,
  driveModuleHubKeyboard,
  driveModulesKeyboard,
  drivePracticalSubjectsKeyboard,
  driveRelatedVideosKeyboard,
  driveSubjectKindsKeyboard,
  driveWeekSubjectsKeyboard,
  escapeHtml,
  formatAdminAnnouncements,
  formatAdminChatLogs,
  formatAdminControlsCard,
  formatAdminPanelCard,
  formatAdminRules,
  formatAdminUserChatCard,
  formatAdminUsers,
  formatAiModeOffCard,
  formatAiModeWelcomeCard,
  formatAskNameCard,
  formatAucPickerCard,
  formatDriveFileDeliveryCard,
  formatDriveFileListCard,
  formatDriveModuleHubCard,
  formatDriveModulesCard,
  formatDrivePracticalSubjectsCard,
  formatDriveRelatedVideosCard,
  formatDriveSubjectKindsCard,
  formatDriveWeekSubjectsCard,
  formatLimitsCard,
  formatMainHomeCard,
  formatModelStatusCard,
  formatPlaylistVideosCard,
  formatPlaylistsHubCard,
  formatProfileHomeCard,
  formatProfileJobsCard,
  formatProfileMemoryCard,
  formatProfileResetConfirmCard,
  formatScheduleCard,
  formatSimpleLimitsCard,
  formatStudyDrillCard,
  formatStudyHubCard,
  formatSubjectPlaylistsCard,
  formatTimetableWeekCard,
  formatWelcomeOnboardingCard,
  friendlyModelName,
  groupPickerKeyboard,
  lecturesKeyboard,
  mainHomeKeyboard,
  markdownToTelegramHtml,
  modelSelectionNotice,
  modelStatusKeyboard,
  parseModelQueue,
  playlistVideosKeyboard,
  playlistsHubKeyboard,
  profileHomeKeyboard,
  profileJobsKeyboard,
  profileResetConfirmKeyboard,
  profileSubKeyboard,
  scheduleKeyboard,
  SELECTABLE_MODELS,
  stripHtmlTags,
  studyDrillKeyboard,
  studyHubKeyboard,
  subjectPlaylistsKeyboard,
  type BotControlConfig,
  type ModelViewMode,
} from './format.js';
import { transcribeAudioEdge, uint8ToBase64 } from './media.js';
import { buildSystemPrompt, humanizeText, splitIntoBubbles } from './persona.js';
import { EdgeModelRouter, type ChatMessage, type MediaPart, type ToolDefinition } from './router.js';
import { ADMIN_TOOLS, executeAdminToolEdge, type AdminUploadMeta } from './admin-tools.js';
import { buildAucScheduleEntries, cairoDateStr, dateRangeIso, executeStudentTool, STUDENT_TOOLS, type EdgeToolContext } from './tools.js';

interface TgUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  username?: string;
}

interface TgMessage {
  message_id: number;
  from?: TgUser;
  chat: { id: number; type: string };
  text?: string;
  caption?: string;
  reply_to_message?: { text?: string; caption?: string };
  voice?: { file_id: string };
  audio?: { file_id: string; file_name?: string };
  photo?: Array<{ file_id: string }>;
  document?: { file_id: string; file_name?: string; mime_type?: string; file_size?: number };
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
}

async function tgJson(token: string, method: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await res.json()) as { ok: boolean; result?: unknown; description?: string };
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
  return (await res.json()) as { ok: boolean; description?: string };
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

async function tgSendLongText(
  token: string,
  chatId: string,
  text: string,
  opts?: { parseMode?: 'HTML'; replyMarkup?: Record<string, unknown> }
): Promise<void> {
  const chunks = splitMessageChunks(text, 3900);
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const isLast = i === chunks.length - 1;
    const extraMarkup = isLast && opts?.replyMarkup ? { reply_markup: opts.replyMarkup } : {};
    if (opts?.parseMode === 'HTML') {
      const res = await tgJson(token, 'sendMessage', {
        chat_id: chatId,
        text: chunk,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        ...extraMarkup,
      });
      if (!res.ok) {
        await tgJson(token, 'sendMessage', {
          chat_id: chatId,
          text: stripHtmlTags(chunk).slice(0, 4000),
          disable_web_page_preview: true,
          ...extraMarkup,
        });
      }
    } else {
      await tgJson(token, 'sendMessage', {
        chat_id: chatId,
        text: chunk,
        disable_web_page_preview: true,
        ...extraMarkup,
      });
    }
  }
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

async function buildScheduleView(db: D1NasuDatabase, chatJid: string, tz: string, mode: string) {
  const [g, schedSpRaw, aucDay] = await Promise.all([
    db.getUserGroup(chatJid),
    db.getSetting('schedule_item_spacing'),
    db.getSetting(`auc_day:${chatJid}`),
  ]);
  const itemSpacing = schedSpRaw === 'compact' ? 'compact' : 'spaced';
  let entries;
  let title = 'Next 7 Days';
  let aucDates: string[] = [];
  if (mode === 'yesterday') {
    const dStr = cairoDateStr(-1, tz);
    entries = await db.listSchedule({ date: dStr, groupNumber: g });
    title = `Yesterday (${dStr})`;
    aucDates = [dStr];
  } else if (mode === 'today') {
    const dStr = cairoDateStr(0, tz);
    entries = await db.listSchedule({ date: dStr, groupNumber: g });
    title = `Today (${dStr})`;
    aucDates = [dStr];
  } else if (mode === 'tomorrow') {
    const dStr = cairoDateStr(1, tz);
    entries = await db.listSchedule({ date: dStr, groupNumber: g });
    title = `Tomorrow (${dStr})`;
    aucDates = [dStr];
  } else if (mode === 'exams') {
    entries = (await db.listSchedule({ groupNumber: g })).filter(
      (e) => e.session_type === 'exam' || Boolean(e.exam_date) || /\bexam\b/i.test(e.course)
    );
    title = 'CVS Exams';
  } else if (mode === 'all') {
    entries = await db.listSchedule({ groupNumber: g });
    title = 'Full CVS Schedule';
    aucDates = dateRangeIso(-3, 21, tz);
  } else {
    entries = await db.listSchedule({ dateFrom: cairoDateStr(0, tz), dateTo: cairoDateStr(6, tz), groupNumber: g });
    aucDates = dateRangeIso(0, 7, tz);
    if (!entries.length && !buildAucScheduleEntries(aucDay, aucDates).length) {
      entries = await db.listSchedule({ groupNumber: g });
      title = 'Full CVS Schedule';
      aucDates = dateRangeIso(-3, 21, tz);
    }
  }
  if (mode !== 'exams' && aucDates.length) {
    const aucRows = buildAucScheduleEntries(aucDay, aucDates);
    if (aucRows.length) {
      entries = [...entries, ...aucRows].sort((a, b) => {
        const da = a.session_date || a.exam_date || '9999-99-99';
        const dbb = b.session_date || b.exam_date || '9999-99-99';
        if (da !== dbb) return da.localeCompare(dbb);
        return a.start_time.localeCompare(b.start_time);
      });
    }
  }
  return {
    html: formatScheduleCard(entries, g, title, { timeFormat: '12h', itemSpacing }),
    keyboard: scheduleKeyboard(mode),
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

async function buildDriveModuleView(db: D1NasuDatabase, moduleCode = 'CVS') {
  const mod = (moduleCode || 'CVS').trim().toUpperCase();
  const [weeks, formatives, practicalSubjects] = await Promise.all([
    db.listDriveWeeks(mod),
    db.listDriveFormativeFiles(mod),
    db.listDrivePracticalSubjects(mod),
  ]);
  const practicalCount = practicalSubjects.reduce((acc, s) => acc + Number(s.count || 0), 0);
  return {
    html: formatDriveModuleHubCard(mod, weeks, formatives.length, practicalCount),
    keyboard: driveModuleHubKeyboard(mod, weeks, formatives.length, practicalCount),
  };
}

async function buildLimitsView(db: D1NasuDatabase, env: Env, tz: string, isAdmin = false) {
  const dayKey = cairoDateStr(0, tz);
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
  return (await db.getSetting(`ai_mode:${chatJid}`)) === 'on';
}

async function buildMainHomeView(
  db: D1NasuDatabase,
  chatJid: string,
  tz: string,
  fallbackName: string,
  notice?: string
) {
  const todayIso = cairoDateStr(0, tz);
  const tomorrowIso = cairoDateStr(1, tz);
  const cairoHour = cairoHourOfDay(tz);
  const [user, customWelcome, announcements, aiModeRaw, aucDay] = await Promise.all([
    db.getUser(chatJid),
    db.getSetting('welcome_message'),
    db.listAnnouncements(true),
    db.getSetting(`ai_mode:${chatJid}`),
    db.getSetting(`auc_day:${chatJid}`),
  ]);
  const aiModeOn = aiModeRaw === 'on';
  const groupNum = user?.group_number ?? null;
  const allSchedule = await db.listSchedule({ groupNumber: groupNum });
  const aucRows = buildAucScheduleEntries(aucDay, dateRangeIso(0, 14, tz));
  const allWithAuc = [...allSchedule, ...aucRows];
  const todaySessions = allWithAuc.filter((e) => e.session_date === todayIso);
  let nextSessions: ScheduleEntry[] = [];
  let nextSessionsLabel = '';
  if (!todaySessions.length) {
    const tomorrowSessions = allWithAuc.filter((e) => e.session_date === tomorrowIso);
    if (tomorrowSessions.length) {
      nextSessions = tomorrowSessions;
      nextSessionsLabel = 'Tomorrow';
    } else {
      const futureDates = allWithAuc
        .map((e) => (e.session_date || '').trim())
        .filter((d) => d && d > todayIso)
        .sort();
      if (futureDates.length) {
        const firstDate = futureDates[0];
        nextSessions = allWithAuc.filter((e) => e.session_date === firstDate);
        nextSessionsLabel = `Next (${firstDate.slice(5)})`;
      }
    }
  }
  const nextExam = extractUpcomingExams(allSchedule, todayIso, groupNum)[0] ?? null;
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
      nextExam,
      announcements,
      aiModeOn,
    }),
    keyboard: mainHomeKeyboard(groupNum, aiModeOn),
  };
}

async function buildPlaylistsHubView(db: D1NasuDatabase) {
  const playlists = await db.listPlaylists();
  const counts = new Map<string, number>();
  for (const p of playlists) {
    const s = (p.subject || 'Other').trim() || 'Other';
    counts.set(s, (counts.get(s) || 0) + 1);
  }
  const subjects = Array.from(counts.entries())
    .map(([subject, count]) => ({ subject, count }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
  return {
    html: formatPlaylistsHubCard(subjects, playlists.length),
    keyboard: playlistsHubKeyboard(subjects),
  };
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

async function buildProfileHomeView(db: D1NasuDatabase, chatJid: string, fallbackName: string, notice?: string) {
  const [user, queueRaw, legacySingle, tagSetting, aiModeRaw, aucDay, facts, callbacks, jobs] = await Promise.all([
    db.getUser(chatJid),
    db.getSetting(`model_queue:${chatJid}`),
    db.getSetting(`preferred_model:${chatJid}`),
    db.getSetting(`model_tag:${chatJid}`),
    db.getSetting(`ai_mode:${chatJid}`),
    db.getSetting(`auc_day:${chatJid}`),
    db.listFacts(50, chatJid),
    db.listCallbacks(true, chatJid),
    db.listJobs(true, chatJid),
  ]);
  const aiModeOn = aiModeRaw === 'on';
  const queue = parseModelQueue(queueRaw, legacySingle);
  return {
    html: formatProfileHomeCard({
      firstName: user?.first_name || fallbackName || '',
      groupNum: user?.group_number ?? null,
      aucDay,
      aiModeOn,
      queue,
      tagEnabled: tagSetting === 'on',
      factsCount: facts.length,
      callbacksCount: callbacks.length,
      jobsCount: jobs.length,
      notice,
    }),
    keyboard: profileHomeKeyboard(aiModeOn),
  };
}

async function checkAndCountNonOwnerDailyCap(
  db: D1NasuDatabase,
  token: string,
  chatId: string,
  chatJid: string,
  dayKey: string,
  isOwner: boolean
): Promise<boolean> {
  if (isOwner) return true;
  const dailyCapRaw = await db.getSetting('daily_msg_limit_per_user');
  const dailyCap = Number(dailyCapRaw || 0);
  if (Number.isFinite(dailyCap) && dailyCap > 0) {
    const usageMap = await db.getDailyUsage(dayKey);
    const usedToday = usageMap[`user_msg:${chatJid}`] || 0;
    if (usedToday >= dailyCap) {
      await tgSendLongText(
        token,
        chatId,
        `⏳ <b>Daily Limit Reached</b>\n\nYou've reached today's cap of <code>${dailyCap}</code> AI messages. Zero-AI menus like <code>/start</code> and <code>/lectures</code> still work anytime.`,
        { parseMode: 'HTML' }
      );
      return false;
    }
    await db.incrementUsage(dayKey, `user_msg:${chatJid}`);
  }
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
  userMessageId?: number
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
  const parsedTemp = Number(tempRaw);
  const temperature = Number.isFinite(parsedTemp) && parsedTemp >= 0.1 && parsedTemp <= 1.2 ? parsedTemp : 0.45;
  const activeStudentTools = STUDENT_TOOLS.filter(
    (t) => (reactionsOn || t.name !== 'react_to_message') && (voiceOn || t.name !== 'send_voice_note')
  );

  const nowTime = new Date().toLocaleString('en-GB', { timeZone: tz, dateStyle: 'full', timeStyle: 'short' });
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
    systemPromptAddon: addonRaw || '',
  });

  const conversation: ChatMessage[] = history.map((m) => ({ role: m.role, content: m.content }));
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
      await tgJson(token, 'setMessageReaction', {
        chat_id: chatId,
        message_id: userMessageId,
        reaction: [{ type: 'emoji', emoji }],
      }).catch(() => {});
    },
  };

  const stopTyping = startTypingLoop(token, chatId);

  const startedAt = Date.now();
  const personalQueue = parseModelQueue(queueRaw, legacySingle);
  const globalQueue = parseModelQueue(globalQueueRaw);
  const queue = personalQueue.length > 0 ? personalQueue : globalQueue;
  const preferredModels = queue.length > 0 ? queue : undefined;
  let lastProvider = '';
  let lastModel = '';
  const triedModels: string[] = [];
  const usedTools: string[] = [];
  const actionNotes: string[] = [];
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
          if ((!voiceOn && tc.name === 'send_voice_note') || (!reactionsOn && tc.name === 'react_to_message')) {
            out = JSON.stringify({ error: `${tc.name} is disabled by admin settings.` });
          } else {
            out = await executeStudentTool(tc.name, tc.arguments, toolCtx);
          }
        } catch (err) {
          out = JSON.stringify({ error: err instanceof Error ? err.message : String(err) });
        }
        if (!out.includes('"error"') && !out.includes('"already_in_progress"')) {
          if (tc.name === 'send_voice_note') {
            actionNotes.push(`[Sent voice note: "${String(tc.arguments.text || '').slice(0, 350)}"]`);
          } else if (tc.name === 'create_file') {
            actionNotes.push(`[Sent file: "${String(tc.arguments.file_name || 'file')}"]`);
          } else if (tc.name === 'generate_image') {
            actionNotes.push(`[Sent image: "${String(tc.arguments.prompt || '').slice(0, 200)}"]`);
          }
        }
        conversation.push({
          role: 'tool',
          toolCallId: tc.id,
          toolName: tc.name,
          content: out.length > 6000 ? `${out.slice(0, 5950)}\n...[truncated]` : out,
        });
      }
    }

    if (!finalReply.trim()) {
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

    const bubbles = splitIntoBubbles(humanizeText(finalReply));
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
    for (let i = 0; i < bubbles.length; i++) {
      const html = markdownToTelegramHtml(bubbles[i]) + (i === bubbles.length - 1 ? footerHtml : '');
      await tgSendLongText(token, chatId, html, { parseMode: 'HTML' });
    }
    const joinedReply = bubbles.join('\n\n');
    const storedAssistant = [joinedReply, ...actionNotes].filter(Boolean).join('\n');
    if (storedAssistant) await db.addMessage(chatJid, 'assistant', storedAssistant, 'text');
    await db.addChatLog({
      chat_jid: chatJid,
      bot_kind: 'main',
      user_text: userText,
      assistant_text: joinedReply,
      provider: lastProvider,
      model: lastModel,
      fallback_chain: JSON.stringify(triedModels),
      tool_calls_json: JSON.stringify(usedTools),
      latency_ms: latencyMs,
      had_error: 0,
      error_detail: '',
    });
  } catch (err) {
    // Silent logging only — never display raw error messages to the user in chat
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
      error_detail: err instanceof Error ? err.message : String(err),
    });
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
  const aiModeOn = aiModeRaw === 'on';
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
  notice?: string
) {
  const pageSize = 12;
  const safePage = Math.max(0, Math.trunc(page));
  const fetchCount = (safePage + 1) * pageSize + 1;
  const [user, allMsgs, facts, aiModeRaw, queueRaw, legacySingle] = await Promise.all([
    db.getUser(targetJid),
    db.getRecentMessages(targetJid, fetchCount),
    db.listFacts(20, targetJid),
    db.getSetting(`ai_mode:${targetJid}`),
    db.getSetting(`model_queue:${targetJid}`),
    db.getSetting(`preferred_model:${targetJid}`),
  ]);
  const endIdx = Math.max(0, allMsgs.length - safePage * pageSize);
  const startIdx = Math.max(0, endIdx - pageSize);
  const slice = allMsgs.slice(startIdx, endIdx);
  const hasMoreOlder = startIdx > 0;
  const queue = parseModelQueue(queueRaw, legacySingle);
  return {
    html: formatAdminUserChatCard({
      user,
      targetJid,
      messages: slice,
      facts,
      aiModeOn: aiModeRaw === 'on',
      queue,
      page: safePage,
      hasMoreOlder,
      notice,
    }),
    keyboard: adminUserChatKeyboard(targetJid, safePage, hasMoreOlder, isOwnerAccount),
  };
}

async function handleMainUpdate(update: TgUpdate, env: Env, ctx: ExecutionContext): Promise<void> {
  const db = new D1NasuDatabase(env.DB);
  const token = env.TELEGRAM_BOT_TOKEN;
  const tz = (env.TIMEZONE || 'Africa/Cairo').trim();
  const dayKey = cairoDateStr(0, tz);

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
    const isAiButton =
      data.startsWith('cb:ai:sum:') ||
      data.startsWith('cb:ai:quiz:') ||
      data.startsWith('cb:ai:prep:') ||
      data.startsWith('cb:study:mcq:');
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
                : undefined;
    await tgAnswerCallback(token, cb.id, toastText);
    if (isAiButton && !aiOnForButton) {
      await tgSendLongText(token, chatId, formatAiModeOffCard(), {
        parseMode: 'HTML',
        replyMarkup: aiModeOffKeyboard(),
      });
      return;
    }

    if (data === 'cb:home') {
      const view = await buildMainHomeView(db, chatJid, tz, cb.from.first_name || '');
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data === 'cb:limits') {
      const view = await buildLimitsView(db, env, tz, false);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data.startsWith('cb:model:')) {
      const view = await handleModelCallback(data.slice('cb:model:'.length), db, env, tz, chatJid, false);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data.startsWith('cb:sched:')) {
      const mode = data.slice('cb:sched:'.length) || 'week';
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
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveModulesCard('CVS'),
          driveModulesKeyboard('CVS')
        );
        return;
      }
      if (sub.startsWith('mod:')) {
        const mod = sub.slice('mod:'.length) || 'CVS';
        const view = await buildDriveModuleView(db, mod);
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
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
        const subjList = await db.listDriveSubjectsForWeek(mod, weekNum);
        const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
        const kinds = await db.listDriveKindsForWeekSubject(mod, weekNum, subject);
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
        const subjList = await db.listDriveSubjectsForWeek(mod, weekNum);
        const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
        const files = await db.listDriveFilesForWeekSubjectKind(mod, weekNum, subject, kind);
        const kindLabel =
          kind === 'sgd' ? '💬 SGDs' : kind === 'practical' ? '🧪 Practical' : kind === 'lecture' ? '📚 Lectures' : '📎 Files';
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveFileListCard(`${kindLabel} · ${subject}`, `${mod} · Week ${weekNum} (${files.length} files)`, files),
          driveFileListKeyboard(files, `cb:drv:s:${mod}:${weekNum}:${subjCode}`, `cb:drv:mod:${mod}`)
        );
        return;
      }
      if (sub.startsWith('fm:')) {
        const mod = sub.slice('fm:'.length) || 'CVS';
        const files = await db.listDriveFormativeFiles(mod);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveFileListCard(`📝 ${mod} · Formative Exams`, `${files.length} quizzes available`, files),
          driveFileListKeyboard(files, `cb:drv:mod:${mod}`, `cb:drv:mod:${mod}`)
        );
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
        const subjList = await db.listDrivePracticalSubjects(mod);
        const subject = driveCodeToSubject(subjCode, subjList.map((x) => x.subject));
        const files = await db.listDrivePracticalFiles(mod, subject);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatDriveFileListCard(`🧪 ${mod} Practical · ${subject}`, `${files.length} files available`, files),
          driveFileListKeyboard(files, `cb:drv:pr:${mod}`, `cb:drv:mod:${mod}`)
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
      if (sub.startsWith('f:')) {
        const id = Number(sub.slice('f:'.length));
        const file = Number.isInteger(id) && id > 0 ? await db.getDriveFileById(id) : null;
        if (file) {
          await tgSendLongText(token, chatId, formatDriveFileDeliveryCard(file), {
            parseMode: 'HTML',
            replyMarkup: driveFileDeliveryKeyboard(file),
          });
        }
        return;
      }
      return;
    }
    if (data.startsWith('cb:pl:')) {
      const sub = data.slice('cb:pl:'.length);
      if (sub === 'hub') {
        const view = await buildPlaylistsHubView(db);
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        return;
      }
      if (sub.startsWith('s:')) {
        const subjCode = sub.slice('s:'.length);
        const allPlaylists = await db.listPlaylists();
        const subjNames = Array.from(new Set(allPlaylists.map((p) => (p.subject || 'Other').trim() || 'Other')));
        const subject = driveCodeToSubject(subjCode, subjNames);
        const matching = allPlaylists.filter((p) => ((p.subject || 'Other').trim() || 'Other') === subject);
        await tgEditMessageHtml(
          token,
          chatId,
          msg.message_id,
          formatSubjectPlaylistsCard(subject, matching),
          subjectPlaylistsKeyboard(matching)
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
        if (!(await checkAndCountNonOwnerDailyCap(db, token, chatId, chatJid, dayKey, isOwner))) return;
        const subjCode = sub.slice('mcq:'.length);
        const subject = driveCodeToSubject(subjCode, [
          'Anatomy',
          'Physiology',
          'Pharmacology',
          'Pathology',
          'Biochemistry',
          'Histology',
          'Microbiology',
        ]);
        const prompt = `[Button Action] Give me a high-yield 5-MCQ quiz on CVS ${subject}. Use search_lectures to ground the questions in my university lectures, format cleanly for mobile, and put the answer key with 1-line explanations at the bottom.`;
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
        if (origin === 'model') {
          const view = await buildModelStatusView(db, env, tz, chatJid, 'overview', notice);
          await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        } else if (origin === 'prof') {
          const view = await buildProfileHomeView(db, chatJid, cb.from.first_name || '', notice);
          await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        } else {
          const view = await buildMainHomeView(db, chatJid, tz, cb.from.first_name || '', notice);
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
      if (!(await checkAndCountNonOwnerDailyCap(db, token, chatId, chatJid, dayKey, isOwner))) return;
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
    if (data.startsWith('cb:prof:')) {
      const sub = data.slice('cb:prof:'.length);
      if (sub === 'home') {
        const view = await buildProfileHomeView(db, chatJid, cb.from.first_name || '');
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
          profileSubKeyboard()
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
      if (sub === 'rst_yes') {
        await db.resetAllMemory(chatJid);
        const view = await buildProfileHomeView(
          db,
          chatJid,
          cb.from.first_name || '',
          '🧹 Personal memory, chat history, and reminders cleared.'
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
          await db.setSetting(`onboard_state:${chatJid}`, 'picking_auc');
          await tgEditMessageHtml(
            token,
            chatId,
            msg.message_id,
            formatAucPickerCard(parsed),
            aucPickerKeyboard(null)
          );
        } else {
          await db.setSetting(`onboard_state:${chatJid}`, '');
          const view = await buildMainHomeView(
            db,
            chatJid,
            tz,
            user?.first_name || cb.from.first_name || '',
            `✅ Switched to Group ${parsed}`
          );
          await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
        }
      }
      return;
    }
    if (data === 'cb:auc:pick') {
      const [groupNum, curAuc] = await Promise.all([
        db.getUserGroup(chatJid),
        db.getSetting(`auc_day:${chatJid}`),
      ]);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAucPickerCard(groupNum, curAuc),
        aucPickerKeyboard(curAuc, 'cb:prof:home')
      );
      return;
    }
    if (data.startsWith('cb:auc:set:')) {
      const rawChoice = data.slice('cb:auc:set:'.length).trim();
      const aucVal = rawChoice === 'Sunday' || rawChoice === 'Tuesday' ? rawChoice : '';
      const [onbState, groupNum] = await Promise.all([
        db.getSetting(`onboard_state:${chatJid}`),
        db.getUserGroup(chatJid),
        db.setSetting(`auc_day:${chatJid}`, aucVal),
      ]);
      if (onbState === 'picking_auc') {
        await db.setSetting(`onboard_state:${chatJid}`, 'awaiting_name');
        await tgEditMessageHtml(token, chatId, msg.message_id, formatAskNameCard(groupNum || 1), {
          inline_keyboard: [[{ text: '⏭ Skip', callback_data: 'cb:onboard:skip_name' }]],
        });
      } else {
        const notice = aucVal
          ? `✅ AUC Course set to ${aucVal} (5:00 PM – 8:00 PM)`
          : '✅ AUC Course cleared';
        const view = await buildMainHomeView(db, chatJid, tz, cb.from.first_name || '', notice);
        await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      }
      return;
    }
    if (data === 'cb:onboard:skip_name') {
      await db.setSetting(`onboard_state:${chatJid}`, '');
      const view = await buildMainHomeView(db, chatJid, tz, cb.from.first_name || '');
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

  const rawCmd = (msg.text || '').trim().split(/\s+/)[0]?.split('@')[0]?.toLowerCase() || '';
  if (
    [
      '/start',
      '/lectures',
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
      '/reset',
    ].includes(rawCmd)
  ) {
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
        const view = await buildMainHomeView(db, chatJid, tz, msg.from.first_name || '');
        await tgSendLongText(token, chatId, view.html, {
          parseMode: 'HTML',
          replyMarkup: view.keyboard,
        });
      }
    } else if (rawCmd === '/limits' || rawCmd === '/quota') {
      const view = await buildLimitsView(db, env, tz, false);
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
          const view = await buildMainHomeView(db, chatJid, tz, msg.from.first_name || '', `✅ Group ${parsed} saved`);
          await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
        }
      }
    } else if (rawCmd === '/lectures') {
      const arg = (msg.text || '').replace(/^\/lectures?\S*/i, '').trim().toLowerCase();
      if (arg === 'missing' || arg === 'timetable') {
        const view = await buildLecturesView(db, arg === 'timetable' ? 'summary' : arg, false);
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
      } else {
        const view = await buildDriveModuleView(db, 'CVS');
        await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
      }
    } else if (rawCmd === '/profile' || rawCmd === '/me') {
      const view = await buildProfileHomeView(db, chatJid, msg.from.first_name || '');
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
    } else if (rawCmd === '/memory') {
      const [facts, callbacks] = await Promise.all([db.listFacts(30, chatJid), db.listCallbacks(true, chatJid)]);
      await tgSendLongText(token, chatId, formatProfileMemoryCard(facts, callbacks), {
        parseMode: 'HTML',
        replyMarkup: profileSubKeyboard(),
      });
    } else if (rawCmd === '/jobs') {
      const jobs = await db.listJobs(true, chatJid);
      await tgSendLongText(token, chatId, formatProfileJobsCard(jobs), {
        parseMode: 'HTML',
        replyMarkup: profileJobsKeyboard(jobs),
      });
    } else if (rawCmd === '/reset') {
      await tgSendLongText(token, chatId, formatProfileResetConfirmCard(), {
        parseMode: 'HTML',
        replyMarkup: profileResetConfirmKeyboard(),
      });
    }
    return;
  }

  // Zero-AI name capture during first-time onboarding
  const onbState = await db.getSetting(`onboard_state:${chatJid}`);
  if (onbState === 'awaiting_name') {
    await db.setSetting(`onboard_state:${chatJid}`, '');
    const plainName = (msg.text || '').trim();
    if (!msg.voice && !msg.audio && !msg.photo?.length && !msg.document && plainName && !plainName.startsWith('/') && plainName.length <= 40) {
      await Promise.all([
        db.setUserFirstName(chatJid, plainName),
        db.upsertFact('identity', `User prefers to be called ${plainName}`, 0.95, chatJid),
      ]);
      const view = await buildMainHomeView(db, chatJid, tz, plainName, `Welcome, ${plainName}`);
      await tgSendLongText(token, chatId, view.html, { parseMode: 'HTML', replyMarkup: view.keyboard });
      return;
    }
  }

  if (!(await isAiModeOn(db, chatJid))) return;

  let text = (msg.text || msg.caption || '').trim();
  const quote = (msg.reply_to_message?.text || msg.reply_to_message?.caption || '').trim();
  if (quote) text = `[Replying to: "${quote.slice(0, 400)}"]\n${text}`.trim();

  const mediaParts: MediaPart[] = [];
  let mediaLabel = 'text';

  if (msg.voice || msg.audio) {
    mediaLabel = 'audio';
    try {
      const dl = await tgDownloadFile(token, (msg.voice || msg.audio)!.file_id);
      const ext = dl.filePath.split('.').pop() || 'ogg';
      const stt = await transcribeAudioEdge(dl.bytes, ext, env);
      await db.incrementUsage(dayKey, 'voice_stt');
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
        text = `${text}\n[Note: User attached large PDF "${fname}" (${(dl.bytes.length / (1024 * 1024)).toFixed(1)} MB), which exceeds the 4 MB direct edge PDF limit.]`.trim();
      }
    } catch {
      // ignore
    }
  }

  if (!text && !mediaParts.length) return;
  if (!(await checkAndCountNonOwnerDailyCap(db, token, chatId, chatJid, dayKey, isOwner))) return;
  const router = new EdgeModelRouter(env);
  await runStudentAgentTurn(chatJid, chatId, text, mediaParts, mediaLabel, false, db, router, env, ctx, msg.message_id);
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
    scheduleTimeFormat: scheduleTimeFmt === '24h' ? '24h' : '12h',
    scheduleItemSpacing: scheduleItemSpacing === 'compact' ? 'compact' : 'spaced',
    dailyMsgLimit: Math.max(0, Math.trunc(Number(dailyLimit || 0) || 0)),
    globalTemperature: temp,
    globalDefaultQueue: parseModelQueue(globalQueueRaw),
    systemPromptAddon: promptAddon || '',
    bannedCount: parseBannedList(bannedRaw).length,
  };
}

function selectAdminTools(userText: string, hasUpload: boolean): ToolDefinition[] {
  const txt = userText.trim();
  if (
    !hasUpload &&
    /^(الو+|ألو+|الوو+|hi+|hey+|hello|test|تست|ازيك|إزيك|عامل ايه|تمام|ok|okay|ping|موجود|انت هنا)[!.؟?\s]*$/i.test(txt)
  ) {
    return [];
  }

  const base = [
    'admin_search_code',
    'admin_read_code_file',
    'admin_edit_code_file',
    'admin_get_deploy_status',
    'admin_get_bot_config',
    'admin_set_bot_config',
    'admin_get_chat_logs',
  ];
  const extras: string[] = [];

  if (/code|github|file|edit|button|typing|fix|bug|deploy|commit|worker|tag|default|\.ts|كود|ملف|صلح|تصليح|تعديل|تحديث|مشكلة|مشكله|تقطيع|زر|زرار|نشر|بوت/i.test(txt)) {
    extras.push('admin_list_code_files', 'admin_create_or_update_code_file');
  }
  if (/schedule|timetable|exam|class|group|rule|auc|today|tomorrow|yesterday|جدول|مواعيد|امتحان|قاعدة|قواعد|سكشن|مجموعة|خميس|أحد|اتنين|ثلاث|أربع|امبارح|بكرة|بكره|النهاردة|النهارده/i.test(txt)) {
    extras.push(
      'admin_list_schedule',
      'admin_update_schedule_entry',
      'admin_add_schedule_entry',
      'admin_delete_schedule_entry',
      'admin_list_bot_rules',
      'admin_update_bot_rule',
      'admin_add_bot_rule'
    );
  }
  if (hasUpload || /lecture|pdf|slide|textbook|playlist|youtube|notes|محاضرة|محاضرات|سلايد|كتاب|بلايليست|شيت|مذكرة|ارفع/i.test(txt)) {
    extras.push('admin_index_lecture', 'admin_list_lectures', 'admin_search_lectures', 'admin_list_playlists');
  }
  if (/user|student|chat|fact|memory|ban|unban|mute|queue|model|dm|message|limit|طالب|مستخدم|شخص|حساب|شات|محادثة|بان|حظر|رسالة|موديل|موديلز|ذاكرة/i.test(txt)) {
    extras.push(
      'admin_list_users',
      'admin_read_user_chat',
      'admin_set_user_model_queue',
      'admin_manage_user_facts',
      'admin_ban_user',
      'admin_send_direct_message'
    );
  }
  if (/announce|broadcast|إعلان|اعلان|بث/i.test(txt)) {
    extras.push('admin_post_announcement', 'admin_list_announcements', 'admin_broadcast');
  }
  if (/sql|query|db|reset|counter|setting|استعلام|قاعدة|عداد|تصفير/i.test(txt)) {
    extras.push('admin_query_db', 'admin_get_stats', 'admin_reset_daily_counters', 'admin_set_setting');
  }

  if (extras.length === 0) {
    extras.push('admin_get_stats', 'admin_list_users', 'admin_list_schedule', 'admin_list_bot_rules', 'admin_query_db');
  }

  const ordered = Array.from(new Set([...base, ...extras])).slice(0, 12);
  const allowed = new Set(ordered);
  return ADMIN_TOOLS.filter((t) => allowed.has(t.name));
}

async function renderAdminPanel(db: D1NasuDatabase, tz: string, notice?: string) {
  const dayKey = cairoDateStr(0, tz);
  const [stats, usage] = await Promise.all([db.getStats(), db.getDailyUsage(dayKey)]);
  return {
    html: formatAdminPanelCard(stats, dayKey, usage, notice),
    keyboard: adminPanelKeyboard(stats.accessMode),
  };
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
    await tgAnswerCallback(token, cb.id);

    const chatId = String(msg.chat.id);
    const data = (cb.data || '').trim();

    if (data === 'adm:panel') {
      const p = await renderAdminPanel(db, tz);
      await tgEditMessageHtml(token, chatId, msg.message_id, p.html, p.keyboard);
      return;
    }
    if (data === 'adm:limits') {
      const v = await buildLimitsView(db, env, tz, true);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data === 'adm:stats') {
      const html = await buildAdminStatsHtml(db, env, tz);
      await tgEditMessageHtml(token, chatId, msg.message_id, html, adminBackKeyboard([{ text: '🔄 Refresh Stats', callback_data: 'adm:stats' }]));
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
    if (data === 'adm:users') {
      const users = await db.listUsers(30);
      const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
      await tgEditMessageHtml(token, chatId, msg.message_id, formatAdminUsers(users), adminUsersKeyboard(users, ownerJid));
      return;
    }
    if (data.startsWith('adm:rstu:')) {
      const targetJid = data.slice('adm:rstu:'.length).trim();
      const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
      if (targetJid) await db.resetUserGroup(targetJid);
      const users = await db.listUsers(30);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminUsers(users, `Reset group & onboarding for ${targetJid}`),
        adminUsersKeyboard(users, ownerJid)
      );
      return;
    }
    if (data.startsWith('adm:delu:')) {
      const targetJid = data.slice('adm:delu:'.length).trim();
      const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
      let notice: string | undefined;
      if (targetJid && ownerJid && targetJid === ownerJid) {
        notice = 'Cannot delete owner account.';
      } else if (targetJid) {
        await db.deleteUserCompletely(targetJid);
        notice = `Deleted ${targetJid} completely — they can /start fresh.`;
      }
      const users = await db.listUsers(30);
      await tgEditMessageHtml(token, chatId, msg.message_id, formatAdminUsers(users, notice), adminUsersKeyboard(users, ownerJid));
      return;
    }
    if (data.startsWith('adm:uchat:')) {
      const rest = data.slice('adm:uchat:'.length);
      const lastColon = rest.lastIndexOf(':');
      const targetJid = lastColon > 0 ? rest.slice(0, lastColon).trim() : rest.trim();
      const page = lastColon > 0 ? Math.max(0, Number(rest.slice(lastColon + 1)) || 0) : 0;
      const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
      const v = await buildAdminUserChatView(db, targetJid, page, Boolean(ownerJid && targetJid === ownerJid));
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:uchat_rst:')) {
      const targetJid = data.slice('adm:uchat_rst:'.length).trim();
      const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
      if (targetJid) await db.resetUserGroup(targetJid);
      const v = await buildAdminUserChatView(
        db,
        targetJid,
        0,
        Boolean(ownerJid && targetJid === ownerJid),
        '✅ Group & onboarding reset'
      );
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('adm:uchat_del:')) {
      const targetJid = data.slice('adm:uchat_del:'.length).trim();
      const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
      let notice: string | undefined;
      if (targetJid && ownerJid && targetJid === ownerJid) {
        notice = 'Cannot delete owner account.';
      } else if (targetJid) {
        await db.deleteUserCompletely(targetJid);
        notice = `Deleted ${targetJid} completely — they can /start fresh.`;
      }
      const users = await db.listUsers(30);
      await tgEditMessageHtml(token, chatId, msg.message_id, formatAdminUsers(users, notice), adminUsersKeyboard(users, ownerJid));
      return;
    }
    if (data.startsWith('adm:model:')) {
      const adminJid = `tg-admin:${chatId}`;
      const view = await handleModelCallback(data.slice('adm:model:'.length), db, env, tz, adminJid, true);
      await tgEditMessageHtml(token, chatId, msg.message_id, view.html, view.keyboard);
      return;
    }
    if (data === 'adm:missing') {
      const v = await buildLecturesView(db, 'missing', true);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data.startsWith('cb:lec:')) {
      const mode = data.slice('cb:lec:'.length) || 'summary';
      const v = await buildLecturesView(db, mode, true);
      await tgEditMessageHtml(token, chatId, msg.message_id, v.html, v.keyboard);
      return;
    }
    if (data === 'adm:rules') {
      const rules = await db.listRules(true);
      await tgEditMessageHtml(token, chatId, msg.message_id, formatAdminRules(rules), adminBackKeyboard());
      return;
    }
    if (data === 'adm:announcements') {
      const anns = await db.listAnnouncements(true);
      await tgEditMessageHtml(token, chatId, msg.message_id, formatAdminAnnouncements(anns), adminBackKeyboard());
      return;
    }
    if (data === 'adm:schedule') {
      const [entries, schedSpRaw] = await Promise.all([
        db.listSchedule({ dateFrom: cairoDateStr(0, tz) }),
        db.getSetting('schedule_item_spacing'),
      ]);
      const rows = entries.length ? entries : await db.listSchedule();
      const html = formatScheduleCard(rows, null, entries.length ? 'Upcoming CVS Sessions' : 'CVS Full Timetable', {
        timeFormat: '12h',
        itemSpacing: schedSpRaw === 'compact' ? 'compact' : 'spaced',
      });
      await tgEditMessageHtml(token, chatId, msg.message_id, html, adminBackKeyboard());
      return;
    }
    if (data === 'adm:logs') {
      const logs = await db.listChatLogs(12);
      await tgEditMessageHtml(
        token,
        chatId,
        msg.message_id,
        formatAdminChatLogs(logs),
        adminBackKeyboard([{ text: '🔄 Refresh Logs', callback_data: 'adm:logs' }])
      );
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
          notice = `Access mode switched to ${next}`;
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
            cur.dailyMsgLimit <= 0 ? 30 : cur.dailyMsgLimit <= 30 ? 60 : cur.dailyMsgLimit <= 60 ? 100 : 0;
          await db.setSetting('daily_msg_limit_per_user', String(next));
          notice = next > 0 ? `Student daily cap set to ${next} msgs/day` : 'Student daily cap removed (Unlimited)';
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
  let userText = (msg.text || msg.caption || '').trim();
  const rawCmd = userText.split(/\s+/)[0]?.split('@')[0]?.toLowerCase() || '';

  if (rawCmd === '/start' || rawCmd === '/panel') {
    const p = await renderAdminPanel(db, tz);
    await tgSendLongText(token, chatId, p.html, { parseMode: 'HTML', replyMarkup: p.keyboard });
    return;
  }
  if (rawCmd === '/limits' || rawCmd === '/quota') {
    const v = await buildLimitsView(db, env, tz, true);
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
  if (rawCmd === '/stats') {
    const html = await buildAdminStatsHtml(db, env, tz);
    await tgSendLongText(token, chatId, html, {
      parseMode: 'HTML',
      replyMarkup: adminBackKeyboard([{ text: '🔄 Refresh Stats', callback_data: 'adm:stats' }]),
    });
    return;
  }
  if (rawCmd === '/schedule') {
    const [entries, schedSpRaw] = await Promise.all([
      db.listSchedule(),
      db.getSetting('schedule_item_spacing'),
    ]);
    await tgSendLongText(
      token,
      chatId,
      formatScheduleCard(entries, null, 'CVS Timetable', {
        timeFormat: '12h',
        itemSpacing: schedSpRaw === 'compact' ? 'compact' : 'spaced',
      }),
      {
        parseMode: 'HTML',
        replyMarkup: adminBackKeyboard(),
      }
    );
    return;
  }
  if (rawCmd === '/lectures') {
    const v = await buildLecturesView(db, 'summary', true);
    await tgSendLongText(token, chatId, v.html, { parseMode: 'HTML', replyMarkup: v.keyboard });
    return;
  }
  if (rawCmd === '/playlists') {
    const pls = await db.listPlaylists();
    const lines = pls.slice(0, 30).map(
      (p, i) => `${i + 1}. <b>[${escapeHtml(p.subject)}]</b> <a href="${escapeHtml(p.url)}">${escapeHtml(p.title)}</a>`
    );
    await tgSendLongText(
      token,
      chatId,
      pls.length ? `<b>🎬 Study Playlists</b> <i>(${pls.length})</i>\n\n${lines.join('\n')}` : '<b>🎬 Study Playlists</b>\n\nNo playlists indexed.',
      { parseMode: 'HTML', replyMarkup: adminBackKeyboard() }
    );
    return;
  }
  if (rawCmd === '/rules') {
    const rules = await db.listRules(true);
    await tgSendLongText(token, chatId, formatAdminRules(rules), { parseMode: 'HTML', replyMarkup: adminBackKeyboard() });
    return;
  }
  if (rawCmd === '/users') {
    const users = await db.listUsers(30);
    const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
    await tgSendLongText(token, chatId, formatAdminUsers(users), {
      parseMode: 'HTML',
      replyMarkup: adminUsersKeyboard(users, ownerJid),
    });
    return;
  }
  if (rawCmd === '/logs') {
    const logs = await db.listChatLogs(12);
    await tgSendLongText(token, chatId, formatAdminChatLogs(logs), {
      parseMode: 'HTML',
      replyMarkup: adminBackKeyboard([{ text: '🔄 Refresh Logs', callback_data: 'adm:logs' }]),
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
      const cur = (await db.getSetting('access_mode')) || 'owner_only';
      await tgSendLongText(
        token,
        chatId,
        `<b>🔐 Current Access Mode:</b> <code>${escapeHtml(cur)}</code>\n\nSend <code>/mode open</code> or <code>/mode owner_only</code>, or tap below.`,
        {
          parseMode: 'HTML',
          replyMarkup: adminBackKeyboard([
            { text: cur === 'open' ? '🔒 Lock Owner-Only' : '🔓 Open to Students', callback_data: 'adm:toggle_mode' },
          ]),
        }
      );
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
    await tgSendLongText(token, chatId, '🧹 Admin chat history cleared.', { parseMode: 'HTML' });
    return;
  }

  const stopTyping = startTypingLoop(token, chatId);
  try {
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
      const dl = await tgDownloadFile(token, (msg.voice || msg.audio)!.file_id);
      const stt = await transcribeAudioEdge(dl.bytes, dl.filePath.split('.').pop() || 'ogg', env);
      await db.incrementUsage(dayKey, 'voice_stt');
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
      const dl = await tgDownloadFile(token, msg.photo[msg.photo.length - 1].file_id);
      mediaParts.push({ mimeType: 'image/jpeg', base64: uint8ToBase64(dl.bytes) });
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
      latestUpload = { fileName: fname, extractedText: extracted, uploadedAt: Date.now() };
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
    db.getRecentMessages(adminJid, 20),
    db.listFacts(25, adminJid),
    db.getSetting(`model_queue:${adminJid}`),
    db.getSetting(`preferred_model:${adminJid}`),
    db.getSetting(`model_tag:${adminJid}`),
    db.getStats(),
  ]);
  const hist = rawHist.map((m) => ({ role: m.role, content: m.content })) as ChatMessage[];
  if (mediaParts.length && hist.length) hist[hist.length - 1].media = mediaParts;

  const queue = parseModelQueue(queueRaw, legacySingle);
  const preferredModels = queue.length > 0 ? queue : undefined;
  const tagEnabled = tagSetting !== 'off';
  const adminMemoryBlock =
    adminFacts.length > 0
      ? adminFacts.map((f) => `- [${f.category}] ${f.fact}`).join('\n')
      : '- (None saved yet)';

  const ownerJid = env.TELEGRAM_OWNER_ID ? `tg:${env.TELEGRAM_OWNER_ID}` : undefined;
  const activeAdminTools = selectAdminTools(userText, Boolean(latestUpload || mediaParts.length));
  const sys = `You are the private Cloud Super-Admin Control Assistant for NASU AI with live database and runtime control over Main Bot.
Match admin language calmly and directly (English, Egyptian Arabic, MSA, or Franco — concise, zero hype fillers, no long apologies).
Format replies cleanly for Telegram mobile (short bold lines or bullets; NEVER dump raw JSON blocks or pipe tables).

GOD-MODE CONTROL & EXECUTION RULES:
- LANGUAGE PURITY: Reply strictly in the admin's language (clean Cairene Egyptian Arabic when admin writes Arabic; English when admin writes English). NEVER mix Chinese, French, or stray English words into Arabic sentences. Never introduce yourself by a model name.
- NO TRAILING PERIODS: Never put a period (.) at the end of sentences or short replies.
- STRICT 12-HOUR CLOCK: ALWAYS write all clock times strictly in 12-hour AM/PM format (e.g. 8:00 AM, 5:00 PM – 8:00 PM, or in Arabic ٨:٠٠ ص، ٥:٠٠ م – ٨:٠٠ م). NEVER output 24-hour times like 13:00 or 17:00.
- FOCUS ON LATEST MESSAGE: Respond ONLY to the admin's latest message. Never re-run old unanswered requests when the admin just says الو / hi / test.
- CONSISTENCY ACROSS TURNS & MODELS: Read all conversation history carefully so your answers stay 100% consistent even when the active model changes. When asked about schedule dates (today/tomorrow/yesterday), call admin_list_schedule(day="today"|"tomorrow"|"yesterday") directly. Double-check day names (Tuesday = الثلاثاء, Wednesday = الأربعاء).
- NO FALSE ACTION CLAIMS (CRITICAL): NEVER claim you edited code, created a database table, added a schedule entry, or changed a setting unless the corresponding mutating tool returned success in THIS turn. If a feature does not exist yet in schema/code (e.g. per-user private schedule entries), say so plainly or use the code tools to build it — NEVER pretend an action happened when no write tool ran.
- LIVE STATE: ${s.lectures} lectures, ${s.playlists} playlists, ${s.scheduleEntries} schedule entries, ${s.rules} rules, ${s.users} users, access=${s.accessMode}.
- ACT FIRST: Whenever the admin asks for any change or lookup — reading/searching lectures, reading student chats, editing facts/rules/schedule, changing runtime settings, banning/unbanning, overriding a student's AI queue, resetting usage counters, sending a DM, or querying SQL analytics — call the matching tool IMMEDIATELY without stalling. (ONLY admin_broadcast to all students requires explicit confirmation.)
- LIVE RUNTIME CONTROLS (no redeploy needed): admin_get_bot_config, admin_set_bot_config (access_mode, maintenance_mode, maintenance_message, reactions_enabled, voice_enabled, schedule_item_spacing [spaced/compact], daily_msg_limit_per_user, global_temperature, global_default_queue, system_prompt_addon), admin_reset_daily_counters.
- USER & CHAT INSPECTION: admin_list_users, admin_read_user_chat (reads full conversation history + facts), admin_manage_user_facts (list/upsert/delete — also use chat_jid="${adminJid}" to remember admin preferences/context!), admin_set_user_model_queue, admin_send_direct_message, admin_ban_user, admin_reset_user_group, admin_delete_user, admin_get_chat_logs.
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
If admin sends PDF/notes + subject/title, extract key points or index via admin_index_lecture.`;

  const router = new EdgeModelRouter(env);
  const startedAt = Date.now();
  const turnDeadline = startedAt + 35_000;
  let lastProvider = '';
  let lastModel = '';
  const triedModels: string[] = [];
  const usedTools: string[] = [];
  const toolOutcomes: string[] = [];
  const seenToolCalls = new Set<string>();
  let reply = '';
  try {
    for (let step = 0; step < 6; step++) {
      if (step > 0 && Date.now() > startedAt + 27_000) break;
      const res = await router.chatWithTools({
        system: sys,
        messages: hist,
        tools: activeAdminTools.length ? activeAdminTools : undefined,
        preferFast: !preferredModels,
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
              sendMainMessage: async (jid, t) => {
                const cid = jid.replace(/^tg:/, '');
                await tgSendLongText(env.TELEGRAM_BOT_TOKEN, cid, markdownToTelegramHtml(t), { parseMode: 'HTML' });
              },
            });
          } catch (err) {
            out = JSON.stringify({ error: err instanceof Error ? err.message : String(err) });
          }
        }
        toolOutcomes.push(`${tc.name}:${out.includes('"error"') ? 'err' : 'ok'}`);
        hist.push({ role: 'tool', toolCallId: tc.id, toolName: tc.name, content: out.slice(0, 2800) });
      }
    }
    if (!reply.trim()) {
      const synth = await router.chatWithTools({
        system: sys,
        messages: hist,
        preferFast: !preferredModels,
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
    let clean = humanizeText(reply);
    if (!clean) {
      const uniqueTools = Array.from(new Set(usedTools));
      const readOnlyTools = new Set([
        'admin_search_code',
        'admin_read_code_file',
        'admin_list_code_files',
        'admin_get_deploy_status',
        'admin_get_bot_config',
        'admin_list_users',
        'admin_read_user_chat',
        'admin_search_lectures',
        'admin_query_db',
        'admin_get_chat_logs',
      ]);
      const onlyReadOnly = uniqueTools.length > 0 && uniqueTools.every((t) => readOnlyTools.has(t));
      clean = uniqueTools.length
        ? onlyReadOnly
          ? `قرأت الكود (${uniqueTools.join('، ')}) لكن الوقت/الخطوات خلصت قبل تطبيق التعديل. ابعت تاني أو حدد الملف مباشرة`
          : `تم تنفيذ: ${uniqueTools.join('، ')}`
        : 'لم يصل رد واضح، جرب تبعت تاني';
    }
    const latencyMs = Date.now() - startedAt;
    let modelFooter = '';
    if (tagEnabled && lastModel) {
      const mName = escapeHtml(friendlyModelName(lastProvider, lastModel));
      const sec = (latencyMs / 1000).toFixed(1);
      if (queue.length > 0) {
        const qIdx = queue.indexOf(lastModel);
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

        const dueOneShots = await db.getDueOneShotJobs(now);
        for (const job of dueOneShots) {
          await db.markJobRun(job.id, true);
          const cid = job.chat_jid.replace(/^tg:/, '');
          let payload: { burstCount?: number; promptOrMessage?: string } = {};
          try {
            payload = JSON.parse(job.payload_json) as { burstCount?: number; promptOrMessage?: string };
          } catch {
            // ignore
          }
          if (job.kind === 'reminder_burst') {
            const count = Math.min(5, Math.max(1, Number(payload.burstCount || 1)));
            const text = payload.promptOrMessage || job.name;
            for (let i = 0; i < count; i++) {
              await tgSendLongText(env.TELEGRAM_BOT_TOKEN, cid, markdownToTelegramHtml(text), { parseMode: 'HTML' });
            }
          } else {
            await runStudentAgentTurn(
              job.chat_jid,
              cid,
              `[Scheduled Task "${job.name}"]: ${payload.promptOrMessage || job.name}`,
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
          let payload: { burstCount?: number; promptOrMessage?: string } = {};
          try {
            payload = JSON.parse(job.payload_json) as { burstCount?: number; promptOrMessage?: string };
          } catch {
            // ignore
          }
          if (job.kind === 'reminder_burst') {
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
              `[Scheduled Task "${job.name}"]: ${payload.promptOrMessage || job.name}`,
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
      })()
    );
  },
};
