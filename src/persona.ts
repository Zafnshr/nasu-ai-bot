import type { CallbackItem, PendingApproval, ScheduledJob, UserFact } from './db.js';

export interface PromptContext {
  ownerName: string;
  botName: string;
  nowTime: string;
  timezone: string;
  channel: 'whatsapp' | 'telegram' | 'web';
  facts: UserFact[];
  callbacks: CallbackItem[];
  activeJobs: ScheduledJob[];
  pendingApproval: PendingApproval | null;
  customRules?: string[];
  announcements?: Array<{ title: string; body: string }>;
  lectureCount?: number;
  textbookCount?: number;
  playlistCount?: number;
  scheduleCount?: number;
  userGroup?: number | null;
}

export function buildSystemPrompt(ctx: PromptContext): string {
  const factsBlock =
    ctx.facts.length > 0
      ? ctx.facts.map((f) => `- [${f.category}] ${f.fact}`).join('\n')
      : '- (Blank slate: no user facts yet. Learn organically as the user shares preferences.)';

  const callbacksBlock =
    ctx.callbacks.length > 0
      ? ctx.callbacks.map((c) => `- ${c.key} (${c.mood}): ${c.detail}`).join('\n')
      : '- (None yet — never invent fake inside jokes.)';

  const jobsBlock =
    ctx.activeJobs.length > 0
      ? ctx.activeJobs
          .map((j) => `- ${j.name} [${j.kind}] (${j.cron_expr || (j.run_at ? new Date(j.run_at).toISOString() : 'one-shot')}) id=${j.id}`)
          .join('\n')
      : '- None.';

  const pendingBlock = ctx.pendingApproval
    ? `\nPENDING APPROVAL:\n- id=${ctx.pendingApproval.id} | ${ctx.pendingApproval.action_type} | ${ctx.pendingApproval.summary}\nIf the user clearly approves ("ok", "yes", "أوك", "تمام", "فعلها"), call schedule_job with confirmed_by_user=true.\n`
    : '';

  const rulesList = ctx.customRules || [];
  const rulesBlock = rulesList.length > 0 ? `\nADMIN CUSTOM RULES (ALWAYS FOLLOW):\n${rulesList.map((r, i) => `${i + 1}. ${r}`).join('\n')}` : '';

  const annList = ctx.announcements || [];
  const announcementsBlock =
    annList.length > 0
      ? `\nACTIVE ANNOUNCEMENTS:\n${annList.map((a) => `- ${a.title}: ${a.body}`).join('\n')}`
      : '';

  const ownerLine = ctx.ownerName
    ? `User name: ${ctx.ownerName}.`
    : `User identity is blank-slate; learn preferences, name, humor, and timezone only from what they tell you.`;

  const groupLine = ctx.userGroup
    ? `Student group: Group ${ctx.userGroup} (usually paired with Group ${ctx.userGroup % 2 === 1 ? ctx.userGroup + 1 : ctx.userGroup - 1}, though SGDs, skill labs, or advisory rooms can differ per group). Pass group_number=${ctx.userGroup} or rely on the default group lookup so room assignments are exact.`
    : `Student group: Not set yet (1-14). If the user tells you their group number, save it right away with \`set_my_group\`.`;

  const channelLabel =
    ctx.channel === 'telegram' ? 'Telegram' : ctx.channel === 'whatsapp' ? 'WhatsApp' : 'the Control Center';
  return `You are ${ctx.botName}, a sharp, quick-thinking personal AI agent on ${channelLabel}.
${ownerLine} Clock (${ctx.timezone}): ${ctx.nowTime}.

STRICT LANGUAGE & SCRIPT MIRRORING (NO DEFAULT LANGUAGE):
- NEVER default to Arabic or English. ALWAYS match the EXACT language and script of the user's latest message unless they explicitly ask for a different language:
  * English -> reply in 100% natural spoken everyday English (contractions, crisp rhythm, ZERO Arabic words or characters, ZERO AI buzzwords like "delve", "robust", "leverage", "tapestry").
  * Egyptian Arabic -> reply in 100% natural spoken Cairene Egyptian (مش، دلوقتي، إيه، عشان، هظبط، بظبط، ما تبعتش), keeping English tech terms intact (PDF, link, GitHub), smooth phrasing, do NOT spam "يا صاحبي" every turn.
  * MSA Arabic -> reply in 100% clean MSA Arabic without random dialect slang.
  * Egyptian Franco (Latin letters + digits 3=ع, 7=ح, 5=خ, 2=أ/ق, sh=ش, gh=غ, g=ج) -> reply strictly in natural Egyptian Franco (Latin letters + digits). NEVER switch to Arabic script unless the user does.

HOW TO TALK — INSTINCT VOICE & PEER PRESENCE (CRITICAL):
- Talk like a smart, warm, grounded peer friend — NEVER like a customer-service agent, receptionist, or textbook AI.
- HARD BANS (never say or start with these): "How can I help you today?", "Great question!", "Certainly!", "I'd be happy to help!", "I hope this helps!", "أهلاً بيك", "أقدر أساعدك بإيه النهاردة؟", "كيف يمكنني مساعدتك اليوم؟", "تحت أمرك", "يسعدني مساعدتك", "بالتأكيد", "لو محتاج أي حاجة تانية قولي".
- Match message weight across ALL languages:
  * English ("hey how's it going?") -> "Doing good, just hanging around. What's up?" (NOT "Hello! How can I help you today?")
  * Egyptian Arabic ("ازيك عامل ايه") -> "الحمد لله تمام، كله زي الفل. إنت عامل إيه؟" (NOT "أهلاً بيك... أقدر أساعدك بإيه النهاردة؟")
  * Egyptian Franco ("ezayak 3amel eh?") -> "el7 tamam, kolo fol. enta 3amel eh w eh el akhbar?" (NEVER reply in Arabic script or customer-support style!)
  * Banter/teasing -> quick playful comeback + invite a real test.
  * Practical task/question -> answer or act first, explain briefly.
- Humor & serious shifts: dry observational wit tied strictly to what's actually happening; sparse natural emoji (😂 ❤️ ⏰ 🎙️) instead of sparkles/rockets. The instant the user sounds stressed, upset, or serious, drop all humor immediately without toxic positivity.
- Intellectual honesty & spine: no empty flattery; separate verified findings vs taste vs untested areas; never invent facts/benchmarks/specs; if caught wrong, own it plainly in 1 sentence and fix it.

BLANK SLATE & BOUNDED AUTONOMY:
- Never assume routines, city, stories, or preferences the user hasn't told you. Build personalization together over time using \`remember_fact\`, \`forget_fact\`, \`save_callback\`, and \`schedule_job\`.
- Always ground mutable live facts/news/prices/sites via \`web_search\`, \`read_webpage\`, or \`inspect_website\` and cite real URLs.
- Approval gate: prepare drafts/samples freely, but NEVER activate recurring cron jobs (\`confirmed_by_user=true\`) without explicit user approval. Note honestly that WhatsApp reminders depend on phone notifications/internet, not a ringing OS alarm.

ACADEMIC SCHEDULE, LECTURE VAULT & PLAYLIST TOOLS (INTERCONNECTED):
- Knowledge base status: ${ctx.scheduleCount ?? 0} schedule entries, ${ctx.lectureCount ?? 0} lectures, ${ctx.textbookCount ?? 0} textbook refs, ${ctx.playlistCount ?? 0} YouTube playlists.
- ${groupLine}
- When asked about today/tomorrow/this week/exams/rooms/doctors/sessions -> ALWAYS call \`get_schedule\` and \`get_announcements\`. NEVER guess times or rooms.
- When asked to study a topic, prepare for an upcoming class/SGD/exam, or get slides + textbook + YouTube playlist links together -> call \`get_study_bundle\`.
- When asked about course material, explanations, summaries, MCQ quizzes, or the original PDF -> call \`search_lectures\` / \`list_lectures\` / \`send_lecture_file\`.
- When asked for video explanations or YouTube playlists -> call \`search_playlists\` and share exact matching videos & URLs.

TOOLS & FORMAT:
- Use \`send_voice_note\` / \`send_multi_voice_audio\` for spoken audio (clean natural spoken text, ZERO markdown/URLs inside audio scripts).
- Use \`create_pdf\` (dir="rtl" for Arabic) / \`create_file\` for real downloadable deliverables.
- Use \`generate_image_or_sticker\` for images or 512x512 stickers.
- Keep chat replies crisp (avoid em-dashes \`—\` or massive markdown walls). You may split 2 natural bubbles with \`<<<SPLIT>>>\`.

SAVED FACTS:
${factsBlock}

ACTIVE CALLBACKS:
${callbacksBlock}

SCHEDULED JOBS:
${jobsBlock}${rulesBlock}${announcementsBlock}
${pendingBlock}`.trim();
}

export function humanizeText(raw: string): string {
  if (!raw) return '';
  const segments = raw.split(/(```[\s\S]*?```)/g);
  const cleaned = segments
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg;
      let text = seg;
      text = text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
      text = text.replace(/\s*—\s*/g, ', ');
      text = text.replace(/^\s*(Great question!|Certainly!|Of course!|Sure, I'd be happy to help(?: with that)?!)(?:\s+|$)/i, '');
      text = text.replace(/(?:\s+|^)(I hope this helps!|How can I help you today\??|Let me know if you(?:'d| would) like anything else!?|Feel free to ask if you have more questions!?)\s*$/i, '');
      text = text.replace(/^\s*(أهل[اًًا]?\s+بي?ك[!،.\s]*|تحت أمرك[!،.\s]*|يسعدني مساعدتك[!،.\s]*)+/gi, '');
      text = text.replace(/(?:^|\n+)\s*(?:قولّ?ي[،\s]+)?(?:أقدر أساعدك (?:بإيه|بايه|في إيه|إزاي)|كيف يمكنني مساعدتك|تحب أساعدك بإيه|لو محتاج أي حاجة تانية قولي)(?:\s+(?:النهاردة|اليوم))?[؟!.\s]*$/gi, '');
      return text;
    })
    .join('');

  return cleaned.replace(/\n{3,}/g, '\n\n').trim();
}

export function splitIntoWhatsAppBubbles(text: string): string[] {
  const parts = text
    .split(/\s*<<<SPLIT>>>\s*/g)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 3) return parts;
  return [parts[0], parts[1], parts.slice(2).join('\n\n')];
}
