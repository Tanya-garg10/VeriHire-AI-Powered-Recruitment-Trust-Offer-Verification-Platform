import fsp from 'fs/promises';
import path from 'path';
import { inspectTarGz, inspectZip, type ArchiveInspection } from './archive';
import type { AssetFile, ModelInfo, TrainingPoint } from './types';

export const MODEL_JSON_NAMES = new Set([
  'config.json',
  'adapter_config.json',
  'trainer_state.json',
  'generation_config.json',
  'tokenizer_config.json',
  'tokenizer.json',
  'special_tokens_map.json',
  'preprocessor_config.json',
  'model.safetensors.index.json',
]);

export const CHECKPOINT_EXTENSIONS = ['.safetensors', '.bin', '.pt', '.pth', '.ckpt', '.gguf'];

type Json = Record<string, unknown>;

interface TensorHeaderSummary {
  tensorCount: number;
  parameterCount: number;
  dtypes: Record<string, number>;
  loraTensors: number;
  metadata: Record<string, string>;
  truncated: boolean;
}

const MAX_SAFETENSORS_HEADER = 100 * 1024 * 1024;

export class ModelFormatError extends Error { }

/** Parses a safetensors header from the leading bytes of a file (never loads tensor data). */
export function parseSafetensorsHeader(head: Buffer, fileSize: number): TensorHeaderSummary {
  if (head.length < 8) throw new ModelFormatError('File is too small to be a safetensors checkpoint.');
  const lenBig = head.readBigUInt64LE(0);
  if (lenBig <= 0n || lenBig > BigInt(MAX_SAFETENSORS_HEADER) || Number(lenBig) + 8 > fileSize) {
    throw new ModelFormatError('Invalid safetensors header length. The file is corrupt or not a safetensors checkpoint.');
  }
  const headerLen = Number(lenBig);
  if (head.length < 8 + headerLen) {
    throw new ModelFormatError('Safetensors header is larger than the preview window.');
  }
  let header: Record<string, unknown>;
  try {
    header = JSON.parse(head.subarray(8, 8 + headerLen).toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new ModelFormatError('Safetensors header is not valid JSON.');
  }

  let tensorCount = 0;
  let parameterCount = 0;
  let loraTensors = 0;
  let maxEnd = 0;
  const dtypes: Record<string, number> = {};
  const metadata: Record<string, string> = {};
  for (const [name, value] of Object.entries(header)) {
    if (name === '__metadata__') {
      if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value as Json).slice(0, 50)) metadata[k] = String(v).slice(0, 300);
      }
      continue;
    }
    const t = value as { dtype?: string; shape?: number[]; data_offsets?: [number, number] };
    if (!t || typeof t.dtype !== 'string' || !Array.isArray(t.shape) || !Array.isArray(t.data_offsets)) {
      throw new ModelFormatError(`Tensor "${name.slice(0, 80)}" has an invalid descriptor.`);
    }
    tensorCount += 1;
    parameterCount += t.shape.reduce((a, b) => a * b, 1);
    dtypes[t.dtype] = (dtypes[t.dtype] ?? 0) + 1;
    if (/lora_[AB]\b|lora_(down|up)|\.lora_/.test(name)) loraTensors += 1;
    maxEnd = Math.max(maxEnd, t.data_offsets[1]);
  }
  const truncated = 8 + headerLen + maxEnd > fileSize;
  return { tensorCount, parameterCount, dtypes, loraTensors, metadata, truncated };
}

async function readHead(filePath: string, length: number): Promise<{ buf: Buffer; size: number }> {
  const fd = await fsp.open(filePath, 'r');
  try {
    const { size } = await fd.stat();
    const buf = Buffer.alloc(Math.min(length, size));
    await fd.read(buf, 0, buf.length, 0);
    return { buf, size };
  } finally {
    await fd.close();
  }
}

export function detectCheckpointMagic(head: Buffer): 'pytorch_zip' | 'pytorch_pickle' | 'gguf' | 'safetensors' | null {
  if (head.length >= 4 && head.toString('latin1', 0, 4) === 'GGUF') return 'gguf';
  if (head.length >= 4 && head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return 'pytorch_zip';
  if (head.length >= 2 && head[0] === 0x80 && head[1] >= 2 && head[1] <= 5) return 'pytorch_pickle';
  if (head.length >= 9) {
    const len = Number(head.readBigUInt64LE(0));
    if (len > 0 && len < MAX_SAFETENSORS_HEADER && head[8] === 0x7b) return 'safetensors';
  }
  return null;
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, 300) : null;
}

function downsample(points: TrainingPoint[], max = 200): TrainingPoint[] {
  if (points.length <= max) return points;
  const step = points.length / max;
  const out: TrainingPoint[] = [];
  for (let i = 0; i < max; i += 1) out.push(points[Math.floor(i * step)]);
  out.push(points[points.length - 1]);
  return out;
}

function findWinRate(doc: unknown, source: string, trail: string[] = [], depth = 0): ModelInfo['reportedWinRate'] {
  if (!doc || typeof doc !== 'object' || depth > 6) return null;
  for (const [k, v] of Object.entries(doc as Json)) {
    if (/win[\s_-]?rate/i.test(k) && typeof v === 'number' && Number.isFinite(v)) {
      const value = v > 1 && v <= 100 ? v / 100 : v;
      if (value >= 0 && value <= 1) return { value, keyPath: [...trail, k].join('.'), source };
    }
    if (Array.isArray(v)) continue;
    const nested = findWinRate(v, source, [...trail, k], depth + 1);
    if (nested) return nested;
  }
  return null;
}

function parseJson(buf: Buffer, label: string, issues: string[]): Json | null {
  try {
    const v: unknown = JSON.parse(buf.toString('utf8'));
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null;
  } catch {
    issues.push(`${label} is not valid JSON.`);
    return null;
  }
}

export async function inspectModelAsset(dir: string, files: AssetFile[]): Promise<ModelInfo> {
  const issues: string[] = [];
  const docs = new Map<string, { source: string; json: Json }>();
  const formats = new Set<string>();
  const inventory: ModelInfo['fileInventory'] = [];
  const tensorSummaries: TensorHeaderSummary[] = [];
  let hasWeights = false;
  let hasAdapterWeights = false;

  const addDoc = (basename: string, source: string, buf: Buffer) => {
    const json = parseJson(buf, `${source}`, issues);
    if (json && !docs.has(basename)) docs.set(basename, { source, json });
  };

  const handleWeightHead = (name: string, head: Buffer, size: number, source: string) => {
    const base = path.posix.basename(name);
    const magic = detectCheckpointMagic(head);
    if (base.endsWith('.safetensors')) {
      try {
        const summary = parseSafetensorsHeader(head, size);
        tensorSummaries.push(summary);
        formats.add('safetensors');
        hasWeights = true;
        if (summary.truncated) issues.push(`${source}: tensor data is shorter than the header declares (truncated upload?).`);
        if (/adapter/i.test(base) || summary.loraTensors > 0) hasAdapterWeights = true;
        inventory.push({ name, size, role: summary.loraTensors > 0 ? 'LoRA adapter weights' : 'Model weights' });
      } catch (e) {
        issues.push(`${source}: ${e instanceof Error ? e.message : 'invalid safetensors file.'}`);
        inventory.push({ name, size, role: 'Invalid safetensors' });
      }
    } else if (base.endsWith('.gguf')) {
      formats.add('gguf');
      hasWeights = true;
      inventory.push({ name, size, role: 'GGUF weights' });
    } else {
      const unverified = head.length === 0; // inside an archive: magic bytes were not read
      const fmt = unverified ? 'pytorch_unverified' : magic === 'pytorch_zip' || magic === 'pytorch_pickle' ? magic : null;
      if (fmt) {
        formats.add(fmt);
        hasWeights = true;
        if (/adapter/i.test(base)) hasAdapterWeights = true;
        issues.push(
          `${base} is a PyTorch pickle-based checkpoint. VeriHire never deserialises it (unsafe); convert to safetensors for serving.`,
        );
      } else {
        issues.push(`${base} does not look like a supported checkpoint.`);
      }
      inventory.push({ name, size, role: fmt ? 'PyTorch checkpoint' : 'Unrecognised file' });
    }
  };

  for (const f of files) {
    const full = path.join(dir, f.name);
    const lower = f.name.toLowerCase();
    if (lower.endsWith('.zip') || lower.endsWith('.tar.gz') || lower.endsWith('.tgz')) {
      let insp: ArchiveInspection;
      try {
        insp = lower.endsWith('.zip') ? await inspectZip(full) : await inspectTarGz(full);
      } catch (e) {
        issues.push(`${f.name}: ${e instanceof Error ? e.message : 'archive could not be read.'}`);
        continue;
      }
      formats.add(`archive:${insp.type}`);
      for (const entry of insp.entries) {
        const base = path.posix.basename(entry.name);
        const cap = insp.captured.get(entry.name);
        if (cap && base.endsWith('.json')) {
          addDoc(base, `${f.name}:${entry.name}`, cap);
          inventory.push({ name: entry.name, size: entry.size, role: 'Metadata' });
        } else if (cap && base.endsWith('.safetensors')) {
          handleWeightHead(entry.name, cap, entry.size, `${f.name}:${entry.name}`);
        } else if (CHECKPOINT_EXTENSIONS.some((x) => base.endsWith(x))) {
          handleWeightHead(entry.name, Buffer.alloc(0), entry.size, `${f.name}:${entry.name}`);
        } else {
          inventory.push({ name: entry.name, size: entry.size, role: 'Other' });
        }
      }
    } else if (lower.endsWith('.json')) {
      const { buf } = await readHead(full, 16 * 1024 * 1024);
      addDoc(path.basename(f.name), f.name, buf);
      inventory.push({ name: f.name, size: f.size, role: 'Metadata' });
    } else if (CHECKPOINT_EXTENSIONS.some((x) => lower.endsWith(x))) {
      const { buf, size } = await readHead(full, 8 * 1024 * 1024);
      handleWeightHead(f.name, buf, size, f.name);
    }
  }

  const adapterCfg = docs.get('adapter_config.json')?.json ?? null;
  const cfg = docs.get('config.json')?.json ?? null;
  const trainer = docs.get('trainer_state.json')?.json ?? null;

  const loraTensors = tensorSummaries.reduce((a, b) => a + b.loraTensors, 0);
  const evidence: string[] = [];
  let kind: ModelInfo['kind'] = 'unknown';
  if (adapterCfg && typeof adapterCfg.peft_type === 'string') {
    kind = 'lora_adapter';
    evidence.push(`adapter_config.json declares peft_type "${adapterCfg.peft_type}".`);
  }
  if (loraTensors > 0) {
    if (kind === 'unknown') kind = 'lora_adapter';
    evidence.push(`${loraTensors} LoRA tensors found in safetensors headers.`);
  }
  if (kind === 'unknown' && hasAdapterWeights) {
    kind = 'lora_adapter';
    evidence.push('Weight file is named as an adapter.');
  }
  if (kind === 'unknown' && hasWeights) {
    kind = 'full_checkpoint';
    evidence.push(
      cfg ? 'Model weights accompanied by a config.json and no adapter markers.' : 'Weight files present with no adapter markers.',
    );
  }
  if (kind === 'lora_adapter' && cfg) evidence.push('config.json is present alongside the adapter (base-model configuration).');

  const missing: string[] = [];
  if (kind === 'lora_adapter') {
    if (!adapterCfg) missing.push('adapter_config.json');
    if (!hasWeights) missing.push('adapter weights (adapter_model.safetensors)');
  } else if (kind === 'full_checkpoint') {
    if (!cfg && !formats.has('gguf')) missing.push('config.json');
  } else {
    missing.push('model weights (.safetensors, .bin, .pt, .pth, .ckpt or .gguf)');
  }

  const total = tensorSummaries.reduce(
    (acc, t) => {
      acc.tensorCount += t.tensorCount;
      acc.parameterCount += t.parameterCount;
      acc.loraTensors += t.loraTensors;
      for (const [d, c] of Object.entries(t.dtypes)) acc.dtypes[d] = (acc.dtypes[d] ?? 0) + c;
      Object.assign(acc.metadata, t.metadata);
      return acc;
    },
    { tensorCount: 0, parameterCount: 0, dtypes: {} as Record<string, number>, loraTensors: 0, metadata: {} as Record<string, string> },
  );

  const architectures = Array.isArray(cfg?.architectures) ? (cfg!.architectures as unknown[]) : [];
  const architecture = str(architectures[0]);
  const configSummary: ModelInfo['config'] = {};
  if (cfg) {
    for (const key of [
      'model_type',
      'torch_dtype',
      'hidden_size',
      'num_hidden_layers',
      'num_attention_heads',
      'vocab_size',
      'max_sequence_length',
      'max_position_embeddings',
      'eos_token_id',
      'template',
    ]) {
      const v = cfg[key];
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') configSummary[key] = v;
    }
    if (cfg.auto_map) {
      configSummary.requires_custom_code = true;
      issues.push('config.json declares auto_map (custom modelling code). The inference server must explicitly opt in to trusted remote code.');
    }
  }

  const peft = adapterCfg
    ? {
      type: str(adapterCfg.peft_type),
      taskType: str(adapterCfg.task_type),
      rank: num(adapterCfg.r),
      alpha: num(adapterCfg.lora_alpha),
      dropout: num(adapterCfg.lora_dropout),
      targetModules: Array.isArray(adapterCfg.target_modules)
        ? (adapterCfg.target_modules as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 30)
        : [],
    }
    : null;

  let training: ModelInfo['training'] = null;
  if (trainer) {
    const log = Array.isArray(trainer.log_history) ? (trainer.log_history as Json[]) : [];
    const trainLoss: TrainingPoint[] = [];
    const evalLoss: TrainingPoint[] = [];
    for (const row of log) {
      const step = num(row.step);
      if (step === null) continue;
      const loss = num(row.loss);
      const ev = num(row.eval_loss);
      if (loss !== null) trainLoss.push({ step, value: loss });
      if (ev !== null) evalLoss.push({ step, value: ev });
    }
    training = {
      globalStep: num(trainer.global_step),
      epoch: num(trainer.epoch),
      numTrainEpochs: num(trainer.num_train_epochs),
      bestMetric: num(trainer.best_metric),
      finalTrainLoss: trainLoss.at(-1)?.value ?? null,
      finalEvalLoss: evalLoss.at(-1)?.value ?? null,
      trainLoss: downsample(trainLoss),
      evalLoss: downsample(evalLoss),
    };
  }

  let reportedWinRate: ModelInfo['reportedWinRate'] = null;
  for (const [name, d] of docs) {
    reportedWinRate = findWinRate(d.json, name);
    if (reportedWinRate) break;
  }

  const taskType = peft?.taskType ?? null;
  const archText = `${architecture ?? ''} ${taskType ?? ''}`;
  const family = /SequenceClassification|TEXT_CLS|SEQ_CLS/i.test(archText)
    ? 'sequence_classification'
    : /CausalLM|ConditionalGeneration|CAUSAL_LM|Seq2Seq|NemotronH|Reasoning/i.test(archText)
      ? 'generative'
      : 'unknown';

  return {
    kind,
    kindEvidence: evidence,
    checkpointFormats: [...formats],
    architecture,
    modelType: str(cfg?.model_type),
    modelId: str(cfg?._name_or_path),
    baseModel: str(adapterCfg?.base_model_name_or_path),
    peft,
    config: configSummary,
    tensorSummary: tensorSummaries.length ? total : null,
    training,
    reportedWinRate,
    fileInventory: inventory.slice(0, 200),
    missingRequired: missing,
    issues,
    task: {
      taskType,
      family,
      note:
        family === 'sequence_classification'
          ? 'Declares a sequence-classification head. Output labels are still read from the serving endpoint and validated.'
          : 'Generative model. VeriHire does not assume a binary classifier: outputs are parsed, mapped to a label only when unambiguous, and counted as invalid otherwise.',
    },
    inspectedAt: new Date().toISOString(),
  };
}
