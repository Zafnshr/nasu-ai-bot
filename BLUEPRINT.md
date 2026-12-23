# NASU Instinct — Personal WhatsApp AI Agent Blueprint (Nov 2026)

Your personal **free, practically unlimited, human-sounding WhatsApp AI assistant ("Jarvis")** built as a **complete blank slate** (no pre-seeded name, story, or personality — you teach and personalize it from scratch) on a **dedicated WhatsApp group (`NASU AI`) or Meta Cloud Sandbox** — never forced into texting yourself.

See also: [skills/README.md](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/README.md) and [free-model-router/SKILL.md](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/free-unlimited-stack/free-model-router/SKILL.md).

---

## 1. Security Model (Zero Browser Key Exposure)

- All API keys live strictly in **`bot/.env`** locked down via Windows NTFS ACLs (`icacls /inheritance:r /grant:r <user>:(F)`).
- Every Gemini call sends `x-goog-api-key` headers (never query-string `?key=` URLs).
- The web dashboard (`http://localhost:3847`) is strictly localhost-only (`isStrictlyLocalRequest`, rejecting forwarded headers; only `/webhook` can be tunneled) and **never displays, accepts, or modifies API keys**.

---

## 2. Verified Zero-Card Cloud Stack (Nov 2026)

1. **Google AI Studio (`GEMINI_API_KEY` + optional `GEMINI_API_KEY_BACKUP`)** — `gemini-3.5-flash-lite` (500 RPD), `gemini-3.1-flash-lite` (500 RPD), `gemini-4-hydrogen` / `gemini-3.8-flash` / `gemini-3.6-flash` / `gemini-3-flash-preview` (80 RPD combined), `gemma-4-31b-it` / `gemma-4-26b-a4b-it` (28,800 RPD combined), plus 4× Gemini Studio TTS models (40 RPD) and `gemini-3.5-transcribe` (25 RPD).
2. **Groq (`GROQ_API_KEY`)** — `openai/gpt-oss-120b` (500 tps), `qwen/qwen3.8-27b` (vision + Arabic, 450 tps), `openai/gpt-oss-20b` (1000 tps), `whisper-large-v3-turbo` STT, and Canopy Labs Orpheus TTS (`orpheus-arabic-saudi`, `orpheus-v1-english`).
3. **NVIDIA NIM (`NVIDIA_API_KEY`)** — `nvidia/nemotron-3.5-super-vl-120b-a12b`, `nvidia/nemotron-3.5-lightning-30b-a3b`, `nvidia/nemotron-3-ultra-550b-a55b`, `mistralai/mistral-large-4-1t-a52b`, `google/gemma-4-31b-it` (~1K RPD free).
4. **OpenCode Zen (`OPENCODE_API_KEY`)** — All 11 `$0.00` free models (`deepseek-v4.1-flash-free`, `nemotron-3.5-super-vl-free`, `mimo-v2.6-flash-free`, `hy4-flash-free`, `longcat-2.5-free`, `nemotron-3.5-lightning-free`, `big-pickle`, `flint-40b-free`, `beam-free`, `iceman-free`, `tidepool-alpha-free`).
5. **Cloudflare Workers AI (`CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`)** — `@cf/black-forest-labs/flux-1-schnell` art + `@cf/meta/llama-3.3-70b-instruct-fp8-fast` LLM (10K free neurons/day).
6. **Stable Horde (`STABLE_HORDE_API_KEY`)** — Free community FLUX/Stable Diffusion art & WhatsApp WebP stickers.
7. **Fish Audio (`FISH_AUDIO_API_KEY`)** — `s2.1-pro-free` native `.opus` TTS (`ar-EG` / `en`, Arabic voice library lookup).
8. **Cartesia Sonic (`CARTESIA_API_KEY`)** — `sonic-3.6` / `sonic-3` (`Cartesia-Version: 2026-08-14`, Arabic Huda voice `002622d8-19d0-4567-a16a-f99c7397c062`).
9. **Tavily + Serper + Jina (`TAVILY_API_KEY`, `SERPER_API_KEY`, `JINA_API_KEY`)** — Tavily `/search` (general/news/finance + `time_range`) & `/extract` Markdown fallback, Serper Google `/search` & `/news`, Jina Reader `r.jina.ai` & Search `s.jina.ai`, plus keyless Bing RSS and DuckDuckGo.

**100% Unlimited Local Fallbacks:** Python `edge-tts` (`ar-EG-ShakirNeural`, `ar-EG-SalmaNeural`, `en-US-AndrewNeural`), `FFmpeg 8.1` `libopus` (`-ar 48000 -ac 1 -b:a 32k -application voip -f ogg` `.opus` PTT + `512x512` WebP stickers), offline `faster-whisper`, Playwright Chrome (website desktop+mobile audit & RTL PDFs), `pypdf`, and native Node 25 `node:sqlite`.
