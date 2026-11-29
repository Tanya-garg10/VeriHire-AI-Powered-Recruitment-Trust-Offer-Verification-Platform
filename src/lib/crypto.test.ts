import { describe, expect, it } from 'vitest';
import type { Company } from '../types/verihire';
import {
  computeTextSha256Hex,
  computeTrustIntelligence,
  formatCurrency,
  formatDateShort,
  normalizeText,
} from './crypto';

describe('normalizeText', () => {
  it('lowercases and strips punctuation', () => {
    expect(normalizeText('Hello, World! ₹24,00,000')).toBe('hello world 24 00 000');
  });

  it('collapses whitespace', () => {
    expect(normalizeText('a   b\t\nc')).toBe('a b c');
  });

  it('handles empty input', () => {
    expect(normalizeText('')).toBe('');
  });
});

describe('computeTextSha256Hex', () => {
  it('produces a deterministic 64-char hex digest', async () => {
    const a = await computeTextSha256Hex('verihire');
    const b = await computeTextSha256Hex('verihire');
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it('differs for different inputs', async () => {
    expect(await computeTextSha256Hex('a')).not.toBe(await computeTextSha256Hex('b'));
  });
});

describe('formatCurrency', () => {
  it('formats USD', () => {
    expect(formatCurrency(145000, 'USD')).toContain('145,000');
  });

  it('formats INR with en-IN grouping', () => {
    expect(formatCurrency(2400000, 'INR')).toContain('24,00,000');
  });

  it('returns fallback for non-finite amounts', () => {
    expect(formatCurrency(NaN)).toBe('$0');
  });
});

describe('formatDateShort', () => {
  it('formats a valid ISO date', () => {
    expect(formatDateShort('2026-01-15T00:00:00Z')).toMatch(/Jan 1[45], 2026/);
  });

  it('returns the raw string for invalid dates', () => {
    expect(formatDateShort('not-a-date')).toBe('not-a-date');
  });

  it('returns em dash for missing input', () => {
    expect(formatDateShort(undefined)).toBe('—');
  });
});

describe('computeTrustIntelligence', () => {
  const base = {
    aiRiskScore: 10,
    duplicateMatchPercent: 0,
    hrDomainValid: true,
    hasConfirmedFraudHistory: false,
    authorizedConfirmation: 'confirmed_by_company' as const,
    company: {
      id: 'co-1',
      ownerUid: 'u-1',
      legalName: 'Acme Corp',
      corporateDomain: 'acme.com',
      verificationStatus: 'verified' as const,
      isPublicProfile: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    } as Company,
  };

  it('classifies clean verified offers as low_risk', () => {
    const result = computeTrustIntelligence(base);
    expect(result.riskClassification).toBe('low_risk');
    expect(result.trustScore).toBeGreaterThanOrEqual(78);
  });

  it('flags high AI risk and never classifies it low_risk', () => {
    const clean = computeTrustIntelligence(base);
    const result = computeTrustIntelligence({ ...base, aiRiskScore: 95 });
    expect(result.riskClassification).not.toBe('low_risk');
    expect(result.trustScore).toBeLessThan(clean.trustScore);
  });

  it('penalizes confirmed fraud history heavily', () => {
    const result = computeTrustIntelligence({ ...base, hasConfirmedFraudHistory: true });
    expect(result.trustScore).toBeLessThanOrEqual(80);
    expect(result.riskClassification).not.toBe('low_risk');
  });

  it('recommends HR confirmation when unconfirmed', () => {
    const result = computeTrustIntelligence({ ...base, authorizedConfirmation: 'unconfirmed' });
    expect(result.recommendedActions.length).toBeGreaterThan(0);
  });
});
