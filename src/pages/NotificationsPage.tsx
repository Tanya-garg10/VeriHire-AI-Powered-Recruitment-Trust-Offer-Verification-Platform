import React, { useState } from 'react';
import { Bell, CheckCheck, ArrowRight } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDateShort } from '../lib/crypto';

export const NotificationsPage: React.FC = () => {
  const { notifications, markNotificationRead, markAllNotificationsRead, navigate } = useVeriHire();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visible = notifications.filter((n) => (filter === 'unread' ? !n.read : true));

  return (
    <WorkspaceLayout
      title="Smart Alerts & Notifications"
      subtitle="Duplicate detection warnings, verification status changes, and expiring consent reminders."
      breadcrumb="Notifications"
    >
      <GlassCard className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-0.5 bg-[#F5F3EA] rounded-sm border border-[#111A35]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-sm text-xs font-bold transition-colors ${
                filter === 'all' ? 'bg-[#111A35] text-[#C5F36A]' : 'text-[#111A35]/70 hover:text-[#111A35]'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3 py-1 rounded-sm text-xs font-bold transition-colors ${
                filter === 'unread' ? 'bg-[#111A35] text-[#C5F36A]' : 'text-[#111A35]/70 hover:text-[#111A35]'
              }`}
            >
              Unread ({notifications.filter((n) => !n.read).length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => void markAllNotificationsRead()}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#345BFF] hover:underline"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark all as read</span>
          </button>
        </div>

        <div className="space-y-3">
          {visible.map((n) => (
            <div
              key={n.id}
              className={`p-4 rounded-sm border border-[#111A35] transition-colors flex flex-wrap items-start justify-between gap-4 ${
                n.read ? 'bg-[#F5F3EA]' : 'bg-[#DCD6FF]'
              }`}
            >
              <div className="space-y-1 flex-1 min-w-[240px]">
                <div className="flex items-center gap-2 text-xs">
                  <Bell className="w-3.5 h-3.5 text-[#345BFF]" />
                  <span className="font-mono font-bold uppercase text-[#345BFF]">{n.category.replace(/_/g, ' ')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[#111A35]/65">{formatDateShort(n.createdAt)}</span>
                </div>
                <div className="text-sm font-bold text-[#111A35]">{n.title}</div>
                <p className="text-xs text-[#111A35]/80">{n.message}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id)}
                    className="text-xs font-semibold text-[#111A35]/70 hover:text-[#111A35]"
                  >
                    Mark read
                  </button>
                )}
                {n.actionPath && (
                  <button
                    type="button"
                    onClick={() => {
                      void markNotificationRead(n.id);
                      navigate(n.actionPath!);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm vh-btn-secondary text-xs font-bold"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {visible.length === 0 && (
            <EmptyState
              icon={Bell}
              title="No notifications in this view"
              description="Verification alerts, duplicate matches, and consent updates will appear here."
            />
          )}
        </div>
      </GlassCard>
    </WorkspaceLayout>
  );
};
