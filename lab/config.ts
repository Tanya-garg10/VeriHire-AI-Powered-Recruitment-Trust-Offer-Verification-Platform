import fs from 'fs';
import os from 'os';
import path from 'path';

const MB = 1024 * 1024;

function envNumber(name: string, fallback: number, min = 1): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min ? n : fallback;
}

function isPlaceholder(value: string | undefined): boolean {
  return !value || /^MY_[A-Z_]+$/.test(value.trim());
}

export interface LabConfig {
  dataDir: string;
  persistentStorage: boolean;
  maxDatasetBytes: number;
  maxModelBytes: number;
  maxArchiveUncompressedBytes: number;
  maxArchiveEntries: number;
  maxEvalSamples: number;
  evalConcurrency: number;
  githubToken: string | null;
  adminEmails: string[];
  firebaseProjectId: string | null;
  firestoreDatabaseId: string;
  inference: {
    url: string | null;
    apiKey: string | null;
    model: string | null;
    timeoutMs: number;
    maxTokens: number;
    systemPrompt: string | null;
    promptTemplate: string | null;
  };
}

let firebaseFileConfig: { projectId?: string; firestoreDatabaseId?: string } | null | undefined;

function readFirebaseFileConfig() {
  if (firebaseFileConfig !== undefined) return firebaseFileConfig;
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    firebaseFileConfig = JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
  } catch {
    firebaseFileConfig = null;
  }
  return firebaseFileConfig;
}

/** Read lazily so tests and late-loaded dotenv values are honoured. */
export function getLabConfig(): LabConfig {
  const onServerless = Boolean(process.env.VERCEL);
  const explicitDir = process.env.ADAPTION_LAB_DATA_DIR?.trim();
  const dataDir = explicitDir
    ? path.resolve(explicitDir)
    : onServerless
      ? path.join(os.tmpdir(), 'verihire-adaption-lab')
      : path.resolve(process.cwd(), '.adaption-lab');

  const token = process.env.GITHUB_TOKEN?.trim();
  const inferenceUrl = process.env.ADAPTION_INFERENCE_URL?.trim();
  const fileCfg = readFirebaseFileConfig();

  return {
    dataDir,
    // Serverless filesystems are ephemeral unless an explicit directory is mounted.
    persistentStorage: !onServerless || Boolean(explicitDir),
    maxDatasetBytes: envNumber('LAB_MAX_DATASET_MB', 50) * MB,
    maxModelBytes: envNumber('LAB_MAX_MODEL_MB', 1024) * MB,
    maxArchiveUncompressedBytes: envNumber('LAB_MAX_ARCHIVE_UNCOMPRESSED_MB', 4096) * MB,
    maxArchiveEntries: envNumber('LAB_MAX_ARCHIVE_ENTRIES', 5000),
    maxEvalSamples: envNumber('LAB_MAX_EVAL_SAMPLES', 500),
    evalConcurrency: Math.min(8, envNumber('LAB_EVAL_CONCURRENCY', 2)),
    githubToken: isPlaceholder(token) ? null : token!,
    adminEmails: (process.env.ADMIN_EMAILS ?? 'gargtanya290@gmail.com')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
    firebaseProjectId:
      process.env.FIREBASE_PROJECT_ID?.trim() || process.env.VITE_FIREBASE_PROJECT_ID?.trim() || fileCfg?.projectId || null,
    firestoreDatabaseId:
      process.env.FIRESTORE_DATABASE_ID?.trim() ||
      process.env.VITE_FIRESTORE_DATABASE_ID?.trim() ||
      fileCfg?.firestoreDatabaseId ||
      '(default)',
    inference: {
      url: isPlaceholder(inferenceUrl) ? null : inferenceUrl!,
      apiKey: isPlaceholder(process.env.ADAPTION_INFERENCE_API_KEY)
        ? null
        : process.env.ADAPTION_INFERENCE_API_KEY!.trim(),
      model: process.env.ADAPTION_INFERENCE_MODEL?.trim() || null,
      timeoutMs: envNumber('ADAPTION_INFERENCE_TIMEOUT_MS', 60000),
      maxTokens: envNumber('ADAPTION_INFERENCE_MAX_TOKENS', 1024),
      systemPrompt: process.env.ADAPTION_SYSTEM_PROMPT?.trim() || null,
      promptTemplate: process.env.ADAPTION_PROMPT_TEMPLATE?.trim() || null,
    },
  };
}

/** Remove any configured secrets from text that may be returned to a client or logged. */
export function redactSecrets(text: string): string {
  const cfg = getLabConfig();
  let out = text;
  for (const secret of [cfg.githubToken, cfg.inference.apiKey]) {
    if (secret && secret.length >= 6) out = out.split(secret).join('[redacted]');
  }
  return out.replace(/\b(ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{10,}/g, '[redacted]');
}
