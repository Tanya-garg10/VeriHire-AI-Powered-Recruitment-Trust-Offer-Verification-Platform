import React, { useState } from 'react';
import { Settings, RotateCcw } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';

export const SettingsPage: React.FC = () => {
  const {
    mode,
    currentUser,
    candidateProfile,
    updateCandidateProfile,
    resetDemoSandbox,
    navigate,
  } = useVeriHire();

  const [defaultDays, setDefaultDays] = useState(candidateProfile.defaultConsentDays || 30);
  const [duplicateAlerts, setDuplicateAlerts] = useState(true);
  const [consentAlerts, setConsentAlerts] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateCandidateProfile({ defaultConsentDays: defaultDays });
    setSaved(true);
  };

  return (
    <WorkspaceLayout
      title="Workspace Settings"
      subtitle="Configure consent expiration defaults, alert preferences, and workspace role controls."
      breadcrumb="Settings"
    >
      <div className="max-w-3xl space-y-6">
        <GlassCard className="p-6 space-y-5">
          <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
            <Settings className="w-4 h-4 text-[#345BFF]" />
            <span>Privacy & Smart Alert Preferences</span>
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="flex items-center justify-between gap-4 py-2 border-b border-[#111A35]/15">
              <div>
                <div className="text-sm font-bold text-[#111A35]">Default Compensation Consent Window</div>
                <div className="text-xs text-[#111A35]/65">Automatically expire HR access after selected days</div>
              </div>
              <select
                value={defaultDays}
                onChange={(e) => setDefaultDays(Number(e.target.value))}
                className="px-3 py-1.5 rounded-sm vh-input text-xs font-semibold"
              >
                <option value={7}>7 Days</option>
                <option value={30}>30 Days</option>
                <option value={90}>90 Days</option>
              </select>
            </div>

            <label className="flex items-center justify-between gap-4 py-2 border-b border-[#111A35]/15 cursor-pointer">
              <div>
                <div className="text-sm font-bold text-[#111A35]">Duplicate Fingerprint Alerts</div>
                <div className="text-xs text-[#111A35]/65">Notify when SHA-256 or template similarity exceeds 65%</div>
              </div>
              <input
                type="checkbox"
                checked={duplicateAlerts}
                onChange={(e) => setDuplicateAlerts(e.target.checked)}
                className="w-4 h-4 accent-[#345BFF]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 py-2 border-b border-[#111A35]/15 cursor-pointer">
              <div>
                <div className="text-sm font-bold text-[#111A35]">Consent Expiration Reminders</div>
                <div className="text-xs text-[#111A35]/65">Alert before authorized HR salary access expires</div>
              </div>
              <input
                type="checkbox"
                checked={consentAlerts}
                onChange={(e) => setConsentAlerts(e.target.checked)}
                className="w-4 h-4 accent-[#345BFF]"
              />
            </label>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-sm vh-btn-primary text-xs font-bold"
            >
              Save Preferences
            </button>
            {saved && (
              <div className="p-2.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-xs font-semibold text-[#111A35]">
                Preferences saved.
              </div>
            )}
          </form>
        </GlassCard>

        <GlassCard tone="ivory" className="p-6 space-y-4">
          <div className="text-sm font-display font-extrabold text-[#111A35]">Account & Role Management</div>
          <div className="text-xs text-[#111A35]/75 space-y-1">
            <div>
              Session Mode:{' '}
              <span className="text-[#345BFF] font-bold">
                {mode === 'demo' ? 'Interactive Demo Sandbox' : 'Live Firebase Authenticated'}
              </span>
            </div>
            <div>
              Current Role:{' '}
              <span className="capitalize font-bold text-[#111A35]">{currentUser?.role.replace('_', ' ')}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            {currentUser?.role !== 'admin' && (
              <button
                type="button"
                onClick={() => navigate('/onboarding/role')}
                className="px-4 py-2 rounded-sm vh-btn-secondary text-xs font-bold"
              >
                Switch Workspace Role
              </button>
            )}
            {mode === 'demo' && (
              <button
                type="button"
                onClick={resetDemoSandbox}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm vh-btn-secondary text-xs font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo Sandbox Data
              </button>
            )}
          </div>
        </GlassCard>
      </div>
    </WorkspaceLayout>
  );
};
