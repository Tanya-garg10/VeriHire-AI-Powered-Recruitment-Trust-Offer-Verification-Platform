import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { GitCompare } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { formatCurrency } from '../lib/crypto';

export const DocumentComparisonPage: React.FC = () => {
  const { extractedOffers, verificationReports, navigate } = useVeriHire();
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    extractedOffers.slice(0, 3).map((e) => e.offerId)
  );

  const toggleOffer = (offerId: string) => {
    setSelectedIds((prev) =>
      prev.includes(offerId)
        ? prev.filter((id) => id !== offerId)
        : prev.length < 3
          ? [...prev, offerId]
          : prev
    );
  };

  const compared = useMemo(
    () =>
      extractedOffers
        .filter((e) => selectedIds.includes(e.offerId))
        .map((ext) => ({
          ext,
          rep: verificationReports.find((r) => r.offerId === ext.offerId),
        })),
    [extractedOffers, verificationReports, selectedIds]
  );

  const chartData = compared.map(({ ext }) => ({
    name: ext.companyName.split(' ').slice(0, 2).join(' '),
    Fixed: ext.fixedPay,
    Variable: ext.variablePay,
    Bonus: ext.joiningBonus,
  }));

  return (
    <WorkspaceLayout
      title="Offer Comparison"
      subtitle="Compare up to 3 candidate-owned or authorized offers side-by-side across pay and trust metrics."
      breadcrumb="Compare Offers"
    >
      <div className="space-y-6">
        <GlassCard className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
            <GitCompare className="w-4 h-4 text-[#345BFF]" />
            <span>Select up to 3 offers to compare</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {extractedOffers.map((ext) => {
              const active = selectedIds.includes(ext.offerId);
              return (
                <button
                  key={ext.offerId}
                  type="button"
                  onClick={() => toggleOffer(ext.offerId)}
                  className={`px-3.5 py-1.5 rounded-sm text-xs font-bold border border-[#111A35] transition-colors ${
                    active
                      ? 'bg-[#111A35] text-[#C5F36A] shadow-[2px_2px_0px_#345BFF]'
                      : 'bg-[#F5F3EA] text-[#111A35] hover:bg-[#C5F36A]'
                  }`}
                >
                  {ext.companyName} · {ext.designation}
                </button>
              );
            })}
            {extractedOffers.length === 0 && (
              <EmptyState
                icon={GitCompare}
                title="No offers available"
                description="Analyze at least one offer letter to compare compensation and trust indicators."
                actionLabel="Verify Offer"
                onAction={() => navigate('/verify/upload')}
              />
            )}
          </div>
        </GlassCard>

        {compared.length > 0 && (
          <>
            <GlassCard className="p-6 space-y-4">
              <h2 className="text-base font-display font-extrabold text-[#111A35]">Compensation Structure Comparison</h2>
              <div className="h-64">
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
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Fixed" fill="#345BFF" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="Variable" fill="#111A35" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="Bonus" fill="#C5F36A" stroke="#111A35" strokeWidth={1} radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>

            <GlassCard className="p-6 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-[#111A35] text-xs font-mono uppercase tracking-wider text-[#111A35]/70">
                    <th className="py-3 pr-4 font-bold">Dimension</th>
                    {compared.map(({ ext }) => (
                      <th key={ext.offerId} className="py-3 px-4 font-bold text-[#111A35]">
                        {ext.companyName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#111A35]/15 text-xs">
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#111A35]/70">Designation</td>
                    {compared.map(({ ext }) => (
                      <td key={ext.offerId} className="py-3 px-4 font-bold text-[#111A35]">{ext.designation}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#111A35]/70">Annual CTC</td>
                    {compared.map(({ ext }) => (
                      <td key={ext.offerId} className="py-3 px-4 font-mono font-extrabold tabular-nums text-[#345BFF]">
                        {formatCurrency(ext.annualCTC, ext.currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#111A35]/70">Fixed Pay</td>
                    {compared.map(({ ext }) => (
                      <td key={ext.offerId} className="py-3 px-4 font-mono tabular-nums text-[#111A35]">
                        {formatCurrency(ext.fixedPay, ext.currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#111A35]/70">Variable Pay</td>
                    {compared.map(({ ext }) => (
                      <td key={ext.offerId} className="py-3 px-4 font-mono tabular-nums text-[#111A35]">
                        {formatCurrency(ext.variablePay, ext.currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#111A35]/70">Joining Bonus</td>
                    {compared.map(({ ext }) => (
                      <td key={ext.offerId} className="py-3 px-4 font-mono tabular-nums text-[#111A35]">
                        {formatCurrency(ext.joiningBonus, ext.currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#111A35]/70">Benefits</td>
                    {compared.map(({ ext }) => (
                      <td key={ext.offerId} className="py-3 px-4 text-[#111A35]/75">{ext.benefitsSummary || '—'}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#111A35]/70">Trust Score / Risk</td>
                    {compared.map(({ ext, rep }) => (
                      <td key={ext.offerId} className="py-3 px-4 font-mono font-bold tabular-nums text-[#111A35]">
                        {rep ? `${rep.trustScore}/100 · Risk ${rep.riskScore}/100` : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#111A35]/70">HR Confirmation</td>
                    {compared.map(({ ext, rep }) => (
                      <td key={ext.offerId} className="py-3 px-4">
                        <VerificationBadge status={rep?.authorizedConfirmation || 'unconfirmed'} />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </GlassCard>
          </>
        )}
      </div>
    </WorkspaceLayout>
  );
};
