import type { Env } from './env.js';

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
  thoughtSignature?: string;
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
  tried: string[];
}

function coerceSchemaArg(toolDef: ToolDefinition, key: string, rawVal: string): unknown {
  const val = rawVal.trim();
  const prop = toolDef.parameters?.properties?.[key] as { type?: string } | undefined;
  if (prop?.type === 'number' || prop?.type === 'integer') {
    const n = Number(val);
    if (val !== '' && Number.isFinite(n)) return n;
  } else if (prop?.type === 'boolean') {
    if (/^true$/i.test(val)) return true;
    if (/^false$/i.test(val)) return false;
  } else if (prop?.type === 'array' || prop?.type === 'object') {
    try {
      return JSON.parse(val);
    } catch {
      // fall through as trimmed string
    }
  }
  return val;
}

function extractXmlToolCalls(
  rawText: string,
  tools?: ToolDefinition[]
): { text: string; toolCalls: ToolCall[] } {
  if (!rawText || !tools?.length || !rawText.includes('<tool_call>')) {
    return { text: rawText, toolCalls: [] };
  }
  const found: ToolCall[] = [];
  let idx = 0;
  const cleaned = rawText.replace(/<tool_call>([\s\S]*?)<\/tool_call>/gi, (full, body: string) => {
    const fnMatch = body.match(/<function\s*=\s*([a-zA-Z0-9_]+)\s*>([\s\S]*?)(?:<\/function>|$)/i);
    if (fnMatch) {
      const fnName = fnMatch[1].trim();
      const toolDef = tools.find((t) => t.name === fnName);
      if (!toolDef) return full;
      const fnBody = fnMatch[2];
      const args: Record<string, unknown> = {};
      for (const pm of fnBody.matchAll(/<parameter\s*=\s*([a-zA-Z0-9_]+)\s*>([\s\S]*?)<\/parameter>/gi)) {
        args[pm[1].trim()] = coerceSchemaArg(toolDef, pm[1].trim(), pm[2]);
      }
      for (const blk of fnBody.matchAll(/<parameter\s*>([\s\S]*?)<\/parameter>/gi)) {
        for (const kv of blk[1].matchAll(/<([a-zA-Z0-9_]+)>([\s\S]*?)<\/\1>/gi)) {
          args[kv[1].trim()] = coerceSchemaArg(toolDef, kv[1].trim(), kv[2]);
        }
      }
      found.push({ id: `xml_${Date.now()}_${idx++}`, name: fnName, arguments: args });
      return '';
    }
    try {
      const parsed = JSON.parse(body.trim()) as { name?: string; arguments?: Record<string, unknown> };
      if (parsed?.name && tools.some((t) => t.name === parsed.name)) {
        found.push({
          id: `xml_${Date.now()}_${idx++}`,
          name: parsed.name,
          arguments: parsed.arguments && typeof parsed.arguments === 'object' ? parsed.arguments : {},
        });
        return '';
      }
    } catch {
      // ignore non-JSON body
    }
    return full;
  });
  return { text: cleaned.trim(), toolCalls: found };
}

export function sanitizeLeakedToolJson(raw: string): string {
  let out = String(raw || '').trim();
  if (!out) return '';
  // Recover text if Groq / OpenAI-compat model output JSON like {"action":"send_voice_note","content":"..."}
  if (out.startsWith('{') && /"(?:action|tool|name|content|text)"\s*:/.test(out)) {
    try {
      const parsed = JSON.parse(out) as Record<string, unknown>;
      const recovered = parsed.content || parsed.text || parsed.message || parsed.reply;
      if (typeof recovered === 'string' && recovered.trim()) {
        return recovered.trim();
      }
      if (parsed.arguments && typeof parsed.arguments === 'object') {
        const argTxt = (parsed.arguments as Record<string, unknown>).text || (parsed.arguments as Record<string, unknown>).message;
        if (typeof argTxt === 'string' && argTxt.trim()) return argTxt.trim();
      }
    } catch {
      const m = out.match(/"(?:content|text|message)"\s*:\s*"((?:[^"\\]|\\.)*)/);
      if (m?.[1]) {
        return m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').trim();
      }
    }
  }
  out = out.replace(/<tool_call>[\s\S]*?(?:<\/tool_call>|$)/gi, '').trim();
  // Strip any inline or trailing leaked tool-call JSON blocks (handles nested {} like arguments:{})
  const leakRe = /\{\s*"(?:action|tool|name|tool_calls)"\s*:/g;
  let leakMatch: RegExpExecArray | null;
  while ((leakMatch = leakRe.exec(out)) !== null) {
    const start = leakMatch.index;
    let depth = 0;
    let inStr = false;
    let esc = false;
    let end = out.length;
    for (let i = start; i < out.length; i++) {
      const ch = out[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
      } else {
        if (ch === '"') inStr = true;
        else if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            end = i + 1;
            break;
          }
        }
      }
    }
    out = `${out.slice(0, start)}${out.slice(end)}`.trim();
    leakRe.lastIndex = 0;
  }
  if (/^[\s{}[\]]+$/.test(out)) return '';
  out = out.replace(/(?:\s*\})+\s*$/, '').trim();
  return out;
}

function finalizeProviderResult(
  rawText: string,
  toolCalls: ToolCall[],
  cand: Candidate,
  tools?: ToolDefinition[]
): Omit<RouterResponse, 'tried'> {
  let text = sanitizeLeakedToolJson(rawText.trim());
  let finalCalls = toolCalls;
  if (finalCalls.length === 0 && tools?.length && rawText.includes('<tool_call>')) {
    const parsed = extractXmlToolCalls(rawText, tools);
    if (parsed.toolCalls.length > 0) {
      text = sanitizeLeakedToolJson(parsed.text);
      finalCalls = parsed.toolCalls;
    }
  }
  if (finalCalls.length === 0 && !text.trim()) {
    throw new Error('Empty response from model');
  }
  return { text, toolCalls: finalCalls, provider: cand.provider, model: cand.model };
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

// Module-level cooldown memory so warm Worker isolates skip rate-limited models immediately
const MODULE_COOLDOWNS = new Map<string, number>();
const MODULE_DAILY_EXHAUSTED = new Map<string, number>();
const MODULE_BAD_KEYS = new Set<string>();

export class EdgeModelRouter {
  constructor(private readonly env: Env) { }

  private keySig(provider: string, apiKey: string): string {
    return `${provider}:${apiKey.slice(-8)}:${apiKey.length}`;
  }

  private isCoolingDown(id: string): boolean {
    const until = MODULE_COOLDOWNS.get(id);
    if (!until) return false;
    if (Date.now() > until) {
      MODULE_COOLDOWNS.delete(id);
      return false;
    }
    return true;
  }

  private setCooldown(id: string, ms = 45_000): void {
    MODULE_COOLDOWNS.set(id, Date.now() + ms);
  }

  private isDailyExhausted(id: string): boolean {
    const until = MODULE_DAILY_EXHAUSTED.get(id);
    if (!until) return false;
    if (Date.now() > until) {
      MODULE_DAILY_EXHAUSTED.delete(id);
      return false;
    }
    return true;
  }

  private setDailyExhausted(id: string, ms = 1_800_000): void {
    MODULE_DAILY_EXHAUSTED.set(id, Date.now() + ms);
  }

  private buildCandidates(opts: {
    hasImages: boolean;
    hasPdfs: boolean;
    preferFast?: boolean;
    preferredModels?: string[];
  }): Candidate[] {
    const e = this.env;
    const gemKey = (e.GEMINI_API_KEY || '').trim();
    const gemBkp = (e.GEMINI_API_KEY_BACKUP || '').trim();
    const groqKey = (e.GROQ_API_KEY || '').trim();
    const nvidiaKey = (e.NVIDIA_API_KEY || '').trim();
    const ocKey = (e.OPENCODE_API_KEY || '').trim();
    const cfAcc = (e.CLOUDFLARE_ACCOUNT_ID || '').trim();
    const cfTok = (e.CLOUDFLARE_API_TOKEN || '').trim();

    const list: Candidate[] = [];
    const hasBackup = Boolean(gemBkp && gemBkp !== gemKey);

    const addGeminiOne = (
      model: string,
      useBackup: boolean,
      optsGem?: { supportsTools?: boolean; timeoutMs?: number }
    ) => {
      const key = useBackup ? gemBkp : gemKey;
      if (!key || (useBackup && !hasBackup)) return;
      list.push({
        id: `${useBackup ? 'gemini-bkp' : 'gemini'}:${model}`,
        provider: 'gemini',
        model,
        apiKey: key,
        supportsImages: true,
        supportsPdf: true,
        supportsTools: optsGem?.supportsTools ?? true,
        timeoutMs: optsGem?.timeoutMs ?? 20_000,
      });
    };

    const addGemini = (model: string, optsGem?: { supportsTools?: boolean; timeoutMs?: number }) => {
      addGeminiOne(model, false, optsGem);
      addGeminiOne(model, true, optsGem);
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
        timeoutMs: optsOA?.timeoutMs ?? 22_000,
      });
    };

    const addOpenCode = (model: string, supportsImages = false) =>
      addOpenAI('opencode', model, ocKey, 'https://opencode.ai/zen/v1/chat/completions', {
        supportsImages,
        timeoutMs: 18_000,
      });

    const nvidiaEndpoint = 'https://integrate.api.nvidia.com/v1/chat/completions';
    const groqEndpoint = 'https://api.groq.com/openai/v1/chat/completions';

    if (opts.preferFast) {
      // Requested fast default queue: Flash-Lite 3.5 & Lite -> Qwen -> Gemma 4 26B -> GPT-OSS 120B
      addGemini('gemini-3.5-flash-lite', { timeoutMs: 10_000 });
      addGemini('gemini-3.1-flash-lite', { timeoutMs: 9_000 });
      addOpenAI('groq', 'qwen/qwen3.8-27b', groqKey, groqEndpoint, { supportsImages: true, timeoutMs: 9_000 });
      addGemini('gemma-4-26b-a4b-it', { supportsTools: false, timeoutMs: 9_000 });
      addOpenAI('groq', 'openai/gpt-oss-120b', groqKey, groqEndpoint, { timeoutMs: 10_000 });
      addGeminiOne('gemini-3.8-flash', false, { timeoutMs: 12_000 });
      addGeminiOne('gemini-3-flash-preview', false, { timeoutMs: 10_000 });
      addOpenAI('groq', 'openai/gpt-oss-20b', groqKey, groqEndpoint, { timeoutMs: 8_000 });
      if (cfAcc && cfTok) {
        addOpenAI(
          'cloudflare',
          '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
          cfTok,
          `https://api.cloudflare.com/client/v4/accounts/${cfAcc}/ai/v1/chat/completions`,
          { supportsTools: false, timeoutMs: 8_000 }
        );
      }
    } else {
      // Requested default queue: Flash-Lite 3.5 & Lite -> Qwen -> Gemma 4 26B -> GPT-OSS 120B -> backups
      addGemini('gemini-3.5-flash-lite', { timeoutMs: 16_000 });
      addGemini('gemini-3.1-flash-lite', { timeoutMs: 16_000 });
      addOpenAI('groq', 'qwen/qwen3.8-27b', groqKey, groqEndpoint, { supportsImages: true });
      addGemini('gemma-4-26b-a4b-it', { supportsTools: false, timeoutMs: 18_000 });
      addOpenAI('groq', 'openai/gpt-oss-120b', groqKey, groqEndpoint);

      // Secondary Fast Workhorse Backups
      addGemini('gemini-3.8-flash', { timeoutMs: 16_000 });
      addGemini('gemini-4-hydrogen', { timeoutMs: 18_000 });
      addGemini('gemini-3.6-flash', { timeoutMs: 18_000 });
      addGemini('gemini-3-flash-preview', { timeoutMs: 18_000 });
      addOpenCode('deepseek-v4.1-flash-free', true);
      addOpenAI('groq', 'openai/gpt-oss-20b', groqKey, groqEndpoint);
      addOpenCode('mimo-v2.6-flash-free');
      addOpenCode('hy4-flash-free', true);
      addOpenCode('longcat-2.5-free', true);
      addOpenCode('nemotron-3.5-super-vl-free', true);
      addOpenCode('nemotron-3.5-lightning-free');

      // Cloudflare Llama 3.3 70B (no tool schema — avoids CF 19-tool payload rejections)
      if (cfAcc && cfTok) {
        addOpenAI(
          'cloudflare',
          '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
          cfTok,
          `https://api.cloudflare.com/client/v4/accounts/${cfAcc}/ai/v1/chat/completions`,
          { supportsTools: false }
        );
      }

      // Mid NVIDIA & Extra OpenCode Free Fallbacks
      addOpenAI('nvidia', 'nvidia/nemotron-3.5-super-vl-120b-a12b', nvidiaKey, nvidiaEndpoint, { supportsImages: true });
      addOpenAI('nvidia', 'nvidia/nemotron-3.5-lightning-30b-a3b', nvidiaKey, nvidiaEndpoint);
      addOpenCode('flint-40b-free');
      addOpenCode('big-pickle');
      addOpenCode('beam-free');
      addOpenCode('iceman-free');
      addOpenCode('tidepool-alpha-free', true);

      // Last-Resort Fallbacks
      addOpenAI('nvidia', 'mistralai/mistral-large-4-1t-a52b', nvidiaKey, nvidiaEndpoint);
      addOpenAI('nvidia', 'nvidia/nemotron-3-ultra-550b-a55b', nvidiaKey, nvidiaEndpoint);
    }

    const prefList = (opts.preferredModels || []).map((s) => s.trim()).filter((s) => s && s !== 'auto');
    const prefSet = new Set(prefList);
    const filtered = list.filter((cand) => {
      if (opts.hasPdfs && !cand.supportsPdf) return false;
      if (opts.hasImages && !cand.supportsImages) return false;
      if (MODULE_BAD_KEYS.has(this.keySig(cand.provider, cand.apiKey))) return false;
      if (this.isDailyExhausted(cand.id)) return false;
      const isPinned = prefSet.has(cand.model);
      if (!isPinned && this.isCoolingDown(cand.id)) return false;
      return true;
    });

    if (prefList.length > 0) {
      const prioritized: Candidate[] = [];
      for (const targetModel of prefList) {
        for (const c of filtered) {
          if (c.model === targetModel && !prioritized.includes(c)) prioritized.push(c);
        }
      }
      const rest = filtered.filter((c) => !prefSet.has(c.model));
      return [...prioritized, ...rest];
    }
    return filtered;
  }

  async chatWithTools(params: {
    system: string;
    messages: ChatMessage[];
    tools?: ToolDefinition[];
    preferFast?: boolean;
    preferredModels?: string[];
    temperature?: number;
    deadlineMs?: number;
  }): Promise<RouterResponse> {
    const hasImages = params.messages.some((m) => m.media?.some((x) => x.mimeType.startsWith('image/')));
    const hasPdfs = params.messages.some((m) => m.media?.some((x) => x.mimeType === 'application/pdf'));

    let candidates = this.buildCandidates({
      hasImages,
      hasPdfs,
      preferFast: params.preferFast,
      preferredModels: params.preferredModels,
    });
    if (candidates.length === 0 && (hasImages || hasPdfs)) {
      candidates = this.buildCandidates({
        hasImages: false,
        hasPdfs: false,
        preferFast: params.preferFast,
        preferredModels: params.preferredModels,
      });
    }
    if (candidates.length === 0) {
      throw new Error('No AI providers available right now.');
    }
    if (params.tools?.length) {
      const withTools = candidates.filter((c) => c.supportsTools);
      const withoutTools = candidates.filter((c) => !c.supportsTools);
      candidates = [...withTools, ...withoutTools];
    }

    const tried: string[] = [];
    const errors: string[] = [];
    const prefSet = new Set((params.preferredModels || []).map((s) => s.trim()).filter((s) => s && s !== 'auto'));

    const MAX_TOOL_ATTEMPTS = 8;
    let attempts = 0;
    let subrequestHit = false;

    const stepParamsFor = (
      base: typeof params,
      candTimeout: number
    ): (typeof params & { timeoutMs?: number }) | null => {
      if (!params.deadlineMs) return base;
      const rem = params.deadlineMs - Date.now();
      if (rem < 1500) return null;
      return { ...base, timeoutMs: Math.min(candTimeout, Math.max(3000, rem)) };
    };

    for (const cand of candidates) {
      if (attempts >= MAX_TOOL_ATTEMPTS || subrequestHit) break;
      const stepParams = stepParamsFor(params, cand.timeoutMs);
      if (!stepParams) break;
      attempts++;
      const isPinned = prefSet.has(cand.model);
      try {
        const res =
          cand.provider === 'gemini'
            ? await this.callGemini(cand, stepParams)
            : await this.callOpenAICompat(cand, stepParams);
        return { ...res, tried };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/aborted|timeout|\b429\b|\b503\b/i.test(msg)) this.setCooldown(cand.id, 45_000);
        else if (/\b404\b|NOT_FOUND/i.test(msg)) this.setCooldown(cand.id, 300_000);
        tried.push(cand.id);
        errors.push(`${cand.id}: ${msg}`);
        if (/Too many subrequests/i.test(msg)) {
          subrequestHit = true;
          break;
        }

        // For an explicitly pinned model, retry without tool schemas only on tool/schema errors
        const isToolSchemaErr = /\b400\b|tool|function|thought_signature|schema/i.test(msg);
        if (isPinned && isToolSchemaErr && params.tools?.length && cand.supportsTools && attempts < MAX_TOOL_ATTEMPTS) {
          const retryParams = stepParamsFor({ ...params, tools: undefined }, cand.timeoutMs);
          if (!retryParams) break;
          attempts++;
          try {
            const retryRes =
              cand.provider === 'gemini'
                ? await this.callGemini(cand, retryParams)
                : await this.callOpenAICompat(cand, retryParams);
            return { ...retryRes, tried };
          } catch (retryErr) {
            const retryMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
            tried.push(`${cand.id}[no-tools]`);
            errors.push(`${cand.id}[no-tools]: ${retryMsg}`);
            if (/Too many subrequests/i.test(retryMsg)) {
              subrequestHit = true;
              break;
            }
          }
        }
      }
    }

    // Dedicated tool-free safety-net pass (strip tool_calls / tool messages so non-tool models accept history cleanly)
    if (params.tools?.length && !subrequestHit) {
      const cleanMsgs: ChatMessage[] = params.messages
        .filter((m) => m.role !== 'tool')
        .map((m) => (m.role === 'assistant' ? { role: 'assistant' as const, content: m.content } : m))
        .filter((m) => m.role === 'user' || Boolean(m.content?.trim()));
      const noToolParams = { ...params, messages: cleanMsgs, tools: undefined };
      const safetyCands = this.buildCandidates({ hasImages, hasPdfs, preferFast: false });
      let safetyAttempts = 0;
      for (const cand of safetyCands) {
        if (cand.supportsTools) continue;
        if (safetyAttempts >= 2 || subrequestHit) break;
        const safeParams = stepParamsFor(noToolParams, cand.timeoutMs);
        if (!safeParams) break;
        safetyAttempts++;
        try {
          const res =
            cand.provider === 'gemini'
              ? await this.callGemini(cand, safeParams)
              : await this.callOpenAICompat(cand, safeParams);
          return { ...res, tried };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          tried.push(`${cand.id}[no-tools]`);
          errors.push(`${cand.id}: ${msg}`);
          if (/Too many subrequests/i.test(msg)) {
            subrequestHit = true;
            break;
          }
        }
      }
    }

    throw new Error(`All AI providers failed: ${errors.slice(0, 4).join(' | ')}`);
  }

  private async callGemini(
    cand: Candidate,
    params: { system: string; messages: ChatMessage[]; tools?: ToolDefinition[]; temperature?: number; timeoutMs?: number }
  ): Promise<Omit<RouterResponse, 'tried'>> {
    const contents: Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }> = [];
    const pushGeminiTurn = (role: 'user' | 'model', parts: Array<Record<string, unknown>>) => {
      if (!parts.length) return;
      if (contents.length > 0 && contents[contents.length - 1].role === role) {
        contents[contents.length - 1].parts.push(...parts);
      } else {
        contents.push({ role, parts });
      }
    };
    for (const msg of params.messages) {
      if (msg.role === 'user') {
        const parts: Array<Record<string, unknown>> = [];
        if (msg.content) parts.push({ text: msg.content });
        for (const m of msg.media || []) parts.push({ inlineData: { mimeType: m.mimeType, data: m.base64 } });
        pushGeminiTurn('user', parts);
      } else if (msg.role === 'assistant') {
        const parts: Array<Record<string, unknown>> = [];
        if (msg.content) parts.push({ text: msg.content });
        for (const tc of msg.toolCalls || []) {
          parts.push({
            functionCall: { name: tc.name, args: tc.arguments },
            thoughtSignature: tc.thoughtSignature || 'context_engineering_is_the_way_to_go',
          });
        }
        pushGeminiTurn('model', parts);
      } else if (msg.role === 'tool') {
        let parsedResp: unknown = { result: msg.content };
        try {
          parsedResp = JSON.parse(msg.content);
        } catch {
          parsedResp = { result: msg.content };
        }
        pushGeminiTurn('user', [
          {
            functionResponse: {
              name: msg.toolName || 'tool',
              response:
                typeof parsedResp === 'object' && parsedResp !== null && !Array.isArray(parsedResp)
                  ? parsedResp
                  : { result: parsedResp },
            },
          },
        ]);
      }
    }

    while (contents.length > 1 && contents[0].role === 'model') {
      contents.shift();
    }

    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: params.system }] },
      contents,
      generationConfig: { temperature: params.temperature ?? 0.45, maxOutputTokens: 4096 },
    };

    if (params.tools?.length && cand.supportsTools) {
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

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${cand.model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cand.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(params.timeoutMs ?? cand.timeoutMs),
    });

    if (!res.ok) {
      const errText = await res.text();
      if ((res.status === 400 && /API key not valid|API_KEY_INVALID/i.test(errText)) || res.status === 401 || res.status === 403) {
        MODULE_BAD_KEYS.add(this.keySig(cand.provider, cand.apiKey));
      } else if (res.status === 404 || res.status === 410) {
        this.setCooldown(cand.id, 600_000);
      } else if (res.status === 429) {
        if (/PerDay|RESOURCE_EXHAUSTED|daily/i.test(errText)) this.setDailyExhausted(cand.id, 1_800_000);
        else this.setCooldown(cand.id, 45_000);
      } else if (res.status >= 500) {
        this.setCooldown(cand.id, 45_000);
      }
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 160)}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            thoughtSignature?: string;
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
          thoughtSignature: p.thoughtSignature,
        });
      }
    }
    return finalizeProviderResult(textParts.join('\n'), toolCalls, cand, params.tools);
  }

  private async callOpenAICompat(
    cand: Candidate,
    params: { system: string; messages: ChatMessage[]; tools?: ToolDefinition[]; temperature?: number; timeoutMs?: number }
  ): Promise<Omit<RouterResponse, 'tried'>> {
    const outMessages: Array<Record<string, unknown>> = [{ role: 'system', content: params.system }];
    for (const msg of params.messages) {
      if (msg.role === 'user') {
        const imgs = (msg.media || []).filter((m) => m.mimeType.startsWith('image/'));
        if (cand.supportsImages && imgs.length > 0) {
          const contentParts: Array<Record<string, unknown>> = [];
          if (msg.content) contentParts.push({ type: 'text', text: msg.content });
          for (const img of imgs) contentParts.push({ type: 'image_url', image_url: { url: `data:${img.mimeType};base64,${img.base64}` } });
          outMessages.push({ role: 'user', content: contentParts });
        } else {
          const textVal = msg.content || '(media attached)';
          const lastOut = outMessages[outMessages.length - 1];
          if (lastOut && lastOut.role === 'user' && typeof lastOut.content === 'string') {
            lastOut.content = `${lastOut.content}\n\n${textVal}`;
          } else {
            outMessages.push({ role: 'user', content: textVal });
          }
        }
      } else if (msg.role === 'assistant') {
        const lastOut = outMessages[outMessages.length - 1];
        if (!msg.toolCalls?.length && lastOut && lastOut.role === 'assistant' && !lastOut.tool_calls && typeof lastOut.content === 'string' && msg.content) {
          lastOut.content = `${lastOut.content}\n\n${msg.content}`;
        } else {
          const item: Record<string, unknown> = { role: 'assistant', content: msg.content || null };
          if (msg.toolCalls?.length) {
            item.tool_calls = msg.toolCalls.map((tc) => ({
              id: tc.id,
              type: 'function',
              function: { name: tc.name, arguments: JSON.stringify(tc.arguments) },
            }));
          }
          outMessages.push(item);
        }
      } else if (msg.role === 'tool') {
        outMessages.push({ role: 'tool', tool_call_id: msg.toolCallId || 'call_0', content: msg.content });
      }
    }

    while (outMessages.length > 2 && outMessages[1].role === 'assistant') {
      outMessages.splice(1, 1);
    }

    const body: Record<string, unknown> = {
      model: cand.model,
      messages: outMessages,
      temperature: params.temperature ?? 0.45,
      max_tokens: 4096,
    };
    if (params.tools?.length && cand.supportsTools) {
      body.tools = params.tools.map((t) => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.parameters },
      }));
      body.tool_choice = 'auto';
    }

    const res = await fetch(cand.endpoint!, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cand.apiKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(params.timeoutMs ?? cand.timeoutMs),
    });

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 401 || res.status === 402 || res.status === 403) MODULE_BAD_KEYS.add(this.keySig(cand.provider, cand.apiKey));
      else if (res.status === 404 || res.status === 410) this.setCooldown(cand.id, 600_000);
      else if (res.status === 429) {
        if (/PerDay|RESOURCE_EXHAUSTED|daily|FreeUsageLimitError/i.test(errText)) this.setDailyExhausted(cand.id, 1_800_000);
        else this.setCooldown(cand.id, 45_000);
      }
      else if (res.status >= 500) this.setCooldown(cand.id, 45_000);
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 160)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | null; tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }> } }>;
    };
    const msg = json.choices?.[0]?.message;
    const toolCalls: ToolCall[] = (msg?.tool_calls || []).map((tc) => {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.function.arguments || '{}') as Record<string, unknown>;
      } catch {
        args = {};
      }
      return { id: tc.id, name: tc.function.name, arguments: args };
    });
    return finalizeProviderResult(msg?.content || '', toolCalls, cand, params.tools);
  }
}
