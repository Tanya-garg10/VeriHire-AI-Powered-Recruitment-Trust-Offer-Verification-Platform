import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronDown, ShieldCheck, AlertTriangle, ShieldAlert, HelpCircle } from 'lucide-react';
import { RiskClassification, TrustFactor } from '../../types/verihire';

interface TrustScoreRingProps {
  score: number;
  riskClassification: RiskClassification;
  trustFactors?: TrustFactor[];
  size?: number;
  expandable?: boolean;
  subtitle?: string;
}

export const TrustScoreRing: React.FC<TrustScoreRingProps> = ({
  score,
  riskClassification,
  trustFactors = [],
  size = 168,
  expandable = true,
  subtitle = 'Trust Index',
}) => {
  const [expanded, setExpanded] = useState(false);

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const strokeWidth = 11;
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const tone =
    riskClassification === 'low_risk'
      ? {
          stroke: '#345BFF',
          badgeBg: 'bg-[#C5F36A]',
          badgeText: 'text-[#111A35]',
          label: 'Verified / Low Risk',
          Icon: ShieldCheck,
        }
      : riskClassification === 'moderate_risk'
        ? {
            stroke: '#D97706',
            badgeBg: 'bg-[#FEF3C7]',
            badgeText: 'text-[#111A35]',
            label: 'Needs Review',
            Icon: AlertTriangle,
          }
        : riskClassification === 'elevated_risk'
          ? {
              stroke: '#D97706',
              badgeBg: 'bg-[#FEF3C7]',
              badgeText: 'text-[#111A35]',
              label: 'Elevated Risk',
              Icon: AlertTriangle,
            }
          : {
              stroke: '#D91E36',
              badgeBg: 'bg-[#FFE4E8]',
              badgeText: 'text-[#D91E36]',
              label: 'Suspicious / High Risk',
              Icon: ShieldAlert,
            };

  const Icon = tone.Icon;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          {/* Outer Swiss precision guide ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius + strokeWidth / 2 + 2}
            fill="none"
            stroke="#111A35"
            strokeOpacity="0.16"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#DCD6FF"
            strokeOpacity="0.55"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={tone.stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="butt"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#111A35]/65">
            {subtitle}
          </div>
          <div className="text-4xl font-display font-extrabold tabular-nums text-[#111A35] leading-none mt-1">
            {clamped}
          </div>
          <div className="text-[11px] font-mono font-semibold text-[#111A35]/55 mt-0.5">/ 100</div>
        </div>
      </div>

      <div
        className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-sm border border-[#111A35] text-xs font-semibold ${tone.badgeBg} ${tone.badgeText}`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span>{tone.label}</span>
      </div>

      {expandable && trustFactors.length > 0 && (
        <div className="w-full mt-4">
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-sm bg-[#F5F3EA] hover:bg-[#DCD6FF] border border-[#111A35] text-xs font-semibold text-[#111A35] transition-colors"
          >
            <span>{expanded ? 'Hide Score Breakdown' : 'Explain Trust Score'}</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>

          {expanded && (
            <div className="mt-2.5 space-y-2 text-left">
              {trustFactors.map((f) => (
                <div
                  key={f.label}
                  className="p-2.5 rounded-sm bg-[#F5F3EA] border border-[#111A35] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#111A35] flex items-center gap-1.5">
                      {f.status === 'unavailable' && <HelpCircle className="w-3 h-3 text-[#111A35]/60" />}
                      {f.label}
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        f.impact > 0
                          ? 'text-[#0F8B4C]'
                          : f.impact < 0
                            ? 'text-[#D91E36]'
                            : 'text-[#111A35]/60'
                      }`}
                    >
                      {f.impact > 0 ? `+${f.impact}` : f.impact}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#111A35]/75 leading-relaxed">{f.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
