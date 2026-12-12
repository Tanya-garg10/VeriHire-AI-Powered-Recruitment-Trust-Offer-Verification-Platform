import type { RuleEvidence } from './types';

interface IndicatorRule {
  id: string;
  label: string;
  severity: 'low' | 'medium' | 'high';
  pattern: RegExp;
}

/**
 * Transparent, text-based recruitment-fraud signals. These are heuristics computed from the
 * posting text itself and are independent of any imported model's prediction.
 */
export const INDICATOR_RULES: IndicatorRule[] = [
  {
    id: 'upfront_fee',
    label: 'Upfront fee or deposit requested',
    severity: 'high',
    pattern:
      /\b(registration|verification|processing|security|training|refundable|application|interview|joining|kit|onboarding|document|admin(istration)?)\s+(fee|fees|charge|charges|deposit|amount)\b|\bpay(ment)?\s+(of\s+)?(₹|rs\.?|inr|usd|\$)\s?\d|\bsecurity deposit\b|\bpay\s+(a|the)\s+(small\s+)?(fee|deposit)\b/gi,
  },
  {
    id: 'payment_channel',
    label: 'Informal or irreversible payment channel',
    severity: 'high',
    pattern:
      /\b(upi|paytm|phonepe|gpay|google pay|mobile wallet|western union|moneygram|bitcoin|crypto(currency)?|gift cards?|wire transfer)\b/gi,
  },
  {
    id: 'sensitive_info_request',
    label: 'Sensitive identity or banking data requested',
    severity: 'high',
    pattern: /\b(aadhaar|aadhar|pan card|bank account (number|details)|passport (copy|scan)|otp|cvv|net banking|ssn|social security)\b/gi,
  },
  {
    id: 'messaging_app_contact',
    label: 'Recruitment via messaging app',
    severity: 'medium',
    pattern: /\b(whatsapp|telegram|signal)\b/gi,
  },
  {
    id: 'free_email_contact',
    label: 'Consumer email domain used for recruiter contact',
    severity: 'medium',
    pattern: /[a-z0-9._%+-]+@(gmail|yahoo|outlook|hotmail|rediffmail|protonmail|aol)\.[a-z.]+/gi,
  },
  {
    id: 'urgency_pressure',
    label: 'Urgency or scarcity pressure',
    severity: 'medium',
    pattern: /\b(urgent(ly)? (hiring|requirement|opening)|immediate joining|limited (slots|seats|vacancies)|apply (now|immediately)|last date today|hurry)\b/gi,
  },
  {
    id: 'guaranteed_outcome',
    label: 'Guaranteed job or income claim',
    severity: 'high',
    pattern: /\b(guaranteed (job|placement|selection|income)|100% (placement|job|selection)|assured (job|placement))\b/gi,
  },
  {
    id: 'skips_interview',
    label: 'Offer without a genuine interview',
    severity: 'high',
    pattern: /\b(no interview|without (an )?interview|direct (joining|selection)|instant (offer|appointment)|appointment letter within)\b/gi,
  },
  {
    id: 'unrealistic_earnings',
    label: 'Unrealistic earnings promise',
    severity: 'medium',
    pattern: /\b(easy money|earn\s+(up to\s+)?(₹|rs\.?|\$)?\s?\d[\d,]*\s*(per|\/|a)\s*(day|week|hour))\b/gi,
  },
];

export function detectIndicators(text: string): RuleEvidence[] {
  const out: RuleEvidence[] = [];
  for (const rule of INDICATOR_RULES) {
    const excerpts: string[] = [];
    const re = new RegExp(rule.pattern.source, rule.pattern.flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null && excerpts.length < 3) {
      const start = Math.max(0, m.index - 50);
      const end = Math.min(text.length, m.index + m[0].length + 50);
      excerpts.push(
        `${start > 0 ? '…' : ''}${text.slice(start, end).replace(/\s+/g, ' ').trim()}${end < text.length ? '…' : ''}`,
      );
      if (m[0].length === 0) re.lastIndex += 1;
    }
    if (excerpts.length > 0) {
      out.push({ id: rule.id, label: rule.label, severity: rule.severity, excerpts });
    }
  }
  return out;
}

const TEST_PATTERNS = INDICATOR_RULES.map((r) => ({
  id: r.id,
  re: new RegExp(r.pattern.source, r.pattern.flags.replace('g', '')),
}));

/** Fast boolean variant used for dataset-wide distributions. */
export function indicatorIds(text: string): string[] {
  return TEST_PATTERNS.filter((p) => p.re.test(text)).map((p) => p.id);
}
