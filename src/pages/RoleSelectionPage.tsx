import React, { useState } from 'react';
import { UserCheck, BriefcaseBusiness, Building2, ArrowRight, ShieldCheck } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import type { UserRole } from '../types/verihire';
import { VeriHireLogo } from '../components/VeriHireLogo';

export const RoleSelectionPage: React.FC = () => {
  const { currentUser, selectUserRole, navigate, isAdminEligible } = useVeriHire();
  const [selected, setSelected] = useState<UserRole>(
    currentUser?.role === 'admin' && isAdminEligible
      ? 'admin'
      : currentUser?.role === 'hr' || currentUser?.role === 'company_admin'
        ? currentUser.role
        : 'candidate'
  );
  const [saving, setSaving] = useState(false);

  const roles = [
    {
      id: 'candidate' as const,
      title: 'Candidate',
      icon: UserCheck,
      summary: 'Verify offer letters with AI forensics, detect duplicates, manage your private Compensation Vault, and control HR consent.',
    },
    {
      id: 'hr' as const,
      title: 'HR / Recruiter',
      icon: BriefcaseBusiness,
      summary: 'Validate your corporate mail domain, confirm candidate-shared offer letters, and request time-limited compensation access.',
    },
    {
      id: 'company_admin' as const,
      title: 'Company Administrator',
      icon: Building2,
      summary: 'Submit company verification documents, authorize HR representatives, monitor brand impersonation, and respond to reports.',
    },
    // Shown only to verified platform administrators; Firestore rules enforce the same check.
    ...(isAdminEligible
      ? [
        {
          id: 'admin' as const,
          title: 'Trust Admin',
          icon: ShieldCheck,
          summary: 'Review company filings, adjudicate fraud reports, publish Trust Registry decisions, and run the Adaption AI Lab.',
        },
      ]
      : []),
  ];

  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setSaving(true);
    setError(null);
    try {
      await selectUserRole(selected);
    } catch (err) {
      let message = err instanceof Error ? err.message : 'Could not save your role.';
      try {
        const parsed = JSON.parse(message) as { error?: string };
        if (parsed.error) message = parsed.error;
      } catch {
        /* plain message */
      }
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F3EA] text-[#111A35] flex flex-col vh-swiss-grid">
      <header className="px-6 py-4 border-b border-[#111A35] bg-[#F5F3EA]/95 backdrop-blur-sm flex items-center justify-between">
        <button type="button" onClick={() => navigate('/')} className="focus:outline-none">
          <VeriHireLogo size="md" variant="dark" />
        </button>
        {currentUser && (
          <span className="text-xs font-mono font-semibold text-[#111A35]/70">{currentUser.email}</span>
        )}
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-4xl w-full space-y-8">
          <div className="space-y-2 text-center">
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#111A35]">
              Select Your Workspace Role
            </h1>
            <p className="text-sm text-[#111A35]/75 max-w-xl mx-auto">
              VeriHire enforces role-based access control across candidate compensation vaults, HR verification workflows, and company trust profiles.
            </p>
          </div>

          <div className={`grid gap-5 ${roles.length === 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'}`}>
            {roles.map((r) => {
              const Icon = r.icon;
              const isSelected = selected === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelected(r.id)}
                  className={`text-left rounded-md p-6 transition-all border border-[#111A35] ${isSelected
                    ? 'bg-[#C5F36A] text-[#111A35] shadow-[6px_6px_0px_#111A35] -translate-x-0.5 -translate-y-0.5'
                    : 'bg-[#FFFFFF] text-[#111A35] shadow-[3px_3px_0px_#111A35] hover:bg-[#DCD6FF]'
                    }`}
                >
                  <span
                    className={`w-10 h-10 rounded-sm border border-[#111A35] flex items-center justify-center mb-4 ${isSelected ? 'bg-[#111A35] text-[#C5F36A]' : 'bg-[#F5F3EA] text-[#345BFF]'
                      }`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <h2 className="text-lg font-display font-extrabold text-[#111A35] mb-2">{r.title}</h2>
                  <p className="text-xs text-[#111A35]/80 leading-relaxed">{r.summary}</p>
                </button>
              );
            })}
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirm()}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-sm vh-btn-primary disabled:opacity-50 text-sm font-bold"
            >
              <span>{saving ? 'Configuring Role...' : 'Continue to Dashboard'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          {error && (
            <div role="alert" className="max-w-xl mx-auto p-3 rounded-sm border border-[#111A35] bg-[#FFE4E8] text-xs text-[#7A0F20] break-words">
              {error}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
