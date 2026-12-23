---
name: egyptian-voice-notes-tts
description: >
  Free, expressive Egyptian Arabic (Masri), MSA, and English voice-note pipeline
  for WhatsApp PTT audio. Combines Groq Whisper STT, Gemini 2.5 Flash Preview TTS
  (30 voices + style prompts + multi-speaker audio), unlimited Edge-TTS fallback,
  and FFmpeg 8.1 Opus encoding & multi-voice stitching.
---

# Natural Egyptian Voice Notes Pipeline ($0)

Instinct's voice notes feel genuinely human because of three things working together:
1. **Colloquial Egyptian spoken scripts** (written the way Egyptians actually speak, not news-anchor MSA).
2. **Expressive neural TTS with breathing, laughter, and multi-voice pacing.**
3. **Clean WhatsApp PTT encoding** (`audio/ogg; codecs=opus`).

---

## 1. Speech-to-Text (Understanding Incoming Voice Notes)

- **Primary (Free & Ultra-Fast):** Groq `whisper-large-v3-turbo` via `POST /openai/v1/audio/transcriptions` (accepts `.ogg`/`.opus` directly, great with Egyptian Arabic + English medical/tech terms). Give a short context `prompt` hint if helpful (e.g., `"Egyptian Arabic and English mixed conversation"`).
- **Fallback / Long Audio:** Google Gemini 2.5 Flash native audio input — handles noisy audio, mixed Franco/English terms, and multi-minute recordings directly.
- If audio is unclear at the end, follow Instinct's honesty rule: ask the user to repeat rather than hallucinating words (*"سمعتك بس آخر الجملة مش واضح عندي..."*).

---

## 2. Text-to-Speech Tier 1: Gemini 2.5 Flash Preview TTS (Instinct-Grade)

Using the Google AI Studio API (`gemini-2.5-flash-preview-tts`), you get **30 named expressive voices** (`Zephyr`, `Puck`, `Charon`, `Kore`, `Fenrir`, `Leda`, `Orus`, `Aoede`, `Callirrhoe`, `Autonoe`, `Enceladus`, `Iapetus`, `Umbriel`, `Algieba`, `Despina`, `Erinome`, `Algenib`, `Rasalgethi`, `Laomedeia`, `Achernar`, `Alnilam`, `Schedar`, `Gacrux`, `Pulcherrima`, `Achird`, `Zubenelgenubi`, `Vindemiatrix`, `Sadachbia`, `Sadaltager`, `Sulafat`) for free within AI Studio rate limits.

### Why it matches Instinct:
- **True Cairene Egyptian Accent (`ar-EG`) & Code-Switching:** Handles colloquial Egyptian + English words cleanly when given a spoken Egyptian script and style instruction.
- **Emotion & Delivery Control:** Prompt the exact delivery style (e.g., *"Speak in warm, natural, slightly playful Egyptian Arabic like a close friend sending a WhatsApp voice note"*, *"Speak as a gripping fast-paced storyteller with suspenseful pauses"*).
- **Native Multi-Speaker Mode:** Supports `multiSpeakerVoiceConfig` (up to 2 distinct speakers in one call), or you can generate 2–5 speaker segments and stitch them with `ffmpeg` for a full morning show / multi-voice demo!
- **Output format:** Returns raw base64 PCM (`audio/L16;rate=24000`, signed 16-bit little-endian, 1 channel). Always pipe through `ffmpeg` to convert to `.ogg` Opus.

---

## 3. Text-to-Speech Tier 2: Edge-TTS (100% Free & Unlimited Fallback)

If Gemini TTS hits a daily rate limit or you need to generate a huge batch (e.g., 30 voices at once or 15-minute lecture walkthroughs):
- Use **`edge-tts`** (available via Python `pip install edge-tts` or Node `node-edge-tts` / `msedge-tts`).
- **Egyptian voices:** `ar-EG-ShakirNeural` (male), `ar-EG-SalmaNeural` (female).
- **Other useful voices:** `ar-SA-HamedNeural`, `en-US-AndrewMultilingualNeural`, `en-GB-RyanNeural`.
- Supports rate/pitch tuning (`--rate=+5%`, `--pitch=-2Hz`) to keep storytelling brisk or calm.
- Zero API key required and no practical daily character cap.

---

## 4. Writing Scripts That Sound Spoken (Not Read from a PDF)

Before sending text to TTS, run a lightweight **Spoken Normalization Pass**:
1. Strip all markdown (`**`, `*`, `#`, bullet symbols, raw `https://...` URLs).
2. Convert numbers, abbreviations, and symbols into spoken Egyptian/English words (`٨/١٠` -> `تمانية من عشرة`, `ABP` -> pronounce smoothly or write clearly depending on TTS engine).
3. Write Egyptian words as pronounced (`عشان`, `دلوقتي`, `مش`, `هظبط`, `بتاع`, `إيه`).
4. Add punctuation for natural breaths: commas for short pauses, periods for clean stops, ellipses (`...`) sparingly for suspense beats in stories.
5. For **long lecture voice series** (e.g., 8–10 voice notes of ~60–90s each): split by logical concept, end each note with a quick bridge to the next, and send them sequentially in order (`1/10 ... 10/10`).

---

## 5. FFmpeg Audio Post-Processing Recipes (FFmpeg 8.1 Installed)

### A. Convert Gemini Raw PCM (`24kHz s16le mono`) -> WhatsApp PTT Opus
```bash
ffmpeg -y -f s16le -ar 24000 -ac 1 -i input.pcm \
  -c:a libopus -b:a 32k -vbr on -compression_level 10 -application voip \
  output.ogg
```

### B. Convert MP3/WAV (from Edge-TTS) -> WhatsApp PTT Opus
```bash
ffmpeg -y -i input.mp3 \
  -c:a libopus -ar 48000 -ac 1 -b:a 32k -vbr on -application voip \
  output.ogg
```

### C. Stitch Multi-Voice Segments with Natural 250ms Pauses
Create `silence.wav` once (`ffmpeg -f lavfi -i anullsrc=r=24000:cl=mono -t 0.25 -y silence.wav`), normalize segments to `24kHz mono`, write `concat.txt`:
```text
file 'part1.wav'
file 'silence.wav'
file 'part2.wav'
```
Then merge directly into WhatsApp `.ogg`:
```bash
ffmpeg -y -f concat -safe 0 -i concat.txt \
  -c:a libopus -b:a 32k -vbr on -application voip \
  final_briefing.ogg
```
