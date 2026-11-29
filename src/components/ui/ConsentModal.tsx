import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { KeyRound, X, CheckCircle2, XCircle } from 'lucide-react';
import { ConsentRequest } from '../../types/verihire';

interface ConsentModalProps {
  request: ConsentRequest | null;
  onClose: () => void;
  onRespond: (
    requestId: string,
    status: 'approved' | 'rejected' | 'revoked',
    daysValid: number
  ) => Promise<void>;
}

export const ConsentModal: React.FC<ConsentModalProps> = ({ request, onClose, onRespond }) => {
  const [daysValid, setDaysValid] = useState(30);
  const [submitting, setSubmitting] = useState(false);

  const handleAction = async (status: 'approved' | 'rejected' | 'revoked') => {
    if (!request) return;
    setSubmitting(true);
    try {
      await onRespond(request.id, status, daysValid);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {request && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#111A35]/60 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md vh-surface-elevated rounded-md p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#111A35]">
                <span className="w-8 h-8 rounded-sm bg-[#DCD6FF] border border-[#111A35] flex items-center justify-center">
                  <KeyRound className="w-4 h-4 text-[#111A35]" />
                </span>
                <h2 className="text-base font-display font-bold text-[#111A35]">
                  Consent Permission Review
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1 text-[#111A35]/60 hover:text-[#111A35] rounded-sm"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#111A35]/70">Requester</span>
                <span className="text-[#111A35] font-semibold">
                  {request.requesterName || request.requesterUid}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#111A35]/70">Organization</span>
                <span className="text-[#111A35] font-medium">
                  {request.requesterCompany || 'Verified Employer'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#111A35]/70">Requested Scope</span>
                <span className="font-mono font-bold text-[#345BFF]">
                  {request.scope.replace(/_/g, ' ')}
                </span>
              </div>
            </div>

            {request.status === 'pending' && (
              <div className="space-y-1.5 text-xs">
                <label className="text-[#111A35] font-semibold block">Access Expiration Window</label>
                <select
                  value={daysValid}
                  onChange={(e) => setDaysValid(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-sm vh-input text-xs font-medium"
                >
                  <option value={7}>7 Days (Recommended for initial screen)</option>
                  <option value={30}>30 Days</option>
                  <option value={90}>90 Days</option>
                </select>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              {request.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleAction('rejected')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[#D91E36] hover:bg-[#fecdd3] text-xs font-semibold"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleAction('approved')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm vh-btn-primary text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve ({daysValid}d)
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleAction('revoked')}
                  className="px-4 py-2 rounded-sm bg-[#D91E36] border border-[#111A35] text-white text-xs font-semibold shadow-[2px_2px_0px_#111A35]"
                >
                  Revoke Access Now
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
