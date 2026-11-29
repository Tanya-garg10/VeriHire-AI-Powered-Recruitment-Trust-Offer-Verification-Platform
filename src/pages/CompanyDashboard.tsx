import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Building2, CheckCircle2, XCircle, ShieldAlert } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';
import corporateHqImg from '../assets/images/corporate_hq_twilight_1795932217358.jpg';

export const CompanyDashboard: React.FC = () => {
  const {
    currentUser,
    companies,
    companyVerifications,
    hrProfiles,
    fraudReports,
    verifyHrByCompanyAdmin,
    submitFraudAppeal,
    navigate,
  } = useVeriHire();

  const [appealId, setAppealId] = useState('');
  const [appealText, setAppealText] = useState('');
  const [appealSent, setAppealSent] = useState(false);

  const myCompany =
    companies.find((c) => c.id === currentUser?.companyId || c.ownerUid === currentUser?.uid) || companies[0];
  const myVer = companyVerifications.find((v) => v.companyId === myCompany?.id);
  const companyHrs = hrProfiles.filter((h) => h.companyId === myCompany?.id);

  const orgChartData = [
    { metric: 'Trust Score', value: myCompany?.trustScore ?? 50 },
    { metric: 'Verified HRs', value: companyHrs.filter((h) => h.identityVerificationStatus === 'verified').length * 25 },
    { metric: 'Open Reports', value: fraudReports.filter((r) => r.status === 'under_investigation').length * 20 },
  ];

  const handleAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealId || !appealText.trim()) return;
    await submitFraudAppeal(appealId, appealText.trim());
    setAppealSent(true);
    setAppealText('');
  };

  return (
    <WorkspaceLayout
      title="Company Administration"
      subtitle="Manage verified corporate identity, authorize HR representatives, and respond to impersonation reports."
      breadcrumb="Company Dashboard"
    >
      <div className="space-y-6">
        <GlassCard elevated className="overflow-hidden grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-4 relative min-h-[180px] bg-[#111A35] border-b lg:border-b-0 lg:border-r border-[#111A35]">
            <img
              src={corporateHqImg}
              alt="Corporate headquarters"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#345BFF]">
                  <Building2 className="w-4 h-4" />
                  <span>Organization Trust Profile</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-display font-extrabold text-[#111A35] mt-1">
                  {myCompany?.legalName || 'No Company Registered'}
                </h2>
                <div className="text-xs text-[#111A35]/70 mt-1 space-x-2">
                  <span className="font-mono">{myCompany?.corporateDomain}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{myCompany?.registrationNumber || 'Pending Registration ID'}</span>
                </div>
              </div>
              <div className="text-right">
                <VerificationBadge status={myCompany?.verificationStatus || 'pending'} />
                <div className="text-xs text-[#111A35] mt-1.5 font-mono font-bold tabular-nums">
                  Trust Score: {myCompany?.trustScore ?? 50}/100
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#111A35]/20 text-xs">
              <span className="text-[#111A35]/75">
                Filing: {myVer?.supportingDocSummary || 'Submit corporate documents to earn a Verified Badge.'}
              </span>
              <button
                type="button"
                onClick={() => navigate('/companies')}
                className="px-4 py-2 rounded-sm vh-btn-primary text-xs font-bold whitespace-nowrap"
              >
                Manage Verification Docs
              </button>
            </div>
          </div>
        </GlassCard>

        <div className="grid lg:grid-cols-12 gap-6">
          <GlassCard className="lg:col-span-7 p-6 space-y-4">
            <div>
              <h3 className="text-base font-display font-extrabold text-[#111A35]">Authorized HR Representatives</h3>
              <p className="text-xs text-[#111A35]/65">Approve or revoke corporate HR identities permitted to confirm offers</p>
            </div>

            <div className="divide-y divide-[#111A35]/15">
              {companyHrs.map((hr) => (
                <div key={hr.uid} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#111A35]">{hr.fullName}</div>
                    <div className="text-xs text-[#111A35]/70">
                      <span className="font-mono">{hr.corporateEmail}</span> · {hr.title || 'HR Representative'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <VerificationBadge status={hr.identityVerificationStatus} />
                    <button
                      type="button"
                      onClick={() => void verifyHrByCompanyAdmin(hr.uid, 'verified')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-[#C5F36A] border border-[#111A35] text-[#111A35] text-xs font-bold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void verifyHrByCompanyAdmin(hr.uid, 'rejected')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[#D91E36] text-xs font-bold"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Revoke
                    </button>
                  </div>
                </div>
              ))}
              {companyHrs.length === 0 && (
                <div className="py-6 text-xs text-[#111A35]/65">No HR representatives linked to this company yet.</div>
              )}
            </div>
          </GlassCard>

          <GlassCard className="lg:col-span-5 p-6 space-y-4">
            <h3 className="text-base font-display font-extrabold text-[#111A35]">Organization Trust Snapshot</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={orgChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,26,53,0.12)" />
                  <XAxis dataKey="metric" stroke="#111A35" fontSize={12} />
                  <YAxis stroke="#111A35" fontSize={12} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#111A35',
                      borderRadius: '4px',
                      color: '#111A35',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="value" fill="#345BFF" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </div>

        <GlassCard className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#B45309] text-xs font-mono font-bold uppercase tracking-wider">
            <ShieldAlert className="w-4 h-4" />
            <span>Fraud Reports & Official Appeal Response</span>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-3">
              {fraudReports.map((rep) => (
                <div key={rep.id} className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#345BFF]">{rep.id}</span>
                    <VerificationBadge status={rep.status} />
                  </div>
                  <div className="text-sm font-bold text-[#111A35]">{rep.targetName}</div>
                  <p className="text-xs text-[#111A35]/75">{rep.description}</p>
                  {rep.status !== 'confirmed_fraud' && rep.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => setAppealId(rep.id)}
                      className="text-xs font-bold text-[#345BFF] hover:underline pt-1"
                    >
                      Respond / File Appeal for {rep.id} →
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => void handleAppeal(e)}
              className="space-y-3 bg-[#F5F3EA] p-5 rounded-sm border border-[#111A35]"
            >
              <div className="text-sm font-display font-extrabold text-[#111A35]">Submit Organization Appeal</div>
              <input
                type="text"
                value={appealId}
                onChange={(e) => setAppealId(e.target.value)}
                placeholder="Report ID (e.g. FR-2026-8502)"
                required
                className="w-full px-3 py-2 rounded-sm vh-input text-xs"
              />
              <textarea
                rows={4}
                value={appealText}
                onChange={(e) => setAppealText(e.target.value)}
                placeholder="Provide official explanation, impersonation notice, or evidence reference..."
                required
                className="w-full px-3 py-2 rounded-sm vh-input text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-sm vh-btn-primary text-xs font-bold"
              >
                Submit Appeal to Trust Operations
              </button>
              {appealSent && (
                <div className="p-2.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-xs font-semibold text-[#111A35]">
                  Appeal recorded and queued for human review.
                </div>
              )}
            </form>
          </div>
        </GlassCard>
      </div>
    </WorkspaceLayout>
  );
};
