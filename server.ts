import 'dotenv/config';
import express, { Request, Response } from 'express';
import crypto from 'crypto';
import dns from 'dns';

const DEFAULT_OPENROUTER_MODEL = 'google/gemma-4-31b-it:free';
const DEFAULT_OPENROUTER_FALLBACK_MODELS = [
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'openrouter/free',
];

interface OpenRouterConfig {
  apiKey: string;
  models: string[];
}

function getOpenRouterConfig(): OpenRouterConfig | null {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_OPENROUTER_API_KEY') {
    return null;
  }
  const primary = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
  const fallbacks = (
    process.env.OPENROUTER_FALLBACK_MODELS ?? DEFAULT_OPENROUTER_FALLBACK_MODELS.join(',')
  )
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return { apiKey, models: [...new Set([primary, ...fallbacks])] };
}

function isAiConfigured(): boolean {
  return Boolean(getOpenRouterConfig());
}

type AiPart = { inlineData?: { mimeType: string; data: string }; text?: string };

interface OfferAnalysisResult {
  candidateName?: string;
  companyName?: string;
  companyDomain?: string;
  designation?: string;
  joiningDate?: string;
  annualCTC?: number;
  fixedPay?: number;
  variablePay?: number;
  joiningBonus?: number;
  currency?: string;
  salaryBreakdownSummary?: string;
  benefitsSummary?: string;
  hrRepresentative?: string;
  hrEmail?: string;
  hrPhone?: string;
  offerReferenceNumber?: string;
  documentIssueDate?: string;
  rawExtractedText?: string;
  riskScore?: number;
  riskClassification?: string;
  aiSummary?: string;
  authenticityIndicators?: string[];
  suspiciousSections?: Array<{
    field?: string;
    severity?: string;
    excerpt?: string;
    explanation?: string;
  }>;
  warnings?: string[];
  recommendedNextSteps?: string[];
}

const OPENROUTER_TIMEOUT_MS = Number(process.env.OPENROUTER_TIMEOUT_MS || 55000);
const OPENROUTER_MAX_RETRIES = 2;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callOpenRouter(opts: {
  systemInstruction: string;
  parts: AiPart[];
  jsonMode?: boolean;
}): Promise<string> {
  const cfg = getOpenRouterConfig();
  if (!cfg) {
    throw new Error('OpenRouter API key is not configured.');
  }

  const content = opts.parts.map((p) => {
    if (p.inlineData) {
      const { mimeType, data } = p.inlineData;
      if (mimeType === 'application/pdf') {
        return {
          type: 'file',
          file: {
            file_data: `data:${mimeType};base64,${data}`,
            filename: 'offer-letter.pdf',
          },
        };
      }
      return {
        type: 'image_url',
        image_url: { url: `data:${mimeType};base64,${data}` },
      };
    }
    return { type: 'text', text: p.text || '' };
  });

  let lastError: Error | null = null;
  for (const model of cfg.models) {
    for (let attempt = 0; attempt <= OPENROUTER_MAX_RETRIES; attempt += 1) {
      if (attempt > 0) {
        await sleep(500 * 2 ** (attempt - 1));
      }

      let res: Awaited<ReturnType<typeof fetch>>;
      try {
        res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
            'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
            'X-Title': 'VeriHire',
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: opts.systemInstruction },
              { role: 'user', content },
            ],
            ...(opts.jsonMode ? { response_format: { type: 'json_object' } } : {}),
          }),
          signal: AbortSignal.timeout(OPENROUTER_TIMEOUT_MS),
        });
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        continue;
      }

      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        const err = new Error(
          `OpenRouter request failed (${res.status}) using ${model}: ${detail.slice(0, 500)}`,
        );
        lastError = err;
        if (res.status === 429) break;
        if (res.status >= 500) continue;
        throw err;
      }

      try {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        return data.choices?.[0]?.message?.content || '';
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }
  }
  throw lastError ?? new Error('OpenRouter request failed after retries.');
}

export function normalizeOfferText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeTokenBigrams(text: string): Set<string> {
  const words = normalizeOfferText(text).split(' ').filter((w) => w.length > 2);
  const bigrams = new Set<string>();
  for (let i = 0; i < words.length - 1; i += 1) {
    bigrams.add(`${words[i]}_${words[i + 1]}`);
  }
  if (bigrams.size === 0) {
    words.forEach((w) => bigrams.add(w));
  }
  return bigrams;
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : Math.round((intersection / union) * 100);
}

const OFFER_ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    candidateName: { type: 'string' },
    companyName: { type: 'string' },
    companyDomain: { type: 'string' },
    designation: { type: 'string' },
    joiningDate: { type: 'string' },
    annualCTC: { type: 'number' },
    fixedPay: { type: 'number' },
    variablePay: { type: 'number' },
    joiningBonus: { type: 'number' },
    currency: { type: 'string' },
    salaryBreakdownSummary: { type: 'string' },
    benefitsSummary: { type: 'string' },
    hrRepresentative: { type: 'string' },
    hrEmail: { type: 'string' },
    hrPhone: { type: 'string' },
    offerReferenceNumber: { type: 'string' },
    documentIssueDate: { type: 'string' },
    rawExtractedText: { type: 'string' },
    riskScore: { type: 'number', description: '0 (lowest risk) to 100 (highest risk)' },
    riskClassification: { type: 'string', description: 'low_risk | moderate_risk | elevated_risk | high_risk' },
    aiSummary: { type: 'string' },
    authenticityIndicators: { type: 'array', items: { type: 'string' } },
    suspiciousSections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          field: { type: 'string' },
          severity: { type: 'string', description: 'low | medium | high' },
          excerpt: { type: 'string' },
          explanation: { type: 'string' },
        },
      },
    },
    warnings: { type: 'array', items: { type: 'string' } },
    recommendedNextSteps: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'candidateName',
    'companyName',
    'designation',
    'annualCTC',
    'riskScore',
    'riskClassification',
    'aiSummary',
    'authenticityIndicators',
    'suspiciousSections',
    'warnings',
    'recommendedNextSteps',
  ],
};

const KNOWN_DISPOSABLE_OR_CONSUMER_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'protonmail.com',
  'icloud.com',
  'mail.com',
  'yandex.com',
  'zoho.com',
  'aol.com',
]);

export async function createApiApp(): Promise<express.Express> {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: isAiConfigured(),
      openRouterConfigured: isAiConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  // --- Recruiter Domain & MX Verification Endpoint ---
  app.post('/api/recruiter-check', async (req: Request, res: Response) => {
    try {
      const { email, companyDomain } = req.body as {
        email?: string;
        companyDomain?: string;
      };

      if (!email || typeof email !== 'string' || !email.includes('@')) {
        res.status(400).json({ error: 'A valid corporate email address is required.' });
        return;
      }

      const trimmedEmail = email.trim().toLowerCase();
      const emailDomain = trimmedEmail.split('@')[1] || '';
      const expectedDomain = (companyDomain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];

      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(emailDomain)) {
        res.status(400).json({ error: 'Invalid domain format in email address.' });
        return;
      }

      const isConsumerDomain = KNOWN_DISPOSABLE_OR_CONSUMER_DOMAINS.has(emailDomain);
      const matchesExpectedCompany = expectedDomain ? emailDomain === expectedDomain || emailDomain.endsWith(`.${expectedDomain}`) : true;

      let mxRecordsFound = false;
      let mxHosts: string[] = [];
      try {
        const records = await dns.promises.resolveMx(emailDomain);
        mxRecordsFound = Array.isArray(records) && records.length > 0;
        mxHosts = records.slice(0, 3).map((r) => r.exchange);
      } catch {
        mxRecordsFound = false;
      }

      res.json({
        email: trimmedEmail,
        emailDomain,
        expectedDomain: expectedDomain || null,
        isConsumerDomain,
        matchesExpectedCompany,
        mxRecordsFound,
        mxHosts,
        domainCheckPassed: !isConsumerDomain && matchesExpectedCompany && mxRecordsFound,
        distinctionNotice:
          'Domain & MX validation verifies mail routing and domain alignment only. It does NOT confirm individual recruiter employment or government identity.',
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Domain check failed.' });
    }
  });

  // --- AI Offer Letter Verification Endpoint (OpenRouter + SHA-256 + Duplicate Similarity) ---
  app.post('/api/verify-offer', async (req: Request, res: Response) => {
    try {
      const {
        fileName,
        mimeType,
        fileBase64,
        textContent,
        existingFingerprints,
      } = req.body as {
        fileName?: string;
        mimeType?: string;
        fileBase64?: string;
        textContent?: string;
        existingFingerprints?: Array<{
          id: string;
          sha256Hash: string;
          normalizedSignature: string;
          offerRefHash?: string;
          companyName?: string;
        }>;
      };

      if (!fileName || (!fileBase64 && !textContent)) {
        res.status(400).json({ error: 'Provide either a base64 document file or offer letter text content.' });
        return;
      }

      const allowedMimeTypes = new Set([
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/jpg',
        'text/plain',
      ]);

      const safeMime = mimeType && allowedMimeTypes.has(mimeType) ? mimeType : 'text/plain';

      // 1. Compute real SHA-256 cryptographic fingerprint
      const rawBuffer = fileBase64
        ? Buffer.from(fileBase64, 'base64')
        : Buffer.from(textContent || '', 'utf-8');
      const sha256Hash = crypto.createHash('sha256').update(rawBuffer).digest('hex');

      if (!isAiConfigured()) {
        res.status(503).json({
          error: 'OpenRouter API key is not configured on the server. Set OPENROUTER_API_KEY or use the Interactive Demo Sandbox.',
          code: 'AI_KEY_MISSING',
        });
        return;
      }

      const systemInstruction = `You are VeriHire Forensic Document Intelligence, an objective recruitment offer-letter verification and anomaly-detection analyst.
Analyze the uploaded offer letter (via OCR/vision for PDF/PNG/JPG or direct text analysis) and extract structured employment offer fields plus forensic risk indicators.
CRITICAL EPISTEMIC RULES:
1. Never claim a document is "officially verified" or "legally authentic" solely from AI inspection. Always frame positive findings as "Consistent structural indicators" and note that independent confirmation from an authorized company HR representative is required.
2. Flag concrete indicators: formatting inconsistencies, mismatched arithmetic in salary breakdown (e.g., fixed + variable + bonus != annual CTC), consumer email domains (gmail/yahoo) posing as corporate HR, missing or generic offer reference numbers, urgent payment/fee demands, unusual date sequences (issue date after joining date), or signs of edited numbers.
3. Keep all currency amounts numeric (convert e.g. "$145,000" to 145000, "₹24,00,000" to 2400000). Use 0 if absent.`;

      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
      if (fileBase64 && safeMime !== 'text/plain') {
        parts.push({
          inlineData: {
            mimeType: safeMime === 'image/jpg' ? 'image/jpeg' : safeMime,
            data: fileBase64,
          },
        });
      }
      parts.push({
        text: textContent
          ? `Analyze this offer letter file (${fileName}) and its text content:\n\n${textContent}`
          : `Perform full OCR text extraction and forensic verification analysis on the attached offer letter document (${fileName}).`,
      });

      const orSystemInstruction = `${systemInstruction}\n\nRespond ONLY with a JSON object matching this JSON schema (no markdown fences, no commentary):\n${JSON.stringify(OFFER_ANALYSIS_JSON_SCHEMA)}`;
      const raw = await callOpenRouter({
        systemInstruction: orSystemInstruction,
        parts,
        jsonMode: true,
      });
      const parsed: OfferAnalysisResult = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, '').trim());

      // 2. Duplicate Detection & Normalized Text Similarity
      const extractedTextForSim = parsed.rawExtractedText || textContent || `${parsed.companyName} ${parsed.designation} ${parsed.salaryBreakdownSummary}`;
      const normalizedSignature = normalizeOfferText(extractedTextForSim).slice(0, 1200);
      const currentBigrams = computeTokenBigrams(extractedTextForSim);

      const refNormalized = (parsed.offerReferenceNumber || '').trim().toLowerCase();
      const offerRefHash = refNormalized
        ? crypto.createHash('sha256').update(refNormalized).digest('hex')
        : '';

      let duplicateMatchPercent = 0;
      let duplicateType: 'none' | 'exact_hash' | 'modified_template' | 'reused_ref_number' = 'none';
      const duplicateReasons: string[] = [];

      if (Array.isArray(existingFingerprints)) {
        for (const fp of existingFingerprints) {
          if (fp.sha256Hash === sha256Hash) {
            duplicateMatchPercent = 100;
            duplicateType = 'exact_hash';
            duplicateReasons.push('Exact cryptographic SHA-256 hash match with a previously submitted offer document.');
            break;
          }
          if (offerRefHash && fp.offerRefHash && fp.offerRefHash === offerRefHash) {
            duplicateMatchPercent = Math.max(duplicateMatchPercent, 92);
            duplicateType = 'reused_ref_number';
            duplicateReasons.push('Offer reference number matches a previously fingerprinted submission.');
          }
          if (fp.normalizedSignature) {
            const sim = jaccardSimilarity(currentBigrams, computeTokenBigrams(fp.normalizedSignature));
            if (sim > duplicateMatchPercent) {
              duplicateMatchPercent = sim;
            }
            if (sim >= 65 && duplicateType === 'none') {
              duplicateType = 'modified_template';
              duplicateReasons.push(`Normalized text similarity of ${sim}% detected against an existing template signature.`);
            }
          }
        }
      }

      res.json({
        sha256Hash,
        offerRefHash,
        normalizedSignature,
        duplicateMatchPercent,
        duplicateType,
        duplicateReasons,
        analysis: parsed,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Offer verification failed.';
      res.status(500).json({ error: message });
    }
  });

  // --- AI Fraud Explainer Chat Endpoint ---
  app.post('/api/fraud-explainer', async (req: Request, res: Response) => {
    try {
      const { report, extractedData, question, chatHistory } = req.body as {
        report?: Record<string, unknown>;
        extractedData?: Record<string, unknown>;
        question?: string;
        chatHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
      };

      if (!question || typeof question !== 'string') {
        res.status(400).json({ error: 'Question is required.' });
        return;
      }

      if (!isAiConfigured()) {
        res.status(503).json({
          error: 'OpenRouter API key is not configured on the server.',
          code: 'AI_KEY_MISSING',
        });
        return;
      }

      const contextText = JSON.stringify({ extractedData, report }, null, 2);
      const historyText = (chatHistory || [])
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'User' : 'VeriHire Analyst'}: ${m.text}`)
        .join('\n');

      const systemInstruction =
        'You are VeriHire AI Fraud Explainer. Answer the user question concisely in plain, evidence-backed language using the verification report context. Explicitly distinguish AI risk observations from confirmed facts, and never declare a document officially verified or definitively fraudulent without independent human/company verification.';
      const promptText = `Verification Report Context:\n${contextText}\n\nRecent Conversation:\n${historyText}\n\nUser Question: ${question}`;

      const answerText = await callOpenRouter({
        systemInstruction,
        parts: [{ text: promptText }],
      });

      res.json({
        answer: answerText || 'Unable to generate an explanation at this time.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI Fraud Explainer failed.';
      res.status(500).json({ error: message });
    }
  });

  return app;
}
