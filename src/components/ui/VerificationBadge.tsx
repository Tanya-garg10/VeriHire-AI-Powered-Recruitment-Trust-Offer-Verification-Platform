import React from 'react';
import { CheckCircle2, AlertTriangle, ShieldAlert, HelpCircle, Clock } from 'lucide-react';

interface VerificationBadgeProps {
  status: string;
  labelOverride?: string;
  className?: string;
}

export const VerificationBadge: React.FC<VerificationBadgeProps> = ({
  status,
  labelOverride,
  className = '',
}) => {
  const s = status.toLowerCase();

  if (['verified', 'completed', 'approved', 'low_risk', 'confirmed_by_company', 'resolved'].includes(s)) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-[11px] font-mono font-bold text-[#111A35] whitespace-nowrap ${className}`}
      >
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        <span>
          {labelOverride ||
            (s === 'low_risk'
              ? 'Consistent'
              : s === 'confirmed_by_company'
                ? 'Verified'
                : status.replace(/_/g, ' '))}
        </span>
      </span>
    );
  }

  if (['flagged', 'rejected', 'high_risk', 'confirmed_fraud', 'disputed', 'revoked', 'suspicious'].includes(s)) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[11px] font-mono font-bold text-[#D91E36] whitespace-nowrap ${className}`}
      >
        <ShieldAlert className="w-3 h-3 shrink-0" />
        <span>
          {labelOverride ||
            (s === 'high_risk' || s === 'flagged' ? 'Suspicious' : status.replace(/_/g, ' '))}
        </span>
      </span>
    );
  }

  if (
    [
      'needs_review',
      'under_review',
      'under_investigation',
      'moderate_risk',
      'elevated_risk',
      'appealed',
      'pending',
      'pending_hr',
      'submitted',
      'analyzing',
    ].includes(s)
  ) {
    const isPending = s === 'pending' || s === 'submitted' || s === 'analyzing' || s === 'pending_hr';
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-[#FEF3C7] border border-[#111A35] text-[11px] font-mono font-bold text-[#92400E] whitespace-nowrap ${className}`}
      >
        {isPending ? <Clock className="w-3 h-3 shrink-0" /> : <AlertTriangle className="w-3 h-3 shrink-0" />}
        <span>
          {labelOverride ||
            (s === 'moderate_risk' || s === 'elevated_risk'
              ? 'Needs Review'
              : status.replace(/_/g, ' '))}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-[#DCD6FF] border border-[#111A35] text-[11px] font-mono font-bold text-[#111A35] whitespace-nowrap ${className}`}
    >
      <HelpCircle className="w-3 h-3 shrink-0" />
      <span>{labelOverride || (s === 'unconfirmed' ? 'Unverified' : status.replace(/_/g, ' '))}</span>
    </span>
  );
};

interface RiskIndicatorProps {
  score: number;
  label?: string;
}

export const RiskIndicator: React.FC<RiskIndicatorProps> = ({ score, label = 'AI Risk Index' }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const barColor =
    clamped <= 25 ? 'bg-[#C5F36A]' : clamped <= 55 ? 'bg-[#F59E0B]' : 'bg-[#D91E36]';
  const textColor =
    clamped <= 25 ? 'text-[#0F8B4C]' : clamped <= 55 ? 'text-[#B45309]' : 'text-[#D91E36]';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#111A35]/75">{label}</span>
        <span className={`font-mono font-bold tabular-nums ${textColor}`}>{clamped}/100</span>
      </div>
      <div className="h-2.5 rounded-sm bg-[#F5F3EA] overflow-hidden border border-[#111A35]">
        <div className={`h-full transition-all duration-500 ${barColor}`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
};
