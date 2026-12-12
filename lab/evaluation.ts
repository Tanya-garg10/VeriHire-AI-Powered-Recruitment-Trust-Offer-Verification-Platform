import crypto from 'crypto';
import fsp from 'fs/promises';
import path from 'path';
import { getLabConfig, redactSecrets } from './config';
import { loadDatasetFile, postingForModel, postingText, textFingerprint, type NormalizedRecord } from './dataset';
import { detectIndicators } from './indicators';
import { callModel, InferenceError, inferenceHost, inferenceStatus, validateModelOutput } from './inference';
import { computeMetrics, type ScoredPrediction } from './metrics';
import { assetDir, evaluationResultsPath, getAsset, mutateState } from './store';
import type { EvaluationError, EvaluationRecord, LabAsset } from './types';

export class EvaluationConfigError extends Error {
  constructor(message: string, readonly status = 400, readonly code = 'EVALUATION_NOT_ALLOWED') {
    super(message);
  }
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const rnd = mulberry32(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function assertModelUsable(model: LabAsset | undefined): LabAsset {
  if (!model || model.kind !== 'model') throw new EvaluationConfigError('Select an imported model.', 404, 'MODEL_NOT_FOUND');
  if (model.status !== 'ready' || !model.modelInfo) throw new EvaluationConfigError('The selected model has not finished processing successfully.', 409, 'MODEL_NOT_READY');
  if (model.modelInfo.missingRequired.length > 0) {
    throw new EvaluationConfigError(`The model bundle is incomplete. Missing: ${model.modelInfo.missingRequired.join(', ')}.`, 409, 'MODEL_INCOMPLETE');
  }
  return model;
}

export interface StartEvaluationInput {
  modelAssetId: string;
  testDatasetId: string;
  trainDatasetId?: string;
  maxSamples?: number;
  seed?: number;
}

export async function startEvaluation(input: StartEvaluationInput): Promise<EvaluationRecord> {
  const cfg = getLabConfig();
  const status = inferenceStatus();
  if (!status.configured) {
    throw new EvaluationConfigError('No inference endpoint is configured. ' + status.setupHint, 503, 'INFERENCE_NOT_CONFIGURED');
  }
  const model = assertModelUsable(getAsset(input.modelAssetId));
  const test = getAsset(input.testDatasetId);
  if (!test || test.kind !== 'dataset' || test.status !== 'ready' || !test.analysis) {
    throw new EvaluationConfigError('Select a processed test dataset.', 404, 'DATASET_NOT_FOUND');
  }
  if (test.role !== 'test') {
    throw new EvaluationConfigError(
      'Classification metrics require a dataset explicitly marked as a held-out test set. Mark this dataset as "Held-out test" first.',
      422,
      'NOT_HELD_OUT',
    );
  }
  if (test.analysis.legitimate + test.analysis.fraudulent === 0) {
    throw new EvaluationConfigError('The test dataset has no records labelled legitimate or fraudulent.', 422, 'NO_LABELS');
  }
  if (test.analysis.legitimate === 0 || test.analysis.fraudulent === 0) {
    throw new EvaluationConfigError('The test dataset contains only one class; precision, recall and F1 would be undefined.', 422, 'SINGLE_CLASS');
  }
  let train: LabAsset | undefined;
  if (input.trainDatasetId) {
    train = getAsset(input.trainDatasetId);
    if (!train || train.kind !== 'dataset' || train.status !== 'ready') {
      throw new EvaluationConfigError('The selected training dataset was not found.', 404, 'DATASET_NOT_FOUND');
    }
    if (train.id === test.id) throw new EvaluationConfigError('Training and test datasets must be different.', 422, 'SAME_DATASET');
  }

  const requested = Math.max(1, Math.min(Math.floor(input.maxSamples ?? 100), cfg.maxEvalSamples));
  const seed = Number.isInteger(input.seed) ? (input.seed as number) : Math.floor(Math.random() * 2 ** 31);

  const record: EvaluationRecord = {
    id: crypto.randomUUID(),
    status: 'running',
    createdAt: new Date().toISOString(),
    modelAssetId: model.id,
    modelName: model.name,
    testDatasetId: test.id,
    testDatasetName: test.name,
    trainDatasetId: train?.id,
    requestedSamples: requested,
    sampledRecords: 0,
    excludedForLeakage: 0,
    leakageChecked: Boolean(train),
    seed,
    inferenceEndpointHost: inferenceHost(),
    inferenceModelName: status.modelName,
    progress: { done: 0, total: requested },
    errors: [],
    winRate: model.modelInfo!.reportedWinRate,
    notes: [
      'Positive class is "fraudulent". Metrics use only predictions that parsed into a valid label; invalid outputs reduce coverage.',
      'VeriHire cannot verify which weights the inference endpoint serves. The endpoint host and model name are recorded with this run.',
      ...(train ? [] : ['No training dataset was selected, so train/test overlap could not be checked.']),
    ],
  };
  await mutateState((s) => {
    s.evaluations.push(record);
  });
  void runEvaluation(record.id, test, train).catch(() => undefined);
  return record;
}

const activeRuns = new Set<string>();
export function isEvaluationActive(id: string): boolean {
  return activeRuns.has(id);
}

function patchEvaluation(id: string, fn: (e: EvaluationRecord) => void): Promise<void> {
  return mutateState((s) => {
    const e = s.evaluations.find((x) => x.id === id);
    if (e) fn(e);
  });
}

async function runEvaluation(id: string, test: LabAsset, train?: LabAsset): Promise<void> {
  activeRuns.add(id);
  try {
    const cfg = getLabConfig();
    const testFile = test.files[0];
    const loaded = await loadDatasetFile(path.join(assetDir(test.id), testFile.name), testFile.format as 'csv' | 'jsonl', `${test.id}:${testFile.sha256}`);

    let excluded = 0;
    let trainPrints: Set<string> | null = null;
    if (train) {
      const trainFile = train.files[0];
      const t = await loadDatasetFile(path.join(assetDir(train.id), trainFile.name), trainFile.format as 'csv' | 'jsonl', `${train.id}:${trainFile.sha256}`);
      trainPrints = new Set(t.records.map(textFingerprint));
    }

    const eligible: NormalizedRecord[] = [];
    for (const r of loaded.records) {
      if (r.label !== 'legitimate' && r.label !== 'fraudulent') continue;
      if (trainPrints?.has(textFingerprint(r))) {
        excluded += 1;
        continue;
      }
      eligible.push(r);
    }
    const ev = (await mutateReadEval(id))!;
    const sample = seededShuffle(eligible, ev.seed).slice(0, ev.requestedSamples);
    if (sample.length === 0) throw new Error('No eligible labelled records remain after leakage filtering.');
    await patchEvaluation(id, (e) => {
      e.sampledRecords = sample.length;
      e.excludedForLeakage = excluded;
      e.progress = { done: 0, total: sample.length };
      if (sample.length < e.requestedSamples) e.notes.push(`Only ${sample.length} eligible records were available.`);
      if (excluded > 0) e.notes.push(`${excluded} test records matched training text and were excluded.`);
    });

    const scored: ScoredPrediction[] = new Array(sample.length);
    const details: Array<{ index: number; truth: string; status: string; predicted: string | null }> = new Array(sample.length);
    const errors: EvaluationError[] = [];
    const invalidBreakdown: Record<string, number> = {};
    let done = 0;
    let consecutiveFailures = 0;
    let abort: string | null = null;
    let cursor = 0;

    const worker = async () => {
      while (!abort) {
        const i = cursor++;
        if (i >= sample.length) return;
        const rec = sample[i];
        const truth = rec.label as 'legitimate' | 'fraudulent';
        let predicted: 'legitimate' | 'fraudulent' | null = null;
        let status = 'valid';
        let explanation = '';
        try {
          const out = await callModel(postingForModel(rec));
          const v = validateModelOutput(out.text);
          status = v.status;
          predicted = v.label;
          explanation = v.explanation ?? '';
          consecutiveFailures = 0;
        } catch (err) {
          status = 'error';
          consecutiveFailures += 1;
          if (err instanceof InferenceError && err.code === 'NOT_CONFIGURED') abort = err.message;
          if (consecutiveFailures >= 5) abort = `Aborted after repeated inference failures. Last error: ${redactSecrets(err instanceof Error ? err.message : 'unknown')}`;
        }
        if (status !== 'valid') invalidBreakdown[status] = (invalidBreakdown[status] ?? 0) + 1;
        scored[i] = { truth, predicted };
        details[i] = { index: rec.index, truth, status, predicted };
        if (predicted && predicted !== truth && errors.length < 50) {
          errors.push({
            kind: predicted === 'fraudulent' ? 'false_positive' : 'false_negative',
            index: rec.index,
            jobTitle: rec.jobTitle.slice(0, 200),
            company: rec.company.slice(0, 200),
            excerpt: (rec.description || postingText(rec)).slice(0, 400),
            modelExplanation: explanation.slice(0, 600),
            ruleIndicators: detectIndicators(postingText(rec)).map((e) => e.label),
          });
        }
        done += 1;
        if (done % 5 === 0 || done === sample.length) {
          const d = done;
          await patchEvaluation(id, (e) => {
            e.progress.done = d;
          });
        }
      }
    };
    await Promise.all(Array.from({ length: cfg.evalConcurrency }, worker));
    if (abort) throw new Error(abort);

    const metrics = computeMetrics(scored);
    await fsp.mkdir(path.dirname(evaluationResultsPath(id)), { recursive: true });
    await fsp.writeFile(evaluationResultsPath(id), JSON.stringify(details), 'utf8');
    await patchEvaluation(id, (e) => {
      e.status = 'completed';
      e.finishedAt = new Date().toISOString();
      e.metrics = metrics;
      e.invalidBreakdown = invalidBreakdown;
      e.errors = errors;
      e.progress.done = sample.length;
      if (metrics.evaluated === 0) e.notes.push('No model output could be parsed into a label, so no metrics are available.');
    });
  } catch (err) {
    await patchEvaluation(id, (e) => {
      e.status = 'failed';
      e.finishedAt = new Date().toISOString();
      e.error = redactSecrets(err instanceof Error ? err.message : 'Evaluation failed.');
    });
  } finally {
    activeRuns.delete(id);
  }
}

async function mutateReadEval(id: string): Promise<EvaluationRecord | undefined> {
  return mutateState((s) => s.evaluations.find((e) => e.id === id));
}
