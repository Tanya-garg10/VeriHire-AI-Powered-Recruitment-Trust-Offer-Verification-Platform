import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { CheckCircle2, XCircle, ShieldCheck, KeyRound, MailCheck, Building2, AlertOctagon } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard, StatCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';
import { formatCurrency, formatDateShort } from '../lib/crypto';

export const HrDashboard: React.FC = () => {
  const {
    currentUser,
    companies,
    hrProfiles,
    offerDocuments,
    verificationReports,
    compensationRecords,
    consentRequests,
    fraudReports,
    confirmOfferByHr,
    createConsentRequest,
    navigate,
  } = useVeriHire();

  const [domainEmail, setDomainEmail] = useState(currentUser?.email || 'priya.nair@meridiancloud.io');
  const [companyDomain, setCompanyDomain] = useState('meridiancloud.io');
  const [domainResult, setDomainResult] = useState<{
    domainCheckPassed: boolean;
    mxRecordsFound: boolean;
    isConsumerDomain: boolean;
    matchesExpectedCompany: boolean;
    distinctionNotice: string;
  } | null>(null);
  const [checkingDomain, setCheckingDomain] = useState(false);

  const [reqCandidateUid, setReqCandidateUid] = useState('demo-candidate-aarav');
  const [reqRecordId, setReqRecordId] = useState(compensationRecords[0]?.id || 'comp-rec-meridian');
  const [reqScope, setReqScope] = useState<'compensation_summary' | 'full_breakdown'>('compensation_summary');
  const [reqFeedback, setReqFeedback] = useState<string | null>(null);

  const myHrProfile = hrProfiles.find((h) => h.uid === currentUser?.uid) || hrProfiles[0];
  const myCompany = companies.find((c) => c.id === (currentUser?.companyId || myHrProfile?.companyId)) || companies[0];

  const authorizedOffers = offerDocuments.filter(
    (o) => o.sharedWithUids.includes(currentUser?.uid || '') || o.companyName === myCompany?.legalName
  );
  const authorizedComp = compensationRecords.filter((c) =>
    c.consentedHrUids.includes(currentUser?.uid || '')
  );

  const analyticsData = [
    { month: 'Aug', verified: 1, consented: 1 },
    { month: 'Sep', verified: 2, consented: 1 },
    { month: 'Oct', verified: 2, consented: 2 },
    { month: 'Nov', verified: Math.max(1, authorizedOffers.length), consented: authorizedComp.length },
  ];

  const handleDomainCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingDomain(true);
    try {
      const res = await fetch('/api/recruiter-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: domainEmail, companyDomain }),
      });
      const data = await res.json();
      if (res.ok) setDomainResult(data);
    } finally {
      setCheckingDomain(false);
    }
  };

  const handleRequestConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    await createConsentRequest({
      candidateUid: reqCandidateUid,
      recordId: reqRecordId,
      scope: reqScope,
      daysValid: 30,
    });
    setReqFeedback('Consent request sent to candidate. Compensation remains hidden until approved.');
  };

  return (
    <WorkspaceLayout
      title="HR & Recruiter Workspace"
      subtitle="Verify corporate mail domains, confirm genuine company offers, and request consented compensation verification."
      breadcrumb="HR Dashboard"
    >
      <div className="space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <GlassCard className="p-5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase text-[#111A35]/70">
              <span>Company Status</span>
              <Building2 className="w-4 h-4 text-[#345BFF]" />
            </div>
            <div>
              <VerificationBadge status={myCompany?.verificationStatus || 'pending'} />
              <div className="text-[11px] font-semibold text-[#111A35]/75 mt-1.5 truncate">
                {myCompany?.legalName || 'Unassigned'}
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase text-[#111A35]/70">
              <span>HR Identity</span>
              <ShieldCheck className="w-4 h-4 text-[#345BFF]" />
            </div>
            <div>
              <VerificationBadge status={myHrProfile?.identityVerificationStatus || 'pending'} />
              <div className="text-[11px] text-[#111A35]/70 mt-1.5">Admin-approved credential</div>
            </div>
          </GlassCard>

          <StatCard
            label="Consented Comp"
            value={authorizedComp.length}
            sublabel="Explicit candidate grants"
            icon={KeyRound}
            tone="cyan"
          />
          <StatCard
            label="Active Fraud Alerts"
            value={fraudReports.length}
            sublabel="Ecosystem safety reports"
            icon={AlertOctagon}
            tone="rose"
          />
        </div>

        {/* Domain Check + Analytics */}
        <div className="grid lg:grid-cols-12 gap-6">
          <GlassCard className="lg:col-span-6 p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
              <MailCheck className="w-4 h-4 text-[#345BFF]" />
              <span>Recruiter Identity & Corporate Domain Check</span>
            </div>
            <p className="text-xs text-[#111A35]/75 leading-relaxed">
              Validate corporate email alignment and DNS MX records. Domain checks confirm mail infrastructure only and are clearly separated from company-admin identity approval.
            </p>
            <form onSubmit={(e) => void handleDomainCheck(e)} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  value={domainEmail}
                  onChange={(e) => setDomainEmail(e.target.value)}
                  placeholder="HR corporate email"
                  required
                  className="px-3 py-2 rounded-sm vh-input text-xs"
                />
                <input
                  type="text"
                  value={companyDomain}
                  onChange={(e) => setCompanyDomain(e.target.value)}
                  placeholder="Expected domain (e.g. meridiancloud.io)"
                  className="px-3 py-2 rounded-sm vh-input text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={checkingDomain}
                className="px-4 py-2 rounded-sm vh-btn-primary disabled:opacity-50 text-xs font-bold"
              >
                {checkingDomain ? 'Running DNS MX Check...' : 'Run Domain & MX Check'}
              </button>
            </form>

            {domainResult && (
              <div className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#111A35] font-bold">Domain Alignment & MX</span>
                  <VerificationBadge status={domainResult.domainCheckPassed ? 'verified' : 'flagged'} />
                </div>
                <div className="text-[#111A35]/80 font-mono">
                  MX Records: {domainResult.mxRecordsFound ? 'Found' : 'Not found'} · Consumer Webmail: {domainResult.isConsumerDomain ? 'Yes (Risk)' : 'No'}
                </div>
                <div className="text-[11px] text-[#92400E] bg-[#FEF3C7] border border-[#111A35] px-2.5 py-1.5 rounded-sm">
                  {domainResult.distinctionNotice}
                </div>
              </div>
            )}
          </GlassCard>

          <GlassCard className="lg:col-span-6 p-6 space-y-4">
            <div>
              <h2 className="text-base font-display font-extrabold text-[#111A35]">Recruitment Trust Activity</h2>
              <p className="text-xs text-[#111A35]/65">Verified candidate offers vs. consented compensation reviews</p>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analyticsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,26,53,0.12)" />
                  <XAxis dataKey="month" stroke="#111A35" fontSize={12} />
                  <YAxis stroke="#111A35" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#111A35',
                      borderRadius: '4px',
                      color: '#111A35',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="verified" name="Shared Offers" stroke="#345BFF" fill="rgba(52,91,255,0.22)" />
                  <Area type="monotone" dataKey="consented" name="Consented Records" stroke="#111A35" fill="rgba(197,243,106,0.55)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </div>

        {/* Candidate-Shared Offer Confirmations */}
        <GlassCard className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-display font-extrabold text-[#111A35]">
                Candidate-Shared Offers Pending HR Confirmation
              </h2>
              <p className="text-xs text-[#111A35]/65">Confirm or dispute offers issued under your organization</p>
            </div>
            <ShieldCheck className="w-5 h-5 text-[#345BFF]" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#111A35] text-[11px] font-mono uppercase tracking-wider text-[#111A35]/70">
                  <th className="py-2.5 pr-4 font-bold">Offer Document</th>
                  <th className="py-2.5 px-4 font-bold">Designation</th>
                  <th className="py-2.5 px-4 font-bold">HR Confirmation</th>
                  <th className="py-2.5 pl-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111A35]/15 text-sm">
                {authorizedOffers.map((offer) => {
                  const rep = verificationReports.find((r) => r.offerId === offer.id);
                  return (
                    <tr key={offer.id}>
                      <td className="py-3 pr-4">
                        <div className="font-bold text-[#111A35]">{offer.fileName}</div>
                        <div className="text-xs text-[#111A35]/65 font-mono">{offer.sha256Hash.slice(0, 14)}...</div>
                      </td>
                      <td className="py-3 px-4 text-[#111A35]/80 text-xs">{offer.designation}</td>
                      <td className="py-3 px-4">
                        <VerificationBadge status={rep?.authorizedConfirmation || 'unconfirmed'} />
                      </td>
                      <td className="py-3 pl-4 text-right space-x-2 whitespace-nowrap">
                        {rep && (
                          <>
                            <button
                              type="button"
                              onClick={() => void confirmOfferByHr(rep.id, 'confirmed_by_company')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-[#C5F36A] border border-[#111A35] text-[#111A35] text-xs font-bold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => void confirmOfferByHr(rep.id, 'disputed')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[#D91E36] text-xs font-bold"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Dispute
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {authorizedOffers.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-xs text-[#111A35]/65">
                      No offers have been shared with your HR identity yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>

        {/* Authorized Compensation Access & Request Consent */}
        <div className="grid lg:grid-cols-12 gap-6">
          <GlassCard className="lg:col-span-7 p-6 space-y-4">
            <h2 className="text-base font-display font-extrabold text-[#111A35]">Authorized Compensation Records</h2>
            {authorizedComp.length > 0 ? (
              <div className="space-y-3">
                {authorizedComp.map((comp) => (
                  <div
                    key={comp.id}
                    className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#111A35]">
                        {comp.companyName} · {comp.designation}
                      </div>
                      <div className="text-xs text-[#111A35]/65 mt-0.5">
                        Consent expires {formatDateShort(comp.consentExpiresAt)}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-base font-extrabold text-[#345BFF]">
                        {formatCurrency(comp.annualCTC, comp.currency)}
                      </div>
                      <div className="text-[11px] text-[#111A35]/70">
                        Fixed {formatCurrency(comp.fixedPay, comp.currency)} · Var {formatCurrency(comp.variablePay, comp.currency)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#111A35]/65">
                No compensation records are currently unlocked. Request explicit candidate consent on the right.
              </p>
            )}
          </GlassCard>

          <GlassCard tone="lavender" className="lg:col-span-5 p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
              <KeyRound className="w-4 h-4 text-[#345BFF]" />
              <span>Request Candidate Compensation Consent</span>
            </div>
            <form onSubmit={(e) => void handleRequestConsent(e)} className="space-y-3">
              <input
                type="text"
                value={reqCandidateUid}
                onChange={(e) => setReqCandidateUid(e.target.value)}
                placeholder="Candidate UID"
                className="w-full px-3 py-2 rounded-sm vh-input text-xs"
              />
              <input
                type="text"
                value={reqRecordId}
                onChange={(e) => setReqRecordId(e.target.value)}
                placeholder="Compensation Record ID"
                className="w-full px-3 py-2 rounded-sm vh-input text-xs"
              />
              <select
                value={reqScope}
                onChange={(e) => setReqScope(e.target.value as 'compensation_summary' | 'full_breakdown')}
                className="w-full px-3 py-2 rounded-sm vh-input text-xs font-medium"
              >
                <option value="compensation_summary">Compensation Summary</option>
                <option value="full_breakdown">Full Salary Breakdown</option>
              </select>
              <button
                type="submit"
                className="w-full px-4 py-2.5 rounded-sm vh-btn-primary text-xs font-bold"
              >
                Send Consent Request
              </button>
              {reqFeedback && (
                <div className="p-2.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-xs font-semibold text-[#111A35]">
                  {reqFeedback}
                </div>
              )}
            </form>
            <div className="pt-2 border-t border-[#111A35]/20 text-xs text-[#111A35]/80 flex items-center justify-between">
              <span className="font-mono font-semibold">Sent requests: {consentRequests.length}</span>
              <button type="button" onClick={() => navigate('/consent')} className="font-bold text-[#345BFF] hover:underline">
                View Consent Ledger →
              </button>
            </div>
          </GlassCard>
        </div>
      </div>
    </WorkspaceLayout>
  );
};
