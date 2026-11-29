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
import { Lock, Plus, ShieldOff, Wallet } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { EmptyState } from '../components/ui/EmptyState';
import { formatCurrency, formatDateShort } from '../lib/crypto';

export const CompensationVaultPage: React.FC = () => {
  const {
    compensationRecords,
    accessLogs,
    addManualCompensation,
    revokeCompensationConsent,
    navigate,
  } = useVeriHire();

  const [companyName, setCompanyName] = useState('');
  const [designation, setDesignation] = useState('');
  const [fixedPay, setFixedPay] = useState('');
  const [variablePay, setVariablePay] = useState('');
  const [joiningBonus, setJoiningBonus] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const fixed = Number(fixedPay) || 0;
    const variable = Number(variablePay) || 0;
    const bonus = Number(joiningBonus) || 0;
    await addManualCompensation({
      companyName,
      designation,
      annualCTC: fixed + variable + bonus,
      fixedPay: fixed,
      variablePay: variable,
      joiningBonus: bonus,
      currency,
    });
    setCompanyName('');
    setDesignation('');
    setFixedPay('');
    setVariablePay('');
    setJoiningBonus('');
    setSavedMsg('Record stored privately in your Compensation Vault.');
  };

  const chartData = compensationRecords.map((r) => ({
    name: r.companyName.split(' ').slice(0, 2).join(' '),
    Fixed: r.fixedPay,
    Variable: r.variablePay,
    Bonus: r.joiningBonus,
  }));

  return (
    <WorkspaceLayout
      title="Private Compensation Vault"
      subtitle="Verified salary records remain private by default and require explicit, time-limited candidate consent."
      breadcrumb="Compensation Vault"
    >
      <div className="space-y-6">
        <GlassCard tone="lavender" className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#111A35] font-medium">
            <Lock className="w-4 h-4 text-[#345BFF] shrink-0" />
            <span>
              Privacy Guarantee: Salary figures are strictly private and never published publicly. HR access requires your explicit, expiring consent.
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/consent')}
            className="text-[#345BFF] hover:underline font-bold"
          >
            Manage Consent Requests →
          </button>
        </GlassCard>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <GlassCard className="p-6 space-y-4">
              <h2 className="text-base font-display font-extrabold text-[#111A35]">Compensation Breakdown</h2>
              {chartData.length > 0 ? (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,26,53,0.12)" />
                      <XAxis dataKey="name" stroke="#111A35" fontSize={12} />
                      <YAxis stroke="#111A35" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#111A35',
                          borderRadius: '4px',
                          color: '#111A35',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="Fixed" stackId="a" fill="#345BFF" />
                      <Bar dataKey="Variable" stackId="a" fill="#111A35" />
                      <Bar dataKey="Bonus" stackId="a" fill="#C5F36A" stroke="#111A35" strokeWidth={1} radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-40 flex items-center justify-center text-xs text-[#111A35]/65">
                  No compensation records stored yet.
                </div>
              )}
            </GlassCard>

            <GlassCard className="p-6 space-y-4">
              <h2 className="text-base font-display font-extrabold text-[#111A35]">Stored Records</h2>
              {compensationRecords.length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="Compensation Vault Empty"
                  description="Save compensation data from an analyzed offer report or add a verified record manually."
                />
              ) : (
                <div className="space-y-3">
                  {compensationRecords.map((rec) => (
                    <div key={rec.id} className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-[#111A35]">{rec.companyName}</div>
                          <div className="text-xs text-[#111A35]/70">{rec.designation}</div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-base font-extrabold text-[#345BFF]">
                            {formatCurrency(rec.annualCTC, rec.currency)}
                          </div>
                          <div className="text-[11px] text-[#111A35]/70">
                            Fixed {formatCurrency(rec.fixedPay, rec.currency)} · Var {formatCurrency(rec.variablePay, rec.currency)} · Bonus {formatCurrency(rec.joiningBonus, rec.currency)}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#111A35]/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                        {rec.consentedHrUids.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#0F8B4C]">
                              Shared with {rec.consentedHrUids.length} HR user(s) · Expires {formatDateShort(rec.consentExpiresAt)}
                            </span>
                            {rec.consentedHrUids.map((hrUid) => (
                              <button
                                key={hrUid}
                                type="button"
                                onClick={() => void revokeCompensationConsent(rec.id, hrUid)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[#D91E36] text-xs font-bold"
                              >
                                <ShieldOff className="w-3 h-3" />
                                Revoke {hrUid.slice(0, 12)}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[#111A35]/70 font-medium">Private · Not shared with any HR representative</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <GlassCard className="p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
                <Plus className="w-4 h-4 text-[#345BFF]" />
                <span>Add Verified Compensation Record</span>
              </div>
              <form onSubmit={(e) => void handleAdd(e)} className="space-y-3">
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Employer Name"
                  required
                  className="w-full px-3 py-2 rounded-sm vh-input text-xs"
                />
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Role / Designation"
                  required
                  className="w-full px-3 py-2 rounded-sm vh-input text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    value={fixedPay}
                    onChange={(e) => setFixedPay(e.target.value)}
                    placeholder="Fixed Pay"
                    required
                    className="px-3 py-2 rounded-sm vh-input text-xs font-mono"
                  />
                  <input
                    type="number"
                    min="0"
                    value={variablePay}
                    onChange={(e) => setVariablePay(e.target.value)}
                    placeholder="Variable Pay"
                    className="px-3 py-2 rounded-sm vh-input text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    value={joiningBonus}
                    onChange={(e) => setJoiningBonus(e.target.value)}
                    placeholder="Joining Bonus"
                    className="px-3 py-2 rounded-sm vh-input text-xs font-mono"
                  />
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="px-3 py-2 rounded-sm vh-input text-xs font-semibold"
                  >
                    <option value="USD">USD</option>
                    <option value="INR">INR</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full px-4 py-2.5 rounded-sm vh-btn-primary text-xs font-bold"
                >
                  Save Privately to Vault
                </button>
                {savedMsg && (
                  <div className="p-2.5 rounded-sm bg-[#C5F36A] border border-[#111A35] text-xs font-semibold text-[#111A35]">
                    {savedMsg}
                  </div>
                )}
              </form>
            </GlassCard>

            <GlassCard className="p-6 space-y-3">
              <h3 className="text-base font-display font-extrabold text-[#111A35]">Vault Access History</h3>
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {accessLogs.map((log) => (
                  <div key={log.id} className="pb-2.5 border-b border-[#111A35]/15 last:border-0 text-xs">
                    <div className="flex items-center justify-between text-[#111A35] font-bold">
                      <span>{log.actorName || log.actorUid}</span>
                      <span className="font-mono text-[11px] text-[#111A35]/60">{formatDateShort(log.createdAt)}</span>
                    </div>
                    <p className="text-[#111A35]/75 mt-0.5">{log.action}</p>
                  </div>
                ))}
                {accessLogs.length === 0 && (
                  <div className="text-xs text-[#111A35]/65">No external access events recorded.</div>
                )}
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
};
