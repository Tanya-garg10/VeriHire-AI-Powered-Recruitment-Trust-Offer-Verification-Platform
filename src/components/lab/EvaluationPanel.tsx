import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FlaskConical, Loader2 } from 'lucide-react';
import { GlassCard, StatCard } from '../ui/GlassCard';
import { EmptyState } from '../ui/EmptyState';
import { labApi, type EvaluationRecord, type LabAsset, type LabStatus } from '../../lib/labApi';
import { CHART_TOOLTIP_STYLE, Field, formatDate, inputCls, LAB_COLORS, Notice, Pill, pct, primaryBtn, ProgressBar, SectionTitle, num } from './ui';

interface Props {
  status: LabStatus;
  models: LabAsset[];
  datasets: LabAsset[];
  onGoImport: () => void;
}

const Cell: React.FC<{ title: string; value: number; good: boolean; total: number }> = ({ title, value, good, total }) => {
  const intensity = total ? Math.max(0.12, value / total) : 0.12;
  return (
    <div
      className="p-4 rounded-sm border border-[#111A35] text-center"
      style={{ backgroundColor: good ? `rgba(197,243,106,${0.25 + intensity * 0.75})` : `rgba(217,30,54,${0.08 + intensity * 0.45})` }}
    >
      <div className="text-[10px] font-mono uppercase tracking-wider text-[#111A35]/70">{title}</div>
      <div className="text-3xl font-display font-extrabold tabular-nums">{num(value)}</div>
      <div className="text-[11px] font-mono text-[#111A35]/60">{total ? `${((value / total) * 100).toFixed(1)}%` : '—'}</div>
    </div>
  );
};

export const EvaluationPanel: React.FC<Props> = ({ status, models, datasets, onGoImport }) => {
  const usableModels = models.filter((m) => m.status === 'ready' && m.modelInfo && m.modelInfo.missingRequired.length === 0);
  const testSets = datasets.filter((d) => d.status === 'ready' && d.role === 'test' && d.analysis && d.analysis.legitimate > 0 && d.analysis.fraudulent > 0);
  const trainSets = datasets.filter((d) => d.status === 'ready');

  const [modelId, setModelId] = useState('');
  const [testId, setTestId] = useState('');
  const [trainId, setTrainId] = useState('');
  const [samples, setSamples] = useState(100);
  const [seed, setSeed] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<EvaluationRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [errFilter, setErrFilter] = useState<'all' | 'false_positive' | 'false_negative'>('all');

  const load = useCallback(async () => {
    try {
      const { evaluations } = await labApi.evaluations();
      setHistory(evaluations);
      setSelectedId((cur) => cur ?? evaluations[0]?.id ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load evaluation history.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!modelId && usableModels[0]) setModelId(usableModels[0].id);
    if (!testId && testSets[0]) setTestId(testSets[0].id);
  }, [usableModels, testSets, modelId, testId]);

  const anyRunning = history.some((h) => h.status === 'running');
  useEffect(() => {
    if (!anyRunning) return;
    const t = window.setInterval(() => void load(), 2000);
    return () => window.clearInterval(t);
  }, [anyRunning, load]);

  const selected = history.find((h) => h.id === selectedId) ?? null;
  const m = selected?.metrics;

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { evaluation } = await labApi.startEvaluation({
        modelAssetId: modelId,
        testDatasetId: testId,
        trainDatasetId: trainId || undefined,
        maxSamples: samples,
        seed: seed.trim() ? Number(seed) : undefined,
      });
      setSelectedId(evaluation.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the evaluation.');
    } finally {
      setBusy(false);
    }
  };

  const trend = useMemo(
    () =>
      history
        .filter((h) => h.status === 'completed' && h.metrics && h.metrics.evaluated > 0)
        .slice()
        .reverse()
        .map((h, i) => ({
          run: `#${i + 1}`,
          accuracy: h.metrics!.accuracy,
          precision: h.metrics!.precision,
          recall: h.metrics!.recall,
          f1: h.metrics!.f1,
        })),
    [history],
  );

  const setupBlockers: string[] = [];
  if (!status.inference.configured) setupBlockers.push('No inference endpoint is configured on the server.');
  if (usableModels.length === 0) setupBlockers.push('Import a complete model artifact.');
  if (testSets.length === 0) setupBlockers.push('Import a labelled dataset containing both classes and mark it as a held-out test set.');

  const predictionBars = m
    ? [
        { name: 'Actual', Legitimate: m.actualLegitimate, Fraudulent: m.actualFraudulent },
        { name: 'Predicted', Legitimate: m.predictedLegitimate, Fraudulent: m.predictedFraudulent },
      ]
    : [];

  return (
    <div className="space-y-6">
      <GlassCard className="p-6 space-y-4">
        <SectionTitle
          title="Run a held-out evaluation"
          hint="Metrics are computed from real model outputs on a labelled test set that you have marked as held-out. Positive class: fraudulent."
        />
        {setupBlockers.length > 0 && (
          <Notice tone="warning" title="Setup required before evaluation">
            <ul className="list-disc pl-4 space-y-0.5">
              {setupBlockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            {!status.inference.configured && <div className="mt-1.5">{status.inference.setupHint}</div>}
            <button type="button" onClick={onGoImport} className="mt-2 underline font-semibold">Go to import</button>
          </Notice>
        )}
        <form onSubmit={(e) => void start(e)} className="grid md:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <Field label="Model">
            <select className={inputCls} value={modelId} onChange={(e) => setModelId(e.target.value)} required>
              <option value="" disabled>Select…</option>
              {usableModels.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          <Field label="Held-out test set">
            <select className={inputCls} value={testId} onChange={(e) => setTestId(e.target.value)} required>
              <option value="" disabled>Select…</option>
              {testSets.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          <Field label="Training set (leakage check)" hint="Overlapping records are excluded.">
            <select className={inputCls} value={trainId} onChange={(e) => setTrainId(e.target.value)}>
              <option value="">None (cannot check overlap)</option>
              {trainSets.filter((x) => x.id !== testId).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          <Field label={`Samples (max ${status.limits.maxEvalSamples})`} hint="Each sample is one inference call.">
            <input type="number" min={1} max={status.limits.maxEvalSamples} className={inputCls} value={samples} onChange={(e) => setSamples(Number(e.target.value))} />
          </Field>
          <Field label="Seed (optional)">
            <input type="number" className={inputCls} value={seed} onChange={(e) => setSeed(e.target.value)} placeholder="random" />
          </Field>
          <div className="lg:col-span-5">
            <button type="submit" className={primaryBtn} disabled={busy || setupBlockers.length > 0 || !modelId || !testId}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FlaskConical className="w-3.5 h-3.5" />}
              Start evaluation
            </button>
          </div>
        </form>
        {error && <Notice tone="error">{error}</Notice>}
      </GlassCard>

      {history.length === 0 ? (
        <EmptyState icon={FlaskConical} title="No evaluations yet" description="Completed runs, with their parameters and metrics, will be listed here." />
      ) : (
        <>
          <GlassCard className="p-6 space-y-3">
            <SectionTitle title="Evaluation history" />
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[720px]">
                <thead>
                  <tr className="text-left font-mono uppercase tracking-wider text-[10px] text-[#111A35]/60 border-b border-[#111A35]">
                    <th className="py-2 pr-2">Run</th><th className="pr-2">Model</th><th className="pr-2">Test set</th><th className="pr-2 text-right">Samples</th>
                    <th className="pr-2 text-right">Accuracy</th><th className="pr-2 text-right">F1</th><th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.slice(0, 20).map((h) => (
                    <tr
                      key={h.id}
                      onClick={() => setSelectedId(h.id)}
                      className={`border-b border-[#111A35]/15 cursor-pointer hover:bg-[#C5F36A]/30 ${h.id === selectedId ? 'bg-[#DCD6FF]/60' : ''}`}
                    >
                      <td className="py-2 pr-2 font-mono whitespace-nowrap">{formatDate(h.createdAt)}</td>
                      <td className="pr-2 max-w-[160px] truncate">{h.modelName}</td>
                      <td className="pr-2 max-w-[160px] truncate">{h.testDatasetName}</td>
                      <td className="pr-2 text-right tabular-nums">{h.sampledRecords || h.requestedSamples}</td>
                      <td className="pr-2 text-right tabular-nums">{pct(h.metrics?.accuracy)}</td>
                      <td className="pr-2 text-right tabular-nums">{pct(h.metrics?.f1)}</td>
                      <td><Pill tone={h.status}>{h.status}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {trend.length > 1 && (
              <div className="h-52" role="img" aria-label="Evaluation metric trend across runs">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#111A3520" />
                    <XAxis dataKey="run" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 1]} tickFormatter={(v: number) => `${Math.round(v * 100)}%`} tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => (typeof v === 'number' ? pct(v) : String(v))} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line dataKey="accuracy" name="Accuracy" stroke={LAB_COLORS.cobalt} strokeWidth={2} connectNulls />
                    <Line dataKey="precision" name="Precision" stroke={LAB_COLORS.amber} strokeWidth={2} connectNulls />
                    <Line dataKey="recall" name="Recall" stroke={LAB_COLORS.rose} strokeWidth={2} connectNulls />
                    <Line dataKey="f1" name="F1" stroke={LAB_COLORS.midnight} strokeWidth={2} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </GlassCard>

          {selected && (
            <div className="space-y-6">
              <GlassCard tone="ivory" className="p-5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-display font-extrabold text-sm">Run {formatDate(selected.createdAt)}</div>
                  <Pill tone={selected.status}>{selected.status}</Pill>
                </div>
                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1 font-mono text-[11px] text-[#111A35]/75">
                  <span>Model: {selected.modelName}</span>
                  <span>Test set: {selected.testDatasetName}</span>
                  <span>Endpoint: {selected.inferenceEndpointHost ?? 'n/a'}{selected.inferenceModelName ? ` (${selected.inferenceModelName})` : ''}</span>
                  <span>Sampled {selected.sampledRecords} of {selected.requestedSamples} · seed {selected.seed}</span>
                  <span>Leakage check: {selected.leakageChecked ? `${selected.excludedForLeakage} overlapping excluded` : 'not performed'}</span>
                </div>
                {selected.notes.map((n) => <div key={n} className="text-[#111A35]/70">• {n}</div>)}
                {selected.status === 'running' && (
                  <ProgressBar value={selected.progress.total ? selected.progress.done / selected.progress.total : 0.03} label={`${selected.progress.done} of ${selected.progress.total} inferences`} />
                )}
                {selected.error && <Notice tone="error" title="Evaluation failed">{selected.error}</Notice>}
              </GlassCard>

              {m && m.evaluated === 0 && (
                <Notice tone="warning" title="No usable predictions">
                  None of the {m.invalid} model outputs could be mapped to a legitimate or fraudulent label, so no classification metrics are reported.
                  {selected.invalidBreakdown && <> Breakdown: {Object.entries(selected.invalidBreakdown).map(([k, v]) => `${k.replace(/_/g, ' ')} ${v}`).join(', ')}.</>}
                </Notice>
              )}

              {m && m.evaluated > 0 && (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <StatCard label="Accuracy" value={pct(m.accuracy)} tone="blue" sublabel={m.accuracyCi95 ? `95% CI ${pct(m.accuracyCi95[0], 0)}–${pct(m.accuracyCi95[1], 0)}` : undefined} />
                    <StatCard label="Precision" value={pct(m.precision)} tone="emerald" sublabel="of flagged, truly fraud" />
                    <StatCard label="Recall" value={pct(m.recall)} tone="emerald" sublabel="of fraud, caught" />
                    <StatCard label="F1 score" value={pct(m.f1)} tone="cyan" />
                    <StatCard label="Coverage" value={pct(m.coverage)} tone={m.coverage < 0.9 ? 'amber' : 'default'} sublabel={`${m.invalid} unusable outputs`} />
                  </div>
                  {m.invalid > 0 && (
                    <Notice tone="warning" title="Some outputs were excluded">
                      {m.invalid} outputs were not a valid label ({Object.entries(selected.invalidBreakdown ?? {}).map(([k, v]) => `${k.replace(/_/g, ' ')} ${v}`).join(', ')}) and are left out of the metrics above.
                      Counting them as wrong gives accuracy {pct(m.accuracyIncludingInvalid)}.
                    </Notice>
                  )}

                  <div className="grid lg:grid-cols-12 gap-6">
                    <GlassCard className="lg:col-span-5 p-6 space-y-3">
                      <SectionTitle title="Confusion matrix" hint="Rows are the true label; columns are the model prediction." />
                      <div className="grid grid-cols-[auto_1fr_1fr] gap-2 items-stretch text-xs">
                        <div />
                        <div className="text-center font-mono text-[10px] uppercase text-[#111A35]/60">Pred. fraudulent</div>
                        <div className="text-center font-mono text-[10px] uppercase text-[#111A35]/60">Pred. legitimate</div>
                        <div className="font-mono text-[10px] uppercase text-[#111A35]/60 self-center">Actual fraudulent</div>
                        <Cell title="True positive" value={m.confusion.tp} good total={m.evaluated} />
                        <Cell title="False negative" value={m.confusion.fn} good={false} total={m.evaluated} />
                        <div className="font-mono text-[10px] uppercase text-[#111A35]/60 self-center">Actual legitimate</div>
                        <Cell title="False positive" value={m.confusion.fp} good={false} total={m.evaluated} />
                        <Cell title="True negative" value={m.confusion.tn} good total={m.evaluated} />
                      </div>
                    </GlassCard>

                    <GlassCard className="lg:col-span-7 p-6 space-y-3">
                      <SectionTitle title="Legitimate vs fraudulent" hint="Class balance of the sample versus what the model predicted." />
                      <div className="h-52" role="img" aria-label="Actual versus predicted class counts">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={predictionBars}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#111A3520" />
                            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                            <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                            <Legend wrapperStyle={{ fontSize: 11 }} />
                            <Bar dataKey="Legitimate" fill={LAB_COLORS.lime} stroke={LAB_COLORS.midnight} />
                            <Bar dataKey="Fraudulent" fill={LAB_COLORS.rose} stroke={LAB_COLORS.midnight} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                        <div className="p-2 rounded-sm border border-[#111A35] bg-[#F5F3EA]">Specificity<br /><b className="text-sm">{pct(m.specificity)}</b></div>
                        <div className="p-2 rounded-sm border border-[#111A35] bg-[#F5F3EA]">False positive rate<br /><b className="text-sm">{pct(m.falsePositiveRate)}</b></div>
                        <div className="p-2 rounded-sm border border-[#111A35] bg-[#F5F3EA]">False negative rate<br /><b className="text-sm">{pct(m.falseNegativeRate)}</b></div>
                      </div>
                    </GlassCard>
                  </div>

                  <GlassCard className="p-6 space-y-3">
                    <SectionTitle
                      title="False positive and false negative analysis"
                      hint={`${m.confusion.fp} legitimate postings flagged as fraud · ${m.confusion.fn} fraudulent postings missed. Showing up to 50.`}
                      action={
                        <select className={`${inputCls} !w-auto`} value={errFilter} onChange={(e) => setErrFilter(e.target.value as typeof errFilter)} aria-label="Filter errors">
                          <option value="all">All errors</option>
                          <option value="false_positive">False positives</option>
                          <option value="false_negative">False negatives</option>
                        </select>
                      }
                    />
                    {selected.errors.filter((x) => errFilter === 'all' || x.kind === errFilter).length === 0 ? (
                      <p className="text-xs text-[#111A35]/65">No errors of this type in the sample.</p>
                    ) : (
                      <div className="grid md:grid-cols-2 gap-3">
                        {selected.errors
                          .filter((x) => errFilter === 'all' || x.kind === errFilter)
                          .map((x) => (
                            <div key={`${x.kind}-${x.index}`} className="p-3 rounded-sm border border-[#111A35] bg-[#F5F3EA] space-y-1.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold truncate">{x.jobTitle || '(no title)'}{x.company ? ` · ${x.company}` : ''}</span>
                                <Pill tone={x.kind === 'false_positive' ? 'failed' : 'invalid_output'}>{x.kind === 'false_positive' ? 'False positive' : 'False negative'}</Pill>
                              </div>
                              <p className="text-[#111A35]/80 line-clamp-3">{x.excerpt}</p>
                              {x.modelExplanation && <p className="text-[#111A35]/70"><b>Model said:</b> {x.modelExplanation}</p>}
                              <p className="text-[#111A35]/60">
                                Rule signals: {x.ruleIndicators.length ? x.ruleIndicators.join('; ') : 'none matched'} · row {x.index + 1}
                              </p>
                            </div>
                          ))}
                      </div>
                    )}
                  </GlassCard>
                </>
              )}

              <GlassCard tone="lavender" className="p-5 space-y-1.5 text-xs">
                <div className="font-display font-extrabold text-sm">AutoScientist win rate is a different measure</div>
                <p className="leading-relaxed">
                  A win rate compares which output a judge prefers in head-to-head trials. It does not say how often a posting is classified correctly.
                  Reported win rate for this model:{' '}
                  <b>{selected.winRate ? `${pct(selected.winRate.value)} (from ${selected.winRate.source})` : 'not present in the imported metadata'}</b>.
                  The accuracy, precision, recall and F1 above come only from the held-out run.
                </p>
              </GlassCard>
            </div>
          )}
        </>
      )}
    </div>
  );
};
