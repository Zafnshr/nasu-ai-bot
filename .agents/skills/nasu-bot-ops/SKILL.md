---
name: nasu-bot-ops
description: >-
  Operational runbook for compressing tutorials, seeding Telegram Main Bot file_ids,
  migrating and inspecting remote Cloudflare D1 (nasu-ai-db), scheduling chunked
  broadcasts or lecture audio, and deploying the NASU AI Worker safely. Use whenever
  modifying the bot backend, database, media assets, or scheduled jobs.
---

# NASU AI Operations Runbook

## 1. Environment & Remote D1 Access
1. Load credentials silently from `bot/.env` inside PowerShell without printing values:
   ```powershell
   Get-Content 'c:\Users\abdal\Downloads\NASU AI\bot\.env' | ForEach-Object {
     if ($_ -match '^\s*([^#=]+?)\s*=\s*(.*)\s*$') {
       [Environment]::SetEnvironmentVariable($matches[1], $matches[2].Trim('"').Trim("'"), 'Process')
     }
   }
   ```
2. Run remote D1 SQL files (`--file`) rather than nested shell-quoted SQL for JSON payloads, and use direct `node .../wrangler.js` (`shell: false`) inside Node scripts to avoid `cmd.exe` SQL word-splitting. Always include `updated_at` when inserting into `bot_settings`, keep compound `UNION ALL` queries `<= 5` branches, and strip UTF-8 BOMs (`\uFEFF`) when reading PowerShell-redirected JSON files.

## 2. Compress Tutorial Videos (`<= 10 MB`)
1. Output into `Tutorials/compressed/` preserving originals:
   ```powershell
   ffmpeg -hide_banner -loglevel error -i $inFile -vf 'scale=720:-2' -c:v libx264 -preset medium -crf 24 -maxrate 2500k -bufsize 5000k -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 96k -y $outFile
   ```
2. Verify size `<= 10.5 MB` via `ffprobe`; if larger, re-encode that file at `-crf 27 -maxrate 1800k -bufsize 3600k`.

## 3. Seed Portable Main Bot `file_id`s
1. Upload videos (`sendVideo` with `supports_streaming`, `width`, `height`, `duration`, `disable_notification=true`) and audio (`sendAudio` with `title`, `performer`, `duration`, `disable_notification=true`) via `TELEGRAM_BOT_TOKEN` to `TELEGRAM_OWNER_ID`.
2. Record `result.video.file_id` / `result.audio.file_id` into D1 (`lecture_audio_recordings` or `broadcast_jobs`), then call `deleteMessage` on the temporary seed message.

## 4. Schedule Chunked Broadcasts (`broadcast_jobs`)
1. Always compute Cairo timestamps explicitly with `+02:00` offset and write Markdown text + optional `replyMarkup` inside `payload_json`.
2. Insert with `status = 'scheduled'` and `cursor_offset = 0`; the 5-minute cron handles batches automatically within Cloudflare subrequest limits.

## 5. Build, Deploy & Live Verification Gate
1. From `worker/`, run `npx tsc --noEmit` (must exit `0`).
2. Run local verification tests against any modified modules (`detectMessageLanguage`, `docgen`, `format`, `db` matching).
3. Load `bot/.env` and deploy with `npx wrangler deploy`.
4. Whenever Telegram webhook update types change (e.g. adding `poll_answer`), re-run `setWebhook` with the updated `allowed_updates` array and verify via `getWebhookInfo`.
5. Confirm deployed Worker Version ID and query remote D1 (`nasu-ai-db`) with explicit `SELECT` queries (not multi-statement `--file --json` summaries) to inspect actual persisted rows.
