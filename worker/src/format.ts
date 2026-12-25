import {
  cleanCourseTitle,
  getGroupPair,
  resolveRoomForGroup,
  type AdminUserRow,
  type AdminUserSort,
  type AnnouncementItem,
  type BotRule,
  type BotUser,
  type CallbackItem,
  type ChatLogItem,
  type DailyAdminDigest,
  type DriveFileRecord,
  type EngagementAnalytics,
  type ExtraMaterialRecord,
  type GlobalSearchResult,
  type HabitAnalyticsReport,
  type LectureAudioRecord,
  type LectureRecord,
  type LectureVideoRecord,
  type MidnightCheckupReport,
  type PlaylistVideo,
  type ScheduleEntry,
  type ScheduledJob,
  type StudyPlaylist,
  type StudyPlaylistHit,
  type TimetableLecturesResult,
  type UiEventFeedPage,
  type UiEventSummary,
  type UserFact,
  type UserUiActivity,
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

function cleanLatexMathExpr(expr: string): string {
  const supMap: Record<string, string> = {
    '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
    '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
    '+': '⁺', '-': '⁻', 'n': 'ⁿ', 'i': 'ⁱ',
  };
  const subMap: Record<string, string> = {
    '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
    '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
    '+': '₊', '-': '₋',
  };
  let s = expr
    .replace(/\\Delta\b/g, 'Δ')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\gamma\b/g, 'γ')
    .replace(/\\mu\b/g, 'μ')
    .replace(/\\sigma\b/g, 'σ')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\propto\b/g, '∝')
    .replace(/\\times\b/g, '×')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\div\b/g, '÷')
    .replace(/\\pm\b/g, '±')
    .replace(/\\geq\b/g, '≥')
    .replace(/\\leq\b/g, '≤')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\neq\b/g, '≠')
    .replace(/\\rightarrow\b|\\to\b/g, '→')
    .replace(/\\leftarrow\b/g, '←')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1 / $2)')
    .replace(/\\(?:text|mathrm|mathbf)\{([^}]+)\}/g, '$1');

  s = s.replace(/_\{([^}]+)\}/g, (_m, inner) =>
    String(inner)
      .split('')
      .map((c) => subMap[c] || c)
      .join('')
  );
  s = s.replace(/_([0-9+-])/g, (_m, c) => subMap[c] || c);
  s = s.replace(/\^\{([^}]+)\}/g, (_m, inner) =>
    String(inner)
      .split('')
      .map((c) => supMap[c] || c)
      .join('')
  );
  s = s.replace(/\^([0-9+-ni])/g, (_m, c) => supMap[c] || c);
  return s.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
}

function cleanInlineLatex(text: string): string {
  let out = text.replace(/\$\$([\s\S]+?)\$\$/g, (_m, expr) => cleanLatexMathExpr(expr));
  // Convert inline $...$ when it looks like math/chemistry, leaving currency like "$100" untouched
  out = out.replace(/\$(?!\d+(?:\.\d+)?(?:\s|$))([^\n$]{1,80}?)\$/g, (_m, expr) => cleanLatexMathExpr(expr));
  return out;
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

  // 2. Clean raw LaTeX ($O_2$, $\Delta V / \Delta P$) into readable Unicode before HTML escaping
  work = cleanInlineLatex(work);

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

function formatClockTime(raw: string, _mode: '12h' | '24h' = '12h'): string {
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

export function startMinutes(raw: string): number {
  const m = (raw || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return 9999;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function formatScheduleCard(
  entries: ScheduleEntry[],
  groupNumber: number | null,
  headerTitle: string,
  opts?: ScheduleFormatOptions
): string {
  const itemSpacing = opts?.itemSpacing ?? 'spaced';
  const header = `<b>📅 ${escapeHtml(headerTitle)}</b>${groupNumber ? ` · <code>Group ${groupNumber}</code>` : ''} <i>(${entries.length})</i>`;
  if (!entries.length) {
    return `${header}\n\nNo sessions found for this filter`;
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
    const dayHead = `📆 <b>${escapeHtml(dg.label)}</b>${dg.week ? ` · <i>${escapeHtml(dg.week)}</i>` : ''}`;
    const sorted = [...dg.rows].sort((a, b) => startMinutes(a.start_time) - startMinutes(b.start_time));
    const timed = sorted.filter((e) => (e.session_type || '').toLowerCase() !== 'flipped');
    const flipped = sorted.filter((e) => (e.session_type || '').toLowerCase() === 'flipped');

    const itemLines: string[] = [];
    for (const e of timed) {
      const icon = sessionIcon(e.session_type);
      const startLbl = formatClockTime(e.start_time, '12h');
      const endLbl = e.end_time ? formatClockTime(e.end_time, '12h') : '';
      const timeStr = `${startLbl}${endLbl ? ` – ${endLbl}` : ''}`;
      const title = cleanCourseTitle(e.course);
      const room = resolveRoomForGroup(e.location, e.group_rooms_json, groupNumber);
      const tLow = (e.session_type || '').toLowerCase();
      const typeTag =
        tLow && tLow !== 'lecture' && !title.toLowerCase().includes(tLow)
          ? ` <i>(${escapeHtml(e.session_type)})</i>`
          : '';
      const lines = [
        `${icon} <b>${escapeHtml(title)}</b>${typeTag}`,
        `🕒 <code>${escapeHtml(timeStr)}</code>`,
      ];
      if (room) lines.push(`📍 ${escapeHtml(room)}`);
      itemLines.push(lines.join('\n'));
    }

    const parts: string[] = [dayHead];
    if (itemLines.length) parts.push(itemLines.join(itemSep));
    if (flipped.length) {
      const flipLines = flipped.map((e) => `• ${escapeHtml(cleanCourseTitle(e.course))}`);
      parts.push(`🎬 <b>Online Self-Study (Flipped)</b>\n${flipLines.join('\n')}`);
    }
    const blockText = parts.join('\n\n');
    const dividerLen = blocks.length > 0 ? 18 : 0;
    if (charBudget + blockText.length + dividerLen + 4 > 3700 && blocks.length > 0) {
      break;
    }
    blocks.push(blockText);
    charBudget += blockText.length + dividerLen + 2;
    shownEntries += dg.rows.length;
  }

  const daySep = dayGroups.length > 1 ? '\n\n━━━━━━━━━━━━━━\n\n' : '\n\n';
  const footer =
    shownEntries < entries.length
      ? `\n\n<i>Showing ${shownEntries} of ${entries.length} sessions — tap Prev Day / Today / Next Day below to focus</i>`
      : '';

  return `${header}\n\n${blocks.join(daySep)}${footer}`;
}

export function scheduleKeyboard(
  activeMode: string | number = 0,
  pdfButtons: Array<{ title: string; driveFileId: number; labelPrefix?: string }> = []
) {
  const pdfRows = pdfButtons.slice(0, 5).map((p) => [
    { text: `📥 ${p.labelPrefix || 'PDF'}: ${trimBtn(p.title, 30)}`, callback_data: `cb:drv:pdf:${p.driveFileId}` },
  ]);
  if (typeof activeMode === 'number' || /^-?\d+$/.test(String(activeMode))) {
    const offset = Number(activeMode);
    return {
      inline_keyboard: [
        ...pdfRows,
        [
          { text: '⬅️ Prev Day', callback_data: `cb:sched:d:${offset - 1}` },
          { text: offset === 0 ? '• Today •' : '☀️ Today', callback_data: 'cb:sched:d:0' },
          { text: 'Next Day ➡️', callback_data: `cb:sched:d:${offset + 1}` },
        ],
        [
          { text: '📆 Pick Week', callback_data: 'cb:sched:weeks' },
          { text: '🏠 Home', callback_data: 'cb:home' },
        ],
      ],
    };
  }
  return {
    inline_keyboard: [
      ...pdfRows,
      [
        { text: '📆 Other Weeks', callback_data: 'cb:sched:weeks' },
        { text: '☀️ Today', callback_data: 'cb:sched:d:0' },
      ],
      [{ text: '🏠 Home', callback_data: 'cb:home' }],
    ],
  };
}

export function formatScheduleWeeksCard(weeks: Array<{ week_label: string; d1?: string; d2?: string }>): string {
  return [
    `<b>📆 Choose Week</b>`,
    '',
    weeks.length
      ? `Tap any week below to see its full schedule for your group:`
      : `No weekly schedules available yet.`,
  ].join('\n');
}

export function scheduleWeeksKeyboard(
  weeks: Array<{ week_label: string; d1?: string; d2?: string }>,
  currentWeekLabel?: string | null
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const curLow = (currentWeekLabel || '').trim().toLowerCase();
  for (let i = 0; i < weeks.length; i += 2) {
    rows.push(
      weeks.slice(i, i + 2).map((w) => {
        const rangeBit = w.d1 && w.d2 ? ` (${w.d1.slice(5)}..${w.d2.slice(5)})` : '';
        const isCur = Boolean(curLow && w.week_label.trim().toLowerCase() === curLow);
        return {
          text: isCur ? `⭐ ${w.week_label}${rangeBit}` : `📅 ${w.week_label}${rangeBit}`,
          callback_data: `cb:sched:wk:${w.week_label}`,
        };
      })
    );
  }
  rows.push([
    { text: '☀️ Today', callback_data: 'cb:sched:d:0' },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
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
    { text: '⏳ Missing Slides', callback_data: 'cb:lec:missing' },
    { text: '🗂 All Weeks', callback_data: 'cb:lec:summary' },
  ]);
  return { inline_keyboard: rows };
}

export function formatTimetableWeekCard(data: TimetableLecturesResult, mode: string): string {
  const total = data.totalTimetable;
  const matched = data.matchedCount;

  if (mode === 'summary') {
    const lines = data.weeks.map((wk) => {
      const done = wk.items.filter((x) => x.matchedLecture !== null).length;
      const firstDate = wk.items[0]?.entry.session_date || '';
      const lastDate = wk.items[wk.items.length - 1]?.entry.session_date || '';
      const span = firstDate && lastDate ? `${firstDate.slice(5)} → ${lastDate.slice(5)}` : '';
      return `• <b>${escapeHtml(wk.weekLabel)}</b>: <b>${wk.items.length}</b> lectures (<code>✅ ${done}/${wk.items.length} slides</code>)${span ? ` · <i>${span}</i>` : ''}`;
    });

    return [
      `<b>📚 RS Timetable Lectures</b> <i>(${total} in order)</i>`,
      `<code>✅ ${matched}/${total} matched with Vault slides</code>`,
      '',
      ...lines,
      '',
      `<i>Tap any week below to see every lecture in exact timetable order (nothing skipped).</i>`,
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
    quotaLine('Voice Replies (Cartesia/Fish TTS)', ttsUsed, ttsLimit, 'notes'),
    `    <i>+ Fixed studio male voice across all tiers</i>`,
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

function relativeAgo(tsMs: number): string {
  if (!tsMs || tsMs <= 0) return 'never';
  const diffSec = Math.max(0, Math.round((Date.now() - tsMs) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.round(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export function formatAdminPanelCard(
  snap: Awaited<ReturnType<import('./db.js').D1NasuDatabase['getAdminDashboardSnapshot']>>,
  dayKey: string,
  usage: Record<string, number>,
  currentWeekNum: number,
  notice?: string,
  activeSnap?: { activeToday: number; active7d: number }
): string {
  const totalAiToday =
    (usage.llm_gemini_lite || 0) +
    (usage.llm_gemini_flagship || 0) +
    (usage.llm_backup || 0) +
    (usage.llm_gemma || 0);

  const statusLine = snap.runtime.maintenanceMode
    ? '🛠 <b>MAINTENANCE</b> <i>(students paused)</i>'
    : snap.runtime.accessMode === 'open'
      ? '🟢 <b>OPEN</b> <i>(live for all students)</i>'
      : '🔒 <b>OWNER ONLY</b> <i>(private mode)</i>';

  const syncBit = snap.sync.syncQueueLeft > 0
    ? `⏳ syncing (${snap.sync.syncQueueLeft} left)`
    : snap.sync.lastSyncAt > 0
      ? `✅ synced ${relativeAgo(snap.sync.lastSyncAt)}`
      : '⏳ pending first sync';

  const errBadge = snap.runtime.errors24h > 0 ? ` · ⚠️ <code>${snap.runtime.errors24h}</code> err` : ' · ✅ <code>0</code> err';
  const activeBit = activeSnap ? ` · <b>${activeSnap.activeToday}</b> today / <b>${activeSnap.active7d}</b> 7d` : '';

  return [
    `<b>🛡 NASU AI · Command Center</b>`,
    `<i>${escapeHtml(dayKey)} · RS Active Week ${currentWeekNum}</i>`,
    ...(notice ? ['', `<blockquote>✅ ${escapeHtml(notice)}</blockquote>`] : []),
    '',
    `<b>Status:</b> ${statusLine}`,
    `<b>📂 RS Drive:</b> <code>${snap.rs.realDriveFiles}</code> files (<code>${snap.rs.lectures}</code> Lec · <code>${snap.rs.sgds}</code> SGD · <code>${snap.rs.practicals}</code> Prac · <code>${snap.rs.formatives}</code> Quiz) + <code>${snap.rs.placeholders}</code> video-only`,
    `<b>🔄 Auto-Sync:</b> ${syncBit} · <code>${snap.sync.cachedLeaves}</code> folders indexed`,
    `<b>📅 Curriculum:</b> <code>${snap.rs.scheduleEntries}</code> RS sessions · <code>${snap.rs.playlists}</code> playlists · <code>${snap.rs.extraMaterials}</code> extras`,
    `<b>👥 Community:</b> <code>${snap.community.users}</code> students (<code>${snap.community.groupedUsers}</code> grouped)${activeBit}`,
    `<b>⚡ Today:</b> <code>${totalAiToday}</code> AI turns · <code>${usage.worker_requests || 0}</code> hits${errBadge}`,
    '',
    `<i>Choose a workspace below, or send a message / voice / file to run any admin action directly.</i>`,
  ].join('\n');
}

export function adminPanelKeyboard(_accessMode?: string) {
  return {
    inline_keyboard: [
      [
        { text: '👥 Students & Search', callback_data: 'adm:hub:students' },
        { text: '📢 Broadcasts & Alerts', callback_data: 'adm:hub:comms' },
      ],
      [
        { text: '📂 Content & Schedule', callback_data: 'adm:hub:content' },
        { text: '⚙️ Controls & Health', callback_data: 'adm:hub:system' },
      ],
      [
        { text: "📋 Today's Summary", callback_data: 'adm:daily' },
        { text: '⚡ Live Feed', callback_data: 'adm:act:feed:0' },
      ],
      [
        { text: '🔍 Find Student', callback_data: 'adm:find_user' },
        { text: '🔄 Refresh', callback_data: 'adm:panel' },
      ],
    ],
  };
}

export function formatAdminDailySummaryCard(d: DailyAdminDigest, mode: 'live' | 'nightly' = 'live'): string {
  const title = mode === 'nightly' ? `🌙 <b>Daily Summary · ${escapeHtml(d.dayKey)}</b>` : `📋 <b>Today's Summary · ${escapeHtml(d.dayKey)}</b>`;
  const newBit = d.newToday > 0 ? ` (+${d.newToday} new)` : '';
  const errBit = d.errors24h > 0 ? `⚠️ <code>${d.errors24h}</code>` : '✅ <code>0</code>';
  const lines = [
    title,
    '',
    `<b>Real Student Activity</b>`,
    `• Active Today: <b>${d.activeToday}</b> students (${d.chattedToday} chatted · ${d.tappedToday} used menus)`,
    `• Active 24h / 7d: <b>${d.active24h}</b> (24h) · <b>${d.active7d}</b> (7d) / ${d.totalRegistered} total${newBit}`,
    `• Volume Today: <b>${d.studentMsgsToday}</b> messages · <b>${d.uiTapsToday}</b> menu taps`,
  ];
  if (d.topPdfsToday.length) {
    lines.push('', `<b>Top PDFs Today</b>`);
    for (const p of d.topPdfsToday.slice(0, 3)) {
      lines.push(`• ${escapeHtml(p.title.slice(0, 48))} (<b>${p.count}</b>)`);
    }
  }
  if (d.topStudentsToday.length) {
    lines.push('', `<b>Most Active Today</b>`);
    for (const s of d.topStudentsToday.slice(0, 4)) {
      const grp = s.group_number ? `G${s.group_number}` : 'Unset';
      lines.push(`• <b>${escapeHtml(s.first_name.slice(0, 20))}</b> (${grp}) — ${s.msgs} msgs · ${s.taps} taps`);
    }
  }
  lines.push('', `<b>Broadcasts &amp; Health</b>`);
  if (d.broadcastsToday.length) {
    for (const b of d.broadcastsToday.slice(0, 4)) {
      const fBit = b.failed ? ` · fail ${b.failed}` : '';
      lines.push(`• <code>${escapeHtml(b.id)}</code>: ${b.sent}/${b.total}${fBit}`);
    }
  } else {
    lines.push(`• Broadcasts Today: None`);
  }
  lines.push(`• Check-ins: <b>${d.checkinsSentToday}</b> sent · Errors (24h): ${errBit}`);
  return lines.join('\n');
}

export function adminDailySummaryKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '⚡ Live Feed', callback_data: 'adm:act:feed:0' },
        { text: '👥 Students', callback_data: 'adm:users:active:0' },
      ],
      [
        { text: '📡 Broadcasts', callback_data: 'adm:bcasts' },
        { text: '🔎 Checkup', callback_data: 'adm:checkup' },
      ],
      [
        { text: '🔄 Refresh', callback_data: 'adm:daily' },
        { text: '⬅️ Command Center', callback_data: 'adm:panel' },
      ],
    ],
  };
}

export function formatAdminCheckupCard(r: MidnightCheckupReport, aiTriage?: string, scheduled = false): string {
  const hdrPrefix = scheduled ? '🕛 Midnight Bot Checkup' : '🔎 Bot Checkup (24h)';
  if (r.totalIssues === 0) {
    return [
      `✅ <b>${hdrPrefix} · ${escapeHtml(r.dayKey)}</b>`,
      `All clean — <b>0 issues</b> found.`,
      `• Active: <b>${r.active24h}</b> (24h) · <b>${r.active7d}</b> (7d) · ${r.studentMsgs24h} msgs · ${r.uiTaps24h} taps`,
      `<i>0 AI tokens used.</i>`,
    ].join('\n');
  }
  const lines = [
    `⚠️ <b>${hdrPrefix} · ${escapeHtml(r.dayKey)}</b> (${r.totalIssues} flagged)`,
    `<i>Active: ${r.active24h} (24h) · ${r.active7d} (7d) · ${r.studentMsgs24h} msgs · ${r.uiTaps24h} taps</i>`,
  ];
  if (r.errors.length) {
    lines.push('', `<b>Errors (${r.errors.length})</b>`);
    for (const e of r.errors.slice(0, 4)) {
      lines.push(`• #${e.id} ${escapeHtml(e.bot_kind)}: ${escapeHtml((e.error_detail || e.user_text).slice(0, 75))}`);
    }
  }
  if (r.studentComplaints.length) {
    lines.push('', `<b>Student Complaints (${r.studentComplaints.length})</b>`);
    for (const c of r.studentComplaints.slice(0, 4)) {
      const grp = c.group_number ? `G${c.group_number}` : 'Unset';
      lines.push(`• <b>${escapeHtml(c.first_name.slice(0, 18))}</b> (${grp}): ${escapeHtml(c.text.slice(0, 75))}`);
    }
  }
  if (r.emptyOrTimeoutReplies.length) {
    lines.push('', `<b>Empty / Timeout Replies (${r.emptyOrTimeoutReplies.length})</b>`);
    for (const t of r.emptyOrTimeoutReplies.slice(0, 3)) {
      lines.push(`• #${t.id} ${escapeHtml(t.bot_kind)}: ${escapeHtml(t.user_text.slice(0, 60))}`);
    }
  }
  if (r.slowTurns.length) {
    lines.push('', `<b>Slow Turns ≥15s (${r.slowTurns.length})</b>`);
    for (const s of r.slowTurns.slice(0, 3)) {
      lines.push(`• #${s.id} ${(s.latency_ms / 1000).toFixed(1)}s (${escapeHtml(s.bot_kind)}): ${escapeHtml(s.user_text.slice(0, 50))}`);
    }
  }
  if (r.failedBroadcasts.length) {
    lines.push('', `<b>Failed Broadcasts (${r.failedBroadcasts.length})</b>`);
    for (const b of r.failedBroadcasts.slice(0, 3)) {
      lines.push(`• <code>${escapeHtml(b.id)}</code>: ${b.sent}/${b.total} (fail ${b.failed})`);
    }
  }
  if (r.badUserNames.length) {
    lines.push('', `<b>Bad Names (${r.badUserNames.length})</b>`);
    for (const u of r.badUserNames.slice(0, 3)) {
      lines.push(`• ${escapeHtml(u.chat_jid)}: ${escapeHtml(u.first_name.slice(0, 40))}`);
    }
  }
  if (r.lowAccuracyMcqs.length) {
    lines.push('', `<b>Low-% MCQs (&lt;25%)</b>`);
    for (const q of r.lowAccuracyMcqs.slice(0, 3)) {
      lines.push(`• <code>${escapeHtml(q.id)}</code> (${escapeHtml(q.subject)}): ${q.times_correct}/${q.times_shown}`);
    }
  }
  if (r.stuckIndexPdfs.length) {
    lines.push('', `<b>Stuck Index PDFs (${r.stuckIndexPdfs.length})</b>`);
    lines.push(`• IDs: ${r.stuckIndexPdfs.map((p) => `<code>${escapeHtml(p.driveFileId)}</code>`).join(', ')}`);
  }
  if (aiTriage?.trim()) {
    lines.push('', `<b>🧠 AI Quick Triage</b>`, escapeHtml(aiTriage.trim().slice(0, 700)));
  }
  return lines.join('\n').slice(0, 3900);
}

export function adminCheckupKeyboard(firstComplaintJid?: string) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  if (firstComplaintJid) {
    rows.push([{ text: '👤 Open Flagged Chat', callback_data: `adm:uchat:${firstComplaintJid}:0` }]);
  }
  rows.push([
    { text: '⚡ Live Feed', callback_data: 'adm:act:feed:0' },
    { text: "📋 Today's Summary", callback_data: 'adm:daily' },
  ]);
  rows.push([
    { text: '🩺 Full Audit', callback_data: 'adm:audit' },
    { text: '🔄 Re-run', callback_data: 'adm:checkup' },
  ]);
  rows.push([{ text: '⬅️ Command Center', callback_data: 'adm:panel' }]);
  return { inline_keyboard: rows };
}

export type AdminSubHub = 'students' | 'comms' | 'content' | 'system';

export function formatAdminSubHubCard(hub: AdminSubHub): string {
  if (hub === 'students') {
    return [
      '<b>👥 Students &amp; Search</b>',
      '<i>Inspect students, find anyone fast, and track engagement</i>',
      '',
      '• <b>🔍 Find Student</b> — Type any name (EN/AR/typo) to jump to their card',
      '• <b>👥 Browse Students</b> — Filter by active, group, or AUC day',
      '• <b>📈 Habit Analytics</b> — Streaks, XP, Group Cup &amp; quiz accuracy',
      '• <b>🎛 Bot Activity</b> — Which commands &amp; buttons students actually tap',
    ].join('\n');
  }
  if (hub === 'comms') {
    return [
      '<b>📢 Broadcasts &amp; Alerts</b>',
      '<i>Message all students or target a specific group / AUC day safely</i>',
      '',
      '• <b>📢 Targeted Broadcast</b> — Pick audience first (All, Group 1–14, AUC, Ungrouped)',
      '• <b>📡 Broadcast Queue</b> — See live delivery, Got-it acks, or cancel pending',
      '• <b>📢 Alerts &amp; Rules</b> — Manage pinned announcements &amp; AI behavior rules',
    ].join('\n');
  }
  if (hub === 'content') {
    return [
      '<b>📂 Content &amp; Schedule</b>',
      '<i>Keep RS lectures, timetable, and daily quizzes accurate</i>',
      '',
      '• <b>📂 Google Drive Sync</b> — Pull new lectures, SGDs &amp; practicals instantly',
      '• <b>📅 RS Schedule</b> — View today, tomorrow, or any week timetable',
      '• <b>🧠 MCQ Bank</b> — Review daily streak questions &amp; accuracy %',
    ].join('\n');
  }
  return [
    '<b>⚙️ Controls &amp; Health</b>',
    '<i>Live runtime switches, error monitoring, and AI model control</i>',
    '',
    '• <b>⚙️ Bot Controls</b> — Access mode, maintenance, voice, upload &amp; admin alerts',
    '• <b>🩺 Full System Audit</b> — Instant error, slow-turn, Drive &amp; duplicate check',
    '• <b>📊 Quotas &amp; Logs</b> — API usage limits &amp; live Main/Admin chat logs',
    '• <b>⏰ Cron Jobs</b> — Active automated reminders (disable or delete)',
    '• <b>🧠 Admin AI Model</b> — Switch which AI model powers Admin Bot',
  ].join('\n');
}

export function adminSubHubKeyboard(hub: AdminSubHub) {
  if (hub === 'students') {
    return {
      inline_keyboard: [
        [
          { text: '🔍 Find Student', callback_data: 'adm:find_user' },
          { text: '👥 Browse Students', callback_data: 'adm:users:active:0' },
        ],
        [
          { text: '📈 Habit Analytics', callback_data: 'adm:analytics' },
          { text: '🎛 Bot Activity', callback_data: 'adm:act:summary' },
        ],
        [{ text: '⬅️ Command Center', callback_data: 'adm:panel' }],
      ],
    };
  }
  if (hub === 'comms') {
    return {
      inline_keyboard: [
        [{ text: '📢 Targeted Broadcast', callback_data: 'adm:bcast_compose' }],
        [
          { text: '📡 Broadcast Queue', callback_data: 'adm:bcasts' },
          { text: '📢 Alerts & Rules', callback_data: 'adm:rules' },
        ],
        [{ text: '⬅️ Command Center', callback_data: 'adm:panel' }],
      ],
    };
  }
  if (hub === 'content') {
    return {
      inline_keyboard: [
        [
          { text: '📂 Google Drive Sync', callback_data: 'adm:drive' },
          { text: '📅 RS Schedule', callback_data: 'adm:sched:cur' },
        ],
        [{ text: '🧠 MCQ Bank', callback_data: 'adm:mcqs' }],
        [{ text: '⬅️ Command Center', callback_data: 'adm:panel' }],
      ],
    };
  }
  return {
    inline_keyboard: [
      [
        { text: '⚙️ Bot Controls', callback_data: 'adm:controls' },
        { text: '🩺 Full System Audit', callback_data: 'adm:audit' },
      ],
      [
        { text: '📊 Quotas & Logs', callback_data: 'adm:sys:quotas' },
        { text: '⏰ Cron Jobs', callback_data: 'adm:jobs' },
      ],
      [
        { text: '🧠 Admin AI Model', callback_data: 'adm:model:overview' },
        { text: '🔎 Run Checkup', callback_data: 'adm:checkup' },
      ],
      [
        { text: '❓ Guide', callback_data: 'adm:guide' },
        { text: '⬅️ Command Center', callback_data: 'adm:panel' },
      ],
    ],
  };
}

export function formatAdminGuideCard(page: 'overview' | 'commands' | 'ai' = 'overview'): string {
  if (page === 'commands') {
    return [
      '<b>❓ Admin Guide · Slash Commands</b>',
      '<i>Zero-AI instant commands — work even if an AI provider is busy</i>',
      '',
      '• <code>/start</code> — Open clean Command Center hub',
      '• <code>/help</code> — Open this guide anytime',
      '• <code>/audit</code> — Full system health, errors &amp; Drive check',
      '• <code>/bcasts</code> — Broadcast queue, ack counts &amp; Cancel All',
      '• <code>/searchall word</code> — Search ALL live, archived &amp; admin chats',
      '• <code>/jobs</code> — View active cron jobs &amp; catch duplicates',
      '• <code>/mcqs word</code> — Search MCQ bank with accuracy %',
      '• <code>/export name</code> — Export full student chat as <code>.txt</code> (or <code>/export audit</code>)',
      '• <code>/dm name | msg</code> — Send exact DM without AI changing a word',
      '• <code>/announce msg</code> — Draft exact broadcast to students',
      '• <code>/drive</code> — Drive sync hub · <code>/users</code> — Student browser',
      '• <code>/controls</code> — Live toggles · <code>/system</code> — Quotas &amp; logs',
      '• <code>/newchat</code> — Archive &amp; clear Admin AI thread',
    ].join('\n');
  }
  if (page === 'ai') {
    return [
      '<b>❓ Admin Guide · What You Can Just Type or Say</b>',
      '<i>Type in English, Arabic, or Franco — Admin Bot handles 63 live tools</i>',
      '',
      '• <i>"Find Yousef elhabroky"</i> — Fuzzy/Arabic search across all students',
      '• <i>"Set Mohab AUC day to Tuesday"</i> — Instant profile update',
      '• <i>"Mute Omar check-ins" / "Reset Fatma quota"</i> — Instant controls',
      '• <i>"Preview evening poll"</i> — Dry-run sent ONLY to you',
      '• <i>"Search all chats for TB"</i> — Full live + archive history search',
      '• <i>"Export Arwa full chat"</i> — Downloads complete <code>.txt</code> transcript',
      '• <i>"Save this t.me/... link to materials"</i> — Adds to <code>/materials</code>',
      '• <i>"Show group roster"</i> — Counts for Groups 1–14 + AUC totals',
      '',
      '<b>🛡 Smart 2-Tier Safety:</b>',
      '• Safe lookups, AUC/group/DND edits, previews &amp; cancelling broadcasts run instantly',
      '• Risky actions (all-student broadcast, DB write SQL, ban/delete user, GitHub code edit) ask for confirmation first',
    ].join('\n');
  }
  return [
    '<b>❓ Admin Guide · What Everything Does</b>',
    '<i>Pick a hub from the Command Center — everything is grouped into 4 simple areas</i>',
    '',
    '• <b>👥 Students &amp; Search</b> — Find anyone, read full chats (12h clock), export <code>.txt</code>, check streaks &amp; taps',
    '• <b>📢 Broadcasts &amp; Alerts</b> — Send targeted exact announcements (All, Group, AUC), track Got-it acks, or cancel',
    '• <b>📂 Content &amp; Schedule</b> — Sync Google Drive, check RS Week 11–15 timetable, and inspect MCQ accuracy',
    '• <b>⚙️ Controls &amp; Health</b> — Live switches (maintenance, voice, upload alerts, proactive admin alerts), system audit &amp; cron jobs',
    '',
    '<b>🔔 Proactive Alerts (toggleable in Bot Controls):</b>',
    '• Instant ping on Main Bot errors or failed broadcasts (10-min cooldown)',
    '• Silent flag when a student says "غلط / wrong / bug / فين الملف"',
    '• Nightly 10:00 PM Cairo daily summary digest',
  ].join('\n');
}

export function adminGuideKeyboard(page: 'overview' | 'commands' | 'ai' = 'overview') {
  return {
    inline_keyboard: [
      [
        { text: page === 'overview' ? '• Hubs •' : 'Hubs', callback_data: 'adm:guide:overview' },
        { text: page === 'commands' ? '• Commands •' : 'Commands', callback_data: 'adm:guide:commands' },
        { text: page === 'ai' ? '• AI Prompts •' : 'AI Prompts', callback_data: 'adm:guide:ai' },
      ],
      [{ text: '⬅️ Command Center', callback_data: 'adm:panel' }],
    ],
  };
}

export function formatAdminBroadcastTargetCard(totalUsers: number): string {
  return [
    '<b>📢 Targeted Broadcast · Step 1 of 2</b>',
    `<i>Choose who should receive this announcement (${totalUsers} total students)</i>`,
    '',
    'You will type the <b>exact message</b> next — zero AI rewriting — and still confirm before anything sends.',
  ].join('\n');
}

export function adminBroadcastTargetKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '🌍 All Students', callback_data: 'adm:bcast_tgt:all' }],
      [{ text: '👥 Specific Group (1–14)', callback_data: 'adm:bcast_tgt_grp' }],
      [
        { text: '📅 AUC Sunday', callback_data: 'adm:bcast_tgt:auc:Sunday' },
        { text: '📅 AUC Tuesday', callback_data: 'adm:bcast_tgt:auc:Tuesday' },
      ],
      [
        { text: '❓ Ungrouped Only', callback_data: 'adm:bcast_tgt:ungrouped' },
        { text: '🔔 Unmuted Only', callback_data: 'adm:bcast_tgt:unmuted' },
      ],
      [{ text: '⬅️ Back', callback_data: 'adm:hub:comms' }],
    ],
  };
}

export function adminBroadcastGroupPickerKeyboard() {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 1; i <= 14; i += 4) {
    const row: Array<{ text: string; callback_data: string }> = [];
    for (let g = i; g < i + 4 && g <= 14; g++) {
      row.push({ text: `G${g}`, callback_data: `adm:bcast_tgt:group:${g}` });
    }
    rows.push(row);
  }
  rows.push([{ text: '⬅️ Audience Picker', callback_data: 'adm:bcast_compose' }]);
  return { inline_keyboard: rows };
}

export function formatAdminBroadcastQueueCard(
  jobs: Array<{
    id: string;
    kind: string;
    status: string;
    target_filter: string;
    scheduled_for: number;
    sent_count: number;
    failed_count: number;
    total_targets: number;
  }>,
  ackMap: Record<string, number>,
  notice?: string
): string {
  const active = jobs.filter((j) => j.status === 'scheduled' || j.status === 'running');
  const recent = jobs.slice(0, 10);
  const fmtTime = (ms: number) =>
    new Date(ms).toLocaleString('en-US', {
      timeZone: 'Africa/Cairo',
      hour12: true,
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  const lines = [
    `<b>📡 Broadcast Queue &amp; Delivery Hub</b>`,
    `<i>${active.length} active (scheduled/running) · ${jobs.length} shown</i>`,
    ...(notice ? ['', `<blockquote>${escapeHtml(notice)}</blockquote>`] : []),
    '',
  ];
  if (!recent.length) {
    lines.push('<i>No broadcasts found.</i>');
  } else {
    for (const j of recent) {
      const icon = j.status === 'scheduled' ? '🕒' : j.status === 'running' ? '🚀' : j.status === 'completed' ? '✅' : '🚫';
      const acks = ackMap[j.id] ?? 0;
      lines.push(
        `${icon} <code>${escapeHtml(j.id)}</code> [<b>${escapeHtml(j.status)}</b>]`,
        `  ${escapeHtml(fmtTime(j.scheduled_for))} · filter: <code>${escapeHtml(j.target_filter)}</code> · ${j.sent_count}/${j.total_targets}${j.failed_count ? ` (fail ${j.failed_count})` : ''}${acks > 0 ? ` · ✅ ${acks} ack` : ''}`
      );
    }
  }
  return lines.join('\n');
}

export function adminBroadcastQueueKeyboard(
  jobs: Array<{ id: string; status: string }>
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const active = jobs.filter((j) => j.status === 'scheduled' || j.status === 'running');
  if (active.length > 0) {
    rows.push([{ text: `🛑 Cancel All Pending (${active.length})`, callback_data: 'adm:bcast_cancel_all' }]);
    for (const j of active.slice(0, 4)) {
      rows.push([{ text: `❌ Cancel ${j.id.slice(0, 22)}`, callback_data: `adm:bcast_cancel:${j.id.slice(0, 32)}` }]);
    }
  }
  const latestBcast = jobs.find((j) => j.id.startsWith('bcast_') && (j.status === 'completed' || j.status === 'running'));
  if (latestBcast) {
    rows.push([{ text: `✅ View Acks (${latestBcast.id.slice(0, 18)})`, callback_data: `adm:bcast_acks:${latestBcast.id.slice(0, 32)}` }]);
  }
  rows.push([
    { text: '🔄 Refresh', callback_data: 'adm:bcasts' },
    { text: '🏠 Panel', callback_data: 'adm:panel' },
  ]);
  return { inline_keyboard: rows };
}

export function formatAdminJobsCard(
  jobs: Array<{ id: string; chat_jid: string; name: string; kind: string; cron_expr: string | null; enabled: number }>,
  notice?: string
): string {
  const dupMap = new Map<string, number>();
  for (const j of jobs) {
    if (j.enabled === 1 && j.cron_expr) {
      const key = `${j.chat_jid}|${j.name.trim().toLowerCase()}|${j.cron_expr.trim()}`;
      dupMap.set(key, (dupMap.get(key) || 0) + 1);
    }
  }
  const active = jobs.filter((j) => j.enabled === 1);
  const lines = [
    `<b>⏰ Scheduled Cron &amp; Reminder Jobs</b>`,
    `<i>${active.length} active / ${jobs.length} total</i>`,
    ...(notice ? ['', `<blockquote>${escapeHtml(notice)}</blockquote>`] : []),
    '',
  ];
  if (!active.length) {
    lines.push('<i>No active scheduled jobs.</i>');
  } else {
    for (const j of active.slice(0, 18)) {
      const dup = Boolean(j.cron_expr && (dupMap.get(`${j.chat_jid}|${j.name.trim().toLowerCase()}|${j.cron_expr.trim()}`) || 0) > 1);
      lines.push(
        `• <code>${escapeHtml(j.id)}</code> ${dup ? '⚠️<b>DUP</b> ' : ''}<b>${escapeHtml(j.name)}</b>`,
        `  ${escapeHtml(j.chat_jid)} · ${escapeHtml(j.kind)} · <code>${escapeHtml(j.cron_expr || 'once')}</code>`
      );
    }
  }
  return lines.join('\n');
}

export function adminJobsKeyboard(
  jobs: Array<{ id: string; name: string; enabled: number }>
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const active = jobs.filter((j) => j.enabled === 1).slice(0, 6);
  for (const j of active) {
    rows.push([
      { text: `⏸ ${j.name.slice(0, 16)}`, callback_data: `adm:job_off:${j.id.slice(0, 32)}` },
      { text: `🗑 ${j.id.slice(0, 14)}`, callback_data: `adm:job_del:${j.id.slice(0, 32)}` },
    ]);
  }
  rows.push([
    { text: '🔄 Refresh', callback_data: 'adm:jobs' },
    { text: '🏠 Panel', callback_data: 'adm:panel' },
  ]);
  return { inline_keyboard: rows };
}

export function humanizeUiEventKey(key: string): string {
  const k = (key || '').trim();
  if (!k) return 'Unknown Action';
  if (k.startsWith('/')) return k;
  const exact: Record<string, string> = {
    'cb:home': '🏠 Home Menu',
    'cb:cancel_input': '❌ Cancelled Input',
    'cb:onboard:skip_name': '⏭ Skipped Name Setup',
    'cb:limits': '📊 Message Limits',
    'cb:search:prompt': '🔍 Search',
    'cb:fb:start': '💬 Send Feedback',
    'cb:grp:pick': '👥 Choose Group',
    'cb:grp:set': '👥 Saved Group',
    'cb:auc:pick': '🎓 Choose AUC Day',
    'cb:auc:set': '🎓 Saved AUC Day',

    // Study Streak & Quizzes (/streak)
    'cb:hab': '🔥 Study Streak',
    'cb:hab:hub': '🔥 Study Streak',
    'cb:hab:daily': '🔥 Daily Quiz',
    'cb:hab:weak': '🎯 Weak Spots',
    'cb:hab:blitz': '⚡ Topic Blitz',
    'cb:hab:bw': '⚡ Blitz by Week',
    'cb:hab:bs': '⚡ Blitz by Subject',
    'cb:hab:boss': '👑 Weekly Challenge',
    'cb:hab:eq': '🌙 Evening Question',
    'cb:hab:eqf': '🌙 Evening Question',
    'cb:hab:eqr': '🌙 Evening Question',
    'cb:hab:ans': '📝 Quiz Answer',
    'cb:hab:next': '➡️ Next Question',
    'cb:hab:fb': '💡 Quiz Explanation',
    'cb:hab:rev': '🔁 Review Question',
    'cb:hab:review': '🔁 Review Question',
    'cb:hab:done': '🏁 Finished Quiz',
    'cb:hab:chest': '🎲 Daily Bonus',
    'cb:hab:lec': '📝 Lecture Quiz',

    // Lectures & Drive Vault (/lectures)
    'cb:drv': '📚 Lectures Menu',
    'cb:drv:hub': '📚 Lectures Menu',
    'cb:drv:mods': '📚 Switch Module',
    'cb:drv:mod': '📚 Module Resources',
    'cb:drv:mk': '📂 Module by Type',
    'cb:drv:ms': '📚 Module by Subject',
    'cb:drv:w': '📅 Lectures by Week',
    'cb:drv:wk': '📅 Lectures by Week',
    'cb:drv:s': '📚 Lectures by Subject',
    'cb:drv:subj': '📚 Lectures by Subject',
    'cb:drv:k': '📂 Lectures by Type',
    'cb:drv:f': '📄 Opened a Lecture File',
    'cb:drv:file': '📄 Opened a Lecture File',
    'cb:drv:pdf': '📄 Downloaded Lecture PDF',
    'cb:drv:aud': '🎧 Played AI Audio Lecture',
    'cb:drv:vid': '🎬 Opened Lecture Videos',
    'cb:drv:lv': '🎬 Lecture Video Folder',
    'cb:drv:sg': '📚 Opened SGDs Menu',
    'cb:drv:ss': '📚 SGD by Subject',
    'cb:drv:pr': '🔬 Opened Practicals Menu',
    'cb:drv:ps': '🔬 Practical by Subject',
    'cb:drv:fm': '📝 Formative Quizzes',
    'cb:drv:ovw': '📋 Module Overview',
    'cb:drv:done': '✅ Marked Lecture Studied',
    'cb:lec': '📚 Lectures Summary',
    'cb:lec:summary': '📚 Lectures Summary',
    'cb:lec:missing': '⚠️ Missing Lectures List',

    // Schedule (/schedule)
    'cb:sched': '📅 Schedule Menu',
    'cb:sched:d': '📅 Daily Schedule',
    'cb:sched:weeks': '🗓 Weekly Schedule',
    'cb:sched:wk': '🗓 Schedule Week View',
    'cb:sched:exams': '📝 Exam Schedule',
    'cb:sched:pdf': '📄 Downloaded Schedule PDF',

    // Playlists & Extra Materials
    'cb:pl': '🎬 YouTube Playlists',
    'cb:pl:hub': '🎬 YouTube Playlists',
    'cb:pl:mod': '🎬 Module Playlists',
    'cb:pl:s': '🎬 Playlist Videos',
    'cb:pl:v': '▶️ Opened Video Link',
    'cb:mat': '📦 Extra Materials',
    'cb:mat:hub': '📦 Extra Materials',
    'cb:mat:cat': '📦 Materials Category',

    // Smoking Awareness Project (/smoking)
    'cb:proj': '🚭 Smoking Project',
    'cb:proj:hub': '🚭 Smoking Project',
    'cb:proj:hub_new': '🚭 Smoking Project',
    'cb:proj:official': '📋 Project Rules & Deadline',
    'cb:proj:ex': '🖼 Smoking Project Examples',
    'cb:proj:img': '🖼 Project Example Photo',
    'cb:proj:ai': '✨ Build ChatGPT Prompt',

    // Profile, Chats & AI Controls
    'cb:prof': '👤 Profile',
    'cb:prof:home': '👤 Profile',
    'cb:prof:toggle_checkins': '🌙 Pause/Resume Check-ins',
    'cb:prof:toggle_dms': '💬 Toggle Student DMs',
    'cb:prof:mem': '🧠 My Memory',
    'cb:prof:jobs': '⏰ My Reminders',
    'cb:prof:cm': '🧹 Cleared Memory',
    'cb:prof:dc': '🧹 Cleared Inside Jokes',
    'cb:prof:df': '🗑 Deleted Saved Fact',
    'cb:prof:dj': '🗑 Cancelled Reminder',
    'cb:prof:rst_ask': '⚠️ Reset Confirm Screen',
    'cb:prof:rst_yes': '♻️ Reset Profile Confirmed',
    'cb:chat:list': '💬 Chat Threads',
    'cb:chat:new': '➕ Started New Chat',
    'cb:chat:sw': '🔀 Switched Chat Thread',
    'cb:ai': '🤖 AI Settings',
    'cb:ai:on': '🟢 Turned AI On',
    'cb:ai:off': '⚪ Turned AI Off',
    'cb:ai:toggle': '🤖 Toggled AI Mode',
    'cb:ai:sum': '📝 Asked AI to Summarize Lecture',
    'cb:ai:quiz': '❓ Asked AI to Quiz Lecture',
    'cb:ai:prep': '📚 Asked AI to Prep Session',
    'cb:model': '🧠 Model Info',
    'cb:model:overview': '🧠 Model Overview',
    'cb:study': '📖 Study Drills',
    'cb:study:hub': '📖 Study Hub',
    'cb:study:drill': '📖 Study Drill',
    'cb:study:mcq': '📝 Study Question',
    'cb:bcast:ack': '✅ Confirmed Announcement (Got it)',
  };
  if (exact[k]) return exact[k];
  if (k.startsWith('cb:bcast:ack')) return '✅ Confirmed Announcement (Got it)';
  if (k.startsWith('cb:smk') || k.startsWith('cb:proj')) return '🚭 Smoking Project';
  if (k.startsWith('cb:hab')) return '🔥 Quiz Menu';
  if (k.startsWith('cb:drv') || k.startsWith('cb:lec')) return '📚 Lectures Menu';
  if (k.startsWith('cb:sched')) return '📅 Schedule Menu';
  if (k.startsWith('cb:prof')) return '👤 Profile Menu';
  if (k.startsWith('cb:pl')) return '🎬 Playlists Menu';
  if (k.startsWith('cb:mat')) return '📦 Extra Materials';
  if (k.startsWith('cb:ai')) return '🤖 AI Menu';
  if (k.startsWith('cb:chat')) return '💬 Chat Threads';
  if (k.startsWith('cb:study')) return '📖 Study Drills';
  if (k.startsWith('cb:')) return 'Menu Action';
  return k;
}

function cairoDayKey(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(ms));
  } catch {
    return '';
  }
}

function cairoDayHeader(ms: number): string {
  try {
    const dk = cairoDayKey(ms);
    const today = cairoDayKey(Date.now());
    const yest = cairoDayKey(Date.now() - 86_400_000);
    const nice = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(new Date(ms));
    if (dk && dk === today) return `Today · ${nice}`;
    if (dk && dk === yest) return `Yesterday · ${nice}`;
    return nice;
  } catch {
    return '';
  }
}

function cairoClock12h(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

function cairoDateTime12h(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export type AdminActivityPage = 'summary' | 'features' | 'users' | 'feed';

export function formatAdminActivityPage(
  page: AdminActivityPage,
  ui: UiEventSummary,
  totalUsers: number
): string {
  const silentUsers = Math.max(0, totalUsers - ui.activeUiUsersTotal);

  if (page === 'features') {
    const cmdLines = ui.topCmds.length
      ? ui.topCmds.map(
          (c, i) => `${i + 1}. <code>${escapeHtml(c.key)}</code>\n    Used <b>${c.cnt}</b> times by <b>${c.users}</b> students`
        )
      : ['<i>No slash commands recorded yet.</i>'];
    const tapLines = ui.topTaps.length
      ? ui.topTaps.map(
          (t, i) =>
            `${i + 1}. <b>${escapeHtml(humanizeUiEventKey(t.key))}</b>\n    Pressed <b>${t.cnt}</b> times by <b>${t.users}</b> students`
        )
      : ['<i>No buttons pressed yet.</i>'];
    const itemLines = ui.topItems?.length
      ? ui.topItems.map(
          (it, i) =>
            `${i + 1}. <b>${escapeHtml(humanizeUiEventKey(it.event_key))}</b> — ${escapeHtml(it.event_detail)}\n    <b>${it.cnt}</b> times by <b>${it.users}</b> students`
        )
      : ['<i>Specific file/topic details will appear on new taps.</i>'];

    return [
      `<b>⌨️ Bot Activity · Commands &amp; Buttons (30d)</b>`,
      '',
      `<b>Slash Commands Used</b>`,
      '',
      ...cmdLines,
      '',
      `<b>Buttons Pressed</b>`,
      '',
      ...tapLines,
      '',
      `<b>📄 Specific Items Opened &amp; Downloaded</b>`,
      '',
      ...itemLines,
    ].join('\n').replace(/\n{3,}/g, '\n\n');
  }

  if (page === 'users') {
    const userLines = ui.topActiveUsers.length
      ? ui.topActiveUsers.map((u, i) => {
          const grp = u.group_number ? `Group ${u.group_number}` : 'No Group';
          const when = u.last_at ? `${cairoDateTime12h(u.last_at)} · ${relativeAgo(u.last_at)}` : 'Never';
          return `${i + 1}. <b>${escapeHtml(u.first_name)}</b> (${grp})\n    ${u.cmds} commands · ${u.taps} buttons\n    <i>Last active: ${escapeHtml(when)}</i>`;
        })
      : ['<i>No student menu activity recorded yet.</i>'];

    return [
      `<b>👥 Bot Activity · Most Active Students (30d)</b>`,
      '',
      `<i>Tap any student button below to view their chronological timeline:</i>`,
      '',
      userLines.join('\n\n'),
    ].join('\n');
  }

  if (page === 'feed') {
    if (!ui.recentFeed.length) {
      return `<b>⚡ Bot Activity · Live Recent Feed</b>\n\n<i>Waiting for live student interactions.</i>`;
    }
    const sorted = [...ui.recentFeed].sort((a, b) => b.created_at - a.created_at);
    const byDay = new Map<string, typeof sorted>();
    for (const f of sorted) {
      const hdr = cairoDayHeader(f.created_at) || 'Recent';
      const arr = byDay.get(hdr) || [];
      arr.push(f);
      byDay.set(hdr, arr);
    }
    const dayBlocks: string[] = [];
    for (const [hdr, items] of byDay.entries()) {
      const lines = items.map((f) => {
        const grp = f.group_number ? `Group ${f.group_number}` : 'No Group';
        const detBit = f.event_detail ? ` — ${escapeHtml(f.event_detail)}` : '';
        const clk = cairoClock12h(f.created_at);
        return `• <b>${escapeHtml(clk)}</b> · <b>${escapeHtml(f.first_name)}</b> (${grp})\n  ${escapeHtml(humanizeUiEventKey(f.event_key))}${detBit} <i>(${relativeAgo(f.created_at)})</i>`;
      });
      dayBlocks.push(`📅 <b>${escapeHtml(hdr)}</b>\n\n${lines.join('\n\n')}`);
    }
    return [`<b>⚡ Bot Activity · Live Recent Feed</b>`, '', dayBlocks.join('\n\n')].join('\n');
  }

  // Default: 'summary'
  const topCmdLines = ui.topCmds.slice(0, 3).length
    ? ui.topCmds.slice(0, 3).map((c, i) => `${i + 1}. <code>${escapeHtml(c.key)}</code> — ${c.cnt} uses (${c.users} students)`)
    : ['<i>None yet</i>'];
  const topTapLines = ui.topTaps.slice(0, 3).length
    ? ui.topTaps
        .slice(0, 3)
        .map((t, i) => `${i + 1}. <b>${escapeHtml(humanizeUiEventKey(t.key))}</b> — ${t.cnt} taps (${t.users} students)`)
    : ['<i>None yet</i>'];

  return [
    `<b>🎛 Bot Activity · Summary (Last 30 Days)</b>`,
    '',
    `<b>Students Using Menus &amp; Commands</b>`,
    `• Active students: <b>${ui.activeUiUsersTotal}</b> of <b>${totalUsers}</b>`,
    `• Haven't used menus yet: <b>${silentUsers}</b>`,
    '',
    `<b>Total Usage</b>`,
    `• Commands typed: <b>${ui.totalCmds}</b> (by <b>${ui.uniqueCmdUsers}</b> students)`,
    `• Buttons pressed: <b>${ui.totalTaps}</b> (by <b>${ui.uniqueTapUsers}</b> students)`,
    '',
    `<b>Top Commands</b>`,
    ...topCmdLines,
    '',
    `<b>Top Buttons</b>`,
    ...topTapLines,
  ].join('\n');
}

export function formatAdminActivityFeedPage(feed: UiEventFeedPage): string {
  if (!feed.items.length) {
    return `<b>⚡ Bot Activity · Live Feed History</b>\n\n<i>Waiting for live student interactions.</i>`;
  }
  const startNum = feed.page * feed.pageSize + 1;
  const endNum = startNum + feed.items.length - 1;
  const byDay = new Map<string, typeof feed.items>();
  for (const f of feed.items) {
    const hdr = cairoDayHeader(f.created_at) || 'Recent';
    const arr = byDay.get(hdr) || [];
    arr.push(f);
    byDay.set(hdr, arr);
  }
  const dayBlocks: string[] = [];
  for (const [hdr, items] of byDay.entries()) {
    const lines = items.map((f) => {
      const grp = f.group_number ? `Group ${f.group_number}` : 'No Group';
      const rawDet = (f.event_detail || '').trim();
      const detShort = rawDet.length > 80 ? `${rawDet.slice(0, 77)}...` : rawDet;
      const detBit = detShort ? ` — ${escapeHtml(detShort)}` : '';
      const clk = cairoClock12h(f.created_at);
      return `• <b>${escapeHtml(clk)}</b> · <b>${escapeHtml(f.first_name)}</b> (${grp})\n  ${escapeHtml(humanizeUiEventKey(f.event_key))}${detBit} <i>(${relativeAgo(f.created_at)})</i>`;
    });
    dayBlocks.push(`📅 <b>${escapeHtml(hdr)}</b>\n\n${lines.join('\n\n')}`);
  }
  return [
    `<b>⚡ Bot Activity · Live Feed History</b>`,
    `<i>Page ${feed.page + 1} / ${feed.totalPages} · Showing ${startNum}–${endNum} of ${feed.total} events</i>`,
    '',
    dayBlocks.join('\n\n'),
  ].join('\n');
}

export function adminActivityKeyboard(
  activePage: AdminActivityPage = 'summary',
  topUsers?: UiEventSummary['topActiveUsers'],
  feedPaging?: { page: number; totalPages: number }
) {
  const lbl = (p: AdminActivityPage, text: string) => (activePage === p ? `• ${text} •` : text);
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    [
      { text: lbl('summary', '📊 Summary'), callback_data: 'adm:act:summary' },
      { text: lbl('features', '⌨️ Features'), callback_data: 'adm:act:features' },
    ],
    [
      { text: lbl('users', '👥 Students'), callback_data: 'adm:act:users' },
      { text: lbl('feed', '⚡ Live Feed'), callback_data: 'adm:act:feed:0' },
    ],
  ];

  if (activePage === 'users' && topUsers?.length) {
    const slice = topUsers.slice(0, 10);
    for (let i = 0; i < slice.length; i += 2) {
      rows.push(
        slice.slice(i, i + 2).map((u) => {
          const shortName = trimBtn(u.first_name, 14);
          const grp = u.group_number ? `G${u.group_number}` : '—';
          return {
            text: `👤 ${shortName} (${grp})`,
            callback_data: `adm:uact:${u.chat_jid}`,
          };
        })
      );
    }
  }

  if (activePage === 'feed' && feedPaging && feedPaging.totalPages > 1) {
    const { page, totalPages } = feedPaging;
    const navRow: Array<{ text: string; callback_data: string }> = [];
    if (page > 0) navRow.push({ text: '⬅️ Newer', callback_data: `adm:act:feed:${page - 1}` });
    navRow.push({ text: `📄 ${page + 1}/${totalPages}`, callback_data: `adm:act:feed:${page}` });
    if (page < totalPages - 1) navRow.push({ text: 'Older ➡️', callback_data: `adm:act:feed:${page + 1}` });
    rows.push(navRow);

    if (totalPages > 4) {
      const jumpRow: Array<{ text: string; callback_data: string }> = [];
      if (page > 0) jumpRow.push({ text: '⏮ Latest', callback_data: 'adm:act:feed:0' });
      if (page >= 2) jumpRow.push({ text: '⏪ -5', callback_data: `adm:act:feed:${Math.max(0, page - 5)}` });
      if (page + 2 < totalPages) jumpRow.push({ text: '⏩ +5', callback_data: `adm:act:feed:${Math.min(totalPages - 1, page + 5)}` });
      if (page < totalPages - 1) jumpRow.push({ text: '⏭ Oldest', callback_data: `adm:act:feed:${totalPages - 1}` });
      if (jumpRow.length > 0) rows.push(jumpRow);
    }
  }

  const refreshCb = activePage === 'feed' && feedPaging ? `adm:act:feed:${feedPaging.page}` : `adm:act:${activePage}`;
  rows.push([
    { text: '🔄 Refresh', callback_data: refreshCb },
    { text: '⬅️ Command Center', callback_data: 'adm:panel' },
  ]);
  return { inline_keyboard: rows };
}

export function formatAdminUserActivityCard(opts: {
  user: BotUser | null;
  targetJid: string;
  activity: UserUiActivity;
}): string {
  const u = opts.user;
  const displayName = u?.first_name || u?.username || opts.targetJid;
  const grp = u?.group_number ? `Group ${u.group_number}` : 'No Group';
  const act = opts.activity;

  const mostUsedLines = act.topActions.length
    ? act.topActions.map((a, i) => `${i + 1}. <b>${escapeHtml(humanizeUiEventKey(a.key))}</b> — ${a.cnt} times`)
    : ['<i>No commands or buttons used yet.</i>'];

  const recentSlice = act.recent.slice(0, 15);
  let timelineText = '<i>No recent activity recorded yet.</i>';
  if (recentSlice.length) {
    // Newest day first, and chronological step 1 -> N inside each day
    const byDay = new Map<string, typeof recentSlice>();
    const sortedDesc = [...recentSlice].sort((a, b) => b.created_at - a.created_at);
    for (const r of sortedDesc) {
      const hdr = cairoDayHeader(r.created_at) || 'Recent';
      const arr = byDay.get(hdr) || [];
      arr.push(r);
      byDay.set(hdr, arr);
    }
    const dayBlocks: string[] = [];
    for (const [hdr, items] of byDay.entries()) {
      const chrono = [...items].sort((a, b) => a.created_at - b.created_at);
      const lines = chrono.map((r, i) => {
        const clk = cairoClock12h(r.created_at);
        const detBit = r.event_detail ? ` — ${escapeHtml(r.event_detail)}` : '';
        return `${i + 1}. ${clk ? `<b>${escapeHtml(clk)}</b> · ` : ''}${escapeHtml(humanizeUiEventKey(r.event_key))}${detBit}`;
      });
      dayBlocks.push(`📅 <b>${escapeHtml(hdr)}</b>\n\n${lines.join('\n\n')}`);
    }
    timelineText = dayBlocks.join('\n\n');
  }

  return [
    `<b>🎛 Student Activity · ${escapeHtml(displayName)}</b>`,
    `${grp}`,
    '',
    `• Commands used: <b>${act.totalCmds}</b>`,
    `• Buttons pressed: <b>${act.totalTaps}</b>`,
    '',
    `<b>Most Used</b>`,
    ...mostUsedLines,
    '',
    `<b>Step-by-Step Timeline</b> <i>(oldest → newest within each day)</i>`,
    '',
    timelineText,
  ].join('\n');
}

export function adminUserActivityKeyboard(targetJid: string) {
  return {
    inline_keyboard: [
      [
        { text: '🔄 Refresh', callback_data: `adm:uact:${targetJid}` },
        { text: '⬅️ Back to Student', callback_data: `adm:uchat:${targetJid}:0` },
      ],
      [
        { text: '🎛 All Bot Activity', callback_data: 'adm:act:summary' },
        { text: '🏠 Command Center', callback_data: 'adm:panel' },
      ],
    ],
  };
}

export type AdminAnalyticsTab = 'overview' | 'habits' | 'activity' | 'hard' | 'groups' | 'health';

export function formatAdminAnalyticsTab(
  stats: EngagementAnalytics,
  tab: AdminAnalyticsTab = 'overview',
  habit?: HabitAnalyticsReport | null
): string {
  const hrFmt = (h: number) => `${h === 0 ? 12 : h > 12 ? h - 12 : h}:00 ${h >= 12 ? 'PM' : 'AM'}`;

  if (tab === 'habits') {
    const accPct = habit
      ? habit.accuracyPct
      : stats.totalQuizAnswered > 0
        ? Math.round((stats.totalQuizCorrect / stats.totalQuizAnswered) * 100)
        : 0;
    const totalAns = habit?.totalAnswered ?? stats.totalQuizAnswered;
    const totalOk = habit?.totalCorrect ?? stats.totalQuizCorrect;
    const leaderLines = habit?.topPlayers?.length
      ? habit.topPlayers.map((p, i) => {
          const grp = p.group_number ? `Group ${p.group_number}` : 'No Group';
          const pAcc = p.total_answered > 0 ? Math.round((p.total_correct / p.total_answered) * 100) : 0;
          return `${i + 1}. <b>${escapeHtml(p.first_name)}</b> (${grp})\n    ${p.current_streak}d streak · ${pAcc}% accuracy · ${p.studied_count} studied`;
        })
      : stats.topStreaks.length
        ? stats.topStreaks.map((s, i) => {
            const grp = s.group_number ? `Group ${s.group_number}` : 'No Group';
            return `${i + 1}. <b>${escapeHtml(s.first_name)}</b> (${grp})\n    ${s.current_streak}d streak (best ${s.best_streak}d)`;
          })
        : ['<i>No streaks recorded yet.</i>'];
    const lecLines = stats.topStudiedLectures.length
      ? stats.topStudiedLectures.map(
          (l, i) => `${i + 1}. <b>${escapeHtml(trimBtn(l.title, 36))}</b>\n    ${escapeHtml(l.subject || 'RS')} · ${l.cnt} students checked off`
        )
      : ['<i>No lectures checked off yet.</i>'];

    return [
      `<b>🔥 Analytics · Quizzes &amp; Streaks</b>`,
      '',
      `<b>Streaks</b>`,
      `• Active streaks: <b>${habit?.activeValidStreaks ?? stats.streakUsers}</b> students`,
      `• Longest streak: <b>${habit?.topStreak ?? 0}</b> days (average: ${habit?.avgStreak ?? 0} days)`,
      '',
      `<b>Quizzes</b>`,
      `• Players: <b>${habit?.playedToday ?? 0}</b> today · <b>${habit?.played7d ?? 0}</b> this week`,
      `• Questions answered: <b>${totalAns}</b> (${totalOk} right · <b>${accPct}%</b> accuracy)`,
      `• Daily bonuses opened: <b>${habit?.chestsOpened ?? 0}</b> · Freeze shields used: <b>${habit?.shieldsUsed ?? 0}</b>`,
      '',
      `<b>Evening Question Today</b>`,
      `• Answered: <b>${habit?.pollAnsweredToday ?? 0}</b> of <b>${habit?.pollSentToday ?? 0}</b> (${habit?.pollCorrectToday ?? 0} right)`,
      '',
      `<b>Top Students</b>`,
      '',
      leaderLines.join('\n\n'),
      '',
      `<b>Most Studied Lectures</b> (${stats.studiedChecksTotal} total checks by ${stats.studiedUniqueUsers} students)`,
      '',
      lecLines.join('\n\n'),
    ].join('\n');
  }

  if (tab === 'activity') {
    const emptyUi: UiEventSummary = {
      totalCmds: 0,
      uniqueCmdUsers: 0,
      totalTaps: 0,
      uniqueTapUsers: 0,
      activeUiUsersTotal: 0,
      topCmds: [],
      topTaps: [],
      topItems: [],
      topActiveUsers: [],
      recentFeed: [],
    };
    return formatAdminActivityPage('summary', habit?.uiEvents || emptyUi, stats.totalUsers);
  }

  if (tab === 'hard') {
    const mcqLines = habit?.hardestMcqs?.length
      ? habit.hardestMcqs.map(
          (m, i) =>
            `${i + 1}. <b>${escapeHtml(m.subject)} · Week ${m.week_num}</b>\n    ${escapeHtml(trimBtn(m.lecture_title, 34))}\n    <b>${m.accuracyPct}%</b> right (${m.times_correct} of ${m.times_shown} tries)`
        )
      : ['<i>No quiz attempts recorded yet.</i>'];
    const subLines = stats.hardestSubjects.length
      ? stats.hardestSubjects.map((s) => `• <b>${escapeHtml(s.subject)}</b> — ${s.cnt} weak questions`)
      : ['<i>No weak subjects recorded yet.</i>'];

    return [
      `<b>🩺 Analytics · Hardest Topics</b>`,
      '',
      `<b>Lowest-Accuracy Questions</b>`,
      '',
      mcqLines.join('\n\n'),
      '',
      `<b>Weak Questions by Subject</b>`,
      ...subLines,
    ].join('\n');
  }

  if (tab === 'groups') {
    const cupLines = habit?.groupCup?.length
      ? habit.groupCup.map(
          (g, i) =>
            `${i + 1}. <b>Group ${g.group_number}</b> — ${g.players} quiz players · best streak ${g.topStreak}d`
        )
      : ['<i>No group quiz activity yet.</i>'];
    const grpLines = stats.allGroups.length
      ? stats.allGroups.map((g, i) => {
          const avg = g.users > 0 ? Math.round(g.msgs / g.users) : 0;
          return `${i + 1}. <b>Group ${g.group_number}</b>\n    ${g.users} students (${g.active7d} active this week) · ${g.msgs} messages (~${avg} per student)`;
        })
      : ['<i>No group data yet.</i>'];
    const peakLines = stats.peakHours.length
      ? stats.peakHours.map((p) => `• <b>${hrFmt(p.hour)}</b> — ${p.msgs} messages`)
      : ['<i>No recent student messages.</i>'];

    return [
      `<b>👥 Analytics · Groups &amp; Peak Hours</b>`,
      '',
      `<b>Quiz Activity by Group</b>`,
      ...cupLines,
      '',
      `<b>All Groups (${stats.allGroups.length})</b>`,
      '',
      grpLines.join('\n\n'),
      '',
      `<b>Busiest Hours (Last 7 Days)</b>`,
      ...peakLines,
    ].join('\n');
  }

  if (tab === 'health') {
    const errPct = stats.aiTurns24h > 0 ? Math.round((stats.aiErrors24h / stats.aiTurns24h) * 100) : 0;
    const modelLines = stats.topModels24h.length
      ? stats.topModels24h.map((m) => `• <code>${escapeHtml(m.model)}</code> — ${m.cnt} replies`)
      : ['<i>No AI replies in the last 24 hours.</i>'];
    const bcastLines = stats.recentBroadcasts.length
      ? stats.recentBroadcasts.map((b) => {
          const ico =
            b.status === 'completed'
              ? '✅'
              : b.status === 'running'
                ? '🔄'
                : b.status === 'cancelled'
                  ? '🚫'
                  : '⏳';
          const failBit = b.failed_count > 0 ? ` (${b.failed_count} failed)` : '';
          return `${ico} <b>${escapeHtml(b.kind)}</b>\n    Delivered to ${b.sent_count} of ${b.total_targets}${failBit} · <i>${relativeAgo(b.updated_at)}</i>`;
        })
      : ['<i>No recent broadcasts.</i>'];

    return [
      `<b>📡 Analytics · System Health</b>`,
      '',
      `<b>AI Engine (Last 24 Hours)</b>`,
      `• AI replies sent: <b>${stats.aiTurns24h}</b>`,
      `• Errors: <b>${stats.aiErrors24h}</b> (${errPct}%)`,
      `• Average speed: <b>${stats.avgLatencyMs24h} ms</b>`,
      '',
      `<b>Models Used</b>`,
      ...modelLines,
      '',
      `<b>Recent Broadcasts &amp; Check-ins</b>`,
      '',
      bcastLines.join('\n\n'),
    ].join('\n');
  }

  // Default: 'overview'
  const delta24h = stats.userMsgs24h - stats.userMsgsPrev24h;
  const deltaStr =
    delta24h > 0 ? `+${delta24h} vs previous day` : delta24h < 0 ? `${delta24h} vs previous day` : 'same as yesterday';
  const fmtDay = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(`${iso}T12:00:00Z`));
    } catch {
      return iso;
    }
  };
  const dailyLines = stats.dailyMsgs7d.length
    ? stats.dailyMsgs7d.map((d) => `• <b>${fmtDay(d.day)}</b> — ${d.msgs} messages`)
    : ['<i>No student messages in the last 7 days.</i>'];

  const ui = habit?.uiEvents;
  const uiSummaryLines: string[] = ui
    ? [
        `• Commands typed: <b>${ui.totalCmds}</b> (by ${ui.uniqueCmdUsers} students)`,
        `• Buttons pressed: <b>${ui.totalTaps}</b> (by ${ui.uniqueTapUsers} students)`,
        ...(ui.topCmds.length
          ? [`• Top command: <code>${escapeHtml(ui.topCmds[0].key)}</code> (${ui.topCmds[0].cnt} uses)`]
          : []),
        ...(ui.topTaps.length
          ? [`• Top button: <b>${escapeHtml(humanizeUiEventKey(ui.topTaps[0].key))}</b> (${ui.topTaps[0].cnt} taps)`]
          : []),
      ]
    : [`• <i>No menu/command activity recorded yet.</i>`];

  return [
    `<b>📊 Analytics · Overview</b>`,
    '',
    `<b>Students</b>`,
    `• Total registered: <b>${stats.totalUsers}</b> (${stats.groupedUsers} in groups · ${stats.unsetGroupUsers} without group)`,
    `• New joins: <b>+${stats.new24h}</b> today · <b>+${stats.new7d}</b> this week`,
    `• Active students: <b>${stats.active24h}</b> today · <b>${stats.active7d}</b> this week`,
    `• Inactive 7+ days: <b>${stats.dormant7d}</b>`,
    '',
    `<b>Messages</b>`,
    `• Last 24 hours: <b>${stats.userMsgs24h}</b> student messages (${deltaStr})`,
    `• Last 7 days: <b>${stats.userMsgs7d}</b> messages (${stats.voiceMsgs7d} voice notes)`,
    `• All-time messages: <b>${stats.totalMessages}</b>`,
    '',
    `<b>Study &amp; Check-ins</b>`,
    `• Active study streaks: <b>${habit?.activeValidStreaks ?? stats.streakUsers}</b> students`,
    `• Quiz players today: <b>${habit?.playedToday ?? 0}</b> (${habit?.accuracyPct ?? 0}% accuracy)`,
    `• Lectures checked off: <b>${stats.studiedChecksTotal}</b> · Saved weak questions: <b>${habit?.dueSrsTotal ?? stats.activeMistakesTotal}</b>`,
    `• Paused daily check-ins: <b>${habit?.quietModeUsers ?? 0}</b> students`,
    '',
    `<b>Commands &amp; Menus (Last 30 Days)</b>`,
    ...uiSummaryLines,
    '',
    `<b>Daily Student Messages (Last 7 Days)</b>`,
    ...dailyLines,
  ].join('\n');
}

export function formatAdminAnalyticsCard(stats: EngagementAnalytics, habit?: HabitAnalyticsReport | null): string {
  return formatAdminAnalyticsTab(stats, 'overview', habit);
}

export function adminAnalyticsKeyboard(activeTab: AdminAnalyticsTab = 'overview') {
  const lbl = (t: AdminAnalyticsTab, text: string) => (activeTab === t ? `• ${text} •` : text);
  return {
    inline_keyboard: [
      [
        { text: lbl('overview', '📊 Overview'), callback_data: 'adm:analytics:overview' },
        { text: lbl('habits', '🔥 Quizzes & Streaks'), callback_data: 'adm:analytics:habits' },
      ],
      [
        { text: lbl('hard', '🩺 Hardest Topics'), callback_data: 'adm:analytics:hard' },
        { text: lbl('groups', '👥 Groups & Hours'), callback_data: 'adm:analytics:groups' },
      ],
      [
        { text: lbl('health', '📡 System Health'), callback_data: 'adm:analytics:health' },
        { text: '🎛 Bot Activity', callback_data: 'adm:act:summary' },
      ],
      [{ text: '🔄 Refresh', callback_data: `adm:analytics:${activeTab}` }],
      [{ text: '⬅️ Command Center', callback_data: 'adm:panel' }],
    ],
  };
}

export function formatAdminDriveHubCard(
  snap: Awaited<ReturnType<import('./db.js').D1NasuDatabase['getAdminDashboardSnapshot']>>,
  currentWeekNum: number,
  notice?: string
): string {
  const wkLines = [11, 12, 13, 14, 15].map((w) => {
    const d = snap.weeks[w] || { lectures: 0, sgds: 0, practicals: 0, placeholders: 0 };
    const icon = w === currentWeekNum ? '⭐' : '📅';
    const parts: string[] = [];
    if (d.lectures > 0) parts.push(`<code>${d.lectures}</code> Lec`);
    if (d.sgds > 0) parts.push(`<code>${d.sgds}</code> SGD`);
    if (d.practicals > 0) parts.push(`<code>${d.practicals}</code> Prac`);
    if (d.placeholders > 0) parts.push(`<code>${d.placeholders}</code> vid-only`);
    return `  ${icon} <b>Week ${w}:</b> ${parts.length ? parts.join(' · ') : '<i>Empty on Drive</i>'}`;
  });

  const syncLine = snap.sync.lastSyncAt > 0
    ? `✅ Last auto-sync <b>${relativeAgo(snap.sync.lastSyncAt)}</b> · <code>${snap.sync.cachedLeaves}</code> folders cached (cron runs every 5m)`
    : `⏳ Cache warming up (tap any week below to sync instantly)`;

  return [
    `<b>📂 RS Google Drive &amp; Content Hub</b>`,
    ...(notice ? ['', `<blockquote>${escapeHtml(notice)}</blockquote>`] : []),
    '',
    syncLine,
    '',
    `<b>📊 Week-by-Week Breakdown</b>`,
    ...wkLines,
    `  📝 <b>Formative Quizzes:</b> <code>${snap.rs.formatives}</code>`,
    '',
    `<b>🎬 Bundled Study Library</b>`,
    `  • <code>${snap.rs.playlists}</code> RS YouTube Playlists · <code>${snap.rs.extraMaterials}</code> Extra Materials (Nagi, QBanks, Anki)`,
    '',
    `<i>Tap any week below for an instant ~2s Drive sync, or type <code>/drive anatomy</code> to sync one subject.</i>`,
  ].join('\n');
}

export function adminDriveHubKeyboard(currentWeekNum: number, remainingFolders = 0) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  if (remainingFolders > 0) {
    rows.push([{ text: `⚡ Continue Full Sync (${remainingFolders} left)`, callback_data: 'adm:syncdrive:cont' }]);
  }
  const wkBtn = (w: number) => ({
    text: w === currentWeekNum ? `⭐ Sync W${w}` : `⚡ Sync W${w}`,
    callback_data: `adm:syncdrive:w:${w}`,
  });
  rows.push([wkBtn(11), wkBtn(12)]);
  rows.push([wkBtn(13), wkBtn(14)]);
  rows.push([wkBtn(15), { text: '📝 Sync Formative', callback_data: 'adm:syncdrive:form' }]);
  rows.push([
    { text: '🔄 Full Tree Sync', callback_data: 'adm:syncdrive:full' },
    { text: '🔄 Refresh Hub', callback_data: 'adm:drive' },
  ]);
  rows.push([{ text: '⬅️ Command Center', callback_data: 'adm:panel' }]);
  return { inline_keyboard: rows };
}

export function adminBackKeyboard(extra?: Array<{ text: string; callback_data: string }>) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  if (extra?.length) rows.push(extra);
  rows.push([{ text: '⬅️ Command Center', callback_data: 'adm:panel' }]);
  return { inline_keyboard: rows };
}

export function groupPickerKeyboard(activeGroup?: number | null, backCallback?: string) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const ranges = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14],
  ];
  for (const r of ranges) {
    rows.push(
      r.map((g) => ({
        text: activeGroup === g ? `✅ Group ${g}` : `Group ${g}`,
        callback_data: `cb:grp:set:${g}`,
      }))
    );
  }
  if (backCallback) {
    rows.push([{ text: backCallback === 'cb:home' ? '🏠 Home' : '⬅️ Back', callback_data: backCallback }]);
  }
  return { inline_keyboard: rows };
}

export interface HomeDashboardContext {
  firstName: string;
  groupNum: number | null;
  customWelcome?: string | null;
  notice?: string;
  cairoHour?: number;
  todayIso?: string;
  tomorrowIso?: string;
  timeFormat?: '12h' | '24h';
  todaySessions?: ScheduleEntry[];
  nextSessions?: ScheduleEntry[];
  nextSessionsLabel?: string;
  nextExam?: { title: string; date: string; daysLeft: number; room: string } | null;
  announcements?: AnnouncementItem[];
  aiModeOn?: boolean;
  aucDay?: string | null;
  habitLine?: string;
  isOwner?: boolean;
}

export function mainHomeKeyboard(
  groupNum?: number | null,
  aiModeOn = true,
  aucDay?: string | null,
  isOwner = false,
  streakBtnLabel = '🔥 Daily Streak',
  showSmoking = true
) {
  const grpLabel = groupNum ? `👥 Group ${groupNum}` : '👥 Set Group';
  const aucLabel =
    aucDay === 'Sunday' || aucDay === 'Tuesday' ? `🎓 AUC: ${aucDay.slice(0, 3)}` : '🎓 Set AUC';
  const row4: Array<{ text: string; callback_data: string }> = [
    { text: streakBtnLabel, callback_data: 'cb:hab:hub' },
  ];
  if (showSmoking) {
    row4.push({ text: '🚭 Smoking Project', callback_data: 'cb:proj:hub' });
  }
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    [
      { text: '📚 RS Lectures', callback_data: 'cb:drv:mod:RS' },
      { text: '📅 Schedule', callback_data: 'cb:sched:d:0' },
    ],
    [
      { text: '🎥 Playlists', callback_data: 'cb:pl:hub' },
      { text: '📦 Materials', callback_data: 'cb:mat:hub' },
    ],
    [
      { text: '🔍 Search', callback_data: 'cb:search:prompt' },
      { text: '💬 Feedback', callback_data: 'cb:fb:start' },
    ],
    row4,
    [
      { text: grpLabel, callback_data: 'cb:grp:pick' },
      { text: aucLabel, callback_data: 'cb:auc:pick' },
    ],
    [
      { text: aiModeOn ? '🟢 AI: ON' : '⚪ AI: OFF', callback_data: 'cb:ai:toggle:home' },
      { text: '👤 Profile', callback_data: 'cb:prof:home' },
    ],
  ];
  if (isOwner) {
    rows.push([
      { text: '🧠 AI Model', callback_data: 'cb:model:overview' },
      { text: '⚡ Limits', callback_data: 'cb:limits' },
    ]);
  }
  return { inline_keyboard: rows };
}

export function formatWelcomeOnboardingCard(customWelcome?: string | null): string {
  if (customWelcome?.trim()) {
    return `${escapeHtml(customWelcome.trim())}\n\n<i>Tap below to pick your student group (1–14):</i>\n\n<code>Powered by Abdelrahman Hani &amp; Mostafa Hesham</code>`;
  }
  return [
    `<b>👋 Welcome to NASU AI</b>`,
    '',
    `Your personal study companion for Year 2 RS:`,
    `• <b>📚 Lectures &amp; YouTube Links</b> — sorted by week &amp; subject`,
    `• <b>📅 Live Schedule</b> — your exact group rooms &amp; AUC day`,
    `• <b>🎙 Smart AI Chat</b> — type or send voice notes (5 free starter texts + 5 free starter voice notes 🎁)`,
    '',
    `<i>Step 1/3 — Tap your student group (1–14) below:</i>`,
    '',
    `<code>Powered by Abdelrahman Hani &amp; Mostafa Hesham</code>`,
  ].join('\n');
}

export function formatAskNameCard(groupNum: number, aucDay?: string | null): string {
  const pair = getGroupPair(groupNum);
  const aucTxt =
    aucDay === 'Sunday' || aucDay === 'Tuesday'
      ? `${aucDay} 5–8 PM`
      : 'Not enrolled';
  return [
    `<b>✅ Group ${groupNum}</b> <i>(Pair ${pair[0]} &amp; ${pair[1]})</i> · <b>AUC:</b> <code>${escapeHtml(aucTxt)}</code>`,
    '',
    `<b>🎙 Step 3/3 — Say Hi!</b>`,
    `Hold the mic button and say:`,
    `<blockquote>"Hello, my name is [your name]"</blockquote>`,
    `I'll reply with a <b>voice note</b> back! 🎧`,
    '',
    `<i>(Or just type your name, or tap Skip below.)</i>`,
  ].join('\n');
}

export function formatAucPickerCard(groupNum?: number | null, activeDay?: string | null): string {
  const grpLine = groupNum ? `<b>✅ Group ${groupNum} saved</b>\n\n` : '';
  const curLine =
    activeDay === 'Sunday' || activeDay === 'Tuesday'
      ? `\n<b>Current:</b> <code>${activeDay} · 5:00 PM – 8:00 PM</code>`
      : '';
  return [
    `${grpLine}<b>🎓 Choose Your AUC Course Day</b>`,
    `<i>AUC — Business Leadership in Healthcare (Falaky Building)</i>`,
    curLine,
    '',
    `Students are divided into 2 dates (both <b>5:00 PM – 8:00 PM</b>). Tap yours below:`,
  ]
    .filter((line, i, arr) => !(line === '' && i > 0 && arr[i - 1] === ''))
    .join('\n');
}

export function aucPickerKeyboard(activeDay?: string | null, backCallback?: string) {
  const norm = (activeDay || '').trim().toLowerCase();
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    [
      {
        text: norm === 'sunday' ? '✅ Sunday · 5:00 PM – 8:00 PM' : '📅 Sunday · 5:00 PM – 8:00 PM',
        callback_data: 'cb:auc:set:Sunday',
      },
    ],
    [
      {
        text: norm === 'tuesday' ? '✅ Tuesday · 5:00 PM – 8:00 PM' : '📅 Tuesday · 5:00 PM – 8:00 PM',
        callback_data: 'cb:auc:set:Tuesday',
      },
    ],
    [{ text: '⏭ Not Enrolled / Skip', callback_data: 'cb:auc:set:none' }],
  ];
  if (backCallback) {
    rows.push([{ text: backCallback === 'cb:home' ? '🏠 Home' : '⬅️ Back', callback_data: backCallback }]);
  }
  return { inline_keyboard: rows };
}

export function formatMainHomeCard(ctx: HomeDashboardContext): string {
  const pair = ctx.groupNum ? getGroupPair(ctx.groupNum) : null;
  const grpBadge = ctx.groupNum
    ? ` · <code>Group ${ctx.groupNum}</code> <i>(Pair ${pair![0]} &amp; ${pair![1]})</i>`
    : '';
  const hr = ctx.cairoHour ?? 12;
  const timeGreet = hr >= 5 && hr < 12 ? 'Good morning' : hr >= 12 && hr < 17 ? 'Good afternoon' : 'Good evening';
  const hi = ctx.firstName?.trim() ? `, <b>${escapeHtml(ctx.firstName.trim())}</b>` : '';

  const fmtHomeSession = (e: ScheduleEntry) => {
    const startLbl = formatClockTime(e.start_time, '12h');
    const title = cleanCourseTitle(e.course);
    const room = resolveRoomForGroup(e.location, e.group_rooms_json, ctx.groupNum);
    const roomBit = room ? ` · 📍 ${escapeHtml(room)}` : '';
    return `  ${sessionIcon(e.session_type)} <code>${escapeHtml(startLbl)}</code> <b>${escapeHtml(title)}</b>${roomBit}`;
  };

  const blocks: string[] = [];
  if (ctx.announcements?.length) {
    const top = ctx.announcements[0];
    const clip = top.body.length > 140 ? `${top.body.slice(0, 139)}…` : top.body;
    blocks.push(`📢 <b>${escapeHtml(top.title)}:</b> ${escapeHtml(clip)}`);
  }

  if (ctx.todaySessions?.length) {
    const sorted = [...ctx.todaySessions].sort((a, b) => startMinutes(a.start_time) - startMinutes(b.start_time));
    const lines = sorted.slice(0, 3).map(fmtHomeSession);
    if (sorted.length > 3) {
      lines.push(`  <i>+${sorted.length - 3} more — tap 📅 Schedule</i>`);
    }
    blocks.push(`<b>📅 Today (${sorted.length})</b>\n${lines.join('\n')}`);
  } else if (ctx.nextSessions?.length) {
    const sorted = [...ctx.nextSessions].sort((a, b) => startMinutes(a.start_time) - startMinutes(b.start_time));
    const lines = sorted.slice(0, 2).map(fmtHomeSession);
    const lbl = ctx.nextSessionsLabel || 'Next Up';
    blocks.push(`<b>📆 ${escapeHtml(lbl)} (${sorted.length})</b>\n${lines.join('\n')}`);
  }

  const body = ctx.customWelcome?.trim()
    ? escapeHtml(ctx.customWelcome.trim())
    : blocks.length > 0
      ? `${timeGreet}${hi}. Here's your live snapshot:`
      : ctx.aiModeOn
        ? `${timeGreet}${hi}. Ready anytime — ask in chat or tap a button below.`
        : `${timeGreet}${hi}. Ready anytime — tap a button below or turn AI Mode on to chat.`;
  const aiStatusLine = `<b>AI Mode:</b> ${ctx.aiModeOn ? '🟢 ON <i>(replies to chat)</i>' : '⚪ OFF <i>(buttons only — silent on chat)</i>'}`;
  const habitBlock = ctx.habitLine?.trim() ? [`🏅 <b>Progress:</b> ${ctx.habitLine.trim()}`] : [];

  return [
    `<b>✨ NASU AI</b>${grpBadge}`,
    ...(ctx.notice ? ['', `<blockquote>${escapeHtml(ctx.notice)}</blockquote>`] : []),
    '',
    body,
    ...(blocks.length > 0 ? ['', ...blocks.flatMap((b, i) => (i === 0 ? [b] : ['', b]))] : []),
    '',
    ...habitBlock,
    aiStatusLine,
    ctx.aiModeOn
      ? `<i>Ask anything in chat (EN / AR / Franco), or tap a button below:</i>`
      : `<i>Tap any button below, or enable AI Mode to chat directly:</i>`,
    '',
    `<code>Powered by Abdelrahman Hani &amp; Mostafa Hesham</code>`,
  ].join('\n');
}

export function adminFilterLabel(filterKey: string): string {
  const f = (filterKey || 'act').toLowerCase();
  if (f === 'act' || f === 'active') return 'Messaged Bot';
  if (f === 'bot') return 'Bot-Only / Silent';
  if (f === 'ui') return 'Used Menus / Cmds';
  if (f === 'idle') return 'Never Interacted';
  if (f === 'all') return 'All Users';
  if (f === '24h') return 'Active 24h';
  if (f === '7d') return 'Active 7d';
  if (f === 'dorm') return 'Dormant 7d+';
  if (f === 'stk') return 'On a Streak';
  if (f === 'std') return 'Studied ≥1';
  if (f === 'hi') return 'Power Users 15+';
  if (f === 'un') return 'Unset Group';
  if (/^g(\d{1,2})$/.test(f)) return `Group ${f.slice(1)}`;
  return 'Students';
}

export function adminSortLabel(sortKey: AdminUserSort = 'seen'): string {
  const map: Record<AdminUserSort, string> = {
    seen: 'Latest Messaged',
    msgs: 'Most User Msgs',
    stk: 'Top Streak',
    std: 'Most Studied',
    new: 'Newest Joined',
    az: 'Name A→Z',
  };
  return map[sortKey] || 'Latest Messaged';
}

function normTsMs(raw?: number | string | null): number {
  if (raw == null || raw === '') return 0;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (Number.isFinite(n) && n > 0) return n < 10_000_000_000 ? n * 1000 : n;
  const p = Date.parse(String(raw));
  return Number.isFinite(p) ? p : 0;
}

export function formatAdminUsers(
  users: Array<BotUser | AdminUserRow>,
  notice?: string,
  page = 0,
  filterLabel = 'Messaged Bot',
  totalAllUsers?: number,
  sortLabel = 'Latest Messaged'
): string {
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(users.length / pageSize));
  const safePage = Math.min(Math.max(0, page), totalPages - 1);
  const slice = users.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const totalTxt = totalAllUsers != null ? `${users.length} shown / ${totalAllUsers} total` : `${users.length} shown`;

  const head = [
    `<b>👥 ${escapeHtml(filterLabel)}</b> <i>(Sort: ${escapeHtml(sortLabel)} · ${totalTxt} · 🔒 Stealth)</i>`,
    ...(notice ? ['', `<blockquote>${escapeHtml(notice)}</blockquote>`] : []),
  ].join('\n');

  if (!users.length) return `${head}\n\nNo matching students found for this filter.`;

  const lines = slice.map((u, idx) => {
    const num = safePage * pageSize + idx + 1;
    const name = u.first_name || u.username || u.chat_jid;
    const unameBit = u.username ? ` (@${escapeHtml(u.username)})` : '';
    const grp = u.group_number ? `G${u.group_number}` : 'Unset';
    const rich = u as Partial<AdminUserRow>;
    const userMsgs = rich.user_msgs ?? 0;
    const botMsgs = rich.bot_msgs ?? 0;
    const msgBit = botMsgs > 0 ? `💬 <code>${userMsgs}</code> · 🤖<code>${botMsgs}</code>` : `💬 <code>${userMsgs}</code>`;
    const stkBit = rich.current_streak && rich.current_streak > 0 ? ` · 🔥<code>${rich.current_streak}d</code>` : '';
    const stdBit = rich.studied_count && rich.studied_count > 0 ? ` · ✅<code>${rich.studied_count}</code>` : '';
    const seenAgo = relativeAgo(normTsMs(rich.last_user_msg_at || u.last_seen_at));
    return `${num}. <b>${escapeHtml(name)}</b>${unameBit} · <code>${grp}</code> · ${msgBit}${stkBit}${stdBit} · <i>${seenAgo}</i>`;
  });

  const pageFooter = totalPages > 1 ? `\n<i>Page ${safePage + 1} of ${totalPages}</i>` : '';
  return `${head}\n\n${lines.join('\n')}${pageFooter}\n\n<i>Tap any student to silently inspect their chats (zero notification sent to them):</i>`;
}

export function adminUsersKeyboard(
  users: Array<BotUser | AdminUserRow>,
  _ownerChatJid?: string,
  page = 0,
  modeKey = 'act',
  totalAllUsers?: number,
  sortKey: AdminUserSort = 'seen'
) {
  const cleanFilter = modeKey === 'active' ? 'act' : modeKey.startsWith('g:') ? `g${modeKey.slice(2)}` : modeKey;
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(users.length / pageSize));
  const safePage = Math.min(Math.max(0, page), totalPages - 1);
  const slice = users.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const isAct = cleanFilter === 'act';
  const isAll = cleanFilter === 'all';
  const isGrp = /^g\d{1,2}$/.test(cleanFilter);
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    [
      { text: `🎛 Filter: ${trimBtn(adminFilterLabel(cleanFilter), 16)}`, callback_data: `adm:users:flt:${sortKey}` },
      { text: `↕️ Sort: ${trimBtn(adminSortLabel(sortKey), 14)}`, callback_data: `adm:users:srt:${cleanFilter}` },
    ],
    [
      { text: isAct ? '• 💬 Messaged •' : '💬 Messaged', callback_data: `adm:users:act:${sortKey}:0` },
      { text: isAll ? `• 👥 All (${totalAllUsers ?? users.length}) •` : `👥 All (${totalAllUsers ?? users.length})`, callback_data: `adm:users:all:${sortKey}:0` },
      { text: isGrp ? `• 🔢 G${cleanFilter.slice(1)} •` : '🔢 Groups', callback_data: `adm:users:grp:${sortKey}` },
    ],
  ];

  for (let i = 0; i < slice.length; i += 2) {
    rows.push(
      slice.slice(i, i + 2).map((u) => {
        const rawName = (u.first_name || u.username || u.chat_jid.replace(/^tg:/, '')).trim();
        const label = rawName.length > 11 ? `${rawName.slice(0, 10)}…` : rawName;
        const grp = u.group_number ? `G${u.group_number}` : '—';
        const rich = u as Partial<AdminUserRow>;
        const userMsgs = rich.user_msgs ?? 0;
        const stk = rich.current_streak && rich.current_streak > 0 ? `🔥${rich.current_streak}` : '';
        return {
          text: `${stk ? '' : userMsgs > 0 ? '💬 ' : '🤖 '}${label} · ${grp} (${userMsgs})${stk ? ` ${stk}` : ''}`,
          callback_data: `adm:uchat:${u.chat_jid}:0`,
        };
      })
    );
  }

  if (totalPages > 1) {
    const nav: Array<{ text: string; callback_data: string }> = [];
    if (safePage > 0) nav.push({ text: '◀️ Prev', callback_data: `adm:users:${cleanFilter}:${sortKey}:${safePage - 1}` });
    if (safePage + 1 < totalPages) nav.push({ text: 'Next ▶️', callback_data: `adm:users:${cleanFilter}:${sortKey}:${safePage + 1}` });
    if (nav.length) rows.push(nav);
  }

  rows.push([
    { text: '🔄 Refresh', callback_data: `adm:users:${cleanFilter}:${sortKey}:${safePage}` },
    { text: '💬 Student DMs', callback_data: 'adm:sys:student_dm' },
  ]);
  rows.push([{ text: '⬅️ Command Center', callback_data: 'adm:panel' }]);
  return { inline_keyboard: rows };
}

export function adminUsersFilterPickerKeyboard(activeFilter = 'act', sortKey: AdminUserSort = 'seen') {
  const mk = (key: string, label: string) => ({
    text: activeFilter === key ? `• ${label} •` : label,
    callback_data: `adm:users:${key}:${sortKey}:0`,
  });
  return {
    inline_keyboard: [
      [mk('act', '💬 Messaged Bot'), mk('bot', '🤖 Bot-Only (0 sent)')],
      [mk('ui', '🎛 Used Menus/Cmds'), mk('idle', '😴 Never Interacted')],
      [mk('all', '👥 All Users'), mk('24h', '⚡ Active 24h')],
      [mk('7d', '📅 Active 7d'), mk('dorm', '😴 Dormant 7d+')],
      [mk('un', '❓ Unset Group'), mk('stk', '🔥 On a Streak')],
      [mk('std', '✅ Studied ≥1 Lec'), mk('hi', '⭐ Power Users (15+)')],
      [
        { text: /^g\d{1,2}$/.test(activeFilter) ? `• 🔢 Group ${activeFilter.slice(1)} •` : '🔢 Pick Group 1–14', callback_data: `adm:users:grp:${sortKey}` },
      ],
      [
        { text: '⬅️ Back to List', callback_data: `adm:users:${activeFilter}:${sortKey}:0` },
        { text: '🏠 Command Center', callback_data: 'adm:panel' },
      ],
    ],
  };
}

export function adminUsersSortPickerKeyboard(filterKey = 'act', activeSort: AdminUserSort = 'seen') {
  const mk = (s: AdminUserSort, label: string) => ({
    text: activeSort === s ? `• ${label} •` : label,
    callback_data: `adm:users:${filterKey}:${s}:0`,
  });
  return {
    inline_keyboard: [
      [mk('seen', '🕒 Latest Messaged'), mk('msgs', '💬 Most User Msgs')],
      [mk('stk', '🔥 Highest Streak'), mk('std', '✅ Most Studied')],
      [mk('new', '🆕 Newest Joined'), mk('az', '🔤 Name A→Z')],
      [
        { text: '⬅️ Back to List', callback_data: `adm:users:${filterKey}:${activeSort}:0` },
        { text: '🏠 Command Center', callback_data: 'adm:panel' },
      ],
    ],
  };
}

export function adminUsersGroupPickerKeyboard(sortKey: AdminUserSort = 'seen') {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const ranges = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14],
  ];
  for (const r of ranges) {
    rows.push(
      r.map((g) => ({
        text: `Group ${g}`,
        callback_data: `adm:users:g${g}:${sortKey}:0`,
      }))
    );
  }
  rows.push([
    { text: '⬅️ Back to Students', callback_data: `adm:users:act:${sortKey}:0` },
    { text: '🏠 Command Center', callback_data: 'adm:panel' },
  ]);
  return { inline_keyboard: rows };
}

export function formatAdminVideoBroadcastCard(caption: string, totalUsers: number): string {
  const capLine = caption.trim()
    ? `<b>Caption:</b>\n<blockquote>${escapeHtml(caption.slice(0, 400))}</blockquote>`
    : `<b>Caption:</b> <i>None</i>`;
  return [
    `<b>🎬 Video Broadcast Ready</b>`,
    '',
    capLine,
    `<b>Recipients:</b> <code>${totalUsers}</code> Telegram users (delivered safely in batches)`,
    '',
    `<i>Tap below to preview on your own Main Bot first or broadcast to everyone:</i>`,
  ].join('\n');
}

export function adminVideoBroadcastKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '📢 Broadcast to All Students', callback_data: 'adm:vidbcast:send' }],
      [
        { text: '🧪 Preview on My Bot', callback_data: 'adm:vidbcast:test' },
        { text: '❌ Cancel', callback_data: 'adm:vidbcast:cancel' },
      ],
    ],
  };
}

export function formatAdminUserChatCard(opts: {
  user: BotUser | null;
  targetJid: string;
  messages: Array<{ id: number; role: string; content: string; created_at: number }>;
  facts: UserFact[];
  aiModeOn: boolean;
  queue: string[];
  page: number;
  hasMoreOlder: boolean;
  textUsed?: number;
  textCap?: number;
  voiceUsed?: number;
  voiceCap?: number;
  isBanned?: boolean;
  notice?: string;
  uiActivity?: UserUiActivity;
  profile?: {
    auc_day?: string | null;
    dnd_until?: string | null;
    checkins_muted?: boolean;
    completed_lectures?: number;
    gamification?: { xp?: number; level?: number; current_streak?: number; total_correct?: number; total_answered?: number } | null;
    scheduled_jobs?: Array<{ id: string; name: string; enabled: boolean }>;
  };
}): string {
  const u = opts.user;
  const displayName = u?.first_name || u?.username || opts.targetJid;
  const grp = u?.group_number ? `Group ${u.group_number}` : 'Unset';
  const qTxt = opts.queue.length
    ? opts.queue.slice(0, 2).map((id) => friendlyModelName('', id)).join(' → ')
    : '✨ Auto';
  const banBit = opts.isBanned ? ' · 🚫 <b>BANNED</b>' : '';
  const quotaBit =
    opts.textCap != null
      ? `\n<b>Today's Quota:</b> 💬 <code>${opts.textUsed ?? 0}/${opts.textCap}</code> text · 🎤 <code>${opts.voiceUsed ?? 0}/${opts.voiceCap ?? 10}</code> voice`
      : '';
  const pf = opts.profile;
  const extraBits: string[] = [];
  if (pf?.auc_day) extraBits.push(`AUC: <code>${escapeHtml(pf.auc_day)}</code>`);
  if (pf?.completed_lectures != null) extraBits.push(`Studied: <code>${pf.completed_lectures}</code> lec`);
  if (pf?.gamification) {
    const g = pf.gamification;
    extraBits.push(`Lv.${g.level ?? 1} · <code>${g.xp ?? 0}</code> XP · 🔥<code>${g.current_streak ?? 0}</code>`);
  }
  if (pf?.checkins_muted) extraBits.push('🔕 Muted');
  if (pf?.dnd_until) extraBits.push('💤 DND');
  const activeJobsCnt = (pf?.scheduled_jobs || []).filter((j) => j.enabled).length;
  if (activeJobsCnt > 0) extraBits.push(`⏰ <code>${activeJobsCnt}</code> jobs`);

  const headerLines = [
    `<b>👤 Student Inspector · ${escapeHtml(displayName)}</b>${banBit}`,
    ...(opts.notice ? ['', `<blockquote>${escapeHtml(opts.notice)}</blockquote>`] : []),
    `<code>${escapeHtml(opts.targetJid)}</code> · <code>${grp}</code> · <code>${u?.messages_count ?? 0}</code> msgs`,
    ...(extraBits.length ? [extraBits.join(' · ')] : []),
    `<b>AI Mode:</b> ${opts.aiModeOn ? '🟢 ON' : '⚪ OFF'} · <b>Queue:</b> <code>${escapeHtml(qTxt)}</code>${quotaBit}`,
  ];

  if (opts.facts.length > 0) {
    const factPreview = opts.facts
      .slice(0, 3)
      .map((f) => `${f.fact.length > 48 ? `${f.fact.slice(0, 47)}…` : f.fact}`)
      .join(' · ');
    headerLines.push(`<b>Memories (${opts.facts.length}):</b> <i>${escapeHtml(factPreview)}</i>`);
  }

  const ua = opts.uiActivity;
  headerLines.push(
    ua && (ua.totalCmds > 0 || ua.totalTaps > 0)
      ? `<b>🎛 Bot Activity:</b> <code>${ua.totalCmds}</code> commands · <code>${ua.totalTaps}</code> button taps`
      : `<b>🎛 Bot Activity:</b> <i>No menu activity yet</i>`
  );

  const header = headerLines.join('\n');
  if (!opts.messages.length) {
    return `${header}\n\n<i>No stored messages in active thread.</i>`;
  }

  const fmtTs = (ms: number) => {
    try {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: 'Africa/Cairo',
        day: '2-digit',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(new Date(ms));
    } catch {
      return '';
    }
  };

  const msgBlocks: string[] = [];
  let len = header.length + 30;
  for (const m of opts.messages) {
    const who = m.role === 'user' ? '👤 <b>Student</b>' : '🤖 <b>Bot</b>';
    const ts = fmtTs(m.created_at);
    const body = String(m.content || '').replace(/\s+/g, ' ').trim();
    const clipped = body.length > 260 ? `${body.slice(0, 259)}…` : body;
    const blk = `${who}${ts ? ` <i>(${escapeHtml(ts)})</i>` : ''}\n${escapeHtml(clipped || '…')}`;
    if (len + blk.length + 4 > 3700) {
      msgBlocks.push('<i>…(truncated)</i>');
      break;
    }
    msgBlocks.push(blk);
    len += blk.length + 2;
  }

  const pageLbl = opts.page === 0 ? 'Latest' : `Page ${opts.page + 1}`;
  return `${header}\n\n<b>📜 Chat History (${pageLbl})</b>\n\n${msgBlocks.join('\n\n')}`;
}

export function adminUserChatKeyboard(
  targetJid: string,
  page: number,
  hasMoreOlder: boolean,
  isOwnerAccount: boolean,
  isBanned = false
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const nav: Array<{ text: string; callback_data: string }> = [];
  if (page > 0) {
    nav.push({ text: '◀️ Newer', callback_data: `adm:uchat:${targetJid}:${page - 1}` });
  }
  if (hasMoreOlder) {
    nav.push({ text: 'Older ▶️', callback_data: `adm:uchat:${targetJid}:${page + 1}` });
  }
  if (nav.length) rows.push(nav);

  rows.push([
    { text: '✉️ Send Exact Message', callback_data: `adm:dm_compose:${targetJid}` },
    { text: '🎛 View Activity', callback_data: `adm:uact:${targetJid}` },
  ]);
  rows.push([
    { text: '📥 Export Full Chat (.txt)', callback_data: `adm:uexport:${targetJid}` },
  ]);

  if (!isOwnerAccount) {
    rows.push([
      { text: '♻️ Reset Today Quota', callback_data: `adm:uchat_qrst:${targetJid}` },
      { text: '🔄 Reset Group', callback_data: `adm:uchat_rst:${targetJid}` },
    ]);
    rows.push([
      { text: isBanned ? '✅ Unban Student' : '🚫 Ban Student', callback_data: `adm:uchat_ban:${targetJid}` },
      { text: '🗑 Delete Account', callback_data: `adm:uchat_del_ask:${targetJid}` },
    ]);
  }
  rows.push([
    { text: '⬅️ Students', callback_data: 'adm:users:active:0' },
    { text: '🏠 Command Center', callback_data: 'adm:panel' },
  ]);
  return { inline_keyboard: rows };
}

export function formatAdminComposeDmCard(targetLabel: string, targetJid: string, groupNum?: number | null): string {
  const grpTxt = groupNum ? `Group ${groupNum}` : 'Group unset';
  return [
    `<b>✉️ Send Exact Message (Verbatim)</b>`,
    '',
    `<b>Recipient:</b> <b>${escapeHtml(targetLabel)}</b> (<code>${escapeHtml(grpTxt)}</code> · <code>${escapeHtml(targetJid)}</code>)`,
    '',
    `Send the exact text message you want delivered to this student:`,
    `• Delivered <b>100% word-for-word</b> as written (zero AI changes, prefixes, or reformatting)`,
    `• Preserves exact line breaks &amp; emojis`,
    '',
    `<i>Type your exact message now, or tap Cancel (/cancel):</i>`,
  ].join('\n');
}

export function formatAdminConfirmDmCard(targetLabel: string, targetJid: string, exactText: string): string {
  return [
    `<b>✉️ Confirm Exact Message</b>`,
    '',
    `<b>Recipient:</b> <b>${escapeHtml(targetLabel)}</b> (<code>${escapeHtml(targetJid)}</code>)`,
    `<b>Length:</b> <code>${exactText.length}</code> chars · <b>Mode:</b> <code>100% Verbatim (zero edits)</code>`,
    '',
    `<b>Exact preview:</b>`,
    `<blockquote>${escapeHtml(exactText.slice(0, 3200))}</blockquote>`,
    '',
    `<i>Tap Send to deliver this exact text via Main Bot:</i>`,
  ].join('\n');
}

export function adminConfirmDmKeyboard(targetJid: string) {
  return {
    inline_keyboard: [
      [{ text: '✅ Send Exact Message', callback_data: 'adm:msg_confirm_send' }],
      [
        { text: '✏️ Rewrite', callback_data: `adm:dm_compose:${targetJid}` },
        { text: '❌ Cancel', callback_data: 'adm:msg_cancel' },
      ],
    ],
  };
}

export function formatAnnouncementText(rawText: string): string {
  const clean = String(rawText || '').replace(/^\r?\n+|\r?\n+$/g, '').trim();
  if (!clean) return '';
  if (/^(?:📢|📣)\s*(?:announcement|إعلان)?\s*[:：\-]?/i.test(clean) || /^announcement\s*:/i.test(clean)) {
    return clean;
  }
  return `📢 Announcement:\n\n${clean}`;
}

export function formatAdminComposeBroadcastCard(totalUsers: number, audienceLabel = 'All registered Telegram users'): string {
  return [
    `<b>📢 Broadcast Announcement · Step 2 of 2</b>`,
    '',
    `<b>Audience:</b> ${escapeHtml(audienceLabel)} (<code>${totalUsers}</code> recipients)`,
    '',
    `Send the announcement text below:`,
    `• Automatically tagged with a crisp <code>📢 Announcement:</code> header so students know it's official`,
    `• Preserves your exact wording, line breaks &amp; emojis`,
    `• You can <b>Send Now</b>, <b>Schedule for Later</b>, or <b>Test on My Bot</b> before sending`,
    '',
    `<i>Type or paste your announcement now, or tap Cancel (/cancel):</i>`,
  ].join('\n');
}

export function formatAdminConfirmBroadcastCard(exactText: string, totalUsers: number, notice?: string, audienceLabel = 'Telegram users'): string {
  return [
    `<b>📢 Confirm Broadcast</b>`,
    ...(notice ? ['', `<blockquote>${escapeHtml(notice)}</blockquote>`] : []),
    '',
    `<b>Recipients:</b> <code>${totalUsers}</code> ${escapeHtml(audienceLabel)} (safe chunked delivery)`,
    `<b>Length:</b> <code>${exactText.length}</code> chars`,
    '',
    `<b>Exact preview:</b>`,
    `<blockquote>${escapeHtml(exactText.slice(0, 3200))}</blockquote>`,
    '',
    `<i>Choose whether to send now, schedule for a Cairo time, or test on your own bot first:</i>`,
  ].join('\n');
}

export function adminConfirmBroadcastKeyboard(totalUsers: number, audienceShort = 'Target') {
  return {
    inline_keyboard: [
      [{ text: `📢 Send Now (${totalUsers} · ${audienceShort})`, callback_data: 'adm:msg_confirm_send' }],
      [{ text: '⏰ Schedule for Later', callback_data: 'adm:bcast_sched_prompt' }],
      [
        { text: '🧪 Test on My Bot First', callback_data: 'adm:msg_test_owner' },
        { text: '✏️ Rewrite', callback_data: 'adm:bcast_compose' },
      ],
      [{ text: '❌ Cancel', callback_data: 'adm:msg_cancel' }],
    ],
  };
}

export function formatAdminScheduleBroadcastCard(exactText: string, totalUsers: number, errorNotice?: string): string {
  return [
    `<b>⏰ Schedule Announcement (Cairo Time)</b>`,
    ...(errorNotice ? ['', `⚠️ <i>${escapeHtml(errorNotice)}</i>`] : []),
    '',
    `<b>Recipients:</b> <code>${totalUsers}</code> Telegram users`,
    `<b>Preview:</b>`,
    `<blockquote>${escapeHtml(exactText.slice(0, 1200))}</blockquote>`,
    '',
    `Tap a quick time below <b>or type any Cairo time directly</b>:`,
    `• <code>9:30 AM</code> · <code>5:15 PM</code> · <code>19:00</code>`,
    `• <code>tomorrow 9am</code> · <code>in 45m</code> · <code>2026-12-07 10:00</code>`,
  ].join('\n');
}

export function adminScheduleBroadcastKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '⏱ In 30m', callback_data: 'adm:bcast_sched:rel:30' },
        { text: '⏱ In 1h', callback_data: 'adm:bcast_sched:rel:60' },
        { text: '⏱ In 2h', callback_data: 'adm:bcast_sched:rel:120' },
      ],
      [
        { text: '🌅 Next 9:00 AM', callback_data: 'adm:bcast_sched:at:09:00' },
        { text: '🌇 Next 5:00 PM', callback_data: 'adm:bcast_sched:at:17:00' },
        { text: '🌙 Next 9:00 PM', callback_data: 'adm:bcast_sched:at:21:00' },
      ],
      [
        { text: '⬅️ Back', callback_data: 'adm:bcast_back_confirm' },
        { text: '❌ Cancel', callback_data: 'adm:msg_cancel' },
      ],
    ],
  };
}

export function adminComposeCancelKeyboard(backCb = 'adm:panel') {
  return {
    inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'adm:msg_cancel' }, { text: '⬅️ Back', callback_data: backCb }]],
  };
}

export function formatAdminCommsCard(anns: AnnouncementItem[], rules: BotRule[], notice?: string): string {
  const annLines = anns.length
    ? anns.map((a) => `  • <b>#${a.id} · ${escapeHtml(a.title)}:</b> ${escapeHtml(a.body)}`)
    : [`  <i>No active student alerts.</i>`];
  const ruleLines = rules.length
    ? rules.map((r) => `  • <b>#${r.id}:</b> ${escapeHtml(r.rule)}`)
    : [`  <i>No custom AI behavior rules.</i>`];

  return [
    `<b>📢 Student Alerts &amp; AI Rules</b>`,
    ...(notice ? ['', `<blockquote>${escapeHtml(notice)}</blockquote>`] : []),
    '',
    `<b>📣 Active Home Alerts (${anns.length})</b>`,
    ...annLines,
    '',
    `<b>📜 Active AI Behavior Rules (${rules.length})</b>`,
    ...ruleLines,
    '',
    `<i>Tap below to delete any item, or send text like:</i>`,
    `• <code>post announcement: Anatomy SGD moved to Hall 2</code>`,
    `• <code>add rule: always end explanations with 2 high-yield exam pearls</code>`,
  ].join('\n');
}

export function adminCommsKeyboard(anns: AnnouncementItem[], rules: BotRule[]) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    [{ text: '📢 Broadcast Exact Text to All', callback_data: 'adm:bcast_compose' }],
  ];
  const delBtns: Array<{ text: string; callback_data: string }> = [
    ...anns.slice(0, 6).map((a) => ({ text: `🗑 Alert #${a.id}`, callback_data: `adm:del_ann:${a.id}` })),
    ...rules.slice(0, 6).map((r) => ({ text: `🗑 Rule #${r.id}`, callback_data: `adm:del_rule:${r.id}` })),
  ];
  for (let i = 0; i < delBtns.length; i += 2) {
    rows.push(delBtns.slice(i, i + 2));
  }
  rows.push([
    { text: '🔄 Refresh', callback_data: 'adm:comms' },
    { text: '⬅️ Command Center', callback_data: 'adm:panel' },
  ]);
  return { inline_keyboard: rows };
}

export function adminScheduleKeyboard(activeKey: string, currentWeekNum: number) {
  const mkWk = (w: number) => ({
    text: activeKey === `w:${w}` ? `• W${w} •` : w === currentWeekNum ? `⭐ W${w}` : `W${w}`,
    callback_data: `adm:sched:w:${w}`,
  });
  return {
    inline_keyboard: [
      [
        { text: activeKey === 'today' ? '• 📍 Today •' : '📍 Today', callback_data: 'adm:sched:today' },
        { text: activeKey === 'tmw' ? '• ⏭ Tomorrow •' : '⏭ Tomorrow', callback_data: 'adm:sched:tmw' },
      ],
      [mkWk(11), mkWk(12), mkWk(13)],
      [
        mkWk(14),
        mkWk(15),
        { text: activeKey === 'finals' ? '• 🏁 Finals •' : '🏁 Finals', callback_data: 'adm:sched:finals' },
      ],
      [{ text: '⬅️ Command Center', callback_data: 'adm:panel' }],
    ],
  };
}

export function adminSystemKeyboard(activeTab: 'quotas' | 'all' | 'main' | 'errors' | 'cron' | 'student_dm') {
  const tab = (key: typeof activeTab, label: string) => ({
    text: activeTab === key ? `• ${label} •` : label,
    callback_data: `adm:sys:${key}`,
  });
  return {
    inline_keyboard: [
      [tab('quotas', '⚡ API Quotas'), tab('all', '📝 All Logs')],
      [tab('main', '🤖 Student Chats'), tab('errors', '⚠️ Errors Only')],
      [tab('cron', '📂 Sync Logs'), tab('student_dm', '💬 Student DMs')],
      [
        { text: '🧠 AI Models', callback_data: 'adm:model:overview' },
        { text: '🔄 Refresh', callback_data: `adm:sys:${activeTab}` },
      ],
      [{ text: '⬅️ Command Center', callback_data: 'adm:panel' }],
    ],
  };
}

export function formatAdminRules(rules: BotRule[]): string {
  return formatAdminCommsCard([], rules);
}

export function formatAdminAnnouncements(anns: AnnouncementItem[]): string {
  return formatAdminCommsCard(anns, []);
}

export function formatAdminChatLogs(logs: ChatLogItem[], title = 'Recent Chat & Model Logs'): string {
  const header = `<b>📝 ${escapeHtml(title)}</b> <i>(${logs.length})</i>`;
  if (!logs.length) {
    return `${header}\n\n<i>No matching log entries found.</i>`;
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
  notice?: string,
  aiModeOn = false,
  showAiModeLine = true
): string {
  const tagState = tagEnabled ? '🟢 ON' : '⚪ OFF';
  const aiState = aiModeOn ? '🟢 ON' : '⚪ OFF';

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
      ...(showAiModeLine ? [`<b>AI Mode:</b> ${aiState}`] : []),
      `<b>Reply Footer Tag:</b> ${tagState}`,
      '',
      showAiModeLine
        ? `No AI chats recorded yet — turn AI Mode ON and send a message to see your active model here.`
        : `No AI chats recorded yet — send any message and your active model will show up here.`,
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
    ...(showAiModeLine ? [`<b>AI Mode:</b> ${aiState}`] : []),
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
  queue: string[] = [],
  aiModeOn = false,
  opts?: { prefix?: 'cb' | 'adm'; homeCb?: string; showAiModeToggle?: boolean }
) {
  const prefix = opts?.prefix ?? 'cb';
  const homeCb = opts?.homeCb ?? 'cb:home';
  const homeLabel = homeCb === 'adm:panel' ? '⬅️ Command Center' : '🏠 Home';
  const showAiToggle = opts?.showAiModeToggle ?? true;

  if (mode === 'picker1' || mode === 'picker2') {
    const pageNum: 1 | 2 = mode === 'picker2' ? 2 : 1;
    const pageModels = SELECTABLE_MODELS.filter((m) => m.page === pageNum);
    const rows: Array<Array<{ text: string; callback_data: string }>> = [];

    for (let i = 0; i < pageModels.length; i += 2) {
      const pair = pageModels.slice(i, i + 2).map((m) => {
        const qIdx = queue.indexOf(m.id);
        const prefixIcon = qIdx >= 0 ? `${queueBadge(qIdx)} ` : m.tier === 'low' ? '⚠️ ' : '';
        return {
          text: `${prefixIcon}${m.short}`,
          callback_data: `${prefix}:model:q:${m.code}:${pageNum}`,
        };
      });
      rows.push(pair);
    }

    rows.push([
      {
        text: pageNum === 1 ? '• Page 1: Gemini/Groq/CF •' : '◀️ Page 1: Gemini/Groq/CF',
        callback_data: `${prefix}:model:picker1`,
      },
      {
        text: pageNum === 2 ? '• Page 2: NVIDIA/OpenCode •' : 'Page 2: NVIDIA/OpenCode ▶️',
        callback_data: `${prefix}:model:picker2`,
      },
    ]);
    rows.push([
      { text: '🧹 Clear Queue', callback_data: `${prefix}:model:qclear:${pageNum}` },
      { text: '✨ Auto Mode', callback_data: `${prefix}:model:qauto` },
    ]);
    rows.push([
      { text: '⬅️ Overview', callback_data: `${prefix}:model:overview` },
      { text: homeLabel, callback_data: homeCb },
    ]);
    return { inline_keyboard: rows };
  }

  const tagBtn = {
    text: tagEnabled ? '🏷 Reply Tag: ON' : '🏷 Reply Tag: OFF',
    callback_data: `${prefix}:model:toggle_tag`,
  };
  const viewBtn =
    mode === 'overview'
      ? { text: '🕒 Full History', callback_data: `${prefix}:model:history` }
      : { text: '📊 Overview', callback_data: `${prefix}:model:overview` };
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    [{ text: `🎛 Model Queue (${SELECTABLE_MODELS.length})`, callback_data: `${prefix}:model:picker1` }, viewBtn],
    [tagBtn, { text: '🔄 Refresh', callback_data: `${prefix}:model:${mode}` }],
  ];
  if (showAiToggle) {
    rows.push([{ text: aiModeOn ? '🟢 AI Mode: ON' : '🤖 AI Mode: OFF', callback_data: 'cb:ai:toggle:model' }]);
  }
  rows.push([{ text: homeLabel, callback_data: homeCb }]);
  return { inline_keyboard: rows };
}

export interface BotControlConfig {
  accessMode: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  reactionsEnabled: boolean;
  voiceEnabled: boolean;
  uploadAlertsEnabled?: boolean;
  adminAlertsEnabled?: boolean;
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
    `<b>Drive Upload Alerts:</b> ${cfg.uploadAlertsEnabled !== false ? '📂 ON (1-tap Admin approval · never auto-sends)' : '🔕 OFF (silent sync)'}`,
    `<b>Proactive Admin Alerts:</b> ${cfg.adminAlertsEnabled !== false ? '🔔 ON (errors, complaints & 10 PM digest)' : '🔕 OFF (silent)'}`,
    `<b>Schedule Time:</b> 🕐 12-Hour (AM/PM · locked)`,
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
        text: cfg.scheduleItemSpacing === 'spaced' ? '↕️ Schedule: Spaced' : '↕️ Schedule: Compact',
        callback_data: 'adm:cfg:schedsp',
      },
      {
        text: `🌡 Temp: ${cfg.globalTemperature.toFixed(2)}`,
        callback_data: 'adm:cfg:temp',
      },
    ],
    [
      {
        text: cfg.dailyMsgLimit > 0 ? `🚦 Limit: ${cfg.dailyMsgLimit}/d` : '🚦 Limit: Unlimited',
        callback_data: 'adm:cfg:limit',
      },
      {
        text: cfg.uploadAlertsEnabled !== false ? '📂 Upload Alerts: ON' : '🔕 Upload Alerts: OFF',
        callback_data: 'adm:cfg:uplalerts',
      },
    ],
    [
      {
        text: cfg.adminAlertsEnabled !== false ? '🔔 Admin Alerts: ON' : '🔕 Admin Alerts: OFF',
        callback_data: 'adm:cfg:admalerts',
      },
    ],
  ];
  if (cfg.systemPromptAddon.trim()) {
    rows.push([{ text: '🧹 Clear Live Directive', callback_data: 'adm:cfg:clr_addon' }]);
  }
  rows.push([
    { text: '♻️ Reset Today Quotas', callback_data: 'adm:cfg:rst_quotas' },
    { text: '🔄 Refresh', callback_data: 'adm:controls' },
  ]);
  rows.push([{ text: '⬅️ Command Center', callback_data: 'adm:panel' }]);
  return { inline_keyboard: rows };
}

// ---------- Google Drive /lecture Button Navigator ----------

const DRIVE_SUBJECT_CODES: Array<[string, string]> = [
  ['anat_e', 'Anatomy & Embryology'],
  ['anat', 'Anatomy'],
  ['bioc', 'Biochemistry'],
  ['card', 'Cardiology'],
  ['clin', 'Clinical'],
  ['embr', 'Embryology'],
  ['genp', 'General Practical'],
  ['hist', 'Histology'],
  ['micr', 'Microbiology'],
  ['para', 'Parasitology'],
  ['path', 'Pathology'],
  ['phar', 'Pharmacology'],
  ['phys', 'Physiology'],
  ['rad', 'Radiology'],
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
  if (low.includes('embry')) return '🧫';
  if (low.includes('phys')) return '🫀';
  if (low.includes('pharm')) return '💊';
  if (low.includes('path')) return '🔬';
  if (low.includes('bioc')) return '🧬';
  if (low.includes('hist')) return '🧫';
  if (low.includes('micro')) return '🦠';
  if (low.includes('para')) return '🪱';
  if (low.includes('rad')) return '🩻';
  if (low.includes('cardio') || low.includes('clin')) return '🩺';
  return '📘';
}

function trimBtn(label: string, max = 44): string {
  const s = label.replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

export function formatDriveModulesCard(activeModule = 'RS'): string {
  return [
    `<b>🗂 Y2S1 Courses · Modules</b>`,
    '',
    `Select a module below to browse all lectures, SGDs, practicals, and formative exams:`,
    `<i>Current active module: <b>${escapeHtml(activeModule)}</b></i>`,
  ].join('\n');
}

export function driveModulesKeyboard(
  activeModule = 'RS',
  modules?: Array<{ module_code: string; count: number }>
) {
  const countMap = new Map((modules || []).map((m) => [m.module_code.toUpperCase(), Number(m.count || 0)]));
  const defs: Array<{ code: string; label: string }> = [
    { code: 'RS', label: '🫁 RS — Respiratory (Main)' },
    { code: 'CVS', label: '❤️ CVS — Cardiovascular' },
    { code: 'BLOOD', label: '🩸 BLOOD — Blood & Lymphatics' },
  ];
  return {
    inline_keyboard: [
      ...defs.map((m) => {
        const cnt = countMap.get(m.code);
        const cntBit = cnt ? ` (${cnt})` : '';
        return [
          {
            text: m.code === activeModule ? `${m.label}${cntBit} • Active` : `${m.label}${cntBit}`,
            callback_data: `cb:drv:mod:${m.code}`,
          },
        ];
      }),
      [{ text: '🏠 Home', callback_data: 'cb:home' }],
    ],
  };
}

export function formatDriveModuleHubCard(
  moduleCode: string,
  weeks: number[],
  formativeCount: number,
  practicalCount: number,
  subjects?: Array<{ subject: string; count: number }>,
  sgdCount = 0,
  studiedInfo?: { done: number; total: number } | null
): string {
  if (!weeks.length && !formativeCount && !practicalCount && !sgdCount && (!subjects || !subjects.length)) {
    return [
      `<b>📁 ${escapeHtml(moduleCode)} Module</b>`,
      '',
      `No Google Drive folder is linked to <b>${escapeHtml(moduleCode)}</b> yet.`,
      `<i>Tap below to switch back to RS or browse all modules.</i>`,
    ].join('\n');
  }
  const progLine =
    studiedInfo && studiedInfo.total > 0
      ? `\n📊 <b>Studied Progress:</b> <code>${studiedInfo.done} / ${studiedInfo.total}</code> files (${Math.round((studiedInfo.done / studiedInfo.total) * 100)}%)`
      : '';
  if (!weeks.length && subjects && subjects.length) {
    return [
      `<b>📚 ${escapeHtml(moduleCode)} Module · Drive Library</b>`,
      ...(progLine ? [progLine] : []),
      '',
      `Tap a subject below (${subjects.length} subjects), or open Formative Exams:`,
    ].join('\n');
  }
  const latestWeek = weeks[weeks.length - 1];
  return [
    `<b>📚 ${escapeHtml(moduleCode)} Module · Drive Library</b>`,
    ...(progLine ? [progLine] : []),
    '',
    `Browse <b>by Subject</b>, by <b>Week (${weeks[0] ?? 5}–${latestWeek ?? 10})</b>, SGDs, practicals, or formative quizzes:`,
  ].join('\n');
}

export function driveModuleHubKeyboard(
  moduleCode: string,
  weeks: number[],
  formativeCount: number,
  practicalCount: number,
  subjects?: Array<{ subject: string; count: number }>,
  currentWeek?: number | null,
  sgdCount = 0,
  overviewCount = 0
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  if (!weeks.length && !formativeCount && !practicalCount && !sgdCount && !overviewCount && (!subjects || !subjects.length)) {
    rows.push([{ text: '🫁 Open RS Module', callback_data: 'cb:drv:mod:RS' }]);
    rows.push([
      { text: '⬅️ All Modules', callback_data: 'cb:drv:mods' },
      { text: '🏠 Home', callback_data: 'cb:home' },
    ]);
    return { inline_keyboard: rows };
  }

  if (weeks.length && overviewCount > 0) {
    rows.push([
      { text: '📚 By Subject', callback_data: `cb:drv:bysub:${moduleCode}` },
      { text: '📋 Module Overview', callback_data: `cb:drv:ovw:${moduleCode}` },
    ]);
  } else if (overviewCount > 0) {
    rows.push([{ text: '📋 Module Overview', callback_data: `cb:drv:ovw:${moduleCode}` }]);
  } else if (weeks.length) {
    rows.push([{ text: '📚 Browse by Subject', callback_data: `cb:drv:bysub:${moduleCode}` }]);
  }

  if (weeks.length) {
    const activeWeek = currentWeek && weeks.includes(currentWeek) ? currentWeek : null;
    for (let i = 0; i < weeks.length; i += 3) {
      rows.push(
        weeks.slice(i, i + 3).map((w) => ({
          text: w === activeWeek ? `⭐ Week ${w}` : `📅 Week ${w}`,
          callback_data: `cb:drv:w:${moduleCode}:${w}`,
        }))
      );
    }
  } else if (subjects && subjects.length) {
    let row: Array<{ text: string; callback_data: string }> = [];
    for (const s of subjects) {
      const btn = {
        text: `${subjectEmoji(s.subject)} ${s.subject} (${s.count})`,
        callback_data: `cb:drv:ms:${moduleCode}:${driveSubjectToCode(s.subject)}`,
      };
      if (btn.text.length > 22) {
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
  }

  const extras: Array<{ text: string; callback_data: string }> = [];
  if (sgdCount > 0) {
    extras.push({ text: `💬 SGDs (${sgdCount})`, callback_data: `cb:drv:sg:${moduleCode}` });
  }
  if (practicalCount > 0) {
    extras.push({ text: `🧪 Practical (${practicalCount})`, callback_data: `cb:drv:pr:${moduleCode}` });
  }
  if (formativeCount > 0) {
    extras.push({ text: `📝 Formative (${formativeCount})`, callback_data: `cb:drv:fm:${moduleCode}` });
  }
  for (let i = 0; i < extras.length; i += 2) {
    rows.push(extras.slice(i, i + 2));
  }

  rows.push([
    { text: '🔄 Switch Module', callback_data: 'cb:drv:mods' },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

export function formatDriveModuleSubjectKindsCard(
  moduleCode: string,
  subject: string,
  kinds: Array<{ kind: string; count: number }>
): string {
  return [
    `<b>${subjectEmoji(subject)} ${escapeHtml(subject)}</b> · <code>${escapeHtml(moduleCode)}</code>`,
    '',
    kinds.length ? `Choose what you need below:` : `No files found under this subject yet.`,
  ].join('\n');
}

export function driveModuleSubjectKindsKeyboard(
  moduleCode: string,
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
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const btns = kinds.map((k) => ({
    text: labelFor(k.kind, k.count),
    callback_data: `cb:drv:mk:${moduleCode}:${sc}:${k.kind}`,
  }));
  for (let i = 0; i < btns.length; i += 2) {
    rows.push(btns.slice(i, i + 2));
  }
  rows.push([
    { text: `⬅️ ${moduleCode} Subjects`, callback_data: `cb:drv:mod:${moduleCode}` },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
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

  rows.push([
    { text: `⬅️ Back`, callback_data: `cb:drv:mod:${moduleCode}` },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

export function formatDriveAllSubjectsCard(
  moduleCode: string,
  subjects: Array<{ subject: string; count: number }>
): string {
  return [
    `<b>📚 ${escapeHtml(moduleCode)} · Browse by Subject</b>`,
    '',
    subjects.length
      ? `Tap a subject to view all its lectures across weeks:`
      : `No lectures found for ${escapeHtml(moduleCode)} yet.`,
  ].join('\n');
}

export function driveAllSubjectsKeyboard(
  moduleCode: string,
  subjects: Array<{ subject: string; count: number }>
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  let row: Array<{ text: string; callback_data: string }> = [];
  for (const s of subjects) {
    const btn = {
      text: `${subjectEmoji(s.subject)} ${s.subject} (${s.count})`,
      callback_data: `cb:drv:bs:${moduleCode}:${driveSubjectToCode(s.subject)}`,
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

  rows.push([
    { text: `⬅️ Back`, callback_data: `cb:drv:mod:${moduleCode}` },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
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
  for (let i = 0; i < kindBtns.length; i += 2) {
    rows.push(kindBtns.slice(i, i + 2));
  }
  rows.push([
    { text: `⬅️ Week ${weekNum}`, callback_data: `cb:drv:w:${moduleCode}:${weekNum}` },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

export function formatDriveSgdSubjectsCard(
  moduleCode: string,
  subjects: Array<{ subject: string; count: number }>
): string {
  return [
    `<b>💬 ${escapeHtml(moduleCode)} · SGD Files</b>`,
    '',
    subjects.length ? `Choose a subject below:` : `No SGD files uploaded yet.`,
  ].join('\n');
}

export function driveSgdSubjectsKeyboard(
  moduleCode: string,
  subjects: Array<{ subject: string; count: number }>
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < subjects.length; i += 2) {
    rows.push(
      subjects.slice(i, i + 2).map((s) => ({
        text: `${subjectEmoji(s.subject)} ${s.subject} (${s.count})`,
        callback_data: `cb:drv:ss:${moduleCode}:${driveSubjectToCode(s.subject)}`,
      }))
    );
  }
  rows.push([
    { text: `⬅️ Back`, callback_data: `cb:drv:mod:${moduleCode}` },
    { text: '🏠 Home', callback_data: 'cb:home' },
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
  rows.push([
    { text: `⬅️ Back`, callback_data: `cb:drv:mod:${moduleCode}` },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

export function formatDriveFileListCard(
  title: string,
  subtitle: string,
  files: DriveFileRecord[],
  studiedIds?: Set<number>
): string {
  const showWk = !/week\s*\d+/i.test(subtitle);
  const tLow = title.toLowerCase();
  const itemHint = tLow.includes('sgd')
    ? 'Tap any SGD below to open its file:'
    : tLow.includes('practical')
      ? 'Tap any practical file below to open:'
      : tLow.includes('formative')
        ? 'Tap any quiz below to open:'
        : 'Tap any lecture below to open its slides &amp; video explanations:';
  const emptyText = tLow.includes('sgd')
    ? 'No SGD files found.'
    : tLow.includes('practical')
      ? 'No practical files found.'
      : tLow.includes('formative')
        ? 'No formative quizzes found.'
        : 'No lectures found.';

  const lines = [
    `<b>${escapeHtml(title)}</b>`,
    `<i>${escapeHtml(subtitle)}</i>`,
    '',
    ...files.slice(0, 25).map((f, i) => {
      const hasDrive = Boolean(f.drive_url && /^https?:\/\//i.test(f.drive_url));
      const icon = studiedIds?.has(f.id) ? '✅' : hasDrive ? '📄' : '🎬';
      const wkBadge = showWk && f.week_num > 0 ? ` <code>W${f.week_num}</code>` : '';
      return `${i + 1}. ${icon} <b>${escapeHtml(f.title)}</b>${wkBadge}`;
    }),
    '',
    files.length ? `<i>${itemHint}</i>` : emptyText,
  ];
  return lines.join('\n');
}

export function driveFileListKeyboard(
  files: DriveFileRecord[],
  backCb: string,
  homeCb: string,
  showWeekBadge = false,
  studiedIds?: Set<number>,
  sendAllCb?: string
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  if (sendAllCb) {
    const pdfCount = files.filter((f) => Boolean(f.drive_url && /\/file\/d\/[^/?#]+/.test(f.drive_url))).length;
    if (pdfCount >= 2) {
      rows.push([
        {
          text: pdfCount <= 10 ? `📥 Send All ${pdfCount} PDFs` : `📥 Send All PDFs (First 10 of ${pdfCount})`,
          callback_data: sendAllCb,
        },
      ]);
    }
  }
  for (let i = 0; i < Math.min(files.length, 25); i++) {
    const f = files[i];
    const hasDrive = Boolean(f.drive_url && /^https?:\/\//i.test(f.drive_url));
    const icon = studiedIds?.has(f.id) ? '✅' : hasDrive ? '📄' : '🎬';
    const wkBit = showWeekBadge && f.week_num > 0 ? `[W${f.week_num}] ` : '';
    rows.push([{ text: `${i + 1}. ${icon} ${wkBit}${trimBtn(f.title, wkBit ? 33 : 39)}`, callback_data: `cb:drv:f:${f.id}` }]);
  }
  rows.push([
    { text: '⬅️ Back', callback_data: backCb },
    { text: '🏠 Home', callback_data: homeCb },
  ]);
  return { inline_keyboard: rows };
}

export interface LectureVideoChannelGroup {
  channel: string;
  tier: 'MAIN' | 'ALT';
  videos: LectureVideoRecord[];
}

export function groupLectureVideosByChannel(videos: LectureVideoRecord[]): LectureVideoChannelGroup[] {
  const map = new Map<string, LectureVideoChannelGroup>();
  for (const v of videos) {
    const ch = (v.channel_name || '').trim() || v.video_title.split(':')[0].trim() || 'Doctor Explanation';
    const tier: 'MAIN' | 'ALT' = String(v.tier || 'MAIN').toUpperCase() === 'ALT' ? 'ALT' : 'MAIN';
    const key = `${tier}::${ch.toLowerCase()}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, { channel: ch, tier, videos: [v] });
    } else {
      existing.videos.push(v);
    }
  }
  return Array.from(map.values()).sort((a, b) => (a.tier === b.tier ? 0 : a.tier === 'MAIN' ? -1 : 1));
}

export function formatDriveFileDeliveryCard(
  file: DriveFileRecord,
  matchedVideos: LectureVideoRecord[] = [],
  audioRec: LectureAudioRecord | null = null
): string {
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

  const hasDrive = Boolean(file.drive_url && /^https?:\/\//i.test(file.drive_url));
  const openLinkLabel =
    file.kind === 'sgd'
      ? 'Open / Download SGD File on Google Drive'
      : file.kind === 'practical'
        ? 'Open / Download Practical File on Google Drive'
        : file.kind === 'formative'
          ? 'Open / Download Formative Quiz on Google Drive'
          : 'Open / Download Slides on Google Drive';
  const lines = [
    `<b>${hasDrive ? '📄' : '🎬'} ${escapeHtml(file.title)}</b>`,
    `<i>${escapeHtml(locBits.join(' · '))}</i>`,
    '',
    hasDrive
      ? `🔗 <a href="${escapeHtml(file.drive_url)}">${openLinkLabel}</a>`
      : `<i>🎬 Video explanations ready below</i>`,
  ];

  if (audioRec?.file_id) {
    lines.push(
      '',
      `🎧 <b>AI Audio Lecture (Experimental):</b> <i>Tap the audio button below to listen right in Telegram — open the lecture PDF alongside it to follow slide by slide</i>`
    );
  }

  const groups = groupLectureVideosByChannel(matchedVideos);
  if (groups.length) {
    const mains = groups.filter((g) => g.tier === 'MAIN');
    const alts = groups.filter((g) => g.tier === 'ALT');
    const renderGroupLine = (g: LectureVideoChannelGroup) => {
      if (g.videos.length > 1) {
        return `• 📂 <b>${escapeHtml(g.channel)}</b> — <i>${g.videos.length} parts (tap folder below)</i>`;
      }
      const v = g.videos[0];
      const tsBit = v.timestamp_hint ? ` <code>@${escapeHtml(v.timestamp_hint)}</code>` : '';
      const durBit = v.duration ? ` <code>(${escapeHtml(v.duration)})</code>` : '';
      const fbBit = v.is_playlist_fallback ? ' <i>(Playlist)</i>' : '';
      return `• <b>${escapeHtml(g.channel)}</b> — <a href="${escapeAttr(v.video_url)}">${escapeHtml(trimBtn(v.video_title, 58))}</a>${durBit}${tsBit}${fbBit}`;
    };
    if (mains.length) {
      lines.push('', `<b>⭐ Main Explanations</b>`, ...mains.map(renderGroupLine));
    }
    if (alts.length) {
      lines.push('', `<b>🔄 Alternative</b>`, ...alts.map(renderGroupLine));
    }
  }

  return lines.join('\n');
}

export function driveFileDeliveryKeyboard(
  file: DriveFileRecord,
  matchedVideos: LectureVideoRecord[] = [],
  backCb?: string,
  audioRec: LectureAudioRecord | null = null,
  isStudied = false
) {
  const rows: Array<Array<{ text: string; url?: string; callback_data?: string }>> = [];
  if (file.drive_url && /^https?:\/\//i.test(file.drive_url)) {
    if (/\/file\/d\/[^/?#]+/.test(file.drive_url)) {
      rows.push([{ text: '📥 Get PDF in Chat', callback_data: `cb:drv:pdf:${file.id}` }]);
    }
    const btnText =
      file.kind === 'sgd'
        ? '📂 Open SGD on Google Drive'
        : file.kind === 'practical'
          ? '📂 Open Practical on Google Drive'
          : file.kind === 'formative'
            ? '📂 Open Formative Quiz on Google Drive'
            : '📂 Open on Google Drive (Backup)';
    rows.push([{ text: btnText, url: file.drive_url }]);
  }
  if (audioRec?.file_id) {
    rows.push([{ text: '🎧 Listen to AI Audio Lecture (Experimental)', callback_data: `cb:drv:aud:${file.id}` }]);
  }
  const groups = groupLectureVideosByChannel(matchedVideos);
  groups.slice(0, 6).forEach((g, idx) => {
    if (g.videos.length > 1) {
      const tierIcon = g.tier === 'ALT' ? '📁' : '📂';
      rows.push([
        {
          text: `${tierIcon} ${trimBtn(g.channel, 28)} (${g.videos.length} parts)`,
          callback_data: `cb:drv:lv:${file.id}:${idx}`,
        },
      ]);
    } else {
      const v = g.videos[0];
      if (v.video_url && /^https?:\/\//i.test(v.video_url)) {
        const prefix = v.is_playlist_fallback ? '📺' : g.tier === 'ALT' ? '🔄' : '▶️';
        const durBit = v.duration ? ` (${v.duration})` : '';
        rows.push([{ text: `${prefix} ${trimBtn(g.channel, 28)}${durBit}`, url: v.video_url }]);
      }
    }
  });
  const mod = file.module_code || 'RS';
  const sc = driveSubjectToCode(file.subject);
  const backTarget =
    backCb ||
    (file.section === 'formative' || file.kind === 'formative'
      ? `cb:drv:fm:${mod}`
      : file.week_num > 0
        ? `cb:drv:k:${mod}:${file.week_num}:${sc}:${file.kind || 'lecture'}`
        : file.kind === 'sgd'
          ? `cb:drv:ss:${mod}:${sc}`
          : file.section === 'practical' || file.kind === 'practical'
            ? `cb:drv:ps:${mod}:${sc}`
            : `cb:drv:mod:${mod}`);
  if (mod.toUpperCase() === 'RS' && file.kind === 'lecture') {
    rows.push([
      { text: '🧠 Quick Summary', callback_data: `cb:drv:sum:${file.id}:en` },
      { text: '📝 Quiz This Lecture', callback_data: `cb:hab:lec:${file.id}` },
    ]);
  }
  rows.push([{ text: isStudied ? '✅ Studied (Tap Undo)' : '☑️ Mark as Studied', callback_data: `cb:drv:done:${file.id}` }]);
  rows.push([
    { text: '⬅️ Back', callback_data: backTarget },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

export function lectureSummaryKeyboard(fileId: number, lang: 'en' | 'ar', hasPdf: boolean) {
  const langBtn =
    lang === 'en'
      ? { text: '🇪🇬 ملخص بالعربي', callback_data: `cb:drv:sum:${fileId}:ar` }
      : { text: '🇬🇧 English Summary', callback_data: `cb:drv:sum:${fileId}:en` };
  const row1: Array<{ text: string; callback_data: string }> = [langBtn];
  if (hasPdf) {
    row1.push({ text: '📥 Get PDF', callback_data: `cb:drv:pdf:${fileId}` });
  }
  return {
    inline_keyboard: [
      row1,
      [
        { text: '📝 Quiz This Lecture', callback_data: `cb:hab:lec:${fileId}` },
        { text: '⬅️ Back to Lecture', callback_data: `cb:drv:f:${fileId}:e` },
      ],
    ],
  };
}

export function pdfDocumentActionKeyboard(file: DriveFileRecord, isStudied = false) {
  const isRsLecture = (file.module_code || '').toUpperCase() === 'RS' && file.kind === 'lecture';
  if (isRsLecture) {
    return {
      inline_keyboard: [
        [
          { text: '🧠 Summary', callback_data: `cb:drv:sum:${file.id}:en` },
          { text: '📝 Quiz', callback_data: `cb:hab:lec:${file.id}` },
          { text: isStudied ? '✅ Studied' : '☑️ Studied', callback_data: `cb:drv:done:${file.id}` },
        ],
      ],
    };
  }
  return {
    inline_keyboard: [
      [{ text: isStudied ? '✅ Studied' : '☑️ Mark Studied', callback_data: `cb:drv:done:${file.id}` }],
    ],
  };
}

export function formatMorningAgendaCard(opts: {
  firstName: string;
  groupNum: number | null;
  todayLabel: string;
  sessions: Array<{ title: string; timeStr: string; room: string }>;
  streakCount: number;
}): string {
  const n = (opts.firstName || '').trim().split(/\s+/)[0] || '';
  const greet = n ? `Good morning, <b>${escapeHtml(n)}</b>` : `Good morning`;
  const grpBit = opts.groupNum ? ` · <code>Group ${opts.groupNum}</code>` : '';
  const stBit = opts.streakCount > 0 ? ` · 🔥 <code>${opts.streakCount}d streak</code>` : '';
  const body = opts.sessions.length
    ? opts.sessions.map((s) => `• <b>${escapeHtml(s.title)}</b>\n  🕒 ${escapeHtml(s.timeStr)} · 📍 ${escapeHtml(s.room || 'Campus')}`)
    : [`<i>No fixed lectures/labs on your group schedule today — great day to catch up or do your 3-question streak!</i>`];
  return [
    `☀️ ${greet}${grpBit}${stBit}`,
    `<i>Today's RS Plan · ${escapeHtml(opts.todayLabel)}</i>`,
    '',
    ...body,
    '',
    `<i>Tap any PDF below to open it right in chat before class:</i>`,
  ].join('\n');
}

export function morningAgendaKeyboard(pdfButtons: Array<{ title: string; driveFileId: number }>) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = pdfButtons.slice(0, 4).map((p) => [
    { text: `📥 PDF: ${trimBtn(p.title, 34)}`, callback_data: `cb:drv:pdf:${p.driveFileId}` },
  ]);
  rows.push([
    { text: '🔥 Daily 3-Q Streak', callback_data: 'cb:hab:daily' },
    { text: '📅 Full Schedule', callback_data: 'cb:sched:d:0' },
  ]);
  return { inline_keyboard: rows };
}

export function formatLectureVideoFolderCard(
  file: DriveFileRecord,
  group: LectureVideoChannelGroup
): string {
  const lines = [
    `<b>📂 ${escapeHtml(group.channel)}</b>`,
    `<i>${escapeHtml(file.title)} · ${group.videos.length} parts</i>`,
    '',
  ];
  group.videos.forEach((v, idx) => {
    const durBit = v.duration ? ` <code>(${escapeHtml(v.duration)})</code>` : '';
    const tsBit = v.timestamp_hint ? ` <code>@${escapeHtml(v.timestamp_hint)}</code>` : '';
    lines.push(
      `${idx + 1}. <a href="${escapeAttr(v.video_url)}">${escapeHtml(v.video_title)}</a>${durBit}${tsBit}`
    );
  });
  lines.push('', `<i>Tap any part below to open directly on YouTube:</i>`);
  return lines.join('\n');
}

export function lectureVideoFolderKeyboard(file: DriveFileRecord, videos: LectureVideoRecord[]) {
  const rows: Array<Array<{ text: string; url?: string; callback_data?: string }>> = [];
  videos.forEach((v, idx) => {
    if (v.video_url && /^https?:\/\//i.test(v.video_url)) {
      const durBit = v.duration ? ` (${v.duration})` : '';
      rows.push([
        {
          text: `▶️ Part ${idx + 1}: ${trimBtn(v.video_title, 26)}${durBit}`,
          url: v.video_url,
        },
      ]);
    }
  });
  rows.push([
    { text: '⬅️ Back to Lecture', callback_data: `cb:drv:f:${file.id}:e` },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}


export function formatDriveRelatedVideosCard(file: DriveFileRecord, hits: StudyPlaylistHit[]): string {
  const header = `<b>🎥 Related Videos · ${escapeHtml(file.title)}</b>\n<i>${escapeHtml(file.subject || file.module_code)}</i>`;
  if (!hits.length) {
    return `${header}\n\nNo matching YouTube playlists found for this topic yet. Tap <b>All Playlists</b> below to browse every subject.`;
  }
  const blocks: string[] = [];
  let len = header.length + 20;
  for (let i = 0; i < Math.min(5, hits.length); i++) {
    const h = hits[i];
    const head = `${i + 1}. <b>${escapeHtml(h.title)}</b>${h.instructor ? ` — <i>${escapeHtml(h.instructor)}</i>` : ''} <i>(${h.total_videos} vids)</i>`;
    const vids = (h.matching_videos || [])
      .slice(0, 3)
      .map((v) => `   • ${escapeHtml(v.title)}${v.duration ? ` <code>(${escapeHtml(v.duration)})</code>` : ''}`);
    const blk = [head, ...vids].join('\n');
    if (len + blk.length + 4 > 3600) break;
    blocks.push(blk);
    len += blk.length + 2;
  }
  return `${header}\n\n${blocks.join('\n\n')}`;
}

export function driveRelatedVideosKeyboard(file: DriveFileRecord, hits: StudyPlaylistHit[]) {
  const rows: Array<Array<{ text: string; url?: string; callback_data?: string }>> = [];
  for (const h of hits.slice(0, 3)) {
    if (h.url && /^https?:\/\//i.test(h.url)) {
      rows.push([{ text: `▶️ ${trimBtn(h.title || h.subject, 38)}`, url: h.url }]);
    }
  }
  rows.push([
    { text: '🎥 All Playlists', callback_data: 'cb:pl:hub' },
    { text: `📚 ${file.module_code || 'RS'} Module`, callback_data: `cb:drv:mod:${file.module_code || 'RS'}` },
  ]);
  rows.push([{ text: '🏠 Home', callback_data: 'cb:home' }]);
  return { inline_keyboard: rows };
}

// ---------- YouTube Study Playlists Navigator ----------

export function formatPlaylistsHubCard(
  subjects: Array<{ subject: string; count: number }>,
  totalPlaylists: number,
  moduleName = 'RS'
): string {
  const mod = (moduleName || 'RS').toUpperCase();
  return [
    `<b>🎥 ${escapeHtml(mod)} Video Playlists</b> <i>(${totalPlaylists} curated)</i>`,
    '',
    subjects.length
      ? `Tap a subject below to browse YouTube lecture playlists (<code>[MAIN]</code> &amp; <code>[ALT]</code>):`
      : `No video playlists indexed for ${escapeHtml(mod)} yet.`,
  ].join('\n');
}

export function playlistsHubKeyboard(
  subjects: Array<{ subject: string; count: number }>,
  moduleName = 'RS'
) {
  const mod = (moduleName || 'RS').toUpperCase();
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < subjects.length; i += 2) {
    rows.push(
      subjects.slice(i, i + 2).map((s) => ({
        text: `${subjectEmoji(s.subject)} ${trimBtn(s.subject, 18)} (${s.count})`,
        callback_data: `cb:pl:s:${mod}:${driveSubjectToCode(s.subject)}`,
      }))
    );
  }
  const otherMod = mod === 'RS' ? 'CVS' : 'RS';
  rows.push([
    { text: otherMod === 'CVS' ? '❤️ CVS Playlists' : '🫁 RS Playlists', callback_data: `cb:pl:mod:${otherMod}` },
    { text: `📚 ${mod} Lectures`, callback_data: `cb:drv:mod:${mod}` },
  ]);
  rows.push([{ text: '🏠 Home', callback_data: 'cb:home' }]);
  return { inline_keyboard: rows };
}

function parsePlaylistVideosJson(raw: string): PlaylistVideo[] {
  try {
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? (arr as PlaylistVideo[]) : [];
  } catch {
    return [];
  }
}

export function formatSubjectPlaylistsCard(
  subject: string,
  playlists: StudyPlaylist[],
  moduleName = 'RS'
): string {
  const header = `<b>${subjectEmoji(subject)} ${escapeHtml(subject)} · ${escapeHtml(moduleName)} Playlists</b> <i>(${playlists.length})</i>`;
  if (!playlists.length) {
    return `${header}\n\nNo playlists found for this subject yet.`;
  }
  const lines = playlists.slice(0, 10).map((p, idx) => {
    const vids = parsePlaylistVideosJson(p.videos_json);
    const inst = p.instructor && p.instructor !== p.title ? ` — <i>${escapeHtml(p.instructor)}</i>` : '';
    const vTxt = vids.length ? ` · <code>${vids.length} videos</code>` : '';
    return `${idx + 1}. <b>${escapeHtml(p.title)}</b>${inst}${vTxt}`;
  });
  return `${header}\n\n${lines.join('\n\n')}\n\n<i>Tap ▶️ to open on YouTube or 📋 to view the episode list:</i>`;
}

export function subjectPlaylistsKeyboard(playlists: StudyPlaylist[], moduleName = 'RS') {
  const mod = (moduleName || 'RS').toUpperCase();
  const rows: Array<Array<{ text: string; url?: string; callback_data?: string }>> = [];
  for (const p of playlists.slice(0, 10)) {
    const vids = parsePlaylistVideosJson(p.videos_json);
    const label = trimBtn(p.title || p.instructor || 'Open Playlist', 26);
    const row: Array<{ text: string; url?: string; callback_data?: string }> = [];
    if (p.url && /^https?:\/\//i.test(p.url)) {
      row.push({ text: `▶️ ${label}`, url: p.url });
    }
    row.push({
      text: vids.length ? `📋 Videos (${vids.length})` : '📋 Info',
      callback_data: `cb:pl:v:${p.id}`,
    });
    rows.push(row);
  }
  rows.push([
    { text: '⬅️ All Subjects', callback_data: `cb:pl:mod:${mod}` },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

export function formatPlaylistVideosCard(playlist: StudyPlaylist, videos: PlaylistVideo[]): string {
  const header = [
    `<b>🎬 ${escapeHtml(playlist.title)}</b>`,
    `<i>${escapeHtml(playlist.subject)}${playlist.instructor ? ` · ${escapeHtml(playlist.instructor)}` : ''} (${videos.length} videos)</i>`,
  ].join('\n');
  if (!videos.length) {
    return `${header}\n\nTap the button below to open this playlist directly on YouTube.`;
  }
  const lines: string[] = [];
  let len = header.length + 20;
  for (let i = 0; i < videos.length; i++) {
    const v = videos[i];
    const titleHtml =
      v.url && /^https?:\/\//i.test(v.url)
        ? `<a href="${escapeAttr(v.url)}">${escapeHtml(v.title)}</a>`
        : escapeHtml(v.title);
    const line = `${i + 1}. ${titleHtml}${v.duration ? ` <code>(${escapeHtml(v.duration)})</code>` : ''}`;
    if (len + line.length + 1 > 3500) {
      lines.push(`<i>…and ${videos.length - i} more on YouTube.</i>`);
      break;
    }
    lines.push(line);
    len += line.length + 1;
  }
  return `${header}\n\n${lines.join('\n')}`;
}

export function playlistVideosKeyboard(playlist: StudyPlaylist) {
  const mod = (playlist.module_name || 'RS').toUpperCase();
  const rows: Array<Array<{ text: string; url?: string; callback_data?: string }>> = [];
  if (playlist.url && /^https?:\/\//i.test(playlist.url)) {
    rows.push([{ text: '▶️ Open Playlist on YouTube', url: playlist.url }]);
  }
  rows.push([
    { text: `⬅️ ${trimBtn(playlist.subject, 20)}`, callback_data: `cb:pl:s:${mod}:${driveSubjectToCode(playlist.subject)}` },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

// ---------- Exams & Study Hub ----------

export function formatStudyHubCard(
  exams: Array<{ title: string; date: string; time: string; daysLeft: number; room: string }>,
  groupNum: number | null
): string {
  const grpBadge = groupNum ? ` · <code>Group ${groupNum}</code>` : '';
  const header = `<b>🎯 Exams &amp; Study Hub</b>${grpBadge}`;
  const examLines = exams.slice(0, 6).map((e) => {
    const when = e.daysLeft === 0 ? 'TODAY' : e.daysLeft === 1 ? 'Tomorrow' : `in ${e.daysLeft}d`;
    const roomBit = e.room ? ` · 📍 ${escapeHtml(e.room)}` : '';
    return `• <b>${escapeHtml(e.title)}</b>\n  <code>${when}</code> · <i>${escapeHtml(e.date)}${e.time ? ` ${escapeHtml(e.time)}` : ''}</i>${roomBit}`;
  });
  return [
    header,
    '',
    ...(examLines.length
      ? [`<b>⏳ Upcoming Exams (${exams.length})</b>`, ...examLines]
      : ['<i>No upcoming exams found on the active timetable right now.</i>']),
    '',
    `<i>Choose an exam view, formative quizzes, or a 1-tap AI study drill below:</i>`,
  ].join('\n');
}

export function studyHubKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '🎯 Exam Schedule', callback_data: 'cb:sched:exams' },
        { text: '📝 Formative Exams', callback_data: 'cb:drv:fm:RS' },
      ],
      [{ text: '⚡ 5-MCQ Subject Drill', callback_data: 'cb:study:drill' }],
      [
        { text: '☀️ Prep Today', callback_data: 'cb:ai:prep:today' },
        { text: '📦 Prep Tomorrow', callback_data: 'cb:ai:prep:tomorrow' },
      ],
      [{ text: '🏠 Home', callback_data: 'cb:home' }],
    ],
  };
}

export function formatStudyDrillCard(): string {
  return [
    `<b>⚡ 5-MCQ Subject Drill</b>`,
    '',
    `Pick an RS / CVS subject below to generate 5 high-yield exam MCQs grounded in your lectures (with an answer key at the bottom):`,
  ].join('\n');
}

export function studyDrillKeyboard() {
  const subjects = ['Anatomy', 'Physiology', 'Pharmacology', 'Pathology', 'Biochemistry', 'Histology', 'Microbiology'];
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < subjects.length; i += 2) {
    rows.push(
      subjects.slice(i, i + 2).map((s) => ({
        text: `${subjectEmoji(s)} ${s}`,
        callback_data: `cb:study:mcq:${driveSubjectToCode(s)}`,
      }))
    );
  }
  rows.push([
    { text: '⬅️ Exams & Study', callback_data: 'cb:study:hub' },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

// ---------- Profile, Memory & Reminders Hub ----------

export function formatStudentLimitsCard(opts: {
  textUsed: number;
  textCap: number;
  voiceUsed: number;
  voiceCap: number;
  freeTextLeft: number;
  freeVoiceLeft: number;
}): string {
  const starterLines: string[] = [];
  if (opts.freeTextLeft > 0 || opts.freeVoiceLeft > 0) {
    starterLines.push(
      '',
      `<b>🎁 Free Starter Messages Remaining</b>`,
      `• Text: <code>${opts.freeTextLeft} / 5</code>`,
      `• Voice: <code>${opts.freeVoiceLeft} / 5</code>`,
      `<i>(Starter messages don't count toward your daily limit!)</i>`
    );
  }
  return [
    `<b>📊 Today's Message Limits</b>`,
    '',
    `• <b>💬 Text messages:</b> <code>${opts.textUsed} / ${opts.textCap}</code>`,
    `• <b>🎤 Voice messages:</b> <code>${opts.voiceUsed} / ${opts.voiceCap}</code>`,
    ...starterLines,
    '',
    `<i>Resets daily at midnight (Cairo time). Buttons &amp; commands (/lectures, /schedule, /playlists, /materials, /search) are always unlimited!</i>`,
  ].join('\n');
}

export function formatProfileHomeCard(opts: {
  firstName: string;
  groupNum: number | null;
  aucDay?: string | null;
  aiModeOn: boolean;
  studentDmsOn?: boolean;
  checkinsOn?: boolean;
  queue: string[];
  tagEnabled: boolean;
  factsCount: number;
  callbacksCount: number;
  jobsCount: number;
  textUsed?: number;
  textCap?: number;
  voiceUsed?: number;
  voiceCap?: number;
  isOwner?: boolean;
  notice?: string;
  streakLine?: string;
}): string {
  const nameTxt = opts.firstName?.trim() ? escapeHtml(opts.firstName.trim()) : '<i>Not set</i>';
  const grpTxt = opts.groupNum
    ? `<code>Group ${opts.groupNum}</code> <i>(Pair ${getGroupPair(opts.groupNum).join(' &amp; ')})</i>`
    : '<i>Not set</i>';
  const aucTxt =
    opts.aucDay === 'Sunday' || opts.aucDay === 'Tuesday'
      ? `<code>${opts.aucDay} · 5:00 PM – 8:00 PM</code>`
      : '<i>Not set</i>';
  const base = [
    `<b>👤 Profile &amp; Settings</b>`,
    ...(opts.notice ? ['', `<blockquote>${escapeHtml(opts.notice)}</blockquote>`] : []),
    '',
    `<b>Name:</b> ${nameTxt}`,
    `<b>Group:</b> ${grpTxt}`,
    `<b>AUC Course:</b> ${aucTxt}`,
    `<b>AI Mode:</b> ${opts.aiModeOn ? '🟢 ON' : '⚪ OFF'} · <b>Daily Check-ins:</b> ${opts.checkinsOn !== false ? '☀️ Active' : '🌙 Paused'}`,
    `<b>Student DMs:</b> ${opts.studentDmsOn ? '💬 ON (can send &amp; receive)' : '🔒 OFF (opt-in)'}`,
    `<b>Today's Messages:</b> 💬 <code>${opts.textUsed ?? 0}/${opts.textCap ?? 20}</code> · 🎤 <code>${opts.voiceUsed ?? 0}/${opts.voiceCap ?? 10}</code>`,
    `<b>Saved Memory:</b> <code>${opts.factsCount}</code> facts · <b>Reminders:</b> <code>${opts.jobsCount}</code>`,
    ...(opts.streakLine ? [`<b>Study Streak:</b> ${opts.streakLine}`] : []),
  ];
  if (opts.isOwner) {
    const queueTxt = opts.queue.length
      ? `${escapeHtml(opts.queue.slice(0, 3).map((id) => friendlyModelName('', id)).join(' → '))}${opts.queue.length > 3 ? ` (+${opts.queue.length - 3})` : ''}`
      : '✨ Auto Mode';
    base.push(`<b>AI Queue:</b> <code>${queueTxt}</code>`, `<b>Reply Footer Tag:</b> ${opts.tagEnabled ? '🟢 ON' : '⚪ OFF'}`);
  }
  return base.join('\n');
}

export function profileHomeKeyboard(aiModeOn = true, isOwner = false, studentDmsOn = false, checkinsOn = true) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    [
      { text: '🧠 My Memory', callback_data: 'cb:prof:mem' },
      { text: '⏰ My Reminders', callback_data: 'cb:prof:jobs' },
    ],
    [
      { text: '👥 Group', callback_data: 'cb:grp:pick' },
      { text: '🎓 AUC Day', callback_data: 'cb:auc:pick' },
    ],
    [
      { text: studentDmsOn ? '💬 Student DMs: ON' : '💬 Student DMs: OFF', callback_data: 'cb:prof:toggle_dms' },
      { text: checkinsOn ? '☀️ Check-ins: ON' : '🌙 Check-ins: Paused', callback_data: 'cb:prof:toggle_checkins' },
    ],
    [
      { text: '📊 My Limits', callback_data: 'cb:limits' },
      { text: aiModeOn ? '🟢 AI: ON' : '⚪ AI: OFF', callback_data: 'cb:ai:toggle:prof' },
    ],
  ];
  if (isOwner) {
    rows.push([{ text: '🧠 AI Model', callback_data: 'cb:model:overview' }]);
  }
  rows.push([
    { text: '🧹 Reset', callback_data: 'cb:prof:rst_ask' },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

export function formatProfileMemoryCard(
  facts: UserFact[],
  callbacks: CallbackItem[],
  notice?: string
): string {
  const header = `<b>🧠 My Saved Memory</b>`;
  const noteBlock = notice ? `\n\n<blockquote>${escapeHtml(notice)}</blockquote>` : '';
  if (!facts.length && !callbacks.length) {
    return `${header}${noteBlock}\n\nBlank slate — no saved memories yet.\n<i>As we chat, I'll automatically remember helpful preferences and remove anything you change or retract.</i>`;
  }
  const lines: string[] = [];
  let len = header.length + noteBlock.length + 20;
  let num = 0;
  for (const f of facts) {
    num++;
    const cat = (f.category || 'note').trim();
    const block = `${num}. <b>[${escapeHtml(cat)}]</b>\n   ${escapeHtml(f.fact)}`;
    if (len + block.length + 2 > 3400) break;
    lines.push(block);
    len += block.length + 2;
  }
  for (const c of callbacks) {
    num++;
    const block = `${num}. <b>[Callback: ${escapeHtml(c.key)}]</b>\n   ${escapeHtml(c.detail)}`;
    if (len + block.length + 2 > 3400) break;
    lines.push(block);
    len += block.length + 2;
  }
  return `${header}${noteBlock}\n\n${lines.join('\n\n')}\n\n<i>Tap any 🗑 button below to delete a memory:</i>`;
}

export function profileMemoryKeyboard(facts: UserFact[], callbacks: CallbackItem[]) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  let idx = 0;
  for (const f of facts.slice(0, 8)) {
    idx++;
    rows.push([{ text: `🗑 #${idx}: ${trimBtn(f.fact, 30)}`, callback_data: `cb:prof:df:${f.id}` }]);
  }
  for (const c of callbacks.slice(0, Math.max(0, 10 - rows.length))) {
    idx++;
    rows.push([{ text: `🗑 #${idx}: ${trimBtn(c.detail || c.key, 30)}`, callback_data: `cb:prof:dc:${c.id}` }]);
  }
  if (facts.length + callbacks.length > 0) {
    rows.push([{ text: '🧹 Clear All Memory', callback_data: 'cb:prof:cm' }]);
  }
  rows.push([
    { text: '⬅️ Profile', callback_data: 'cb:prof:home' },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

export function profileSubKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '⬅️ Profile', callback_data: 'cb:prof:home' },
        { text: '🏠 Home', callback_data: 'cb:home' },
      ],
    ],
  };
}

function formatCronHuman(cron: string): string {
  const parts = String(cron || '').trim().split(/\s+/);
  if (parts.length !== 5) return cron;
  const [minRaw, hrRaw, dom, mon, dowRaw] = parts;
  const min = /^\d+$/.test(minRaw) ? Number(minRaw) : null;
  const hr = /^\d+$/.test(hrRaw) ? Number(hrRaw) : null;
  const timeStr =
    min !== null && hr !== null
      ? (() => {
          const ap = hr >= 12 ? 'PM' : 'AM';
          const h12 = hr % 12 || 12;
          return `${h12}:${String(min).padStart(2, '0')} ${ap}`;
        })()
      : `${hrRaw}:${minRaw}`;
  if (dom === '*' && mon === '*') {
    if (dowRaw === '*') return `Daily · ${timeStr}`;
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const days = dowRaw
      .split(',')
      .map((d) => (/^\d$/.test(d.trim()) ? dayNames[Number(d.trim()) % 7] : d.trim()))
      .filter(Boolean)
      .join(', ');
    if (days) return `Every ${days} · ${timeStr}`;
  }
  return cron;
}

function extractJobPreview(payloadJson: string, fallbackName: string): string {
  try {
    const p = JSON.parse(payloadJson || '{}') as Record<string, unknown>;
    const msgs = Array.isArray(p.messages) ? p.messages : [];
    const raw =
      (typeof p.message === 'string' && p.message) ||
      (typeof msgs[0] === 'string' && msgs[0]) ||
      (typeof p.prompt === 'string' && p.prompt) ||
      (typeof p.text === 'string' && p.text) ||
      '';
    const hasMedia = Boolean(p.media_file_id || p.attach_last_media);
    const cleaned = String(raw || '')
      .replace(/[*_`~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned && cleaned.toLowerCase() !== String(fallbackName || '').trim().toLowerCase()) {
      const clipped = cleaned.length > 95 ? `${cleaned.slice(0, 92)}...` : cleaned;
      return hasMedia ? `📎 ${clipped}` : clipped;
    }
    if (hasMedia) return '📎 Includes attached media';
  } catch {
    // ignore malformed payload
  }
  return '';
}

export function formatProfileJobsCard(jobs: ScheduledJob[], notice?: string): string {
  const header = `<b>⏰ Active Reminders</b> <i>(${jobs.length})</i>`;
  const noteBlock = notice ? `\n\n<blockquote>${escapeHtml(notice)}</blockquote>` : '';
  if (!jobs.length) {
    return `${header}${noteBlock}\n\nNo active reminders right now.\n<i>Ask me in chat anytime to remind you before a class, quiz, or task.</i>`;
  }
  const fmtWhen = (j: ScheduledJob) => {
    if (j.cron_expr) return formatCronHuman(j.cron_expr);
    if (j.run_at) {
      try {
        return new Date(j.run_at).toLocaleString('en-US', {
          timeZone: 'Africa/Cairo',
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        });
      } catch {
        return new Date(j.run_at).toLocaleString('en-US');
      }
    }
    return 'Scheduled';
  };
  const blocks: string[] = [];
  let len = header.length + noteBlock.length + 20;
  jobs.forEach((j, idx) => {
    const title = escapeHtml((j.name || 'Reminder').trim());
    const when = escapeHtml(fmtWhen(j));
    const kindTag = j.cron_expr ? 'Recurring' : 'One-time';
    const preview = extractJobPreview(j.payload_json, j.name);
    const itemLines = [`<b>${idx + 1}. ${title}</b>`, `🕒 <code>${when}</code> · <i>${kindTag}</i>`];
    if (preview) {
      itemLines.push(`💬 <i>${escapeHtml(preview)}</i>`);
    }
    const blk = itemLines.join('\n');
    if (len + blk.length + 2 <= 3600) {
      blocks.push(blk);
      len += blk.length + 2;
    }
  });
  return `${header}${noteBlock}\n\n${blocks.join('\n\n')}`;
}

export function profileJobsKeyboard(jobs: ScheduledJob[]) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (const j of jobs.slice(0, 10)) {
    if (j.id && j.id.length <= 48) {
      rows.push([{ text: `🗑 Cancel: ${trimBtn(j.name, 26)}`, callback_data: `cb:prof:dj:${j.id}` }]);
    }
  }
  rows.push([
    { text: '⬅️ Profile', callback_data: 'cb:prof:home' },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

export function formatProfileResetConfirmCard(): string {
  return [
    `<b>⚠️ Reset Personal Data?</b>`,
    '',
    `This clears your saved memory facts, chat history, and active reminders.`,
    `<i>Your student group and AI model queue will stay intact.</i>`,
  ].join('\n');
}

export function profileResetConfirmKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '⚠️ Yes, Wipe Everything', callback_data: 'cb:prof:rst_yes' },
        { text: '❌ Cancel', callback_data: 'cb:prof:home' },
      ],
    ],
  };
}

// ---------- AI Mode Toggle Cards ----------

export function formatAiModeWelcomeCard(firstName: string): string {
  const hi = firstName?.trim() ? `Hey <b>${escapeHtml(firstName.trim())}</b>` : 'Hey there';
  return [
    `<b>✨ AI Mode is now ON</b>`,
    '',
    `${hi} — you can now chat with me directly in English, Arabic, or Franco. Here is what I can help you with:`,
    '',
    `• <b>Lectures &amp; Study</b> — Pull RS PDFs in chat, search topics, and jump into /streak quizzes`,
    `• <b>Schedule &amp; Rooms</b> — Ask what classes or rooms you have on any day for your group`,
    `• <b>Videos &amp; Web Search</b> — Find matching YouTube lectures or search the live web`,
    `• <b>Voice, Photos &amp; PDFs</b> — Send voice notes, slide photos, or PDFs (up to 4 MB), or get short voice replies`,
    `• <b>Reminders</b> — Ask me to remind you before classes or exams`,
    '',
    `<i>Send any message to start, or tap below anytime to turn AI Mode off.</i>`,
  ].join('\n');
}

export function aiModeWelcomeKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '🔇 Turn AI Off', callback_data: 'cb:ai:off' },
        { text: '🏠 Home', callback_data: 'cb:home' },
      ],
    ],
  };
}

export function formatAiModeOffCard(): string {
  return [
    `<b>🔇 AI Mode is OFF</b>`,
    '',
    `I will not respond to regular chat messages while AI Mode is off. All button menus still work anytime.`,
  ].join('\n');
}

export function aiModeOffKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '🟢 Turn AI On', callback_data: 'cb:ai:on' },
        { text: '🏠 Home', callback_data: 'cb:home' },
      ],
    ],
  };
}

// ---------- Other Materials & Extra RS Companion Hub ----------

const MATERIAL_CATEGORY_LABELS: Record<string, string> = {
  nagi: '📘 Dr. Nagi Notes & MCQs',
  qbanks: '📝 Question Banks & Guides',
  practical_extra: '🧪 RS Practical Guides (Extra)',
  anki: '🃏 Anki & Flashcards (Extra)',
  pdfs: '📚 Free Subject PDFs',
  telegram: '📢 Telegram Channels',
};

export function materialCategoryLabel(category: string): string {
  return MATERIAL_CATEGORY_LABELS[category] || category;
}

export function formatMaterialsHubCard(
  categories: Array<{ category: string; count: number }>
): string {
  const total = categories.reduce((acc, c) => acc + Number(c.count || 0), 0);
  return [
    `<b>📦 Other Materials &amp; Extra RS</b> <i>(${total} resources)</i>`,
    '',
    `Browse Dr. Nagi transcripts, question banks, Anki decks, practical guides, free PDFs, and Telegram channels:`,
    `<i>Note: Items marked <code>[ASU Extra]</code> are companion resources from ASU Med — always check official NASU slides for exam scope.</i>`,
  ].join('\n');
}

export function materialsHubKeyboard(
  categories: Array<{ category: string; count: number }>
) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = categories.map((c) => [
    {
      text: `${materialCategoryLabel(c.category)} (${c.count})`,
      callback_data: `cb:mat:cat:${c.category}:0`,
    },
  ]);
  rows.push([{ text: '🏠 Home', callback_data: 'cb:home' }]);
  return { inline_keyboard: rows };
}

export function formatMaterialsCategoryCard(
  category: string,
  items: ExtraMaterialRecord[],
  page = 0,
  pageSize = 10
): string {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const start = safePage * pageSize;
  const slice = items.slice(start, start + pageSize);

  const header = `<b>${escapeHtml(materialCategoryLabel(category))}</b> <i>(${items.length} · Page ${safePage + 1}/${totalPages})</i>`;
  if (!slice.length) {
    return `${header}\n\nNo materials found in this category yet.`;
  }

  const lines = slice.map((item, idx) => {
    const num = start + idx + 1;
    const tagBit = item.source_tag ? ` <code>[${escapeHtml(item.source_tag)}]</code>` : '';
    const descBit =
      item.description && !item.description.startsWith('ASU Med Companion')
        ? `\n   <i>${escapeHtml(item.description)}</i>`
        : '';
    return `${num}. <a href="${escapeAttr(item.url)}">${escapeHtml(item.title)}</a>${tagBit}${descBit}`;
  });

  return `${header}\n\n${lines.join('\n')}`;
}

export function materialsCategoryKeyboard(
  category: string,
  items: ExtraMaterialRecord[],
  page = 0,
  pageSize = 10
) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  if (totalPages > 1) {
    const nav: Array<{ text: string; callback_data: string }> = [];
    if (safePage > 0) nav.push({ text: '⬅️ Prev', callback_data: `cb:mat:cat:${category}:${safePage - 1}` });
    if (safePage < totalPages - 1) nav.push({ text: 'Next ➡️', callback_data: `cb:mat:cat:${category}:${safePage + 1}` });
    if (nav.length) rows.push(nav);
  }
  rows.push([
    { text: '⬅️ All Materials', callback_data: 'cb:mat:hub' },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

// ---------- Global Search Views ----------

export function formatSearchPromptCard(): string {
  return [
    `<b>🔍 Search NASU AI</b>`,
    '',
    `Send a keyword to search across <b>all lectures, YouTube videos, playlists, and extra materials</b> (e.g. <code>asthma</code>, <code>larynx</code>, <code>nagi</code>, <code>surfactant</code>, or use <code>/search asthma</code>):`,
  ].join('\n');
}

export function searchPromptKeyboard() {
  return {
    inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'cb:cancel_input' }]],
  };
}

export function formatGlobalSearchCard(query: string, res: GlobalSearchResult): string {
  const slides = res.slides || [];
  const total = res.files.length + slides.length + res.videos.length + res.playlists.length + res.materials.length;
  const header = `<b>🔍 Search Results:</b> <code>${escapeHtml(query)}</code> <i>(${total} shown)</i>`;
  if (!total) {
    return `${header}\n\nNo matches found. Try a shorter keyword (e.g. <code>asthma</code>, <code>pleura</code>, <code>pneumonia</code>).`;
  }

  const sections: string[] = [header];

  if (res.files.length) {
    sections.push(
      `\n<b>📄 Lectures &amp; Slides (${res.files.length})</b>\n` +
        res.files
          .map((f, i) => {
            const titlePart =
              f.drive_url && /^https?:\/\//i.test(f.drive_url)
                ? `<a href="${escapeAttr(f.drive_url)}">${escapeHtml(f.title)}</a>`
                : `<b>${escapeHtml(f.title)}</b>`;
            return `${i + 1}. ${titlePart} <i>(${escapeHtml(f.module_code)}${f.week_num > 0 ? ` W${f.week_num}` : ''} · ${escapeHtml(f.subject)})</i>`;
          })
          .join('\n')
    );
  }

  if (slides.length) {
    sections.push(
      `\n<b>🔎 Inside Lecture Slides (${slides.length})</b>\n` +
        slides
          .map(
            (s, i) =>
              `${i + 1}. <b>${escapeHtml(s.title)}</b> <i>(${escapeHtml(s.subject)})</i>\n` +
              `<blockquote>${escapeHtml(s.snippet)}</blockquote>`
          )
          .join('\n\n')
    );
  }

  if (res.videos.length) {
    sections.push(
      `\n<b>🎬 Lecture Videos (${res.videos.length})</b>\n` +
        res.videos
          .map(
            (v, i) =>
              `${i + 1}. <a href="${escapeAttr(v.video_url)}">${escapeHtml(v.video_title)}</a> <i>(${escapeHtml(v.lecture_title)})</i>`
          )
          .join('\n')
    );
  }

  if (res.playlists.length) {
    sections.push(
      `\n<b>🎥 Playlists (${res.playlists.length})</b>\n` +
        res.playlists
          .map((p, i) => `${i + 1}. <a href="${escapeAttr(p.url)}">${escapeHtml(p.title)}</a> <i>(${escapeHtml(p.subject)})</i>`)
          .join('\n')
    );
  }

  if (res.materials.length) {
    sections.push(
      `\n<b>📦 Extra Materials (${res.materials.length})</b>\n` +
        res.materials
          .map((m, i) => `${i + 1}. <a href="${escapeAttr(m.url)}">${escapeHtml(m.title)}</a> <code>[${escapeHtml(m.source_tag)}]</code>`)
          .join('\n')
    );
  }

  return sections.join('\n');
}

export function globalSearchKeyboard(res: GlobalSearchResult) {
  const rows: Array<Array<{ text: string; url?: string; callback_data?: string }>> = [];
  const seenPdfIds = new Set<number>();
  for (const f of res.files.slice(0, 4)) {
    seenPdfIds.add(f.id);
    rows.push([{ text: `📄 ${trimBtn(f.title, 36)}`, callback_data: `cb:drv:f:${f.id}` }]);
  }
  let addedSlidePdfs = 0;
  for (const s of res.slides || []) {
    if (addedSlidePdfs >= 3) break;
    if (s.drive_file_id && !seenPdfIds.has(s.drive_file_id)) {
      seenPdfIds.add(s.drive_file_id);
      addedSlidePdfs++;
      rows.push([{ text: `📥 PDF: ${trimBtn(s.title, 34)}`, callback_data: `cb:drv:pdf:${s.drive_file_id}` }]);
    }
  }
  for (const v of res.videos.slice(0, 2)) {
    if (v.video_url && /^https?:\/\//i.test(v.video_url)) {
      rows.push([{ text: `▶️ ${trimBtn(v.video_title, 36)}`, url: v.video_url }]);
    }
  }
  rows.push([
    { text: '🔍 Search Again', callback_data: 'cb:search:prompt' },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

// ---------- Feedback / Contribute Views ----------

export function formatFeedbackPromptCard(): string {
  return [
    `<b>💬 Feedback / Submit a Link</b>`,
    '',
    `Send your message, missing video/file link, or issue below and it will be forwarded straight to the admin (or use <code>/feedback your message</code>):`,
  ].join('\n');
}

export function feedbackPromptKeyboard() {
  return {
    inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'cb:cancel_input' }]],
  };
}

export function formatFeedbackSentCard(): string {
  return [
    `<b>✅ Feedback Sent</b>`,
    '',
    `Thank you! Your message has been forwarded to the admin.`,
  ].join('\n');
}

export function formatAdminFeedbackCard(
  senderName: string,
  username: string,
  chatJid: string,
  groupNum: number | null,
  text: string
): string {
  const userTag = username ? `@${username}` : 'no username';
  const grpTag = groupNum ? `Group ${groupNum}` : 'No group';
  return [
    `<b>📩 New Student Feedback</b>`,
    `<b>From:</b> ${escapeHtml(senderName || 'Student')} (${escapeHtml(userTag)}) · <code>${escapeHtml(chatJid)}</code> · <code>${grpTag}</code>`,
    '',
    `<blockquote>${escapeHtml(text)}</blockquote>`,
  ].join('\n');
}
