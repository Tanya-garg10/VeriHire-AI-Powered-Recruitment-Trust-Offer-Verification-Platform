import { describe, expect, it } from 'vitest';
import { computeTokenBigrams, jaccardSimilarity, normalizeOfferText } from './server';

describe('normalizeOfferText', () => {
  it('normalizes case and punctuation', () => {
    expect(normalizeOfferText('Dear Sir, CTC: $145,000!')).toBe('dear sir ctc 145 000');
  });
});

describe('computeTokenBigrams', () => {
  it('builds word-pair bigrams', () => {
    const bg = computeTokenBigrams('alpha beta gamma');
    expect(bg.has('alpha_beta')).toBe(true);
    expect(bg.has('beta_gamma')).toBe(true);
  });

  it('falls back to unigrams when no bigrams can be formed', () => {
    const bg = computeTokenBigrams('abc');
    expect(bg.has('abc')).toBe(true);
  });
});

describe('jaccardSimilarity', () => {
  it('returns 100 for identical sets', () => {
    const a = new Set(['x_y', 'y_z']);
    const b = new Set(['x_y', 'y_z']);
    expect(jaccardSimilarity(a, b)).toBe(100);
  });

  it('returns 0 for empty sets', () => {
    expect(jaccardSimilarity(new Set(), new Set(['a_b']))).toBe(0);
  });

  it('scores partial overlap between 0 and 100', () => {
    const a = new Set(['a_b', 'b_c', 'c_d']);
    const b = new Set(['a_b', 'b_c', 'x_y']);
    const sim = jaccardSimilarity(a, b);
    expect(sim).toBeGreaterThan(0);
    expect(sim).toBeLessThan(100);
  });
});

describe('duplicate detection similarity', () => {
  const offerA = 'We are pleased to offer you the position of Senior Engineer at Acme Corp with annual compensation';
  const offerB = 'We are pleased to offer you the position of Senior Engineer at Acme Corp with annual compensation';
  const offerC = 'Completely unrelated text about gardening tools and household items for sale';

  it('detects identical offer text as fully similar', () => {
    const sim = jaccardSimilarity(computeTokenBigrams(offerA), computeTokenBigrams(offerB));
    expect(sim).toBe(100);
  });

  it('scores unrelated text low', () => {
    const sim = jaccardSimilarity(computeTokenBigrams(offerA), computeTokenBigrams(offerC));
    expect(sim).toBeLessThan(20);
  });
});
