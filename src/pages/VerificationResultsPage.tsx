import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  QrCode,
  Wallet,
  MessageSquare,
  Send,
  AlertOctagon,
  Download,
  Building2,
  Fingerprint,
  FileCheck2,
  Scale,
} from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { TrustScoreRing } from '../components/ui/TrustScoreRing';
import { VerificationBadge, RiskIndicator } from '../components/ui/VerificationBadge';
import { DocumentPreview } from '../components/ui/DocumentPreview';
import { EmptyState } from '../components/ui/EmptyState';
import { formatCurrency, formatDateShort } from '../lib/crypto';

export const VerificationResultsPage: React.FC<{ offerIdParam?: string }> = ({ offerIdParam }) => {
  const {
    offerDocuments,
    extractedOffers,
    verificationReports,
    companies,
    generateQrVerification,
    saveCompensationFromOffer,
    navigate,
  } = useVeriHire();

  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    offerIdParam || offerDocuments[0]?.id || ''
  );
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const activeId = offerIdParam || selectedOfferId || offerDocuments[0]?.id;
  const offer = useMemo(() => offerDocuments.find((o) => o.id === activeId), [offerDocuments, activeId]);
  const extracted = useMemo(() => extractedOffers.find((e) => e.offerId === activeId), [extractedOffers, activeId]);
  const report = useMemo(() => verificationReports.find((r) => r.offerId === activeId), [verificationReports, activeId]);

  const matchedCompany = useMemo(() => {
    if (!extracted) return undefined;
    return companies.find(
      (c) =>
        c.legalName.toLowerCase().includes(extracted.companyName.toLowerCase()) ||
        (extracted.companyDomain && c.corporateDomain.toLowerCase() === extracted.companyDomain.toLowerCase())
    );
  }, [companies, extracted]);

  const handleGenerateQr = async () => {
    if (!offer) return;
    const pv = await generateQrVerification(offer.id);
    setActionMsg(`Public QR created (${pv.token}). Only approved non-PII fields are visible.`);
    navigate(`/verify-qr/${pv.token}`);
  };

  const handleSaveComp = async () => {
    if (!offer) return;
    await saveCompensationFromOffer(offer.id);
    setActionMsg('Compensation breakdown saved privately to your Compensation Vault.');
  };

  const handleDownloadReport = () => {
    if (!offer || !extracted || !report) return;
    const lines = [
      'VERIHIRE — OFFER VERIFICATION FORENSIC REPORT',
      '=============================================',
      `Report ID: ${report.id}`,
      `Generated: ${new Date().toISOString()}`,
      `Document: ${offer.fileName}`,
      `SHA-256 Digest: ${offer.sha256Hash}`,
      '',
      'TRUST & RISK SUMMARY',
      `Trust Score: ${report.trustScore}/100`,
      `AI Risk Score: ${report.riskScore}/100`,
      `Risk Classification: ${report.riskClassification}`,
      `Duplicate Match: ${report.duplicateMatchPercent}% (${report.duplicateType})`,
      `Authorized HR Confirmation: ${report.authorizedConfirmation}`,
      '',
      'EXTRACTED METADATA',
      `Candidate: ${extracted.candidateName}`,
      `Company: ${extracted.companyName}`,
      `Domain: ${extracted.companyDomain || 'Unavailable'}`,
      `Designation: ${extracted.designation}`,
      `Offer Reference #: ${extracted.offerReferenceNumber || 'Unavailable'}`,
      `Annual CTC: ${formatCurrency(extracted.annualCTC, extracted.currency)}`,
      `Fixed / Variable / Bonus: ${formatCurrency(extracted.fixedPay, extracted.currency)} / ${formatCurrency(extracted.variablePay, extracted.currency)} / ${formatCurrency(extracted.joiningBonus, extracted.currency)}`,
      `HR Representative: ${extracted.hrRepresentative || 'Unavailable'} (${extracted.hrEmail || 'No email'})`,
      '',
      'AI FORENSIC SUMMARY',
      report.aiSummary,
      '',
      'WARNINGS & SUSPICIOUS SECTIONS',
      ...(report.suspiciousSections.length
        ? report.suspiciousSections.map((s) => `- [${s.severity.toUpperCase()}] ${s.field}: ${s.explanation}`)
        : ['- None detected']),
      '',
      'RECOMMENDED NEXT STEPS',
      ...report.recommendedNextSteps.map((s) => `- ${s}`),
      '',
      'Notice: AI risk indicators are advisory and separate from official company HR confirmation.',
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VeriHire_Report_${offer.id}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setActionMsg(`Downloaded forensic report VeriHire_Report_${offer.id}.txt`);
  };

  const handleAskExplainer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !report || !extracted) return;
    const q = question.trim();
    setQuestion('');
    setAskError(null);
    const nextHistory = [...chatHistory, { role: 'user' as const, text: q }];
    setChatHistory(nextHistory);
    setAsking(true);
    try {
      const res = await fetch('/api/fraud-explainer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report,
          extractedData: extracted,
          question: q,
          chatHistory: nextHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI Fraud Explainer unavailable.');
      setChatHistory([...nextHistory, { role: 'assistant', text: data.answer }]);
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Unable to reach AI Fraud Explainer.');
    } finally {
      setAsking(false);
    }
  };

  const subIndicators = useMemo(() => {
    if (!report || !extracted) return [];
    const integrityStatus =
      report.suspiciousSections.length === 0 ? 'completed' : report.riskScore >= 60 ? 'flagged' : 'needs_review';
    const companyStatus = matchedCompany?.verificationStatus || 'unconfirmed';
    const duplicateStatus =
      report.duplicateMatchPercent >= 65 ? 'flagged' : report.duplicateMatchPercent >= 35 ? 'needs_review' : 'completed';
    const consistencySum = extracted.fixedPay + extracted.variablePay + extracted.joiningBonus;
    const arithmeticDelta = extracted.annualCTC > 0 ? Math.abs(extracted.annualCTC - consistencySum) : 0;
    const consistencyStatus = arithmeticDelta > 1000 ? 'flagged' : 'completed';

    return [
      {
        label: 'Document Integrity',
        icon: FileCheck2,
        status: integrityStatus,
        detail:
          report.suspiciousSections.length === 0
            ? 'Formatting, clauses, and structural metadata appear consistent.'
            : `${report.suspiciousSections.length} suspicious section(s) highlighted for review.`,
      },
      {
        label: 'Company Identity',
        icon: Building2,
        status: companyStatus,
        detail: matchedCompany
          ? `${matchedCompany.legalName} (${matchedCompany.corporateDomain})`
          : `Unregistered employer (${extracted.companyDomain || 'no corporate domain verified'}).`,
      },
      {
        label: 'Duplicate Detection',
        icon: Fingerprint,
        status: duplicateStatus,
        detail: `${report.duplicateMatchPercent}% similarity (${report.duplicateType.replace(/_/g, ' ')})`,
      },
      {
        label: 'Information Consistency',
        icon: Scale,
        status: consistencyStatus,
        detail:
          arithmeticDelta > 1000
            ? `CTC sum deviates by ${formatCurrency(arithmeticDelta, extracted.currency)} from listed components.`
            : 'Compensation components reconcile with stated Annual CTC.',
      },
    ];
  }, [report, extracted, matchedCompany]);

  return (
    <WorkspaceLayout
      title="Forensic Verification Report"
      subtitle="Document preview, cryptographic integrity, AI risk indicators, and HR confirmation status."
      breadcrumb="Verification Results"
      headerAction={
        report && (
          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-sm vh-btn-secondary text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5 text-[#345BFF]" />
            <span>Download Report</span>
          </button>
        )
      }
    >
      <div className="space-y-6">
        {/* Document Selector */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {offerDocuments.map((docItem) => (
              <button
                key={docItem.id}
                type="button"
                onClick={() => {
                  setSelectedOfferId(docItem.id);
                  navigate(`/verify/results/${docItem.id}`);
                }}
                className={`px-3.5 py-1.5 rounded-sm text-xs font-bold transition-colors border border-[#111A35] ${
                  docItem.id === activeId
                    ? 'bg-[#111A35] text-[#C5F36A] shadow-[2px_2px_0px_#345BFF]'
                    : 'bg-[#FFFFFF] text-[#111A35] hover:bg-[#C5F36A]'
                }`}
              >
                {docItem.companyName || docItem.fileName}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => navigate('/verify/upload')}
            className="text-xs font-bold text-[#345BFF] hover:underline"
          >
            + Analyze Another Offer
          </button>
        </div>

        {!offer || !extracted || !report ? (
          <EmptyState
            icon={FileCheck2}
            title="No Verification Reports Available"
            description="Upload an offer letter to generate an AI forensic verification report and Trust Score."
            actionLabel="Upload Offer Letter"
            onAction={() => navigate('/verify/upload')}
          />
        ) : (
          <>
            {/* Epistemic Distinction Banner */}
            <GlassCard
              tone={report.authorizedConfirmation === 'confirmed_by_company' ? 'lime' : 'lavender'}
              className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2.5 text-[#111A35] font-medium">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {report.authorizedConfirmation === 'confirmed_by_company'
                    ? 'Independently Confirmed: Authorized company HR confirmed this offer record, corroborated with AI forensic analysis.'
                    : 'AI Assessment Only: Structural indicators are generated by AI. Official validity requires direct confirmation from an authorized company HR representative.'}
                </span>
              </div>
              <VerificationBadge status={report.authorizedConfirmation} />
            </GlassCard>

            {actionMsg && (
              <div className="p-3.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-xs font-semibold text-[#111A35]">
                {actionMsg}
              </div>
            )}

            {/* Two-Column Forensic Workspace */}
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Document Preview + Metadata + Explainer */}
              <div className="lg:col-span-7 space-y-6">
                <DocumentPreview
                  offer={offer}
                  extracted={extracted}
                  suspiciousSections={report.suspiciousSections}
                />

                {/* Extracted Metadata Grid */}
                <GlassCard className="p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#111A35]/15 pb-3">
                    <h3 className="text-base font-display font-extrabold text-[#111A35]">
                      Extracted Offer Metadata
                    </h3>
                    <span className="font-mono text-[11px] font-semibold text-[#345BFF]">
                      SHA-256: {offer.sha256Hash.slice(0, 16)}...
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                    <div>
                      <div className="font-mono text-[10px] uppercase text-[#111A35]/60">Candidate</div>
                      <div className="text-[#111A35] font-bold mt-0.5">{extracted.candidateName}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-[#111A35]/60">Designation</div>
                      <div className="text-[#111A35] font-bold mt-0.5">{extracted.designation}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-[#111A35]/60">Offer Reference #</div>
                      <div className="font-mono font-semibold text-[#111A35] mt-0.5">
                        {extracted.offerReferenceNumber || 'Unavailable'}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-[#111A35]/60">Issue Date</div>
                      <div className="font-mono font-semibold text-[#111A35] mt-0.5">
                        {formatDateShort(extracted.documentIssueDate)}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-[#111A35]/60">HR Representative</div>
                      <div className="text-[#111A35] font-semibold mt-0.5">
                        {extracted.hrRepresentative || 'Unavailable'}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-[#111A35]/60">HR Email</div>
                      <div className="font-mono text-[#345BFF] font-medium mt-0.5 break-all">
                        {extracted.hrEmail || 'Unavailable'}
                      </div>
                    </div>
                  </div>
                  {extracted.benefitsSummary && (
                    <div className="pt-3 border-t border-[#111A35]/15 text-xs text-[#111A35]/80">
                      <span className="text-[#111A35] font-bold">Benefits: </span>
                      {extracted.benefitsSummary}
                    </div>
                  )}
                </GlassCard>

                {/* AI Fraud Explainer Interactive Q&A */}
                <GlassCard className="p-6 space-y-4">
                  <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
                    <MessageSquare className="w-4 h-4 text-[#345BFF]" />
                    <span>AI Fraud Explainer · Ask About This Report</span>
                  </div>
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {chatHistory.map((m, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-sm text-xs leading-relaxed border border-[#111A35] ${
                          m.role === 'user'
                            ? 'bg-[#DCD6FF] text-[#111A35] ml-8'
                            : 'bg-[#F5F3EA] text-[#111A35] mr-8'
                        }`}
                      >
                        <div className="font-mono font-bold text-[10px] uppercase text-[#345BFF] mb-1">
                          {m.role === 'user' ? 'You' : 'VeriHire AI Explainer'}
                        </div>
                        {m.text}
                      </div>
                    ))}
                    {chatHistory.length === 0 && (
                      <div className="text-xs text-[#111A35]/70">
                        Ask: &ldquo;Why was the salary breakdown flagged?&rdquo; or &ldquo;What should I verify with HR before signing?&rdquo;
                      </div>
                    )}
                  </div>
                  {askError && <div className="text-xs font-semibold text-[#D91E36]">{askError}</div>}
                  <form onSubmit={(e) => void handleAskExplainer(e)} className="flex gap-2">
                    <input
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Ask a question about indicators in this report..."
                      className="flex-1 px-3.5 py-2 rounded-sm vh-input text-xs"
                    />
                    <button
                      type="submit"
                      disabled={asking}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm vh-btn-primary disabled:opacity-50 text-xs font-bold"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{asking ? 'Analyzing...' : 'Ask'}</span>
                    </button>
                  </form>
                </GlassCard>
              </div>

              {/* Right Column: TrustScoreRing + 4 Sub-Indicators + Summary + Actions */}
              <div className="lg:col-span-5 space-y-6">
                <GlassCard elevated className="p-6 space-y-5">
                  <TrustScoreRing
                    score={report.trustScore}
                    riskClassification={report.riskClassification}
                    trustFactors={report.trustFactors}
                    size={172}
                  />

                  <RiskIndicator score={report.riskScore} label="AI Forensic Risk Index" />

                  <p className="text-xs text-[#111A35]/80 leading-relaxed border-t border-[#111A35]/20 pt-4">
                    {report.aiSummary}
                  </p>

                  <div className="flex flex-col gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleGenerateQr()}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm vh-btn-primary text-xs font-bold"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>{offer.qrToken ? 'View Verify QR Card' : 'Generate Verify QR'}</span>
                    </button>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => void handleSaveComp()}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm vh-btn-secondary text-xs font-bold"
                      >
                        <Wallet className="w-3.5 h-3.5 text-[#345BFF]" />
                        <span>Save to Vault</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/fraud-reports')}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[#D91E36] hover:bg-[#fecdd3] text-xs font-bold"
                      >
                        <AlertOctagon className="w-3.5 h-3.5" />
                        <span>Report Fraud</span>
                      </button>
                    </div>
                  </div>
                </GlassCard>

                {/* 4 Individual Verification Sub-Indicators */}
                <GlassCard className="p-6 space-y-3.5">
                  <h3 className="text-sm font-display font-extrabold text-[#111A35]">
                    Verification Sub-Indicators
                  </h3>
                  <div className="space-y-2.5">
                    {subIndicators.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.label}
                          className="p-3.5 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-xs font-bold text-[#111A35]">
                              <Icon className="w-3.5 h-3.5 text-[#345BFF]" />
                              {item.label}
                            </span>
                            <VerificationBadge status={item.status} />
                          </div>
                          <p className="text-[11px] text-[#111A35]/75 leading-relaxed">{item.detail}</p>
                        </div>
                      );
                    })}
                  </div>
                </GlassCard>

                {/* Authenticity Indicators & Next Steps */}
                <GlassCard className="p-6 space-y-4">
                  <h3 className="text-sm font-display font-extrabold text-[#111A35]">
                    Authenticity Indicators & Guidance
                  </h3>
                  <div className="space-y-2">
                    {report.authenticityIndicators.map((ind) => (
                      <div key={ind} className="flex items-start gap-2 text-xs text-[#111A35]/80">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0F8B4C] shrink-0 mt-0.5" />
                        <span>{ind}</span>
                      </div>
                    ))}
                  </div>
                  {report.duplicateReasons && report.duplicateReasons.length > 0 && (
                    <div className="pt-3 border-t border-[#111A35]/20 space-y-1">
                      <div className="text-xs font-bold text-[#B45309]">Duplicate Signals</div>
                      {report.duplicateReasons.map((r) => (
                        <p key={r} className="text-xs text-[#111A35]/80">• {r}</p>
                      ))}
                    </div>
                  )}
                  <div className="pt-3 border-t border-[#111A35]/20 space-y-1.5">
                    <div className="text-xs font-mono font-bold uppercase text-[#345BFF]">
                      Recommended Next Steps
                    </div>
                    {report.recommendedNextSteps.map((step) => (
                      <div key={step} className="text-xs text-[#111A35]/80">• {step}</div>
                    ))}
                  </div>
                </GlassCard>
              </div>
            </div>
          </>
        )}
      </div>
    </WorkspaceLayout>
  );
};
