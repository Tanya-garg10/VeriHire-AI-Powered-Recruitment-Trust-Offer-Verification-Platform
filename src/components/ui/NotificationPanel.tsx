import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, ArrowRight, CheckCheck } from 'lucide-react';
import { AppNotification } from '../../types/verihire';
import { formatDateShort } from '../../lib/crypto';

interface NotificationPanelProps {
  open: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigate: (path: string) => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  open,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 mt-2 w-80 sm:w-96 z-50 vh-surface-elevated rounded-md overflow-hidden"
          >
            <div className="px-4 py-3 bg-[#111A35] text-[#F5F3EA] border-b border-[#111A35] flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Bell className="w-3.5 h-3.5 text-[#C5F36A]" />
                <span>Smart Alerts</span>
              </div>
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-[#C5F36A] hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[#111A35]/15 bg-[#FFFFFF]">
              {notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    onMarkRead(n.id);
                    if (n.actionPath) onNavigate(n.actionPath);
                    onClose();
                  }}
                  className={`p-3.5 cursor-pointer transition-colors hover:bg-[#C5F36A]/20 ${
                    !n.read ? 'bg-[#DCD6FF]/35' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-bold uppercase text-[#345BFF]">
                      {n.category.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono text-[#111A35]/60">{formatDateShort(n.createdAt)}</span>
                  </div>
                  <div className="text-xs font-bold text-[#111A35] mt-1">{n.title}</div>
                  <p className="text-[11px] text-[#111A35]/75 mt-0.5 line-clamp-2">{n.message}</p>
                </div>
              ))}
              {notifications.length === 0 && (
                <div className="p-6 text-center text-xs text-[#111A35]/65">
                  All caught up. No alerts.
                </div>
              )}
            </div>

            <div className="px-4 py-2.5 bg-[#F5F3EA] border-t border-[#111A35] flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onNavigate('/notifications');
                  onClose();
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#345BFF] hover:text-[#111A35]"
              >
                <span>View all notifications</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
