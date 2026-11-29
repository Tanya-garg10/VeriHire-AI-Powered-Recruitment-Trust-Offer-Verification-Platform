import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useScroll, useTransform } from 'motion/react';
import {
  ShieldCheck,
  Fingerprint,
  Lock,
  QrCode,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Building2,
  FileSearch,
  Scale,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { VeriHireLogo } from '../components/VeriHireLogo';
import { VerificationBadge } from '../components/ui/VerificationBadge';
import { RiskClassification } from '../types/verihire';

interface MagneticButtonProps {
  children: React.ReactNode;
  onClick: () => void;
  className?: string;
}

const MagneticButton: React.FC<MagneticButtonProps> = ({ children, onClick, className = '' }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 260, damping: 18 });
  const springY = useSpring(y, { stiffness: 260, damping: 18 });

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(dx * 0.14);
    y.set(dy * 0.14);
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.button
      ref={ref}
      type="button"
      style={{ x: springX, y: springY }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.button>
  );
};

export const LandingPage: React.FC = () => {
  const {
    mode,
    navigate,
    enterDemoSandbox,
    companies,
    offerDocuments,
    trustRegistry,
    publicVerifications,
  } = useVeriHire();

  const [previewSample, setPreviewSample] = useState<'legit' | 'suspicious' | 'duplicate'>('legit');
  const [heroTilt, setHeroTilt] = useState({ rx: 0, ry: 0 });
  const scanSectionRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: scanSectionRef,
    offset: ['start end', 'end start'],
  });
  const scrollScanY = useTransform(scrollYProgress, [0.15, 0.8], ['8%', '86%']);

  const verifiedCompaniesCount = companies.filter((c) => c.verificationStatus === 'verified').length;
  const analyzedOffersCount = offerDocuments.length;
  const registryRecordsCount = trustRegistry.length;
  const activeQrCount = publicVerifications.filter((p) => p.active).length;

  const previewMap: Record<
    'legit' | 'suspicious' | 'duplicate',
    {
      company: string;
      domain: string;
      role: string;
      ctc: string;
      refCode: string;
      hash: string;
      trustScore: number;
      riskClassification: RiskClassification;
      authStatus: string;
      duplicateStatus: string;
      companyBadge: string;
      note: string;
      stamp: string;
    }
  > = {
    legit: {
      company: 'Meridian Cloud Systems Pvt. Ltd.',
      domain: 'meridiancloud.io',
      role: 'Senior Backend Engineer',
      ctc: '$148,000 / yr',
      refCode: 'MCS-2026-4418',
      hash: '4f8a92c1...d8e7f6a1',
      trustScore: 92,
      riskClassification: 'low_risk',
      authStatus: 'confirmed_by_company',
      duplicateStatus: '0% Match · Unique',
      companyBadge: 'Verified Corporate Domain',
      note: 'Salary arithmetic ($120k Fixed + $18k Variable + $10k Bonus) reconciles cleanly with HR confirmation.',
      stamp: 'VERIFIED SEAL',
    },
    suspicious: {
      company: 'Apex Horizon Technologies LLC',
      domain: 'hr.apexhorizon.recruit@gmail.com',
      role: 'Staff Cloud Architect',
      ctc: '$240,000* / yr',
      refCode: 'AHT-UNVERIFIED',
      hash: '9c3e71b4...b8c9d02',
      trustScore: 22,
      riskClassification: 'high_risk',
      authStatus: 'flagged',
      duplicateStatus: '18% Structural Variance',
      companyBadge: 'Consumer Email Mismatch',
      note: '$70,000 CTC arithmetic discrepancy detected · Sent via free Gmail account instead of corporate MX.',
      stamp: 'ANOMALY FLAGGED',
    },
    duplicate: {
      company: 'Veloce Global Staffing Group',
      domain: 'veloce-global-careers.example',
      role: 'Lead Platform Engineer',
      ctc: '$195,000 / yr',
      refCode: 'VGS-2026-9901',
      hash: '7b1d45e9...2b1c0d03',
      trustScore: 14,
      riskClassification: 'high_risk',
      authStatus: 'confirmed_fraud',
      duplicateStatus: '94% Template Reuse',
      companyBadge: 'Flagged in Trust Registry',
      note: 'Reused offer template matched across independent filings · Advance-fee onboarding deposit detected.',
      stamp: 'DUPLICATE MATCH',
    },
  };
  const previewData = previewMap[previewSample];

  const handlePrimaryVerify = () => {
    if (mode === 'unauthenticated') {
      navigate('/auth');
    } else {
      navigate('/verify/upload');
    }
  };

  const scrollToHowItWorks = () => {
    const el = document.getElementById('section-01');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F5F3EA] text-[#111A35] overflow-x-hidden">
      {/* Top Navbar — 3 Clean Editorial Zones */}
      <header className="sticky top-0 z-40 border-b border-[#111A35] bg-[#F5F3EA]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="focus:outline-none whitespace-nowrap shrink-0"
          >
            <VeriHireLogo size="md" variant="dark" />
          </button>

          <nav className="hidden lg:flex items-center gap-7 text-[13px] font-semibold text-[#111A35]/80">
            <a href="#section-01" className="hover:text-[#345BFF] transition-colors whitespace-nowrap shrink-0">
              Product
            </a>
            <a href="#section-02" className="hover:text-[#345BFF] transition-colors whitespace-nowrap shrink-0">
              Duplicates
            </a>
            <a href="#section-03" className="hover:text-[#345BFF] transition-colors whitespace-nowrap shrink-0">
              Privacy & QR
            </a>
            <a href="#section-04" className="hover:text-[#345BFF] transition-colors whitespace-nowrap shrink-0">
              For Companies
            </a>
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="hover:text-[#345BFF] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          </nav>

          <div className="shrink-0">
            <MagneticButton
              onClick={handlePrimaryVerify}
              className="px-4 py-2 rounded-sm vh-btn-primary text-[13px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <span>{mode === 'unauthenticated' ? 'Verify Your Offer' : 'Open Workspace'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </MagneticButton>
          </div>
        </div>
      </header>

      {/* HERO SECTION — Asymmetrical Editorial + 3D Floating Offer & Holographic Seal */}
      <section className="relative vh-swiss-grid border-b border-[#111A35]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-sm bg-[#DCD6FF] border border-[#111A35] font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#111A35]">
                <Sparkles className="w-3.5 h-3.5 text-[#345BFF]" />
                <span>THE FUTURE OF RECRUITMENT TRUST</span>
              </div>

              <h1 className="text-4xl sm:text-5xl xl:text-[62px] font-display font-extrabold leading-[1.02] tracking-tight text-[#111A35]">
                An Offer Should Be More Than Just A{' '}
                <span className="inline-block mt-1 px-4 py-1 bg-[#C5F36A] border-2 border-[#111A35] shadow-[6px_6px_0px_#111A35] text-[#111A35] text-[1.08em] leading-none">
                  Promise.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[#111A35]/80 leading-relaxed max-w-xl font-medium">
                Meet VeriHire — the intelligence layer making recruitment transparent, verified, and trustworthy.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <MagneticButton
                  onClick={handlePrimaryVerify}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-sm vh-btn-primary text-sm font-bold whitespace-nowrap shrink-0"
                >
                  <span>Verify Your Offer</span>
                  <ArrowRight className="w-4 h-4" />
                </MagneticButton>
                <MagneticButton
                  onClick={scrollToHowItWorks}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-sm vh-btn-secondary text-sm font-bold whitespace-nowrap shrink-0"
                >
                  <span>Discover How It Works</span>
                </MagneticButton>
              </div>

              {/* Real Application Data Strip */}
              <div className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#111A35]">
                <div>
                  <div className="text-2xl font-display font-extrabold tabular-nums text-[#111A35]">
                    {verifiedCompaniesCount}
                  </div>
                  <div className="text-[11px] font-mono uppercase text-[#111A35]/65">
                    Verified Companies
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-display font-extrabold tabular-nums text-[#111A35]">
                    {analyzedOffersCount}
                  </div>
                  <div className="text-[11px] font-mono uppercase text-[#111A35]/65">
                    Offers Analyzed
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-display font-extrabold tabular-nums text-[#111A35]">
                    {registryRecordsCount}
                  </div>
                  <div className="text-[11px] font-mono uppercase text-[#111A35]/65">
                    Registry Records
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-display font-extrabold tabular-nums text-[#345BFF]">
                    {activeQrCount}
                  </div>
                  <div className="text-[11px] font-mono uppercase text-[#111A35]/65">
                    Active Verify QRs
                  </div>
                </div>
              </div>
            </div>

            {/* Right Asymmetrical 3D-Inspired Visual Composition */}
            <div
              className="lg:col-span-6 vh-perspective"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const px = (e.clientX - rect.left) / rect.width - 0.5;
                const py = (e.clientY - rect.top) / rect.height - 0.5;
                setHeroTilt({ rx: -py * 8, ry: px * 10 });
              }}
              onMouseLeave={() => setHeroTilt({ rx: 0, ry: 0 })}
            >
              {/* Sample Mode Switcher Above 3D Stage */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#111A35]/70">
                  Interactive Offer Specimen
                </span>
                <div className="inline-flex border border-[#111A35] bg-[#FFFFFF] rounded-sm p-0.5 shadow-[2px_2px_0px_#111A35]">
                  {(['legit', 'suspicious', 'duplicate'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setPreviewSample(tab)}
                      className={`px-3 py-1 text-xs font-mono font-bold rounded-sm transition-colors ${
                        previewSample === tab
                          ? 'bg-[#111A35] text-[#C5F36A]'
                          : 'text-[#111A35]/70 hover:text-[#111A35]'
                      }`}
                    >
                      {tab === 'legit' ? 'Verified' : tab === 'suspicious' ? 'Altered' : 'Duplicate'}
                    </button>
                  ))}
                </div>
              </div>

              <motion.div
                animate={{ rotateX: heroTilt.rx, rotateY: heroTilt.ry }}
                transition={{ type: 'spring', stiffness: 180, damping: 20 }}
                className="relative py-4"
                style={{ transformStyle: 'preserve-3d' }}
              >
                {/* Background Accent Plate */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-6 top-8 bottom-2 rounded-md bg-[#DCD6FF] border border-[#111A35] -rotate-2"
                />

                {/* Main Floating Employment Offer Document */}
                <div className="relative rounded-md bg-[#FFFFFF] border-2 border-[#111A35] shadow-[8px_8px_0px_#111A35] overflow-hidden">
                  {/* Animated Scanning Laser Line */}
                  <div
                    aria-hidden="true"
                    className="vh-scan-beam absolute inset-x-0 z-20 pointer-events-none flex items-center"
                  >
                    <div className="w-full h-[2px] bg-[#345BFF] shadow-[0_0_12px_rgba(52,91,255,0.85)]" />
                    <span className="absolute right-3 -top-5 px-1.5 py-0.5 rounded-sm bg-[#345BFF] text-white font-mono text-[9px] font-bold uppercase tracking-wider">
                      AI SCAN ACTIVE
                    </span>
                  </div>

                  {/* Document Chrome */}
                  <div className="px-5 py-3 bg-[#111A35] text-[#F5F3EA] flex items-center justify-between border-b border-[#111A35]">
                    <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#C5F36A]" />
                      <span>SPECIMEN // {previewData.refCode}</span>
                    </div>
                    <VerificationBadge status={previewData.authStatus} />
                  </div>

                  {/* Offer Body */}
                  <div className="p-6 space-y-5 relative">
                    <div className="flex flex-wrap items-start justify-between gap-4 pr-16">
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-wider text-[#345BFF] font-bold">
                          Official Employment Offer
                        </div>
                        <h3 className="text-xl font-display font-extrabold text-[#111A35] mt-1">
                          {previewData.company}
                        </h3>
                        <p className="text-xs font-mono text-[#111A35]/70 mt-0.5">
                          {previewData.domain}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-sm bg-[#F5F3EA] border border-[#111A35]">
                        <div className="font-mono text-[10px] uppercase text-[#111A35]/65">Role</div>
                        <div className="font-bold text-[#111A35] mt-0.5 truncate">{previewData.role}</div>
                      </div>
                      <div className="p-3 rounded-sm bg-[#C5F36A]/55 border border-[#111A35]">
                        <div className="font-mono text-[10px] uppercase text-[#111A35]/75">Stated CTC</div>
                        <div className="font-mono font-extrabold text-[#111A35] tabular-nums mt-0.5">
                          {previewData.ctc}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#111A35]/80 leading-relaxed border-l-2 border-[#345BFF] pl-3">
                      {previewData.note}
                    </p>

                    <div className="grid grid-cols-2 gap-3 pt-1 text-[11px]">
                      <div className="p-2.5 rounded-sm bg-[#F5F3EA] border border-[#111A35]">
                        <div className="font-mono text-[10px] uppercase text-[#111A35]/60">
                          Duplicate Fingerprint
                        </div>
                        <div className="font-mono font-bold text-[#111A35] mt-0.5 truncate">
                          {previewData.duplicateStatus}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-sm bg-[#F5F3EA] border border-[#111A35]">
                        <div className="font-mono text-[10px] uppercase text-[#111A35]/60">
                          Company Identity
                        </div>
                        <div className="font-semibold text-[#111A35] mt-0.5 truncate">
                          {previewData.companyBadge}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#111A35]/20 flex items-center justify-between font-mono text-[11px]">
                      <span className="text-[#111A35]/70">SHA-256: {previewData.hash}</span>
                      <button
                        type="button"
                        onClick={() => enterDemoSandbox('candidate')}
                        className="font-bold text-[#345BFF] hover:underline inline-flex items-center gap-1"
                      >
                        Inspect Live <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Floating Holographic / Geometric Verification Seal (Top Right) */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 26, repeat: Infinity, ease: 'linear' }}
                  className="hidden sm:flex absolute -top-5 -right-4 z-30 w-24 h-24 items-center justify-center pointer-events-none"
                >
                  <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-[3px_3px_0px_#111A35]">
                    <defs>
                      <linearGradient id="vhHoloSeal" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#C5F36A" />
                        <stop offset="50%" stopColor="#DCD6FF" />
                        <stop offset="100%" stopColor="#345BFF" />
                      </linearGradient>
                    </defs>
                    <circle cx="60" cy="60" r="54" fill="url(#vhHoloSeal)" stroke="#111A35" strokeWidth="2.5" />
                    <circle
                      cx="60"
                      cy="60"
                      r="43"
                      fill="#111A35"
                      stroke="#C5F36A"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                    />
                    <path
                      id="sealTextPath"
                      d="M 60, 60 m -33, 0 a 33,33 0 1,1 66,0 a 33,33 0 1,1 -66,0"
                      fill="none"
                    />
                    <text fill="#F5F3EA" fontSize="8.3" fontWeight="700" fontFamily="JetBrains Mono, monospace" letterSpacing="2">
                      <textPath href="#sealTextPath">
                        VERIHIRE • TRUST VERIFIED •
                      </textPath>
                    </text>
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <ShieldCheck className="w-7 h-7 text-[#C5F36A]" />
                  </div>
                </motion.div>

                {/* Floating Trust Score Stamp (Bottom Left) */}
                <motion.div
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                  className="hidden sm:flex absolute -bottom-4 -left-4 z-30 px-4 py-2.5 rounded-sm bg-[#C5F36A] border-2 border-[#111A35] shadow-[4px_4px_0px_#111A35] items-center gap-3"
                >
                  <div>
                    <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#111A35]/75">
                      TRUST SCORE
                    </div>
                    <div className="font-display text-xl font-extrabold tabular-nums text-[#111A35] leading-none">
                      {previewData.trustScore}
                      <span className="text-xs font-mono">/100</span>
                    </div>
                  </div>
                  <div className="h-7 w-[1.5px] bg-[#111A35]/30" />
                  <div className="font-mono text-[10px] font-bold uppercase text-[#111A35]">
                    {previewData.stamp}
                  </div>
                </motion.div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 01 — MIDNIGHT BLUE (#111A35) — Scroll-Animated Document Forensics */}
      <section
        id="section-01"
        ref={scanSectionRef}
        className="bg-[#111A35] text-[#F5F3EA] vh-swiss-grid-dark border-b border-[#111A35]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-20 lg:py-28">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            {/* Editorial Number & Argument */}
            <div className="lg:col-span-5 space-y-6">
              <div className="font-display text-6xl sm:text-7xl font-extrabold text-[#C5F36A] tracking-tighter leading-none">
                01
              </div>
              <h2 className="text-3xl sm:text-5xl font-display font-extrabold text-[#FFFFFF] leading-[1.06]">
                01 — Verify What Matters.
              </h2>
              <p className="text-sm sm:text-base text-[#F5F3EA]/80 leading-relaxed">
                Before you resign from a current job or relocate, VeriHire inspects every line of an offer letter: compensation arithmetic, signatory authenticity, corporate domain MX records, and suspicious fee clauses.
              </p>

              <div className="space-y-3 pt-2">
                {[
                  {
                    icon: FileSearch,
                    title: 'Multimodal OCR & Arithmetic Audit',
                    desc: 'Reconciles Annual CTC against fixed, variable, and bonus sums automatically.',
                  },
                  {
                    icon: Building2,
                    title: 'Live Corporate Domain & MX Diagnostics',
                    desc: 'Separates verified corporate senders from free webmail impersonators.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="p-4 rounded-sm bg-[#FFFFFF]/5 border border-[#F5F3EA]/20 flex items-start gap-3"
                    >
                      <span className="w-8 h-8 rounded-sm bg-[#C5F36A] text-[#111A35] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="text-sm font-bold text-[#FFFFFF]">{item.title}</div>
                        <p className="text-xs text-[#F5F3EA]/70 mt-0.5 leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Scroll-Driven Forensic Scanner Canvas */}
            <div className="lg:col-span-7">
              <div className="relative rounded-md bg-[#FFFFFF] text-[#111A35] border-2 border-[#C5F36A] shadow-[8px_8px_0px_#C5F36A] overflow-hidden">
                {/* Scroll-driven horizontal scanner bar */}
                <motion.div
                  style={{ top: scrollScanY }}
                  aria-hidden="true"
                  className="absolute inset-x-0 z-20 pointer-events-none flex items-center"
                >
                  <div className="w-full h-[3px] bg-[#345BFF] shadow-[0_0_16px_rgba(52,91,255,0.9)]" />
                  <span className="absolute left-4 -top-6 px-2 py-0.5 rounded-sm bg-[#C5F36A] border border-[#111A35] font-mono text-[10px] font-bold text-[#111A35]">
                    SCROLL SCANNER // LINE AUDIT
                  </span>
                </motion.div>

                <div className="px-6 py-3.5 bg-[#DCD6FF] border-b border-[#111A35] flex items-center justify-between text-xs font-mono font-bold">
                  <span>Apex_Horizon_Architect_Offer.pdf</span>
                  <span className="px-2 py-0.5 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-[#D91E36]">
                    RISK SCORE 78/100
                  </span>
                </div>

                <div className="p-6 sm:p-8 space-y-5">
                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-sm bg-[#F5F3EA] border border-[#111A35]">
                      <div className="font-mono text-[10px] uppercase text-[#111A35]/65">
                        Employer Header
                      </div>
                      <div className="font-bold text-[#111A35] mt-1">
                        Apex Horizon Technologies LLC
                      </div>
                    </div>
                    <div className="p-3.5 rounded-sm bg-[#FFE4E8] border border-[#111A35]">
                      <div className="font-mono text-[10px] uppercase text-[#D91E36] font-bold">
                        Sender Domain Mismatch
                      </div>
                      <div className="font-mono font-bold text-[#111A35] mt-1">
                        hr.apexhorizon.recruit@gmail.com
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-sm bg-[#FFE4E8] border border-[#111A35] space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#D91E36]">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Inline Arithmetic Discrepancy Flagged ($70,000 Delta)</span>
                    </div>
                    <div className="font-mono text-xs bg-[#FFFFFF] border border-[#111A35] px-3 py-2 rounded-sm">
                      Stated CTC: $240,000 ≠ Fixed ($135,000) + Variable ($25,000) + Bonus ($10,000) = $170,000
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-sm bg-[#F5F3EA] border border-[#111A35] flex items-center justify-between">
                      <span className="font-semibold">Document Integrity</span>
                      <VerificationBadge status="flagged" />
                    </div>
                    <div className="p-3 rounded-sm bg-[#F5F3EA] border border-[#111A35] flex items-center justify-between">
                      <span className="font-semibold">HR Confirmation</span>
                      <VerificationBadge status="unconfirmed" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 02 — WARM IVORY (#F5F3EA) — Detect What Doesn't (Duplicate Fingerprinting) */}
      <section id="section-02" className="bg-[#F5F3EA] text-[#111A35] border-b border-[#111A35]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-20 lg:py-28">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            {/* Left Visual: Cryptographic Fingerprint Matrix */}
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="p-6 sm:p-7 rounded-md bg-[#FFFFFF] border-2 border-[#111A35] shadow-[8px_8px_0px_#111A35] space-y-5">
                <div className="flex items-center justify-between border-b border-[#111A35] pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-sm bg-[#345BFF] text-white border border-[#111A35] flex items-center justify-center">
                      <Fingerprint className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[#111A35]/65">
                        ZERO-PII HASH ENGINE
                      </div>
                      <div className="font-display font-bold text-sm text-[#111A35]">
                        Template Reuse Signature
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-sm bg-[#FFE4E8] border border-[#111A35] font-mono text-xs font-bold text-[#D91E36]">
                    94% MATCH
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="p-4 rounded-sm bg-[#F5F3EA] border border-[#111A35] space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-bold text-[#345BFF]">SPECIMEN A // VGS-2026-9901</span>
                      <span className="text-[#111A35]/65">7b1d45e9...2b1c0d03</span>
                    </div>
                    <p className="text-[#111A35]/80 font-mono text-[11px]">
                      &ldquo;...remit refundable onboarding verification deposit of $450 within 24 hours...&rdquo;
                    </p>
                  </div>

                  <div className="flex items-center justify-center">
                    <span className="px-3 py-1 rounded-sm bg-[#C5F36A] border border-[#111A35] font-mono text-[10px] font-bold uppercase tracking-wider">
                      Irreversible SHA-256 + Normalized Bigram Match
                    </span>
                  </div>

                  <div className="p-4 rounded-sm bg-[#DCD6FF] border border-[#111A35] space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-bold text-[#111A35]">PRIOR SIGHTING (REDACTED OWNER)</span>
                      <span className="font-bold text-[#D91E36]">4x Flagged</span>
                    </div>
                    <p className="text-[#111A35]/85 text-xs">
                      Candidate names, salaries, and PDFs of prior reporters stay strictly isolated—only structural pattern flags are surfaced.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Editorial Number & Copy */}
            <div className="lg:col-span-6 order-1 lg:order-2 space-y-6">
              <div className="font-display text-6xl sm:text-7xl font-extrabold text-[#345BFF] tracking-tighter leading-none">
                02
              </div>
              <h2 className="text-3xl sm:text-5xl font-display font-extrabold text-[#111A35] leading-[1.06]">
                02 — Detect What Doesn&apos;t.
              </h2>
              <p className="text-sm sm:text-base text-[#111A35]/80 leading-relaxed">
                Scam rings recycle identical offer templates across dozens of candidates while swapping only names and dates. VeriHire computes client-side SHA-256 hashes and normalized text signatures to catch duplicate fraud without ever exposing another person&apos;s offer letter.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => enterDemoSandbox('candidate')}
                  className="px-5 py-2.5 rounded-sm vh-btn-primary text-xs font-bold inline-flex items-center gap-2"
                >
                  <span>Inspect Duplicate Engine</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 03 — MIDNIGHT BLUE (#111A35) — Share Only What You Choose */}
      <section id="section-03" className="bg-[#111A35] text-[#F5F3EA] border-b border-[#111A35]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-20 lg:py-28">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="font-display text-6xl sm:text-7xl font-extrabold text-[#DCD6FF] tracking-tighter leading-none">
                03
              </div>
              <h2 className="text-3xl sm:text-5xl font-display font-extrabold text-[#FFFFFF] leading-[1.06]">
                03 — Share Only What You Choose.
              </h2>
              <p className="text-sm sm:text-base text-[#F5F3EA]/80 leading-relaxed">
                Original offer PDFs and salary figures stay encrypted in your Compensation Vault. Grant time-bound HR consent for specific requests, revoke access in one click, or share a public Verify QR card that proves offer authenticity with zero salary leakage.
              </p>

              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-sm bg-[#DCD6FF] text-[#111A35] border border-[#111A35] shadow-[4px_4px_0px_#C5F36A] space-y-1.5">
                  <Lock className="w-4 h-4 text-[#345BFF]" />
                  <div className="text-sm font-bold">Time-Bound Consent</div>
                  <p className="text-xs text-[#111A35]/80">
                    Approve 7, 30, or 90-day HR access windows and inspect every access log.
                  </p>
                </div>
                <div className="p-4 rounded-sm bg-[#C5F36A] text-[#111A35] border border-[#111A35] shadow-[4px_4px_0px_#FFFFFF] space-y-1.5">
                  <QrCode className="w-4 h-4 text-[#111A35]" />
                  <div className="text-sm font-bold">Non-PII Verify QR</div>
                  <p className="text-xs text-[#111A35]/80">
                    Public QR verifies company, role, and trust status—never compensation.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Asymmetric Interactive Card Composition */}
            <div className="lg:col-span-6">
              <div className="rounded-md bg-[#F5F3EA] text-[#111A35] border-2 border-[#C5F36A] p-6 sm:p-8 shadow-[8px_8px_0px_#345BFF] space-y-5">
                <div className="flex items-center justify-between border-b border-[#111A35] pb-4">
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#345BFF]">
                      PUBLIC VERIFY QR PAYLOAD
                    </div>
                    <div className="font-display font-extrabold text-lg text-[#111A35]">
                      Selective Disclosure Card
                    </div>
                  </div>
                  <QrCode className="w-8 h-8 text-[#111A35]" />
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded-sm bg-[#FFFFFF] border border-[#111A35] flex items-center justify-between">
                    <span className="font-mono text-[#111A35]/70">Employer</span>
                    <span className="font-bold">Meridian Cloud Systems Pvt. Ltd.</span>
                  </div>
                  <div className="p-3 rounded-sm bg-[#FFFFFF] border border-[#111A35] flex items-center justify-between">
                    <span className="font-mono text-[#111A35]/70">Verification State</span>
                    <VerificationBadge status="confirmed_by_company" />
                  </div>
                  <div className="p-3 rounded-sm bg-[#DCD6FF] border border-[#111A35] flex items-center justify-between">
                    <span className="font-mono font-bold text-[#111A35]">Salary & Private PDF</span>
                    <span className="inline-flex items-center gap-1 font-mono font-bold text-[#111A35]">
                      <Lock className="w-3 h-3" /> REDACTED BY DEFAULT
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('/verify-qr')}
                    className="px-4 py-2 rounded-sm vh-btn-primary text-xs font-bold"
                  >
                    Try Live QR Verify
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/trust-registry')}
                    className="px-4 py-2 rounded-sm vh-btn-secondary text-xs font-bold"
                  >
                    Open Trust Registry
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 04 — WARM IVORY (#F5F3EA) — Build a More Trusted Hiring World */}
      <section id="section-04" className="bg-[#F5F3EA] text-[#111A35] border-b border-[#111A35]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-20 lg:py-28 space-y-12">
          <div className="grid lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-4">
              <div className="font-display text-6xl sm:text-7xl font-extrabold text-[#111A35] tracking-tighter leading-none">
                04
              </div>
              <h2 className="text-3xl sm:text-5xl font-display font-extrabold text-[#111A35] leading-[1.06]">
                04 — Build a More Trusted Hiring World.
              </h2>
            </div>
            <div className="lg:col-span-5">
              <p className="text-sm sm:text-base text-[#111A35]/80 leading-relaxed">
                AI flags structural anomalies, never blacklists companies on its own. Every Trust Registry listing requires corroborated evidence and supports formal company review and appeals.
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                role: 'candidate' as const,
                tag: '01 / CANDIDATES',
                title: 'Verify Before You Resign',
                desc: 'Run forensic offer scans, compare CTC structures side-by-side, and control salary sharing with time-bound consent.',
                cta: 'Open Candidate Sandbox',
                bg: 'bg-[#FFFFFF]',
              },
              {
                role: 'hr' as const,
                tag: '02 / HR & RECRUITERS',
                title: 'Confirm Offers & Domain Identity',
                desc: 'Authenticate your corporate MX domain, confirm candidate-shared offers, and request verified prior compensation safely.',
                cta: 'Open HR Sandbox',
                bg: 'bg-[#DCD6FF]',
              },
              {
                role: 'company_admin' as const,
                tag: '03 / COMPANIES',
                title: 'Defend Your Hiring Brand',
                desc: 'Verify corporate credentials, authorize official HR representatives, and respond to impersonation alerts with evidence.',
                cta: 'Open Company Sandbox',
                bg: 'bg-[#C5F36A]',
              },
            ].map((item) => (
              <div
                key={item.tag}
                className={`p-7 rounded-md border-2 border-[#111A35] shadow-[6px_6px_0px_#111A35] flex flex-col justify-between space-y-6 ${item.bg}`}
              >
                <div className="space-y-3">
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#111A35]/75">
                    {item.tag}
                  </div>
                  <h3 className="text-xl font-display font-extrabold text-[#111A35]">{item.title}</h3>
                  <p className="text-sm text-[#111A35]/85 leading-relaxed">{item.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => enterDemoSandbox(item.role)}
                  className="inline-flex items-center justify-between px-4 py-2.5 rounded-sm bg-[#111A35] text-[#F5F3EA] hover:bg-[#345BFF] text-xs font-bold transition-colors"
                >
                  <span>{item.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Editorial Final Conversion Banner */}
          <div className="p-8 sm:p-12 rounded-md bg-[#111A35] text-[#F5F3EA] border-2 border-[#111A35] shadow-[8px_8px_0px_#C5F36A] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-[#C5F36A]">
                <Scale className="w-4 h-4" />
                <span>Trust, Reimagined.</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-[#FFFFFF] tracking-tight">
                Every Offer. Verified. Every Hire. Trusted.
              </h2>
              <p className="text-sm text-[#F5F3EA]/75">
                Upload an offer letter for Gemini forensic verification or explore every role inside the interactive sandbox.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <MagneticButton
                onClick={handlePrimaryVerify}
                className="px-6 py-3.5 rounded-sm bg-[#C5F36A] text-[#111A35] border border-[#111A35] font-bold text-sm inline-flex items-center gap-2 hover:bg-[#FFFFFF] transition-colors"
              >
                <span>Verify Your Offer</span>
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>
              <button
                type="button"
                onClick={() => enterDemoSandbox('candidate')}
                className="px-6 py-3.5 rounded-sm border border-[#F5F3EA]/40 text-[#F5F3EA] hover:border-[#C5F36A] hover:text-[#C5F36A] text-sm font-bold transition-colors"
              >
                Launch Sandbox
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="bg-[#111A35] text-[#F5F3EA] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <VeriHireLogo size="sm" variant="light" />
            <span className="text-[#F5F3EA]/65">· Every Offer. Verified. Every Hire. Trusted.</span>
          </div>
          <div className="flex flex-wrap items-center gap-6 font-medium text-[#F5F3EA]/80">
            <button type="button" onClick={() => navigate('/trust-registry')} className="hover:text-[#C5F36A] transition-colors">
              Trust Registry
            </button>
            <button type="button" onClick={() => navigate('/verify-qr')} className="hover:text-[#C5F36A] transition-colors">
              QR Verification
            </button>
            <button type="button" onClick={() => navigate('/legal')} className="hover:text-[#C5F36A] transition-colors">
              Privacy & Governance
            </button>
            <button type="button" onClick={() => navigate('/auth')} className="hover:text-[#C5F36A] transition-colors">
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
