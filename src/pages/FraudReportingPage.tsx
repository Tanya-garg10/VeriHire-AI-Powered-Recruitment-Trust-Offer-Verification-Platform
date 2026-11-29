import React, { useState } from 'react';
import { AlertOctagon, FileCheck2 } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';
import { FraudCategory } from '../types/verihire';
import { formatDateShort } from '../lib/crypto';

export const FraudReportingPage: React.FC = () => {
  const { fraudReports, evidenceFiles, submitFraudReport, submitFraudAppeal } = useVeriHire();

  const [category, setCategory] = useState<FraudCategory>('fake_offer_letter');
  const [targetName, setTargetName] = useState('');
  const [targetDomain, setTargetDomain] = useState('');
  const [description, setDescription] = useState('');
  const [evidenceFileName, setEvidenceFileName] = useState('');
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [appealTargetId, setAppealTargetId] = useState<string | null>(null);
  const [appealText, setAppealText] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const id = await submitFraudReport({
        category,
        targetName,
        targetDomain,
        description,
        evidenceFileName: evidenceFileName || undefined,
        evidenceSummary: evidenceSummary || undefined,
      });
      setCreatedId(id);
      setTargetName('');
      setTargetDomain('');
      setDescription('');
      setEvidenceFileName('');
      setEvidenceSummary('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEvidencePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEvidenceFileName(file.name);
    }
  };

  const handleAppealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealTargetId || !appealText.trim()) return;
    await submitFraudAppeal(appealTargetId, appealText.trim());
    setAppealTargetId(null);
    setAppealText('');
  };

  return (
    <WorkspaceLayout
      title="Recruitment Fraud Reporting"
      subtitle="Submit evidence-backed fraud cases for human Trust Operations investigation and track appeal status."
      breadcrumb="Fraud Reports"
    >
      <div className="grid lg:grid-cols-12 gap-6">
        <GlassCard className="lg:col-span-5 p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2 text-[#D91E36] text-xs font-mono font-bold uppercase tracking-wider">
            <AlertOctagon className="w-4 h-4" />
            <span>Submit Evidence-Backed Fraud Report</span>
          </div>
          <p className="text-xs text-[#111A35]/75 leading-relaxed">
            Report suspicious recruiters, impersonated employers, or upfront payment demands. Every report enters human investigation—never automated blacklisting.
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FraudCategory)}
              className="w-full px-3 py-2 rounded-sm vh-input text-xs font-medium"
            >
              <option value="fake_offer_letter">Fake Offer Letter</option>
              <option value="fake_recruiter">Fake Recruiter</option>
              <option value="impersonated_company">Impersonated Company</option>
              <option value="job_scam">Job Scam</option>
              <option value="payment_demand">Fraudulent Payment Demand</option>
              <option value="suspicious_communication">Suspicious Communication</option>
            </select>
            <input
              type="text"
              value={targetName}
              onChange={(e) => setTargetName(e.target.value)}
              placeholder="Reported Entity or Recruiter Name"
              required
              className="w-full px-3 py-2 rounded-sm vh-input text-xs"
            />
            <input
              type="text"
              value={targetDomain}
              onChange={(e) => setTargetDomain(e.target.value)}
              placeholder="Sender Email or Domain (e.g. veloce-talent.org)"
              className="w-full px-3 py-2 rounded-sm vh-input text-xs"
            />
            <textarea
              rows={4}
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what occurred, dates, reference numbers, and anomalies..."
              required
              className="w-full px-3 py-2 rounded-sm vh-input text-xs"
            />

            <div className="p-3 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-2">
              <label className="block text-xs text-[#111A35] font-bold">
                Attach Evidence Reference (Hashed via SHA-256)
              </label>
              <input
                type="file"
                onChange={handleEvidencePick}
                className="text-xs text-[#111A35]/75 file:mr-3 file:py-1 file:px-2.5 file:rounded-sm file:border file:border-[#111A35] file:bg-[#FFFFFF] file:text-[#111A35] file:font-semibold"
              />
              {evidenceFileName && (
                <input
                  type="text"
                  value={evidenceSummary}
                  onChange={(e) => setEvidenceSummary(e.target.value)}
                  placeholder="Briefly describe attached evidence..."
                  className="w-full px-3 py-1.5 rounded-sm vh-input text-xs"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2.5 rounded-sm bg-[#D91E36] hover:bg-[#b91c1c] border border-[#111A35] shadow-[3px_3px_0px_#111A35] disabled:opacity-50 text-white text-xs font-bold"
            >
              {submitting ? 'Filing Report...' : 'Submit Fraud Report'}
            </button>

            {createdId && (
              <div className="p-3 rounded-sm bg-[#C5F36A] border border-[#111A35] text-xs font-semibold text-[#111A35]">
                Report <span className="font-mono font-bold">{createdId}</span> created and queued for Trust Operations review.
              </div>
            )}
          </form>
        </GlassCard>

        <div className="lg:col-span-7 space-y-4">
          <GlassCard className="p-6 space-y-4">
            <h2 className="text-base font-display font-extrabold text-[#111A35]">Submitted Reports & Status Tracking</h2>
            <div className="space-y-4">
              {fraudReports.map((rep) => {
                const linkedEvidence = evidenceFiles.filter((ev) => ev.reportId === rep.id);
                return (
                  <div key={rep.id} className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#345BFF]">{rep.id}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize text-[#111A35]/75">{rep.category.replace(/_/g, ' ')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#111A35]/65">{formatDateShort(rep.createdAt)}</span>
                      </div>
                      <VerificationBadge status={rep.status} />
                    </div>

                    <div className="text-sm font-bold text-[#111A35]">
                      {rep.targetName}{' '}
                      {rep.targetDomain && <span className="text-xs font-mono font-normal text-[#111A35]/65">({rep.targetDomain})</span>}
                    </div>
                    <p className="text-xs text-[#111A35]/80 leading-relaxed">{rep.description}</p>

                    {linkedEvidence.length > 0 && (
                      <div className="pt-2 space-y-1">
                        {linkedEvidence.map((ev) => (
                          <div key={ev.id} className="flex items-center gap-2 text-[11px] text-[#111A35]/75 font-mono">
                            <FileCheck2 className="w-3.5 h-3.5 text-[#345BFF] shrink-0" />
                            <span>{ev.fileName} ({ev.sha256Hash.slice(0, 12)}...)</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {rep.resolutionNotes && (
                      <div className="p-2.5 rounded-sm bg-[#FFFFFF] border border-[#111A35] text-xs text-[#111A35]/85">
                        <span className="text-[#111A35] font-bold">Resolution Note: </span>
                        {rep.resolutionNotes}
                      </div>
                    )}

                    {rep.appealStatement && (
                      <div className="p-2.5 rounded-sm bg-[#FEF3C7] border border-[#111A35] text-xs text-[#92400E]">
                        <span className="font-bold">Appeal Filed: </span>
                        {rep.appealStatement}
                      </div>
                    )}

                    {rep.status !== 'confirmed_fraud' && rep.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => setAppealTargetId(rep.id)}
                        className="text-xs text-[#345BFF] hover:underline font-bold"
                      >
                        Submit Appeal / Additional Clarification →
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </GlassCard>

          {appealTargetId && (
            <GlassCard elevated className="p-6 space-y-3">
              <form onSubmit={(e) => void handleAppealSubmit(e)} className="space-y-3">
                <div className="text-sm font-display font-extrabold text-[#111A35]">File Appeal for {appealTargetId}</div>
                <textarea
                  rows={3}
                  value={appealText}
                  onChange={(e) => setAppealText(e.target.value)}
                  placeholder="Provide official explanation or counter-evidence..."
                  required
                  className="w-full px-3 py-2 rounded-sm vh-input text-xs"
                />
                <div className="flex items-center gap-2">
                  <button type="submit" className="px-4 py-2 rounded-sm vh-btn-primary text-xs font-bold">
                    Submit Appeal
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppealTargetId(null)}
                    className="px-4 py-2 rounded-sm vh-btn-secondary text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </GlassCard>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
};
