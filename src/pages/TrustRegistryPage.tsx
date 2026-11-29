import React, { useMemo, useState } from 'react';
import { Search, Scale, FileCheck2 } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { VeriHireLogo } from '../components/VeriHireLogo';
import { formatDateShort } from '../lib/crypto';

export const TrustRegistryPage: React.FC = () => {
  const { mode, trustRegistry, navigate } = useVeriHire();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'confirmed_fraud' | 'under_investigation' | 'resolved'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trustRegistry.filter((entry) => {
      const matchesStatus = statusFilter === 'all' || entry.reviewStatus === statusFilter;
      const matchesQuery =
        !q ||
        entry.entityName.toLowerCase().includes(q) ||
        (entry.domain || '').toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [trustRegistry, search, statusFilter]);

  const content = (
    <div className="space-y-6">
      <GlassCard tone="lavender" className="p-4 flex items-start gap-3 text-xs text-[#111A35]">
        <Scale className="w-4 h-4 text-[#345BFF] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-[#111A35]">Due-Process Governance: </span>
          VeriHire never blacklists companies or recruiters automatically based on AI risk scores. Entries below reflect human-reviewed investigations, verified corporate filings, and open appeal pathways.
        </div>
      </GlassCard>

      <GlassCard className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#111A35]/55 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, domain, or registry ID..."
              className="w-full pl-9 pr-3 py-2 rounded-sm vh-input text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-0.5 bg-[#F5F3EA] rounded-sm border border-[#111A35]">
            {(['all', 'verified', 'confirmed_fraud', 'under_investigation', 'resolved'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-2.5 py-1 rounded-sm text-xs font-bold transition-colors whitespace-nowrap ${
                  statusFilter === tab ? 'bg-[#111A35] text-[#C5F36A]' : 'text-[#111A35]/70 hover:text-[#111A35]'
                }`}
              >
                {tab === 'all' ? 'All Records' : tab.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {filtered.map((entry) => (
            <div key={entry.id} className="p-5 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#111A35]/70">
                    <span className="font-mono font-bold text-[#345BFF]">{entry.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize font-medium">{entry.entityType.replace(/_/g, ' ')}</span>
                    {entry.domain && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{entry.domain}</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-base font-display font-extrabold text-[#111A35] mt-1">{entry.entityName}</h2>
                </div>
                <VerificationBadge status={entry.reviewStatus} />
              </div>

              <p className="text-xs text-[#111A35]/80 leading-relaxed">{entry.decisionSummary}</p>

              <div className="pt-2 border-t border-[#111A35]/15 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#111A35]/70">
                <div className="flex items-center gap-2 font-mono">
                  <FileCheck2 className="w-3.5 h-3.5 text-[#345BFF]" />
                  <span>Evidence Refs: {entry.evidenceRefs.join(', ')}</span>
                </div>
                <span className="font-mono">Updated {formatDateShort(entry.updatedAt)}</span>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <EmptyState
              icon={Scale}
              title="No matching registry entries"
              description="Try clearing your search query or switching status filter tabs."
            />
          )}
        </div>
      </GlassCard>
    </div>
  );

  if (mode === 'unauthenticated') {
    return (
      <div className="min-h-screen bg-[#F5F3EA] text-[#111A35] vh-swiss-grid">
        <header className="border-b border-[#111A35] bg-[#F5F3EA]/95 backdrop-blur-sm">
          <div className="px-6 py-4 flex items-center justify-between max-w-7xl mx-auto">
            <button type="button" onClick={() => navigate('/')}>
              <VeriHireLogo size="md" variant="dark" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="px-4 py-2 rounded-sm vh-btn-primary text-xs font-bold"
            >
              Sign In / Sandbox
            </button>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-6 py-10 space-y-6">
          <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#111A35]">VeriHire Trust Registry</h1>
          {content}
        </main>
      </div>
    );
  }

  return (
    <WorkspaceLayout
      title="Evidence-Backed Trust Registry"
      subtitle="Human-reviewed determinations on verified employers, impersonated domains, and confirmed fraud schemes."
      breadcrumb="Trust Registry"
    >
      {content}
    </WorkspaceLayout>
  );
};
