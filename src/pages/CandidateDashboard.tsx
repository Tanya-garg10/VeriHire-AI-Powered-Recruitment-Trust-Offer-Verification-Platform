import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  FileCheck2,
  ShieldCheck,
  Clock,
  KeyRound,
  Plus,
  Search,
  Sparkles,
  Wallet,
  ArrowRight,
  ShieldAlert,
  Fingerprint,
} from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard, StatCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';
import { DataTable, DataColumn } from '../components/ui/DataTable';
import { ActivityTimeline } from '../components/ui/ActivityTimeline';
import { ConsentModal } from '../components/ui/ConsentModal';
import { EmptyState } from '../components/ui/EmptyState';
import { ConsentRequest, OfferDocument } from '../types/verihire';
import { formatCurrency } from '../lib/crypto';

export const CandidateDashboard: React.FC = () => {
  const {
    mode,
    currentUser,
    offerDocuments,
    verificationReports,
    compensationRecords,
    consentRequests,
    auditLogs,
    navigate,
    seedDemoScenariosToLive,
    respondToConsentRequest,
  } = useVeriHire();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'needs_review' | 'flagged'>('all');
  const [seeding, setSeeding] = useState(false);
  const [activeConsentReq, setActiveConsentReq] = useState<ConsentRequest | null>(null);

  const firstName = useMemo(() => {
    const clean = (currentUser?.displayName || 'Candidate').replace(/\s*\(Demo\)\s*/i, '').trim();
    return clean.split(' ')[0] || 'Candidate';
  }, [currentUser]);

  const verifiedCount = offerDocuments.filter((o) => o.status === 'completed').length;
  const underReviewCount = offerDocuments.filter((o) => o.status === 'needs_review' || o.status === 'flagged').length;
  const activeSharingCount = consentRequests.filter((c) => c.status === 'pending' || c.status === 'approved').length;
  const pendingConsentRequests = consentRequests.filter((c) => c.status === 'pending');

  const filteredOffers = useMemo(() => {
    return offerDocuments.filter((o) => {
      const matchesFilter = statusFilter === 'all' || o.status === statusFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        o.fileName.toLowerCase().includes(q) ||
        (o.companyName || '').toLowerCase().includes(q) ||
        (o.designation || '').toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [offerDocuments, statusFilter, query]);

  const chartData = useMemo(() => {
    return offerDocuments.map((o) => {
      const rep = verificationReports.find((r) => r.offerId === o.id);
      return {
        name: (o.companyName || o.fileName).split(' ').slice(0, 2).join(' '),
        trustScore: rep?.trustScore ?? 0,
        riskScore: rep?.riskScore ?? 0,
      };
    });
  }, [offerDocuments, verificationReports]);

  const flaggedCount = offerDocuments.filter((o) => o.status === 'flagged').length;
  const duplicateCount = verificationReports.filter((r) => r.duplicateMatchPercent >= 65).length;

  const handleSeedLive = async () => {
    setSeeding(true);
    try {
      await seedDemoScenariosToLive();
    } finally {
      setSeeding(false);
    }
  };

  const offerColumns: DataColumn<OfferDocument>[] = [
    {
      key: 'company',
      header: 'Employer & Role',
      render: (offer) => (
        <div>
          <div className="font-bold text-[#111A35]">{offer.companyName || offer.fileName}</div>
          <div className="text-xs text-[#111A35]/65">{offer.designation || 'Unspecified Role'}</div>
        </div>
      ),
    },
    {
      key: 'hash',
      header: 'SHA-256 Digest',
      render: (offer) => (
        <span className="font-mono text-xs text-[#111A35]/70 tabular-nums">
          {offer.sha256Hash.slice(0, 14)}...
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (offer) => <VerificationBadge status={offer.status} />,
    },
    {
      key: 'trustScore',
      header: 'Trust Score',
      align: 'right',
      render: (offer) => {
        const rep = verificationReports.find((r) => r.offerId === offer.id);
        return (
          <span className="font-mono font-bold text-xs tabular-nums text-[#345BFF]">
            {rep ? `${rep.trustScore}/100` : '—'}
          </span>
        );
      },
    },
    {
      key: 'action',
      header: 'Report',
      align: 'right',
      render: (offer) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/verify/results/${offer.id}`);
          }}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#345BFF] hover:text-[#111A35]"
        >
          <span>Inspect</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <WorkspaceLayout
      title={`Welcome back, ${firstName}`}
      subtitle="Verify employment offers, monitor duplicate fingerprints, and control private compensation consent."
      breadcrumb="Overview"
      headerAction={
        <button
          type="button"
          onClick={() => navigate('/verify/upload')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-sm vh-btn-primary text-xs sm:text-sm font-bold whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Verify New Offer</span>
        </button>
      }
    >
      <div className="space-y-6">
        {mode === 'live' && offerDocuments.length === 0 && (
          <GlassCard tone="lavender" className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#111A35]">Your Live Workspace is Ready</div>
              <p className="text-xs text-[#111A35]/80">
                Upload an offer letter to run Gemini forensic verification, or load the 3 synthetic sample offers into your live Firestore workspace.
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedLive()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm vh-btn-primary disabled:opacity-50 text-xs font-bold whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{seeding ? 'Loading Scenarios...' : 'Load Demo Scenarios'}</span>
            </button>
          </GlassCard>
        )}

        {/* 4 Core StatCards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Offers"
            value={offerDocuments.length}
            sublabel="SHA-256 fingerprinted"
            icon={FileCheck2}
            tone="blue"
            onClick={() => navigate('/verify/results')}
          />
          <StatCard
            label="Verified Offers"
            value={verifiedCount}
            sublabel="Low risk / consistent"
            icon={ShieldCheck}
            tone="emerald"
            onClick={() => navigate('/verify/results')}
          />
          <StatCard
            label="Under Review"
            value={underReviewCount}
            sublabel="Anomalies or duplicates"
            icon={Clock}
            tone="amber"
            onClick={() => navigate('/duplicates')}
          />
          <StatCard
            label="Active Sharing"
            value={activeSharingCount}
            sublabel={`${pendingConsentRequests.length} awaiting decision`}
            icon={KeyRound}
            tone="cyan"
            onClick={() => navigate('/consent')}
          />
        </div>

        {/* Main Intelligence Row: Recent Offers Table + Compensation Vault Preview */}
        <div className="grid lg:grid-cols-12 gap-6">
          <GlassCard className="lg:col-span-8 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-display font-extrabold text-[#111A35]">
                  Recent Offer Verifications
                </h2>
                <p className="text-xs text-[#111A35]/65">
                  Click any row to inspect AI forensics and trust factor breakdowns
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#111A35]/55 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter offers..."
                    className="pl-8 pr-3 py-1.5 rounded-sm vh-input text-xs"
                  />
                </div>
                <div className="flex items-center gap-1 p-0.5 bg-[#F5F3EA] rounded-sm border border-[#111A35]">
                  {(['all', 'completed', 'needs_review', 'flagged'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setStatusFilter(f)}
                      className={`px-2 py-1 rounded-sm text-[11px] font-bold transition-colors whitespace-nowrap ${
                        statusFilter === f
                          ? 'bg-[#111A35] text-[#C5F36A]'
                          : 'text-[#111A35]/70 hover:text-[#111A35]'
                      }`}
                    >
                      {f === 'all' ? 'All' : f.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredOffers.length === 0 ? (
              <EmptyState
                icon={FileCheck2}
                title="No matching offers"
                description="Upload an offer letter to run AI structural verification and SHA-256 duplicate fingerprinting."
                actionLabel="Verify New Offer"
                onAction={() => navigate('/verify/upload')}
              />
            ) : (
              <DataTable
                columns={offerColumns}
                rows={filteredOffers}
                rowKey={(o) => o.id}
                onRowClick={(o) => navigate(`/verify/results/${o.id}`)}
              />
            )}
          </GlassCard>

          {/* Right Column: Compensation Vault Preview + AI Security Insights */}
          <div className="lg:col-span-4 space-y-6">
            <GlassCard tone="lavender" className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#111A35]" />
                  <h2 className="text-sm font-display font-extrabold text-[#111A35]">
                    Compensation Vault
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/compensation')}
                  className="text-xs font-bold text-[#345BFF] hover:underline"
                >
                  Manage →
                </button>
              </div>

              {compensationRecords.length > 0 ? (
                <div className="space-y-3">
                  {compensationRecords.slice(0, 2).map((rec) => (
                    <div
                      key={rec.id}
                      className="p-3.5 rounded-sm bg-[#FFFFFF] border border-[#111A35] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#111A35] truncate">
                          {rec.companyName}
                        </span>
                        <span className="font-mono text-xs font-extrabold text-[#345BFF] tabular-nums">
                          {formatCurrency(rec.annualCTC, rec.currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#111A35]/70">
                        <span className="truncate">{rec.designation}</span>
                        <span className="font-mono">{rec.consentedHrUids.length} HR access</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-[#111A35]/75 py-3">
                  No private compensation records stored yet. Save from any analyzed offer.
                </div>
              )}
            </GlassCard>

            <GlassCard className="p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#345BFF]" />
                <h2 className="text-sm font-display font-extrabold text-[#111A35]">
                  AI Security Insights
                </h2>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-sm bg-[#F5F3EA] border border-[#111A35] flex items-center justify-between">
                  <span className="font-medium text-[#111A35] flex items-center gap-2">
                    <Fingerprint className="w-3.5 h-3.5 text-[#345BFF]" />
                    Duplicate template alerts
                  </span>
                  <span className="font-mono font-bold text-[#111A35]">{duplicateCount}</span>
                </div>
                <div className="p-3 rounded-sm bg-[#FFE4E8] border border-[#111A35] flex items-center justify-between">
                  <span className="font-medium text-[#111A35] flex items-center gap-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#D91E36]" />
                    High-risk flagged offers
                  </span>
                  <span className="font-mono font-bold text-[#D91E36]">{flaggedCount}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/compare')}
                className="w-full py-2.5 rounded-sm vh-btn-secondary text-xs font-bold"
              >
                Compare Offer Breakdowns Side-by-Side
              </button>
            </GlassCard>
          </div>
        </div>

        {/* Pending Consent Requests + Chart + Activity Timeline */}
        <div className="grid lg:grid-cols-12 gap-6">
          <GlassCard className="lg:col-span-5 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-extrabold text-[#111A35]">
                Pending Consent Requests
              </h2>
              <span className="px-2 py-0.5 rounded-sm bg-[#C5F36A] border border-[#111A35] font-mono text-[11px] font-bold text-[#111A35] tabular-nums">
                {pendingConsentRequests.length} pending
              </span>
            </div>

            {pendingConsentRequests.length > 0 ? (
              <div className="space-y-3">
                {pendingConsentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#111A35] truncate">
                        {req.requesterName || req.requesterUid}
                      </div>
                      <div className="text-[11px] text-[#111A35]/70 truncate">
                        {req.requesterCompany || 'Verified Employer'} · {req.scope.replace(/_/g, ' ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveConsentReq(req)}
                      className="px-3 py-1.5 rounded-sm vh-btn-primary text-xs font-bold shrink-0"
                    >
                      Review
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[#111A35]/65">
                No pending HR compensation access requests.
              </div>
            )}

            <div className="pt-3 border-t border-[#111A35]/20">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#111A35]/70 mb-3">
                Trust vs. AI Risk Index
              </div>
              {chartData.length > 0 ? (
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,26,53,0.12)" />
                      <XAxis dataKey="name" stroke="#111A35" fontSize={11} />
                      <YAxis stroke="#111A35" fontSize={11} domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#111A35',
                          borderRadius: '4px',
                          color: '#111A35',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="trustScore" name="Trust Score" fill="#345BFF" radius={[2, 2, 0, 0]} />
                      <Bar dataKey="riskScore" name="AI Risk Index" fill="#D91E36" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-32 flex items-center justify-center text-xs text-[#111A35]/65">
                  Analyze an offer to plot trust metrics.
                </div>
              )}
            </div>
          </GlassCard>

          <GlassCard className="lg:col-span-7 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-extrabold text-[#111A35]">
                Verification Activity Timeline
              </h2>
              <button
                type="button"
                onClick={() => navigate('/activity')}
                className="text-xs font-bold text-[#345BFF] hover:underline"
              >
                Full History →
              </button>
            </div>
            <ActivityTimeline logs={auditLogs} limit={6} />
          </GlassCard>
        </div>
      </div>

      <ConsentModal
        request={activeConsentReq}
        onClose={() => setActiveConsentReq(null)}
        onRespond={async (id, status, days) => {
          await respondToConsentRequest(id, status, days);
        }}
      />
    </WorkspaceLayout>
  );
};
