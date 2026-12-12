import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { getLabConfig } from './config';
import type { EvaluationRecord, ImportRecord, LabAsset, PredictionResult } from './types';

export interface LabState {
  assets: LabAsset[];
  imports: ImportRecord[];
  evaluations: EvaluationRecord[];
  predictions: PredictionResult[];
}

const EMPTY: LabState = { assets: [], imports: [], evaluations: [], predictions: [] };
const HISTORY_LIMITS = { imports: 200, evaluations: 200, predictions: 300 };

export const ID_PATTERN = /^[a-f0-9-]{36}$/;

let queue: Promise<unknown> = Promise.resolve();

function statePath(): string {
  return path.join(getLabConfig().dataDir, 'lab-state.json');
}

export function assetDir(assetId: string): string {
  if (!ID_PATTERN.test(assetId)) throw new Error('Invalid asset id.');
  return path.join(getLabConfig().dataDir, 'assets', assetId);
}

export function tmpDir(): string {
  return path.join(getLabConfig().dataDir, 'tmp');
}

export function evaluationResultsPath(evaluationId: string): string {
  if (!ID_PATTERN.test(evaluationId)) throw new Error('Invalid evaluation id.');
  return path.join(getLabConfig().dataDir, 'evaluations', `${evaluationId}.json`);
}

export async function ensureDirs(): Promise<void> {
  const dir = getLabConfig().dataDir;
  await fsp.mkdir(path.join(dir, 'assets'), { recursive: true });
  await fsp.mkdir(path.join(dir, 'evaluations'), { recursive: true });
  await fsp.mkdir(path.join(dir, 'tmp'), { recursive: true });
}

export function readState(): LabState {
  try {
    const parsed = JSON.parse(fs.readFileSync(statePath(), 'utf8')) as Partial<LabState>;
    return {
      assets: parsed.assets ?? [],
      imports: parsed.imports ?? [],
      evaluations: parsed.evaluations ?? [],
      predictions: parsed.predictions ?? [],
    };
  } catch {
    return { ...EMPTY, assets: [], imports: [], evaluations: [], predictions: [] };
  }
}

/** Serialised read-modify-write with an atomic rename so concurrent jobs never corrupt history. */
export function mutateState<T>(fn: (state: LabState) => T): Promise<T> {
  const run = async (): Promise<T> => {
    await ensureDirs();
    const state = readState();
    const result = fn(state);
    state.imports = state.imports.slice(-HISTORY_LIMITS.imports);
    state.evaluations = state.evaluations.slice(-HISTORY_LIMITS.evaluations);
    state.predictions = state.predictions.slice(-HISTORY_LIMITS.predictions);
    const target = statePath();
    const tmp = `${target}.${process.pid}.tmp`;
    await fsp.writeFile(tmp, JSON.stringify(state), 'utf8');
    await fsp.rename(tmp, target);
    return result;
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

export function getAsset(id: string): LabAsset | undefined {
  return readState().assets.find((a) => a.id === id);
}
