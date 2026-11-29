import React from 'react';
import { LucideIcon, Inbox } from 'lucide-react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="vh-surface-ivory rounded-md p-10 text-center space-y-3">
    <div className="w-11 h-11 rounded-sm bg-[#DCD6FF] border border-[#111A35] flex items-center justify-center mx-auto text-[#111A35]">
      <Icon className="w-5 h-5" />
    </div>
    <div className="text-sm font-display font-bold text-[#111A35]">{title}</div>
    <p className="text-xs text-[#111A35]/70 max-w-sm mx-auto leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <div className="pt-1">
        <button
          type="button"
          onClick={onAction}
          className="px-4 py-2 rounded-sm vh-btn-primary text-xs font-semibold"
        >
          {actionLabel}
        </button>
      </div>
    )}
  </div>
);

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-3 animate-pulse">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="h-11 rounded-sm bg-[#FFFFFF] border border-[#111A35]/20"
      />
    ))}
  </div>
);
