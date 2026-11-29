import React from 'react';
import { Clock } from 'lucide-react';
import { AuditLog } from '../../types/verihire';
import { formatDateShort } from '../../lib/crypto';

interface ActivityTimelineProps {
  logs: AuditLog[];
  limit?: number;
}

export const ActivityTimeline: React.FC<ActivityTimelineProps> = ({ logs, limit }) => {
  const items = limit ? logs.slice(0, limit) : logs;

  if (items.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-[#111A35]/65">
        No activity events recorded yet.
      </div>
    );
  }

  return (
    <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[1.5px] before:bg-[#111A35]/25">
      {items.map((log) => (
        <div key={log.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-sm bg-[#C5F36A] border border-[#111A35]"
          />
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-mono font-bold uppercase tracking-wide text-[#345BFF]">
              {log.eventType}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[#111A35]/65 tabular-nums">
              <Clock className="w-3 h-3" />
              {formatDateShort(log.createdAt)}
            </span>
          </div>
          <p className="text-xs text-[#111A35] mt-1 leading-relaxed">{log.summary}</p>
        </div>
      ))}
    </div>
  );
};
