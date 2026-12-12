import React, { useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Cpu, Trash2 } from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { EmptyState } from '../ui/EmptyState';
import { labApi, type LabAsset, type LabStatus } from '../../lib/labApi';
import { CHART_TOOLTIP_STYLE, formatBytes, formatDate, LAB_COLORS, Notice, Pill, pct, SectionTitle, secondaryBtn, num } from './ui';

interface Props {
  models: LabAsset[];
  status: LabStatus;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChanged: () => void;
  onGoImport: () => void;
}

const KIND_LABEL = {
  lora_adapter: 'LoRA adapter',
  full_checkpoint: 'Full checkpoint',
  unknown: 'Unidentified',
} as const;

const Row: React.FC<{ k: string; v: React.ReactNode }> = ({ k, v }) => (
  <div className="flex justify-between gap-4 py-1.5 border-b border-[#111A35]/15 text-xs">
    <span className="text-[#111A35]/65 shrink-0">{k}</span>
    <span className="font-mono text-right break-all">{v ?? <span className="text-[#111A35]/40">not available</span>}</span>
  </div>
);

export const ModelPanel: React.FC<Props> = ({ models, status, selectedId, onSelect, onChanged, onGoImport }) => {
  const [error, setError] = useState<string | null>(null);
  const selected = models.find((m) => m.id === selectedId) ?? models[0];

  if (models.length === 0) {
    return (
      <EmptyState
        icon={Cpu}
        title="No model artifacts imported yet"
        description="Upload an Adaption export (adapter or checkpoint) or import it from GitHub. VeriHire identifies whether it is a LoRA adapter or a full checkpoint and reads its metadata."
        actionLabel="Go to import"
        onAction={onGoImport}
      />
    );
  }

  const info = selected.modelInfo;
  const lossData = (() => {
    if (!info?.training) return [];
    const map = new Map<number, { step: number; train?: number; eval?: number }>();
    info.training.trainLoss.forEach((p) => map.set(p.step, { ...(map.get(p.step) ?? { step: p.step }), train: p.value }));
    info.training.evalLoss.forEach((p) => map.set(p.step, { ...(map.get(p.step) ?? { step: p.step }), eval: p.value }));
    return [...map.values()].sort((a, b) => a.step - b.step);
  })();

  const remove = async () => {
    if (!window.confirm(`Delete "${selected.name}" and its files from the server?`)) return;
    try {
      await labApi.deleteAsset(selected.id);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the model.');
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard className="p-5 space-y-4">
        <SectionTitle title="Imported models" />
        <div className="flex flex-wrap gap-2">
          {models.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelect(m.id)}
              className={`text-left px-3 py-2 rounded-sm border border-[#111A35] text-xs max-w-xs transition-colors ${
                m.id === selected.id ? 'bg-[#111A35] text-[#F5F3EA]' : 'bg-white hover:bg-[#C5F36A]'
              }`}
            >
              <div className="font-bold truncate">{m.name}</div>
              <div className="font-mono text-[10px] opacity-70">{formatDate(m.createdAt)} · {m.modelInfo ? KIND_LABEL[m.modelInfo.kind] : m.status}</div>
            </button>
          ))}
        </div>
        <div className="flex justify-end">
          <button type="button" className={secondaryBtn} onClick={() => void remove()}>
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
      </GlassCard>

      {selected.status === 'failed' && <Notice tone="error" title="This model could not be processed">{selected.error}</Notice>}

      {info && (
        <>
          <div className="grid lg:grid-cols-12 gap-6">
            <GlassCard tone="midnight" className="lg:col-span-5 p-6 space-y-3">
              <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#C5F36A]">Identification</div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-2xl font-display font-extrabold">{KIND_LABEL[info.kind]}</span>
                <Pill tone={selected.status}>{selected.status}</Pill>
              </div>
              <ul className="text-xs text-[#F5F3EA]/80 space-y-1 list-disc pl-4">
                {info.kindEvidence.map((e) => (
                  <li key={e}>{e}</li>
                ))}
                {info.kindEvidence.length === 0 && <li>No identifying evidence found in the uploaded files.</li>}
              </ul>
              <div className="text-xs text-[#F5F3EA]/80 border-t border-[#F5F3EA]/20 pt-3 leading-relaxed">
                <b className="text-[#C5F36A]">Task:</b> {info.task.note}
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-7 p-6 space-y-1">
              <SectionTitle title="Model metadata" />
              <Row k="Asset ID" v={selected.id} />
              <Row k="Model ID" v={info.modelId} />
              <Row k="Base model" v={info.baseModel} />
              <Row k="Architecture" v={info.architecture} />
              <Row k="Checkpoint format" v={info.checkpointFormats.length ? info.checkpointFormats.join(', ') : null} />
              {info.peft && (
                <>
                  <Row k="PEFT type / task" v={`${info.peft.type ?? '?'} / ${info.peft.taskType ?? '?'}`} />
                  <Row k="Rank / alpha / dropout" v={`${info.peft.rank ?? '?'} / ${info.peft.alpha ?? '?'} / ${info.peft.dropout ?? '?'}`} />
                  <Row k="Target modules" v={info.peft.targetModules.join(', ') || null} />
                </>
              )}
              {info.tensorSummary && (
                <>
                  <Row k="Tensors" v={num(info.tensorSummary.tensorCount)} />
                  <Row k={info.kind === 'lora_adapter' ? 'Adapter parameters' : 'Parameters'} v={num(info.tensorSummary.parameterCount)} />
                  <Row k="Tensor dtypes" v={Object.entries(info.tensorSummary.dtypes).map(([d, c]) => `${d}×${c}`).join(', ')} />
                </>
              )}
              {Object.entries(info.config).map(([k, v]) => (
                <Row key={k} k={k} v={String(v)} />
              ))}
            </GlassCard>
          </div>

          {(info.missingRequired.length > 0 || info.issues.length > 0) && (
            <div className="space-y-2">
              {info.missingRequired.length > 0 && (
                <Notice tone="error" title="Incomplete model bundle">
                  Missing: {info.missingRequired.join(', ')}. Evaluation and testing are disabled until these are uploaded.
                </Notice>
              )}
              {info.issues.map((i) => (
                <Notice key={i} tone="warning">{i}</Notice>
              ))}
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-6">
            <GlassCard className="lg:col-span-7 p-6 space-y-3">
              <SectionTitle title="Training metadata" hint="Read from trainer_state.json. Loss values are training diagnostics, not classification quality." />
              {info.training ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    {[
                      ['Global step', info.training.globalStep],
                      ['Epochs', info.training.epoch],
                      ['Final train loss', info.training.finalTrainLoss?.toFixed(4)],
                      ['Final eval loss', info.training.finalEvalLoss?.toFixed(4)],
                    ].map(([k, v]) => (
                      <div key={String(k)} className="p-2.5 rounded-sm border border-[#111A35] bg-[#F5F3EA]">
                        <div className="text-[10px] font-mono uppercase text-[#111A35]/60">{k}</div>
                        <div className="font-display font-extrabold text-lg tabular-nums">{v ?? '—'}</div>
                      </div>
                    ))}
                  </div>
                  <div className="h-60" role="img" aria-label="Training and evaluation loss chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={lossData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#111A3520" />
                        <XAxis dataKey="step" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} domain={['auto', 'auto']} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line type="monotone" dataKey="train" name="Train loss" stroke={LAB_COLORS.cobalt} dot={false} strokeWidth={2} connectNulls />
                        <Line type="monotone" dataKey="eval" name="Eval loss" stroke={LAB_COLORS.rose} dot strokeWidth={2} connectNulls />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#111A35]/65">No trainer_state.json was included, so no training metadata is available.</p>
              )}
            </GlassCard>

            <div className="lg:col-span-5 space-y-6">
              <GlassCard tone="lavender" className="p-6 space-y-2">
                <SectionTitle title="Reported win rate" />
                {info.reportedWinRate ? (
                  <>
                    <div className="text-3xl font-display font-extrabold">{pct(info.reportedWinRate.value)}</div>
                    <p className="text-xs leading-relaxed">
                      Found at <code className="font-mono">{info.reportedWinRate.keyPath}</code> in {info.reportedWinRate.source}. A win rate compares
                      outputs head to head. It is <b>not</b> accuracy, precision, recall or F1.
                    </p>
                  </>
                ) : (
                  <p className="text-xs leading-relaxed">No win-rate field exists in the imported metadata. VeriHire does not estimate one.</p>
                )}
              </GlassCard>

              <GlassCard className="p-6 space-y-2">
                <SectionTitle title="Inference" />
                {status.inference.configured ? (
                  <Notice tone="success" title="Inference endpoint configured">
                    Host <span className="font-mono">{status.inference.host}</span>
                    {status.inference.modelName && <> · model <span className="font-mono">{status.inference.modelName}</span></>}. Model files are never sent to the browser.
                  </Notice>
                ) : (
                  <Notice tone="warning" title="Inference is not configured">{status.inference.setupHint}</Notice>
                )}
                <p className="text-[11px] text-[#111A35]/60 leading-relaxed">
                  VeriHire cannot verify which weights the endpoint serves. Serve this artifact there (for a LoRA adapter, the base model plus adapter) and keep the model name aligned.
                </p>
              </GlassCard>
            </div>
          </div>

          <GlassCard className="p-6 space-y-3">
            <SectionTitle title="Files" />
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[480px]">
                <thead>
                  <tr className="text-left font-mono uppercase tracking-wider text-[10px] text-[#111A35]/60 border-b border-[#111A35]">
                    <th className="py-2 pr-2">Name</th><th className="pr-2">Role</th><th className="text-right">Size</th>
                  </tr>
                </thead>
                <tbody>
                  {info.fileInventory.map((f) => (
                    <tr key={f.name} className="border-b border-[#111A35]/15">
                      <td className="py-1.5 pr-2 font-mono text-[11px] break-all">{f.name}</td>
                      <td className="pr-2">{f.role}</td>
                      <td className="text-right tabular-nums">{formatBytes(f.size)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </>
      )}
    </div>
  );
};
