import React, { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Database, Trash2 } from 'lucide-react';
import { GlassCard, StatCard } from '../ui/GlassCard';
import { EmptyState } from '../ui/EmptyState';
import { labApi, type DatasetRole, type LabAsset } from '../../lib/labApi';
import { CHART_TOOLTIP_STYLE, formatBytes, formatDate, inputCls, LAB_COLORS, Notice, Pill, SectionTitle, secondaryBtn, num } from './ui';

interface Props {
  datasets: LabAsset[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChanged: () => void;
  onGoImport: () => void;
}

const ROLE_LABEL: Record<DatasetRole, string> = {
  unspecified: 'Unspecified',
  train: 'Training data',
  test: 'Held-out test',
};

export const DatasetPanel: React.FC<Props> = ({ datasets, selectedId, onSelect, onChanged, onGoImport }) => {
  const [error, setError] = useState<string | null>(null);
  const selected = datasets.find((d) => d.id === selectedId) ?? datasets[0];

  if (datasets.length === 0) {
    return (
      <EmptyState
        icon={Database}
        title="No datasets imported yet"
        description="Import a CSV or JSONL export from Adaption AI to see record counts, label balance, missing values, duplicates and suspicious-indicator distributions."
        actionLabel="Go to import"
        onAction={onGoImport}
      />
    );
  }

  const a = selected.analysis;
  const labelled = a ? a.legitimate + a.fraudulent : 0;
  const labelData = a
    ? [
        { name: 'Legitimate', value: a.legitimate, color: LAB_COLORS.lime },
        { name: 'Fraudulent', value: a.fraudulent, color: LAB_COLORS.rose },
        { name: 'Unlabelled', value: a.unlabeled, color: LAB_COLORS.lavender },
        { name: 'Unrecognised label', value: a.unknownLabel, color: LAB_COLORS.amber },
      ].filter((d) => d.value > 0)
    : [];

  const changeRole = async (role: DatasetRole) => {
    setError(null);
    try {
      await labApi.setRole(selected.id, role);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update the role.');
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${selected.name}" and its files from the server?`)) return;
    setError(null);
    try {
      await labApi.deleteAsset(selected.id);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the dataset.');
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard className="p-5 space-y-4">
        <SectionTitle title="Imported datasets" />
        <div className="flex flex-wrap gap-2">
          {datasets.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelect(d.id)}
              className={`text-left px-3 py-2 rounded-sm border border-[#111A35] text-xs max-w-xs transition-colors ${
                d.id === selected.id ? 'bg-[#111A35] text-[#F5F3EA]' : 'bg-white hover:bg-[#C5F36A]'
              }`}
            >
              <div className="font-bold truncate">{d.name}</div>
              <div className="font-mono text-[10px] opacity-70">
                {formatDate(d.createdAt)} · {d.status}
              </div>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3 pt-1">
          <div className="min-w-[180px]">
            <label className="block text-[11px] font-mono uppercase tracking-wider font-semibold text-[#111A35]/70 mb-1" htmlFor="ds-role">
              Role
            </label>
            <select id="ds-role" className={inputCls} value={selected.role ?? 'unspecified'} onChange={(e) => void changeRole(e.target.value as DatasetRole)}>
              {(Object.keys(ROLE_LABEL) as DatasetRole[]).map((r) => (
                <option key={r} value={r}>{ROLE_LABEL[r]}</option>
              ))}
            </select>
          </div>
          <div className="text-[11px] text-[#111A35]/65 pb-2">
            {selected.files[0] && `${selected.files[0].name} · ${formatBytes(selected.files[0].size)} · sha256 ${selected.files[0].sha256.slice(0, 12)}…`}
            {selected.source.type === 'github' && ` · from ${selected.source.url}`}
          </div>
          <button type="button" className={`${secondaryBtn} ml-auto`} onClick={() => void remove()}>
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
        {selected.role !== 'test' && (
          <Notice tone="info">
            Classification metrics are only computed on a dataset marked <b>Held-out test</b>. Mark it as such only if the model never saw these records in training.
          </Notice>
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </GlassCard>

      {selected.status === 'failed' && <Notice tone="error" title="This dataset could not be processed">{selected.error}</Notice>}
      {selected.status === 'processing' && <Notice tone="info">Analysing dataset…</Notice>}

      {a && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
            <StatCard label="Total records" value={num(a.totalRecords)} sublabel={a.invalidRows ? `${a.invalidRows} invalid rows skipped` : a.schemaKind === 'adaption_prompt_completion' ? 'Adaption prompt/completion' : 'Tabular'} />
            <StatCard label="Legitimate" value={num(a.legitimate)} tone="emerald" sublabel={labelled ? `${((a.legitimate / labelled) * 100).toFixed(1)}% of labelled` : undefined} />
            <StatCard label="Fraudulent" value={num(a.fraudulent)} tone="rose" sublabel={labelled ? `${((a.fraudulent / labelled) * 100).toFixed(1)}% of labelled` : undefined} />
            <StatCard label="Unlabelled" value={num(a.unlabeled + a.unknownLabel)} tone="amber" />
            <StatCard label="Repeated text" value={num(a.duplicates.duplicatedTextRecords)} tone="amber" sublabel={`${a.duplicates.duplicateTextGroups} groups`} />
            <StatCard label="Exact duplicates" value={num(a.duplicates.exactDuplicateRecords)} tone="cyan" />
          </div>

          {a.warnings.length > 0 && (
            <div className="space-y-2">
              {a.warnings.map((w) => (
                <Notice key={w} tone="warning">{w}</Notice>
              ))}
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-6">
            <GlassCard className="lg:col-span-4 p-6 space-y-3">
              <SectionTitle title="Label distribution" hint={a.labelColumn ? `Label column: ${a.labelColumn}` : 'No label column found.'} />
              {labelData.length ? (
                <div className="h-56" role="img" aria-label="Label distribution chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={labelData} dataKey="value" nameKey="name" innerRadius={46} outerRadius={80} paddingAngle={2}>
                        {labelData.map((d) => (
                          <Cell key={d.name} fill={d.color} stroke={LAB_COLORS.midnight} strokeWidth={1} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-[#111A35]/65">No labels to chart.</p>
              )}
              {a.labelDistribution.length > 0 && (
                <div className="text-[11px] font-mono text-[#111A35]/70 space-y-0.5">
                  {a.labelDistribution.slice(0, 6).map((l) => (
                    <div key={l.label} className="flex justify-between"><span>{l.label}</span><span>{num(l.count)}</span></div>
                  ))}
                </div>
              )}
            </GlassCard>

            <GlassCard className="lg:col-span-8 p-6 space-y-3">
              <SectionTitle title="Suspicious indicator distribution" hint="Rule-based text signals found in each posting, split by dataset label. These are heuristics, not model output." />
              {a.indicators.length ? (
                <div className="h-72" role="img" aria-label="Indicator distribution chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={a.indicators} layout="vertical" margin={{ left: 10, right: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#111A3520" />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="label" width={210} tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="fraudulent" name="Fraudulent" stackId="a" fill={LAB_COLORS.rose} stroke={LAB_COLORS.midnight} />
                      <Bar dataKey="legitimate" name="Legitimate" stackId="a" fill={LAB_COLORS.lime} stroke={LAB_COLORS.midnight} />
                      <Bar dataKey="unlabeled" name="Unlabelled" stackId="a" fill={LAB_COLORS.lavender} stroke={LAB_COLORS.midnight} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-[#111A35]/65">No rule-based indicators matched any record.</p>
              )}
              <div className="text-[11px] text-[#111A35]/65 font-mono">
                Annotated payment demand: {num(a.paymentDemand.annotatedTrue)} yes · {num(a.paymentDemand.annotatedFalse)} no · {num(a.paymentDemand.notAnnotated)} not annotated
              </div>
            </GlassCard>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <GlassCard className="p-6 space-y-3">
              <SectionTitle title="VeriHire schema coverage" hint="How the file maps onto the recruitment schema, and what is missing." />
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[420px]">
                  <thead>
                    <tr className="text-left font-mono uppercase tracking-wider text-[10px] text-[#111A35]/60 border-b border-[#111A35]">
                      <th className="py-2 pr-2">Field</th><th className="pr-2">Source column</th><th className="pr-2 text-right">Present</th><th className="text-right">Missing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.schemaFields.map((f) => (
                      <tr key={f.field} className="border-b border-[#111A35]/15">
                        <td className="py-1.5 pr-2 font-semibold">{f.label}</td>
                        <td className="pr-2 font-mono text-[11px]">{f.sourceColumn ?? <span className="text-[#D91E36]">not found</span>}</td>
                        <td className="pr-2 text-right tabular-nums">{num(f.present)}</td>
                        <td className="text-right tabular-nums">{num(f.missing)} <span className="text-[#111A35]/55">({f.missingPct}%)</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>

            <GlassCard className="p-6 space-y-3">
              <SectionTitle title="Dataset schema" hint="Columns in the uploaded file." />
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-xs min-w-[360px]">
                  <thead className="sticky top-0 bg-white">
                    <tr className="text-left font-mono uppercase tracking-wider text-[10px] text-[#111A35]/60 border-b border-[#111A35]">
                      <th className="py-2 pr-2">Column</th><th className="pr-2">Type</th><th className="text-right">Empty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.columns.map((c) => (
                      <tr key={c.name} className="border-b border-[#111A35]/15">
                        <td className="py-1.5 pr-2 font-mono text-[11px] break-all">{c.name}</td>
                        <td className="pr-2">{c.inferredType}</td>
                        <td className="text-right tabular-nums">{num(c.missing)} ({c.missingPct}%)</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          </div>

          <GlassCard className="p-6 space-y-4">
            <SectionTitle title="Sample records" hint="Up to four fraudulent and four legitimate records from the file." />
            <div className="grid md:grid-cols-2 gap-3">
              {a.sampleRecords.map((r) => (
                <div key={r.index} className="p-3 rounded-sm border border-[#111A35] bg-[#F5F3EA] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold truncate">{r.jobTitle || '(no title)'}</span>
                    <Pill tone={r.label ?? 'unknown'}>{r.label ?? 'unlabelled'}</Pill>
                  </div>
                  <div className="text-[#111A35]/70">{r.company || '(no company)'} · {r.salary || 'salary n/a'} · {r.experience || 'experience n/a'}</div>
                  <p className="text-[#111A35]/85 leading-relaxed line-clamp-4">{r.description}</p>
                  {r.applicationProcess && <p className="text-[#111A35]/70"><b>Apply:</b> {r.applicationProcess}</p>}
                  {r.explanation && <p className="text-[#111A35]/70"><b>Explanation:</b> {r.explanation}</p>}
                  <div className="font-mono text-[10px] text-[#111A35]/50">row {r.index + 1}{r.paymentDemand !== null ? ` · payment demand: ${r.paymentDemand ? 'yes' : 'no'}` : ''}</div>
                </div>
              ))}
            </div>
          </GlassCard>
        </>
      )}
    </div>
  );
};
