import React, { useMemo, useState } from 'react';
import { Fingerprint, ShieldAlert, CheckCircle2, Search, Lock, ArrowRight } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard, StatCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';
import { DataTable, DataColumn } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { DocumentFingerprint } from '../types/verihire';
import { formatDateShort } from '../lib/crypto';

export const DuplicateDetectionPage: React.FC = () => {
  const { fingerprints, verificationReports, offerDocuments, navigate } = useVeriHire();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'flagged' | 'unique'>('all');

  const flaggedCount = fingerprints.filter((f) => f.isFlaggedDuplicate).length;
  const uniqueCount = fingerprints.filter((f) => !f.isFlaggedDuplicate).length;
  const reusedReports = verificationReports.filter((r) => r.duplicateMatchPercent >= 65);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fingerprints.filter((f) => {
      const matchFilter =
        filter === 'all' || (filter === 'flagged' ? f.isFlaggedDuplicate : !f.isFlaggedDuplicate);
      const matchQuery =
        !q ||
        (f.companyName || '').toLowerCase().includes(q) ||
        f.sha256Hash.toLowerCase().includes(q);
      return matchFilter && matchQuery;
    });
  }, [fingerprints, filter, search]);

  const columns: DataColumn<DocumentFingerprint>[] = [
    {
      key: 'company',
      header: 'Employer / Template',
      render: (fp) => (
        <div>
          <div className="font-bold text-[#111A35]">{fp.companyName || 'Fingerprinted Offer'}</div>
          <div className="font-mono text-[11px] text-[#111A35]/65 tabular-nums">
            SHA-256: {fp.sha256Hash.slice(0, 20)}...
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Integrity Status',
      render: (fp) => (
        <VerificationBadge
          status={fp.isFlaggedDuplicate ? 'flagged' : 'completed'}
          labelOverride={fp.isFlaggedDuplicate ? 'Duplicate Pattern' : 'Unique Fingerprint'}
        />
      ),
    },
    {
      key: 'count',
      header: 'Sightings',
      align: 'right',
      render: (fp) => (
        <span className="font-mono font-bold text-xs tabular-nums text-[#111A35]">{fp.submissionCount}x</span>
      ),
    },
    {
      key: 'lastSeen',
      header: 'Last Observed',
      align: 'right',
      render: (fp) => (
        <span className="font-mono text-xs text-[#111A35]/65 tabular-nums">{formatDateShort(fp.lastSeenAt)}</span>
      ),
    },
  ];

  return (
    <WorkspaceLayout
      title="Intelligent Duplicate Detection"
      subtitle="Cryptographic SHA-256 hashing and structural bigram similarity without exposing private candidate files."
      breadcrumb="Duplicate Detection"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Indexed Fingerprints"
            value={fingerprints.length}
            sublabel="Irreversible cryptographic hashes"
            icon={Fingerprint}
            tone="blue"
          />
          <StatCard
            label="Reused Templates"
            value={flaggedCount}
            sublabel=">= 65% similarity or exact hash"
            icon={ShieldAlert}
            tone="rose"
          />
          <StatCard
            label="Unique Originals"
            value={uniqueCount}
            sublabel="Single verified submission"
            icon={CheckCircle2}
            tone="emerald"
          />
          <StatCard
            label="Active Offer Alerts"
            value={reusedReports.length}
            sublabel="Reports with duplicate warnings"
            icon={Lock}
            tone="amber"
          />
        </div>

        {/* Privacy Notice */}
        <GlassCard tone="lavender" className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#345BFF] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#111A35]">Zero-PII Cross-Candidate Protection</div>
              <p className="text-xs text-[#111A35]/80 leading-relaxed">
                VeriHire compares normalized text signatures, offer reference hashes, and SHA-256 digests. Other candidates&apos; names, compensation numbers, and PDFs are never exposed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/verify/upload')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm vh-btn-primary text-xs font-bold whitespace-nowrap shrink-0"
          >
            <span>Check New Offer</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </GlassCard>

        {/* Active Duplicate Alerts in User Workspace */}
        {reusedReports.length > 0 && (
          <GlassCard className="p-6 space-y-4">
            <h2 className="text-base font-display font-extrabold text-[#111A35]">
              Offers Flagged for Template Reuse
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {reusedReports.map((rep) => {
                const offer = offerDocuments.find((o) => o.id === rep.offerId);
                return (
                  <div
                    key={rep.id}
                    className="p-4 rounded-sm bg-[#FFE4E8] border border-[#111A35] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-[#111A35]">
                          {offer?.companyName || 'Flagged Document'}
                        </div>
                        <div className="text-xs text-[#111A35]/75">{offer?.designation || offer?.fileName}</div>
                      </div>
                      <span className="font-mono text-sm font-extrabold text-[#D91E36] tabular-nums">
                        {rep.duplicateMatchPercent}% Match
                      </span>
                    </div>
                    <div className="space-y-1 text-xs text-[#111A35]/85">
                      {(rep.duplicateReasons || []).map((reason) => (
                        <div key={reason}>• {reason}</div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/verify/results/${rep.offerId}`)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#345BFF] hover:underline pt-1"
                    >
                      <span>Open Forensic Report</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        )}

        {/* Fingerprint Ledger */}
        <GlassCard className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-extrabold text-[#111A35]">Cryptographic Fingerprint Ledger</h2>
              <p className="text-xs text-[#111A35]/65">Inspect indexed offer hashes and submission frequency</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#111A35]/55 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by company or SHA-256..."
                  className="pl-8 pr-3 py-1.5 rounded-sm vh-input text-xs"
                />
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded-sm bg-[#F5F3EA] border border-[#111A35]">
                {(['all', 'flagged', 'unique'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`px-2.5 py-1 rounded-sm text-xs font-bold transition-colors capitalize ${
                      filter === tab ? 'bg-[#111A35] text-[#C5F36A]' : 'text-[#111A35]/70 hover:text-[#111A35]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Fingerprint}
              title="No matching fingerprints"
              description="Upload an offer document to generate its SHA-256 signature and check against known templates."
              actionLabel="Verify an Offer"
              onAction={() => navigate('/verify/upload')}
            />
          ) : (
            <DataTable columns={columns} rows={filtered} rowKey={(fp) => fp.sha256Hash} />
          )}
        </GlassCard>
      </div>
    </WorkspaceLayout>
  );
};
