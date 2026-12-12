import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { fetchHealth, verifyOffer } from '../lib/api';
import { computeSha256Hex, computeTextSha256Hex, computeTrustIntelligence, normalizeText } from '../lib/crypto';
import {
  DEMO_ACCESS_LOGS,
  DEMO_AUDIT_LOGS,
  DEMO_CANDIDATE_PROFILE,
  DEMO_COMPANIES,
  DEMO_COMPANY_VERIFICATIONS,
  DEMO_COMPENSATION_RECORDS,
  DEMO_CONSENT_REQUESTS,
  DEMO_EVIDENCE_FILES,
  DEMO_EXTRACTED_OFFERS,
  DEMO_FINGERPRINTS,
  DEMO_FRAUD_REPORTS,
  DEMO_HR_PROFILES,
  DEMO_NOTIFICATIONS,
  DEMO_OFFER_DOCUMENTS,
  DEMO_PUBLIC_VERIFICATIONS,
  DEMO_TRUST_REGISTRY,
  DEMO_USERS,
  DEMO_VERIFICATION_REPORTS,
} from '../data/demoData';
import {
  AccessLog,
  AppNotification,
  AuditLog,
  CandidateProfile,
  Company,
  CompanyVerification,
  CompanyVerificationStatus,
  CompensationRecord,
  ConsentRequest,
  ConsentStatus,
  DocumentFingerprint,
  EvidenceFile,
  ExtractedOfferData,
  FraudCategory,
  FraudReport,
  FraudReportStatus,
  HrProfile,
  OfferDocument,
  PublicVerification,
  SuspiciousSection,
  TrustRegistryEntry,
  UserRecord,
  UserRole,
  VerificationReport,
} from '../types/verihire';

function tsToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export interface VeriHireContextValue {
  mode: 'demo' | 'live' | 'unauthenticated';
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  currentUser: UserRecord | null;
  currentPath: string;
  navigate: (path: string) => void;
  signInWithGoogle: () => Promise<void>;
  enterDemoSandbox: (role?: UserRole) => void;
  switchDemoPersona: (role: UserRole) => void;
  resetDemoSandbox: () => void;
  signOutSession: () => Promise<void>;
  selectUserRole: (role: UserRole) => Promise<void>;
  /** True only for the verified root admin email or a user whose stored role is already admin. */
  isAdminEligible: boolean;
  aiConfigured: boolean | null;

  // Datasets
  candidateProfile: CandidateProfile;
  hrProfiles: HrProfile[];
  companies: Company[];
  companyVerifications: CompanyVerification[];
  offerDocuments: OfferDocument[];
  extractedOffers: ExtractedOfferData[];
  verificationReports: VerificationReport[];
  fingerprints: DocumentFingerprint[];
  compensationRecords: CompensationRecord[];
  consentRequests: ConsentRequest[];
  accessLogs: AccessLog[];
  fraudReports: FraudReport[];
  evidenceFiles: EvidenceFile[];
  trustRegistry: TrustRegistryEntry[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
  publicVerifications: PublicVerification[];

  // Actions
  updateCandidateProfile: (updates: Partial<CandidateProfile>) => Promise<void>;
  updateHrProfile: (updates: Partial<HrProfile>) => Promise<void>;
  verifyHrByCompanyAdmin: (hrUid: string, status: 'verified' | 'rejected') => Promise<void>;
  analyzeAndSaveOffer: (input: {
    fileName: string;
    mimeType: string;
    fileBase64?: string;
    textContent?: string;
  }) => Promise<{ offerId: string; reportId: string }>;
  confirmOfferByHr: (reportId: string, decision: 'confirmed_by_company' | 'disputed') => Promise<void>;
  generateQrVerification: (offerId: string) => Promise<PublicVerification>;
  toggleQrVerification: (token: string, active: boolean) => Promise<void>;
  lookupPublicQr: (token: string) => Promise<PublicVerification | null>;
  saveCompensationFromOffer: (offerId: string) => Promise<CompensationRecord>;
  addManualCompensation: (data: {
    companyName: string;
    designation: string;
    annualCTC: number;
    fixedPay: number;
    variablePay: number;
    joiningBonus: number;
    currency: string;
  }) => Promise<void>;
  revokeCompensationConsent: (recordId: string, hrUid: string) => Promise<void>;
  createConsentRequest: (data: {
    candidateUid: string;
    recordId: string;
    scope: ConsentRequest['scope'];
    daysValid: number;
  }) => Promise<void>;
  respondToConsentRequest: (
    requestId: string,
    status: Extract<ConsentStatus, 'approved' | 'rejected' | 'revoked'>,
    daysValid?: number
  ) => Promise<void>;
  submitCompanyVerification: (data: {
    legalName: string;
    website: string;
    corporateDomain: string;
    registrationNumber: string;
    authorizedHrEmail: string;
    supportingDocSummary: string;
  }) => Promise<void>;
  reviewCompanyVerification: (
    verificationId: string,
    companyId: string,
    status: CompanyVerificationStatus,
    reviewerNotes: string
  ) => Promise<void>;
  submitFraudReport: (data: {
    category: FraudCategory;
    targetName: string;
    targetDomain: string;
    description: string;
    evidenceFileName?: string;
    evidenceSummary?: string;
  }) => Promise<string>;
  updateFraudReportStatus: (
    reportId: string,
    status: FraudReportStatus,
    resolutionNotes: string
  ) => Promise<void>;
  submitFraudAppeal: (reportId: string, appealStatement: string) => Promise<void>;
  publishTrustRegistryEntry: (data: {
    entityName: string;
    entityType: TrustRegistryEntry['entityType'];
    domain: string;
    reviewStatus: TrustRegistryEntry['reviewStatus'];
    evidenceRefs: string[];
    decisionSummary: string;
  }) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  seedDemoScenariosToLive: () => Promise<void>;
}

const VeriHireContext = createContext<VeriHireContextValue | undefined>(undefined);

const ADMIN_EMAIL = 'gargtanya290@gmail.com';

export const VeriHireProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [liveUserRecord, setLiveUserRecord] = useState<UserRecord | null>(null);
  const [demoRole, setDemoRole] = useState<UserRole | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const profileLoadErrorRef = useRef<string | null>(null);

  // Demo state (or merged view)
  const [candidateProfile, setCandidateProfile] = useState<CandidateProfile>(DEMO_CANDIDATE_PROFILE);
  const [hrProfiles, setHrProfiles] = useState<HrProfile[]>(DEMO_HR_PROFILES);
  const [companies, setCompanies] = useState<Company[]>(DEMO_COMPANIES);
  const [companyVerifications, setCompanyVerifications] = useState<CompanyVerification[]>(DEMO_COMPANY_VERIFICATIONS);
  const [offerDocuments, setOfferDocuments] = useState<OfferDocument[]>(DEMO_OFFER_DOCUMENTS);
  const [extractedOffers, setExtractedOffers] = useState<ExtractedOfferData[]>(DEMO_EXTRACTED_OFFERS);
  const [verificationReports, setVerificationReports] = useState<VerificationReport[]>(DEMO_VERIFICATION_REPORTS);
  const [fingerprints, setFingerprints] = useState<DocumentFingerprint[]>(DEMO_FINGERPRINTS);
  const [compensationRecords, setCompensationRecords] = useState<CompensationRecord[]>(DEMO_COMPENSATION_RECORDS);
  const [consentRequests, setConsentRequests] = useState<ConsentRequest[]>(DEMO_CONSENT_REQUESTS);
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>(DEMO_ACCESS_LOGS);
  const [fraudReports, setFraudReports] = useState<FraudReport[]>(DEMO_FRAUD_REPORTS);
  const [evidenceFiles, setEvidenceFiles] = useState<EvidenceFile[]>(DEMO_EVIDENCE_FILES);
  const [trustRegistry, setTrustRegistry] = useState<TrustRegistryEntry[]>(DEMO_TRUST_REGISTRY);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(DEMO_AUDIT_LOGS);
  const [notifications, setNotifications] = useState<AppNotification[]>(DEMO_NOTIFICATIONS);
  const [publicVerifications, setPublicVerifications] = useState<PublicVerification[]>(DEMO_PUBLIC_VERIFICATIONS);

  const navigate = useCallback((path: string) => {
    if (path !== window.location.pathname) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setCurrentPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    fetchHealth()
      .then((d) => setAiConfigured(Boolean(d.aiConfigured)))
      .catch(() => setAiConfigured(false));
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setLiveUserRecord(null);
        setAuthReady(true);
        return;
      }
      setDemoRole(null);
      try {
        const userRef = doc(db, 'users', fbUser.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data();
          setLiveUserRecord({
            uid: fbUser.uid,
            email: data.email || fbUser.email || '',
            displayName: data.displayName || fbUser.displayName || 'VeriHire User',
            role: (data.role as UserRole) || 'candidate',
            companyId: data.companyId,
            identityVerified: Boolean(data.identityVerified),
            photoUrl: data.photoUrl || fbUser.photoURL || undefined,
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          });
        } else {
          const isRootAdmin = fbUser.email === ADMIN_EMAIL && fbUser.emailVerified;
          const initialRole: UserRole = isRootAdmin ? 'admin' : 'candidate';
          const newUser = {
            uid: fbUser.uid,
            email: fbUser.email || `${fbUser.uid}@verified.user`,
            displayName: fbUser.displayName || 'VeriHire Member',
            role: initialRole,
            identityVerified: Boolean(fbUser.emailVerified),
            photoUrl: fbUser.photoURL || '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newUser);
          setLiveUserRecord({
            ...newUser,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        const code = (err as { code?: string })?.code;
        profileLoadErrorRef.current = `${code ? `[${code}] ` : ''}${err instanceof Error ? err.message : String(err)}`;
        try {
          handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
        } catch {
          /* already logged */
        }
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const mode: 'demo' | 'live' | 'unauthenticated' = useMemo(() => {
    if (firebaseUser) return 'live';
    if (demoRole) return 'demo';
    return 'unauthenticated';
  }, [firebaseUser, demoRole]);

  const currentUser: UserRecord | null = useMemo(() => {
    if (mode === 'live') return liveUserRecord;
    if (mode === 'demo' && demoRole) return DEMO_USERS[demoRole];
    return null;
  }, [mode, liveUserRecord, demoRole]);

  // Reset demo data cleanly when entering demo mode
  const loadDemoData = useCallback(() => {
    setCandidateProfile(DEMO_CANDIDATE_PROFILE);
    setHrProfiles(DEMO_HR_PROFILES);
    setCompanies(DEMO_COMPANIES);
    setCompanyVerifications(DEMO_COMPANY_VERIFICATIONS);
    setOfferDocuments(DEMO_OFFER_DOCUMENTS);
    setExtractedOffers(DEMO_EXTRACTED_OFFERS);
    setVerificationReports(DEMO_VERIFICATION_REPORTS);
    setFingerprints(DEMO_FINGERPRINTS);
    setCompensationRecords(DEMO_COMPENSATION_RECORDS);
    setConsentRequests(DEMO_CONSENT_REQUESTS);
    setAccessLogs(DEMO_ACCESS_LOGS);
    setFraudReports(DEMO_FRAUD_REPORTS);
    setEvidenceFiles(DEMO_EVIDENCE_FILES);
    setTrustRegistry(DEMO_TRUST_REGISTRY);
    setAuditLogs(DEMO_AUDIT_LOGS);
    setNotifications(DEMO_NOTIFICATIONS);
    setPublicVerifications(DEMO_PUBLIC_VERIFICATIONS);
  }, []);

  // Attach Firestore listeners ONLY in live authenticated mode
  useEffect(() => {
    if (!authReady || !firebaseUser || !liveUserRecord) return;

    const uid = firebaseUser.uid;
    const isAdmin = liveUserRecord.role === 'admin';
    const unsubs: Array<() => void> = [];

    // Public Companies
    unsubs.push(
      onSnapshot(
        query(collection(db, 'companies'), where('isPublicProfile', '==', true)),
        (snap) => {
          const rows = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...(data as Company),
              id: d.id,
              createdAt: tsToIso(data.createdAt),
              updatedAt: tsToIso(data.updatedAt),
            };
          });
          setCompanies(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'companies')
      )
    );

    // Trust Registry (publicly readable confirmed/verified/resolved records)
    unsubs.push(
      onSnapshot(
        isAdmin
          ? collection(db, 'trust_registry')
          : query(collection(db, 'trust_registry'), where('reviewStatus', 'in', ['verified', 'confirmed_fraud', 'resolved', 'appealed'])),
        (snap) => {
          setTrustRegistry(
            snap.docs.map((d) => ({
              ...(d.data() as TrustRegistryEntry),
              id: d.id,
              createdAt: tsToIso(d.data().createdAt),
              updatedAt: tsToIso(d.data().updatedAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'trust_registry')
      )
    );

    // Offer Documents owned by user (or all for admin)
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'offer_documents') : query(collection(db, 'offer_documents'), where('ownerUid', '==', uid)),
        (snap) => {
          setOfferDocuments(
            snap.docs.map((d) => ({
              ...(d.data() as OfferDocument),
              id: d.id,
              createdAt: tsToIso(d.data().createdAt),
              updatedAt: tsToIso(d.data().updatedAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'offer_documents')
      )
    );

    // Extracted Offer Data
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'extracted_offer_data') : query(collection(db, 'extracted_offer_data'), where('ownerUid', '==', uid)),
        (snap) => {
          setExtractedOffers(
            snap.docs.map((d) => ({
              ...(d.data() as ExtractedOfferData),
              id: d.id,
              createdAt: tsToIso(d.data().createdAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'extracted_offer_data')
      )
    );

    // Verification Reports
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'verification_reports') : query(collection(db, 'verification_reports'), where('ownerUid', '==', uid)),
        (snap) => {
          setVerificationReports(
            snap.docs.map((d) => ({
              ...(d.data() as VerificationReport),
              id: d.id,
              createdAt: tsToIso(d.data().createdAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'verification_reports')
      )
    );

    // Compensation Records
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'compensation_records') : query(collection(db, 'compensation_records'), where('ownerUid', '==', uid)),
        (snap) => {
          setCompensationRecords(
            snap.docs.map((d) => ({
              ...(d.data() as CompensationRecord),
              id: d.id,
              consentExpiresAt: d.data().consentExpiresAt ? tsToIso(d.data().consentExpiresAt) : undefined,
              createdAt: tsToIso(d.data().createdAt),
              updatedAt: tsToIso(d.data().updatedAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'compensation_records')
      )
    );

    // Consent Requests (candidate or requester)
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'consent_requests') : query(collection(db, 'consent_requests'), where('candidateUid', '==', uid)),
        (snap) => {
          setConsentRequests(
            snap.docs.map((d) => ({
              ...(d.data() as ConsentRequest),
              id: d.id,
              expiresAt: d.data().expiresAt ? tsToIso(d.data().expiresAt) : undefined,
              createdAt: tsToIso(d.data().createdAt),
              updatedAt: tsToIso(d.data().updatedAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'consent_requests')
      )
    );

    // Fraud Reports
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'fraud_reports') : query(collection(db, 'fraud_reports'), where('reporterUid', '==', uid)),
        (snap) => {
          setFraudReports(
            snap.docs.map((d) => ({
              ...(d.data() as FraudReport),
              id: d.id,
              createdAt: tsToIso(d.data().createdAt),
              updatedAt: tsToIso(d.data().updatedAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'fraud_reports')
      )
    );

    // Company Verifications
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'company_verifications') : query(collection(db, 'company_verifications'), where('submittedByUid', '==', uid)),
        (snap) => {
          setCompanyVerifications(
            snap.docs.map((d) => ({
              ...(d.data() as CompanyVerification),
              id: d.id,
              createdAt: tsToIso(d.data().createdAt),
              updatedAt: tsToIso(d.data().updatedAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'company_verifications')
      )
    );

    // Notifications
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'notifications') : query(collection(db, 'notifications'), where('recipientUid', '==', uid)),
        (snap) => {
          setNotifications(
            snap.docs.map((d) => ({
              ...(d.data() as AppNotification),
              id: d.id,
              createdAt: tsToIso(d.data().createdAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    // Audit Logs
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'audit_logs') : query(collection(db, 'audit_logs'), where('actorUid', '==', uid)),
        (snap) => {
          setAuditLogs(
            snap.docs.map((d) => ({
              ...(d.data() as AuditLog),
              id: d.id,
              createdAt: tsToIso(d.data().createdAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'audit_logs')
      )
    );

    // Access Logs
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'access_logs') : query(collection(db, 'access_logs'), where('ownerUid', '==', uid)),
        (snap) => {
          setAccessLogs(
            snap.docs.map((d) => ({
              ...(d.data() as AccessLog),
              id: d.id,
              createdAt: tsToIso(d.data().createdAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'access_logs')
      )
    );

    // Public Verifications owned by user
    unsubs.push(
      onSnapshot(
        isAdmin ? collection(db, 'public_verifications') : query(collection(db, 'public_verifications'), where('ownerUid', '==', uid)),
        (snap) => {
          setPublicVerifications(
            snap.docs.map((d) => ({
              ...(d.data() as PublicVerification),
              token: d.id,
              issuedAt: tsToIso(d.data().issuedAt),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'public_verifications')
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser, liveUserRecord]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const enterDemoSandbox = useCallback(
    (role: UserRole = 'candidate') => {
      loadDemoData();
      setDemoRole(role);
      const dest =
        role === 'hr'
          ? '/dashboard/hr'
          : role === 'company_admin'
            ? '/dashboard/company'
            : role === 'admin'
              ? '/dashboard/admin'
              : '/dashboard/candidate';
      navigate(dest);
    },
    [loadDemoData, navigate]
  );

  const switchDemoPersona = useCallback(
    (role: UserRole) => {
      setDemoRole(role);
      const dest =
        role === 'hr'
          ? '/dashboard/hr'
          : role === 'company_admin'
            ? '/dashboard/company'
            : role === 'admin'
              ? '/dashboard/admin'
              : '/dashboard/candidate';
      navigate(dest);
    },
    [navigate]
  );

  const resetDemoSandbox = useCallback(() => {
    loadDemoData();
  }, [loadDemoData]);

  const signOutSession = useCallback(async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setDemoRole(null);
    setLiveUserRecord(null);
    loadDemoData();
    navigate('/');
  }, [firebaseUser, loadDemoData, navigate]);

  // Mirrors firestore.rules isAdmin(): the verified root admin email, or an existing admin profile.
  // The demo sandbox already exposes the admin persona, so it is allowed there.
  const isAdminEligible = useMemo(
    () =>
      mode === 'demo' ||
      Boolean(firebaseUser?.emailVerified && firebaseUser.email?.toLowerCase() === ADMIN_EMAIL) ||
      liveUserRecord?.role === 'admin',
    [mode, firebaseUser, liveUserRecord],
  );

  const selectUserRole = useCallback(
    async (role: UserRole) => {
      if (role === 'admin' && !isAdminEligible) {
        throw new Error('Only a verified platform administrator can use the Trust Admin workspace.');
      }
      if (mode === 'demo') {
        switchDemoPersona(role);
        return;
      }
      if (!firebaseUser) {
        throw new Error('You are not signed in. Sign in again and retry.');
      }
      if (!liveUserRecord) {
        throw new Error(
          `Your profile could not be loaded from Firestore, so the role cannot be saved. Firestore error: ${profileLoadErrorRef.current ?? 'unknown (see the browser console)'
          }`,
        );
      }
      try {
        await Promise.race([
          updateDoc(doc(db, 'users', firebaseUser.uid), {
            role,
            updatedAt: serverTimestamp(),
          }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Saving your role timed out. Firestore is not reachable from this browser.')), 15000),
          ),
        ]);
        setLiveUserRecord({ ...liveUserRecord, role, updatedAt: new Date().toISOString() });
        const dest =
          role === 'hr'
            ? '/dashboard/hr'
            : role === 'company_admin'
              ? '/dashboard/company'
              : role === 'admin'
                ? '/dashboard/admin'
                : '/dashboard/candidate';
        navigate(dest);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    },
    [mode, firebaseUser, liveUserRecord, switchDemoPersona, navigate, isAdminEligible]
  );

  const appendAudit = useCallback(
    async (actorUid: string, eventType: string, summary: string, targetId?: string) => {
      const id = makeId('aud');
      const now = new Date().toISOString();
      const entry: AuditLog = { id, actorUid, eventType, targetId, summary, createdAt: now };
      if (mode === 'demo') {
        setAuditLogs((prev) => [entry, ...prev]);
        return;
      }
      if (!firebaseUser) return;
      try {
        await setDoc(doc(db, 'audit_logs', id), {
          id,
          actorUid,
          eventType,
          targetId: targetId || '',
          summary: summary.slice(0, 400),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `audit_logs/${id}`);
      }
    },
    [mode, firebaseUser]
  );

  const updateCandidateProfile = useCallback(
    async (updates: Partial<CandidateProfile>) => {
      const uid = currentUser?.uid || 'demo-candidate-aarav';
      const next: CandidateProfile = {
        ...candidateProfile,
        ...updates,
        uid,
        updatedAt: new Date().toISOString(),
      };
      if (mode === 'demo') {
        setCandidateProfile(next);
        return;
      }
      if (!firebaseUser) return;
      try {
        await setDoc(doc(db, 'candidate_profiles', uid), {
          uid,
          fullName: next.fullName.slice(0, 120),
          headline: (next.headline || '').slice(0, 180),
          location: (next.location || '').slice(0, 120),
          phone: (next.phone || '').slice(0, 32),
          linkedinUrl: (next.linkedinUrl || '').slice(0, 256),
          defaultConsentDays: next.defaultConsentDays || 30,
          updatedAt: serverTimestamp(),
        });
        setCandidateProfile(next);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `candidate_profiles/${uid}`);
      }
    },
    [currentUser, candidateProfile, mode, firebaseUser]
  );

  const updateHrProfile = useCallback(
    async (updates: Partial<HrProfile>) => {
      const uid = currentUser?.uid || 'demo-hr-priya';
      const existing = hrProfiles.find((h) => h.uid === uid) || hrProfiles[0];
      const next: HrProfile = {
        ...existing,
        ...updates,
        uid,
        updatedAt: new Date().toISOString(),
      };
      if (mode === 'demo') {
        setHrProfiles((prev) => {
          const exists = prev.some((h) => h.uid === uid);
          return exists ? prev.map((h) => (h.uid === uid ? next : h)) : [next, ...prev];
        });
        return;
      }
      if (!firebaseUser) return;
      try {
        await setDoc(doc(db, 'hr_profiles', uid), {
          uid,
          fullName: next.fullName.slice(0, 120),
          corporateEmail: next.corporateEmail.slice(0, 254),
          corporateDomain: next.corporateDomain.slice(0, 128),
          title: (next.title || '').slice(0, 120),
          companyId: next.companyId || '',
          companyAdminUid: next.companyAdminUid || '',
          domainCheckPassed: Boolean(next.domainCheckPassed),
          identityVerificationStatus: next.identityVerificationStatus || 'pending',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hr_profiles/${uid}`);
      }
    },
    [currentUser, hrProfiles, mode, firebaseUser]
  );

  const verifyHrByCompanyAdmin = useCallback(
    async (hrUid: string, status: 'verified' | 'rejected') => {
      if (mode === 'demo') {
        setHrProfiles((prev) =>
          prev.map((h) => (h.uid === hrUid ? { ...h, identityVerificationStatus: status, updatedAt: new Date().toISOString() } : h))
        );
        await appendAudit(currentUser?.uid || 'demo-cadmin-vikram', 'HR_IDENTITY_REVIEW', `Marked HR profile ${hrUid} as ${status}`, hrUid);
        return;
      }
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'hr_profiles', hrUid), {
          identityVerificationStatus: status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hr_profiles/${hrUid}`);
      }
    },
    [mode, firebaseUser, appendAudit, currentUser]
  );

  const analyzeAndSaveOffer = useCallback(
    async (input: { fileName: string; mimeType: string; fileBase64?: string; textContent?: string }) => {
      const uid = currentUser?.uid || 'demo-candidate-aarav';
      const payload = await verifyOffer({
        ...input,
        existingFingerprints: fingerprints.map((f) => ({
          id: f.sha256Hash,
          sha256Hash: f.sha256Hash,
          normalizedSignature: f.normalizedSignature || '',
          offerRefHash: f.offerRefHash || '',
          companyName: f.companyName || '',
        })),
      });

      const {
        sha256Hash,
        offerRefHash,
        normalizedSignature,
        duplicateMatchPercent,
        duplicateType,
        duplicateReasons,
        analysis,
      } = payload;

      const offerId = makeId('offer');
      const reportId = makeId('rep');
      const now = new Date().toISOString();

      const matchedCompany = companies.find(
        (c) =>
          c.legalName.toLowerCase().includes((analysis.companyName || '').toLowerCase()) ||
          (analysis.companyDomain && c.corporateDomain.toLowerCase() === String(analysis.companyDomain).toLowerCase())
      );

      const hrEmailStr = String(analysis.hrEmail || '').toLowerCase();
      const hrDomain = hrEmailStr.includes('@') ? hrEmailStr.split('@')[1] : '';
      const consumerDomains = new Set(['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'protonmail.com']);
      const hrDomainValid = hrDomain
        ? !consumerDomains.has(hrDomain) && (!matchedCompany || hrDomain === matchedCompany.corporateDomain.toLowerCase())
        : undefined;

      const hasConfirmedFraudHistory = trustRegistry.some(
        (t) =>
          t.reviewStatus === 'confirmed_fraud' &&
          (t.entityName.toLowerCase() === String(analysis.companyName || '').toLowerCase() ||
            (t.domain && hrDomain && t.domain.toLowerCase() === hrDomain))
      );

      const trustEval = computeTrustIntelligence({
        aiRiskScore: Number(analysis.riskScore ?? 50),
        duplicateMatchPercent: Number(duplicateMatchPercent ?? 0),
        company: matchedCompany,
        hrDomainValid,
        hasConfirmedFraudHistory,
        authorizedConfirmation: 'unconfirmed',
      });

      const docStatus: OfferDocument['status'] =
        trustEval.riskClassification === 'high_risk' || duplicateMatchPercent >= 85
          ? 'flagged'
          : trustEval.riskClassification === 'elevated_risk' || trustEval.riskClassification === 'moderate_risk'
            ? 'needs_review'
            : 'completed';

      const newOffer: OfferDocument = {
        id: offerId,
        ownerUid: uid,
        fileName: input.fileName.slice(0, 200),
        mimeType: input.mimeType.slice(0, 80),
        fileSizeBytes: input.fileBase64 ? Math.round((input.fileBase64.length * 3) / 4) : (input.textContent || '').length,
        sha256Hash,
        status: docStatus,
        companyName: String(analysis.companyName || 'Unknown Employer').slice(0, 160),
        designation: String(analysis.designation || 'Unspecified Role').slice(0, 160),
        sharedWithUids: [],
        createdAt: now,
        updatedAt: now,
      };

      const newExtracted: ExtractedOfferData = {
        id: offerId,
        offerId,
        ownerUid: uid,
        sharedWithUids: [],
        candidateName: String(analysis.candidateName || currentUser?.displayName || 'Candidate').slice(0, 160),
        companyName: String(analysis.companyName || 'Unknown Employer').slice(0, 160),
        companyDomain: String(analysis.companyDomain || hrDomain || '').slice(0, 128),
        designation: String(analysis.designation || 'Unspecified Role').slice(0, 160),
        joiningDate: String(analysis.joiningDate || '').slice(0, 64),
        annualCTC: Math.max(0, Number(analysis.annualCTC) || 0),
        fixedPay: Math.max(0, Number(analysis.fixedPay) || 0),
        variablePay: Math.max(0, Number(analysis.variablePay) || 0),
        joiningBonus: Math.max(0, Number(analysis.joiningBonus) || 0),
        currency: String(analysis.currency || 'USD').slice(0, 12),
        salaryBreakdownSummary: String(analysis.salaryBreakdownSummary || ''),
        benefitsSummary: String(analysis.benefitsSummary || ''),
        hrRepresentative: String(analysis.hrRepresentative || '').slice(0, 160),
        hrEmail: String(analysis.hrEmail || '').slice(0, 254),
        hrPhone: String(analysis.hrPhone || ''),
        offerReferenceNumber: String(analysis.offerReferenceNumber || '').slice(0, 120),
        documentIssueDate: String(analysis.documentIssueDate || '').slice(0, 64),
        rawExtractedText: String(analysis.rawExtractedText || input.textContent || ''),
        createdAt: now,
      };

      const newReport: VerificationReport = {
        id: reportId,
        offerId,
        ownerUid: uid,
        sharedWithUids: [],
        riskScore: Math.max(0, Math.min(100, Number(analysis.riskScore) || 0)),
        trustScore: trustEval.trustScore,
        riskClassification: trustEval.riskClassification,
        duplicateMatchPercent: Number(duplicateMatchPercent || 0),
        duplicateType: duplicateType || 'none',
        duplicateReasons: Array.isArray(duplicateReasons) ? duplicateReasons : [],
        aiSummary: String(analysis.aiSummary || '').slice(0, 2000),
        authenticityIndicators: Array.isArray(analysis.authenticityIndicators) ? analysis.authenticityIndicators : [],
        suspiciousSections: Array.isArray(analysis.suspiciousSections)
          ? analysis.suspiciousSections.map((s) => ({
            field: String(s.field || 'unknown').slice(0, 120),
            severity: (['low', 'medium', 'high'].includes(String(s.severity)) ? s.severity : 'low') as SuspiciousSection['severity'],
            excerpt: String(s.excerpt || '').slice(0, 500),
            explanation: String(s.explanation || '').slice(0, 1000),
          }))
          : [],
        warnings: Array.isArray(analysis.warnings) ? analysis.warnings : [],
        recommendedNextSteps: [
          ...(Array.isArray(analysis.recommendedNextSteps) ? analysis.recommendedNextSteps : []),
          ...trustEval.recommendedActions,
        ].slice(0, 6),
        trustFactors: trustEval.trustFactors,
        authorizedConfirmation: 'unconfirmed',
        createdAt: now,
      };

      const isDup = duplicateMatchPercent >= 65;
      const newFingerprint: DocumentFingerprint = {
        sha256Hash,
        ownerUid: uid,
        companyName: newOffer.companyName,
        offerRefHash,
        normalizedSignature: String(normalizedSignature || '').slice(0, 1200),
        submissionCount: isDup ? 2 : 1,
        isFlaggedDuplicate: isDup,
        firstSeenAt: now,
        lastSeenAt: now,
      };

      if (mode === 'demo') {
        setOfferDocuments((prev) => [newOffer, ...prev]);
        setExtractedOffers((prev) => [newExtracted, ...prev]);
        setVerificationReports((prev) => [newReport, ...prev]);
        setFingerprints((prev) => [newFingerprint, ...prev.filter((f) => f.sha256Hash !== sha256Hash)]);
        if (isDup || newReport.riskScore >= 60) {
          setNotifications((prev) => [
            {
              id: makeId('notif'),
              recipientUid: uid,
              category: isDup ? 'duplicate_alert' : 'verification_update',
              title: isDup ? `Duplicate Match (${duplicateMatchPercent}%) Detected` : `High Risk Indicators on ${newOffer.companyName}`,
              message: `AI & fingerprint inspection flagged ${newOffer.fileName} for manual review.`,
              read: false,
              actionPath: `/verify/results/${offerId}`,
              createdAt: now,
            },
            ...prev,
          ]);
        }
        await appendAudit(uid, 'OFFER_ANALYZED', `Analyzed ${newOffer.fileName} (Trust Score ${newReport.trustScore}/100)`, offerId);
        return { offerId, reportId };
      }

      if (!firebaseUser) throw new Error('Please sign in or enter Demo Sandbox first.');

      try {
        await setDoc(doc(db, 'offer_documents', offerId), {
          id: offerId,
          ownerUid: uid,
          fileName: newOffer.fileName,
          mimeType: newOffer.mimeType,
          fileSizeBytes: newOffer.fileSizeBytes || 0,
          sha256Hash,
          status: docStatus,
          companyName: newOffer.companyName,
          designation: newOffer.designation,
          sharedWithUids: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'extracted_offer_data', offerId), {
          id: offerId,
          offerId,
          ownerUid: uid,
          sharedWithUids: [],
          candidateName: newExtracted.candidateName,
          companyName: newExtracted.companyName,
          designation: newExtracted.designation,
          joiningDate: newExtracted.joiningDate || '',
          annualCTC: newExtracted.annualCTC,
          fixedPay: newExtracted.fixedPay,
          variablePay: newExtracted.variablePay,
          joiningBonus: newExtracted.joiningBonus,
          currency: newExtracted.currency,
          hrRepresentative: newExtracted.hrRepresentative || '',
          hrEmail: newExtracted.hrEmail || '',
          offerReferenceNumber: newExtracted.offerReferenceNumber || '',
          documentIssueDate: newExtracted.documentIssueDate || '',
          createdAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'verification_reports', reportId), {
          id: reportId,
          offerId,
          ownerUid: uid,
          sharedWithUids: [],
          riskScore: newReport.riskScore,
          trustScore: newReport.trustScore,
          riskClassification: newReport.riskClassification,
          duplicateMatchPercent: newReport.duplicateMatchPercent,
          duplicateType: newReport.duplicateType,
          aiSummary: newReport.aiSummary,
          authorizedConfirmation: 'unconfirmed',
          createdAt: serverTimestamp(),
        });

        // Also cache rich client breakdown locally for this session
        setVerificationReports((prev) => [newReport, ...prev.filter((r) => r.id !== reportId)]);

        // Upsert fingerprint safely
        const fpRef = doc(db, 'document_fingerprints', sha256Hash);
        const existingFp = await getDoc(fpRef);
        if (existingFp.exists()) {
          const prevCount = Number(existingFp.data().submissionCount || 1);
          await updateDoc(fpRef, {
            submissionCount: prevCount + 1,
            isFlaggedDuplicate: true,
            lastSeenAt: serverTimestamp(),
          });
        } else {
          await setDoc(fpRef, {
            sha256Hash,
            ownerUid: uid,
            companyName: newOffer.companyName,
            offerRefHash: offerRefHash || '',
            normalizedSignature: newFingerprint.normalizedSignature || '',
            submissionCount: 1,
            isFlaggedDuplicate: isDup,
            firstSeenAt: serverTimestamp(),
            lastSeenAt: serverTimestamp(),
          });
        }

        if (isDup || newReport.riskScore >= 60) {
          const nId = makeId('notif');
          await setDoc(doc(db, 'notifications', nId), {
            id: nId,
            recipientUid: uid,
            category: isDup ? 'duplicate_alert' : 'verification_update',
            title: isDup ? `Duplicate Match (${duplicateMatchPercent}%) Detected` : `Risk Alert: ${newOffer.companyName}`,
            message: `${newOffer.fileName} scored ${newReport.riskScore}/100 risk and requires manual verification.`,
            read: false,
            actionPath: `/verify/results/${offerId}`,
            createdAt: serverTimestamp(),
          });
        }

        await appendAudit(uid, 'OFFER_ANALYZED', `Analyzed ${newOffer.fileName} (Trust Score ${newReport.trustScore}/100)`, offerId);
        return { offerId, reportId };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'offer_documents');
      }
    },
    [currentUser, fingerprints, companies, trustRegistry, mode, firebaseUser, appendAudit]
  );

  const confirmOfferByHr = useCallback(
    async (reportId: string, decision: 'confirmed_by_company' | 'disputed') => {
      const uid = currentUser?.uid || 'demo-hr-priya';
      if (mode === 'demo') {
        setVerificationReports((prev) =>
          prev.map((r) =>
            r.id === reportId
              ? {
                ...r,
                authorizedConfirmation: decision,
                trustScore: decision === 'confirmed_by_company' ? Math.min(100, r.trustScore + 12) : Math.max(0, r.trustScore - 30),
              }
              : r
          )
        );
        await appendAudit(uid, 'HR_OFFER_CONFIRMATION', `HR marked report ${reportId} as ${decision}`, reportId);
        return;
      }
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'verification_reports', reportId), {
          authorizedConfirmation: decision,
        });
        await appendAudit(uid, 'HR_OFFER_CONFIRMATION', `HR marked report ${reportId} as ${decision}`, reportId);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `verification_reports/${reportId}`);
      }
    },
    [currentUser, mode, firebaseUser, appendAudit]
  );

  const generateQrVerification = useCallback(
    async (offerId: string) => {
      const offer = offerDocuments.find((o) => o.id === offerId);
      const ext = extractedOffers.find((e) => e.offerId === offerId);
      const rep = verificationReports.find((r) => r.offerId === offerId);
      if (!offer || !ext || !rep) throw new Error('Offer verification record not found.');

      const existing = publicVerifications.find((p) => p.offerId === offerId);
      if (existing) return existing;

      const token = `VH-QR-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
      const now = new Date().toISOString();
      const statusLabel =
        rep.authorizedConfirmation === 'confirmed_by_company'
          ? 'Confirmed by Authorized HR'
          : 'AI Structural Assessment (Pending HR Confirmation)';
      const classLabel = `${rep.riskClassification.replace('_', ' ')} (Trust Score ${rep.trustScore}/100)`;

      const pv: PublicVerification = {
        token,
        ownerUid: offer.ownerUid,
        offerId,
        companyName: ext.companyName,
        designation: ext.designation,
        verificationStatus: statusLabel,
        trustClassification: classLabel,
        sha256Prefix: offer.sha256Hash.slice(0, 16),
        active: true,
        issuedAt: now,
      };

      if (mode === 'demo') {
        setPublicVerifications((prev) => [pv, ...prev]);
        setOfferDocuments((prev) => prev.map((o) => (o.id === offerId ? { ...o, qrToken: token } : o)));
        await appendAudit(offer.ownerUid, 'QR_GENERATED', `Generated VeriHire Verify QR ${token} (PII & salary excluded)`, offerId);
        return pv;
      }

      if (!firebaseUser) throw new Error('Sign in required.');
      try {
        await setDoc(doc(db, 'public_verifications', token), {
          token,
          ownerUid: firebaseUser.uid,
          offerId,
          companyName: pv.companyName.slice(0, 160),
          designation: pv.designation.slice(0, 160),
          verificationStatus: pv.verificationStatus.slice(0, 64),
          trustClassification: pv.trustClassification.slice(0, 64),
          sha256Prefix: pv.sha256Prefix || '',
          active: true,
          issuedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'offer_documents', offerId), {
          qrToken: token,
          updatedAt: serverTimestamp(),
        });
        await appendAudit(firebaseUser.uid, 'QR_GENERATED', `Generated VeriHire Verify QR ${token} (PII & salary excluded)`, offerId);
        return pv;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `public_verifications/${token}`);
      }
    },
    [offerDocuments, extractedOffers, verificationReports, publicVerifications, mode, firebaseUser, appendAudit]
  );

  const toggleQrVerification = useCallback(
    async (token: string, active: boolean) => {
      if (mode === 'demo') {
        setPublicVerifications((prev) => prev.map((p) => (p.token === token ? { ...p, active } : p)));
        return;
      }
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'public_verifications', token), { active });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `public_verifications/${token}`);
      }
    },
    [mode, firebaseUser]
  );

  const lookupPublicQr = useCallback(
    async (token: string): Promise<PublicVerification | null> => {
      const local = publicVerifications.find((p) => p.token.toLowerCase() === token.toLowerCase());
      if (local) return local;
      const demo = DEMO_PUBLIC_VERIFICATIONS.find((p) => p.token.toLowerCase() === token.toLowerCase());
      if (demo) return demo;
      try {
        const snap = await getDoc(doc(db, 'public_verifications', token));
        if (!snap.exists()) return null;
        const d = snap.data();
        return {
          token: snap.id,
          ownerUid: d.ownerUid,
          offerId: d.offerId,
          companyName: d.companyName,
          designation: d.designation,
          verificationStatus: d.verificationStatus,
          trustClassification: d.trustClassification,
          sha256Prefix: d.sha256Prefix,
          active: Boolean(d.active),
          issuedAt: tsToIso(d.issuedAt),
        };
      } catch {
        return null;
      }
    },
    [publicVerifications]
  );

  const saveCompensationFromOffer = useCallback(
    async (offerId: string) => {
      const ext = extractedOffers.find((e) => e.offerId === offerId);
      if (!ext) throw new Error('Extracted offer data not found.');
      const existing = compensationRecords.find((c) => c.offerId === offerId);
      if (existing) return existing;

      const id = makeId('comp');
      const now = new Date().toISOString();
      const uid = currentUser?.uid || ext.ownerUid;
      const rec: CompensationRecord = {
        id,
        ownerUid: uid,
        offerId,
        companyName: ext.companyName,
        designation: ext.designation,
        annualCTC: ext.annualCTC,
        fixedPay: ext.fixedPay,
        variablePay: ext.variablePay,
        joiningBonus: ext.joiningBonus,
        currency: ext.currency || 'USD',
        consentedHrUids: [],
        createdAt: now,
        updatedAt: now,
      };

      if (mode === 'demo') {
        setCompensationRecords((prev) => [rec, ...prev]);
        return rec;
      }
      if (!firebaseUser) throw new Error('Sign in required.');
      try {
        await setDoc(doc(db, 'compensation_records', id), {
          ...rec,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return rec;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `compensation_records/${id}`);
      }
    },
    [extractedOffers, compensationRecords, currentUser, mode, firebaseUser]
  );

  const addManualCompensation = useCallback(
    async (data: {
      companyName: string;
      designation: string;
      annualCTC: number;
      fixedPay: number;
      variablePay: number;
      joiningBonus: number;
      currency: string;
    }) => {
      const id = makeId('comp');
      const now = new Date().toISOString();
      const uid = currentUser?.uid || 'demo-candidate-aarav';
      const rec: CompensationRecord = {
        id,
        ownerUid: uid,
        companyName: data.companyName.slice(0, 160),
        designation: data.designation.slice(0, 160),
        annualCTC: Math.max(0, data.annualCTC),
        fixedPay: Math.max(0, data.fixedPay),
        variablePay: Math.max(0, data.variablePay),
        joiningBonus: Math.max(0, data.joiningBonus),
        currency: data.currency.slice(0, 12) || 'USD',
        consentedHrUids: [],
        createdAt: now,
        updatedAt: now,
      };

      if (mode === 'demo') {
        setCompensationRecords((prev) => [rec, ...prev]);
        return;
      }
      if (!firebaseUser) return;
      try {
        await setDoc(doc(db, 'compensation_records', id), {
          ...rec,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `compensation_records/${id}`);
      }
    },
    [currentUser, mode, firebaseUser]
  );

  const revokeCompensationConsent = useCallback(
    async (recordId: string, hrUid: string) => {
      const rec = compensationRecords.find((r) => r.id === recordId);
      if (!rec) return;
      const nextUids = rec.consentedHrUids.filter((u) => u !== hrUid);
      const now = new Date().toISOString();
      if (mode === 'demo') {
        setCompensationRecords((prev) =>
          prev.map((r) => (r.id === recordId ? { ...r, consentedHrUids: nextUids, updatedAt: now } : r))
        );
        setConsentRequests((prev) =>
          prev.map((c) => (c.recordId === recordId && c.requesterUid === hrUid ? { ...c, status: 'revoked', updatedAt: now } : c))
        );
        setAccessLogs((prev) => [
          {
            id: makeId('alog'),
            ownerUid: rec.ownerUid,
            actorUid: currentUser?.uid || rec.ownerUid,
            actorName: currentUser?.displayName || 'Candidate',
            resourceType: 'compensation_record',
            resourceId: recordId,
            action: `Revoked compensation sharing consent for ${hrUid}`,
            createdAt: now,
          },
          ...prev,
        ]);
        return;
      }
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'compensation_records', recordId), {
          consentedHrUids: nextUids,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `compensation_records/${recordId}`);
      }
    },
    [compensationRecords, mode, firebaseUser, currentUser]
  );

  const createConsentRequest = useCallback(
    async (data: { candidateUid: string; recordId: string; scope: ConsentRequest['scope']; daysValid: number }) => {
      const id = makeId('creq');
      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + data.daysValid * 86400000).toISOString();
      const uid = currentUser?.uid || 'demo-hr-priya';
      const reqItem: ConsentRequest = {
        id,
        candidateUid: data.candidateUid,
        requesterUid: uid,
        requesterName: currentUser?.displayName || 'HR Representative',
        requesterCompany: 'Verified Employer Workspace',
        recordId: data.recordId,
        scope: data.scope,
        status: 'pending',
        expiresAt,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'demo') {
        setConsentRequests((prev) => [reqItem, ...prev]);
        return;
      }
      if (!firebaseUser) return;
      try {
        await setDoc(doc(db, 'consent_requests', id), {
          id,
          candidateUid: data.candidateUid,
          requesterUid: uid,
          requesterName: reqItem.requesterName,
          requesterCompany: reqItem.requesterCompany,
          recordId: data.recordId,
          scope: data.scope,
          status: 'pending',
          expiresAt: Timestamp.fromDate(new Date(expiresAt)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `consent_requests/${id}`);
      }
    },
    [currentUser, mode, firebaseUser]
  );

  const respondToConsentRequest = useCallback(
    async (
      requestId: string,
      status: Extract<ConsentStatus, 'approved' | 'rejected' | 'revoked'>,
      daysValid = 30
    ) => {
      const reqItem = consentRequests.find((c) => c.id === requestId);
      if (!reqItem) return;
      const now = new Date().toISOString();
      const expiresDate = new Date(Date.now() + daysValid * 86400000);
      const expiresIso = expiresDate.toISOString();

      if (mode === 'demo') {
        setConsentRequests((prev) =>
          prev.map((c) => (c.id === requestId ? { ...c, status, expiresAt: expiresIso, updatedAt: now } : c))
        );
        setCompensationRecords((prev) =>
          prev.map((r) => {
            if (r.id !== reqItem.recordId) return r;
            const nextList =
              status === 'approved'
                ? Array.from(new Set([...r.consentedHrUids, reqItem.requesterUid])).slice(0, 10)
                : r.consentedHrUids.filter((u) => u !== reqItem.requesterUid);
            return { ...r, consentedHrUids: nextList, consentExpiresAt: expiresIso, updatedAt: now };
          })
        );
        setAccessLogs((prev) => [
          {
            id: makeId('alog'),
            ownerUid: reqItem.candidateUid,
            actorUid: currentUser?.uid || reqItem.candidateUid,
            actorName: currentUser?.displayName || 'Candidate',
            resourceType: 'compensation_record',
            resourceId: reqItem.recordId,
            action: `${status === 'approved' ? 'Approved' : status === 'revoked' ? 'Revoked' : 'Rejected'} ${reqItem.scope} consent for ${reqItem.requesterName || reqItem.requesterUid}`,
            createdAt: now,
          },
          ...prev,
        ]);
        await appendAudit(reqItem.candidateUid, `CONSENT_${status.toUpperCase()}`, `Candidate ${status} request ${requestId}`, reqItem.recordId);
        return;
      }

      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'consent_requests', requestId), {
          status,
          expiresAt: Timestamp.fromDate(expiresDate),
          updatedAt: serverTimestamp(),
        });
        const comp = compensationRecords.find((r) => r.id === reqItem.recordId);
        if (comp) {
          const nextList =
            status === 'approved'
              ? Array.from(new Set([...comp.consentedHrUids, reqItem.requesterUid])).slice(0, 10)
              : comp.consentedHrUids.filter((u) => u !== reqItem.requesterUid);
          await updateDoc(doc(db, 'compensation_records', comp.id), {
            consentedHrUids: nextList,
            consentExpiresAt: Timestamp.fromDate(expiresDate),
            updatedAt: serverTimestamp(),
          });
        }
        await appendAudit(firebaseUser.uid, `CONSENT_${status.toUpperCase()}`, `Candidate ${status} request ${requestId}`, reqItem.recordId);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `consent_requests/${requestId}`);
      }
    },
    [consentRequests, compensationRecords, mode, firebaseUser, currentUser, appendAudit]
  );

  const submitCompanyVerification = useCallback(
    async (data: {
      legalName: string;
      website: string;
      corporateDomain: string;
      registrationNumber: string;
      authorizedHrEmail: string;
      supportingDocSummary: string;
    }) => {
      const uid = currentUser?.uid || 'demo-cadmin-vikram';
      const companyId = makeId('comp');
      const verId = makeId('cv');
      const now = new Date().toISOString();

      const newCompany: Company = {
        id: companyId,
        ownerUid: uid,
        legalName: data.legalName.slice(0, 160),
        website: data.website.slice(0, 256),
        corporateDomain: data.corporateDomain.toLowerCase().slice(0, 128),
        registrationNumber: data.registrationNumber.slice(0, 80),
        authorizedHrEmail: data.authorizedHrEmail.slice(0, 254),
        verificationStatus: 'pending',
        trustScore: 50,
        isPublicProfile: true,
        createdAt: now,
        updatedAt: now,
      };

      const newVer: CompanyVerification = {
        id: verId,
        companyId,
        submittedByUid: uid,
        legalName: newCompany.legalName,
        registrationId: newCompany.registrationNumber,
        supportingDocSummary: data.supportingDocSummary.slice(0, 1000),
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      };

      if (mode === 'demo') {
        setCompanies((prev) => [newCompany, ...prev]);
        setCompanyVerifications((prev) => [newVer, ...prev]);
        await appendAudit(uid, 'COMPANY_SUBMITTED', `Submitted ${newCompany.legalName} for corporate verification`, companyId);
        return;
      }
      if (!firebaseUser) return;
      try {
        await setDoc(doc(db, 'companies', companyId), {
          ...newCompany,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'company_verifications', verId), {
          ...newVer,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `companies/${companyId}`);
      }
    },
    [currentUser, mode, firebaseUser, appendAudit]
  );

  const reviewCompanyVerification = useCallback(
    async (verificationId: string, companyId: string, status: CompanyVerificationStatus, reviewerNotes: string) => {
      const uid = currentUser?.uid || 'demo-admin-officer';
      const now = new Date().toISOString();
      if (mode === 'demo') {
        setCompanyVerifications((prev) =>
          prev.map((v) => (v.id === verificationId ? { ...v, status, reviewerNotes, updatedAt: now } : v))
        );
        setCompanies((prev) =>
          prev.map((c) =>
            c.id === companyId
              ? {
                ...c,
                verificationStatus: status,
                trustScore: status === 'verified' ? 92 : status === 'rejected' ? 20 : 52,
                updatedAt: now,
              }
              : c
          )
        );
        await appendAudit(uid, 'COMPANY_REVIEWED', `Admin set company ${companyId} verification status to ${status}`, companyId);
        return;
      }
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'company_verifications', verificationId), {
          status,
          reviewerNotes: reviewerNotes.slice(0, 1000),
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'companies', companyId), {
          verificationStatus: status,
          trustScore: status === 'verified' ? 92 : status === 'rejected' ? 20 : 52,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `company_verifications/${verificationId}`);
      }
    },
    [currentUser, mode, firebaseUser, appendAudit]
  );

  const submitFraudReport = useCallback(
    async (data: {
      category: FraudCategory;
      targetName: string;
      targetDomain: string;
      description: string;
      evidenceFileName?: string;
      evidenceSummary?: string;
    }) => {
      const uid = currentUser?.uid || 'demo-candidate-aarav';
      const reportId = `FR-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const now = new Date().toISOString();
      const matchedComp = companies.find(
        (c) => c.corporateDomain.toLowerCase() === data.targetDomain.trim().toLowerCase()
      );

      const report: FraudReport = {
        id: reportId,
        reporterUid: uid,
        category: data.category,
        targetName: data.targetName.slice(0, 160),
        targetDomain: data.targetDomain.slice(0, 128),
        targetCompanyAdminUid: matchedComp?.ownerUid || '',
        description: data.description.slice(0, 3000),
        status: 'submitted',
        createdAt: now,
        updatedAt: now,
      };

      let evidence: EvidenceFile | null = null;
      if (data.evidenceFileName) {
        const hash = await computeTextSha256Hex(`${reportId}:${data.evidenceFileName}:${data.evidenceSummary || ''}`);
        evidence = {
          id: makeId('ev'),
          reportId,
          uploaderUid: uid,
          fileName: data.evidenceFileName.slice(0, 200),
          sha256Hash: hash,
          summary: (data.evidenceSummary || '').slice(0, 500),
          createdAt: now,
        };
      }

      if (mode === 'demo') {
        setFraudReports((prev) => [report, ...prev]);
        if (evidence) setEvidenceFiles((prev) => [evidence, ...prev]);
        await appendAudit(uid, 'FRAUD_REPORTED', `Submitted fraud report ${reportId} against ${report.targetName}`, reportId);
        return reportId;
      }

      if (!firebaseUser) throw new Error('Sign in required.');
      try {
        await setDoc(doc(db, 'fraud_reports', reportId), {
          ...report,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (evidence) {
          await setDoc(doc(db, 'evidence_files', evidence.id), {
            ...evidence,
            createdAt: serverTimestamp(),
          });
        }
        await appendAudit(uid, 'FRAUD_REPORTED', `Submitted fraud report ${reportId} against ${report.targetName}`, reportId);
        return reportId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `fraud_reports/${reportId}`);
      }
    },
    [currentUser, companies, mode, firebaseUser, appendAudit]
  );

  const updateFraudReportStatus = useCallback(
    async (reportId: string, status: FraudReportStatus, resolutionNotes: string) => {
      const uid = currentUser?.uid || 'demo-admin-officer';
      const now = new Date().toISOString();
      if (mode === 'demo') {
        setFraudReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, status, resolutionNotes, updatedAt: now } : r))
        );
        await appendAudit(uid, 'FRAUD_STATUS_UPDATED', `Updated report ${reportId} to ${status}`, reportId);
        return;
      }
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'fraud_reports', reportId), {
          status,
          resolutionNotes: resolutionNotes.slice(0, 2000),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `fraud_reports/${reportId}`);
      }
    },
    [currentUser, mode, firebaseUser, appendAudit]
  );

  const submitFraudAppeal = useCallback(
    async (reportId: string, appealStatement: string) => {
      const uid = currentUser?.uid || 'demo-cadmin-vikram';
      const now = new Date().toISOString();
      if (mode === 'demo') {
        setFraudReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, status: 'appealed', appealStatement, updatedAt: now } : r))
        );
        await appendAudit(uid, 'FRAUD_APPEAL_FILED', `Filed appeal on fraud report ${reportId}`, reportId);
        return;
      }
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'fraud_reports', reportId), {
          status: 'appealed',
          appealStatement: appealStatement.slice(0, 2000),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `fraud_reports/${reportId}`);
      }
    },
    [currentUser, mode, firebaseUser, appendAudit]
  );

  const publishTrustRegistryEntry = useCallback(
    async (data: {
      entityName: string;
      entityType: TrustRegistryEntry['entityType'];
      domain: string;
      reviewStatus: TrustRegistryEntry['reviewStatus'];
      evidenceRefs: string[];
      decisionSummary: string;
    }) => {
      const uid = currentUser?.uid || 'demo-admin-officer';
      const id = `TR-2026-${Math.floor(200 + Math.random() * 799)}`;
      const now = new Date().toISOString();
      const entry: TrustRegistryEntry = {
        id,
        entityName: data.entityName.slice(0, 160),
        entityType: data.entityType,
        domain: data.domain.slice(0, 128),
        reviewStatus: data.reviewStatus,
        evidenceRefs: data.evidenceRefs.slice(0, 20),
        decisionSummary: data.decisionSummary.slice(0, 1500),
        reviewedByAdminUid: uid,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'demo') {
        setTrustRegistry((prev) => [entry, ...prev]);
        await appendAudit(uid, 'TRUST_REGISTRY_PUBLISHED', `Published human-reviewed Trust Registry record ${id}`, id);
        return;
      }
      if (!firebaseUser) return;
      try {
        await setDoc(doc(db, 'trust_registry', id), {
          ...entry,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `trust_registry/${id}`);
      }
    },
    [currentUser, mode, firebaseUser, appendAudit]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (mode === 'demo') {
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
        return;
      }
      if (!firebaseUser) return;
      try {
        await updateDoc(doc(db, 'notifications', id), { read: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
      }
    },
    [mode, firebaseUser]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (mode === 'demo') {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      return;
    }
    if (!firebaseUser) return;
    await Promise.all(notifications.filter((n) => !n.read).map((n) => markNotificationRead(n.id)));
  }, [mode, firebaseUser, notifications, markNotificationRead]);

  const seedDemoScenariosToLive = useCallback(async () => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    try {
      for (const comp of DEMO_COMPANIES) {
        const cId = `${comp.id}-${uid.slice(0, 6)}`;
        await setDoc(doc(db, 'companies', cId), {
          ...comp,
          id: cId,
          ownerUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const offer of DEMO_OFFER_DOCUMENTS) {
        const oId = `${offer.id}-${uid.slice(0, 6)}`;
        const ext = DEMO_EXTRACTED_OFFERS.find((e) => e.offerId === offer.id);
        const rep = DEMO_VERIFICATION_REPORTS.find((r) => r.offerId === offer.id);
        await setDoc(doc(db, 'offer_documents', oId), {
          ...offer,
          id: oId,
          ownerUid: uid,
          sharedWithUids: [],
          qrToken: undefined,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (ext) {
          await setDoc(doc(db, 'extracted_offer_data', oId), {
            id: oId,
            offerId: oId,
            ownerUid: uid,
            sharedWithUids: [],
            candidateName: ext.candidateName,
            companyName: ext.companyName,
            designation: ext.designation,
            joiningDate: ext.joiningDate || '',
            annualCTC: ext.annualCTC,
            fixedPay: ext.fixedPay,
            variablePay: ext.variablePay,
            joiningBonus: ext.joiningBonus,
            currency: ext.currency,
            hrRepresentative: ext.hrRepresentative || '',
            hrEmail: ext.hrEmail || '',
            offerReferenceNumber: ext.offerReferenceNumber || '',
            documentIssueDate: ext.documentIssueDate || '',
            createdAt: serverTimestamp(),
          });
        }
        if (rep) {
          const rId = `${rep.id}-${uid.slice(0, 6)}`;
          await setDoc(doc(db, 'verification_reports', rId), {
            id: rId,
            offerId: oId,
            ownerUid: uid,
            sharedWithUids: [],
            riskScore: rep.riskScore,
            trustScore: rep.trustScore,
            riskClassification: rep.riskClassification,
            duplicateMatchPercent: rep.duplicateMatchPercent,
            duplicateType: rep.duplicateType,
            aiSummary: rep.aiSummary,
            authorizedConfirmation: rep.authorizedConfirmation,
            createdAt: serverTimestamp(),
          });
        }
      }
      for (const compRec of DEMO_COMPENSATION_RECORDS) {
        const recId = `${compRec.id}-${uid.slice(0, 6)}`;
        await setDoc(doc(db, 'compensation_records', recId), {
          id: recId,
          ownerUid: uid,
          companyName: compRec.companyName,
          designation: compRec.designation,
          annualCTC: compRec.annualCTC,
          fixedPay: compRec.fixedPay,
          variablePay: compRec.variablePay,
          joiningBonus: compRec.joiningBonus,
          currency: compRec.currency,
          consentedHrUids: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seedDemoScenariosToLive');
    }
  }, [firebaseUser]);

  const value: VeriHireContextValue = useMemo(
    () => ({
      mode,
      authReady,
      firebaseUser,
      currentUser,
      currentPath,
      navigate,
      signInWithGoogle,
      enterDemoSandbox,
      switchDemoPersona,
      resetDemoSandbox,
      signOutSession,
      selectUserRole,
      isAdminEligible,
      aiConfigured,
      candidateProfile,
      hrProfiles,
      companies,
      companyVerifications,
      offerDocuments,
      extractedOffers,
      verificationReports,
      fingerprints,
      compensationRecords,
      consentRequests,
      accessLogs,
      fraudReports,
      evidenceFiles,
      trustRegistry,
      auditLogs,
      notifications,
      publicVerifications,
      updateCandidateProfile,
      updateHrProfile,
      verifyHrByCompanyAdmin,
      analyzeAndSaveOffer,
      confirmOfferByHr,
      generateQrVerification,
      toggleQrVerification,
      lookupPublicQr,
      saveCompensationFromOffer,
      addManualCompensation,
      revokeCompensationConsent,
      createConsentRequest,
      respondToConsentRequest,
      submitCompanyVerification,
      reviewCompanyVerification,
      submitFraudReport,
      updateFraudReportStatus,
      submitFraudAppeal,
      publishTrustRegistryEntry,
      markNotificationRead,
      markAllNotificationsRead,
      seedDemoScenariosToLive,
    }),
    [
      mode,
      authReady,
      firebaseUser,
      currentUser,
      currentPath,
      navigate,
      signInWithGoogle,
      enterDemoSandbox,
      switchDemoPersona,
      resetDemoSandbox,
      signOutSession,
      selectUserRole,
      isAdminEligible,
      aiConfigured,
      candidateProfile,
      hrProfiles,
      companies,
      companyVerifications,
      offerDocuments,
      extractedOffers,
      verificationReports,
      fingerprints,
      compensationRecords,
      consentRequests,
      accessLogs,
      fraudReports,
      evidenceFiles,
      trustRegistry,
      auditLogs,
      notifications,
      publicVerifications,
      updateCandidateProfile,
      updateHrProfile,
      verifyHrByCompanyAdmin,
      analyzeAndSaveOffer,
      confirmOfferByHr,
      generateQrVerification,
      toggleQrVerification,
      lookupPublicQr,
      saveCompensationFromOffer,
      addManualCompensation,
      revokeCompensationConsent,
      createConsentRequest,
      respondToConsentRequest,
      submitCompanyVerification,
      reviewCompanyVerification,
      submitFraudReport,
      updateFraudReportStatus,
      submitFraudAppeal,
      publishTrustRegistryEntry,
      markNotificationRead,
      markAllNotificationsRead,
      seedDemoScenariosToLive,
    ]
  );

  return <VeriHireContext.Provider value={value}>{children}</VeriHireContext.Provider>;
};

export function useVeriHire(): VeriHireContextValue {
  const ctx = useContext(VeriHireContext);
  if (!ctx) throw new Error('useVeriHire must be used inside VeriHireProvider');
  return ctx;
}

export { computeSha256Hex, normalizeText };
