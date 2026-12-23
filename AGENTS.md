---
description: Permanent engineering, Cloudflare Workers, D1, Telegram Bot API, and NASU AI behavior guardrails learned from production incidents.
---

# NASU AI Workspace Guardrails

## 1. Cloudflare Workers & D1 Invariants
- **50-Subrequest Hard Cap**: Never send messages/media to 100+ users or run LLM loops over all users in a single request or cron tick. Always enqueue work into `broadcast_jobs` (`<= 25–30` Telegram sends or `<= 12` LLM-assisted sends per 5-minute tick) and skip cron Drive sync on any tick that processed a broadcast batch.
- **D1 Schema & Notification Filters**: `bot_users` uses `chat_jid` as PK (no `id` column; order by `first_seen_at ASC, chat_jid ASC`). Parse `last_seen_at` defensively (epoch ms vs s vs ISO). `bot_settings` requires `updated_at NOT NULL`. Keep `UNION ALL` queries `<= 5` branches and bulk `INSERT` chunks `<= 8` rows x 10 cols. Never pass `target_filter: 'all'` for optional check-ins/polls/nudges — always enforce `checkins_muted` (`'ai_active'` or `'unmuted'`).
- **Curriculum Separation**: Active module is **Year 2 `RS` (`MRS-215`)**; `CVS` is archived. Every D1 write/search default (`addScheduleEntry`, `addPlaylist`, `searchLectures`) MUST default to `'RS'`. Keep Overview/General files outside weekly folders, dedupe Drive vs timetable placeholders via `dedupeLecturePlaceholders`, and keep plural/acronym/playlist fallbacks in `findLectureVideos`.

## 2. Telegram Bot API & Media Rules
- **Cross-Bot `file_id`s Are Not Portable**: A `file_id` from Admin Bot cannot be sent by Main Bot. Seed/upload media directly through `TELEGRAM_BOT_TOKEN` (once to Owner, then `deleteMessage`) to store portable Main Bot `file_id`s in D1.
- **Media Sizes**: Bot API limits `getFile` downloads to `20 MB` and direct uploads to `50 MB`. Compress `.mov`/screen-recording tutorials to `<= 10 MB` 720p H.264 (`+faststart`) before uploading or broadcasting.
- **Voice & Audio Boundaries**: Live TTS (`send_voice_note`) is strictly capped at short conversational replies (`<= 500` chars) and MUST be blocked in code (removing the tool + disabling `enforceVoiceOnly`) for any lecture explanation/summary request. Enforce `user_voice` quota on text-triggered TTS too. Pre-recorded `lecture_audio_recordings` (`cb:drv:aud:`) remain separate and unaffected.
- **Formatting & Webhooks**: Scheduled `text` broadcasts processed by `markdownToTelegramHtml` MUST use Markdown (unless `payload.html === true`). Register `allowed_updates: ['message', 'callback_query', 'poll_answer']` whenever interactive quiz polls are enabled.

## 3. AI Behavior, Language & Schedule Guardrails
- **Strict Per-Message Language Lock**: Count unique tokens (never double-count overlapping Franco regexes), exempt chemical formulas/units (`H2O`, `CO2`, `500mg`, `30min`) from Franco detection, exclude the current turn's synthetic wrapper (`[User voice note ...]`, `User sent PDF...`) from `priorUserTexts`, and never trigger voice replies on Egyptian venting idioms (`اصوت`).
- **Anti-Hallucination & Output Safety**: Never let unverified Google Drive `/file/d/` or YouTube URLs pass to students unless returned by a DB tool in the turn. Sanitize leaked raw tool JSON (`{"action":...}` / stray `}`) from backup models. Frame scheduled `agent_task` triggers explicitly as NASU AI talking TO the student (never answering as the student).
- **NASU Academic Calendar & Identity**: Bot serves **NASU Medicine Year 2 (`MRS-215`)** — be honest if asked about Year 1/4. Sunday is a regular school day (only Friday is off). Sort schedule entries numerically with `startMinutes()` (never lexical string sort) and use `cairoDateStr(0, tz)` as upcoming weekday cutoff. Between 12:00 AM and 4:59 AM Cairo time, check both `today` and `tomorrow` via `get_schedule`.
- **Quotas, Symbols & Honest Scope**: State accurate caps (`20` text / `10` voice daily + `5` starter messages; menus unlimited). Never expose internal DB IDs (`cvs_*`), raw `$...$`/`\Delta` LaTeX, or fake campus directions. Short-circuit failed STT cleanly without charging quota. Never proactively offer full-lecture explanations; if explicitly asked in text, include a brief 1-sentence accuracy caveat.

## 4. Admin Stealth & Verbatim Control
- Student chat/profile inspection (`adm:users`, `adm:uchat`, `admin_read_user_chat`, Habit Analytics) MUST remain 100% read-only with zero student notifications or `"Admin Bot"` mentions written to student history.
- Keep `/dm`, `/announce`, and admin broadcast messages verbatim (preserving `📢 Announcement:` on previews and scheduled jobs); retain core admin tools across multi-turn history, surface `auc_day:tg:*` and ungrouped filters in Admin tools, and skip banned users on synchronous first broadcast batches too.

## 5. Windows Shell & Verification Discipline
- In Windows PowerShell 5.1, never use `&&`/`||` or inline `node -e` with complex quotes/newlines — write clean `.mjs`/`.sql` files in the conversation scratch folder instead. Never print secrets from `bot/.env`.
- Before finishing any change, re-run any modified checks, pass `npx tsc --noEmit` (`0`), run `npx wrangler deploy`, and verify live remote D1 state.

## 6. Token Efficiency & Quality-First Stack
- Follow global `C:\Users\abdal\.gemini\GEMINI.md` 7-layer stack: `graphify` first (run `graphify-sync` if `graphify-out/graph.json` missing/stale), `rtk` for noisy CLI outputs, `ponytail` minimal safe diffs, `caveman` (`full`) replies, model tiering, `handoff` for long sessions, and narrow/parallel reads with `.ignore` cache protection.

## 7. Remote Agents (Cloud / Mobile) Setup
- **Full History Index:** Secret-scrubbed exports of all past NASU AI Antigravity conversations live in `docs/antigravity_history/INDEX.md` — read that first in any new Remote Agent / mobile session to recover full context.
- **Cloud Environment & Secrets:** Remote Agent sessions run on **Linux bash** (not Windows PowerShell 5.1) and auto-run `cd worker && npm ci` from `.agents/environment.json`. Credentials (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_BOT_TOKEN`, etc.) are injected as **Remote Agent Environment Variables** (never stored in Git or `bot/.env`).
- **Auto-Deploy:** Pushing changes under `worker/**` to `main` triggers `.github/workflows/deploy-worker.yml` (`tsc --noEmit` + `wrangler deploy`).
