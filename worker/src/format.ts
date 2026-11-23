import {
  cleanCourseTitle,
  getGroupPair,
  resolveRoomForGroup,
  type AnnouncementItem,
  type BotRule,
  type BotUser,
  type ChatLogItem,
  type DriveFileRecord,
  type LectureRecord,
  type ScheduleEntry,
  type TimetableLecturesResult,
} from './db.js';

export function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/"/g, '&quot;');
}

export function stripHtmlTags(html: string): string {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:b|strong|i|em|u|s|del|code|pre|blockquote)>/gi, '')
    .replace(/<a\s+href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
}

function convertMarkdownTables(text: string): string {
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  let i = 0;

  const parseRow = (line: string): string[] => {
    const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
    return trimmed.split('|').map((c) => c.trim());
  };

  const isSepRow = (line: string): boolean => /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/.test(line);

  while (i < lines.length) {
    if (i + 1 < lines.length && lines[i].includes('|') && isSepRow(lines[i + 1])) {
      const headers = parseRow(lines[i]).map((h) => h.replace(/\*\*/g, '').trim());
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        const cells = parseRow(lines[i]);
        const formatted = cells
          .map((cell, idx) => {
            const c = cell.trim();
            if (!c) return '';
            const hdr = headers[idx];
            return hdr ? `**${hdr}:** ${c}` : c;
          })
          .filter(Boolean)
          .join(' · ');
        if (formatted) out.push(`• ${formatted}`);
        i++;
      }
      continue;
    }
    out.push(lines[i]);
    i++;
  }
  return out.join('\n');
}

export function markdownToTelegramHtml(md: string): string {
  if (!md) return '';

  const preBlocks: string[] = [];
  const codeSpans: string[] = [];
  const links: Array<{ label: string; url: string }> = [];

  let work = String(md).replace(/\r\n/g, '\n');

  // 1. Protect fenced code blocks
  work = work.replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, (_m, code) => {
    const idx = preBlocks.length;
    preBlocks.push(String(code || '').replace(/\n$/, ''));
    return `@@PRE_${idx}@@`;
  });

  // 2. Protect inline code
  work = work.replace(/`([^`\n]+)`/g, (_m, code) => {
    const idx = codeSpans.length;
    codeSpans.push(String(code || ''));
    return `@@CODE_${idx}@@`;
  });

  // 3. Protect markdown links [label](https://...)
  work = work.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
    const idx = links.length;
    links.push({ label: String(label || url), url: String(url) });
    return `@@LINK_${idx}@@`;
  });

  // 4. Convert markdown pipe tables into crisp mobile-friendly bullets
  work = convertMarkdownTables(work);

  // 5. Escape HTML entities
  work = escapeHtml(work);

  // 6. Headings -> Bold
  work = work.replace(/^[ \t]*#{1,6}[ \t]+(.+)$/gm, (_m, title) => `<b>${title.trim()}</b>`);

  // 7. Markdown bullets -> clean bullet
  work = work.replace(/^[ \t]*[-*][ \t]+/gm, '• ');

  // 8. Bold (**text** / __text__)
  work = work.replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>');
  work = work.replace(/__([^_\n]+?)__/g, '<b>$1</b>');

  // 9. Italic (*text*) avoiding mid-word stars
  work = work.replace(/(^|[^\w*])\*([^\s*](?:[^*\n]*?[^\s*])?)\*(?=[^\w*]|$)/gm, '$1<i>$2</i>');

  // 10. Strikethrough
  work = work.replace(/~~([^~\n]+?)~~/g, '<s>$1</s>');

  // 11. Restore placeholders
  work = work.replace(/@@LINK_(\d+)@@/g, (_m, idxStr) => {
    const l = links[Number(idxStr)];
    return l ? `<a href="${escapeAttr(l.url)}">${escapeHtml(l.label)}</a>` : '';
  });
  work = work.replace(/@@CODE_(\d+)@@/g, (_m, idxStr) => {
    const c = codeSpans[Number(idxStr)];
    return c !== undefined ? `<code>${escapeHtml(c)}</code>` : '';
  });
  work = work.replace(/@@PRE_(\d+)@@/g, (_m, idxStr) => {
    const p = preBlocks[Number(idxStr)];
    return p !== undefined ? `<pre><code>${escapeHtml(p)}</code></pre>` : '';
  });

  return work.replace(/\n{3,}/g, '\n\n').trim();
}

function sessionIcon(sessionType: string): string {
  const t = (sessionType || '').toLowerCase();
  if (t === 'flipped') return '🎬';
  if (t === 'practical' || t === 'lab' || t === 'skills') return '🧪';
  if (t === 'sgd' || t === 'tutorial') return '💬';
  if (t === 'exam' || t === 'quiz' || t === 'ospe') return '🎯';
  if (t === 'advisory') return '🧭';
  return '📚';
}

function shortDateLabel(isoDate: string | null, dayOfWeek: string): string {
  if (!isoDate) return dayOfWeek || 'Scheduled';
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    const mon = dt.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    const wd = dayOfWeek ? dayOfWeek.slice(0, 3) : dt.toLocaleString('en-US', { weekday: 'short', timeZone: 'UTC' });
    return `${wd} ${d} ${mon}`;
  } catch {
    return `${dayOfWeek} ${isoDate}`;
  }
}

export interface ScheduleFormatOptions {
  timeFormat?: '12h' | '24h';
  itemSpacing?: 'spaced' | 'compact';
}

function formatClockTime(raw: string, mode: '12h' | '24h'): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || mode === '24h') return trimmed;
  const m = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return trimmed;
  const h24 = Number(m[1]);
  const mm = m[2];
  if (!Number.isFinite(h24) || h24 < 0 || h24 > 23) return trimmed;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${suffix}`;
}

export function formatScheduleCard(
  entries: ScheduleEntry[],
  groupNumber: number | null,
  headerTitle: string,
  opts?: ScheduleFormatOptions
): string {
  const timeFormat = opts?.timeFormat ?? '12h';
  const itemSpacing = opts?.itemSpacing ?? 'spaced';
  const header = `<b>📅 ${escapeHtml(headerTitle)}</b>${groupNumber ? ` · <code>Group ${groupNumber}</code>` : ''} <i>(${entries.length})</i>`;
  if (!entries.length) {
    return `${header}\n\nNo sessions found for this filter.`;
  }

  const dayGroups: Array<{ key: string; label: string; week: string; rows: ScheduleEntry[] }> = [];
  const byKey = new Map<string, number>();

  for (const e of entries) {
    const key = e.session_date || e.exam_date || e.day_of_week || 'General';
    let idx = byKey.get(key);
    if (idx === undefined) {
      idx = dayGroups.length;
      byKey.set(key, idx);
      dayGroups.push({
        key,
        label: shortDateLabel(e.session_date || e.exam_date, e.day_of_week),
        week: (e.week_label || '').trim(),
        rows: [],
      });
    }
    dayGroups[idx].rows.push(e);
  }

  const blocks: string[] = [];
  let charBudget = header.length + 20;
  let shownEntries = 0;
  const itemSep = itemSpacing === 'spaced' ? '\n\n' : '\n';

  for (const dg of dayGroups) {
    const dayHead = `▸ <b>${escapeHtml(dg.label)}</b>${dg.week ? ` <i>(${escapeHtml(dg.week)})</i>` : ''}`;
    const itemLines: string[] = [];
    for (const e of dg.rows) {
      const icon = sessionIcon(e.session_type);
      const startLbl = formatClockTime(e.start_time, timeFormat);
      const endLbl = e.end_time ? formatClockTime(e.end_time, timeFormat) : '';
      const timeStr = `${startLbl}${endLbl ? `–${endLbl}` : ''}`;
      const title = cleanCourseTitle(e.course);
      const room = resolveRoomForGroup(e.location, e.group_rooms_json, groupNumber);
      const roomBit = room ? ` · 📍 ${escapeHtml(room)}` : '';
      const typeTag = e.session_type && e.session_type.toLowerCase() !== 'lecture' ? ` <i>[${escapeHtml(e.session_type)}]</i>` : '';
      itemLines.push(`  ${icon} <code>${escapeHtml(timeStr)}</code> <b>${escapeHtml(title)}</b>${typeTag}${roomBit}`);
    }
    const blockText = `${dayHead}\n${itemLines.join(itemSep)}`;
    if (charBudget + blockText.length + 4 > 3700 && blocks.length > 0) {
      break;
    }
    blocks.push(blockText);
    charBudget += blockText.length + 2;
    shownEntries += dg.rows.length;
  }

  const footer =
    shownEntries < entries.length
      ? `\n\n<i>Showing ${shownEntries} of ${entries.length} sessions. Tap Today / Tomorrow / Exams below to focus.</i>`
      : '';

  return `${header}\n\n${blocks.join('\n\n')}${footer}`;
}

export function scheduleKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '☀️ Today', callback_data: 'cb:sched:today' },
        { text: '📆 Tomorrow', callback_data: 'cb:sched:tomorrow' },
        { text: '🗓 Next 7 Days', callback_data: 'cb:sched:week' },
      ],
      [
        { text: '🎯 Exams', callback_data: 'cb:sched:exams' },
        { text: '📋 All Sessions', callback_data: 'cb:sched:all' },
      ],
    ],
  };
}

export function lecturesKeyboard(weeks: Array<{ weekLabel: string }>) {
  const wkButtons = weeks.map((w) => {
    const numMatch = w.weekLabel.match(/(\d+)/);
    const short = numMatch ? `W${numMatch[1]}` : w.weekLabel;
    return { text: short, callback_data: `cb:lec:${w.weekLabel}` };
  });
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < wkButtons.length; i += 3) {
    rows.push(wkButtons.slice(i, i + 3));
  }
  rows.push([
    { text: '📚 Textbooks', callback_data: 'cb:lec:textbooks' },
    { text: '⏳ Missing Slides', callback_data: 'cb:lec:missing' },
    { text: '🗂 All Weeks', callback_data: 'cb:lec:summary' },
  ]);
  return { inline_keyboard: rows };
}

export function formatTimetableWeekCard(data: TimetableLecturesResult, mode: string): string {
  const total = data.totalTimetable;
  const matched = data.matchedCount;
  const tbCount = data.textbooks.length;

  if (mode === 'summary') {
    const lines = data.weeks.map((wk) => {
      const done = wk.items.filter((x) => x.matchedLecture !== null).length;
      const firstDate = wk.items[0]?.entry.session_date || '';
      const lastDate = wk.items[wk.items.length - 1]?.entry.session_date || '';
      const span = firstDate && lastDate ? `${firstDate.slice(5)} → ${lastDate.slice(5)}` : '';
      return `• <b>${escapeHtml(wk.weekLabel)}</b>: <b>${wk.items.length}</b> lectures (<code>✅ ${done}/${wk.items.length} slides</code>)${span ? ` · <i>${span}</i>` : ''}`;
    });

    return [
      `<b>📚 CVS Timetable Lectures</b> <i>(${total} in order)</i>`,
      `<code>✅ ${matched}/${total} matched with Vault slides</code> · <code>📖 ${tbCount} Textbooks</code>`,
      '',
      ...lines,
      '',
      `<i>Tap any week below to see every lecture in exact timetable order (nothing skipped).</i>`,
    ].join('\n');
  }

  if (mode === 'textbooks') {
    const lines = data.textbooks.map(
      (t, idx) => `${idx + 1}. 📖 <b>${escapeHtml(t.subject)}</b> — ${escapeHtml(t.title)} <i>(${t.chunk_count} chunks)</i>`
    );
    return [
      `<b>📖 Indexed CVS Textbooks</b> <i>(${tbCount})</i>`,
      '',
      ...(lines.length ? lines : ['No textbooks indexed yet.']),
    ].join('\n');
  }

  if (mode === 'missing') {
    const missing = data.weeks.flatMap((w) =>
      w.items.filter((it) => it.matchedLecture === null).map((it) => ({ wk: w.weekLabel, item: it }))
    );
    const header = `<b>⏳ Timetable Lectures Missing Slides</b> <i>(${missing.length}/${total})</i>`;
    if (!missing.length) {
      return `${header}\n\n✅ Every single timetable lecture has slides indexed in the Vault!`;
    }
    const lines: string[] = [];
    let len = header.length + 20;
    for (const m of missing) {
      const dt = m.item.entry.session_date ? m.item.entry.session_date.slice(5) : m.wk;
      const line = `${m.item.index}. <code>${escapeHtml(dt)}</code> · <b>${escapeHtml(m.item.cleanTitle)}</b>`;
      if (len + line.length > 3650) {
        lines.push(`<i>...and ${missing.length - lines.length} more.</i>`);
        break;
      }
      lines.push(line);
      len += line.length + 1;
    }
    return `${header}\n\n${lines.join('\n')}`;
  }

  // Specific week
  const wkGroup = data.weeks.find((w) => w.weekLabel.toLowerCase() === mode.toLowerCase()) || data.weeks[0];
  if (!wkGroup) {
    return '<b>📚 Lectures</b>\n\nNo timetable lectures found.';
  }
  const done = wkGroup.items.filter((x) => x.matchedLecture !== null).length;
  const header = `<b>📚 ${escapeHtml(wkGroup.weekLabel)} Lectures</b> <i>(${wkGroup.items.length} in order · ✅ ${done} indexed)</i>`;
  const lines = wkGroup.items.map((it) => {
    const status = it.matchedLecture ? '✅' : '⏳';
    const dt = it.entry.session_date ? it.entry.session_date.slice(5) : it.entry.day_of_week.slice(0, 3);
    const flipped = it.entry.session_type.toLowerCase() === 'flipped' ? ' <i>(Flipped)</i>' : '';
    const colonTitle = it.cleanTitle.replace(' — ', ': ');
    const dash = colonTitle.indexOf(': ');
    const prettyTitle =
      dash > 0
        ? `<b>${escapeHtml(colonTitle.slice(0, dash))}:</b> ${escapeHtml(colonTitle.slice(dash + 2))}`
        : escapeHtml(colonTitle);
    return `${it.index}. ${status} <code>${escapeHtml(dt)}</code> ${prettyTitle}${flipped}`;
  });

  return [
    header,
    '<i>✅ = slides in Vault · ⏳ = timetable topic (no PDF uploaded yet)</i>',
    '',
    ...lines,
  ].join('\n');
}

function progressBar(used: number, limit: number, width = 10): string {
  if (limit <= 0) return '░'.repeat(width);
  const ratio = Math.min(1, Math.max(0, used / limit));
  const filled = used > 0 && ratio < 0.08 ? 1 : Math.round(ratio * width);
  return '█'.repeat(filled) + '░'.repeat(Math.max(0, width - filled));
}

function fmtNum(n: number): string {
  return Math.max(0, Math.trunc(n)).toLocaleString('en-US');
}

function quotaLine(label: string, used: number, limit: number, unit = ''): string {
  const rem = Math.max(0, limit - used);
  const uSuffix = unit ? ` ${unit}` : '';
  return `  ${progressBar(used, limit)} <b>${escapeHtml(label)}</b>\n    <code>${fmtNum(used)}/${fmtNum(limit)}${uSuffix}</code> used · <b>${fmtNum(rem)} left</b>`;
}

export function formatSimpleLimitsCard(dayKey: string, usage: Record<string, number>, hasBackupGemini: boolean): string {
  const msgUsed =
    (usage.llm_gemini_lite || 0) +
    (usage.llm_gemini_flash || usage.llm_gemini_flagship || 0) +
    (usage.llm_backup || 0) +
    (usage.llm_gemma || 0);
  const liteLimit = hasBackupGemini ? 2000 : 1000;
  const flagLimit = hasBackupGemini ? 160 : 80;
  const gemmaLimit = hasBackupGemini ? 57600 : 28800;
  const totalMsgPool = liteLimit + flagLimit + 14000 + gemmaLimit;
  const msgRem = Math.max(0, totalMsgPool - msgUsed);

  const ttsUsed = usage.voice_tts || 0;
  const ttsLimit = hasBackupGemini ? 80 : 40;
  const ttsRem = Math.max(0, ttsLimit - ttsUsed);

  const sttUsed = usage.voice_stt || 0;
  const sttLimit = 2000;
  const sttRem = Math.max(0, sttLimit - sttUsed);

  const imgUsed = usage.images || 0;
  const imgLimit = 300;
  const imgRem = Math.max(0, imgLimit - imgUsed);

  const searchUsed = usage.web_search || 0;
  const searchLimit = 33;
  const searchRem = Math.max(0, searchLimit - searchUsed);

  const pdfUsed = usage.files_pdf || 0;

  return [
    `<b>⚡ Daily Limits</b> · <i>${escapeHtml(dayKey)}</i>`,
    '',
    `💬 <b>Messages</b>`,
    `   ${progressBar(msgUsed, totalMsgPool)} <code>${fmtNum(msgUsed)}</code> used · <b>~${fmtNum(msgRem)}+ left</b>`,
    '',
    `🎙 <b>Voice Replies</b>`,
    `   ${progressBar(ttsUsed, ttsLimit)} <code>${fmtNum(ttsUsed)}/${fmtNum(ttsLimit)}</code> · <b>${fmtNum(ttsRem)} left</b> <i>(+ backup)</i>`,
    '',
    `🎤 <b>Voice Notes Sent</b>`,
    `   ${progressBar(sttUsed, sttLimit)} <code>${fmtNum(sttUsed)}/${fmtNum(sttLimit)}</code> · <b>${fmtNum(sttRem)} left</b>`,
    '',
    `🖼 <b>Images</b>`,
    `   ${progressBar(imgUsed, imgLimit)} <code>${fmtNum(imgUsed)}/${fmtNum(imgLimit)}</code> · <b>${fmtNum(imgRem)} left</b>`,
    '',
    `🌐 <b>Web Searches</b>`,
    `   ${progressBar(searchUsed, searchLimit)} <code>${fmtNum(searchUsed)}/${fmtNum(searchLimit)}</code> fast · <b>${fmtNum(searchRem)} left</b> <i>(+ unlimited)</i>`,
    '',
    `📎 <b>PDFs &amp; Files</b>`,
    `   <code>${fmtNum(pdfUsed)}</code> used today · <i>4 MB AI read / 20 MB upload</i>`,
  ].join('\n');
}

export function formatLimitsCard(dayKey: string, usage: Record<string, number>, hasBackupGemini: boolean): string {
  const liteUsed = usage.llm_gemini_lite || 0;
  const flagUsed = usage.llm_gemini_flash || usage.llm_gemini_flagship || 0;
  const backupUsed = usage.llm_backup || 0;
  const gemmaUsed = usage.llm_gemma || 0;
  const ttsUsed = usage.voice_tts || 0;
  const sttUsed = usage.voice_stt || 0;
  const imgUsed = usage.images || 0;
  const searchUsed = usage.web_search || 0;
  const pdfUsed = usage.files_pdf || 0;
  const reqUsed = usage.worker_requests || 0;

  const liteLimit = hasBackupGemini ? 2000 : 1000;
  const flagLimit = hasBackupGemini ? 160 : 80;
  const gemmaLimit = hasBackupGemini ? 57600 : 28800;
  const ttsLimit = hasBackupGemini ? 80 : 40;

  return [
    `<b>⚡ NASU AI · Daily Rate Limits</b>`,
    `<i>Cairo Date: ${escapeHtml(dayKey)} · Instant check (0 AI used)</i>`,
    '',
    `<b>💬 Chat Messages (Auto-Fallback Tiers)</b>`,
    quotaLine('Tier 1 · Gemini Flash-Lite', liteUsed, liteLimit, 'req'),
    quotaLine('Tier 2 · Gemini 3.8 / 4', flagUsed, flagLimit, 'req'),
    quotaLine('Tier 3 · Groq / NIM / OpenCode', backupUsed, 14000, 'req'),
    quotaLine('Tier 4 · Gemma 4 Safety Net', gemmaUsed, gemmaLimit, 'req'),
    '',
    `<b>🎙 Voice & Audio</b>`,
    quotaLine('Voice Replies (Gemini TTS)', ttsUsed, ttsLimit, 'notes'),
    `    <i>+ Fish Audio &amp; Cartesia backup active</i>`,
    quotaLine('Voice Notes In (Groq STT)', sttUsed, 2000, 'notes'),
    `    <i>+ Gemini audio fallback</i>`,
    '',
    `<b>🖼 Images &amp; 🌐 Web Search</b>`,
    quotaLine('Images (Cloudflare FLUX)', imgUsed, 300, 'imgs'),
    `    <i>+ Stable Horde unlimited fallback</i>`,
    quotaLine('Web Search (Tavily)', searchUsed, 33, 'queries'),
    `    <i>+ Serper &amp; DuckDuckGo unlimited</i>`,
    '',
    `<b>📎 PDFs &amp; Files</b>`,
    `  • Used today: <b>${fmtNum(pdfUsed)}</b> files/PDFs`,
    `  • Caps: <code>4 MB</code> direct AI PDF read · <code>20 MB</code> in / <code>50 MB</code> out`,
    '',
    `<b>☁️ Cloudflare Edge Worker</b>`,
    quotaLine('Daily Requests', reqUsed, 100000, 'req'),
  ].join('\n');
}

export function formatAdminPanelCard(
  stats: Awaited<ReturnType<import('./db.js').D1NasuDatabase['getStats']>>,
  dayKey: string,
  usage: Record<string, number>,
  notice?: string
): string {
  const totalAiToday =
    (usage.llm_gemini_lite || 0) +
    (usage.llm_gemini_flagship || 0) +
    (usage.llm_backup || 0) +
    (usage.llm_gemma || 0);
  const accessBadge = stats.accessMode === 'open' ? '🟢 OPEN (All students)' : '🔒 OWNER ONLY';

  return [
    `<b>🛡 NASU AI · Admin Control Panel</b>`,
    `<i>${escapeHtml(dayKey)} · Instant buttons (0 AI cost)</i>`,
    ...(notice ? ['', `✅ <b>${escapeHtml(notice)}</b>`] : []),
    '',
    `<b>Mode:</b> ${accessBadge}`,
    `<b>Vault:</b> <code>${stats.lectures}</code> slide packs · <code>${stats.textbooks}</code> textbooks · <code>${stats.lectureChunks}</code> chunks`,
    `<b>Timetable:</b> <code>${stats.scheduleEntries}</code> entries · <code>${stats.playlists}</code> playlists`,
    `<b>Community:</b> <code>${stats.users}</code> users · <code>${stats.rules}</code> rules · <code>${stats.announcements}</code> alerts`,
    `<b>Today:</b> <code>${totalAiToday}</code> AI calls · <code>${usage.worker_requests || 0}</code> Worker hits`,
    '',
    `<i>Tap any button below, or send text / voice / PDF / photo to update lectures, schedule, rules, or broadcast.</i>`,
  ].join('\n');
}

export function adminPanelKeyboard(accessMode: string) {
  const modeBtn =
    accessMode === 'open'
      ? { text: '🔒 Lock Owner-Only', callback_data: 'adm:toggle_mode' }
      : { text: '🔓 Open to Students', callback_data: 'adm:toggle_mode' };
  return {
    inline_keyboard: [
      [
        { text: '⚡ Live Limits', callback_data: 'adm:limits' },
        { text: '📊 Vault Stats', callback_data: 'adm:stats' },
      ],
      [modeBtn, { text: '👥 Users & Groups', callback_data: 'adm:users' }],
      [
        { text: '⏳ Missing Slides', callback_data: 'adm:missing' },
        { text: '📜 Rules', callback_data: 'adm:rules' },
        { text: '📢 Alerts', callback_data: 'adm:announcements' },
      ],
      [
        { text: '📅 Schedule', callback_data: 'adm:schedule' },
        { text: '⚙️ Controls', callback_data: 'adm:controls' },
        { text: '📝 Logs', callback_data: 'adm:logs' },
      ],
      [{ text: '🔄 Refresh Panel', callback_data: 'adm:panel' }],
    ],
  };
}

export function adminBackKeyboard(extra?: Array<{ text: string; callback_data: string }>) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  if (extra?.length) rows.push(extra);
  rows.push([{ text: '⬅️ Back to Panel', callback_data: 'adm:panel' }]);
  return { inline_keyboard: rows };
}

export function groupPickerKeyboard(backCallback?: string) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const ranges = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14],
  ];
  for (const r of ranges) {
    rows.push(r.map((g) => ({ text: `Group ${g}`, callback_data: `cb:grp:set:${g}` })));
  }
  if (backCallback) {
    rows.push([{ text: '⬅️ Back', callback_data: backCallback }]);
  }
  return { inline_keyboard: rows };
}

export function mainHomeKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '📅 Schedule', callback_data: 'cb:sched:week' },
        { text: '📚 Lectures', callback_data: 'cb:drv:mod:CVS' },
      ],
      [
        { text: '⚡ Daily Limits', callback_data: 'cb:limits' },
        { text: '🧠 Current AI', callback_data: 'cb:model:overview' },
      ],
      [{ text: '👥 Change Group', callback_data: 'cb:grp:pick' }],
    ],
  };
}

export function formatWelcomeOnboardingCard(customWelcome?: string | null): string {
  if (customWelcome?.trim()) {
    return `${escapeHtml(customWelcome.trim())}\n\n<i>Tap below to choose your student group (1–14):</i>`;
  }
  return [
    `<b>✨ Welcome to NASU AI</b>`,
    '',
    `I help with your CVS timetable, exact group rooms, lecture slides, textbooks, YouTube playlists, quizzes, and voice notes.`,
    '',
    `<i>Tap below to pick your student group (1–14) first — no typing needed:</i>`,
  ].join('\n');
}

export function formatAskNameCard(groupNum: number): string {
  const pair = getGroupPair(groupNum);
  return [
    `<b>✅ Group ${groupNum} saved</b> <i>(pair: Groups ${pair[0]} &amp; ${pair[1]})</i>`,
    '',
    `What should I call you?`,
    `<i>Send your name as a message, or tap Skip below.</i>`,
  ].join('\n');
}

export function formatMainHomeCard(
  firstName: string,
  groupNum: number | null,
  customWelcome?: string | null,
  notice?: string
): string {
  const hi = firstName?.trim() ? `, <b>${escapeHtml(firstName.trim())}</b>` : '';
  const grpBadge = groupNum ? ` · <code>Group ${groupNum}</code>` : '';
  const body = customWelcome?.trim()
    ? escapeHtml(customWelcome.trim())
    : `Ready anytime${hi}. Ask about lectures, rooms, quizzes, or voice notes — or tap a button below.`;
  return [
    `<b>✨ NASU AI</b>${grpBadge}`,
    ...(notice ? ['', `<blockquote>${escapeHtml(notice)}</blockquote>`] : []),
    '',
    body,
    '',
    `<i>Shortcuts: /schedule · /lectures · /limits · /model · /resetgroup</i>`,
  ].join('\n');
}

export function formatAdminUsers(users: BotUser[], notice?: string): string {
  const head = notice ? `<b>👥 Users &amp; Groups</b>\n\n<blockquote>${escapeHtml(notice)}</blockquote>` : `<b>👥 Users &amp; Groups</b> <i>(${users.length})</i>`;
  if (!users.length) return `${head}\n\nNo users have messaged the bot yet.`;
  const lines = users.slice(0, 30).map((u, i) => {
    const name = u.first_name || u.username || u.chat_jid;
    const grp = u.group_number ? `Group ${u.group_number}` : 'Unset';
    return `${i + 1}. <b>${escapeHtml(name)}</b> (<code>${escapeHtml(u.chat_jid)}</code>) · <code>${grp}</code> · ${u.messages_count} msgs`;
  });
  return `${head}\n\n${lines.join('\n')}`;
}

export function adminUsersKeyboard(users: BotUser[], ownerChatJid?: string) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const targets = users.filter((u) => u.chat_jid && u.chat_jid !== ownerChatJid).slice(0, 6);
  for (const u of targets) {
    const rawName = (u.first_name || u.username || u.chat_jid.replace(/^tg:/, '')).trim();
    const label = rawName.length > 12 ? `${rawName.slice(0, 11)}…` : rawName;
    rows.push([
      { text: `🔄 Reset ${label}`, callback_data: `adm:rstu:${u.chat_jid}` },
      { text: `🗑 Delete ${label}`, callback_data: `adm:delu:${u.chat_jid}` },
    ]);
  }
  rows.push([{ text: '🔄 Refresh', callback_data: 'adm:users' }]);
  rows.push([{ text: '⬅️ Back to Panel', callback_data: 'adm:panel' }]);
  return { inline_keyboard: rows };
}

export function formatAdminRules(rules: BotRule[]): string {
  if (!rules.length) {
    return `<b>📜 Active Bot Rules</b>\n\nNo custom rules yet.\n\n<i>Tip: send me a message like "add rule: always reply with 3 key exam points" to add one.</i>`;
  }
  const lines = rules.map((r) => `• <b>#${r.id}:</b> ${escapeHtml(r.rule)}`);
  return `<b>📜 Active Bot Rules</b> <i>(${rules.length})</i>\n\n${lines.join('\n')}\n\n<i>Reply with "add rule: ..." or "delete rule #N" anytime.</i>`;
}

export function formatAdminAnnouncements(anns: AnnouncementItem[]): string {
  if (!anns.length) {
    return `<b>📢 Active Announcements</b>\n\nNo active alerts.\n\n<i>Tip: say "post announcement: Cardio OSCE moved to Hall 3" to publish one.</i>`;
  }
  const lines = anns.map((a) => `• <b>#${a.id} · ${escapeHtml(a.title)}:</b> ${escapeHtml(a.body)}`);
  return `<b>📢 Active Announcements</b> <i>(${anns.length})</i>\n\n${lines.join('\n')}`;
}

export function formatAdminChatLogs(logs: ChatLogItem[]): string {
  const header = `<b>📝 Recent Chat &amp; Model Logs</b> <i>(${logs.length})</i>`;
  if (!logs.length) {
    return `${header}\n\nNo chats recorded yet.`;
  }

  const fmtTime = (ms: number) => {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Cairo',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(ms));
    } catch {
      return String(ms);
    }
  };

  const clip = (s: string, max = 90) => {
    const single = String(s || '').replace(/\s+/g, ' ').trim();
    return single.length > max ? `${single.slice(0, max - 1)}…` : single;
  };

  const blocks: string[] = [];
  let len = header.length + 10;

  for (const l of logs) {
    let fallbackCount = 0;
    try {
      const arr = JSON.parse(l.fallback_chain || '[]');
      if (Array.isArray(arr)) fallbackCount = arr.length;
    } catch {
      // ignore
    }
    const badge = l.had_error ? '⚠️' : l.bot_kind === 'admin' ? '🛡' : '🤖';
    const modelTag = l.model ? `<code>${escapeHtml(l.model)}</code>` : '<code>none</code>';
    const fbTag = fallbackCount > 0 ? ` <i>(↩️ ${fallbackCount})</i>` : '';
    const latTag = l.latency_ms ? ` · <i>${(l.latency_ms / 1000).toFixed(1)}s</i>` : '';
    const line1 = `${badge} <b>${escapeHtml(fmtTime(l.created_at))}</b> · ${modelTag}${fbTag}${latTag}`;
    const line2 = `  <b>U:</b> ${escapeHtml(clip(l.user_text, 85))}`;
    const line3 = l.had_error
      ? `  <b>Err:</b> <code>${escapeHtml(clip(l.error_detail, 110))}</code>`
      : `  <b>A:</b> ${escapeHtml(clip(l.assistant_text, 100))}`;
    const blk = `${line1}\n${line2}\n${line3}`;
    if (len + blk.length + 2 > 3750) break;
    blocks.push(blk);
    len += blk.length + 2;
  }

  return `${header}\n\n${blocks.join('\n\n')}`;
}

const MODEL_NAME_MAP: Record<string, string> = {
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-3.8-flash': 'Gemini 3.8 Flash',
  'gemini-3.6-flash': 'Gemini 3.6 Flash',
  'gemini-3-flash-preview': 'Gemini 3 Flash Preview',
  'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
  'gemini-3.1-flash-lite': 'Gemini 3.1 Flash-Lite',
  'gemma-4-31b-it': 'Gemma 4 31B',
  'gemma-4-26b-a4b-it': 'Gemma 4 26B',
  'openai/gpt-oss-120b': 'GPT-OSS 120B (Groq)',
  'openai/gpt-oss-20b': 'GPT-OSS 20B (Groq)',
  'qwen/qwen3.8-27b': 'Qwen 3.8 27B (Groq)',
  'deepseek-v4.1-flash-free': 'DeepSeek v4.1 Flash',
  'mimo-v2.6-flash-free': 'MiMo v2.6 Flash',
  'hy4-flash-free': 'HY4 Flash',
  'longcat-2.5-free': 'LongCat 2.5',
  'nemotron-3.5-super-vl-free': 'Nemotron 3.5 Super VL',
  'nemotron-3.5-lightning-free': 'Nemotron 3.5 Lightning',
  'flint-40b-free': 'Flint 40B',
  'big-pickle': 'Big Pickle',
  'beam-free': 'Beam Free',
  'iceman-free': 'Iceman Free',
  'tidepool-alpha-free': 'Tidepool Alpha',
  'nvidia/nemotron-3.5-super-vl-120b-a12b': 'Nemotron 3.5 Super VL 120B (NVIDIA)',
  'nvidia/nemotron-3.5-lightning-30b-a3b': 'Nemotron 3.5 Lightning 30B (NVIDIA)',
  'nvidia/nemotron-3-ultra-550b-a55b': 'Nemotron 3 Ultra 550B (NVIDIA)',
  'mistralai/mistral-large-4-1t-a52b': 'Mistral Large 4 1T (NVIDIA)',
  'google/gemma-4-31b-it': 'Gemma 4 31B (NVIDIA)',
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast': 'Llama 3.3 70B (CF)',
};

export function friendlyModelName(provider: string, model: string): string {
  const clean = String(model || '').trim();
  if (!clean) return 'Unknown AI';
  if (MODEL_NAME_MAP[clean]) return MODEL_NAME_MAP[clean];
  const base = clean.includes('/') ? clean.split('/').pop()! : clean;
  const titled = base
    .replace(/-free$/i, '')
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
  return provider ? `${titled} (${provider})` : titled;
}

export interface SelectableModelSpec {
  code: string;
  id: string;
  page: 1 | 2;
  label: string;
  short: string;
  tier: 'low' | 'medium' | 'high';
  note: string;
  getLimit: (hasBackupGemini: boolean) => number;
}

export const SELECTABLE_MODELS: SelectableModelSpec[] = [
  // Page 1: Gemini, Groq, Cloudflare & Top Vision (13 models)
  {
    code: 'm0',
    id: 'gemini-4-hydrogen',
    page: 1,
    label: 'Gemini 4 Hydrogen',
    short: 'Gemini 4 Hydro',
    tier: 'low',
    note: 'Top Gemini flagship · low cap',
    getLimit: (bkp) => (bkp ? 40 : 20),
  },
  {
    code: 'm1',
    id: 'gemini-3.8-flash',
    page: 1,
    label: 'Gemini 3.8 Flash',
    short: 'Gemini 3.8 Flash',
    tier: 'low',
    note: 'Fast flagship · low cap',
    getLimit: (bkp) => (bkp ? 40 : 20),
  },
  {
    code: 'm2',
    id: 'gemini-3.6-flash',
    page: 1,
    label: 'Gemini 3.6 Flash',
    short: 'Gemini 3.6 Flash',
    tier: 'low',
    note: 'Flagship backup · low cap',
    getLimit: (bkp) => (bkp ? 40 : 20),
  },
  {
    code: 'm3',
    id: 'gemini-3-flash-preview',
    page: 1,
    label: 'Gemini 3 Flash Preview',
    short: 'Gemini 3 Preview',
    tier: 'low',
    note: 'Preview flagship · low cap',
    getLimit: (bkp) => (bkp ? 40 : 20),
  },
  {
    code: 'm4',
    id: 'gemini-3.5-flash-lite',
    page: 1,
    label: 'Gemini 3.5 Flash-Lite',
    short: 'Gemini 3.5 Lite',
    tier: 'high',
    note: 'Fast everyday Gemini',
    getLimit: (bkp) => (bkp ? 2000 : 1000),
  },
  {
    code: 'm5',
    id: 'gemini-3.1-flash-lite',
    page: 1,
    label: 'Gemini 3.1 Flash-Lite',
    short: 'Gemini 3.1 Lite',
    tier: 'high',
    note: 'Fast Gemini lite backup',
    getLimit: (bkp) => (bkp ? 2000 : 1000),
  },
  {
    code: 'm6',
    id: 'gemma-4-31b-it',
    page: 1,
    label: 'Gemma 4 31B',
    short: 'Gemma 4 31B',
    tier: 'high',
    note: 'Huge quota · plain chat',
    getLimit: (bkp) => (bkp ? 28800 : 14400),
  },
  {
    code: 'm7',
    id: 'gemma-4-26b-a4b-it',
    page: 1,
    label: 'Gemma 4 26B',
    short: 'Gemma 4 26B',
    tier: 'high',
    note: 'Huge quota · plain chat',
    getLimit: (bkp) => (bkp ? 28800 : 14400),
  },
  {
    code: 'm8',
    id: 'openai/gpt-oss-120b',
    page: 1,
    label: 'GPT-OSS 120B (Groq)',
    short: 'GPT-OSS 120B',
    tier: 'medium',
    note: 'Fast 120B · clean Arabic',
    getLimit: () => 1000,
  },
  {
    code: 'm9',
    id: 'qwen/qwen3.8-27b',
    page: 1,
    label: 'Qwen 3.8 27B (Groq)',
    short: 'Qwen 3.8 27B',
    tier: 'medium',
    note: 'Fast Groq · supports images',
    getLimit: () => 1000,
  },
  {
    code: 'm10',
    id: 'openai/gpt-oss-20b',
    page: 1,
    label: 'GPT-OSS 20B (Groq)',
    short: 'GPT-OSS 20B',
    tier: 'high',
    note: 'Ultra-fast Groq 20B',
    getLimit: () => 1000,
  },
  {
    code: 'm11',
    id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    page: 1,
    label: 'Llama 3.3 70B (CF)',
    short: 'Llama 3.3 70B',
    tier: 'high',
    note: 'Cloudflare · plain chat safety',
    getLimit: () => 5000,
  },
  {
    code: 'm12',
    id: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    page: 1,
    label: 'Nemotron 3.5 VL 120B',
    short: 'Nemotron VL 120B',
    tier: 'medium',
    note: 'NVIDIA 120B vision',
    getLimit: () => 1000,
  },
  // Page 2: NVIDIA & OpenCode (13 models)
  {
    code: 'm13',
    id: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    page: 2,
    label: 'Nemotron 3.5 Lightning (NV)',
    short: 'NV Lightning 30B',
    tier: 'medium',
    note: 'NVIDIA fast 30B',
    getLimit: () => 1000,
  },
  {
    code: 'm14',
    id: 'mistralai/mistral-large-4-1t-a52b',
    page: 2,
    label: 'Mistral Large 4 1T (NV)',
    short: 'Mistral 4 1T',
    tier: 'medium',
    note: 'Heavyweight 1T · slow ~24s',
    getLimit: () => 1000,
  },
  {
    code: 'm15',
    id: 'nvidia/nemotron-3-ultra-550b-a55b',
    page: 2,
    label: 'Nemotron 3 Ultra 550B (NV)',
    short: 'Nemotron 550B',
    tier: 'medium',
    note: 'Heavyweight 550B · slow ~25s',
    getLimit: () => 1000,
  },
  {
    code: 'm16',
    id: 'deepseek-v4.1-flash-free',
    page: 2,
    label: 'DeepSeek v4.1 Flash',
    short: 'DeepSeek v4.1',
    tier: 'low',
    note: 'OpenCode · strict free cap',
    getLimit: () => 200,
  },
  {
    code: 'm17',
    id: 'nemotron-3.5-super-vl-free',
    page: 2,
    label: 'Nemotron 3.5 Super VL',
    short: 'OC Nemotron VL',
    tier: 'low',
    note: 'OpenCode · strict free cap',
    getLimit: () => 200,
  },
  {
    code: 'm18',
    id: 'mimo-v2.6-flash-free',
    page: 2,
    label: 'MiMo v2.6 Flash',
    short: 'MiMo v2.6',
    tier: 'low',
    note: 'OpenCode · strict free cap',
    getLimit: () => 200,
  },
  {
    code: 'm19',
    id: 'hy4-flash-free',
    page: 2,
    label: 'HY4 Flash',
    short: 'HY4 Flash',
    tier: 'low',
    note: 'OpenCode · strict free cap',
    getLimit: () => 200,
  },
  {
    code: 'm20',
    id: 'longcat-2.5-free',
    page: 2,
    label: 'LongCat 2.5',
    short: 'LongCat 2.5',
    tier: 'low',
    note: 'OpenCode · strict free cap',
    getLimit: () => 200,
  },
  {
    code: 'm21',
    id: 'nemotron-3.5-lightning-free',
    page: 2,
    label: 'Nemotron 3.5 Lightning (OC)',
    short: 'OC Lightning',
    tier: 'low',
    note: 'OpenCode · strict free cap',
    getLimit: () => 200,
  },
  {
    code: 'm22',
    id: 'flint-40b-free',
    page: 2,
    label: 'Flint 40B',
    short: 'Flint 40B',
    tier: 'low',
    note: 'OpenCode · strict free cap',
    getLimit: () => 200,
  },
  {
    code: 'm23',
    id: 'big-pickle',
    page: 2,
    label: 'Big Pickle',
    short: 'Big Pickle',
    tier: 'low',
    note: 'OpenCode · strict free cap',
    getLimit: () => 200,
  },
  {
    code: 'm24',
    id: 'beam-free',
    page: 2,
    label: 'Beam Free',
    short: 'Beam Free',
    tier: 'low',
    note: 'OpenCode · strict free cap',
    getLimit: () => 200,
  },
  {
    code: 'm25',
    id: 'iceman-free',
    page: 2,
    label: 'Iceman Free',
    short: 'Iceman Free',
    tier: 'low',
    note: 'OpenCode · strict free cap',
    getLimit: () => 200,
  },
];

export type ModelViewMode = 'overview' | 'history' | 'picker1' | 'picker2';

export function parseModelQueue(raw: string | null, legacySingle?: string | null): string[] {
  if (raw) {
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        const valid = arr.map((x) => String(x || '').trim()).filter((x) => x && x !== 'auto');
        if (valid.length > 0) return Array.from(new Set(valid));
        return [];
      }
    } catch {
      // fall through
    }
    const trimmed = raw.trim();
    if (trimmed && trimmed !== 'auto' && !trimmed.startsWith('[')) {
      const parts = trimmed.split(',').map((s) => s.trim()).filter((x) => x && x !== 'auto');
      if (parts.length > 0) return Array.from(new Set(parts));
    }
  }
  const single = (legacySingle || '').trim();
  return single && single !== 'auto' ? [single] : [];
}

function queueBadge(idx: number): string {
  const nums = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
  return idx < nums.length ? nums[idx] : `#${idx + 1}`;
}

export function modelSelectionNotice(
  targetId: string,
  usage: Record<string, number>,
  hasBackupGemini: boolean,
  queuePos?: number
): string {
  if (!targetId || targetId === 'auto') {
    return '✨ Auto Mode active — picks the best available AI automatically.';
  }
  const spec = SELECTABLE_MODELS.find((m) => m.id === targetId);
  const label = spec?.label || friendlyModelName('', targetId);
  if (queuePos === -1) {
    return `Removed ${label} from your queue.`;
  }
  const prefix = queuePos && queuePos > 0 ? `#${queuePos} in queue: ` : '';
  if (!spec) return `${prefix}${label}`;
  const used = usage[`model:${spec.id}`] || 0;
  const limit = spec.getLimit(hasBackupGemini);
  const rem = Math.max(0, limit - used);
  if (rem === 0) {
    return `⚠️ ${prefix}${label} hit ${used}/${limit} today — next model in queue will answer until reset.`;
  }
  if (spec.tier === 'low') {
    return `⚠️ ${prefix}${label} (${used}/${limit} used, ${rem} left · low cap). Next in queue covers if full.`;
  }
  if (limit > 0 && used / limit >= 0.7) {
    return `⚠️ ${prefix}${label} (${used}/${limit} used, ${rem} left · near limit).`;
  }
  return `✅ Added ${prefix}${label} (${used}/${limit} used · ${rem} left).`;
}

export function formatModelStatusCard(
  logs: ChatLogItem[],
  tagEnabled: boolean,
  mode: ModelViewMode,
  queue: string[] = [],
  usage: Record<string, number> = {},
  hasBackupGemini = false,
  notice?: string
): string {
  const tagState = tagEnabled ? '🟢 ON' : '⚪ OFF';

  const queueSummaryLines = () => {
    if (!queue.length) return [`<b>Mode:</b> ✨ <b>Auto</b> <i>(Best available across all 26 models)</i>`];
    return [
      `<b>🎯 Your Response Queue</b> <i>(#1 tries first → #2 if busy…)</i>`,
      ...queue.map((id, idx) => {
        const spec = SELECTABLE_MODELS.find((m) => m.id === id);
        const label = spec?.label || friendlyModelName('', id);
        if (!spec) return `  ${queueBadge(idx)} <b>${escapeHtml(label)}</b>`;
        const used = usage[`model:${id}`] || 0;
        const limit = spec.getLimit(hasBackupGemini);
        return `  ${queueBadge(idx)} <b>${escapeHtml(label)}</b> <code>${fmtNum(used)}/${fmtNum(limit)}</code>`;
      }),
    ];
  };

  const fmtTime = (ms: number) => {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Cairo',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(ms));
    } catch {
      return '';
    }
  };

  if (mode === 'picker1' || mode === 'picker2') {
    const pageNum: 1 | 2 = mode === 'picker2' ? 2 : 1;
    const pageTitle = pageNum === 1 ? 'Page 1/2 · Gemini, Groq & CF' : 'Page 2/2 · NVIDIA & OpenCode';
    const pageModels = SELECTABLE_MODELS.filter((m) => m.page === pageNum);

    const lines = pageModels.map((m) => {
      const qIdx = queue.indexOf(m.id);
      const used = usage[`model:${m.id}`] || 0;
      const limit = m.getLimit(hasBackupGemini);
      const rem = Math.max(0, limit - used);
      const ratio = limit > 0 ? used / limit : 0;
      const capIcon = rem === 0 ? '🔴' : m.tier === 'low' || ratio >= 0.7 ? '⚠️' : m.tier === 'medium' ? '🟡' : '🟢';
      const lead = qIdx >= 0 ? queueBadge(qIdx) : capIcon;
      return `${lead} <b>${escapeHtml(m.label)}</b> · <code>${fmtNum(used)}/${fmtNum(limit)}</code> <i>(${fmtNum(rem)} left)</i>\n   <i>${escapeHtml(m.note)}</i>`;
    });

    return [
      `<b>🎛 Model Queue Builder</b> <i>(${pageTitle})</i>`,
      ...queueSummaryLines(),
      ...(notice ? ['', `<blockquote>${escapeHtml(notice)}</blockquote>`] : []),
      '',
      ...lines,
      '',
      `<i>Tap any model to add (#1, #2, #3…) or tap again to remove.</i>`,
    ].join('\n');
  }

  if (!logs.length) {
    return [
      `<b>🧠 Active AI &amp; Model History</b>`,
      '',
      ...queueSummaryLines(),
      `<b>Reply Footer Tag:</b> ${tagState}`,
      '',
      `No AI chats recorded yet — send any message and your active model will show up here.`,
    ].join('\n');
  }

  const latest = logs[0];
  const latestName = friendlyModelName(latest.provider, latest.model);
  const latestLat = latest.latency_ms ? `${(latest.latency_ms / 1000).toFixed(1)}s` : '';

  if (mode === 'history') {
    const header = [
      `<b>🕒 AI Model History</b> <i>(last ${Math.min(16, logs.length)} turns)</i>`,
      ...queueSummaryLines(),
    ].join('\n');

    const lines: string[] = [];
    let budget = header.length + 20;
    for (const l of logs.slice(0, 16)) {
      const name = friendlyModelName(l.provider, l.model);
      const t = fmtTime(l.created_at);
      const lat = l.latency_ms ? ` · ${(l.latency_ms / 1000).toFixed(1)}s` : '';
      const q = String(l.user_text || '').replace(/\s+/g, ' ').trim();
      const snippet = q.length > 48 ? `${q.slice(0, 47)}…` : q;
      const line = `• <code>${escapeHtml(t)}</code> <b>${escapeHtml(name)}</b><i>${escapeHtml(lat)}</i>\n  <i>“${escapeHtml(snippet || '...')}”</i>`;
      if (budget + line.length + 2 > 3750) break;
      lines.push(line);
      budget += line.length + 2;
    }

    return `${header}\n\n${lines.join('\n')}`;
  }

  // Overview mode
  const counts = new Map<string, { count: number; totalMs: number }>();
  for (const l of logs) {
    const name = friendlyModelName(l.provider, l.model);
    const cur = counts.get(name) || { count: 0, totalMs: 0 };
    cur.count += 1;
    cur.totalMs += Number(l.latency_ms || 0);
    counts.set(name, cur);
  }
  const mixSorted = Array.from(counts.entries()).sort((a, b) => b[1].count - a[1].count);
  const totalTurns = logs.length;

  const mixLines = mixSorted.slice(0, 6).map(([name, info]) => {
    const avg = info.count ? (info.totalMs / info.count / 1000).toFixed(1) : '0.0';
    return `  ${progressBar(info.count, totalTurns, 8)} <b>${escapeHtml(name)}</b> — <code>${info.count}x</code> <i>(avg ${avg}s)</i>`;
  });

  const recentLines = logs.slice(0, 6).map((l) => {
    const name = friendlyModelName(l.provider, l.model);
    const t = fmtTime(l.created_at);
    const lat = l.latency_ms ? ` · ${(l.latency_ms / 1000).toFixed(1)}s` : '';
    return `• <code>${escapeHtml(t)}</code> · <b>${escapeHtml(name)}</b><i>${escapeHtml(lat)}</i>`;
  });

  return [
    `<b>🧠 Current AI &amp; Model History</b>`,
    ...(notice ? ['', `<blockquote>${escapeHtml(notice)}</blockquote>`] : []),
    '',
    ...queueSummaryLines(),
    `<b>Last Replied By:</b> <code>${escapeHtml(latestName)}</code> <i>(${escapeHtml(fmtTime(latest.created_at))}${latestLat ? ` · ${latestLat}` : ''})</i>`,
    `<b>Reply Footer Tag:</b> ${tagState}`,
    '',
    `<b>📊 AI Mix</b> <i>(last ${totalTurns} turns)</i>`,
    ...mixLines,
    '',
    `<b>🕒 Latest Turns</b>`,
    ...recentLines,
  ].join('\n');
}

export function modelStatusKeyboard(
  tagEnabled: boolean,
  mode: ModelViewMode,
  queue: string[] = []
) {
  if (mode === 'picker1' || mode === 'picker2') {
    const pageNum: 1 | 2 = mode === 'picker2' ? 2 : 1;
    const pageModels = SELECTABLE_MODELS.filter((m) => m.page === pageNum);
    const rows: Array<Array<{ text: string; callback_data: string }>> = [];

    for (let i = 0; i < pageModels.length; i += 2) {
      const pair = pageModels.slice(i, i + 2).map((m) => {
        const qIdx = queue.indexOf(m.id);
        const prefix = qIdx >= 0 ? `${queueBadge(qIdx)} ` : m.tier === 'low' ? '⚠️ ' : '';
        return {
          text: `${prefix}${m.short}`,
          callback_data: `cb:model:q:${m.code}:${pageNum}`,
        };
      });
      rows.push(pair);
    }

    rows.push([
      {
        text: pageNum === 1 ? '• Page 1: Gemini/Groq/CF •' : '◀️ Page 1: Gemini/Groq/CF',
        callback_data: 'cb:model:picker1',
      },
      {
        text: pageNum === 2 ? '• Page 2: NVIDIA/OpenCode •' : 'Page 2: NVIDIA/OpenCode ▶️',
        callback_data: 'cb:model:picker2',
      },
    ]);
    rows.push([
      { text: '🧹 Clear Queue', callback_data: `cb:model:qclear:${pageNum}` },
      { text: '✨ Auto Mode', callback_data: 'cb:model:qauto' },
    ]);
    rows.push([{ text: '⬅️ Back to Overview', callback_data: 'cb:model:overview' }]);
    return { inline_keyboard: rows };
  }

  const tagBtn = {
    text: tagEnabled ? '🏷 Reply Tag: ON' : '🏷 Reply Tag: OFF',
    callback_data: 'cb:model:toggle_tag',
  };
  const viewBtn =
    mode === 'overview'
      ? { text: '🕒 Full History', callback_data: 'cb:model:history' }
      : { text: '📊 Overview', callback_data: 'cb:model:overview' };
  return {
    inline_keyboard: [
      [{ text: `🎛 Model Queue (${SELECTABLE_MODELS.length})`, callback_data: 'cb:model:picker1' }, viewBtn],
      [tagBtn, { text: '🔄 Refresh', callback_data: `cb:model:${mode}` }],
    ],
  };
}

export interface BotControlConfig {
  accessMode: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  reactionsEnabled: boolean;
  voiceEnabled: boolean;
  dailyMsgLimit: number;
  globalTemperature: number;
  globalDefaultQueue: string[];
  scheduleTimeFormat: '12h' | '24h';
  scheduleItemSpacing: 'spaced' | 'compact';
  systemPromptAddon: string;
  bannedCount: number;
}

export function formatAdminControlsCard(cfg: BotControlConfig, notice?: string): string {
  const directivePreview = cfg.systemPromptAddon.trim();
  const lines = [
    `<b>⚙️ Main Bot Live Controls</b> <i>(no redeploy)</i>`,
    ...(notice ? ['', `<blockquote>${escapeHtml(notice)}</blockquote>`] : []),
    '',
    `<b>Access Mode:</b> ${cfg.accessMode === 'open' ? '🔓 Open to Students' : '🔒 Owner Only'}`,
    `<b>Maintenance Mode:</b> ${cfg.maintenanceMode ? '🛠 ON (students paused)' : '🟢 OFF (live)'}`,
    `<b>Emoji Reactions:</b> ${cfg.reactionsEnabled ? '👍 ON' : '🚫 OFF'}`,
    `<b>Voice Notes (TTS):</b> ${cfg.voiceEnabled ? '🎙 ON' : '🔇 OFF'}`,
    `<b>Schedule Time:</b> ${cfg.scheduleTimeFormat === '12h' ? '🕐 12-Hour (AM/PM)' : '🕓 24-Hour'}`,
    `<b>Schedule Spacing:</b> ${cfg.scheduleItemSpacing === 'spaced' ? '↕️ Spaced (blank line)' : '📏 Compact'}`,
    `<b>Temperature:</b> <code>${cfg.globalTemperature.toFixed(2)}</code>`,
    `<b>Daily Student Limit:</b> ${cfg.dailyMsgLimit > 0 ? `<code>${cfg.dailyMsgLimit} msgs/day</code>` : '♾ Unlimited'}`,
    `<b>Global Default Queue:</b> ${cfg.globalDefaultQueue.length ? `<code>${escapeHtml(cfg.globalDefaultQueue.join(' → '))}</code>` : '✨ Auto Router'}`,
    `<b>Banned Users:</b> <code>${cfg.bannedCount}</code>`,
    `<b>Live Directive:</b> ${
      directivePreview
        ? `<blockquote>${escapeHtml(directivePreview.slice(0, 260))}${directivePreview.length > 260 ? '…' : ''}</blockquote>`
        : '<i>None</i>'
    }`,
    '',
    `<i>Tap toggles below, or ask Admin Bot to edit prompt directive, ban users, inspect student chats, or query D1.</i>`,
  ];
  return lines.join('\n');
}

export function adminControlsKeyboard(cfg: BotControlConfig) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    [
      {
        text: cfg.accessMode === 'open' ? '🔓 Access: Open' : '🔒 Access: Owner',
        callback_data: 'adm:cfg:access',
      },
      {
        text: cfg.maintenanceMode ? '🛠 Maint: ON' : '🟢 Maint: OFF',
        callback_data: 'adm:cfg:maint',
      },
    ],
    [
      {
        text: cfg.reactionsEnabled ? '👍 Reactions: ON' : '🚫 Reactions: OFF',
        callback_data: 'adm:cfg:react',
      },
      {
        text: cfg.voiceEnabled ? '🎙 Voice: ON' : '🔇 Voice: OFF',
        callback_data: 'adm:cfg:voice',
      },
    ],
    [
      {
        text: cfg.scheduleTimeFormat === '12h' ? '🕐 Time: 12h AM/PM' : '🕐 Time: 24h',
        callback_data: 'adm:cfg:timefmt',
      },
      {
        text: cfg.scheduleItemSpacing === 'spaced' ? '↕️ Schedule: Spaced' : '↕️ Schedule: Compact',
        callback_data: 'adm:cfg:schedsp',
      },
    ],
    [
      {
        text: `🌡 Temp: ${cfg.globalTemperature.toFixed(2)}`,
        callback_data: 'adm:cfg:temp',
      },
      {
        text: cfg.dailyMsgLimit > 0 ? `🚦 Limit: ${cfg.dailyMsgLimit}/d` : '🚦 Limit: Unlimited',
        callback_data: 'adm:cfg:limit',
      },
    ],
  ];
  if (cfg.systemPromptAddon.trim()) {
    rows.push([{ text: '🧹 Clear Live Directive', callback_data: 'adm:cfg:clr_addon' }]);
  }
  rows.push([
    { text: '🔄 Refresh', callback_data: 'adm:controls' },
    { text: '⬅️ Back to Panel', callback_data: 'adm:panel' },
  ]);
  return { inline_keyboard: rows };
}

// ---------- Google Drive /lecture Button Navigator ----------

const DRIVE_SUBJECT_CODES: Array<[string, string]> = [
  ['anat_e', 'Anatomy & Embryology'],
  ['anat', 'Anatomy'],
  ['bioc', 'Biochemistry'],
  ['card', 'Cardiology'],
  ['clin', 'Clinical'],
  ['genp', 'General Practical'],
  ['hist', 'Histology'],
  ['micr', 'Microbiology'],
  ['path', 'Pathology'],
  ['phar', 'Pharmacology'],
  ['phys', 'Physiology'],
  ['form', 'Formative Quizzes'],
  ['ovw', 'Overview'],
];

export function driveSubjectToCode(subject: string): string {
  const clean = subject.trim().toLowerCase();
  const hit = DRIVE_SUBJECT_CODES.find(([, name]) => name.toLowerCase() === clean);
  if (hit) return hit[0];
  return clean.replace(/[^a-z0-9]+/g, '').slice(0, 8) || 'subj';
}

export function driveCodeToSubject(code: string, candidateNames?: string[]): string {
  if (candidateNames?.length) {
    const matched = candidateNames.find((n) => driveSubjectToCode(n) === code);
    if (matched) return matched;
  }
  const hit = DRIVE_SUBJECT_CODES.find(([c]) => c === code);
  return hit ? hit[1] : code;
}

function subjectEmoji(subject: string): string {
  const low = subject.toLowerCase();
  if (low.includes('anatomy')) return '🦴';
  if (low.includes('phys')) return '🫀';
  if (low.includes('pharm')) return '💊';
  if (low.includes('path')) return '🔬';
  if (low.includes('bioc')) return '🧬';
  if (low.includes('hist')) return '🧫';
  if (low.includes('micro')) return '🦠';
  if (low.includes('cardio') || low.includes('clin')) return '🩺';
  return '📘';
}

function trimBtn(label: string, max = 44): string {
  const s = label.replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

export function formatDriveModulesCard(activeModule = 'CVS'): string {
  return [
    `<b>🗂 NASU Courses · Modules</b>`,
    '',
    `Select a module below to browse all weeks, lectures, SGDs, practicals, and formative exams:`,
    `<i>Current active module: <b>${escapeHtml(activeModule)}</b></i>`,
  ].join('\n');
}

export function driveModulesKeyboard(activeModule = 'CVS') {
  const mods: Array<{ code: string; label: string }> = [
    { code: 'BL', label: '🩸 BL — Blood & Lymphatics' },
    { code: 'CVS', label: '❤️ CVS — Cardiovascular' },
    { code: 'RS', label: '🫁 RS — Respiratory' },
  ];
  return {
    inline_keyboard: mods.map((m) => [
      {
        text: m.code === activeModule ? `${m.label} • Active` : m.label,
        callback_data: `cb:drv:mod:${m.code}`,
      },
    ]),
  };
}

export function formatDriveModuleHubCard(
  moduleCode: string,
  weeks: number[],
  formativeCount: number,
  practicalCount: number
): string {
  if (!weeks.length && !formativeCount && !practicalCount) {
    return [
      `<b>📁 ${escapeHtml(moduleCode)} Module</b>`,
      '',
      `No Google Drive folder is linked to <b>${escapeHtml(moduleCode)}</b> yet.`,
      `<i>Tap below to switch back to CVS or browse all modules.</i>`,
    ].join('\n');
  }
  const latestWeek = weeks[weeks.length - 1];
  return [
    `<b>📚 ${escapeHtml(moduleCode)} Module · Drive Library</b>`,
    '',
    `Select a week (Weeks ${weeks[0] ?? 5}–${latestWeek ?? 10}), formative quizzes, or practical files:`,
  ].join('\n');
}

export function driveModuleHubKeyboard(
  moduleCode: string,
  weeks: number[],
  formativeCount: number,
  practicalCount: number
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  if (!weeks.length && !formativeCount && !practicalCount) {
    rows.push([{ text: '❤️ Open CVS Module', callback_data: 'cb:drv:mod:CVS' }]);
    rows.push([{ text: '⬅️ All Modules (BL / CVS / RS)', callback_data: 'cb:drv:mods' }]);
    return { inline_keyboard: rows };
  }

  for (let i = 0; i < weeks.length; i += 3) {
    rows.push(
      weeks.slice(i, i + 3).map((w) => ({
        text: `📅 Week ${w}`,
        callback_data: `cb:drv:w:${moduleCode}:${w}`,
      }))
    );
  }

  const extras: Array<{ text: string; callback_data: string }> = [];
  if (formativeCount > 0) {
    extras.push({ text: `📝 Formative Exams (${formativeCount})`, callback_data: `cb:drv:fm:${moduleCode}` });
  }
  if (practicalCount > 0) {
    extras.push({ text: `🧪 Practical Files (${practicalCount})`, callback_data: `cb:drv:pr:${moduleCode}` });
  }
  if (extras.length) rows.push(extras);

  rows.push([{ text: '🔄 Switch Module (BL / CVS / RS)', callback_data: 'cb:drv:mods' }]);
  return { inline_keyboard: rows };
}

export function formatDriveWeekSubjectsCard(
  moduleCode: string,
  weekNum: number,
  subjects: Array<{ subject: string; count: number }>
): string {
  return [
    `<b>📅 ${escapeHtml(moduleCode)} · Week ${weekNum}</b>`,
    '',
    subjects.length
      ? `Tap a subject below (${subjects.length} subjects with files in Week ${weekNum}):`
      : `No files uploaded under Week ${weekNum} yet.`,
  ].join('\n');
}

export function driveWeekSubjectsKeyboard(
  moduleCode: string,
  weekNum: number,
  subjects: Array<{ subject: string; count: number }>
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  let row: Array<{ text: string; callback_data: string }> = [];
  for (const s of subjects) {
    const btn = {
      text: `${subjectEmoji(s.subject)} ${s.subject} (${s.count})`,
      callback_data: `cb:drv:s:${moduleCode}:${weekNum}:${driveSubjectToCode(s.subject)}`,
    };
    if (btn.text.length > 21) {
      if (row.length) {
        rows.push(row);
        row = [];
      }
      rows.push([btn]);
    } else {
      row.push(btn);
      if (row.length === 2) {
        rows.push(row);
        row = [];
      }
    }
  }
  if (row.length) rows.push(row);

  rows.push([{ text: `⬅️ Back to ${moduleCode} Weeks`, callback_data: `cb:drv:mod:${moduleCode}` }]);
  return { inline_keyboard: rows };
}

export function formatDriveSubjectKindsCard(
  moduleCode: string,
  weekNum: number,
  subject: string,
  kinds: Array<{ kind: string; count: number }>
): string {
  return [
    `<b>${subjectEmoji(subject)} ${escapeHtml(subject)}</b> · <code>${escapeHtml(moduleCode)} Week ${weekNum}</code>`,
    '',
    kinds.length ? `Tap what you need below:` : `No files in this subject for Week ${weekNum}.`,
  ].join('\n');
}

export function driveSubjectKindsKeyboard(
  moduleCode: string,
  weekNum: number,
  subject: string,
  kinds: Array<{ kind: string; count: number }>
) {
  const sc = driveSubjectToCode(subject);
  const labelFor = (kind: string, cnt: number) => {
    if (kind === 'lecture') return `📚 Lectures (${cnt})`;
    if (kind === 'sgd') return `💬 SGDs (${cnt})`;
    if (kind === 'practical') return `🧪 Practical (${cnt})`;
    return `📎 Files (${cnt})`;
  };
  const kindBtns = kinds.map((k) => ({
    text: labelFor(k.kind, k.count),
    callback_data: `cb:drv:k:${moduleCode}:${weekNum}:${sc}:${k.kind}`,
  }));
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  if (kindBtns.length) rows.push(kindBtns);
  rows.push([
    { text: `⬅️ Week ${weekNum} Subjects`, callback_data: `cb:drv:w:${moduleCode}:${weekNum}` },
    { text: `🏠 ${moduleCode} Home`, callback_data: `cb:drv:mod:${moduleCode}` },
  ]);
  return { inline_keyboard: rows };
}

export function formatDrivePracticalSubjectsCard(
  moduleCode: string,
  subjects: Array<{ subject: string; count: number }>
): string {
  return [
    `<b>🧪 ${escapeHtml(moduleCode)} · Practical Files</b>`,
    '',
    subjects.length ? `Choose a subject below:` : `No practical folders found yet.`,
  ].join('\n');
}

export function drivePracticalSubjectsKeyboard(
  moduleCode: string,
  subjects: Array<{ subject: string; count: number }>
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < subjects.length; i += 2) {
    rows.push(
      subjects.slice(i, i + 2).map((s) => ({
        text: `${subjectEmoji(s.subject)} ${s.subject} (${s.count})`,
        callback_data: `cb:drv:ps:${moduleCode}:${driveSubjectToCode(s.subject)}`,
      }))
    );
  }
  rows.push([{ text: `⬅️ Back to ${moduleCode} Weeks`, callback_data: `cb:drv:mod:${moduleCode}` }]);
  return { inline_keyboard: rows };
}

export function formatDriveFileListCard(title: string, subtitle: string, files: DriveFileRecord[]): string {
  const lines = [
    `<b>${escapeHtml(title)}</b>`,
    `<i>${escapeHtml(subtitle)}</i>`,
    '',
    ...files.slice(0, 25).map((f, i) => `${i + 1}. <b>${escapeHtml(f.title)}</b>`),
    '',
    files.length ? `<i>Tap any file below to get its direct Google Drive link:</i>` : `No files found.`,
  ];
  return lines.join('\n');
}

export function driveFileListKeyboard(files: DriveFileRecord[], backCb: string, homeCb: string) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = files.slice(0, 25).map((f, i) => [
    { text: `${i + 1}. ${trimBtn(f.title, 42)}`, callback_data: `cb:drv:f:${f.id}` },
  ]);
  rows.push([
    { text: '⬅️ Back', callback_data: backCb },
    { text: '🏠 Home', callback_data: homeCb },
  ]);
  return { inline_keyboard: rows };
}

export function formatDriveFileDeliveryCard(file: DriveFileRecord): string {
  const kindLabel =
    file.kind === 'sgd'
      ? 'SGD'
      : file.kind === 'practical'
        ? 'Practical'
        : file.kind === 'formative'
          ? 'Formative Exam'
          : 'Lecture';
  const locBits = [file.module_code];
  if (file.week_num > 0) locBits.push(`Week ${file.week_num}`);
  if (file.subject) locBits.push(file.subject);
  locBits.push(kindLabel);

  return [
    `<b>📄 ${escapeHtml(file.title)}</b>`,
    `<i>${escapeHtml(locBits.join(' · '))}</i>`,
    '',
    `🔗 <a href="${escapeHtml(file.drive_url)}">Open / Download on Google Drive</a>`,
  ].join('\n');
}

export function driveFileDeliveryKeyboard(file: DriveFileRecord) {
  return {
    inline_keyboard: [[{ text: '📂 Open on Google Drive', url: file.drive_url }]],
  };
}
