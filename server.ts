import 'dotenv/config';
import express, { Request, Response } from 'express';
import crypto from 'crypto';
import dns from 'dns';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeOfferText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeTokenBigrams(text: string): Set<string> {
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

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : Math.round((intersection / union) * 100);
}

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    res.json({
      ok: true,
      geminiConfigured: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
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

  // --- AI Offer Letter Verification Endpoint (Gemini + SHA-256 + Duplicate Similarity) ---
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

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server. Configure GEMINI_API_KEY in Settings > Secrets or use the Interactive Demo Sandbox.',
          code: 'GEMINI_KEY_MISSING',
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

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              candidateName: { type: Type.STRING },
              companyName: { type: Type.STRING },
              companyDomain: { type: Type.STRING },
              designation: { type: Type.STRING },
              joiningDate: { type: Type.STRING },
              annualCTC: { type: Type.NUMBER },
              fixedPay: { type: Type.NUMBER },
              variablePay: { type: Type.NUMBER },
              joiningBonus: { type: Type.NUMBER },
              currency: { type: Type.STRING },
              salaryBreakdownSummary: { type: Type.STRING },
              benefitsSummary: { type: Type.STRING },
              hrRepresentative: { type: Type.STRING },
              hrEmail: { type: Type.STRING },
              hrPhone: { type: Type.STRING },
              offerReferenceNumber: { type: Type.STRING },
              documentIssueDate: { type: Type.STRING },
              rawExtractedText: { type: Type.STRING },
              riskScore: { type: Type.NUMBER, description: '0 (lowest risk) to 100 (highest risk)' },
              riskClassification: { type: Type.STRING, description: 'low_risk | moderate_risk | elevated_risk | high_risk' },
              aiSummary: { type: Type.STRING },
              authenticityIndicators: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suspiciousSections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    field: { type: Type.STRING },
                    severity: { type: Type.STRING, description: 'low | medium | high' },
                    excerpt: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                },
              },
              warnings: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendedNextSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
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
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());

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

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server.',
          code: 'GEMINI_KEY_MISSING',
        });
        return;
      }

      const contextText = JSON.stringify({ extractedData, report }, null, 2);
      const historyText = (chatHistory || [])
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'User' : 'VeriHire Analyst'}: ${m.text}`)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Verification Report Context:\n${contextText}\n\nRecent Conversation:\n${historyText}\n\nUser Question: ${question}`,
        config: {
          systemInstruction:
            'You are VeriHire AI Fraud Explainer. Answer the user question concisely in plain, evidence-backed language using the verification report context. Explicitly distinguish AI risk observations from confirmed facts, and never declare a document officially verified or definitively fraudulent without independent human/company verification.',
        },
      });

      res.json({
        answer: response.text || 'Unable to generate an explanation at this time.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI Fraud Explainer failed.';
      res.status(500).json({ error: message });
    }
  });

  // --- Vite Dev Middleware or Production Static Serving ---
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VeriHire server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VeriHire server:', err);
  process.exit(1);
});
