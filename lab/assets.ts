import crypto from 'crypto';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { Transform } from 'stream';
import { pipeline } from 'stream/promises';
import type { Readable } from 'stream';
import { getLabConfig, redactSecrets } from './config';
import { analyzeDataset, DatasetError, dropDatasetCache, loadDatasetFile } from './dataset';
import { CHECKPOINT_EXTENSIONS, detectCheckpointMagic, inspectModelAsset, MODEL_JSON_NAMES } from './model';
import { assetDir, ensureDirs, getAsset, mutateState, tmpDir } from './store';
import type { AssetFile, AssetKind, AssetSource, DatasetRole, ImportRecord, LabAsset } from './types';

export class UploadError extends Error {
  constructor(message: string, readonly status = 400, readonly code = 'INVALID_UPLOAD') {
    super(message);
  }
}

export type FileFormat = 'csv' | 'jsonl' | 'zip' | 'tar.gz' | 'safetensors' | 'bin' | 'pt' | 'pth' | 'ckpt' | 'gguf' | 'json';

export const SUPPORTED_FORMATS = {
  dataset: ['.csv', '.jsonl'],
  model: ['.zip', '.tar.gz', '.tgz', ...CHECKPOINT_EXTENSIONS, '.json (config / trainer_state / adapter_config)'],
};

export function sanitizeFilename(input: string): string {
  const base = path.basename(input.replace(/\\/g, '/')).normalize('NFKC');
  const cleaned = base.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^\.+/, '').slice(-120);
  return cleaned || 'file';
}

export function classifyFile(kind: AssetKind, filename: string): FileFormat {
  const lower = filename.toLowerCase();
  if (kind === 'dataset') {
    if (lower.endsWith('.csv')) return 'csv';
    if (lower.endsWith('.jsonl')) return 'jsonl';
    throw new UploadError('Datasets must be CSV or JSONL files.', 415, 'UNSUPPORTED_FORMAT');
  }
  if (lower.endsWith('.tar.gz') || lower.endsWith('.tgz')) return 'tar.gz';
  if (lower.endsWith('.zip')) return 'zip';
  for (const ext of CHECKPOINT_EXTENSIONS) {
    if (lower.endsWith(ext)) return ext.slice(1) as FileFormat;
  }
  if (lower.endsWith('.json')) {
    if (MODEL_JSON_NAMES.has(lower)) return 'json';
    throw new UploadError(
      `JSON file "${filename}" is not a recognised model metadata file (${[...MODEL_JSON_NAMES].slice(0, 5).join(', ')}, …).`,
      415,
      'UNSUPPORTED_FORMAT',
    );
  }
  throw new UploadError(
    'Model artifacts must be ZIP, TAR.GZ, or a checkpoint (.safetensors, .bin, .pt, .pth, .ckpt, .gguf) with optional config JSON files.',
    415,
    'UNSUPPORTED_FORMAT',
  );
}

export function maxBytesFor(kind: AssetKind): number {
  const cfg = getLabConfig();
  return kind === 'dataset' ? cfg.maxDatasetBytes : cfg.maxModelBytes;
}

/** Streams to a temp file while enforcing a hard byte limit and hashing. */
export async function streamToTemp(
  source: Readable,
  maxBytes: number,
  onChunk?: (bytes: number) => void,
): Promise<{ tmpPath: string; size: number; sha256: string }> {
  await ensureDirs();
  const tmpPath = path.join(tmpDir(), `${crypto.randomUUID()}.part`);
  const hash = crypto.createHash('sha256');
  let size = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      size += chunk.length;
      if (size > maxBytes) {
        cb(new UploadError(`File exceeds the ${(maxBytes / 1048576).toFixed(0)} MB limit.`, 413, 'FILE_TOO_LARGE'));
        return;
      }
      hash.update(chunk);
      onChunk?.(chunk.length);
      cb(null, chunk);
    },
  });
  try {
    await pipeline(source, limiter, fs.createWriteStream(tmpPath, { flags: 'wx' }));
  } catch (err) {
    await fsp.rm(tmpPath, { force: true });
    if (err instanceof UploadError) throw err;
    throw new UploadError(`Transfer failed: ${redactSecrets(err instanceof Error ? err.message : 'unknown error')}`, 502, 'TRANSFER_FAILED');
  }
  if (size === 0) {
    await fsp.rm(tmpPath, { force: true });
    throw new UploadError('The file is empty.', 400, 'EMPTY_FILE');
  }
  return { tmpPath, size, sha256: hash.digest('hex') };
}

async function readHead(filePath: string, n: number): Promise<Buffer> {
  const fd = await fsp.open(filePath, 'r');
  try {
    const buf = Buffer.alloc(n);
    const { bytesRead } = await fd.read(buf, 0, n, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await fd.close();
  }
}

/** Content sniffing so the extension alone is never trusted. */
export async function validateContent(format: FileFormat, filePath: string): Promise<void> {
  const head = await readHead(filePath, 64 * 1024);
  switch (format) {
    case 'csv':
    case 'jsonl':
      if (head.includes(0)) throw new UploadError('The file contains binary data and is not a text dataset.', 415, 'CONTENT_MISMATCH');
      break;
    case 'zip':
      if (!(head[0] === 0x50 && head[1] === 0x4b)) throw new UploadError('The file is not a valid ZIP archive.', 415, 'CONTENT_MISMATCH');
      break;
    case 'tar.gz':
      if (!(head[0] === 0x1f && head[1] === 0x8b)) throw new UploadError('The file is not a valid gzip archive.', 415, 'CONTENT_MISMATCH');
      break;
    case 'json':
      if (head.includes(0) || !/^\s*\{/.test(head.toString('utf8', 0, 256))) {
        throw new UploadError('The file is not a JSON object.', 415, 'CONTENT_MISMATCH');
      }
      break;
    default: {
      const magic = detectCheckpointMagic(head);
      if (!magic) throw new UploadError('The file does not match any supported checkpoint format.', 415, 'CONTENT_MISMATCH');
      if (format === 'safetensors' && magic !== 'safetensors') throw new UploadError('The file is not a valid safetensors checkpoint.', 415, 'CONTENT_MISMATCH');
      if (format === 'gguf' && magic !== 'gguf') throw new UploadError('The file is not a valid GGUF checkpoint.', 415, 'CONTENT_MISMATCH');
      if (['bin', 'pt', 'pth', 'ckpt'].includes(format) && !['pytorch_zip', 'pytorch_pickle', 'safetensors'].includes(magic)) {
        throw new UploadError('The file is not a recognised checkpoint.', 415, 'CONTENT_MISMATCH');
      }
    }
  }
}

// --------------------------------------------------------------- import records

export async function createImport(method: ImportRecord['method'], label: string): Promise<ImportRecord> {
  const rec: ImportRecord = {
    id: crypto.randomUUID(),
    method,
    status: 'running',
    label,
    startedAt: new Date().toISOString(),
    progress: { stage: 'Queued', filesDone: 0, filesTotal: 0, bytesDone: 0, bytesTotal: 0 },
    assetIds: [],
    fileNames: [],
    warnings: [],
    log: [{ at: new Date().toISOString(), message: 'Import started.' }],
  };
  await mutateState((s) => {
    s.imports.push(rec);
  });
  return rec;
}

export function updateImport(
  id: string,
  patch: (rec: ImportRecord) => void,
): Promise<void> {
  return mutateState((s) => {
    const rec = s.imports.find((i) => i.id === id);
    if (rec) {
      patch(rec);
      rec.log = rec.log.slice(-60);
    }
  });
}

export function logImport(rec: ImportRecord, message: string): void {
  rec.log.push({ at: new Date().toISOString(), message: redactSecrets(message) });
}

export async function failImport(id: string, message: string): Promise<void> {
  await updateImport(id, (r) => {
    r.status = 'failed';
    r.error = redactSecrets(message);
    r.finishedAt = new Date().toISOString();
    r.progress.stage = 'Failed';
    logImport(r, `Failed: ${message}`);
  });
}

// --------------------------------------------------------------- assets

export interface AddFileOptions {
  kind: AssetKind;
  format: FileFormat;
  filename: string;
  tmpPath: string;
  size: number;
  sha256: string;
  source: AssetSource;
  role?: DatasetRole;
  attachToAssetId?: string;
  assetName?: string;
}

/** Moves a validated temp file into an asset (new or existing model) and runs analysis. */
export async function addFileToAsset(opts: AddFileOptions): Promise<LabAsset> {
  const now = new Date().toISOString();
  const fileRecord: AssetFile = {
    name: opts.filename,
    size: opts.size,
    sha256: opts.sha256,
    format: opts.format,
    addedAt: now,
  };

  let assetId = opts.attachToAssetId;
  if (assetId) {
    const existing = getAsset(assetId);
    if (!existing || existing.kind !== 'model' || opts.kind !== 'model') {
      await fsp.rm(opts.tmpPath, { force: true });
      throw new UploadError('The target model asset was not found.', 404, 'ASSET_NOT_FOUND');
    }
  } else {
    assetId = crypto.randomUUID();
  }
  const id = assetId;

  try {
    await mutateState((s) => {
      const existing = s.assets.find((a) => a.id === id);
      if (existing) {
        existing.files = [...existing.files.filter((f) => f.name !== fileRecord.name), fileRecord];
        existing.status = 'processing';
        existing.updatedAt = now;
      } else {
        s.assets.push({
          id,
          kind: opts.kind,
          name: opts.assetName ?? opts.filename,
          source: opts.source,
          files: [fileRecord],
          createdAt: now,
          updatedAt: now,
          status: 'processing',
          ...(opts.kind === 'dataset' ? { role: opts.role ?? 'unspecified' } : {}),
        });
      }
    });
    const dir = assetDir(id);
    await fsp.mkdir(dir, { recursive: true });
    await fsp.rename(opts.tmpPath, path.join(dir, opts.filename));
  } catch (err) {
    await fsp.rm(opts.tmpPath, { force: true });
    throw err;
  }
  return processAsset(id);
}

export async function processAsset(id: string): Promise<LabAsset> {
  const asset = getAsset(id);
  if (!asset) throw new UploadError('Asset not found.', 404, 'ASSET_NOT_FOUND');
  const dir = assetDir(id);
  try {
    if (asset.kind === 'dataset') {
      const file = asset.files[0];
      const format = file.format as 'csv' | 'jsonl';
      dropDatasetCache(`${id}:${file.sha256}`);
      const loaded = await loadDatasetFile(path.join(dir, file.name), format, `${id}:${file.sha256}`);
      const analysis = analyzeDataset(loaded);
      await mutateState((s) => {
        const a = s.assets.find((x) => x.id === id);
        if (a) {
          a.analysis = analysis;
          a.status = 'ready';
          a.error = undefined;
          a.updatedAt = new Date().toISOString();
        }
      });
    } else {
      const modelInfo = await inspectModelAsset(dir, asset.files);
      await mutateState((s) => {
        const a = s.assets.find((x) => x.id === id);
        if (a) {
          a.modelInfo = modelInfo;
          a.status = modelInfo.kind === 'unknown' && modelInfo.issues.length > 0 && modelInfo.fileInventory.length === 0 ? 'failed' : 'ready';
          a.error = a.status === 'failed' ? modelInfo.issues[0] : undefined;
          a.updatedAt = new Date().toISOString();
        }
      });
    }
  } catch (err) {
    const message =
      err instanceof DatasetError || err instanceof Error ? err.message : 'Processing failed.';
    await mutateState((s) => {
      const a = s.assets.find((x) => x.id === id);
      if (a) {
        a.status = 'failed';
        a.error = redactSecrets(message);
        a.updatedAt = new Date().toISOString();
      }
    });
    if (asset.kind === 'dataset') {
      // An invalid dataset is not kept on disk; the failed record stays in history.
      await fsp.rm(dir, { recursive: true, force: true });
    }
  }
  return getAsset(id)!;
}

export async function deleteAsset(id: string): Promise<void> {
  const asset = getAsset(id);
  if (!asset) throw new UploadError('Asset not found.', 404, 'ASSET_NOT_FOUND');
  await mutateState((s) => {
    if (s.evaluations.some((e) => e.status === 'running' && (e.modelAssetId === id || e.testDatasetId === id || e.trainDatasetId === id))) {
      throw new UploadError('This asset is used by a running evaluation.', 409, 'ASSET_IN_USE');
    }
    s.assets = s.assets.filter((a) => a.id !== id);
  });
  if (asset.kind === 'dataset' && asset.files[0]) dropDatasetCache(`${id}:${asset.files[0].sha256}`);
  await fsp.rm(assetDir(id), { recursive: true, force: true });
}
