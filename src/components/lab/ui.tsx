import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from 'lucide-react';

export const formatBytes = (n: number): string => {
  if (n >= 1073741824) return `${(n / 1073741824).toFixed(2)} GB`;
  if (n >= 1048576) return `${(n / 1048576).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
};

export const formatDate = (iso?: string): string =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export const pct = (v: number | null | undefined, digits = 1): string =>
  v === null || v === undefined ? 'n/a' : `${(v * 100).toFixed(digits)}%`;

export const num = (n: number): string => n.toLocaleString();

export const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderColor: '#111A35',
  borderRadius: '4px',
  color: '#111A35',
  fontSize: '12px',
};

export const LAB_COLORS = {
  midnight: '#111A35',
  cobalt: '#345BFF',
  lime: '#C5F36A',
  rose: '#D91E36',
  amber: '#D97706',
  lavender: '#DCD6FF',
};

const PILL_TONES: Record<string, string> = {
  ready: 'bg-[#C5F36A] text-[#111A35]',
  completed: 'bg-[#C5F36A] text-[#111A35]',
  valid: 'bg-[#C5F36A] text-[#111A35]',
  processing: 'bg-[#DCD6FF] text-[#111A35]',
  running: 'bg-[#DCD6FF] text-[#111A35]',
  queued: 'bg-[#DCD6FF] text-[#111A35]',
  failed: 'bg-[#FFE4E8] text-[#D91E36]',
  error: 'bg-[#FFE4E8] text-[#D91E36]',
  invalid_output: 'bg-[#FEF3C7] text-[#92400E]',
  unmapped_label: 'bg-[#FEF3C7] text-[#92400E]',
  fraudulent: 'bg-[#FFE4E8] text-[#D91E36]',
  legitimate: 'bg-[#C5F36A] text-[#111A35]',
  unknown: 'bg-[#F5F3EA] text-[#111A35]',
};

export const Pill: React.FC<{ tone?: string; children: React.ReactNode }> = ({ tone, children }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border border-[#111A35] text-[10px] font-mono font-bold uppercase tracking-wider whitespace-nowrap ${
      PILL_TONES[tone ?? ''] ?? 'bg-[#F5F3EA] text-[#111A35]'
    }`}
  >
    {(tone === 'processing' || tone === 'running' || tone === 'queued') && <Loader2 className="w-3 h-3 animate-spin" />}
    {children}
  </span>
);

export const Eyebrow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-[11px] font-mono uppercase tracking-[0.1em] font-semibold text-[#111A35]/65">{children}</div>
);

export const SectionTitle: React.FC<{ title: string; hint?: string; action?: React.ReactNode }> = ({ title, hint, action }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h2 className="text-base font-display font-extrabold text-[#111A35]">{title}</h2>
      {hint && <p className="text-xs text-[#111A35]/65 mt-0.5 max-w-2xl">{hint}</p>}
    </div>
    {action}
  </div>
);

export const Notice: React.FC<{
  tone: 'error' | 'warning' | 'success' | 'info';
  title?: string;
  children: React.ReactNode;
}> = ({ tone, title, children }) => {
  const styles = {
    error: 'bg-[#FFE4E8] text-[#7A0F20]',
    warning: 'bg-[#FEF3C7] text-[#78350F]',
    success: 'bg-[#C5F36A] text-[#111A35]',
    info: 'bg-[#DCD6FF] text-[#111A35]',
  }[tone];
  const Icon = tone === 'error' ? XCircle : tone === 'success' ? CheckCircle2 : AlertTriangle;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex gap-2.5 p-3 rounded-sm border border-[#111A35] text-xs leading-relaxed ${styles}`}>
      <Icon className="w-4 h-4 shrink-0 mt-0.5" />
      <div className="min-w-0">
        {title && <div className="font-bold mb-0.5">{title}</div>}
        <div className="break-words">{children}</div>
      </div>
    </div>
  );
};

export const ProgressBar: React.FC<{ value: number; label?: string }> = ({ value, label }) => (
  <div className="space-y-1">
    <div
      className="h-2.5 rounded-sm border border-[#111A35] bg-white overflow-hidden"
      role="progressbar"
      aria-valuenow={Math.round(value * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="h-full bg-[#345BFF] transition-all duration-300" style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} />
    </div>
    {label && <div className="text-[11px] font-mono text-[#111A35]/70">{label}</div>}
  </div>
);

export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <label className="block space-y-1">
    <span className="block text-[11px] font-mono uppercase tracking-wider font-semibold text-[#111A35]/70">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-[#111A35]/55">{hint}</span>}
  </label>
);

export const inputCls = 'w-full px-3 py-2 rounded-sm vh-input text-xs';
export const primaryBtn = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-sm vh-btn-primary text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed';
export const secondaryBtn = 'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm vh-btn-secondary text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed';
