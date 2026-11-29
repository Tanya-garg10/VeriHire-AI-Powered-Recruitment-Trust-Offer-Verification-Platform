import React, { useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { Shield, CheckCircle2, XCircle, Scale } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard, StatCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';

export const AdminDashboard: React.FC = () => {
  const {
    companies,
    companyVerifications,
    offerDocuments,
    verificationReports,
    fingerprints,
    fraudReports,
    trustRegistry,
    reviewCompanyVerification,
    updateFraudReportStatus,
    publishTrustRegistryEntry,
  } = useVeriHire();

  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [fraudNotes, setFraudNotes] = useState<Record<string, string>>({});

  const [entityName, setEntityName] = useState('');
  const [entityType, setEntityType] = useState<'company' | 'recruiter_domain' | 'offer_template'>('company');
  const [domain, setDomain] = useState('');
  const [reviewStatus, setReviewStatus] = useState<'verified' | 'under_investigation' | 'confirmed_fraud' | 'resolved'>('verified');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [decisionSummary, setDecisionSummary] = useState('');
  const [publishedMsg, setPublishedMsg] = useState<string | null>(null);

  const duplicateAlerts = fingerprints.filter((f) => f.isFlaggedDuplicate).length;
  const pendingVerifications = companyVerifications.filter((v) => v.status === 'pending' || v.status === 'under_review');
  const confirmedFraudCount = fraudReports.filter((r) => r.status === 'confirmed_fraud').length;

  const pieData = [
    { name: 'Low Risk', value: verificationReports.filter((r) => r.riskClassification === 'low_risk').length, color: '#345BFF' },
    { name: 'Moderate / Elevated', value: verificationReports.filter((r) => r.riskClassification === 'moderate_risk' || r.riskClassification === 'elevated_risk').length, color: '#D97706' },
    { name: 'High Risk', value: verificationReports.filter((r) => r.riskClassification === 'high_risk').length, color: '#D91E36' },
  ].filter((d) => d.value > 0);

  const handlePublishRegistry = async (e: React.FormEvent) => {
    e.preventDefault();
    await publishTrustRegistryEntry({
      entityName,
      entityType,
      domain,
      reviewStatus,
      evidenceRefs: evidenceRef ? [evidenceRef] : ['HUMAN-REVIEW'],
      decisionSummary,
    });
    setPublishedMsg(`Published human-reviewed Trust Registry decision for ${entityName}.`);
    setEntityName('');
    setDomain('');
    setEvidenceRef('');
    setDecisionSummary('');
  };

  return (
    <WorkspaceLayout
      title="Trust Operations & Admin Console"
      subtitle="Review corporate verification filings, adjudicate fraud reports, and publish human-reviewed Trust Registry entries."
      breadcrumb="Admin Dashboard"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          <StatCard label="Companies" value={companies.length} />
          <StatCard label="Documents" value={offerDocuments.length} />
          <StatCard label="Reports Run" value={verificationReports.length} />
          <StatCard label="Duplicate Alerts" value={duplicateAlerts} tone="amber" />
          <StatCard label="Pending Reviews" value={pendingVerifications.length} tone="blue" />
          <StatCard label="Fraud Cases" value={fraudReports.length} tone="rose" />
          <StatCard label="Confirmed Fraud" value={confirmedFraudCount} tone="rose" />
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <GlassCard className="lg:col-span-8 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-display font-extrabold text-[#111A35]">
                  Company Verification Approval Queue
                </h2>
                <p className="text-xs text-[#111A35]/65">Only authorized platform admins can approve corporate badges</p>
              </div>
              <Shield className="w-5 h-5 text-[#345BFF]" />
            </div>

            <div className="space-y-4">
              {companyVerifications.map((ver) => (
                <div key={ver.id} className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#111A35]">{ver.legalName}</div>
                      <div className="text-xs text-[#111A35]/65 font-mono">{ver.registrationId || 'No registration ID'}</div>
                    </div>
                    <VerificationBadge status={ver.status} />
                  </div>
                  <p className="text-xs text-[#111A35]/75">{ver.supportingDocSummary}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={reviewNotes[ver.id] ?? ver.reviewerNotes ?? ''}
                      onChange={(e) => setReviewNotes((prev) => ({ ...prev, [ver.id]: e.target.value }))}
                      placeholder="Reviewer notes..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-sm vh-input text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void reviewCompanyVerification(ver.id, ver.companyId, 'verified', reviewNotes[ver.id] || 'Verified by Trust Admin')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-[#111A35] text-xs font-bold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => void reviewCompanyVerification(ver.id, ver.companyId, 'rejected', reviewNotes[ver.id] || 'Insufficient proof')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[#D91E36] text-xs font-bold"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>

          <GlassCard className="lg:col-span-4 p-6 space-y-4">
            <h2 className="text-base font-display font-extrabold text-[#111A35]">Risk Distribution</h2>
            {pieData.length > 0 ? (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3}>
                      {pieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="#111A35" strokeWidth={1} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#111A35',
                        borderRadius: '4px',
                        color: '#111A35',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-56 flex items-center justify-center text-xs text-[#111A35]/65">No verification reports yet.</div>
            )}
            <div className="space-y-1.5 text-xs">
              {pieData.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-[#111A35]/75">
                  <span className="font-medium">{d.name}</span>
                  <span className="font-mono font-bold text-[#111A35] tabular-nums">{d.value}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <GlassCard className="lg:col-span-7 p-6 space-y-4">
            <h2 className="text-base font-display font-extrabold text-[#111A35]">Fraud Investigation Queue</h2>
            <div className="space-y-4">
              {fraudReports.map((rep) => (
                <div key={rep.id} className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#345BFF]">
                      {rep.id} · {rep.category.replace(/_/g, ' ')}
                    </span>
                    <VerificationBadge status={rep.status} />
                  </div>
                  <div className="text-sm font-bold text-[#111A35]">{rep.targetName}</div>
                  <p className="text-xs text-[#111A35]/75">{rep.description}</p>
                  {rep.appealStatement && (
                    <div className="text-xs text-[#92400E] bg-[#FEF3C7] p-2.5 rounded-sm border border-[#111A35]">
                      Appeal: {rep.appealStatement}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <input
                      type="text"
                      value={fraudNotes[rep.id] ?? rep.resolutionNotes ?? ''}
                      onChange={(e) => setFraudNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                      placeholder="Investigation notes..."
                      className="flex-1 min-w-[180px] px-3 py-1.5 rounded-sm vh-input text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void updateFraudReportStatus(rep.id, 'under_investigation', fraudNotes[rep.id] || 'Active investigation')}
                      className="px-2.5 py-1.5 rounded-sm bg-[#FEF3C7] border border-[#111A35] text-[#92400E] text-xs font-bold"
                    >
                      Investigate
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateFraudReportStatus(rep.id, 'confirmed_fraud', fraudNotes[rep.id] || 'Confirmed via corroborated evidence')}
                      className="px-2.5 py-1.5 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[#D91E36] text-xs font-bold"
                    >
                      Confirm Fraud
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateFraudReportStatus(rep.id, 'resolved', fraudNotes[rep.id] || 'Resolved after review')}
                      className="px-2.5 py-1.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-[#111A35] text-xs font-bold"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>

          <GlassCard tone="lavender" className="lg:col-span-5 p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
              <Scale className="w-4 h-4 text-[#345BFF]" />
              <span>Publish Human-Reviewed Trust Registry Decision</span>
            </div>
            <p className="text-xs text-[#111A35]/80">
              AI predictions never auto-blacklist entities. Record corroborated human decisions here ({trustRegistry.length} active entries).
            </p>
            <form onSubmit={(e) => void handlePublishRegistry(e)} className="space-y-3">
              <input
                type="text"
                value={entityName}
                onChange={(e) => setEntityName(e.target.value)}
                placeholder="Entity / Organization Name"
                required
                className="w-full px-3 py-2 rounded-sm vh-input text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value as 'company' | 'recruiter_domain' | 'offer_template')}
                  className="px-3 py-2 rounded-sm vh-input text-xs font-medium"
                >
                  <option value="company">Company</option>
                  <option value="recruiter_domain">Recruiter Domain</option>
                  <option value="offer_template">Offer Template</option>
                </select>
                <select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value as 'verified' | 'under_investigation' | 'confirmed_fraud' | 'resolved')}
                  className="px-3 py-2 rounded-sm vh-input text-xs font-medium"
                >
                  <option value="verified">Verified</option>
                  <option value="under_investigation">Under Investigation</option>
                  <option value="confirmed_fraud">Confirmed Fraud</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="Domain (e.g. meridiancloud.io)"
                className="w-full px-3 py-2 rounded-sm vh-input text-xs"
              />
              <input
                type="text"
                value={evidenceRef}
                onChange={(e) => setEvidenceRef(e.target.value)}
                placeholder="Evidence / Report ID (e.g. FR-2026-8419)"
                className="w-full px-3 py-2 rounded-sm vh-input text-xs"
              />
              <textarea
                rows={3}
                value={decisionSummary}
                onChange={(e) => setDecisionSummary(e.target.value)}
                placeholder="Human review findings and evidence summary..."
                required
                className="w-full px-3 py-2 rounded-sm vh-input text-xs"
              />
              <button
                type="submit"
                className="w-full px-4 py-2.5 rounded-sm vh-btn-primary text-xs font-bold"
              >
                Publish Decision
              </button>
              {publishedMsg && (
                <div className="p-2.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-xs font-semibold text-[#111A35]">
                  {publishedMsg}
                </div>
              )}
            </form>
          </GlassCard>
        </div>
      </div>
    </WorkspaceLayout>
  );
};
