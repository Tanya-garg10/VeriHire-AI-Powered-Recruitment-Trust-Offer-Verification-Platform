import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { labApi, type LabAsset, type LabStatus, type PredictionResult } from '../../lib/labApi';
import { Eyebrow, Field, formatDate, inputCls, Notice, Pill, primaryBtn, SectionTitle } from './ui';

interface Props {
  status: LabStatus;
  models: LabAsset[];
  datasets: LabAsset[];
  onGoImport: () => void;
}

type RecordRow = { index: number; jobTitle: string; company: string; label: string | null };

const SEVERITY_CLS = {
  high: 'bg-[#FFE4E8] text-[#D91E36]',
  medium: 'bg-[#FEF3C7] text-[#92400E]',
  low: 'bg-[#F5F3EA] text-[#111A35]',
};

export const FraudTestPanel: React.FC<Props> = ({ status, models, datasets, onGoImport }) => {
  const usable = models.filter((m) => m.status === 'ready' && m.modelInfo && m.modelInfo.missingRequired.length === 0);
  const readyDatasets = datasets.filter((d) => d.status === 'ready');

  const [modelId, setModelId] = useState('');
  const [mode, setMode] = useState<'paste' | 'dataset'>('paste');
  const [text, setText] = useState('');
  const [datasetId, setDatasetId] = useState('');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [total, setTotal] = useState(0);
  const [recordIndex, setRecordIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [recent, setRecent] = useState<PredictionResult[]>([]);

  useEffect(() => {
    if (!modelId && usable[0]) setModelId(usable[0].id);
    if (!datasetId && readyDatasets[0]) setDatasetId(readyDatasets[0].id);
  }, [usable, readyDatasets, modelId, datasetId]);

  const loadRecent = useCallback(async () => {
    try {
      setRecent((await labApi.predictions()).predictions);
    } catch {
      /* non-critical */
    }
  }, []);
  useEffect(() => {
    void loadRecent();
  }, [loadRecent]);

  useEffect(() => {
    if (mode !== 'dataset' || !datasetId) return;
    const t = window.setTimeout(async () => {
      try {
        const res = await labApi.datasetRecords(datasetId, { q: query, limit: 15 });
        setRows(res.records);
        setTotal(res.total);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load records.');
      }
    }, 250);
    return () => window.clearTimeout(t);
  }, [mode, datasetId, query]);

  const blockers: string[] = [];
  if (!status.inference.configured) blockers.push('No inference endpoint is configured on the server.');
  if (usable.length === 0) blockers.push('Import a complete model artifact.');

  const canRun = blockers.length === 0 && modelId && (mode === 'paste' ? text.trim().length >= 20 : datasetId && recordIndex !== null);

  const run = async () => {
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      const { prediction } = await labApi.predict(
        mode === 'paste' ? { modelAssetId: modelId, text } : { modelAssetId: modelId, datasetId, recordIndex: recordIndex! },
      );
      setResult(prediction);
      void loadRecent();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Prediction failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 space-y-6">
        <GlassCard className="p-6 space-y-4">
          <SectionTitle title="Recruitment fraud test" hint="Run one posting through the imported model on the server." />
          {blockers.length > 0 && (
            <Notice tone="warning" title="Setup required">
              <ul className="list-disc pl-4">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
              {!status.inference.configured && <div className="mt-1.5">{status.inference.setupHint}</div>}
              <button type="button" onClick={onGoImport} className="mt-2 underline font-semibold">Go to import</button>
            </Notice>
          )}
          <Field label="Model">
            <select className={inputCls} value={modelId} onChange={(e) => setModelId(e.target.value)}>
              <option value="" disabled>Select…</option>
              {usable.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <div className="flex gap-2" role="tablist" aria-label="Input source">
            {(['paste', 'dataset'] as const).map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={mode === k}
                type="button"
                onClick={() => setMode(k)}
                className={`px-3 py-1.5 rounded-sm border border-[#111A35] text-xs font-semibold ${mode === k ? 'bg-[#111A35] text-[#F5F3EA]' : 'bg-white'}`}
              >
                {k === 'paste' ? 'Paste text' : 'Pick from dataset'}
              </button>
            ))}
          </div>

          {mode === 'paste' ? (
            <Field label="Job posting text" hint="At least 20 characters. Include title, pay, and how to apply for the best signal.">
              <textarea className={inputCls} rows={9} value={text} onChange={(e) => setText(e.target.value)} maxLength={20000} placeholder="Paste a recruitment description…" />
            </Field>
          ) : (
            <div className="space-y-3">
              <Field label="Dataset">
                <select className={inputCls} value={datasetId} onChange={(e) => { setDatasetId(e.target.value); setRecordIndex(null); }}>
                  {readyDatasets.length === 0 && <option value="">No datasets imported</option>}
                  {readyDatasets.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </Field>
              <Field label={`Search title or company (${total} matches)`}>
                <input className={inputCls} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. data entry" />
              </Field>
              <ul className="max-h-64 overflow-y-auto border border-[#111A35] rounded-sm divide-y divide-[#111A35]/15 bg-white">
                {rows.map((r) => (
                  <li key={r.index}>
                    <button
                      type="button"
                      onClick={() => setRecordIndex(r.index)}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 hover:bg-[#C5F36A]/40 ${recordIndex === r.index ? 'bg-[#DCD6FF]' : ''}`}
                    >
                      <span className="truncate"><b>{r.jobTitle || '(no title)'}</b>{r.company ? ` · ${r.company}` : ''}</span>
                      <span className="font-mono text-[10px] text-[#111A35]/60 shrink-0">#{r.index + 1}</span>
                    </button>
                  </li>
                ))}
                {rows.length === 0 && <li className="px-3 py-3 text-xs text-[#111A35]/60">No records match.</li>}
              </ul>
            </div>
          )}

          <button type="button" className={primaryBtn} disabled={!canRun || busy} onClick={() => void run()}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            Run through model
          </button>
          {error && <Notice tone="error" title="Prediction failed">{error}</Notice>}
        </GlassCard>

        {recent.length > 0 && (
          <GlassCard className="p-6 space-y-2">
            <SectionTitle title="Recent tests" />
            <ul className="space-y-1.5">
              {recent.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => setResult(p)} className="w-full text-left p-2 rounded-sm border border-[#111A35]/30 hover:border-[#111A35] hover:bg-[#F5F3EA] text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <Pill tone={p.predictedLabel ?? p.outputStatus}>{p.predictedLabel ?? p.outputStatus.replace(/_/g, ' ')}</Pill>
                      <span className="font-mono text-[10px] text-[#111A35]/55">{formatDate(p.createdAt)}</span>
                    </div>
                    <div className="truncate mt-1 text-[#111A35]/75">{p.inputExcerpt}</div>
                  </button>
                </li>
              ))}
            </ul>
          </GlassCard>
        )}
      </div>

      <div className="lg:col-span-7 space-y-6">
        {!result ? (
          <GlassCard tone="ivory" className="p-10 text-center space-y-2">
            <ShieldAlert className="w-8 h-8 mx-auto text-[#345BFF]" />
            <div className="font-display font-bold">No result yet</div>
            <p className="text-xs text-[#111A35]/70 max-w-sm mx-auto">
              Results show the model's label, rule-based evidence found in the text, and an action. Nothing is shown unless the model's output validates.
            </p>
          </GlassCard>
        ) : (
          <>
            <GlassCard tone={result.predictedLabel === 'fraudulent' ? 'ivory' : result.predictedLabel === 'legitimate' ? 'lime' : 'ivory'} elevated className="p-6 space-y-3">
              <Eyebrow>Predicted label · {result.modelName}</Eyebrow>
              {result.outputStatus === 'valid' && result.predictedLabel ? (
                <div className={`text-4xl font-display font-extrabold capitalize ${result.predictedLabel === 'fraudulent' ? 'text-[#D91E36]' : ''}`}>
                  {result.predictedLabel}
                </div>
              ) : (
                <div className="text-2xl font-display font-extrabold">
                  {result.outputStatus === 'unmapped_label' ? `Unrecognised label “${result.rawLabel}”` : result.outputStatus === 'invalid_output' ? 'Output could not be validated' : 'Inference failed'}
                </div>
              )}
              <div className="flex flex-wrap gap-2 items-center text-[11px] font-mono text-[#111A35]/70">
                {result.latencyMs !== null && <span>{result.latencyMs} ms</span>}
                <span>endpoint {result.inferenceEndpointHost ?? 'n/a'}</span>
                {result.groundTruth && result.groundTruth !== 'unknown' && (
                  <Pill tone={result.groundTruth === result.predictedLabel ? 'ready' : 'failed'}>
                    dataset label: {result.groundTruth}{result.predictedLabel ? (result.groundTruth === result.predictedLabel ? ' · match' : ' · mismatch') : ''}
                  </Pill>
                )}
              </div>
              {result.issues.map((i) => <Notice key={i} tone="warning">{i}</Notice>)}
              {result.rawOutputExcerpt && (
                <details className="text-xs">
                  <summary className="cursor-pointer font-semibold">Raw model output (not trusted)</summary>
                  <pre className="mt-2 p-2 rounded-sm bg-white border border-[#111A35] whitespace-pre-wrap break-words max-h-48 overflow-auto">{result.rawOutputExcerpt}</pre>
                </details>
              )}
            </GlassCard>

            <div className="grid sm:grid-cols-2 gap-4">
              <GlassCard className="p-5 space-y-1">
                <Eyebrow>Risk score</Eyebrow>
                <div className="text-lg font-display font-bold text-[#111A35]/55">Not available</div>
                <p className="text-[11px] text-[#111A35]/65 leading-relaxed">{result.risk.reason}</p>
              </GlassCard>
              <GlassCard className="p-5 space-y-1">
                <Eyebrow>Confidence</Eyebrow>
                <div className="text-lg font-display font-bold text-[#111A35]/55">Not available</div>
                <p className="text-[11px] text-[#111A35]/65 leading-relaxed">{result.confidence.reason}</p>
              </GlassCard>
            </div>

            <GlassCard className="p-6 space-y-3">
              <SectionTitle title="Detected suspicious indicators" hint="Rule-based signals found in the posting text. They are independent of the model's label." />
              {result.ruleEvidence.length === 0 ? (
                <p className="text-xs text-[#111A35]/65">No rule-based indicators matched this text.</p>
              ) : (
                <ul className="space-y-2">
                  {result.ruleEvidence.map((e) => (
                    <li key={e.id} className="p-3 rounded-sm border border-[#111A35] bg-[#F5F3EA] text-xs space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`px-1.5 py-0.5 rounded-sm border border-[#111A35] text-[10px] font-mono uppercase font-bold ${SEVERITY_CLS[e.severity]}`}>{e.severity}</span>
                        <span className="font-bold">{e.label}</span>
                      </div>
                      {e.excerpts.map((x) => (
                        <blockquote key={x} className="border-l-2 border-[#345BFF] pl-2 text-[#111A35]/80 break-words">{x}</blockquote>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
              {result.modelIndicators.length > 0 && (
                <div className="pt-1">
                  <Eyebrow>Indicators stated by the model (unverified)</Eyebrow>
                  <ul className="list-disc pl-4 text-xs mt-1 space-y-0.5">
                    {result.modelIndicators.map((i) => <li key={i}>{i}</li>)}
                  </ul>
                </div>
              )}
            </GlassCard>

            <GlassCard className="p-6 space-y-3">
              <SectionTitle title="Explanation" />
              {result.modelExplanation ? (
                <p className="text-xs leading-relaxed"><b>Model explanation (generated, unverified):</b> {result.modelExplanation}</p>
              ) : (
                <p className="text-xs text-[#111A35]/65">The model did not return an explanation. Use the matched text evidence above.</p>
              )}
              <div className="text-xs leading-relaxed border-t border-[#111A35]/20 pt-3 space-y-1.5">
                <p><b>Recommended action (VeriHire policy):</b> {result.policyAction}</p>
                {result.modelRecommendedAction && <p><b>Model-suggested action (unverified):</b> {result.modelRecommendedAction}</p>}
              </div>
            </GlassCard>
          </>
        )}
      </div>
    </div>
  );
};
