/**
 * Client for the admin-only Adaption AI Lab endpoints (/api/lab/*).
 * Every request carries the signed-in user's Firebase ID token; the server verifies admin status.
 */
import { auth } from './firebase';
import { ApiError } from './api';
import type {
  AssetKind,
  DatasetRole,
  EvaluationRecord,
  ImportRecord,
  LabAsset,
  LabStatus,
  PredictionResult,
} from '../../lab/types';

export type {
  AssetKind,
  DatasetRole,
  EvaluationRecord,
  ImportRecord,
  LabAsset,
  LabStatus,
  PredictionResult,
} from '../../lab/types';

async function authHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  // Without a session no token is sent; the server decides (it rejects unless local dev mode is enabled).
  return user ? { Authorization: `Bearer ${await user.getIdToken()}` } : {};
}

async function labFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = {
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...(await authHeader()),
  };
  let resp: Response;
  try {
    resp = await fetch(`/api/lab${path}`, { ...init, headers });
  } catch {
    throw new ApiError('Network request failed. Check your connection and try again.', 0);
  }
  const payload = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    throw new ApiError(
      typeof payload.error === 'string' ? payload.error : `Request failed (${resp.status}).`,
      resp.status,
      typeof payload.code === 'string' ? payload.code : undefined,
    );
  }
  return payload as T;
}

export const labApi = {
  status: () => labFetch<LabStatus>('/status'),
  assets: () => labFetch<{ assets: LabAsset[] }>('/assets'),
  deleteAsset: (id: string) => labFetch<{ ok: true }>(`/assets/${id}`, { method: 'DELETE' }),
  setRole: (id: string, role: DatasetRole) =>
    labFetch<{ asset: LabAsset }>(`/assets/${id}`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  datasetRecords: (id: string, params: { q?: string; label?: string; offset?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v !== undefined && v !== '' && qs.set(k, String(v)));
    return labFetch<{
      total: number;
      records: Array<{ index: number; jobTitle: string; company: string; label: string | null }>;
    }>(`/datasets/${id}/records?${qs}`);
  },
  imports: () => labFetch<{ imports: ImportRecord[] }>('/imports'),
  importById: (id: string) => labFetch<{ import: ImportRecord }>(`/imports/${id}`),
  githubImport: (body: { url: string; branch?: string; path?: string; kind?: AssetKind; role?: DatasetRole }) =>
    labFetch<{ import: ImportRecord }>('/github/import', { method: 'POST', body: JSON.stringify(body) }),
  evaluations: () => labFetch<{ evaluations: EvaluationRecord[] }>('/evaluations'),
  evaluation: (id: string) => labFetch<{ evaluation: EvaluationRecord }>(`/evaluations/${id}`),
  startEvaluation: (body: {
    modelAssetId: string;
    testDatasetId: string;
    trainDatasetId?: string;
    maxSamples?: number;
    seed?: number;
  }) => labFetch<{ evaluation: EvaluationRecord }>('/evaluations', { method: 'POST', body: JSON.stringify(body) }),
  predictions: () => labFetch<{ predictions: PredictionResult[] }>('/predictions'),
  predict: (body: { modelAssetId: string; text?: string; datasetId?: string; recordIndex?: number }) =>
    labFetch<{ prediction: PredictionResult }>('/predict', { method: 'POST', body: JSON.stringify(body) }),

  /** Raw-body upload with progress (fetch cannot report upload progress). */
  async upload(
    file: File,
    opts: { kind: AssetKind; role?: DatasetRole; assetId?: string },
    onProgress: (fraction: number) => void,
  ): Promise<{ asset: LabAsset; importId: string }> {
    const headers = await authHeader();
    const qs = new URLSearchParams({ kind: opts.kind, filename: file.name });
    if (opts.role) qs.set('role', opts.role);
    if (opts.assetId) qs.set('assetId', opts.assetId);
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/lab/upload?${qs}`);
      if (headers.Authorization) xhr.setRequestHeader('Authorization', headers.Authorization);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
      xhr.onerror = () => reject(new ApiError('Network request failed during upload.', 0));
      xhr.onload = () => {
        let payload: Record<string, unknown> = {};
        try {
          payload = JSON.parse(xhr.responseText) as Record<string, unknown>;
        } catch {
          /* non-JSON error body (e.g. proxy limit) */
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(payload as unknown as { asset: LabAsset; importId: string });
        } else {
          reject(
            new ApiError(
              typeof payload.error === 'string'
                ? payload.error
                : xhr.status === 413
                  ? 'The file is too large for this server.'
                  : `Upload failed (${xhr.status}).`,
              xhr.status,
              typeof payload.code === 'string' ? payload.code : undefined,
            ),
          );
        }
      };
      xhr.send(file);
    });
  },
};
