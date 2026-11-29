import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, UserCheck, Building2, Shield } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { VeriHireLogo } from '../components/VeriHireLogo';
import { GlassCard } from '../components/ui/GlassCard';

export const AuthPage: React.FC = () => {
  const { signInWithGoogle, enterDemoSandbox, navigate } = useVeriHire();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
      navigate('/onboarding/role');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete Google sign-in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F3EA] text-[#111A35] flex flex-col vh-swiss-grid">
      <header className="px-6 py-4 border-b border-[#111A35] bg-[#F5F3EA]/95 backdrop-blur-sm flex items-center justify-between">
        <button type="button" onClick={() => navigate('/')} className="focus:outline-none">
          <VeriHireLogo size="md" variant="dark" />
        </button>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="text-xs font-bold text-[#111A35] hover:text-[#345BFF] transition-colors"
        >
          ← Back to Home
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-4xl w-full grid md:grid-cols-2 gap-6 items-stretch">
          <GlassCard elevated className="p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="inline-block px-2.5 py-0.5 rounded-sm bg-[#C5F36A] border border-[#111A35] font-mono text-[10px] font-bold uppercase tracking-wider text-[#111A35]">
                LIVE WORKSPACE AUTHENTICATION
              </div>
              <h1 className="text-3xl font-display font-extrabold text-[#111A35]">Sign in to VeriHire</h1>
              <p className="text-sm text-[#111A35]/75 leading-relaxed">
                Authenticate with your verified Google account to persist offer verifications, cryptographic fingerprints, consent grants, and fraud reports in Cloud Firestore.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-xs font-semibold text-[#D91E36]">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleSignIn()}
                className="w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 rounded-sm vh-btn-primary disabled:opacity-50 text-sm font-bold"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? 'Connecting...' : 'Continue with Google'}</span>
              </button>
              <p className="text-xs text-[#111A35]/65 leading-relaxed">
                After signing in, choose your workspace role (Candidate, HR / Recruiter, or Company Administrator) and optionally seed synthetic scenarios.
              </p>
            </div>
          </GlassCard>

          <GlassCard tone="midnight" className="p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="inline-block px-2.5 py-0.5 rounded-sm bg-[#DCD6FF] border border-[#111A35] font-mono text-[10px] font-bold uppercase tracking-wider text-[#111A35]">
                INTERACTIVE SANDBOX · SYNTHETIC DATA
              </div>
              <h2 className="text-2xl font-display font-extrabold text-[#FFFFFF]">
                Explore End-to-End Workflows
              </h2>
              <p className="text-sm text-[#F5F3EA]/75 leading-relaxed">
                Test VeriHire immediately using fictional users, verified & unverified companies, an altered offer, and a duplicate template.
              </p>
            </div>

            <div className="space-y-2.5">
              {[
                { role: 'candidate' as const, label: 'Enter as Demo Candidate (Aarav Mehta)', icon: UserCheck },
                { role: 'hr' as const, label: 'Enter as Demo HR (Priya Nair)', icon: ShieldCheck },
                { role: 'company_admin' as const, label: 'Enter as Demo Company Admin (Vikram Rao)', icon: Building2 },
                { role: 'admin' as const, label: 'Enter as Demo Platform Trust Admin', icon: Shield },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => enterDemoSandbox(item.role)}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-sm bg-[#FFFFFF]/10 hover:bg-[#C5F36A] border border-[#F5F3EA]/25 hover:border-[#111A35] text-sm font-semibold text-[#F5F3EA] hover:text-[#111A35] transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                );
              })}
            </div>
          </GlassCard>
        </div>
      </main>
    </div>
  );
};
