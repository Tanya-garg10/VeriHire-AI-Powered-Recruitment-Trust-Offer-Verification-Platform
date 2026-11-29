import React from 'react';
import { CheckCircle2, AlertTriangle, ShieldAlert, Clock, HelpCircle } from 'lucide-react';

interface StatusLabelProps {
  status: string;
  className?: string;
}

export const StatusLabel: React.FC<StatusLabelProps> = ({ status, className = '' }) => {
  const s = status.toLowerCase();

  if (['verified', 'completed', 'approved', 'low_risk', 'confirmed_by_company', 'resolved'].includes(s)) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F8B4C] whitespace-nowrap ${className}`}>
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span className="capitalize">{status.replace(/_/g, ' ')}</span>
      </span>
    );
  }

  if (['flagged', 'rejected', 'high_risk', 'confirmed_fraud', 'disputed', 'revoked'].includes(s)) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[#D91E36] whitespace-nowrap ${className}`}>
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        <span className="capitalize">{status.replace(/_/g, ' ')}</span>
      </span>
    );
  }

  if (['needs_review', 'under_review', 'under_investigation', 'moderate_risk', 'elevated_risk', 'appealed', 'pending', 'pending_hr', 'submitted', 'analyzing'].includes(s)) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] whitespace-nowrap ${className}`}>
        {s === 'pending' || s === 'submitted' || s === 'analyzing' ? (
          <Clock className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="capitalize">{status.replace(/_/g, ' ')}</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[#111A35]/65 whitespace-nowrap ${className}`}>
      <HelpCircle className="w-3.5 h-3.5 shrink-0" />
      <span className="capitalize">{status.replace(/_/g, ' ')}</span>
    </span>
  );
};
