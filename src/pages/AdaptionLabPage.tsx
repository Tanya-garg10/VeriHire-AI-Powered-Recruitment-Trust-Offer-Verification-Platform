import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Cpu, Database, FlaskConical, Loader2, ShieldCheck, Upload } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard, StatCard } from '../components/ui/GlassCard';
import { ApiError } from '../lib/api';
import { labApi, type LabAsset, type LabStatus } from '../lib/labApi';
import { ImportPanel } from '../components/lab/ImportPanel';
import { DatasetPanel } from '../components/lab/DatasetPanel';
import { ModelPanel } from '../components/lab/ModelPanel';
import { EvaluationPanel } from '../components/lab/EvaluationPanel';
import { FraudTestPanel } from '../components/lab/FraudTestPanel';
import { Notice } from '../components/lab/ui';

type TabId = 'import' | 'datasets' | 'models' | 'evaluation' | 'test';

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'import', label: 'Import', icon: Upload },
  { id: 'datasets', label: 'Dataset analysis', icon: Database },
  { id: 'models', label: 'Models', icon: Cpu },
  { id: 'evaluation', label: 'Evaluation', icon: FlaskConical },
  { id: 'test', label: 'Fraud test', icon: ShieldCheck },
];

export const AdaptionLabPage: React.FC = () => {
  const { mode, currentUser } = useVeriHire();
  const [tab, setTab] = useState<TabId>('import');
  const [status, setStatus] = useState<LabStatus | null>(null);
  const [assets, setAssets] = useState<LabAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [datasetId, setDatasetId] = useState<string | null>(null);
  const [modelId, setModelId] = useState<string | null>(null);

  // Demo admins are allowed to try; the server still rejects them unless local dev mode is on.
  const isLiveAdmin = (mode === 'live' || mode === 'demo') && currentUser?.role === 'admin';

  const refresh = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([labApi.status(), labApi.assets()]);
      setStatus(s);
      setAssets(a.assets);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(e instanceof Error ? e.message : 'Unexpected error.', 0));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isLiveAdmin) void refresh();
    else setLoading(false);
  }, [isLiveAdmin, refresh]);

  const processing = assets.some((a) => a.status === 'processing');
  useEffect(() => {
    if (!processing) return;
    const t = window.setInterval(() => void refresh(), 2500);
    return () => window.clearInterval(t);
  }, [processing, refresh]);

  const datasets = useMemo(() => assets.filter((a) => a.kind === 'dataset'), [assets]);
  const models = useMemo(() => assets.filter((a) => a.kind === 'model'), [assets]);

  const goImport = useCallback(() => setTab('import'), []);

  const header = {
    title: 'Adaption AI Lab',
    subtitle: 'Import Adaption training assets, analyse datasets, inspect trained models and measure them on held-out data.',
    breadcrumb: 'Adaption AI Lab',
  };

  if (!isLiveAdmin) {
    return (
      <WorkspaceLayout {...header}>
        <GlassCard tone="ivory" className="p-8 max-w-2xl space-y-3">
          <h2 className="text-lg font-display font-extrabold">Administrator sign-in required</h2>
          <p className="text-sm text-[#111A35]/75 leading-relaxed">
            The Adaption AI Lab handles model files and server credentials, so it only runs for a signed-in platform administrator.
            {mode === 'demo'
              ? ' The demo sandbox has no server session, so the Lab is unavailable here and no sample results are shown.'
              : ' Sign in with an administrator account to continue.'}
          </p>
        </GlassCard>
      </WorkspaceLayout>
    );
  }

  return (
    <WorkspaceLayout {...header}>
      <div className="space-y-6">
        {loading && (
          <div className="flex items-center gap-2 text-xs font-mono text-[#111A35]/70">
            <Loader2 className="w-4 h-4 animate-spin" /> Connecting to the Lab…
          </div>
        )}

        {error && (
          <Notice tone="error" title={error.status === 403 ? 'Not an administrator' : error.status === 401 ? 'Server sign-in required' : 'The Lab could not be reached'}>
            {error.status === 401 && mode === 'demo'
              ? 'You are in the demo sandbox, which has no server session. Exit the demo and sign in with Google using an administrator account to use the Lab.'
              : error.message}
            <button type="button" onClick={() => void refresh()} className="ml-2 underline font-semibold">Retry</button>
          </Notice>
        )}

        {status && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard label="Datasets" value={datasets.length} icon={Database} sublabel={`${datasets.filter((d) => d.role === 'test').length} held-out test`} />
              <StatCard label="Models" value={models.length} icon={Cpu} tone="cyan" sublabel={`${models.filter((m) => m.status === 'ready').length} ready`} />
              <StatCard
                label="Inference"
                value={status.inference.configured ? 'Connected' : 'Not set up'}
                icon={FlaskConical}
                tone={status.inference.configured ? 'emerald' : 'amber'}
                sublabel={status.inference.host ?? 'ADAPTION_INFERENCE_URL missing'}
              />
              <StatCard
                label="GitHub access"
                value={status.github.tokenConfigured ? 'Token set' : 'Public only'}
                tone={status.github.tokenConfigured ? 'emerald' : 'default'}
                sublabel="Server-side credential"
              />
            </div>

            {!status.storage.persistent && <Notice tone="warning" title="Temporary storage">{status.storage.note}</Notice>}

            <div className="flex flex-wrap gap-2 border-b border-[#111A35] pb-3" role="tablist" aria-label="Adaption AI Lab sections">
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-sm border border-[#111A35] text-xs font-bold transition-all ${active ? 'bg-[#111A35] text-[#C5F36A] shadow-[3px_3px_0px_#C5F36A]' : 'bg-white hover:bg-[#C5F36A]'
                      }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {tab === 'import' && <ImportPanel status={status} onChanged={() => void refresh()} />}
            {tab === 'datasets' && (
              <DatasetPanel datasets={datasets} selectedId={datasetId} onSelect={setDatasetId} onChanged={() => void refresh()} onGoImport={goImport} />
            )}
            {tab === 'models' && (
              <ModelPanel models={models} status={status} selectedId={modelId} onSelect={setModelId} onChanged={() => void refresh()} onGoImport={goImport} />
            )}
            {tab === 'evaluation' && <EvaluationPanel status={status} models={models} datasets={datasets} onGoImport={goImport} />}
            {tab === 'test' && <FraudTestPanel status={status} models={models} datasets={datasets} onGoImport={goImport} />}
          </>
        )}
      </div>
    </WorkspaceLayout>
  );
};
