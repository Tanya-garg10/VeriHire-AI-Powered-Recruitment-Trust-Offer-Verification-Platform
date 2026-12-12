import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Database, FileArchive, Github, Loader2, Upload } from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { labApi, type AssetKind, type DatasetRole, type ImportRecord, type LabStatus } from '../../lib/labApi';
import {
  Field,
  formatBytes,
  formatDate,
  inputCls,
  Notice,
  Pill,
  primaryBtn,
  ProgressBar,
  SectionTitle,
} from './ui';

interface Props {
  status: LabStatus;
  onChanged: () => void;
}

const DATASET_EXT = ['.csv', '.jsonl'];
const MODEL_ACCEPT = '.zip,.tar.gz,.tgz,.safetensors,.bin,.pt,.pth,.ckpt,.gguf,.json';

const ROLE_OPTIONS: Array<{ value: DatasetRole; label: string }> = [
  { value: 'unspecified', label: 'Unspecified' },
  { value: 'train', label: 'Training data' },
  { value: 'test', label: 'Held-out test set' },
];

interface UploadItem {
  name: string;
  size: number;
  state: 'queued' | 'uploading' | 'processing' | 'done' | 'error';
  progress: number;
  message?: string;
}

const ImportProgress: React.FC<{ rec: ImportRecord }> = ({ rec }) => {
  const fraction =
    rec.progress.bytesTotal > 0
      ? rec.progress.bytesDone / rec.progress.bytesTotal
      : rec.progress.filesTotal > 0
        ? rec.progress.filesDone / rec.progress.filesTotal
        : 0.05;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold truncate">{rec.progress.stage}</span>
        <Pill tone={rec.status}>{rec.status}</Pill>
      </div>
      {rec.status === 'running' && (
        <ProgressBar
          value={fraction}
          label={`${rec.progress.filesDone}/${rec.progress.filesTotal || '?'} files · ${formatBytes(rec.progress.bytesDone)}${rec.progress.bytesTotal ? ` of ${formatBytes(rec.progress.bytesTotal)}` : ''}`}
        />
      )}
      {rec.error && <Notice tone="error" title="Import failed">{rec.error}</Notice>}
      {rec.warnings.map((w) => (
        <Notice key={w} tone="warning">{w}</Notice>
      ))}
    </div>
  );
};

export const ImportPanel: React.FC<Props> = ({ status, onChanged }) => {
  // --- GitHub ---
  const [url, setUrl] = useState('');
  const [branch, setBranch] = useState('');
  const [repoPath, setRepoPath] = useState('');
  const [ghKind, setGhKind] = useState<'auto' | AssetKind>('auto');
  const [ghRole, setGhRole] = useState<DatasetRole>('unspecified');
  const [ghError, setGhError] = useState<string | null>(null);
  const [ghBusy, setGhBusy] = useState(false);
  const [activeImport, setActiveImport] = useState<ImportRecord | null>(null);

  // --- Upload ---
  const [dsRole, setDsRole] = useState<DatasetRole>('unspecified');
  const [items, setItems] = useState<UploadItem[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const dsInput = useRef<HTMLInputElement>(null);
  const modelInput = useRef<HTMLInputElement>(null);

  // --- History ---
  const [history, setHistory] = useState<ImportRecord[]>([]);

  const loadHistory = useCallback(async () => {
    try {
      setHistory((await labApi.imports()).imports);
    } catch {
      /* history is non-critical */
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // Poll the running GitHub import.
  useEffect(() => {
    if (!activeImport || activeImport.status !== 'running') return;
    const timer = window.setInterval(async () => {
      try {
        const { import: rec } = await labApi.importById(activeImport.id);
        setActiveImport(rec);
        if (rec.status !== 'running') {
          void loadHistory();
          onChanged();
        }
      } catch (e) {
        setGhError(e instanceof Error ? e.message : 'Lost contact with the import job.');
      }
    }, 1200);
    return () => window.clearInterval(timer);
  }, [activeImport, loadHistory, onChanged]);

  const startGithub = async (e: React.FormEvent) => {
    e.preventDefault();
    setGhError(null);
    setGhBusy(true);
    try {
      const { import: rec } = await labApi.githubImport({
        url: url.trim(),
        branch: branch.trim() || undefined,
        path: repoPath.trim() || undefined,
        kind: ghKind === 'auto' ? undefined : ghKind,
        role: ghRole,
      });
      setActiveImport(rec);
    } catch (err) {
      setGhError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setGhBusy(false);
    }
  };

  const patchItem = (i: number, patch: Partial<UploadItem>) =>
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  const runUploads = async (files: File[], kind: AssetKind) => {
    setUploadError(null);
    const limit = (kind === 'dataset' ? status.limits.maxDatasetMb : status.limits.maxModelMb) * 1048576;
    const accepted: File[] = [];
    const rejected: string[] = [];
    for (const f of files) {
      const lower = f.name.toLowerCase();
      if (kind === 'dataset' && !DATASET_EXT.some((x) => lower.endsWith(x))) rejected.push(`${f.name}: datasets must be CSV or JSONL`);
      else if (f.size === 0) rejected.push(`${f.name}: file is empty`);
      else if (f.size > limit) rejected.push(`${f.name}: ${formatBytes(f.size)} exceeds the ${formatBytes(limit)} limit`);
      else accepted.push(f);
    }
    if (rejected.length) setUploadError(rejected.join(' · '));
    if (accepted.length === 0) return;

    setItems(accepted.map((f) => ({ name: f.name, size: f.size, state: 'queued', progress: 0 })));
    setUploading(true);
    let modelAssetId: string | undefined;
    for (const [i, file] of accepted.entries()) {
      patchItem(i, { state: 'uploading' });
      try {
        const res = await labApi.upload(
          file,
          { kind, role: kind === 'dataset' ? dsRole : undefined, assetId: kind === 'model' ? modelAssetId : undefined },
          (p) => patchItem(i, { progress: p, state: p >= 1 ? 'processing' : 'uploading' }),
        );
        if (kind === 'model') modelAssetId = res.asset.id;
        patchItem(i, { state: 'done', progress: 1, message: res.asset.status });
      } catch (err) {
        patchItem(i, { state: 'error', message: err instanceof Error ? err.message : 'Upload failed.' });
      }
    }
    setUploading(false);
    onChanged();
    void loadHistory();
  };

  const onPick = (kind: AssetKind) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length) void runUploads(files, kind);
  };

  const onDrop = (kind: AssetKind) => (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length) void runUploads(kind === 'dataset' ? files.slice(0, 1) : files, kind);
  };

  const dropZoneCls =
    'flex flex-col items-center justify-center gap-2 p-6 rounded-sm border-2 border-dashed border-[#111A35]/50 bg-[#F5F3EA] hover:bg-[#C5F36A]/40 hover:border-[#111A35] transition-colors cursor-pointer text-center';

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-2 gap-6">
        {/* GitHub */}
        <GlassCard className="p-6 space-y-4">
          <SectionTitle
            title="GitHub repository import"
            hint="The server fetches supported files from GitHub. Private repositories use a server-side token that is never sent to the browser."
          />
          {!status.github.tokenConfigured && (
            <Notice tone="info" title="Public repositories only">
              No <code className="font-mono">GITHUB_TOKEN</code> is set on the server. Set it in the server environment to import private repositories and raise rate limits.
            </Notice>
          )}
          <form onSubmit={(e) => void startGithub(e)} className="space-y-3">
            <Field label="Repository URL">
              <input
                className={inputCls}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://github.com/owner/repo"
                required
                inputMode="url"
              />
            </Field>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Branch (optional)">
                <input className={inputCls} value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="default branch" />
              </Field>
              <Field label="Dataset / model path (optional)">
                <input className={inputCls} value={repoPath} onChange={(e) => setRepoPath(e.target.value)} placeholder="data/ or adapter/" />
              </Field>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Treat files as">
                <select className={inputCls} value={ghKind} onChange={(e) => setGhKind(e.target.value as 'auto' | AssetKind)}>
                  <option value="auto">Detect from extension</option>
                  <option value="dataset">Datasets</option>
                  <option value="model">Model artifacts</option>
                </select>
              </Field>
              <Field label="Dataset role">
                <select className={inputCls} value={ghRole} onChange={(e) => setGhRole(e.target.value as DatasetRole)}>
                  {ROLE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </Field>
            </div>
            <button type="submit" disabled={ghBusy || activeImport?.status === 'running'} className={primaryBtn}>
              {ghBusy || activeImport?.status === 'running' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Github className="w-3.5 h-3.5" />}
              Import from GitHub
            </button>
          </form>
          {ghError && <Notice tone="error" title="Could not start import">{ghError}</Notice>}
          {activeImport && <ImportProgress rec={activeImport} />}
        </GlassCard>

        {/* Upload */}
        <GlassCard className="p-6 space-y-4">
          <SectionTitle
            title="Adaption export upload"
            hint={`Datasets up to ${status.limits.maxDatasetMb} MB. Model files up to ${status.limits.maxModelMb} MB each. Content is verified, not just the file extension.`}
          />
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Field label="Dataset role">
                <select className={inputCls} value={dsRole} onChange={(e) => setDsRole(e.target.value as DatasetRole)}>
                  {ROLE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </Field>
              <div
                role="button"
                tabIndex={0}
                className={dropZoneCls}
                onClick={() => dsInput.current?.click()}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && dsInput.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop('dataset')}
              >
                <Database className="w-6 h-6 text-[#345BFF]" />
                <div className="text-xs font-bold">Dataset</div>
                <div className="text-[11px] text-[#111A35]/65">CSV or JSONL</div>
              </div>
              <input ref={dsInput} type="file" accept=".csv,.jsonl" className="hidden" onChange={onPick('dataset')} />
            </div>
            <div className="space-y-2">
              <div className="h-[52px] flex items-end text-[11px] text-[#111A35]/60 leading-snug">
                Upload an adapter or checkpoint together with its config files in one selection.
              </div>
              <div
                role="button"
                tabIndex={0}
                className={dropZoneCls}
                onClick={() => modelInput.current?.click()}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && modelInput.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop('model')}
              >
                <FileArchive className="w-6 h-6 text-[#345BFF]" />
                <div className="text-xs font-bold">Model artifacts</div>
                <div className="text-[11px] text-[#111A35]/65">ZIP, TAR.GZ, safetensors, bin, pt, ckpt, gguf</div>
              </div>
              <input ref={modelInput} type="file" multiple accept={MODEL_ACCEPT} className="hidden" onChange={onPick('model')} />
            </div>
          </div>
          {uploadError && <Notice tone="warning" title="Some files were not uploaded">{uploadError}</Notice>}
          {items.length > 0 && (
            <ul className="space-y-2">
              {items.map((it) => (
                <li key={it.name} className="p-2.5 rounded-sm border border-[#111A35] bg-white space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold truncate">{it.name}</span>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[11px] text-[#111A35]/60">{formatBytes(it.size)}</span>
                      <Pill tone={it.state === 'done' ? 'ready' : it.state === 'error' ? 'failed' : it.state === 'queued' ? 'queued' : 'processing'}>
                        {it.state === 'processing' ? 'analysing' : it.state}
                      </Pill>
                    </span>
                  </div>
                  {(it.state === 'uploading' || it.state === 'processing') && <ProgressBar value={it.progress} />}
                  {it.state === 'error' && <div className="text-[11px] text-[#D91E36] break-words">{it.message}</div>}
                </li>
              ))}
            </ul>
          )}
          {uploading && (
            <div className="flex items-center gap-2 text-xs text-[#111A35]/70">
              <Upload className="w-3.5 h-3.5" /> Large files can take a while to validate after transfer.
            </div>
          )}
        </GlassCard>
      </div>

      {/* History */}
      <GlassCard className="p-6 space-y-4">
        <SectionTitle title="Import history" hint="Every upload and repository import, with status and timestamps." />
        {history.length === 0 ? (
          <p className="text-xs text-[#111A35]/65">No imports yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[640px]">
              <thead>
                <tr className="text-left font-mono uppercase tracking-wider text-[10px] text-[#111A35]/60 border-b border-[#111A35]">
                  <th className="py-2 pr-3">Started</th>
                  <th className="pr-3">Method</th>
                  <th className="pr-3">Source / files</th>
                  <th className="pr-3">Status</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 25).map((h) => (
                  <tr key={h.id} className="border-b border-[#111A35]/15 align-top">
                    <td className="py-2 pr-3 whitespace-nowrap font-mono">{formatDate(h.startedAt)}</td>
                    <td className="pr-3 capitalize">{h.method}</td>
                    <td className="pr-3 max-w-[260px] truncate" title={h.fileNames.join(', ') || h.label}>
                      {h.fileNames.length ? h.fileNames.join(', ') : h.label}
                    </td>
                    <td className="pr-3"><Pill tone={h.status}>{h.status}</Pill></td>
                    <td className="text-[#111A35]/70 break-words max-w-[300px]">
                      {h.error ?? (h.warnings[0] || (h.finishedAt ? `Finished ${formatDate(h.finishedAt)}` : h.progress.stage))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
};
