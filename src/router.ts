import { getConfig } from './config.js';

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface MediaPart {
  mimeType: string;
  base64: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: ToolCall[];
  toolCallId?: string;
  toolName?: string;
  media?: MediaPart[];
}

export interface RouterResponse {
  text: string;
  toolCalls: ToolCall[];
  provider: string;
  model: string;
}

export class NoConfiguredProviderError extends Error {
  constructor(
    message = 'No valid free AI API key is configured in NTFS-locked bot/.env yet (Google AI Studio, Groq, NVIDIA NIM, OpenCode Zen, or Cloudflare Workers AI).'
  ) {
    super(message);
    this.name = 'NoConfiguredProviderError';
  }
}

type ProviderKind = 'gemini' | 'groq' | 'nvidia' | 'opencode' | 'cloudflare';

interface Candidate {
  id: string;
  provider: ProviderKind;
  model: string;
  apiKey: string;
  endpoint?: string;
  supportsImages: boolean;
  supportsPdf: boolean;
  supportsTools: boolean;
  timeoutMs: number;
}

export class FreeModelRouter {
  private cooldowns = new Map<string, number>();
  private badKeys = new Set<string>();

  private keySig(provider: string, apiKey: string): string {
    return `${provider}:${apiKey.slice(-8)}:${apiKey.length}`;
  }

  private isCoolingDown(candidateId: string): boolean {
    const until = this.cooldowns.get(candidateId);
    if (!until) return false;
    if (Date.now() > until) {
      this.cooldowns.delete(candidateId);
      return false;
    }
    return true;
  }

  private setCooldown(candidateId: string, ms = 45_000): void {
    this.cooldowns.set(candidateId, Date.now() + ms);
  }

  private buildCandidates(opts: { hasImages: boolean; hasPdfs: boolean; preferFast?: boolean }): Candidate[] {
    const c = getConfig();
    const list: Candidate[] = [];
    const hasBackupGemini = Boolean(c.geminiApiKeyBackup && c.geminiApiKeyBackup !== c.geminiApiKey);

    const addGemini = (model: string, optsGem?: { supportsTools?: boolean; timeoutMs?: number }) => {
      if (c.geminiApiKey) {
        list.push({
          id: `gemini:${model}`,
          provider: 'gemini',
          model,
          apiKey: c.geminiApiKey,
          supportsImages: true,
          supportsPdf: true,
          supportsTools: optsGem?.supportsTools ?? true,
          timeoutMs: optsGem?.timeoutMs ?? 24_000,
        });
      }
      if (hasBackupGemini) {
        list.push({
          id: `gemini-bkp:${model}`,
          provider: 'gemini',
          model,
          apiKey: c.geminiApiKeyBackup,
          supportsImages: true,
          supportsPdf: true,
          supportsTools: optsGem?.supportsTools ?? true,
          timeoutMs: optsGem?.timeoutMs ?? 24_000,
        });
      }
    };

    const addOpenAI = (
      provider: Exclude<ProviderKind, 'gemini'>,
      model: string,
      apiKey: string,
      endpoint: string,
      optsOA?: { supportsImages?: boolean; supportsTools?: boolean; timeoutMs?: number }
    ) => {
      if (!apiKey) return;
      list.push({
        id: `${provider}:${model}`,
        provider,
        model,
        apiKey,
        endpoint,
        supportsImages: optsOA?.supportsImages ?? false,
        supportsPdf: false,
        supportsTools: optsOA?.supportsTools ?? true,
        timeoutMs: optsOA?.timeoutMs ?? 28_000,
      });
    };

    const addOpenCode = (model: string, supportsImages = false) =>
      addOpenAI('opencode', model, c.opencodeApiKey, 'https://opencode.ai/zen/v1/chat/completions', {
        supportsImages,
        timeoutMs: 28_000,
      });

    if (opts.preferFast) {
      addGemini('gemini-3.5-flash-lite', { timeoutMs: 18_000 });
      addGemini('gemini-3.1-flash-lite', { timeoutMs: 18_000 });
      addOpenAI('groq', 'openai/gpt-oss-20b', c.groqApiKey, 'https://api.groq.com/openai/v1/chat/completions');
      addOpenAI('groq', 'qwen/qwen3.8-27b', c.groqApiKey, 'https://api.groq.com/openai/v1/chat/completions', {
        supportsImages: true,
      });
      addOpenCode('deepseek-v4.1-flash-free', true);
      addOpenCode('nemotron-3.5-lightning-free');
      addGemini('gemma-4-31b-it', { supportsTools: false, timeoutMs: 18_000 });
      addGemini('gemma-4-26b-a4b-it', { supportsTools: false, timeoutMs: 18_000 });
    } else {
      // Tier 1: Google AI Studio (1,000 RPD Flash-Lite + 80 RPD Gemini 4/3.x Flagships)
      addGemini('gemini-3.5-flash-lite', { timeoutMs: 22_000 });
      addGemini('gemini-3.1-flash-lite', { timeoutMs: 22_000 });
      addGemini('gemini-4-hydrogen', { timeoutMs: 22_000 });
      addGemini('gemini-3.8-flash', { timeoutMs: 18_000 });
      addGemini('gemini-3.6-flash', { timeoutMs: 20_000 });
      addGemini('gemini-3-flash-preview', { timeoutMs: 20_000 });

      if (opts.hasImages && !opts.hasPdfs) {
        addOpenAI('groq', 'qwen/qwen3.8-27b', c.groqApiKey, 'https://api.groq.com/openai/v1/chat/completions', {
          supportsImages: true,
        });
        addOpenAI(
          'nvidia',
          'nvidia/nemotron-3.5-super-vl-120b-a12b',
          c.nvidiaApiKey,
          'https://integrate.api.nvidia.com/v1/chat/completions',
          { supportsImages: true }
        );
        addOpenCode('nemotron-3.5-super-vl-free', true);
        addOpenCode('deepseek-v4.1-flash-free', true);
      }

      // Tier 2: Groq Ultra-Fast LPU (1K RPD each, 500-1000 tps)
      addOpenAI('groq', 'openai/gpt-oss-120b', c.groqApiKey, 'https://api.groq.com/openai/v1/chat/completions');
      addOpenAI('groq', 'qwen/qwen3.8-27b', c.groqApiKey, 'https://api.groq.com/openai/v1/chat/completions', {
        supportsImages: true,
      });
      addOpenAI('groq', 'openai/gpt-oss-20b', c.groqApiKey, 'https://api.groq.com/openai/v1/chat/completions');

      // Tier 3: NVIDIA NIM (~1K RPD no-card active models)
      addOpenAI(
        'nvidia',
        'nvidia/nemotron-3.5-super-vl-120b-a12b',
        c.nvidiaApiKey,
        'https://integrate.api.nvidia.com/v1/chat/completions',
        { supportsImages: true }
      );
      addOpenAI('nvidia', 'nvidia/nemotron-3.5-lightning-30b-a3b', c.nvidiaApiKey, 'https://integrate.api.nvidia.com/v1/chat/completions');
      addOpenAI('nvidia', 'nvidia/nemotron-3-ultra-550b-a55b', c.nvidiaApiKey, 'https://integrate.api.nvidia.com/v1/chat/completions');
      addOpenAI('nvidia', 'mistralai/mistral-large-4-1t-a52b', c.nvidiaApiKey, 'https://integrate.api.nvidia.com/v1/chat/completions');
      addOpenAI('nvidia', 'google/gemma-4-31b-it', c.nvidiaApiKey, 'https://integrate.api.nvidia.com/v1/chat/completions', {
        supportsTools: false,
      });

      // Tier 4: ALL 11 OpenCode Zen $0.00 Free Models
      addOpenCode('deepseek-v4.1-flash-free', true);
      addOpenCode('nemotron-3.5-super-vl-free', true);
      addOpenCode('mimo-v2.6-flash-free');
      addOpenCode('hy4-flash-free', true);
      addOpenCode('longcat-2.5-free', true);
      addOpenCode('nemotron-3.5-lightning-free');
      addOpenCode('big-pickle');
      addOpenCode('flint-40b-free');
      addOpenCode('beam-free');
      addOpenCode('iceman-free');
      addOpenCode('tidepool-alpha-free', true);

      // Tier 5: Cloudflare Workers AI LLM (10,000 free neurons/day)
      if (c.cloudflareAccountId && c.cloudflareApiToken) {
        addOpenAI(
          'cloudflare',
          '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
          c.cloudflareApiToken,
          `https://api.cloudflare.com/client/v4/accounts/${c.cloudflareAccountId}/ai/v1/chat/completions`
        );
      }

      // Tier 6: 28,800 RPD Google AI Studio Gemma 4 Safety Net
      addGemini('gemma-4-31b-it', { supportsTools: false, timeoutMs: 22_000 });
      addGemini('gemma-4-26b-a4b-it', { supportsTools: false, timeoutMs: 22_000 });
    }

    return list.filter((cand) => {
      if (opts.hasPdfs && !cand.supportsPdf) return false;
      if (opts.hasImages && !cand.supportsImages) return false;
      if (this.badKeys.has(this.keySig(cand.provider, cand.apiKey))) return false;
      if (this.isCoolingDown(cand.id)) return false;
      return true;
    });
  }

  async chatWithTools(params: {
    system: string;
    messages: ChatMessage[];
    tools?: ToolDefinition[];
    preferFast?: boolean;
    temperature?: number;
  }): Promise<RouterResponse> {
    const hasImages = params.messages.some((m) => m.media?.some((x) => x.mimeType.startsWith('image/')));
    const hasPdfs = params.messages.some((m) => m.media?.some((x) => x.mimeType === 'application/pdf'));

    let candidates = this.buildCandidates({ hasImages, hasPdfs, preferFast: params.preferFast });
    if (candidates.length === 0 && (hasImages || hasPdfs)) {
      candidates = this.buildCandidates({ hasImages: false, hasPdfs: false, preferFast: params.preferFast });
    }
    if (candidates.length === 0) {
      throw new NoConfiguredProviderError();
    }

    const errors: string[] = [];
    for (const cand of candidates) {
      try {
        if (cand.provider === 'gemini') {
          return await this.callGemini(cand, params);
        }
        return await this.callOpenAICompat(cand, params);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/aborted|timeout/i.test(msg)) {
          this.setCooldown(cand.id, 45_000);
        }
        errors.push(`${cand.id}: ${msg}`);
      }
    }

    throw new Error(`All configured AI providers failed: ${errors.join(' | ')}`);
  }

  async testAnyProvider(): Promise<{ ok: boolean; provider?: string; model?: string; reply?: string; error?: string }> {
    try {
      const res = await this.chatWithTools({
        system: 'Reply in 4 words max in casual Egyptian Arabic like a close friend, never like customer support.',
        messages: [{ role: 'user', content: 'أهلاً يا صاحبي، شغال؟' }],
        preferFast: false,
      });
      return { ok: true, provider: res.provider, model: res.model, reply: res.text };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  private async callGemini(
    cand: Candidate,
    params: { system: string; messages: ChatMessage[]; tools?: ToolDefinition[]; temperature?: number }
  ): Promise<RouterResponse> {
    const contents: Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }> = [];

    for (const msg of params.messages) {
      if (msg.role === 'user') {
        const parts: Array<Record<string, unknown>> = [];
        if (msg.content) parts.push({ text: msg.content });
        if (msg.media) {
          for (const m of msg.media) {
            parts.push({ inlineData: { mimeType: m.mimeType, data: m.base64 } });
          }
        }
        if (parts.length > 0) contents.push({ role: 'user', parts });
      } else if (msg.role === 'assistant') {
        const parts: Array<Record<string, unknown>> = [];
        if (msg.content) parts.push({ text: msg.content });
        if (msg.toolCalls) {
          for (const tc of msg.toolCalls) {
            parts.push({ functionCall: { name: tc.name, args: tc.arguments } });
          }
        }
        if (parts.length > 0) contents.push({ role: 'model', parts });
      } else if (msg.role === 'tool') {
        let parsedResp: unknown = { result: msg.content };
        try {
          parsedResp = JSON.parse(msg.content);
        } catch {
          parsedResp = { result: msg.content };
        }
        contents.push({
          role: 'user',
          parts: [
            {
              functionResponse: {
                name: msg.toolName || 'tool',
                response: typeof parsedResp === 'object' && parsedResp !== null ? parsedResp : { result: parsedResp },
              },
            },
          ],
        });
      }
    }

    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: params.system }] },
      contents,
      generationConfig: {
        temperature: params.temperature ?? 0.75,
        maxOutputTokens: 2048,
      },
    };

    if (params.tools && params.tools.length > 0 && cand.supportsTools) {
      body.tools = [
        {
          functionDeclarations: params.tools.map((t) => ({
            name: t.name,
            description: t.description,
            parameters: t.parameters,
          })),
        },
      ];
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${cand.model}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cand.apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(cand.timeoutMs),
    });

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 400 && /API key not valid|API_KEY_INVALID/i.test(errText)) {
        this.badKeys.add(this.keySig(cand.provider, cand.apiKey));
      } else if (res.status === 401 || res.status === 403) {
        this.badKeys.add(this.keySig(cand.provider, cand.apiKey));
      } else if (res.status === 404 || res.status === 410) {
        this.setCooldown(cand.id, 600_000);
      } else if (res.status === 429) {
        const isDaily = /PerDay|RESOURCE_EXHAUSTED|daily/i.test(errText);
        this.setCooldown(cand.id, isDaily ? 300_000 : 60_000);
      } else if (res.status === 503) {
        this.setCooldown(cand.id, 45_000);
      }
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            functionCall?: { name: string; args?: Record<string, unknown> };
          }>;
        };
      }>;
    };

    const parts = json.candidates?.[0]?.content?.parts || [];
    const textParts: string[] = [];
    const toolCalls: ToolCall[] = [];

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.text) textParts.push(p.text);
      if (p.functionCall) {
        toolCalls.push({
          id: `gem_${Date.now()}_${i}`,
          name: p.functionCall.name,
          arguments: p.functionCall.args || {},
        });
      }
    }

    return {
      text: textParts.join('\n').trim(),
      toolCalls,
      provider: cand.provider,
      model: cand.model,
    };
  }

  private async callOpenAICompat(
    cand: Candidate,
    params: { system: string; messages: ChatMessage[]; tools?: ToolDefinition[]; temperature?: number }
  ): Promise<RouterResponse> {
    const outMessages: Array<Record<string, unknown>> = [{ role: 'system', content: params.system }];

    for (const msg of params.messages) {
      if (msg.role === 'user') {
        const imgs = (msg.media || []).filter((m) => m.mimeType.startsWith('image/'));
        if (cand.supportsImages && imgs.length > 0) {
          const contentParts: Array<Record<string, unknown>> = [];
          if (msg.content) contentParts.push({ type: 'text', text: msg.content });
          for (const img of imgs) {
            contentParts.push({
              type: 'image_url',
              image_url: { url: `data:${img.mimeType};base64,${img.base64}` },
            });
          }
          outMessages.push({ role: 'user', content: contentParts });
        } else {
          outMessages.push({ role: 'user', content: msg.content || '(media attached)' });
        }
      } else if (msg.role === 'assistant') {
        const item: Record<string, unknown> = {
          role: 'assistant',
          content: msg.content || null,
        };
        if (msg.toolCalls && msg.toolCalls.length > 0) {
          item.tool_calls = msg.toolCalls.map((tc) => ({
            id: tc.id,
            type: 'function',
            function: {
              name: tc.name,
              arguments: JSON.stringify(tc.arguments),
            },
          }));
        }
        outMessages.push(item);
      } else if (msg.role === 'tool') {
        outMessages.push({
          role: 'tool',
          tool_call_id: msg.toolCallId || 'call_0',
          content: msg.content,
        });
      }
    }

    const body: Record<string, unknown> = {
      model: cand.model,
      messages: outMessages,
      temperature: params.temperature ?? 0.75,
      max_tokens: 1800,
    };

    if (params.tools && params.tools.length > 0 && cand.supportsTools) {
      body.tools = params.tools.map((t) => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }));
      body.tool_choice = 'auto';
    }

    const res = await fetch(cand.endpoint!, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cand.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(cand.timeoutMs),
    });

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 401 || res.status === 402 || res.status === 403) {
        this.badKeys.add(this.keySig(cand.provider, cand.apiKey));
      } else if (res.status === 404 || res.status === 410) {
        this.setCooldown(cand.id, 600_000);
      } else if (res.status === 429) {
        const isDaily = /PerDay|RESOURCE_EXHAUSTED|daily/i.test(errText);
        this.setCooldown(cand.id, isDaily ? 300_000 : 60_000);
      } else if (res.status === 503) {
        this.setCooldown(cand.id, 45_000);
      }
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            function: { name: string; arguments: string };
          }>;
        };
      }>;
    };

    const msg = json.choices?.[0]?.message;
    const toolCalls: ToolCall[] = (msg?.tool_calls || []).map((tc) => {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.function.arguments || '{}') as Record<string, unknown>;
      } catch {
        args = {};
      }
      return {
        id: tc.id,
        name: tc.function.name,
        arguments: args,
      };
    });

    return {
      text: (msg?.content || '').trim(),
      toolCalls,
      provider: cand.provider,
      model: cand.model,
    };
  }
}
