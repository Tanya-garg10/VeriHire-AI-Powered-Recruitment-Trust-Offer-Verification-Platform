import React from 'react';
import { LucideIcon } from 'lucide-react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
  interactive?: boolean;
  tone?: 'white' | 'ivory' | 'lavender' | 'lime' | 'midnight';
  onClick?: () => void;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  elevated = false,
  interactive = false,
  tone = 'white',
  onClick,
}) => {
  const base =
    tone === 'midnight'
      ? 'vh-surface-dark'
      : tone === 'lavender'
        ? 'vh-surface-lavender'
        : tone === 'lime'
          ? 'vh-surface-lime'
          : tone === 'ivory'
            ? 'vh-surface-ivory'
            : elevated
              ? 'vh-surface-elevated'
              : 'vh-surface';

  const hover = interactive
    ? 'transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_#345BFF] cursor-pointer'
    : '';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} ${hover} rounded-md text-left ${className}`}
      >
        {children}
      </button>
    );
  }

  return <div className={`${base} ${hover} rounded-md ${className}`}>{children}</div>;
};

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: LucideIcon;
  tone?: 'default' | 'blue' | 'cyan' | 'emerald' | 'amber' | 'rose';
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'default',
  onClick,
}) => {
  const accentChip =
    tone === 'emerald'
      ? 'bg-[#C5F36A] text-[#111A35]'
      : tone === 'amber'
        ? 'bg-[#FEF3C7] text-[#B45309]'
        : tone === 'rose'
          ? 'bg-[#FFE4E8] text-[#D91E36]'
          : tone === 'cyan'
            ? 'bg-[#DCD6FF] text-[#111A35]'
            : tone === 'blue'
              ? 'bg-[#345BFF] text-[#FFFFFF]'
              : 'bg-[#F5F3EA] text-[#111A35]';

  return (
    <GlassCard
      interactive={Boolean(onClick)}
      onClick={onClick}
      className="p-5 flex flex-col justify-between gap-4 w-full"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono uppercase tracking-[0.08em] font-semibold text-[#111A35]/70 truncate">
          {label}
        </span>
        {Icon && (
          <span className={`w-7 h-7 rounded-sm border border-[#111A35] flex items-center justify-center shrink-0 ${accentChip}`}>
            <Icon className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
      <div>
        <div className="text-3xl font-display font-extrabold tabular-nums text-[#111A35] leading-none tracking-tight">
          {value}
        </div>
        {sublabel && (
          <div className="text-[11px] text-[#111A35]/65 mt-2 truncate">{sublabel}</div>
        )}
      </div>
    </GlassCard>
  );
};
