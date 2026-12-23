# NASU AI — Curated Skills Library

Only the skills genuinely needed to build an **Instinct-like, human-sounding, free and practically unlimited personal AI assistant on WhatsApp** were brought into or created inside this directory. Unrelated coding-project docs (e.g. `Downloads/AGENTS.md` for El 3awatleya web) and unused SaaS/plugin skills were intentionally excluded.

## 1. Human Voice, Tone & Anti-AI Personality (`human-voice/`)

| Skill | Origin | Role in Your Assistant |
|---|---|---|
| [instinct-persona-voice](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/human-voice/instinct-persona-voice/SKILL.md) | **Custom for NASU AI** (distilled from your 56-page Master PDF & `_chat.txt`) | Core system prompt, 4 language registers (English, Clear Arabic, Egyptian Arabic, Egyptian Franco), observational humor, callbacks, serious-moment switching, WhatsApp pacing, storytelling ("القصة اليومية"). |
| [humanizer](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/human-voice/humanizer/SKILL.md) | `Downloads/SKILL.md` | Strips 29 AI writing tells (`delve`, em-dash spam, significance inflation, sycophantic openers, rule of three) and adds rhythm/soul. |
| [avoid-ai-writing](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/human-voice/avoid-ai-writing/SKILL.md) | `.gemini/config/skills/avoid-ai-writing` | Editorial 21-category AI-ism detector and second-pass audit checklist for long documents and drafts. |
| [anti-sycophancy-mode06](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/human-voice/anti-sycophancy-mode06/SKILL.md) | `Downloads/SKILL (1).md` | Prevents fake agreement, flattery, opinion-flipping under user pushback, and inflated critique scores. |
| [anti-sycophancy-loops](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/human-voice/anti-sycophancy-loops/SKILL.md) | `Downloads/SKILL (2).md` | Stops apology-and-repeat loops after user corrections; enforces verify-before-claiming-done. |
| [character-consistency](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/human-voice/character-consistency/SKILL.md) | `.gemini/config/skills/llm-npc-dialogue` | Keeps stateless LLMs stateful across hundreds of turns without breaking character or drifting tone. |

## 2. Agent Brain, Memory, Permissions & Scheduling (`agent-core/`)

| Skill | Origin | Role in Your Assistant |
|---|---|---|
| [instinct-agent-protocol](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/agent-core/instinct-agent-protocol/SKILL.md) | **Custom for NASU AI** (distilled from Master PDF Part I & `_chat.txt`) | 5-stage Understand → Ground → Act → Check → Report loop, 4 approval gates (speaking, spending, sharing, accounts/crons), honest failure reporting. |
| [conversation-memory](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/agent-core/conversation-memory/SKILL.md) | `.gemini/config/skills/conversation-memory` | Tiered memory architecture (buffer, short-term, long-term, entity facts about people/places/tasks) with importance scoring & consolidation. |
| [agent-memory-systems](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/agent-core/agent-memory-systems/SKILL.md) | `.gemini/config/skills/agent-memory-systems` | Semantic, episodic, and procedural memory design, conflict resolution, and retrieval hygiene. |
| [autonomous-agent-patterns](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/agent-core/autonomous-agent-patterns/SKILL.md) | `.gemini/config/skills/autonomous-agent-patterns` | Tool-calling loops, strict scoped permissions, and safe browser/filesystem boundaries. |
| [agent-self-scheduling](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/agent-core/agent-self-scheduling/SKILL.md) | `.gemini/config/skills/agent-self-scheduling` | Cron timers, one-shot alarms, heartbeats, overlap locks, and silent-when-nothing-due discipline. |

## 3. WhatsApp Transport & Multimodal Voice/Media (`whatsapp-and-media/`)

| Skill | Origin | Role in Your Assistant |
|---|---|---|
| [whatsapp-baileys-personal](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/whatsapp-and-media/whatsapp-baileys-personal/SKILL.md) | **Custom for NASU AI** | $0 personal WhatsApp Web integration via Baileys: owner allowlist, JID/LID matching, anti-loop, multi-message debounce, typing/recording indicators, stickers/PDFs/PTT voice notes. |
| [whatsapp-cloud-api](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/whatsapp-and-media/whatsapp-cloud-api/SKILL.md) | `.gemini/config/skills/whatsapp-cloud-api` | Official Meta Cloud API reference (zero ban risk option, webhook HMAC security, 24-hour free service window rules). |
| [egyptian-voice-notes-tts](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/whatsapp-and-media/egyptian-voice-notes-tts/SKILL.md) | **Custom for NASU AI** | Groq Whisper STT + Gemini 2.5 Flash Preview TTS (30 expressive voices, `ar-EG`, multi-speaker) + unlimited Edge-TTS fallback + FFmpeg 8.1 Opus PTT & multi-voice stitching. |
| [voice-agents](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/whatsapp-and-media/voice-agents/SKILL.md) | `.gemini/config/skills/voice-agents` | Voice pipeline design, latency optimization, and spoken text normalization patterns. |

## 4. Free & Unlimited AI Infrastructure (`free-unlimited-stack/`)

| Skill | Origin | Role in Your Assistant |
|---|---|---|
| [free-model-router](file:///c:/Users/abdal/Downloads/NASU%20AI/skills/free-unlimited-stack/free-model-router/SKILL.md) | **Custom for NASU AI** | Multi-provider free-tier fallback router (Google AI Studio + Groq + OpenRouter `:free` + Cloudflare/Pollinations + Playwright) with 429 cooldowns and token-budgeting. |
