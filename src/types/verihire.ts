export type UserRole = 'candidate' | 'hr' | 'company_admin' | 'admin';

export type RiskClassification = 'low_risk' | 'moderate_risk' | 'elevated_risk' | 'high_risk';

export type CompanyVerificationStatus = 'pending' | 'under_review' | 'verified' | 'rejected';

export type FraudCategory =
  | 'fake_offer_letter'
  | 'fake_recruiter'
  | 'impersonated_company'
  | 'job_scam'
  | 'payment_demand'
  | 'suspicious_communication';

export type FraudReportStatus =
  | 'submitted'
  | 'under_investigation'
  | 'confirmed_fraud'
  | 'dismissed'
  | 'appealed'
  | 'resolved';

export type ConsentStatus = 'pending' | 'approved' | 'rejected' | 'revoked' | 'expired';

export interface UserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  companyId?: string;
  identityVerified: boolean;
  photoUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CandidateProfile {
  uid: string;
  fullName: string;
  headline?: string;
  location?: string;
  phone?: string;
  linkedinUrl?: string;
  defaultConsentDays?: number;
  updatedAt: string;
}

export interface HrProfile {
  uid: string;
  fullName: string;
  corporateEmail: string;
  corporateDomain: string;
  title?: string;
  companyId?: string;
  companyAdminUid?: string;
  domainCheckPassed: boolean;
  identityVerificationStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
  updatedAt: string;
}

export interface Company {
  id: string;
  ownerUid: string;
  legalName: string;
  website?: string;
  corporateDomain: string;
  registrationNumber?: string;
  authorizedHrEmail?: string;
  verificationStatus: CompanyVerificationStatus;
  trustScore?: number;
  isPublicProfile: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyVerification {
  id: string;
  companyId: string;
  submittedByUid: string;
  legalName: string;
  registrationId?: string;
  supportingDocSummary?: string;
  status: CompanyVerificationStatus;
  reviewerNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OfferDocument {
  id: string;
  ownerUid: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes?: number;
  sha256Hash: string;
  status: 'analyzing' | 'completed' | 'needs_review' | 'flagged';
  companyName?: string;
  designation?: string;
  sharedWithUids: string[];
  qrToken?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExtractedOfferData {
  id: string;
  offerId: string;
  ownerUid: string;
  sharedWithUids: string[];
  candidateName: string;
  companyName: string;
  companyDomain?: string;
  designation: string;
  joiningDate?: string;
  annualCTC: number;
  fixedPay: number;
  variablePay: number;
  joiningBonus: number;
  currency: string;
  salaryBreakdownSummary?: string;
  benefitsSummary?: string;
  hrRepresentative?: string;
  hrEmail?: string;
  hrPhone?: string;
  offerReferenceNumber?: string;
  documentIssueDate?: string;
  rawExtractedText?: string;
  createdAt: string;
}

export interface SuspiciousSection {
  field: string;
  severity: 'low' | 'medium' | 'high';
  excerpt: string;
  explanation: string;
}

export interface TrustFactor {
  label: string;
  status: 'verified' | 'consistent' | 'warning' | 'flagged' | 'unavailable';
  impact: number;
  detail: string;
}

export interface VerificationReport {
  id: string;
  offerId: string;
  ownerUid: string;
  sharedWithUids: string[];
  riskScore: number;
  trustScore: number;
  riskClassification: RiskClassification;
  duplicateMatchPercent: number;
  duplicateType: 'none' | 'exact_hash' | 'modified_template' | 'reused_ref_number';
  duplicateReasons?: string[];
  aiSummary: string;
  authenticityIndicators: string[];
  suspiciousSections: SuspiciousSection[];
  warnings: string[];
  recommendedNextSteps: string[];
  trustFactors?: TrustFactor[];
  authorizedConfirmation: 'unconfirmed' | 'pending_hr' | 'confirmed_by_company' | 'disputed';
  createdAt: string;
}

export interface DocumentFingerprint {
  sha256Hash: string;
  ownerUid: string;
  companyName?: string;
  offerRefHash?: string;
  normalizedSignature?: string;
  submissionCount: number;
  isFlaggedDuplicate: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface CompensationRecord {
  id: string;
  ownerUid: string;
  offerId?: string;
  companyName: string;
  designation: string;
  annualCTC: number;
  fixedPay: number;
  variablePay: number;
  joiningBonus: number;
  currency: string;
  consentedHrUids: string[];
  consentExpiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConsentRequest {
  id: string;
  candidateUid: string;
  requesterUid: string;
  requesterName?: string;
  requesterCompany?: string;
  recordId: string;
  scope: 'offer_verification' | 'compensation_summary' | 'full_breakdown';
  status: ConsentStatus;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccessLog {
  id: string;
  ownerUid: string;
  actorUid: string;
  actorName?: string;
  resourceType: 'offer_document' | 'compensation_record' | 'qr_verification';
  resourceId: string;
  action: string;
  createdAt: string;
}

export interface FraudReport {
  id: string;
  reporterUid: string;
  category: FraudCategory;
  targetName: string;
  targetDomain?: string;
  targetCompanyAdminUid?: string;
  description: string;
  status: FraudReportStatus;
  resolutionNotes?: string;
  appealStatement?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EvidenceFile {
  id: string;
  reportId: string;
  uploaderUid: string;
  fileName: string;
  sha256Hash: string;
  summary?: string;
  createdAt: string;
}

export interface TrustRegistryEntry {
  id: string;
  entityName: string;
  entityType: 'company' | 'recruiter_domain' | 'offer_template';
  domain?: string;
  reviewStatus: 'verified' | 'under_investigation' | 'confirmed_fraud' | 'resolved' | 'appealed';
  evidenceRefs: string[];
  decisionSummary: string;
  reviewedByAdminUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  eventType: string;
  targetId?: string;
  summary: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  category: 'duplicate_alert' | 'verification_update' | 'consent_request' | 'consent_expiring' | 'fraud_update';
  title: string;
  message: string;
  read: boolean;
  actionPath?: string;
  createdAt: string;
}

export interface PublicVerification {
  token: string;
  ownerUid: string;
  offerId: string;
  companyName: string;
  designation: string;
  verificationStatus: string;
  trustClassification: string;
  sha256Prefix?: string;
  active: boolean;
  issuedAt: string;
}
