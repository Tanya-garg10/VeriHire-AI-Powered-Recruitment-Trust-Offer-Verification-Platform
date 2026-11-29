import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, Search, ShieldCheck, Lock } from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { VerificationBadge } from '../components/ui/VerificationBadge';
import { VeriHireLogo } from '../components/VeriHireLogo';
import { PublicVerification } from '../types/verihire';
import { formatDateShort } from '../lib/crypto';

export const QrVerificationPage: React.FC<{ tokenParam?: string }> = ({ tokenParam }) => {
  const {
    mode,
    offerDocuments,
    publicVerifications,
    generateQrVerification,
    toggleQrVerification,
    lookupPublicQr,
    navigate,
  } = useVeriHire();

  const [lookupInput, setLookupInput] = useState(tokenParam || publicVerifications[0]?.token || 'VH-QR-MERIDIAN-8841');
  const [lookedUp, setLookedUp] = useState<PublicVerification | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    const target = tokenParam || publicVerifications[0]?.token || 'VH-QR-MERIDIAN-8841';
    setLookupInput(target);
    void lookupPublicQr(target).then((res) => {
      setLookedUp(res);
      setLookupError(res ? null : `No public verification found for token "${target}".`);
    });
  }, [tokenParam, publicVerifications, lookupPublicQr]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    setLookupError(null);
    const res = await lookupPublicQr(lookupInput.trim());
    if (!res) {
      setLookedUp(null);
      setLookupError(`No public verification found for token "${lookupInput.trim()}".`);
    } else {
      setLookedUp(res);
    }
  };

  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const content = (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6">
        <GlassCard className="lg:col-span-7 p-6 space-y-5">
          <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
            <QrCode className="w-4 h-4 text-[#345BFF]" />
            <span>VeriHire Verify QR Lookup</span>
          </div>
          <p className="text-xs text-[#111A35]/75 leading-relaxed">
            Scanning a VeriHire Verify QR code opens a public verification record displaying only candidate-approved non-sensitive fields. Personal salary figures, phone numbers, and private files are never exposed.
          </p>

          <form onSubmit={(e) => void handleLookup(e)} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#111A35]/55 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Enter verification token (e.g. VH-QR-MERIDIAN-8841)"
                className="w-full pl-9 pr-3 py-2 rounded-sm vh-input text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm vh-btn-primary text-xs font-bold"
            >
              Verify Token
            </button>
          </form>

          {lookupError && (
            <div className="p-3 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-xs font-semibold text-[#D91E36]">
              {lookupError}
            </div>
          )}

          {lookedUp && (
            <div className="p-5 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-mono font-bold text-[#345BFF]">{lookedUp.token}</div>
                  <h2 className="text-lg font-display font-extrabold text-[#111A35] mt-1">{lookedUp.companyName}</h2>
                  <div className="text-sm text-[#111A35]/75">{lookedUp.designation}</div>
                </div>
                <VerificationBadge
                  status={lookedUp.active ? 'verified' : 'revoked'}
                  labelOverride={lookedUp.active ? 'Active QR Record' : 'Revoked by Owner'}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[#111A35]/15">
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#111A35]/60">Verification Status</div>
                  <div className="text-[#111A35] font-bold mt-0.5">{lookedUp.verificationStatus}</div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#111A35]/60">Trust Classification</div>
                  <div className="text-[#111A35] font-bold mt-0.5">{lookedUp.trustClassification}</div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#111A35]/60">Document SHA-256 Prefix</div>
                  <div className="font-mono font-bold text-[#345BFF] mt-0.5">{lookedUp.sha256Prefix || '—'}</div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#111A35]/60">Issued Date</div>
                  <div className="font-mono font-semibold text-[#111A35] mt-0.5">{formatDateShort(lookedUp.issuedAt)}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#111A35]/75 pt-2 border-t border-[#111A35]/15">
                <Lock className="w-3.5 h-3.5 text-[#345BFF] shrink-0" />
                <span>Compensation and personal candidate PII are intentionally excluded from public QR views.</span>
              </div>
            </div>
          )}
        </GlassCard>

        <GlassCard tone="lavender" className="lg:col-span-5 p-6 flex flex-col items-center justify-center space-y-4 text-center">
          {lookedUp ? (
            <>
              <div className="p-4 rounded-sm bg-[#FFFFFF] border-2 border-[#111A35] shadow-[4px_4px_0px_#111A35]">
                <QRCodeSVG value={`${originUrl}/verify-qr/${lookedUp.token}`} size={184} level="M" fgColor="#111A35" />
              </div>
              <div className="space-y-1">
                <div className="font-mono text-xs font-bold text-[#345BFF]">{lookedUp.token}</div>
                <div className="text-xs text-[#111A35]/80 max-w-xs">
                  Scan to verify <span className="font-bold text-[#111A35]">{lookedUp.companyName}</span> offer status.
                </div>
              </div>
            </>
          ) : (
            <div className="text-xs text-[#111A35]/70">Enter a valid token to render its VeriHire Verify QR code.</div>
          )}
        </GlassCard>
      </div>

      {mode !== 'unauthenticated' && (
        <GlassCard className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-display font-extrabold text-[#111A35]">Your Offer QR Codes</h3>
              <p className="text-xs text-[#111A35]/65">Generate or revoke public QR verification links for your analyzed offers</p>
            </div>
            <ShieldCheck className="w-5 h-5 text-[#345BFF]" />
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {offerDocuments.map((offer) => {
              const pv = publicVerifications.find((p) => p.offerId === offer.id);
              return (
                <div key={offer.id} className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-3">
                  <div>
                    <div className="text-sm font-bold text-[#111A35] truncate">{offer.companyName || offer.fileName}</div>
                    <div className="text-xs text-[#111A35]/70 truncate">{offer.designation}</div>
                  </div>
                  {pv ? (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#111A35]/15 text-xs">
                      <button
                        type="button"
                        onClick={() => navigate(`/verify-qr/${pv.token}`)}
                        className="font-mono font-bold text-[#345BFF] hover:underline"
                      >
                        {pv.token}
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleQrVerification(pv.token, !pv.active)}
                        className={`px-2.5 py-1 rounded-sm border border-[#111A35] font-bold ${
                          pv.active ? 'bg-[#FFE4E8] text-[#D91E36]' : 'bg-[#C5F36A] text-[#111A35]'
                        }`}
                      >
                        {pv.active ? 'Disable QR' : 'Re-enable'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void generateQrVerification(offer.id)}
                      className="w-full px-3 py-1.5 rounded-sm vh-btn-secondary text-xs font-bold"
                    >
                      Generate Verify QR
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}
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
          <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#111A35]">VeriHire Verify QR</h1>
          {content}
        </main>
      </div>
    );
  }

  return (
    <WorkspaceLayout
      title="VeriHire Verify QR"
      subtitle="Privacy-safe verification links showing approved status without exposing compensation or PII."
      breadcrumb="QR Verification"
    >
      {content}
    </WorkspaceLayout>
  );
};
