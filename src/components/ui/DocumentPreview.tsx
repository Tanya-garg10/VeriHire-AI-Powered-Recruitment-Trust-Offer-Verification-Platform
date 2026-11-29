import React from 'react';
import { FileText, AlertTriangle } from 'lucide-react';
import { ExtractedOfferData, OfferDocument, SuspiciousSection } from '../../types/verihire';
import { formatCurrency, formatDateShort } from '../../lib/crypto';

interface DocumentPreviewProps {
  offer: OfferDocument;
  extracted: ExtractedOfferData;
  suspiciousSections?: SuspiciousSection[];
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({
  offer,
  extracted,
  suspiciousSections = [],
}) => {
  return (
    <div className="vh-surface-elevated rounded-md overflow-hidden">
      {/* Document Window Chrome */}
      <div className="px-5 py-3 bg-[#111A35] text-[#F5F3EA] border-b border-[#111A35] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C5F36A] shrink-0" />
          <FileText className="w-4 h-4 text-[#C5F36A] shrink-0" />
          <span className="text-xs font-mono font-semibold truncate">{offer.fileName}</span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-sm bg-[#F5F3EA]/10 text-[#C5F36A] shrink-0">
          {offer.mimeType}
        </span>
      </div>

      {/* Physical Editorial Offer Sheet */}
      <div className="p-5 sm:p-6 bg-[#F5F3EA] vh-grain">
        <div className="p-5 sm:p-6 rounded-sm bg-[#FFFFFF] border border-[#111A35] space-y-5 shadow-[3px_3px_0px_#111A35]">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#111A35] pb-4">
            <div>
              <div className="inline-block px-2 py-0.5 rounded-sm bg-[#DCD6FF] border border-[#111A35] text-[10px] font-mono font-bold text-[#111A35]">
                {extracted.offerReferenceNumber || 'UNSPECIFIED REF'}
              </div>
              <h3 className="text-lg font-display font-extrabold text-[#111A35] mt-2">
                {extracted.companyName}
              </h3>
              <div className="text-xs font-mono text-[#111A35]/70">
                {extracted.companyDomain || 'Domain unavailable'}
              </div>
            </div>
            <div className="text-right text-xs text-[#111A35]/75 space-y-1">
              <div>
                Issued:{' '}
                <span className="font-mono font-semibold text-[#111A35]">
                  {formatDateShort(extracted.documentIssueDate)}
                </span>
              </div>
              <div>
                Joining:{' '}
                <span className="font-mono font-semibold text-[#111A35]">
                  {formatDateShort(extracted.joiningDate)}
                </span>
              </div>
            </div>
          </div>

          <div className="text-xs sm:text-sm text-[#111A35]/80 space-y-3 leading-relaxed">
            <p>
              Offer of employment extended to{' '}
              <span className="text-[#111A35] font-bold underline decoration-[#C5F36A] decoration-2 underline-offset-4">
                {extracted.candidateName}
              </span>{' '}
              for the role of{' '}
              <span className="text-[#111A35] font-bold">{extracted.designation}</span>.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <div className="p-3 rounded-sm bg-[#C5F36A]/45 border border-[#111A35]">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#111A35]/75">
                  Annual CTC
                </div>
                <div className="font-mono font-bold text-xs sm:text-sm text-[#111A35] tabular-nums mt-0.5">
                  {formatCurrency(extracted.annualCTC, extracted.currency)}
                </div>
              </div>
              <div className="p-3 rounded-sm bg-[#F5F3EA] border border-[#111A35]">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#111A35]/70">
                  Fixed Pay
                </div>
                <div className="font-mono font-semibold text-xs sm:text-sm text-[#111A35] tabular-nums mt-0.5">
                  {formatCurrency(extracted.fixedPay, extracted.currency)}
                </div>
              </div>
              <div className="p-3 rounded-sm bg-[#F5F3EA] border border-[#111A35]">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#111A35]/70">
                  Variable
                </div>
                <div className="font-mono font-semibold text-xs sm:text-sm text-[#111A35] tabular-nums mt-0.5">
                  {formatCurrency(extracted.variablePay, extracted.currency)}
                </div>
              </div>
              <div className="p-3 rounded-sm bg-[#F5F3EA] border border-[#111A35]">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#111A35]/70">
                  Bonus
                </div>
                <div className="font-mono font-semibold text-xs sm:text-sm text-[#111A35] tabular-nums mt-0.5">
                  {formatCurrency(extracted.joiningBonus, extracted.currency)}
                </div>
              </div>
            </div>

            {extracted.salaryBreakdownSummary && (
              <p className="pt-1 text-xs text-[#111A35]/75">{extracted.salaryBreakdownSummary}</p>
            )}

            <div className="pt-3 border-t border-[#111A35]/20 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#111A35]/75">
                Signatory:{' '}
                <span className="text-[#111A35] font-semibold">
                  {extracted.hrRepresentative || 'Unspecified'}
                </span>
              </span>
              <span className="font-mono font-medium text-[#345BFF]">
                {extracted.hrEmail || 'No HR email extracted'}
              </span>
            </div>
          </div>

          {suspiciousSections.length > 0 && (
            <div className="pt-4 border-t border-[#111A35] space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#D91E36]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Forensic Anomalies Highlighted ({suspiciousSections.length})</span>
              </div>
              {suspiciousSections.map((sec, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-sm bg-[#FFE4E8] border border-[#111A35] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#111A35]">{sec.field}</span>
                    <span className="font-mono font-bold uppercase text-[#D91E36]">{sec.severity}</span>
                  </div>
                  <div className="font-mono text-[11px] text-[#111A35] bg-[#FFFFFF] border border-[#111A35] px-2.5 py-1.5 rounded-sm">
                    {sec.excerpt}
                  </div>
                  <p className="text-xs text-[#111A35]/85 leading-relaxed">{sec.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
