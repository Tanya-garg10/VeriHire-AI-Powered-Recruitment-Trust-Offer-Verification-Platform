import React from 'react';
import { Scale, Lock, ShieldCheck } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { VeriHireLogo } from '../components/VeriHireLogo';

export const LegalPage: React.FC = () => {
  const { mode, navigate } = useVeriHire();

  const body = (
    <div className="max-w-4xl space-y-6">
      <GlassCard className="p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
          <Lock className="w-4 h-4 text-[#345BFF]" />
          <span>Privacy Policy & Compensation Data Minimization</span>
        </div>
        <h2 className="text-lg font-display font-extrabold text-[#111A35]">1. Strict Compensation Confidentiality</h2>
        <p className="text-sm text-[#111A35]/80 leading-relaxed">
          Compensation figures, salary breakdowns, and personal candidate details stored in the VeriHire Compensation Vault are private by default. HR representatives can access compensation records only after explicit candidate approval and only until the candidate-selected expiration timestamp or immediate revocation.
        </p>

        <h2 className="text-lg font-display font-extrabold text-[#111A35] pt-2">2. Privacy-Preserving Duplicate Detection</h2>
        <p className="text-sm text-[#111A35]/80 leading-relaxed">
          Duplicate detection uses cryptographic SHA-256 hashes and normalized text signatures. When a document matches an existing submission, VeriHire displays match percentage and structural reasons without ever exposing another candidate&apos;s file, name, email, or compensation.
        </p>

        <h2 className="text-lg font-display font-extrabold text-[#111A35] pt-2">3. Public VeriHire Verify QR Scope</h2>
        <p className="text-sm text-[#111A35]/80 leading-relaxed">
          Scanning a VeriHire Verify QR token exposes strictly non-sensitive verification metadata approved by the candidate (employer name, designation, verification status, trust classification, and SHA-256 prefix). Compensation figures and personal contact identifiers are never included.
        </p>
      </GlassCard>

      <GlassCard tone="lavender" className="p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
          <Scale className="w-4 h-4 text-[#345BFF]" />
          <span>Terms of Service & Due-Process Governance</span>
        </div>
        <h2 className="text-lg font-display font-extrabold text-[#111A35]">
          4. Epistemic Distinction: AI Indicators vs. Official Verification
        </h2>
        <p className="text-sm text-[#111A35]/85 leading-relaxed">
          AI-generated risk scores, extracted fields, and anomaly warnings are advisory forensic indicators. VeriHire never claims an offer letter is officially verified solely on the basis of AI inspection; official confirmation requires direct attestation by a verified corporate HR representative.
        </p>

        <h2 className="text-lg font-display font-extrabold text-[#111A35] pt-2">
          5. Human Review & Anti-Defamation Safeguards
        </h2>
        <p className="text-sm text-[#111A35]/85 leading-relaxed">
          Automated AI predictions never blacklist individuals, recruiters, or organizations. Confirmed fraud records appear in the VeriHire Trust Registry only after human Trust Operations investigation, corroborated evidence review, and an open appeal mechanism for affected organizations.
        </p>

        <div className="pt-3 border-t border-[#111A35]/20 flex items-center gap-2 text-xs font-mono text-[#111A35]">
          <ShieldCheck className="w-4 h-4 text-[#345BFF]" />
          <span>Effective Date: November 2026 · VeriHire Recruitment Trust Ecosystem</span>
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
          <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#111A35]">Privacy Policy & Terms of Service</h1>
          {body}
        </main>
      </div>
    );
  }

  return (
    <WorkspaceLayout
      title="Privacy Policy & Terms of Service"
      subtitle="Data minimization, consent governance, and human-reviewed due-process rules."
      breadcrumb="Privacy & Terms"
    >
      {body}
    </WorkspaceLayout>
  );
};
