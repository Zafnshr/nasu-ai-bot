import { escapeHtml } from './format.js';

export type SmokingExampleKey = 'signs' | 'brochure' | 'poster' | 'puzzle' | 'creative';

export type SmokingProjectSection =
  | 'official'
  | 'ex:signs'
  | 'ex:brochure'
  | 'ex:poster'
  | 'ex:puzzle'
  | 'ex:creative'
  | 'ex:video'
  | 'tips';

export interface SmokingExamplePhoto {
  fileId: string;
  formatLabel: string;
  caption: string;
}

const SMOKING_EXAMPLE_PHOTOS: Record<SmokingExampleKey, SmokingExamplePhoto> = {
  signs: {
    fileId: 'AgACAgQAAxkDAAIRTWsV5gLfwcYhIWIwOr7Bq7O59FyXAAJ4EWsbyniwUGhHY1q9JxdfAQADAgADeQADPQQ',
    formatLabel: 'Awareness Sign',
    caption:
      '🪧 <b>Example: Awareness Sign</b>\n\nHigh-contrast, readable in 3 seconds: covers passive smoke, kids & pregnant moms, plus cigarettes, vape & shisha.\n\n<i>Tap below to build a custom ChatGPT image prompt for your own group!</i>',
  },
  brochure: {
    fileId: 'AgACAgQAAxkDAAIRTmsV5gNxO5a4yOsNcB1-DvUBoPxxAAJ5EWsbyniwUMbby-JBFPJvAQADAgADeQADPQQ',
    formatLabel: 'Tri-Fold Brochure',
    caption:
      '📰 <b>Example: Tri-Fold Awareness Brochure</b>\n\nOrganized 3-panel layout: hook cover → Cigarettes/Vape/Shisha & passive harm → actionable 7-day quit plan.\n\n<i>Tap below to build a custom ChatGPT image prompt for your own group!</i>',
  },
  poster: {
    fileId: 'AgACAgQAAxkDAAIRT2sV5gNG2uXN5VWkzgtCXmLptBXgAAJ6EWsbyniwUHEdpLqRqN6zAQADAgADeQADPQQ',
    formatLabel: 'Awareness Poster',
    caption:
      '🖼 <b>Example: Awareness Poster</b>\n\nBold medical headline + split healthy vs damaged airway visual + 3 clear stat cards (Vape, Shisha, Passive harm).\n\n<i>Tap below to build a custom ChatGPT image prompt for your own group!</i>',
  },
  puzzle: {
    fileId: 'AgACAgQAAxkDAAIRUGsV5gSaVwrclcJcfAhLH8aE1EXfAAJ7EWsbyniwUKx7ajaLLuU2AQADAgADeQADPQQ',
    formatLabel: 'Awareness Puzzle Sheet',
    caption:
      '🧩 <b>Example: Awareness Puzzle Pack</b>\n\nPrintable interactive sheet mixing a Medical Crossword, Word Search, and Myth-vs-Fact box.\n\n<i>Tap below to build a custom ChatGPT image prompt for your own group!</i>',
  },
  creative: {
    fileId: 'AgACAgQAAxkDAAIRUWsV5gX2dQy4qP3iZ_G-fTlYxY4hAAJ8EWsbyniwUMokvZtn4EdQAQADAgADeQADPQQ',
    formatLabel: 'Creative Comic Strip',
    caption:
      '✨ <b>Example: Creative 4-Panel Comic</b>\n\nStorytelling approach showing how smoke & flavored vapes paralyze airway cilia — fun, visual, and memorable.\n\n<i>Tap below to build a custom ChatGPT image prompt for your own group!</i>',
  },
};

export function getSmokingExamplePhoto(key: string): SmokingExamplePhoto | null {
  if (key in SMOKING_EXAMPLE_PHOTOS) {
    return SMOKING_EXAMPLE_PHOTOS[key as SmokingExampleKey];
  }
  return null;
}

export function formatSmokingProjectHubCard(): string {
  return [
    `<b>🚭 RS Smoking Project Guide</b> · <i>5 Marks</i>`,
    '',
    `📅 <b>Deadline:</b> <code>Thu 17 Dec 2026 · 11:59 PM</code> (Moodle)`,
    `🏆 <b>Honoring:</b> <code>Tue 29 Dec</code> · Dr. Nayera's Lecture`,
    '',
    `• <b>Scope:</b> Any smoking (cigarettes, vape, e-cig, shisha) · Active or passive (kids &amp; pregnancy)`,
    `• <b>Language:</b> English or Arabic · Fixed email groups`,
    `• <b>Videos:</b> Strictly <code>4–5 min max</code>`,
    '',
    `<i>Tap any format below to see a real finished example image, or build a ChatGPT prompt tailored for your group:</i>`,
  ].join('\n');
}

export function smokingProjectHubKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '📋 Official Rules & 5/5 Tips', callback_data: 'cb:proj:official' }],
      [
        { text: '🪧 Sign Example', callback_data: 'cb:proj:img:signs' },
        { text: '📰 Brochure Example', callback_data: 'cb:proj:img:brochure' },
      ],
      [
        { text: '🖼 Poster Example', callback_data: 'cb:proj:img:poster' },
        { text: '🧩 Puzzle Example', callback_data: 'cb:proj:img:puzzle' },
      ],
      [
        { text: '✨ Creative Example', callback_data: 'cb:proj:img:creative' },
        { text: '🎬 Video Rules (4–5m)', callback_data: 'cb:proj:ex:video' },
      ],
      [{ text: '🤖 Build My ChatGPT Prompt', callback_data: 'cb:proj:ai' }],
      [{ text: '🏠 Home', callback_data: 'cb:home' }],
    ],
  };
}

export function smokingExamplePhotoKeyboard(key: SmokingExampleKey) {
  return {
    inline_keyboard: [
      [{ text: '🤖 Make My Own ChatGPT Prompt', callback_data: `cb:proj:ai:${key}` }],
      [
        { text: '⬅️ Back to /smoking', callback_data: 'cb:proj:hub_new' },
        { text: '🏠 Home', callback_data: 'cb:home' },
      ],
    ],
  };
}

export function smokingProjectSectionKeyboard(section: SmokingProjectSection) {
  return {
    inline_keyboard: [
      ...(section !== 'ex:video'
        ? [[{ text: '🤖 Build My ChatGPT Prompt', callback_data: 'cb:proj:ai' }]]
        : []),
      [
        { text: '⬅️ Back', callback_data: 'cb:proj:hub' },
        { text: '🏠 Home', callback_data: 'cb:home' },
      ],
    ],
  };
}

export function formatSmokingProjectSectionCard(section: SmokingProjectSection): string {
  switch (section) {
    case 'official':
    case 'tips':
      return [
        `<b>📋 Official Rules &amp; 5/5 Checklist</b>`,
        '',
        `• <b>Marks:</b> 5 marks (RS coursework) — upload on Moodle by <code>Thu 17/12/2026 · 11:59 PM</code>`,
        `• <b>Topics:</b> Cigarettes, vape, E-cigarette, shisha (active or passive, including kids &amp; pregnancy)`,
        `• <b>Audience &amp; Language:</b> Medical &amp; non-medical · English or Arabic`,
        `• <b>Formats:</b> Signs, Brochures, Posters, Puzzles, Creative ideas, or Video (<b>4–5 min max strictly</b>)`,
        `• <b>Groups:</b> Fixed from the email PDF — no changes`,
        `• <b>Best Project:</b> Honored in Dr. Nayera's lecture on <code>Tue 29/12/2026</code>`,
        '',
        `<b>🏆 Quick Tips for 5/5:</b> Keep medical facts accurate (cilia, CO hypoxia, passive harm), don't forget vape/shisha, and use simple visuals any non-medical person gets in 3 seconds.`,
      ].join('\n');

    case 'ex:video':
      return [
        `<b>🎬 Awareness Video · Strict Official Rules</b>`,
        '',
        `• <b>Duration:</b> Strictly <b>4 to 5 minutes MAX</b>.`,
        `• Videos longer than 5 minutes <b>will NOT be accepted</b> and will lose marks.`,
        `• Make it clear for both medical &amp; non-medical viewers (EN or AR) with clean audio/subtitles.`,
        `• Upload on Moodle before <code>Thu 17/12/2026 · 11:59 PM</code>.`,
      ].join('\n');

    case 'ex:signs':
      return SMOKING_EXAMPLE_PHOTOS.signs.caption;
    case 'ex:brochure':
      return SMOKING_EXAMPLE_PHOTOS.brochure.caption;
    case 'ex:poster':
      return SMOKING_EXAMPLE_PHOTOS.poster.caption;
    case 'ex:puzzle':
      return SMOKING_EXAMPLE_PHOTOS.puzzle.caption;
    case 'ex:creative':
      return SMOKING_EXAMPLE_PHOTOS.creative.caption;
  }
  return escapeHtml('');
}
