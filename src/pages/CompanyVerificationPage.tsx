import React, { useState } from 'react';
import { Building2, Globe, ShieldCheck, Search } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';

export const CompanyVerificationPage: React.FC = () => {
  const { companies, submitCompanyVerification } = useVeriHire();

  const [legalName, setLegalName] = useState('');
  const [website, setWebsite] = useState('');
  const [corporateDomain, setCorporateDomain] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [authorizedHrEmail, setAuthorizedHrEmail] = useState('');
  const [supportingDocSummary, setSupportingDocSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const filteredCompanies = companies.filter((c) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      c.legalName.toLowerCase().includes(q) ||
      c.corporateDomain.toLowerCase().includes(q)
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmittedMsg(null);
    try {
      await submitCompanyVerification({
        legalName,
        website,
        corporateDomain,
        registrationNumber,
        authorizedHrEmail,
        supportingDocSummary,
      });
      setSubmittedMsg('Company verification dossier submitted with status "Pending" for Trust Admin review.');
      setLegalName('');
      setWebsite('');
      setCorporateDomain('');
      setRegistrationNumber('');
      setAuthorizedHrEmail('');
      setSupportingDocSummary('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceLayout
      title="Company Verification & Trust Profiles"
      subtitle="Verify registered employer domains, corporate IDs, and Trust Admin-approved badges."
      breadcrumb="Company Verification"
    >
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <GlassCard className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-display font-extrabold text-[#111A35]">Registered Employer Profiles</h2>
                <p className="text-xs text-[#111A35]/65">Only platform Trust Admins can approve verified badges</p>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#111A35]/55 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search company or domain..."
                  className="pl-8 pr-3 py-1.5 rounded-sm vh-input text-xs"
                />
              </div>
            </div>

            <div className="space-y-3">
              {filteredCompanies.map((comp) => (
                <div key={comp.id} className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#111A35] flex items-center gap-2">
                        <span>{comp.legalName}</span>
                        {comp.verificationStatus === 'verified' && (
                          <ShieldCheck className="w-4 h-4 text-[#345BFF]" aria-label="Verified Company Badge" />
                        )}
                      </div>
                      <div className="text-xs text-[#111A35]/70 flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Globe className="w-3 h-3" />
                          {comp.corporateDomain}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{comp.registrationNumber || 'No registration ID'}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <VerificationBadge status={comp.verificationStatus} />
                      <div className="text-[11px] font-mono font-bold tabular-nums text-[#111A35] mt-1">
                        Trust {comp.trustScore ?? 50}/100
                      </div>
                    </div>
                  </div>
                  {comp.authorizedHrEmail && (
                    <div className="text-xs text-[#111A35]/70">
                      Authorized HR Contact: <span className="text-[#345BFF] font-mono font-semibold">{comp.authorizedHrEmail}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </GlassCard>
        </div>

        <GlassCard tone="lavender" className="lg:col-span-5 p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
            <Building2 className="w-4 h-4 text-[#345BFF]" />
            <span>Submit Company Verification Dossier</span>
          </div>
          <p className="text-xs text-[#111A35]/80 leading-relaxed">
            Onboard an employer organization. Submissions enter <strong className="text-[#111A35]">Pending</strong> status until reviewed by an authorized VeriHire Trust Administrator.
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <input
              type="text"
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              placeholder="Legal Company Name"
              required
              className="w-full px-3 py-2 rounded-sm vh-input text-xs"
            />
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="Official Website (https://...)"
              required
              className="w-full px-3 py-2 rounded-sm vh-input text-xs"
            />
            <input
              type="text"
              value={corporateDomain}
              onChange={(e) => setCorporateDomain(e.target.value)}
              placeholder="Corporate Email Domain (e.g. company.com)"
              required
              className="w-full px-3 py-2 rounded-sm vh-input text-xs"
            />
            <input
              type="text"
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              placeholder="Corporate Registration / EIN / CIN"
              required
              className="w-full px-3 py-2 rounded-sm vh-input text-xs"
            />
            <input
              type="email"
              value={authorizedHrEmail}
              onChange={(e) => setAuthorizedHrEmail(e.target.value)}
              placeholder="Authorized HR Contact Email"
              required
              className="w-full px-3 py-2 rounded-sm vh-input text-xs"
            />
            <textarea
              rows={3}
              value={supportingDocSummary}
              onChange={(e) => setSupportingDocSummary(e.target.value)}
              placeholder="Summary of supporting incorporation documents and DNS verification records..."
              required
              className="w-full px-3 py-2 rounded-sm vh-input text-xs"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2.5 rounded-sm vh-btn-primary disabled:opacity-50 text-xs font-bold"
            >
              {submitting ? 'Submitting Dossier...' : 'Submit for Verification'}
            </button>
            {submittedMsg && (
              <div className="p-2.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-xs font-semibold text-[#111A35]">
                {submittedMsg}
              </div>
            )}
          </form>
        </GlassCard>
      </div>
    </WorkspaceLayout>
  );
};
