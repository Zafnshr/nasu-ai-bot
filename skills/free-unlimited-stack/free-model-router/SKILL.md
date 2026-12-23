---
name: free-model-router
description: >
  Zero-cost, zero-credit-card LLM, vision, search, image, and TTS routing
  architecture (verified November 2026 models, quotas, and NTFS-locked .env
  security).
---

# Free & Practically Unlimited Model Router (Zero-Card Nov 2026 Stack)

No single free tier is literally infinite alone. **Practically unlimited for 1 personal user** comes from combining **zero-card cloud APIs stored only in NTFS-locked `bot/.env`** with **100% unlimited local fallbacks**.

---

## 1. Verified Google AI Studio Free-Tier Quotas (Nov 2026)

| Tier & Role | Exact Model IDs | Verified Free-Tier Limits |
|---|---|---|
| **Workhorse Multimodal + Tools (1,000 RPD combined)** | `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite` | 15 RPM / 250K TPM / **500 RPD each** |
| **Flagship Reasoning Burst (80 RPD combined)** | `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3-flash-preview` | 5 RPM / 250K TPM / **20 RPD each** |
| **Massive Safety Net (28,800 RPD combined)** | `gemma-4-31b-it`, `gemma-4-26b-a4b-it` | 30 RPM / 16K TPM / **14,400 RPD each** |
| **Studio TTS (40 RPD combined)** | `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`, `gemini-3.1-flash-tts-preview`, `gemini-2.5-flash-preview-tts` | 3 RPM / **10 RPD each** |
| **Speech-to-Text (STT)** | `gemini-3.5-transcribe` | 3 RPM / **25 RPD** |

*(Optional `GEMINI_API_KEY_BACKUP` doubles Google quotas when a second valid key is present. Always use `x-goog-api-key` headers rather than URL query parameters.)*

---

## 2. Verified Zero-Card Cloud Stack (No Card Input Required)

### Core LLMs & Vision
1. **Google AI Studio (`GEMINI_API_KEY` + optional `GEMINI_API_KEY_BACKUP`)** — Gemini 3.5/3.1 Flash-Lite, Gemini 4 Hydrogen, Gemini 3.8/3.6/3 Flash, Gemma 4 31B/26B.
2. **Groq (`GROQ_API_KEY`)** — `openai/gpt-oss-120b` (500 tps, 1K RPD, 8K TPM), `qwen/qwen3.8-27b` (450 tps, vision+Arabic, 1K RPD), `openai/gpt-oss-20b` (1000 tps, 1K RPD). *(Keep prompt context compact for Groq's 8K TPM tier!)*
3. **NVIDIA NIM (`NVIDIA_API_KEY`)** — `nvidia/nemotron-3.5-super-vl-120b-a12b`, `nvidia/nemotron-3.5-lightning-30b-a3b`, `nvidia/nemotron-3-ultra-550b-a55b`, `mistralai/mistral-large-4-1t-a52b`, `google/gemma-4-31b-it` (~1K RPD).
4. **OpenCode Zen (`OPENCODE_API_KEY`)** — All 11 `$0.00` free models: `deepseek-v4.1-flash-free`, `nemotron-3.5-super-vl-free`, `mimo-v2.6-flash-free`, `hy4-flash-free`, `longcat-2.5-free`, `nemotron-3.5-lightning-free`, `big-pickle`, `flint-40b-free`, `beam-free`, `iceman-free`, `tidepool-alpha-free`.
5. **Cloudflare Workers AI (`CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`)** — `@cf/meta/llama-3.3-70b-instruct-fp8-fast` LLM + `@cf/black-forest-labs/flux-1-schnell` art (10K neurons/day).

### Native `.opus` PTT Voice, Images & Search
- **TTS Chain (`tts.ts`):** 4× Gemini TTS (40 RPD) → **Fish Audio `s2.1-pro-free`** (`format: 'opus'`, `ar-EG`/`en`) → **Cartesia `sonic-3.6` / `sonic-3`** (`Cartesia-Version: 2026-08-14`, Arabic `002622d8-19d0-4567-a16a-f99c7397c062`) → **Groq Canopy Labs Orpheus** (`orpheus-arabic-saudi` / `orpheus-v1-english`, <=195 chars, 100 RPD) → **Unlimited `edge-tts`** (`ar-EG-ShakirNeural`, `ar-EG-SalmaNeural`, `en-US-AndrewNeural`). All outputs encoded via FFmpeg `libopus` (`48000` Hz, mono, `32k`, `voip`, `-f ogg`).
- **STT Chain (`stt.ts`):** Groq `whisper-large-v3-turbo` / `whisper-large-v3` (2K RPD / 28.8K audio sec/day) → Gemini `3.5-transcribe` / Flash-Lite → **Offline `faster-whisper`**.
- **Image & Sticker Chain (`tools.ts`):** Cloudflare FLUX.1 → **Stable Horde** (`stablehorde.net`) → Gemini image models → Playwright HTML/PNG card + FFmpeg `512x512` WebP.
- **Web Search & Extract (`browser.ts`):** **Tavily** (`/search` with `topic` + `time_range` + `/extract` Markdown fallback) → **Serper** (`/search` & `/news` with `hl` & `tbs`) → **Jina** (`s.jina.ai` search & `r.jina.ai` Markdown reader) → **Bing RSS** → **DuckDuckGo**.
