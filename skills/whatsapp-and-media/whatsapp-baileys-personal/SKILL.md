---
name: whatsapp-baileys-personal
description: >
  Self-hosted $0 WhatsApp Web bridge using @whiskeysockets/baileys for a
  personal AI assistant. Covers QR/pairing auth, persistent session state,
  owner-only JID/LID security allowlist, self-chat loop prevention, message
  debouncing, natural typing/recording presence, and full multimodal media
  (PTT voice notes, images, PDFs, stickers).
---

# Personal WhatsApp Bridge with Baileys ($0 / Unlimited)

Unlike the official WhatsApp Business Cloud API (which restricts proactive messaging outside 24-hour customer-care windows without paid templates and requires a public HTTPS webhook + Meta Business app), **Baileys** (`@whiskeysockets/baileys`) connects directly over the WhatsApp Web multi-device protocol from your own PC or server for **$0 and no per-message charges**.

> **Important practical warning:** Baileys is an unofficial WhatsApp Web client. For personal experimentation, **use a spare/secondary SIM number** for the bot (and message it from your main WhatsApp) rather than linking automation directly to your primary personal number. Never send bulk messages or message strangers.

---

## 1. Core Architecture & Connection Lifecycle

1. **Auth State Persistence:**
   - Use `useMultiFileAuthState('./auth_info')` (or a SQLite-backed auth adapter for atomic writes so crashes don't corrupt session keys).
   - Support **Pairing Code** (`sock.requestPairingCode(botPhoneNumber)`) or terminal QR (`qrcode-terminal`) on first link.
2. **Reconnect Loop with Backoff:**
   - Listen to `connection.update`.
   - On `close`, inspect `lastDisconnect?.error?.output?.statusCode`:
     - If `DisconnectReason.loggedOut` -> clear/re-pair auth cleanly, do not spin infinitely.
     - Otherwise -> exponential backoff reconnect (`2s -> 5s -> 15s -> 30s`).
3. **Browser Fingerprint & Stability:**
   - Pin a clean browser tuple, e.g. `browser: ['NASU Instinct', 'Chrome', '1.0.0']`, and configure `pino({ level: 'warn' })` so noisy Baileys debug logs don't swamp stdout.
   - Ignore `status@broadcast` and newsletter/channel JIDs immediately.

---

## 2. Owner-Only Security Allowlist & Anti-Loop Guard

Because this agent has real tools (files, web search, memory, scheduler), **never allow random strangers on WhatsApp to trigger it**:

1. **Strict Allowlist (`ALLOWED_JIDS` / `ALLOWED_NUMBERS`):**
   - Normalize `remoteJid` and `remoteJidAlt` (WhatsApp increasingly delivers `@lid` identifiers alongside `@s.whatsapp.net` phone JIDs — support matching both!).
   - Drop any message whose sender is not in the explicit owner allowlist (unless it is an explicitly approved group where the bot is @mentioned or replied to).
2. **Self-Chat & Loop Prevention (`fromMe`):**
   - Maintain an in-memory/SQLite `processedMessageIds` LRU cache (TTL ~10 min) and an `outgoingMessageIds` set.
   - Every time the bot calls `sock.sendMessage(...)`, store the returned `sent.key.id` in `outgoingMessageIds`.
   - In `messages.upsert`, skip `type !== 'notify'`, skip any ID already in `processedMessageIds` or `outgoingMessageIds`, and ignore empty protocol/reaction stubs unless intentionally handling reactions.

---

## 3. Human-Like Pacing: Debouncing & Presence

Real users on WhatsApp rarely send one neat paragraph — they fire 2–5 rapid messages in 3 seconds (just like in `_chat.txt`: `"اعمل فويس..."` -> `"و الصوت يبقى بتاع قصص"` -> `"او حاجة كويسة"`).

### A. Multi-Message Debouncer (1.5s–2.5s Window)
- Buffer incoming messages per `chatJid` with a short sliding timer (e.g., `1800ms`, reset if another text message arrives, capped at `6000ms` max wait; process immediately if a voice note or document arrives).
- Combine buffered messages in chronological order into a single coherent turn for the LLM so the bot replies once thoughtfully instead of 3 overlapping replies.

### B. Natural WhatsApp Presence
- Immediately upon starting work, call `await sock.readMessages([lastMsg.key])` and:
  - `await sock.sendPresenceUpdate('composing', jid)` while generating text.
  - `await sock.sendPresenceUpdate('recording', jid)` while synthesizing a voice note.
- Refresh presence every ~10s during long operations, and send `await sock.sendPresenceUpdate('paused', jid)` after sending the final bubble.
- If the agent splits a reply into 2 bubbles, add a brief natural gap (`600ms–1200ms` with `composing`) between bubble 1 and bubble 2.

---

## 4. Multimodal Input & Output Handlers

### Incoming Media (`downloadMediaMessage`)
- **Text / ExtendedText / Quoted Reply:** Extract body + quoted message text/sender so `"ايه رأيك في ده"` while replying to an earlier message includes the quoted context!
- **Audio / Voice Notes (`audioMessage`):** Download buffer -> transcribe via Groq Whisper (or Gemini native audio) -> pass transcript + `"User sent a voice note"` tag to the agent.
- **Images (`imageMessage`):** Download buffer -> pass to multimodal vision model with caption.
- **Documents (`documentMessage`):** Save to `./workspace/inbox/` with original filename -> extract text from PDF/DOCX/CSV or inspect directly with Gemini multimodal file input.
- **Stickers (`stickerMessage`):** Download `.webp` -> convert first frame to PNG with `sharp` or `ffmpeg` before sending to vision models (some vision APIs reject animated WebP stickers!). If decoding fails, ask politely (*"الستيكر مش بيفتح عندي"*).

### Outgoing Media (`sock.sendMessage`)
- **Text:** `{ text }`
- **Voice Note (PTT green waveform bubble):**
  ```ts
  await sock.sendMessage(jid, {
    audio: oggOpusBuffer,
    mimetype: 'audio/ogg; codecs=opus',
    ptt: true
  });
  ```
  *(Always encode to OGG/Opus mono 16kHz–48kHz via `ffmpeg` so iOS and Android WhatsApp render the waveform and playback speed properly!)*
- **Image:** `{ image: buffer, caption }`
- **Document (PDF / DOCX / PPTX):**
  ```ts
  await sock.sendMessage(jid, {
    document: pdfBuffer,
    mimetype: 'application/pdf',
    fileName: 'guide.pdf',
    caption: 'Optional short note'
  });
  ```
- **Sticker:** Convert any PNG/JPG to `512x512` transparent/padded WebP (<100KB) via `sharp` or `ffmpeg`, then send `{ sticker: webpBuffer }`.

---

## 5. Verification Checklist Before Deploying

1. Owner allowlist rejects non-owner test messages silently without LLM calls.
2. Self-sent bot replies never re-trigger `messages.upsert`.
3. Rapid 3-message burst merges cleanly into 1 contextual LLM request.
4. Generated `.ogg` voice note plays natively inside mobile WhatsApp as a PTT voice message (not a downloadable audio file).
5. Process restarts cleanly via `pm2` / Windows Task Scheduler without requiring a fresh QR scan.
