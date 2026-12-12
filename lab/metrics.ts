import type { ClassificationMetrics, LabLabel } from './types';

export interface ScoredPrediction {
  truth: LabLabel;
  /** null when the model output was invalid, unmapped or the call failed. */
  predicted: LabLabel | null;
}

const ratio = (num: number, den: number): number | null => (den === 0 ? null : num / den);

/** Wilson score interval for a binomial proportion (95%). */
export function wilson95(successes: number, n: number): [number, number] | null {
  if (n === 0) return null;
  const z = 1.96;
  const p = successes / n;
  const denom = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

/** Positive class = fraudulent. Metrics use valid predictions only; invalid outputs are reported via coverage. */
export function computeMetrics(preds: ScoredPrediction[]): ClassificationMetrics {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let invalid = 0;
  for (const p of preds) {
    if (p.predicted === null) {
      invalid += 1;
    } else if (p.truth === 'fraudulent') {
      if (p.predicted === 'fraudulent') tp += 1;
      else fn += 1;
    } else if (p.predicted === 'fraudulent') fp += 1;
    else tn += 1;
  }
  const evaluated = tp + fp + tn + fn;
  const precision = ratio(tp, tp + fp);
  const recall = ratio(tp, tp + fn);
  const specificity = ratio(tn, tn + fp);
  const f1 = precision !== null && recall !== null && precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : precision !== null && recall !== null ? 0 : null;
  return {
    confusion: { tp, fp, tn, fn },
    evaluated,
    invalid,
    coverage: preds.length === 0 ? 0 : evaluated / preds.length,
    accuracy: ratio(tp + tn, evaluated),
    accuracyCi95: wilson95(tp + tn, evaluated),
    accuracyIncludingInvalid: ratio(tp + tn, preds.length),
    precision,
    recall,
    f1,
    specificity,
    falsePositiveRate: ratio(fp, fp + tn),
    falseNegativeRate: ratio(fn, fn + tp),
    balancedAccuracy: recall !== null && specificity !== null ? (recall + specificity) / 2 : null,
    predictedFraudulent: tp + fp,
    predictedLegitimate: tn + fn,
    actualFraudulent: tp + fn,
    actualLegitimate: tn + fp,
  };
}
