import { Company, RiskClassification, TrustFactor } from '../types/verihire';

export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function computeTextSha256Hex(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  return computeSha256Hex(data.buffer as ArrayBuffer);
}

export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeTrustIntelligence(params: {
  aiRiskScore: number;
  duplicateMatchPercent: number;
  company?: Company;
  hrDomainValid?: boolean;
  hasConfirmedFraudHistory: boolean;
  authorizedConfirmation: 'unconfirmed' | 'pending_hr' | 'confirmed_by_company' | 'disputed';
}): {
  trustScore: number;
  riskClassification: RiskClassification;
  trustFactors: TrustFactor[];
  recommendedActions: string[];
} {
  const factors: TrustFactor[] = [];
  let score = 50; // Neutral baseline before evidence

  // 1. Document forensic AI risk contribution
  if (params.aiRiskScore <= 25) {
    score += 20;
    factors.push({
      label: 'Document Structural Consistency (AI)',
      status: 'consistent',
      impact: +20,
      detail: `Low AI anomaly score (${params.aiRiskScore}/100). Salary arithmetic and formatting appear internally consistent. Advisory only.`,
    });
  } else if (params.aiRiskScore <= 55) {
    score -= 10;
    factors.push({
      label: 'Document Structural Consistency (AI)',
      status: 'warning',
      impact: -10,
      detail: `Moderate AI risk indicators (${params.aiRiskScore}/100). Minor discrepancies require review.`,
    });
  } else {
    score -= 32;
    factors.push({
      label: 'Document Structural Consistency (AI)',
      status: 'flagged',
      impact: -32,
      detail: `Elevated AI risk indicators (${params.aiRiskScore}/100). Multiple anomalies detected in text or compensation structure.`,
    });
  }

  // 2. Company Verification Status
  if (params.company?.verificationStatus === 'verified') {
    score += 18;
    factors.push({
      label: 'Company Verification Status',
      status: 'verified',
      impact: +18,
      detail: `${params.company.legalName} has an approved corporate verification badge (${params.company.corporateDomain}).`,
    });
  } else if (params.company) {
    score -= 5;
    factors.push({
      label: 'Company Verification Status',
      status: 'unavailable',
      impact: -5,
      detail: `${params.company.legalName} status is currently "${params.company.verificationStatus}". Independent corporate registration is not yet verified.`,
    });
  } else {
    factors.push({
      label: 'Company Verification Status',
      status: 'unavailable',
      impact: 0,
      detail: 'Employer is not registered in the VeriHire verified company directory (unverified source).',
    });
  }

  // 3. Duplicate Document Fingerprinting
  if (params.duplicateMatchPercent >= 85) {
    score -= 22;
    factors.push({
      label: 'Duplicate Document Check',
      status: 'flagged',
      impact: -22,
      detail: `${params.duplicateMatchPercent}% match against previously fingerprinted submissions or reused offer reference.`,
    });
  } else if (params.duplicateMatchPercent >= 60) {
    score -= 10;
    factors.push({
      label: 'Duplicate Document Check',
      status: 'warning',
      impact: -10,
      detail: `${params.duplicateMatchPercent}% template similarity detected against existing submissions.`,
    });
  } else {
    score += 8;
    factors.push({
      label: 'Duplicate Document Check',
      status: 'consistent',
      impact: +8,
      detail: 'No conflicting duplicate SHA-256 hash or reused offer reference detected.',
    });
  }

  // 4. Recruiter Domain Check
  if (params.hrDomainValid === true) {
    score += 6;
    factors.push({
      label: 'Recruiter Domain Alignment',
      status: 'consistent',
      impact: +6,
      detail: 'Sender domain aligns with corporate domain (note: domain alignment is not personal identity verification).',
    });
  } else if (params.hrDomainValid === false) {
    score -= 14;
    factors.push({
      label: 'Recruiter Domain Alignment',
      status: 'flagged',
      impact: -14,
      detail: 'Recruiter email uses a consumer/unmatched domain rather than an official corporate domain.',
    });
  } else {
    factors.push({
      label: 'Recruiter Domain Alignment',
      status: 'unavailable',
      impact: 0,
      detail: 'Recruiter email domain was not available for validation.',
    });
  }

  // 5. Evidence-backed Fraud History
  if (params.hasConfirmedFraudHistory) {
    score -= 35;
    factors.push({
      label: 'Trust Registry Fraud History',
      status: 'flagged',
      impact: -35,
      detail: 'Human-reviewed Trust Registry contains a confirmed fraud finding linked to this entity/domain.',
    });
  } else {
    factors.push({
      label: 'Trust Registry Fraud History',
      status: 'consistent',
      impact: 0,
      detail: 'No confirmed human-reviewed fraud findings in the VeriHire Trust Registry.',
    });
  }

  // 6. Authorized HR Confirmation
  if (params.authorizedConfirmation === 'confirmed_by_company') {
    score += 12;
    factors.push({
      label: 'Authorized HR Source Confirmation',
      status: 'verified',
      impact: +12,
      detail: 'Confirmed directly by a verified company HR representative.',
    });
  } else if (params.authorizedConfirmation === 'disputed') {
    score -= 30;
    factors.push({
      label: 'Authorized HR Source Confirmation',
      status: 'flagged',
      impact: -30,
      detail: 'Disputed by the authorized company HR team.',
    });
  } else {
    factors.push({
      label: 'Authorized HR Source Confirmation',
      status: 'unavailable',
      impact: 0,
      detail: 'Not yet confirmed by an authorized company HR representative. AI inspection alone cannot establish official validity.',
    });
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  let riskClassification: RiskClassification = 'moderate_risk';
  if (clamped >= 78 && params.aiRiskScore <= 30 && !params.hasConfirmedFraudHistory) {
    riskClassification = 'low_risk';
  } else if (clamped >= 55) {
    riskClassification = 'moderate_risk';
  } else if (clamped >= 35) {
    riskClassification = 'elevated_risk';
  } else {
    riskClassification = 'high_risk';
  }

  const recommendedActions: string[] = [];
  if (params.authorizedConfirmation !== 'confirmed_by_company') {
    recommendedActions.push('Request direct confirmation from an authorized HR representative via Consent Management.');
  }
  if (!params.company || params.company.verificationStatus !== 'verified') {
    recommendedActions.push('Verify employer registration and corporate domain in Company Verification.');
  }
  if (params.duplicateMatchPercent >= 60 || params.aiRiskScore >= 55) {
    recommendedActions.push('Do not pay any onboarding fees or share sensitive banking documents; consider submitting a Fraud Report.');
  }

  return {
    trustScore: clamped,
    riskClassification,
    trustFactors: factors,
    recommendedActions,
  };
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  if (!Number.isFinite(amount)) return '$0';
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
