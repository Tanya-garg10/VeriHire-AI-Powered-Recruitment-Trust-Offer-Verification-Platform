import { getLabConfig, redactSecrets } from './config';
import { normalizeLabel } from './dataset';
import { extractJsonObject } from './json';
import type { LabLabel, LabStatus } from './types';

export class InferenceError extends Error {
  constructor(message: string, readonly code: 'NOT_CONFIGURED' | 'UPSTREAM' | 'TIMEOUT' | 'BAD_RESPONSE') {
    super(message);
  }
}

export function inferenceHost(): string | null {
  const url = getLabConfig().inference.url;
  if (!url) return null;
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

export function inferenceStatus(): LabStatus['inference'] {
  const cfg = getLabConfig().inference;
  const hint =
    'Set ADAPTION_INFERENCE_URL (an OpenAI-compatible chat-completions server, e.g. vLLM serving the base model with your LoRA adapter), ' +
    'plus ADAPTION_INFERENCE_MODEL and optionally ADAPTION_INFERENCE_API_KEY, then restart the server.';
  let valid = Boolean(cfg.url);
  if (cfg.url) {
    try {
      const u = new URL(cfg.url);
      valid = u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      valid = false;
    }
  }
  return {
    configured: valid,
    host: valid ? inferenceHost() : null,
    modelName: cfg.model,
    setupHint: cfg.url && !valid ? 'ADAPTION_INFERENCE_URL is not a valid http(s) URL.' : hint,
  };
}

const DEFAULT_SYSTEM_PROMPT =
  'You are a recruitment-fraud analyst. Review the job posting and decide whether it is FRAUDULENT or LEGITIMATE. ' +
  'Reply with a single JSON object with the keys "label" (FRAUDULENT or LEGITIMATE), "suspicious_indicators" (array of strings), ' +
  '"explanation" (string grounded in the posting text) and "recommended_action" (string). Output JSON only.';

function chatUrl(base: string): string {
  const u = new URL(base);
  if (!/chat\/completions\/?$/.test(u.pathname)) {
    u.pathname = `${u.pathname.replace(/\/+$/, '')}/chat/completions`;
  }
  return u.toString();
}

export function buildPrompt(posting: Record<string, string>): { system: string; user: string } {
  const cfg = getLabConfig().inference;
  const json = JSON.stringify(posting, null, 2);
  const text = Object.entries(posting)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');
  const user = cfg.promptTemplate
    ? cfg.promptTemplate.replace(/\{\{posting_json\}\}/g, json).replace(/\{\{posting_text\}\}/g, text)
    : json;
  return { system: cfg.systemPrompt ?? DEFAULT_SYSTEM_PROMPT, user };
}

export async function callModel(posting: Record<string, string>): Promise<{ text: string; latencyMs: number }> {
  const status = inferenceStatus();
  const cfg = getLabConfig().inference;
  if (!status.configured || !cfg.url) {
    throw new InferenceError('No inference endpoint is configured.', 'NOT_CONFIGURED');
  }
  const { system, user } = buildPrompt(posting);
  const started = Date.now();
  let res: Response;
  try {
    res = await fetch(chatUrl(cfg.url), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      },
      body: JSON.stringify({
        ...(cfg.model ? { model: cfg.model } : {}),
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        temperature: 0,
        max_tokens: cfg.maxTokens,
      }),
      signal: AbortSignal.timeout(cfg.timeoutMs),
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    throw new InferenceError(
      timedOut ? `Inference timed out after ${cfg.timeoutMs} ms.` : 'Inference endpoint is unreachable.',
      timedOut ? 'TIMEOUT' : 'UPSTREAM',
    );
  }
  if (!res.ok) {
    const detail = redactSecrets((await res.text().catch(() => '')).slice(0, 300));
    throw new InferenceError(`Inference endpoint returned ${res.status}${detail ? `: ${detail}` : ''}`, 'UPSTREAM');
  }
  let data: { choices?: Array<{ message?: { content?: unknown } }> };
  try {
    data = (await res.json()) as typeof data;
  } catch {
    throw new InferenceError('Inference endpoint returned a non-JSON response.', 'BAD_RESPONSE');
  }
  const content = data.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((c) => (c && typeof c === 'object' && 'text' in c ? String((c as { text: unknown }).text) : '')).join('')
    : typeof content === 'string'
      ? content
      : '';
  if (!text.trim()) throw new InferenceError('Inference endpoint returned an empty completion.', 'BAD_RESPONSE');
  return { text, latencyMs: Date.now() - started };
}

export interface ValidatedOutput {
  status: 'valid' | 'invalid_output' | 'unmapped_label';
  label: LabLabel | null;
  rawLabel: string | null;
  indicators: string[];
  explanation: string | null;
  recommendedAction: string | null;
  issues: string[];
}

const LABEL_KEYS = ['label', 'classification', 'prediction', 'verdict', 'class'];

/** Validates raw model text. Never forces an ambiguous output into a class. */
export function validateModelOutput(raw: string): ValidatedOutput {
  const issues: string[] = [];
  const text = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/i, '')
    .replace(/```(?:json)?/gi, '')
    .trim();

  const empty = (status: ValidatedOutput['status'], rawLabel: string | null = null): ValidatedOutput => ({
    status,
    label: null,
    rawLabel,
    indicators: [],
    explanation: null,
    recommendedAction: null,
    issues,
  });

  const obj = extractJsonObject(text);
  if (!obj) {
    const hasNegation = /\bnot\s+(fraudulent|legitimate)\b/i.test(text);
    const words = new Set([...text.matchAll(/\b(fraudulent|legitimate)\b/gi)].map((m) => m[1].toLowerCase()));
    if (!hasNegation && words.size === 1) {
      const label = [...words][0] as LabLabel;
      issues.push('No structured JSON found. Label was read from free text.');
      return { ...empty('valid', label), label, explanation: text.slice(0, 2000) || null };
    }
    issues.push('Output contains no parseable JSON object and no single unambiguous label.');
    return empty('invalid_output');
  }

  const key = LABEL_KEYS.find((k) => k in obj);
  if (!key) {
    issues.push('JSON output has no label field.');
    return empty('invalid_output');
  }
  const rawLabel = String(obj[key]).slice(0, 80);
  const label = normalizeLabel(obj[key]);
  if (label !== 'legitimate' && label !== 'fraudulent') {
    issues.push(`Label "${rawLabel}" is not a recognised legitimate/fraudulent value.`);
    return { ...empty('unmapped_label', rawLabel) };
  }

  const toList = (v: unknown): string[] => {
    if (Array.isArray(v)) return v.filter((x) => typeof x === 'string').map((x) => (x as string).slice(0, 300)).slice(0, 12);
    if (typeof v === 'string' && v.trim()) return [v.trim().slice(0, 300)];
    return [];
  };
  const indicatorsRaw = obj.suspicious_indicators ?? obj.indicators ?? obj.red_flags;
  if (indicatorsRaw !== undefined && !Array.isArray(indicatorsRaw) && typeof indicatorsRaw !== 'string') {
    issues.push('Indicators field has an unexpected type and was ignored.');
  }
  const asText = (v: unknown, name: string): string | null => {
    if (v === undefined || v === null) return null;
    if (typeof v === 'string') return v.trim().slice(0, 2000) || null;
    issues.push(`${name} has an unexpected type and was ignored.`);
    return null;
  };

  return {
    status: 'valid',
    label,
    rawLabel,
    indicators: toList(indicatorsRaw),
    explanation: asText(obj.explanation ?? obj.reasoning, 'Explanation'),
    recommendedAction: asText(obj.recommended_action ?? obj.action, 'Recommended action'),
    issues,
  };
}
