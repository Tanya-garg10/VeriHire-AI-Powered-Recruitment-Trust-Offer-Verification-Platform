/**
 * Centralized client for VeriHire backend API endpoints (/api/*).
 * All functions throw ApiError with the server-provided message on failure.
 */

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...init,
    });
  } catch {
    throw new ApiError('Network request failed. Check your connection and try again.', 0);
  }

  const payload = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    throw new ApiError(
      typeof payload.error === 'string' ? payload.error : `Request failed (${resp.status}).`,
      resp.status,
      typeof payload.code === 'string' ? payload.code : undefined,
    );
  }
  return payload as T;
}

// --- Types ---

export interface HealthStatus {
  ok: boolean;
  aiConfigured: boolean;
  openRouterConfigured: boolean;
  timestamp: string;
}

export interface OfferAnalysisResult {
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

export interface VerifyOfferInput {
  fileName: string;
  mimeType: string;
  fileBase64?: string;
  textContent?: string;
  existingFingerprints?: Array<{
    id: string;
    sha256Hash: string;
    normalizedSignature: string;
    offerRefHash?: string;
    companyName?: string;
  }>;
}

export interface VerifyOfferResponse {
  sha256Hash: string;
  offerRefHash: string;
  normalizedSignature: string;
  duplicateMatchPercent: number;
  duplicateType: 'none' | 'exact_hash' | 'modified_template' | 'reused_ref_number';
  duplicateReasons: string[];
  analysis: OfferAnalysisResult;
}

export interface RecruiterCheckResponse {
  email: string;
  emailDomain: string;
  expectedDomain: string | null;
  isConsumerDomain: boolean;
  matchesExpectedCompany: boolean;
  mxRecordsFound: boolean;
  mxHosts: string[];
  domainCheckPassed: boolean;
  distinctionNotice: string;
}

export interface FraudExplainerResponse {
  answer: string;
}

// --- Endpoints ---

export function fetchHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>('/api/health');
}

export function verifyOffer(input: VerifyOfferInput): Promise<VerifyOfferResponse> {
  return apiFetch<VerifyOfferResponse>('/api/verify-offer', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function recruiterCheck(email: string, companyDomain?: string): Promise<RecruiterCheckResponse> {
  return apiFetch<RecruiterCheckResponse>('/api/recruiter-check', {
    method: 'POST',
    body: JSON.stringify({ email, companyDomain }),
  });
}

export function fraudExplainer(payload: {
  report?: unknown;
  extractedData?: unknown;
  question: string;
  chatHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<FraudExplainerResponse> {
  return apiFetch<FraudExplainerResponse>('/api/fraud-explainer', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
