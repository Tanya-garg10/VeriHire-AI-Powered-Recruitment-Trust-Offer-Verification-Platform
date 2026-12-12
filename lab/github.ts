import fsp from 'fs/promises';
import { Readable } from 'stream';
import {
  addFileToAsset,
  classifyFile,
  failImport,
  logImport,
  maxBytesFor,
  sanitizeFilename,
  streamToTemp,
  updateImport,
  UploadError,
  validateContent,
  type FileFormat,
} from './assets';
import { getLabConfig, redactSecrets } from './config';
import { getAsset } from './store';
import type { AssetKind, DatasetRole } from './types';

const API = 'https://api.github.com';
const ALLOWED_DOWNLOAD_HOSTS = new Set([
  'raw.githubusercontent.com',
  'media.githubusercontent.com',
  'api.github.com',
  'github.com',
]);
const NAME_RE = /^[A-Za-z0-9_.-]{1,100}$/;
const REF_RE = /^[A-Za-z0-9._\/-]{1,200}$/;
const PATH_RE = /^[A-Za-z0-9._\/ @+=-]{0,300}$/;
const MAX_FILES = 25;

export class GithubImportError extends Error { }

export interface GithubTarget {
  owner: string;
  repo: string;
  branch: string | null;
  path: string;
}

export function parseGithubUrl(rawUrl: string, branchOverride?: string, pathOverride?: string): GithubTarget {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new GithubImportError('Enter a full repository URL, for example https://github.com/owner/repo.');
  }
  if (url.protocol !== 'https:' || !['github.com', 'www.github.com'].includes(url.hostname.toLowerCase())) {
    throw new GithubImportError('Only https://github.com repository URLs are supported.');
  }
  const seg = url.pathname.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  if (seg.length < 2) throw new GithubImportError('The URL must include both an owner and a repository name.');
  const owner = seg[0];
  const repo = seg[1].replace(/\.git$/i, '');
  if (!NAME_RE.test(owner) || !NAME_RE.test(repo)) throw new GithubImportError('Owner or repository name contains invalid characters.');

  let branch: string | null = null;
  let path = '';
  if ((seg[2] === 'tree' || seg[2] === 'blob') && seg[3]) {
    branch = seg[3];
    path = seg.slice(4).join('/');
  }
  if (branchOverride?.trim()) branch = branchOverride.trim();
  if (pathOverride?.trim()) path = pathOverride.trim().replace(/^\/+|\/+$/g, '');

  if (branch && (!REF_RE.test(branch) || branch.includes('..') || branch.startsWith('/') || branch.endsWith('/'))) {
    throw new GithubImportError('Branch name contains invalid characters.');
  }
  if (!PATH_RE.test(path) || path.split('/').some((p) => p === '..')) {
    throw new GithubImportError('The dataset/model path contains invalid characters.');
  }
  return { owner, repo, branch, path };
}

function ghHeaders(): Record<string, string> {
  const token = getLabConfig().githubToken;
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'VeriHire-Adaption-Lab',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function explainStatus(res: Response, what: string): GithubImportError {
  const tokenSet = Boolean(getLabConfig().githubToken);
  if (res.status === 404) {
    return new GithubImportError(
      `${what} was not found. Check the URL, branch and path${tokenSet ? '' : '. If the repository is private, set GITHUB_TOKEN on the server'}.`,
    );
  }
  if (res.status === 401) return new GithubImportError('GitHub rejected the server token (401). Check GITHUB_TOKEN.');
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    return new GithubImportError(
      remaining === '0' || res.status === 429
        ? `GitHub rate limit reached. ${tokenSet ? 'Try again later.' : 'Set GITHUB_TOKEN on the server to raise the limit.'}`
        : `GitHub denied access (403). ${tokenSet ? 'The server token may lack repository read access.' : 'The repository may be private; set GITHUB_TOKEN on the server.'}`,
    );
  }
  return new GithubImportError(`GitHub returned ${res.status} while reading ${what}.`);
}

interface ContentItem {
  type: string;
  name: string;
  path: string;
  size: number;
  download_url: string | null;
  git_url?: string;
}

async function ghJson<T>(url: string, what: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { headers: ghHeaders(), signal: AbortSignal.timeout(20000) });
  } catch {
    throw new GithubImportError('Could not reach GitHub. Check server connectivity and try again.');
  }
  if (!res.ok) throw explainStatus(res, what);
  return (await res.json()) as T;
}

function isLfsPointer(buf: Buffer): boolean {
  return buf.length < 1024 && buf.toString('utf8', 0, 60).startsWith('version https://git-lfs.github.com/spec');
}

async function downloadFile(
  url: string,
  maxBytes: number,
  onProgress: (bytes: number) => void,
): Promise<{ tmpPath: string; size: number; sha256: string }> {
  const host = new URL(url).hostname;
  if (!ALLOWED_DOWNLOAD_HOSTS.has(host)) throw new GithubImportError('Refusing to download from an unexpected host.');
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        'User-Agent': 'VeriHire-Adaption-Lab',
        // The token is only ever sent to GitHub-owned hosts.
        ...(getLabConfig().githubToken ? { Authorization: `Bearer ${getLabConfig().githubToken}` } : {}),
      },
      signal: AbortSignal.timeout(10 * 60 * 1000),
    });
  } catch {
    throw new GithubImportError('Download failed: could not reach GitHub.');
  }
  if (!res.ok || !res.body) throw explainStatus(res, 'The file');
  const declared = Number(res.headers.get('content-length') ?? 0);
  if (declared > maxBytes) throw new UploadError(`File exceeds the ${(maxBytes / 1048576).toFixed(0)} MB limit.`, 413, 'FILE_TOO_LARGE');

  const body = Readable.fromWeb(res.body as unknown as import('stream/web').ReadableStream);
  return streamToTemp(body, maxBytes, onProgress);
}

export interface GithubImportRequest {
  url: string;
  branch?: string;
  path?: string;
  kind?: AssetKind;
  role?: DatasetRole;
}

/** Runs in the background; progress is persisted on the import record. */
export async function runGithubImport(importId: string, req: GithubImportRequest): Promise<void> {
  const created: string[] = [];
  try {
    const target = parseGithubUrl(req.url, req.branch, req.path);
    const ref = target.branch ? `?ref=${encodeURIComponent(target.branch)}` : '';
    const encodedPath = target.path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
    const contentsUrl = `${API}/repos/${target.owner}/${target.repo}/contents${encodedPath ? `/${encodedPath}` : ''}${ref}`;

    await updateImport(importId, (r) => {
      r.progress.stage = 'Listing repository files';
      logImport(r, `Reading ${target.owner}/${target.repo}${target.branch ? `@${target.branch}` : ''}${target.path ? `:${target.path}` : ''}`);
    });

    const listing = await ghJson<ContentItem | ContentItem[]>(contentsUrl, 'The repository path');
    const items = (Array.isArray(listing) ? listing : [listing]).filter((i) => i.type === 'file');
    if (items.length === 0) throw new GithubImportError('No files were found at that path. Specify a folder or file that contains datasets or model artifacts.');

    interface Candidate {
      item: ContentItem;
      kind: AssetKind;
      format: FileFormat;
      filename: string;
    }
    const candidates: Candidate[] = [];
    const skipped: string[] = [];
    for (const item of items) {
      const lower = item.name.toLowerCase();
      if (lower.endsWith('.py') || lower.endsWith('.md') || lower.endsWith('.png') || lower.endsWith('.jinja')) continue;
      const kinds: AssetKind[] = req.kind ? [req.kind] : lower.endsWith('.csv') || lower.endsWith('.jsonl') ? ['dataset'] : ['model'];
      let matched = false;
      for (const kind of kinds) {
        try {
          const format = classifyFile(kind, item.name);
          if (item.size > maxBytesFor(kind)) {
            skipped.push(`${item.name} (${(item.size / 1048576).toFixed(1)} MB exceeds the limit)`);
          } else {
            candidates.push({ item, kind, format, filename: sanitizeFilename(item.name) });
          }
          matched = true;
        } catch {
          /* unsupported for this kind */
        }
      }
      if (!matched && /\.(csv|jsonl|zip|gz|tgz|safetensors|bin|pt|pth|ckpt|gguf)$/i.test(lower)) skipped.push(`${item.name} (unsupported)`);
    }
    if (candidates.length === 0) {
      throw new GithubImportError(
        `No supported files found${skipped.length ? ` (skipped: ${skipped.slice(0, 5).join(', ')})` : ''}. Supported: CSV, JSONL, ZIP, TAR.GZ, safetensors/bin/pt/pth/ckpt/gguf and model config JSON.`,
      );
    }
    if (candidates.length > MAX_FILES) {
      throw new GithubImportError(`The path contains ${candidates.length} supported files (limit ${MAX_FILES}). Narrow the path.`);
    }

    const totalBytes = candidates.reduce((a, c) => a + c.item.size, 0);
    await updateImport(importId, (r) => {
      r.progress = { stage: 'Downloading', filesDone: 0, filesTotal: candidates.length, bytesDone: 0, bytesTotal: totalBytes };
      r.fileNames = candidates.map((c) => c.filename);
      skipped.forEach((s) => r.warnings.push(`Skipped ${s}`));
      logImport(r, `Found ${candidates.length} supported file(s).`);
    });

    let modelAssetId: string | undefined;
    let bytesDone = 0;
    let lastReport = 0;
    // Datasets first so a failed model never blocks dataset analysis.
    candidates.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'dataset' ? -1 : 1));

    for (const [i, c] of candidates.entries()) {
      await updateImport(importId, (r) => {
        r.progress.stage = `Downloading ${c.filename}`;
      });
      let download = c.item.download_url;
      if (!download) {
        const raw = target.branch ?? 'HEAD';
        download = `https://raw.githubusercontent.com/${target.owner}/${target.repo}/${encodeURIComponent(raw)}/${c.item.path.split('/').map(encodeURIComponent).join('/')}`;
      }

      const progress = (n: number) => {
        bytesDone += n;
        if (Date.now() - lastReport > 700) {
          lastReport = Date.now();
          const snapshot = bytesDone;
          void updateImport(importId, (r) => {
            r.progress.bytesDone = snapshot;
          });
        }
      };

      let file = await downloadFile(download, maxBytesFor(c.kind), progress);
      const head = await fsp.open(file.tmpPath, 'r').then(async (fd) => {
        const b = Buffer.alloc(200);
        const { bytesRead } = await fd.read(b, 0, 200, 0);
        await fd.close();
        return b.subarray(0, bytesRead);
      });
      if (isLfsPointer(head)) {
        await fsp.rm(file.tmpPath, { force: true });
        const lfsUrl = `https://media.githubusercontent.com/media/${target.owner}/${target.repo}/${encodeURIComponent(target.branch ?? 'HEAD')}/${c.item.path.split('/').map(encodeURIComponent).join('/')}`;
        await updateImport(importId, (r) => logImport(r, `${c.filename} is stored in Git LFS; fetching the LFS object.`));
        try {
          file = await downloadFile(lfsUrl, maxBytesFor(c.kind), progress);
        } catch (err) {
          throw new GithubImportError(
            `${c.filename} is a Git LFS pointer and the LFS object could not be fetched (${err instanceof Error ? redactSecrets(err.message) : 'error'}). Upload the file directly instead.`,
          );
        }
      }

      try {
        await validateContent(c.format, file.tmpPath);
      } catch (err) {
        await fsp.rm(file.tmpPath, { force: true });
        throw new GithubImportError(`${c.filename}: ${err instanceof Error ? err.message : 'content validation failed'}`);
      }

      const asset = await addFileToAsset({
        kind: c.kind,
        format: c.format,
        filename: c.filename,
        tmpPath: file.tmpPath,
        size: file.size,
        sha256: file.sha256,
        source: { type: 'github', url: `https://github.com/${target.owner}/${target.repo}`, ref: target.branch ?? 'default', path: c.item.path },
        role: req.role ?? 'unspecified',
        attachToAssetId: c.kind === 'model' ? modelAssetId : undefined,
        assetName: c.kind === 'model' ? `${target.repo}${target.path ? `/${target.path}` : ''}` : undefined,
      });
      if (c.kind === 'model') modelAssetId = asset.id;
      if (!created.includes(asset.id)) created.push(asset.id);

      await updateImport(importId, (r) => {
        r.progress.filesDone = i + 1;
        r.progress.bytesDone = Math.max(r.progress.bytesDone, bytesDone);
        r.assetIds = [...created];
        if (asset.status === 'failed') r.warnings.push(`${c.filename}: ${asset.error ?? 'processing failed'}`);
        logImport(r, `${c.filename} imported (${asset.status}).`);
      });
    }

    await updateImport(importId, (r) => {
      r.status = created.length > 0 && created.every((id) => getAsset(id)?.status === 'failed') ? 'failed' : 'completed';
      if (r.status === 'failed') r.error = 'Every imported file failed validation. See warnings for details.';
      r.finishedAt = new Date().toISOString();
      r.progress.stage = 'Completed';
      logImport(r, 'Import completed.');
    });
  } catch (err) {
    const message =
      err instanceof GithubImportError || err instanceof UploadError
        ? err.message
        : 'Unexpected error while importing from GitHub.';
    await failImport(importId, message);
  }
}
