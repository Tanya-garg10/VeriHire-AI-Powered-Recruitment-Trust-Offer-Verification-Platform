import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Fingerprint,
  FileText,
  Sparkles,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  ScanLine,
} from 'lucide-react';
import { useVeriHire, computeSha256Hex } from '../context/VeriHireContext';
import { SAMPLE_OFFER_TEXTS } from '../data/demoData';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { DocumentUploader } from '../components/ui/DocumentUploader';
import { VerificationBadge } from '../components/ui/VerificationBadge';

const ANALYSIS_STAGES = [
  'Extracting document information',
  'Checking document integrity',
  'Analyzing company details',
  'Detecting duplicate patterns',
  'Generating verification report',
];

export const OfferUploadPage: React.FC = () => {
  const { analyzeAndSaveOffer, fingerprints, geminiConfigured, navigate } = useVeriHire();

  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('text/plain');
  const [fileBase64, setFileBase64] = useState<string | undefined>(undefined);
  const [textContent, setTextContent] = useState('');
  const [localHash, setLocalHash] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeStage, setActiveStage] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!analyzing) {
      setActiveStage(0);
      return;
    }
    const interval = setInterval(() => {
      setActiveStage((prev) => (prev < ANALYSIS_STAGES.length - 1 ? prev + 1 : prev));
    }, 650);
    return () => clearInterval(interval);
  }, [analyzing]);

  const handleFileSelected = async (file: File) => {
    setError(null);
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'text/plain'];
    if (!allowed.includes(file.type) && !file.name.match(/\.(pdf|png|jpe?g|txt)$/i)) {
      setError('Unsupported file format. Please upload a PDF, PNG, JPG, or TXT offer document.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('File exceeds 15MB maximum limit.');
      return;
    }

    setUploadProgress(25);
    setFileName(file.name);
    setMimeType(file.type || 'application/pdf');
    const buffer = await file.arrayBuffer();
    setUploadProgress(65);
    const hash = await computeSha256Hex(buffer);
    setLocalHash(hash);

    if (file.type === 'text/plain') {
      const txt = new TextDecoder().decode(buffer);
      setTextContent(txt);
      setFileBase64(undefined);
    } else {
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i += 1) {
        binary += String.fromCharCode(bytes[i]);
      }
      setFileBase64(btoa(binary));
    }
    setUploadProgress(100);
  };

  const loadSample = async (key: 'legitimate' | 'suspicious' | 'duplicate') => {
    setError(null);
    const sample = SAMPLE_OFFER_TEXTS[key];
    setFileName(sample.fileName);
    setMimeType('text/plain');
    setFileBase64(undefined);
    setTextContent(sample.text);
    const enc = new TextEncoder().encode(sample.text);
    const hash = await computeSha256Hex(enc.buffer as ArrayBuffer);
    setLocalHash(hash);
    setUploadProgress(100);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileBase64 && !textContent.trim()) {
      setError('Upload a PDF/PNG/JPG file or paste offer letter text first.');
      return;
    }
    setAnalyzing(true);
    setActiveStage(0);
    setError(null);

    try {
      const minStagePromise = new Promise((resolve) => setTimeout(resolve, 2600));
      const [result] = await Promise.all([
        analyzeAndSaveOffer({
          fileName: fileName || 'Uploaded_Offer_Letter.txt',
          mimeType,
          fileBase64,
          textContent: textContent.trim() || undefined,
        }),
        minStagePromise,
      ]);
      setActiveStage(ANALYSIS_STAGES.length - 1);
      navigate(`/verify/results/${result.offerId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
      setAnalyzing(false);
    }
  };

  const matchingExistingHash = localHash
    ? fingerprints.find((f) => f.sha256Hash === localHash)
    : undefined;

  return (
    <WorkspaceLayout
      title="Document Intelligence Scanner"
      subtitle="Upload or load an offer document for live visual scanning, cryptographic hashing, and forensic risk verification."
      breadcrumb="Verify Offer"
    >
      {analyzing ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Live Animated Document Sheet Being Scanned */}
          <GlassCard elevated className="lg:col-span-7 overflow-hidden">
            <div className="px-5 py-3 bg-[#111A35] text-[#F5F3EA] flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-xs font-bold">
                <ScanLine className="w-4 h-4 text-[#C5F36A]" />
                <span>LIVE SCAN // {fileName || 'Offer_Document'}</span>
              </div>
              <span className="px-2 py-0.5 rounded-sm bg-[#C5F36A] text-[#111A35] font-mono text-[10px] font-bold">
                STAGE {activeStage + 1}/5
              </span>
            </div>
            <div className="relative p-6 bg-[#F5F3EA] min-h-[360px] overflow-hidden">
              <div
                aria-hidden="true"
                className="vh-scan-beam absolute inset-x-0 z-20 pointer-events-none"
              >
                <div className="w-full h-[3px] bg-[#345BFF] shadow-[0_0_14px_rgba(52,91,255,0.9)]" />
              </div>
              <div className="p-6 rounded-sm bg-[#FFFFFF] border border-[#111A35] shadow-[3px_3px_0px_#111A35] font-mono text-xs text-[#111A35]/80 whitespace-pre-wrap leading-relaxed max-h-[340px] overflow-hidden">
                {textContent
                  ? textContent
                  : `Binary Document Queued: ${fileName}\nMIME Type: ${mimeType}\nSHA-256 Digest: ${localHash || 'Computing...'}\n\nRunning Gemini multimodal OCR & structural integrity audit...`}
              </div>
            </div>
          </GlassCard>

          {/* Right: 5-Stage Visual Pipeline */}
          <GlassCard tone="midnight" className="lg:col-span-5 p-6 sm:p-7 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-sm bg-[#C5F36A] text-[#111A35] flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C5F36A]">
                  FORENSIC PIPELINE ACTIVE
                </div>
                <h2 className="text-base font-display font-bold text-[#FFFFFF]">
                  Inspecting Offer Structure
                </h2>
              </div>
            </div>

            <div className="space-y-2.5">
              {ANALYSIS_STAGES.map((stage, idx) => {
                const done = idx < activeStage;
                const current = idx === activeStage;
                return (
                  <motion.div
                    key={stage}
                    initial={{ opacity: 0.5, x: -4 }}
                    animate={{ opacity: idx <= activeStage ? 1 : 0.45, x: 0 }}
                    className={`p-3 rounded-sm border flex items-center justify-between gap-3 text-xs transition-colors ${
                      done
                        ? 'bg-[#C5F36A] border-[#C5F36A] text-[#111A35] font-bold'
                        : current
                          ? 'bg-[#345BFF] border-[#FFFFFF] text-[#FFFFFF] font-bold'
                          : 'bg-[#FFFFFF]/5 border-[#F5F3EA]/20 text-[#F5F3EA]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : current ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <span className="w-4 h-4 rounded-sm border border-current shrink-0" />
                      )}
                      <span>{stage}</span>
                    </div>
                    <span className="font-mono text-[10px] uppercase">
                      {done ? 'Done' : current ? 'Active' : 'Queued'}
                    </span>
                  </motion.div>
                );
              })}
            </div>

            <div className="text-xs text-[#F5F3EA]/75 flex items-start gap-2 pt-3 border-t border-[#F5F3EA]/15">
              <ShieldCheck className="w-4 h-4 text-[#C5F36A] shrink-0 mt-0.5" />
              <span>
                AI assessment runs privately in your session; official confirmation requires authorized company HR review.
              </span>
            </div>
          </GlassCard>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Visual Scanning Input Workspace */}
          <GlassCard className="lg:col-span-8 p-6 space-y-6">
            {geminiConfigured === false && (
              <div className="p-4 rounded-sm bg-[#FEF3C7] border border-[#111A35] flex items-start gap-3 text-xs text-[#111A35]">
                <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Server Gemini API Key Not Configured</div>
                  <p className="mt-0.5 text-[#111A35]/80">
                    Live AI extraction requires <code className="font-mono font-bold">GEMINI_API_KEY</code> on the server. Pre-analyzed synthetic reports remain available in My Documents.
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-display font-extrabold text-[#111A35]">
                  Load Offer Document for Inspection
                </h2>
                <p className="text-xs text-[#111A35]/65">
                  Upload PDF, PNG, JPG, or load a synthetic specimen below
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['legitimate', 'suspicious', 'duplicate'] as const).map((sampleKey) => (
                  <button
                    key={sampleKey}
                    type="button"
                    onClick={() => void loadSample(sampleKey)}
                    className="px-3 py-1.5 rounded-sm bg-[#F5F3EA] hover:bg-[#C5F36A] border border-[#111A35] text-xs font-bold text-[#111A35] transition-colors capitalize"
                  >
                    Sample: {sampleKey === 'suspicious' ? 'Modified' : sampleKey}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              <DocumentUploader
                fileName={fileName}
                localHash={localHash}
                uploadProgress={uploadProgress}
                onFileSelected={(file) => void handleFileSelected(file)}
              />

              {matchingExistingHash && (
                <div className="p-3.5 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-xs text-[#111A35] flex items-center gap-2.5">
                  <Fingerprint className="w-4 h-4 text-[#D91E36] shrink-0" />
                  <span className="font-medium">
                    Exact SHA-256 match detected ({matchingExistingHash.submissionCount} prior sighting(s) recorded without exposing private owner data).
                  </span>
                </div>
              )}

              {/* Visual Paper Document Inspector Sheet */}
              <div className="rounded-sm border border-[#111A35] overflow-hidden">
                <div className="px-4 py-2 bg-[#111A35] text-[#F5F3EA] flex items-center justify-between text-[11px] font-mono">
                  <label htmlFor="offer-text-input" className="font-bold">
                    DOCUMENT TEXT SHEET // LIVE PREVIEW
                  </label>
                  <span className="text-[#C5F36A] tabular-nums">{textContent.length} chars</span>
                </div>
                <textarea
                  id="offer-text-input"
                  rows={9}
                  value={textContent}
                  onChange={(e) => {
                    setTextContent(e.target.value);
                    if (!fileName) setFileName('Pasted_Offer_Letter.txt');
                  }}
                  placeholder="Paste offer letter text here, or upload a PDF/PNG/JPG document above..."
                  className="w-full px-4 py-3 bg-[#FFFFFF] text-xs font-mono text-[#111A35] placeholder:text-[#111A35]/40 focus:outline-none"
                />
              </div>

              {error && (
                <div className="p-3.5 rounded-sm bg-[#FFE4E8] border border-[#111A35] text-xs font-semibold text-[#D91E36]">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="text-xs text-[#111A35]/70">
                  AI flags forensic anomalies; official validity requires authorized company HR confirmation.
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-sm vh-btn-primary text-sm font-bold whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Run Forensic Scan</span>
                </button>
              </div>
            </form>
          </GlassCard>

          {/* Right: Fingerprinting Feed + Reports Link */}
          <div className="lg:col-span-4 space-y-6">
            <GlassCard tone="lavender" className="p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#111A35] text-xs font-mono font-bold uppercase tracking-wider">
                <Fingerprint className="w-4 h-4 text-[#345BFF]" />
                <span>Duplicate Fingerprinting</span>
              </div>
              <p className="text-xs text-[#111A35]/80 leading-relaxed">
                VeriHire computes irreversible SHA-256 hashes and normalized text signatures to detect reused templates without exposing any candidate&apos;s private offer.
              </p>
              <div className="space-y-2.5 pt-1">
                {fingerprints.slice(0, 4).map((fp) => (
                  <div
                    key={fp.sha256Hash}
                    className="p-3 rounded-sm bg-[#FFFFFF] border border-[#111A35] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#111A35] truncate">
                        {fp.companyName || 'Fingerprinted Offer'}
                      </span>
                      <VerificationBadge
                        status={fp.isFlaggedDuplicate ? 'flagged' : 'completed'}
                        labelOverride={fp.isFlaggedDuplicate ? 'Duplicate' : 'Unique'}
                      />
                    </div>
                    <div className="font-mono text-[11px] text-[#111A35]/65 tabular-nums">
                      {fp.sha256Hash.slice(0, 18)}... · {fp.submissionCount}x seen
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

            <GlassCard tone="lime" className="p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#111A35] text-sm font-display font-extrabold">
                <FileText className="w-4 h-4" />
                <span>Pre-Analyzed Reports</span>
              </div>
              <p className="text-xs text-[#111A35]/80">
                Inspect existing forensic reports for Meridian Cloud, Apex Horizon, and Veloce Global Staffing.
              </p>
              <button
                type="button"
                onClick={() => navigate('/verify/results')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111A35] underline decoration-2 underline-offset-4 hover:text-[#345BFF]"
              >
                <span>Open Verification Reports</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </GlassCard>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
};
