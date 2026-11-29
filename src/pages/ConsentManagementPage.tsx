import React, { useState } from 'react';
import { KeyRound, CheckCircle2, XCircle, ShieldOff } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';
import { DataTable, DataColumn } from '../components/ui/DataTable';
import { ConsentModal } from '../components/ui/ConsentModal';
import { AccessLog, ConsentRequest } from '../types/verihire';
import { formatDateShort } from '../lib/crypto';

export const ConsentManagementPage: React.FC = () => {
  const {
    consentRequests,
    accessLogs,
    respondToConsentRequest,
  } = useVeriHire();

  const [daysValid, setDaysValid] = useState<number>(30);
  const [modalRequest, setModalRequest] = useState<ConsentRequest | null>(null);

  const accessColumns: DataColumn<AccessLog>[] = [
    {
      key: 'actor',
      header: 'Actor',
      render: (log) => <span className="text-[#111A35] text-xs font-bold">{log.actorName || log.actorUid}</span>,
    },
    {
      key: 'resource',
      header: 'Resource',
      render: (log) => <span className="font-mono text-xs text-[#345BFF]">{log.resourceId}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => <span className="text-xs text-[#111A35]/80">{log.action}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      align: 'right',
      render: (log) => (
        <span className="font-mono text-xs tabular-nums text-[#111A35]/65">{formatDateShort(log.createdAt)}</span>
      ),
    },
  ];

  return (
    <WorkspaceLayout
      title="Consent Management"
      subtitle="Approve time-limited compensation sharing requests or revoke external HR access instantly."
      breadcrumb="Consent Controls"
    >
      <div className="space-y-6">
        <GlassCard className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
                <KeyRound className="w-4 h-4 text-[#345BFF]" />
                <span>Candidate-Controlled Sharing Permissions</span>
              </div>
              <p className="text-xs text-[#111A35]/70 mt-1">
                Approve time-limited compensation access or revoke existing permissions immediately.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#111A35]/70 font-medium">Default Expiry Window:</span>
              <select
                value={daysValid}
                onChange={(e) => setDaysValid(Number(e.target.value))}
                className="px-3 py-1.5 rounded-sm vh-input text-xs font-semibold"
              >
                <option value={7}>7 Days</option>
                <option value={30}>30 Days</option>
                <option value={90}>90 Days</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {consentRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-[#111A35]">
                      {req.requesterName || req.requesterUid}
                    </span>
                    <VerificationBadge status={req.status} />
                  </div>
                  <div className="text-xs text-[#111A35]/75">
                    {req.requesterCompany || 'Employer Workspace'} · Scope:{' '}
                    <span className="text-[#111A35] font-semibold">{req.scope.replace(/_/g, ' ')}</span> · Record{' '}
                    <span className="font-mono text-[#345BFF]">{req.recordId}</span>
                  </div>
                  {req.expiresAt && (
                    <div className="text-[11px] font-mono text-[#111A35]/65">
                      Expires: {formatDateShort(req.expiresAt)}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalRequest(req)}
                    className="px-3 py-1.5 rounded-sm vh-btn-secondary text-xs font-bold"
                  >
                    Inspect
                  </button>
                  {req.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void respondToConsentRequest(req.id, 'approved', daysValid)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-[#111A35] text-xs font-bold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve ({daysValid}d)
                      </button>
                      <button
                        type="button"
                        onClick={() => void respondToConsentRequest(req.id, 'rejected', daysValid)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[#D91E36] text-xs font-bold"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                  {req.status === 'approved' && (
                    <button
                      type="button"
                      onClick={() => void respondToConsentRequest(req.id, 'revoked', daysValid)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[#D91E36] text-xs font-bold"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      Revoke Access
                    </button>
                  )}
                </div>
              </div>
            ))}
            {consentRequests.length === 0 && (
              <div className="py-6 text-center text-xs text-[#111A35]/65">
                No consent requests pending or active.
              </div>
            )}
          </div>
        </GlassCard>

        <GlassCard className="p-6 space-y-4">
          <h2 className="text-base font-display font-extrabold text-[#111A35]">Consent & Access Audit Trail</h2>
          <DataTable
            columns={accessColumns}
            rows={accessLogs}
            rowKey={(log) => log.id}
            emptyMessage="No access events recorded yet."
          />
        </GlassCard>
      </div>

      <ConsentModal
        request={modalRequest}
        onClose={() => setModalRequest(null)}
        onRespond={async (id, status, days) => {
          await respondToConsentRequest(id, status, days);
        }}
      />
    </WorkspaceLayout>
  );
};
