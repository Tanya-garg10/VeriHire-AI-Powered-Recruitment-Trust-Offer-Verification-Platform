import React, { useMemo, useState } from 'react';
import { History, ShieldCheck, KeyRound, Search } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard, StatCard } from '../components/ui/GlassCard';
import { ActivityTimeline } from '../components/ui/ActivityTimeline';
import { DataTable, DataColumn } from '../components/ui/DataTable';
import { AccessLog } from '../types/verihire';
import { formatDateShort } from '../lib/crypto';

export const ActivityHistoryPage: React.FC = () => {
  const { auditLogs, accessLogs } = useVeriHire();
  const [search, setSearch] = useState('');

  const filteredAudit = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (a) => a.summary.toLowerCase().includes(q) || a.eventType.toLowerCase().includes(q)
    );
  }, [auditLogs, search]);

  const accessColumns: DataColumn<AccessLog>[] = [
    {
      key: 'actor',
      header: 'Authorized Actor',
      render: (row) => (
        <div>
          <div className="font-bold text-[#111A35]">{row.actorName || row.actorUid}</div>
          <div className="font-mono text-[11px] text-[#111A35]/65">{row.resourceType.replace(/_/g, ' ')}</div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => <span className="text-xs text-[#111A35]">{row.action}</span>,
    },
    {
      key: 'time',
      header: 'Timestamp',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-xs text-[#111A35]/65 tabular-nums">{formatDateShort(row.createdAt)}</span>
      ),
    },
  ];

  return (
    <WorkspaceLayout
      title="Activity & Audit History"
      subtitle="Immutable trail of document verifications, consent approvals, and data access events."
      breadcrumb="Activity History"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Audit Events"
            value={auditLogs.length}
            sublabel="Verification & security actions"
            icon={History}
            tone="blue"
          />
          <StatCard
            label="Data Access Logs"
            value={accessLogs.length}
            sublabel="Consented HR & QR inspections"
            icon={KeyRound}
            tone="cyan"
          />
          <StatCard
            label="Audit Integrity"
            value="Active"
            sublabel="Timestamped workspace ledger"
            icon={ShieldCheck}
            tone="emerald"
          />
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <GlassCard className="lg:col-span-6 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-display font-extrabold text-[#111A35]">Workspace Timeline</h2>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#111A35]/55 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter timeline..."
                  className="pl-8 pr-3 py-1.5 rounded-sm vh-input text-xs"
                />
              </div>
            </div>
            <div className="max-h-[460px] overflow-y-auto pr-1">
              <ActivityTimeline logs={filteredAudit} />
            </div>
          </GlassCard>

          <GlassCard className="lg:col-span-6 p-6 space-y-4">
            <div>
              <h2 className="text-base font-display font-extrabold text-[#111A35]">Consent & Access Log</h2>
              <p className="text-xs text-[#111A35]/65">Every authorized view of your compensation or verification records</p>
            </div>
            <DataTable
              columns={accessColumns}
              rows={accessLogs}
              rowKey={(row) => row.id}
              emptyMessage="No external access events recorded yet."
            />
          </GlassCard>
        </div>
      </div>
    </WorkspaceLayout>
  );
};
