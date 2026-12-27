import type { McqBankRecord, UserGamificationRecord } from './db.js';
import { escapeHtml } from './format.js';

export interface DailyMcqItem {
  id: string;
  subject: string;
  weekNum: number;
  lectureTitle: string;
  driveFileId: number;
  question: string;
  options: string[];
  correctIdx: number;
  explanation: string;
}

export type QuizMode = 'daily' | 'weak' | 'blitz' | 'boss' | 'lec';

// Minimal fallback slice for offline unit checks / DB fallback; primary MCQs live in D1 mcq_bank.
export const RS_DAILY_MCQS: DailyMcqItem[] = [
  {
    id: 'ana_w11_nose_1',
    subject: 'Anatomy',
    weekNum: 11,
    lectureTitle: '1 - Nose and paranasal sinuses',
    driveFileId: 314,
    question:
      'Which paranasal sinus drains into the middle meatus via the hiatus semilunaris and has its ostium high on its medial wall, predisposing to sinusitis?',
    options: ['Sphenoid sinus', 'Maxillary sinus', 'Posterior ethmoidal air cells', 'Nasolacrimal duct', 'Frontal sinus'],
    correctIdx: 1,
    explanation:
      'The maxillary sinus ostium opens high near the roof of its medial wall into the hiatus semilunaris, making gravity drainage poor.',
  },
  {
    id: 'ana_w12_larynx_1',
    subject: 'Anatomy',
    weekNum: 12,
    lectureTitle: 'NASU - Anatomy of the Larynx',
    driveFileId: 483,
    question: 'Which single intrinsic muscle of the larynx is the primary abductor of the vocal cords and is innervated by the recurrent laryngeal nerve?',
    options: ['Lateral cricoarytenoid', 'Posterior cricoarytenoid', 'Cricothyroid', 'Thyroarytenoid', 'Transverse arytenoid'],
    correctIdx: 1,
    explanation: 'Posterior cricoarytenoid is the only abductor that opens the rima glottidis.',
  },
  {
    id: 'phy_w12_hb_1',
    subject: 'Physiology',
    weekNum: 12,
    lectureTitle: '9 - Oxygen - Hemoglobin dissociation curve',
    driveFileId: 4085,
    question: 'Which factors shift the oxygen-hemoglobin dissociation curve to the RIGHT (higher P50, enhanced O2 unloading in tissues)?',
    options: [
      'Low CO2, high pH, low temperature',
      'High CO2, low pH (acidosis), high 2,3-BPG, elevated temperature',
      'Fetal hemoglobin (HbF) and carbon monoxide',
      'Methemoglobinemia and hypothermia',
      'Low 2,3-BPG in stored bank blood',
    ],
    correctIdx: 1,
    explanation: 'Increased CO2, low pH (acidosis), 2,3-BPG, exercise, and temperature increase O2 unloading to tissues.',
  },
  {
    id: 'mic_w12_urti_1',
    subject: 'Microbiology',
    weekNum: 12,
    lectureTitle: 'URTIs 1',
    driveFileId: 1760,
    question:
      'A patient presents with severe membranous pharyngitis bleeding on scraping and cervical lymphadenopathy caused by exotoxin inhibiting EF-2. Which organism is it?',
    options: ['Streptococcus pyogenes', 'Corynebacterium diphtheriae', 'Bordetella pertussis', 'Haemophilus influenzae', 'Arcanobacterium haemolyticum'],
    correctIdx: 1,
    explanation: 'Corynebacterium diphtheriae releases diphtheria toxin, which inhibits Elongation Factor-2 (EF-2) to halt protein synthesis.',
  },
];

export function mcqRowToItem(r: McqBankRecord): DailyMcqItem {
  const opts = [r.opt_a, r.opt_b, r.opt_c, r.opt_d];
  if (r.opt_e && r.opt_e.trim()) opts.push(r.opt_e.trim());
  const corr = Math.min(opts.length - 1, Math.max(0, Number(r.correct_idx || 0)));
  return {
    id: r.id,
    subject: r.subject,
    weekNum: Number(r.week_num || 11),
    lectureTitle: r.lecture_title,
    driveFileId: Number(r.drive_file_id || 0),
    question: r.question,
    options: opts,
    correctIdx: corr,
    explanation: r.explanation,
  };
}

export function getMcqById(id: string): DailyMcqItem | undefined {
  return RS_DAILY_MCQS.find((q) => q.id === id);
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

export function getShuffledMcq(q: DailyMcqItem, seedStr: string): DailyMcqItem {
  let state = hashSeed(seedStr);
  const nextRand = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = q.options.map((_, idx) => idx);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  const newOptions = order.map((idx) => q.options[idx]);
  const newCorrectIdx = Math.max(0, order.indexOf(q.correctIdx));
  return {
    ...q,
    options: newOptions,
    correctIdx: newCorrectIdx,
  };
}

export function pickDailyQuizQuestions(dayKey: string, chatJid: string): DailyMcqItem[] {
  const seedStr = `${dayKey}::${chatJid}`;
  let seed = 17;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 33 + seedStr.charCodeAt(i)) >>> 0;
  }
  const n = RS_DAILY_MCQS.length;
  const picks: DailyMcqItem[] = [];
  for (let k = 0; k < Math.min(3, n); k++) {
    const q = RS_DAILY_MCQS[(seed + k) % n];
    picks.push(getShuffledMcq(q, `${seedStr}::${q.id}`));
  }
  return picks;
}

export function computeUserMilestones(opts: {
  currentStreak: number;
  bestStreak: number;
  totalAnswered: number;
  studiedCount: number;
  pendingMistakes: number;
}): { badges: string[]; nextGoal: string } {
  const { currentStreak, bestStreak, totalAnswered, studiedCount, pendingMistakes } = opts;
  const badges: string[] = [];
  if (totalAnswered >= 3) badges.push('⚡ Starter');
  if (bestStreak >= 3) badges.push('🔥 3-Day Streak');
  if (bestStreak >= 7) badges.push('🏆 7-Day Streak');
  if (studiedCount >= 5) badges.push('📚 5 Lectures');
  if (studiedCount >= 15) badges.push('🎓 15 Lectures');
  if (totalAnswered >= 3 && pendingMistakes === 0) badges.push('🎯 Zero Weak Spots');

  let nextGoal = 'Keep your daily streak going.';
  if (totalAnswered < 3) {
    nextGoal = `Next: answer ${3 - totalAnswered} more question(s).`;
  } else if (bestStreak < 3) {
    const left = Math.max(1, 3 - currentStreak);
    nextGoal = `Next: ${left} more ${left === 1 ? 'day' : 'days'} for a 3-day streak.`;
  } else if (studiedCount < 5) {
    nextGoal = `Next: mark ${5 - studiedCount} more lecture(s) studied.`;
  } else if (pendingMistakes > 0) {
    nextGoal = `Next: clear ${pendingMistakes} weak spot(s).`;
  }
  return { badges, nextGoal };
}

export function formatHabitHubCard(opts: {
  firstName: string;
  gam: UserGamificationRecord;
  dueSrsCount: number;
  studiedCount: number;
  todayKey: string;
}): string {
  const { firstName, gam, dueSrsCount, studiedCount, todayKey } = opts;
  const name = (firstName || '').trim().split(/\s+/)[0] || '';
  const mask = gam.daily_quests_day === todayKey ? gam.daily_quests_mask : 0;
  const r1 = (mask & 1) !== 0 ? '✅' : '⬜';
  const r2 = (mask & 2) !== 0 ? '✅' : '⬜';
  const r3 = (mask & 4) !== 0 ? '✅' : '⬜';
  const accPct = gam.total_answered > 0 ? Math.round((gam.total_correct / gam.total_answered) * 100) : 0;

  const shieldBanner = gam.shieldJustSaved
    ? `🛡 <b>Streak Saved</b> — Your Freeze Shield protected yesterday's streak.\n`
    : '';
  const streakTxt =
    gam.current_streak > 0
      ? `${gam.current_streak} day${gam.current_streak === 1 ? '' : 's'}${gam.last_completed_day === todayKey ? ' · ✅ done today' : ' · due today'}`
      : '0 days (start today)';

  return [
    `<b>🔥 Study Streak</b>${name ? ` · ${escapeHtml(name)}` : ''}`,
    shieldBanner,
    '',
    `🔥 <b>Streak:</b> <code>${streakTxt}</code>`,
    `❄️ <b>Freeze Shields:</b> <code>${gam.freeze_shields}</code>`,
    ...(gam.total_answered > 0 ? [`🎯 <b>Accuracy:</b> <code>${accPct}%</code>`] : []),
    ...(studiedCount > 0 ? [`📚 <b>Lectures Studied:</b> <code>${studiedCount}</code>`] : []),
    '',
    `<b>Today's Steps</b>`,
    '',
    `${r1} Finish today's quick quiz (3 Qs)`,
    `${r2} Mark a lecture studied or answer tonight's question`,
    `${r3} Practice a weak spot or topic`,
    '',
    dueSrsCount > 0
      ? `<i>Start with "Daily Quiz", or clear ${dueSrsCount} weak question(s) below:</i>`
      : `<i>Tap "Daily Quiz" below to begin (3 short questions):</i>`,
  ]
    .filter((l, i, arr) => l !== '' || (i > 0 && arr[i - 1] !== ''))
    .join('\n')
    .trim();
}

export function habitHubKeyboard(opts: {
  dailyDone: boolean;
  canOpenChest: boolean;
  dueSrsCount: number;
  currentWeekNum?: number;
}) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    [
      {
        text: opts.dailyDone ? '⚡ Extra Quiz (3 Qs)' : '🔥 Daily Quiz (3 Qs)',
        callback_data: 'cb:hab:daily',
      },
    ],
    [
      {
        text: opts.dueSrsCount > 0 ? `🎯 Weak Spots (${opts.dueSrsCount})` : '🎯 Weak Spots',
        callback_data: 'cb:hab:weak',
      },
      { text: '⚡ Pick a Topic', callback_data: 'cb:hab:blitz' },
    ],
    [
      { text: `📝 Week ${opts.currentWeekNum || 15} Quiz`, callback_data: 'cb:hab:boss' },
      { text: '🏠 Home', callback_data: 'cb:home' },
    ],
  ];
  if (opts.canOpenChest) {
    rows.splice(rows.length - 1, 0, [{ text: '🎁 Daily Bonus', callback_data: 'cb:hab:chest' }]);
  }
  return { inline_keyboard: rows };
}

export function formatBlitzPickerCard(currentWeekNum = 15): string {
  return [
    `<b>⚡ Pick a Topic or Week (5 Qs)</b>`,
    '',
    `Current week is marked with ⭐ <b>W${currentWeekNum}</b>.`,
    '',
    `Tap a week or subject below:`,
  ].join('\n');
}

export function blitzPickerKeyboard(currentWeekNum = 15) {
  return {
    inline_keyboard: [
      [11, 12, 13, 14, 15].map((w) => ({
        text: w === currentWeekNum ? `⭐ W${w}` : `W${w}`,
        callback_data: `cb:hab:bw:${w}`,
      })),
      [
        { text: '🦴 Anatomy', callback_data: 'cb:hab:bs:Anatomy' },
        { text: '🫀 Physiology', callback_data: 'cb:hab:bs:Physiology' },
      ],
      [
        { text: '🔬 Histology', callback_data: 'cb:hab:bs:Histology' },
        { text: '🧬 Biochem', callback_data: 'cb:hab:bs:Biochemistry' },
      ],
      [
        { text: '🦠 Micro', callback_data: 'cb:hab:bs:Microbiology' },
        { text: '🩺 Pathology', callback_data: 'cb:hab:bs:Pathology' },
      ],
      [
        { text: '💊 Pharmacology', callback_data: 'cb:hab:bs:Pharmacology' },
        { text: '🧫 Embryology', callback_data: 'cb:hab:bs:Embryology' },
      ],
      [
        { text: '🪱 Parasitology', callback_data: 'cb:hab:bs:Parasitology' },
        { text: '🩻 Radiology', callback_data: 'cb:hab:bs:Radiology' },
      ],
      [
        { text: '⬅️ Back', callback_data: 'cb:hab:hub' },
        { text: '🏠 Home', callback_data: 'cb:home' },
      ],
    ],
  };
}

const MCQ_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

export function formatQuizQuestionCard(opts: {
  q: DailyMcqItem;
  index: number;
  total: number;
  modeLabel: string;
  streakCount: number;
}): string {
  const { q, index, total, modeLabel, streakCount } = opts;
  const headerStreak = streakCount > 0 ? ` · 🔥 ${streakCount}d` : '';
  const sourceLine = `📖 <i>W${q.weekNum} ${escapeHtml(q.subject)} — ${escapeHtml(q.lectureTitle)}</i>`;
  const optLines = q.options.flatMap((o, idx) =>
    idx < q.options.length - 1
      ? [`<b>${MCQ_LETTERS[idx] || idx + 1}.</b> ${escapeHtml(o)}`, '']
      : [`<b>${MCQ_LETTERS[idx] || idx + 1}.</b> ${escapeHtml(o)}`]
  );
  return [
    `<b>${escapeHtml(modeLabel)}</b> · Q${index + 1}/${total}${headerStreak}`,
    '',
    sourceLine,
    '',
    `<b>${escapeHtml(q.question)}</b>`,
    '',
    ...optLines,
  ].join('\n');
}

export function quizQuestionKeyboard(index: number, mode: QuizMode, optionCount = 5) {
  const count = Math.min(5, Math.max(4, optionCount));
  return {
    inline_keyboard: [
      MCQ_LETTERS.slice(0, count).map((ltr, i) => ({
        text: ltr,
        callback_data: `cb:hab:ans:${mode}:${index}:${i}`,
      })),
      [{ text: '🏠 Home', callback_data: 'cb:home' }],
    ],
  };
}

export function formatQuizAnswerFeedbackCard(opts: {
  q: DailyMcqItem;
  chosenIdx: number;
  index: number;
  total: number;
  score: number;
  modeLabel: string;
  streakCount?: number;
  streakCredited?: boolean;
  shieldEarned?: boolean;
}): string {
  const { q, chosenIdx, index, total, score, modeLabel, streakCount, streakCredited, shieldEarned } = opts;
  const isCorrect = chosenIdx === q.correctIdx;
  const statusLine = isCorrect
    ? `✅ <b>Correct! (${MCQ_LETTERS[chosenIdx] || '?'})</b>`
    : `❌ <b>Wrong (${MCQ_LETTERS[chosenIdx] || '?'}) — Correct is ${MCQ_LETTERS[q.correctIdx] || '?'}</b>\n\n<b>Answer:</b> ${escapeHtml(q.options[q.correctIdx] || '')}`;
  const streakLine =
    streakCredited && streakCount && streakCount > 0
      ? `\n🔥 <b>Streak updated:</b> <code>${streakCount}d</code>${shieldEarned ? ' · ❄️ +1 Freeze Shield!' : ''}`
      : '';

  return [
    `<b>${escapeHtml(modeLabel)}</b> · Q${index + 1}/${total} · Score: ${score}/${index + 1}`,
    '',
    statusLine,
    '',
    `<blockquote>${escapeHtml(q.explanation)}</blockquote>`,
    ...(streakLine ? [streakLine] : []),
    '',
    `📖 <i>W${q.weekNum} ${escapeHtml(q.subject)} — ${escapeHtml(q.lectureTitle)}</i>`,
  ].join('\n');
}

export function quizAnswerFeedbackKeyboard(
  q: DailyMcqItem,
  index: number,
  total: number,
  mode: QuizMode,
  canOpenChest = false
) {
  const hasMore = index + 1 < total;
  const firstRow: Array<{ text: string; callback_data: string }> = [
    {
      text: hasMore ? `➡️ Next (${index + 2}/${total})` : '📊 Summary',
      callback_data: hasMore ? `cb:hab:next:${mode}:${index + 1}` : `cb:hab:done:${mode}`,
    },
  ];
  if (!hasMore && canOpenChest) {
    firstRow.push({ text: '🎁 Daily Bonus', callback_data: 'cb:hab:chest' });
  }
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    firstRow,
    [{ text: '👀 View Question Again', callback_data: `cb:hab:review:${mode}:${index}` }],
  ];
  if (q.driveFileId > 0) {
    rows.push([{ text: `📥 Lecture PDF (${q.subject})`, callback_data: `cb:drv:pdf:${q.driveFileId}` }]);
  }
  rows.push([{ text: '🏠 Home', callback_data: 'cb:home' }]);
  return { inline_keyboard: rows };
}

export function formatQuizReviewCard(opts: {
  q: DailyMcqItem;
  chosenIdx: number;
  index: number;
  total: number;
  modeLabel: string;
}): string {
  const { q, chosenIdx, index, total, modeLabel } = opts;
  const optLines = q.options.flatMap((opt, idx) => {
    const isCorrect = idx === q.correctIdx;
    const isPicked = idx === chosenIdx;
    const icon = isCorrect ? '✅' : isPicked ? '❌' : '▫️';
    const note = isPicked ? ' <i>(Your pick)</i>' : '';
    const line = `${icon} <b>${MCQ_LETTERS[idx] || idx + 1}.</b> ${escapeHtml(opt)}${note}`;
    return idx < q.options.length - 1 ? [line, ''] : [line];
  });
  return [
    `<b>${escapeHtml(modeLabel)}</b> · Q${index + 1}/${total} (Review)`,
    '',
    `📖 <i>W${q.weekNum} ${escapeHtml(q.subject)} — ${escapeHtml(q.lectureTitle)}</i>`,
    '',
    `<b>${escapeHtml(q.question)}</b>`,
    '',
    ...optLines,
  ].join('\n');
}

export function quizReviewKeyboard(index: number, total: number, mode: QuizMode) {
  const hasMore = index + 1 < total;
  return {
    inline_keyboard: [
      [{ text: '↩️ Back to Explanation', callback_data: `cb:hab:fb:${mode}:${index}` }],
      [
        {
          text: hasMore ? `➡️ Next (${index + 2}/${total})` : '📊 Summary',
          callback_data: hasMore ? `cb:hab:next:${mode}:${index + 1}` : `cb:hab:done:${mode}`,
        },
      ],
      [{ text: '🏠 Home', callback_data: 'cb:home' }],
    ],
  };
}

export function formatDailyCompleteCard(opts: {
  mode: QuizMode;
  score: number;
  total: number;
  streak: number;
  bestStreak: number;
  weakCount: number;
  shields?: number;
  shieldEarned?: boolean;
  canOpenChest?: boolean;
}): string {
  const { mode, score, total, streak, bestStreak, weakCount, shields, shieldEarned, canOpenChest } = opts;
  const titles: Record<QuizMode, string> = {
    daily: score === total && total >= 3 ? '🏆 Perfect 3/3!' : '🔥 Daily Quiz Complete',
    weak: '🎯 Weak Spots Done',
    blitz: '⚡ Topic Quiz Complete',
    boss: '📝 Weekly Quiz Complete',
    lec: '📖 Lecture Quiz Complete',
  };

  return [
    `<b>${titles[mode] || '🔥 Quiz Complete'}</b>`,
    ...(shieldEarned ? ['', `❄️ <b>+1 Freeze Shield Earned</b>`] : []),
    '',
    `📊 <b>Score:</b> <code>${score}/${total}</code>`,
    '',
    `🔥 <b>Streak:</b> <code>${streak}d</code> (Best ${bestStreak}d)`,
    `❄️ <b>Freeze Shields:</b> <code>${shields ?? 1}</code>`,
    ...(weakCount > 0 ? ['', `🎯 <b>Weak Spots Left:</b> <code>${weakCount}</code>`] : []),
    '',
    canOpenChest
      ? `🎁 <i>You unlocked today's Daily Bonus below.</i>`
      : weakCount > 0
        ? `<i>Tap "Weak Spots" below anytime to practice missed questions.</i>`
        : `<i>Come back tomorrow to keep your streak going.</i>`,
  ].join('\n');
}

export function dailyCompleteKeyboard(weakCount: number, canOpenChest = false) {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  if (canOpenChest) {
    rows.push([{ text: '🎁 Daily Bonus', callback_data: 'cb:hab:chest' }]);
  }
  const secondRow: Array<{ text: string; callback_data: string }> = [
    { text: '🔄 Play Again', callback_data: 'cb:hab:daily' },
  ];
  if (weakCount > 0) {
    secondRow.push({ text: `🎯 Weak Spots (${weakCount})`, callback_data: 'cb:hab:weak' });
  } else {
    secondRow.push({ text: '⚡ Pick a Topic', callback_data: 'cb:hab:blitz' });
  }
  rows.push(secondRow);
  rows.push([
    { text: '🔥 Study Streak', callback_data: 'cb:hab:hub' },
    { text: '🏠 Home', callback_data: 'cb:home' },
  ]);
  return { inline_keyboard: rows };
}

// ---------- Normal 5-Option Evening Question ----------
export function formatEveningMcqCard(q: DailyMcqItem): string {
  const optLines = q.options.flatMap((o, idx) =>
    idx < q.options.length - 1
      ? [`<b>${MCQ_LETTERS[idx] || idx + 1}.</b> ${escapeHtml(o)}`, '']
      : [`<b>${MCQ_LETTERS[idx] || idx + 1}.</b> ${escapeHtml(o)}`]
  );
  return [
    `<b>🌙 Evening Question</b>`,
    `📖 <i>W${q.weekNum} ${escapeHtml(q.subject)} — ${escapeHtml(q.lectureTitle)}</i>`,
    '',
    `<b>${escapeHtml(q.question)}</b>`,
    '',
    ...optLines,
  ].join('\n');
}

export function eveningMcqKeyboard(dayKey: string, qId: string, optionCount = 5) {
  const dc = dayKey.replace(/-/g, '');
  const count = Math.min(5, Math.max(4, optionCount));
  return {
    inline_keyboard: [
      MCQ_LETTERS.slice(0, count).map((ltr, i) => ({
        text: ltr,
        callback_data: `cb:hab:eq:${dc}:${qId}:${i}`,
      })),
    ],
  };
}

export function formatEveningMcqResultCard(opts: {
  q: DailyMcqItem;
  chosenIdx: number;
  streak: number;
  countedForYesterday?: boolean;
}): string {
  const { q, chosenIdx, streak, countedForYesterday } = opts;
  const isCorrect = chosenIdx === q.correctIdx;
  const statusLine = isCorrect
    ? `✅ <b>Correct! (${MCQ_LETTERS[chosenIdx] || '?'})</b>`
    : `❌ <b>Wrong (${MCQ_LETTERS[chosenIdx] || '?'}) — Correct is ${MCQ_LETTERS[q.correctIdx] || '?'}</b>\n\n<b>Answer:</b> ${escapeHtml(q.options[q.correctIdx] || '')}`;
  const graceNote = countedForYesterday ? ` <i>(saved yesterday's streak)</i>` : '';
  return [
    `<b>🌙 Evening Question</b> · W${q.weekNum} ${escapeHtml(q.subject)}`,
    '',
    statusLine,
    '',
    `<blockquote>${escapeHtml(q.explanation)}</blockquote>`,
    '',
    `🔥 <b>Streak:</b> <code>${streak}d</code>${graceNote}`,
    `📖 <i>${escapeHtml(q.lectureTitle)}</i>`,
  ].join('\n');
}

export function eveningMcqResultKeyboard(
  q: DailyMcqItem,
  dayKey: string,
  chosenIdx: number,
  isCorrect: boolean,
  canOpenChest = false
) {
  const dc = dayKey.replace(/-/g, '');
  const rows: Array<Array<{ text: string; callback_data: string }>> = [
    [{ text: '👀 View Question Again', callback_data: `cb:hab:eqr:${dc}:${q.id}:${chosenIdx}` }],
  ];
  if (q.driveFileId > 0) {
    rows.push([{ text: `📥 Lecture PDF (${q.subject})`, callback_data: `cb:drv:pdf:${q.driveFileId}` }]);
  }
  if (canOpenChest) {
    rows.push([{ text: '🎁 Daily Bonus', callback_data: 'cb:hab:chest' }]);
  }
  rows.push([
    isCorrect ? { text: '🔥 Daily Quiz', callback_data: 'cb:hab:daily' } : { text: '🎯 Weak Spots', callback_data: 'cb:hab:weak' },
    { text: '🔥 Study Streak', callback_data: 'cb:hab:hub' },
  ]);
  return { inline_keyboard: rows };
}

export function formatEveningMcqReviewCard(q: DailyMcqItem, chosenIdx: number): string {
  const optLines = q.options.flatMap((opt, idx) => {
    const isCorrect = idx === q.correctIdx;
    const isPicked = idx === chosenIdx;
    const icon = isCorrect ? '✅' : isPicked ? '❌' : '▫️';
    const note = isPicked ? ' <i>(Your pick)</i>' : '';
    const line = `${icon} <b>${MCQ_LETTERS[idx] || idx + 1}.</b> ${escapeHtml(opt)}${note}`;
    return idx < q.options.length - 1 ? [line, ''] : [line];
  });
  return [
    `<b>🌙 Evening Question (Review)</b>`,
    '',
    `📖 <i>W${q.weekNum} ${escapeHtml(q.subject)} — ${escapeHtml(q.lectureTitle)}</i>`,
    '',
    `<b>${escapeHtml(q.question)}</b>`,
    '',
    ...optLines,
  ].join('\n');
}

export function eveningMcqReviewKeyboard(qId: string, dayKey: string, chosenIdx: number) {
  const dc = dayKey.replace(/-/g, '');
  return {
    inline_keyboard: [
      [{ text: '↩️ Back to Explanation', callback_data: `cb:hab:eqf:${dc}:${qId}:${chosenIdx}` }],
      [{ text: '🔥 Study Streak', callback_data: 'cb:hab:hub' }],
    ],
  };
}
