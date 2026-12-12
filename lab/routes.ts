import crypto from 'crypto';
import fsp from 'fs/promises';
import path from 'path';
import express, { type Request, type Response } from 'express';
import { requireAdmin, type AdminIdentity } from './auth';
import {
  addFileToAsset,
  classifyFile,
  createImport,
  deleteAsset,
  failImport,
  logImport,
  maxBytesFor,
  sanitizeFilename,
  streamToTemp,
  SUPPORTED_FORMATS,
  updateImport,
  UploadError,
  validateContent,
} from './assets';
import { getLabConfig, redactSecrets } from './config';
import { loadDatasetFile, postingForModel, postingText, DatasetError } from './dataset';
import { assertModelUsable, EvaluationConfigError, isEvaluationActive, startEvaluation } from './evaluation';
import { runGithubImport, GithubImportError, parseGithubUrl } from './github';
import { detectIndicators } from './indicators';
import { callModel, InferenceError, inferenceHost, inferenceStatus, validateModelOutput } from './inference';
import { assetDir, evaluationResultsPath, getAsset, ID_PATTERN, mutateState, readState } from './store';
import type { DatasetRole, LabStatus, PredictionResult } from './types';

const activeImports = new Set<string>();
const MAX_INPUT_CHARS = 20000;

function fail(res: Response, err: unknown): void {
  if (err instanceof UploadError || err instanceof EvaluationConfigError) {
    res.status(err.status).json({ error: err.message, code: err.code });
  } else if (err instanceof GithubImportError || err instanceof DatasetError) {
    res.status(400).json({ error: err.message });
  } else {
    console.error('[adaption-lab]', redactSecrets(err instanceof Error ? err.stack ?? err.message : String(err)));
    res.status(500).json({ error: 'Unexpected server error in the Adaption AI Lab.' });
  }
}

const wrap =
  (fn: (req: Request, res: Response) => Promise<void>) =>
    (req: Request, res: Response) => {
      fn(req, res).catch((err) => fail(res, err));
    };

function param(req: Request, name: string): string {
  const v = req.params[name];
  if (!ID_PATTERN.test(v)) throw new UploadError('Invalid identifier.', 400, 'INVALID_ID');
  return v;
}

function policyAction(label: 'legitimate' | 'fraudulent' | null, indicatorCount: number): string {
  if (label === 'fraudulent') {
    return 'Do not pay any fee or share identity or banking documents. Verify the employer through its official website or a registered job portal, and report the posting.';
  }
  if (label === 'legitimate') {
    return indicatorCount > 0
      ? 'The model did not flag this posting, but rule-based signals were found. Verify the employer independently before sharing personal data.'
      : 'No fraud label was produced. A model label is not proof of legitimacy; still confirm the employer through official channels.';
  }
  return 'The model output could not be used. Do not rely on this result; review the posting manually.';
}

export function registerLabRoutes(app: express.Express): void {
  const r = express.Router();
  r.use(requireAdmin);

  r.get('/status', (req, res) => {
    const cfg = getLabConfig();
    const status: LabStatus = {
      inference: inferenceStatus(),
      github: { tokenConfigured: Boolean(cfg.githubToken) },
      storage: {
        persistent: cfg.persistentStorage,
        note: cfg.persistentStorage
          ? 'Imports and history are stored on the server filesystem.'
          : 'This host has an ephemeral filesystem. Imports and history will be lost on restart. Set ADAPTION_LAB_DATA_DIR to a persistent volume.',
      },
      limits: {
        maxDatasetMb: Math.round(cfg.maxDatasetBytes / 1048576),
        maxModelMb: Math.round(cfg.maxModelBytes / 1048576),
        maxEvalSamples: cfg.maxEvalSamples,
      },
      formats: SUPPORTED_FORMATS,
      admin: { email: (req as Request & { labAdmin?: AdminIdentity }).labAdmin?.email ?? null },
    };
    res.json(status);
  });

  // ---- assets
  r.get('/assets', (_req, res) => {
    res.json({ assets: readState().assets.slice().reverse() });
  });

  r.get('/assets/:id', wrap(async (req, res) => {
    const asset = getAsset(param(req, 'id'));
    if (!asset) throw new UploadError('Asset not found.', 404, 'ASSET_NOT_FOUND');
    res.json({ asset });
  }));

  r.delete('/assets/:id', wrap(async (req, res) => {
    await deleteAsset(param(req, 'id'));
    res.json({ ok: true });
  }));

  r.patch('/assets/:id', express.json({ limit: '10kb' }), wrap(async (req, res) => {
    const id = param(req, 'id');
    const role = (req.body as { role?: string }).role as DatasetRole | undefined;
    if (!role || !['train', 'test', 'unspecified'].includes(role)) {
      throw new UploadError('role must be train, test or unspecified.', 400, 'INVALID_ROLE');
    }
    const updated = await mutateState((s) => {
      const a = s.assets.find((x) => x.id === id);
      if (!a || a.kind !== 'dataset') return null;
      a.role = role;
      a.updatedAt = new Date().toISOString();
      return a;
    });
    if (!updated) throw new UploadError('Dataset not found.', 404, 'ASSET_NOT_FOUND');
    res.json({ asset: updated });
  }));

  r.get('/datasets/:id/records', wrap(async (req, res) => {
    const asset = getAsset(param(req, 'id'));
    if (!asset || asset.kind !== 'dataset' || asset.status !== 'ready') throw new UploadError('Dataset not found.', 404, 'ASSET_NOT_FOUND');
    const file = asset.files[0];
    const ds = await loadDatasetFile(path.join(assetDir(asset.id), file.name), file.format as 'csv' | 'jsonl', `${asset.id}:${file.sha256}`);
    const q = String(req.query.q ?? '').trim().toLowerCase().slice(0, 100);
    const label = String(req.query.label ?? '');
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const filtered = ds.records.filter(
      (rec) =>
        (!label || rec.label === label) &&
        (!q || `${rec.jobTitle} ${rec.company}`.toLowerCase().includes(q)),
    );
    res.json({
      total: filtered.length,
      records: filtered.slice(offset, offset + limit).map((rec) => ({
        index: rec.index,
        jobTitle: rec.jobTitle.slice(0, 160),
        company: rec.company.slice(0, 120),
        label: rec.label,
      })),
    });
  }));

  // ---- uploads (raw body; avoids buffering large files in memory)
  r.post('/upload', wrap(async (req, res) => {
    const kind = req.query.kind === 'model' ? 'model' : req.query.kind === 'dataset' ? 'dataset' : null;
    if (!kind) throw new UploadError('kind must be "dataset" or "model".', 400, 'INVALID_KIND');
    const filename = sanitizeFilename(String(req.query.filename ?? ''));
    const format = classifyFile(kind, filename);
    const limit = maxBytesFor(kind);
    const declared = Number(req.headers['content-length'] ?? 0);
    if (declared > limit) throw new UploadError(`File exceeds the ${(limit / 1048576).toFixed(0)} MB limit.`, 413, 'FILE_TOO_LARGE');
    const role = String(req.query.role ?? 'unspecified') as DatasetRole;
    if (!['train', 'test', 'unspecified'].includes(role)) throw new UploadError('Invalid dataset role.', 400, 'INVALID_ROLE');
    const attach = req.query.assetId ? String(req.query.assetId) : undefined;
    if (attach && !ID_PATTERN.test(attach)) throw new UploadError('Invalid identifier.', 400, 'INVALID_ID');

    const rec = await createImport('upload', filename);
    try {
      await updateImport(rec.id, (x) => {
        x.fileNames = [filename];
        x.progress = { stage: 'Receiving file', filesDone: 0, filesTotal: 1, bytesDone: 0, bytesTotal: declared };
      });
      const file = await streamToTemp(req, limit);
      try {
        await updateImport(rec.id, (x) => {
          x.progress.stage = 'Validating content';
          x.progress.bytesDone = file.size;
        });
        await validateContent(format, file.tmpPath);
      } catch (err) {
        await fsp.rm(file.tmpPath, { force: true });
        throw err;
      }
      await updateImport(rec.id, (x) => {
        x.progress.stage = kind === 'dataset' ? 'Analysing dataset' : 'Inspecting model';
      });
      const asset = await addFileToAsset({
        kind,
        format,
        filename,
        tmpPath: file.tmpPath,
        size: file.size,
        sha256: file.sha256,
        source: { type: 'upload' },
        role,
        attachToAssetId: attach,
      });
      await updateImport(rec.id, (x) => {
        x.assetIds = [asset.id];
        x.status = asset.status === 'failed' ? 'failed' : 'completed';
        x.error = asset.status === 'failed' ? asset.error : undefined;
        x.finishedAt = new Date().toISOString();
        x.progress.filesDone = 1;
        x.progress.stage = asset.status === 'failed' ? 'Failed' : 'Completed';
        logImport(x, asset.status === 'failed' ? `Processing failed: ${asset.error}` : 'Upload processed.');
      });
      res.status(asset.status === 'failed' ? 422 : 201).json({ asset, importId: rec.id, ...(asset.status === 'failed' ? { error: asset.error } : {}) });
    } catch (err) {
      await failImport(rec.id, err instanceof Error ? err.message : 'Upload failed.');
      throw err;
    }
  }));

  // ---- GitHub import
  r.post('/github/import', express.json({ limit: '20kb' }), wrap(async (req, res) => {
    const body = req.body as { url?: string; branch?: string; path?: string; kind?: string; role?: string };
    if (!body.url || typeof body.url !== 'string') throw new UploadError('Repository URL is required.', 400, 'URL_REQUIRED');
    parseGithubUrl(body.url, body.branch, body.path); // fail fast with a clear message
    const kind = body.kind === 'dataset' || body.kind === 'model' ? body.kind : undefined;
    const role = (['train', 'test', 'unspecified'].includes(body.role ?? '') ? body.role : 'unspecified') as DatasetRole;
    const rec = await createImport('github', body.url.slice(0, 200));
    activeImports.add(rec.id);
    void runGithubImport(rec.id, { url: body.url, branch: body.branch, path: body.path, kind, role }).finally(() => activeImports.delete(rec.id));
    res.status(202).json({ import: rec });
  }));

  const reconcileImports = () =>
    mutateState((s) => {
      for (const i of s.imports) {
        if (i.status === 'running' && !activeImports.has(i.id) && Date.now() - Date.parse(i.startedAt) > 60_000 && i.method === 'github') {
          i.status = 'failed';
          i.error = 'Import was interrupted (server restarted).';
          i.finishedAt = new Date().toISOString();
        }
      }
    });

  r.get('/imports', wrap(async (_req, res) => {
    await reconcileImports();
    res.json({ imports: readState().imports.slice().reverse() });
  }));

  r.get('/imports/:id', wrap(async (req, res) => {
    const rec = readState().imports.find((i) => i.id === param(req, 'id'));
    if (!rec) throw new UploadError('Import not found.', 404, 'IMPORT_NOT_FOUND');
    res.json({ import: rec });
  }));

  // ---- evaluations
  r.post('/evaluations', express.json({ limit: '10kb' }), wrap(async (req, res) => {
    const b = req.body as { modelAssetId?: string; testDatasetId?: string; trainDatasetId?: string; maxSamples?: number; seed?: number };
    if (!b.modelAssetId || !b.testDatasetId) throw new UploadError('modelAssetId and testDatasetId are required.', 400, 'MISSING_FIELDS');
    for (const v of [b.modelAssetId, b.testDatasetId, b.trainDatasetId]) {
      if (v !== undefined && !ID_PATTERN.test(v)) throw new UploadError('Invalid identifier.', 400, 'INVALID_ID');
    }
    const evaluation = await startEvaluation({
      modelAssetId: b.modelAssetId,
      testDatasetId: b.testDatasetId,
      trainDatasetId: b.trainDatasetId || undefined,
      maxSamples: typeof b.maxSamples === 'number' ? b.maxSamples : undefined,
      seed: typeof b.seed === 'number' ? b.seed : undefined,
    });
    res.status(202).json({ evaluation });
  }));

  const reconcileEvaluations = () =>
    mutateState((s) => {
      for (const e of s.evaluations) {
        if (e.status === 'running' && !isEvaluationActive(e.id)) {
          e.status = 'failed';
          e.error = 'Evaluation was interrupted (server restarted).';
          e.finishedAt = new Date().toISOString();
        }
      }
    });

  r.get('/evaluations', wrap(async (_req, res) => {
    await reconcileEvaluations();
    res.json({ evaluations: readState().evaluations.slice().reverse() });
  }));

  r.get('/evaluations/:id', wrap(async (req, res) => {
    const id = param(req, 'id');
    await reconcileEvaluations();
    const evaluation = readState().evaluations.find((e) => e.id === id);
    if (!evaluation) throw new UploadError('Evaluation not found.', 404, 'EVALUATION_NOT_FOUND');
    let results: unknown = null;
    try {
      results = JSON.parse(await fsp.readFile(evaluationResultsPath(id), 'utf8'));
    } catch {
      results = null;
    }
    res.json({ evaluation, results });
  }));

  // ---- single-posting prediction
  r.get('/predictions', (_req, res) => {
    res.json({ predictions: readState().predictions.slice(-50).reverse() });
  });

  r.post('/predict', express.json({ limit: '200kb' }), wrap(async (req, res) => {
    const b = req.body as { modelAssetId?: string; text?: string; datasetId?: string; recordIndex?: number };
    if (!b.modelAssetId || !ID_PATTERN.test(b.modelAssetId)) throw new UploadError('Select an imported model.', 400, 'MODEL_REQUIRED');
    const status = inferenceStatus();
    if (!status.configured) {
      res.status(503).json({ error: 'No inference endpoint is configured. ' + status.setupHint, code: 'INFERENCE_NOT_CONFIGURED' });
      return;
    }
    const model = assertModelUsable(getAsset(b.modelAssetId));

    let posting: Record<string, string>;
    let text: string;
    let source: PredictionResult['inputSource'];
    let truth: PredictionResult['groundTruth'] = null;
    if (b.datasetId) {
      if (!ID_PATTERN.test(b.datasetId) || !Number.isInteger(b.recordIndex)) throw new UploadError('datasetId and recordIndex are required.', 400, 'INVALID_INPUT');
      const asset = getAsset(b.datasetId);
      if (!asset || asset.kind !== 'dataset' || asset.status !== 'ready') throw new UploadError('Dataset not found.', 404, 'ASSET_NOT_FOUND');
      const file = asset.files[0];
      const ds = await loadDatasetFile(path.join(assetDir(asset.id), file.name), file.format as 'csv' | 'jsonl', `${asset.id}:${file.sha256}`);
      const rec = ds.records[b.recordIndex as number];
      if (!rec) throw new UploadError('Record not found.', 404, 'RECORD_NOT_FOUND');
      posting = postingForModel(rec);
      text = postingText(rec);
      truth = rec.label === 'legitimate' || rec.label === 'fraudulent' ? rec.label : rec.label ? 'unknown' : null;
      source = { type: 'dataset', datasetId: asset.id, datasetName: asset.name, index: rec.index };
    } else {
      text = typeof b.text === 'string' ? b.text.trim() : '';
      if (text.length < 20) throw new UploadError('Paste at least 20 characters of job posting text.', 400, 'TEXT_TOO_SHORT');
      if (text.length > MAX_INPUT_CHARS) throw new UploadError(`Text is limited to ${MAX_INPUT_CHARS} characters.`, 413, 'TEXT_TOO_LONG');
      posting = { job_description: text };
      source = { type: 'pasted' };
    }

    const ruleEvidence = detectIndicators(text);
    const result: PredictionResult = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      modelAssetId: model.id,
      modelName: model.name,
      inputSource: source,
      inputExcerpt: text.slice(0, 300),
      outputStatus: 'error',
      predictedLabel: null,
      rawLabel: null,
      modelIndicators: [],
      modelExplanation: null,
      modelRecommendedAction: null,
      issues: [],
      ruleEvidence,
      policyAction: '',
      risk: {
        supported: false,
        reason: 'No calibrated scoring method is configured. A probability would need calibration on a held-out set, so none is shown.',
      },
      confidence: {
        supported: false,
        reason: 'The inference endpoint returns generated text, not calibrated token probabilities.',
      },
      groundTruth: truth,
      rawOutputExcerpt: null,
      inferenceEndpointHost: inferenceHost(),
      latencyMs: null,
    };

    try {
      const out = await callModel(posting);
      const v = validateModelOutput(out.text);
      result.latencyMs = out.latencyMs;
      result.outputStatus = v.status;
      result.predictedLabel = v.label;
      result.rawLabel = v.rawLabel;
      result.modelIndicators = v.indicators;
      result.modelExplanation = v.explanation;
      result.modelRecommendedAction = v.recommendedAction;
      result.issues = v.issues;
      if (v.status !== 'valid') result.rawOutputExcerpt = out.text.slice(0, 1500);
    } catch (err) {
      result.error = err instanceof InferenceError ? err.message : 'Inference failed.';
      result.issues = [result.error];
    }
    result.policyAction = policyAction(result.predictedLabel, ruleEvidence.length);
    await mutateState((s) => {
      s.predictions.push(result);
    });
    res.status(result.outputStatus === 'error' ? 502 : 200).json({ prediction: result, ...(result.error ? { error: result.error } : {}) });
  }));

  app.use('/api/lab', r);
}
