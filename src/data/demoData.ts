import {
  AccessLog,
  AppNotification,
  AuditLog,
  CandidateProfile,
  Company,
  CompanyVerification,
  CompensationRecord,
  ConsentRequest,
  DocumentFingerprint,
  EvidenceFile,
  ExtractedOfferData,
  FraudReport,
  HrProfile,
  OfferDocument,
  PublicVerification,
  TrustRegistryEntry,
  UserRecord,
  VerificationReport,
} from '../types/verihire';

export const DEMO_USERS: Record<'candidate' | 'hr' | 'company_admin' | 'admin', UserRecord> = {
  candidate: {
    uid: 'demo-candidate-aarav',
    email: 'aarav.mehta@example.edu',
    displayName: 'Aarav Mehta (Demo)',
    role: 'candidate',
    identityVerified: true,
    createdAt: '2026-10-12T09:00:00.000Z',
    updatedAt: '2026-11-20T11:30:00.000Z',
  },
  hr: {
    uid: 'demo-hr-priya',
    email: 'priya.nair@meridiancloud.io',
    displayName: 'Priya Nair (Demo HR)',
    role: 'hr',
    companyId: 'comp-meridian-cloud',
    identityVerified: true,
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-11-18T14:20:00.000Z',
  },
  company_admin: {
    uid: 'demo-cadmin-vikram',
    email: 'vikram.rao@meridiancloud.io',
    displayName: 'Vikram Rao (Demo Company Admin)',
    role: 'company_admin',
    companyId: 'comp-meridian-cloud',
    identityVerified: true,
    createdAt: '2026-08-15T08:00:00.000Z',
    updatedAt: '2026-11-15T16:45:00.000Z',
  },
  admin: {
    uid: 'demo-admin-officer',
    email: 'trust-officer@verihire.internal',
    displayName: 'VeriHire Trust Officer (Demo Admin)',
    role: 'admin',
    identityVerified: true,
    createdAt: '2026-08-01T08:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
  },
};

export const DEMO_CANDIDATE_PROFILE: CandidateProfile = {
  uid: 'demo-candidate-aarav',
  fullName: 'Aarav Mehta',
  headline: 'Senior Distributed Systems & Backend Engineer',
  location: 'Bengaluru, India',
  phone: '+91-98000-11223',
  linkedinUrl: 'https://linkedin.com/in/aarav-mehta-demo',
  defaultConsentDays: 30,
  updatedAt: '2026-11-20T11:30:00.000Z',
};

export const DEMO_HR_PROFILES: HrProfile[] = [
  {
    uid: 'demo-hr-priya',
    fullName: 'Priya Nair',
    corporateEmail: 'priya.nair@meridiancloud.io',
    corporateDomain: 'meridiancloud.io',
    title: 'Head of Talent Acquisition',
    companyId: 'comp-meridian-cloud',
    companyAdminUid: 'demo-cadmin-vikram',
    domainCheckPassed: true,
    identityVerificationStatus: 'verified',
    updatedAt: '2026-11-18T14:20:00.000Z',
  },
  {
    uid: 'demo-hr-rohan',
    fullName: 'Rohan Kulkarni',
    corporateEmail: 'rohan.k@meridiancloud.io',
    corporateDomain: 'meridiancloud.io',
    title: 'Technical Recruiter',
    companyId: 'comp-meridian-cloud',
    companyAdminUid: 'demo-cadmin-vikram',
    domainCheckPassed: true,
    identityVerificationStatus: 'pending',
    updatedAt: '2026-11-24T09:15:00.000Z',
  },
];

export const DEMO_COMPANIES: Company[] = [
  {
    id: 'comp-meridian-cloud',
    ownerUid: 'demo-cadmin-vikram',
    legalName: 'Meridian Cloud Systems Pvt. Ltd.',
    website: 'https://meridiancloud.io',
    corporateDomain: 'meridiancloud.io',
    registrationNumber: 'CIN-U72900KA2021PTC148201',
    authorizedHrEmail: 'priya.nair@meridiancloud.io',
    verificationStatus: 'verified',
    trustScore: 94,
    isPublicProfile: true,
    createdAt: '2026-08-20T09:00:00.000Z',
    updatedAt: '2026-11-10T12:00:00.000Z',
  },
  {
    id: 'comp-apex-horizon',
    ownerUid: 'demo-unverified-owner',
    legalName: 'Apex Horizon Technologies LLC',
    website: 'https://apexhorizon-careers.co',
    corporateDomain: 'apexhorizon-careers.co',
    registrationNumber: 'REG-PENDING-4092',
    authorizedHrEmail: 'hr.apexhorizon.offer@gmail.com',
    verificationStatus: 'pending',
    trustScore: 38,
    isPublicProfile: true,
    createdAt: '2026-11-14T15:20:00.000Z',
    updatedAt: '2026-11-14T15:20:00.000Z',
  },
  {
    id: 'comp-veloce-staffing',
    ownerUid: 'demo-flagged-owner',
    legalName: 'Veloce Global Staffing Group',
    website: 'https://veloce-talent.org',
    corporateDomain: 'veloce-talent.org',
    registrationNumber: 'UNVERIFIED-8812',
    authorizedHrEmail: 'onboarding@veloce-talent.org',
    verificationStatus: 'rejected',
    trustScore: 14,
    isPublicProfile: true,
    createdAt: '2026-09-18T11:00:00.000Z',
    updatedAt: '2026-11-05T16:30:00.000Z',
  },
];

export const DEMO_COMPANY_VERIFICATIONS: CompanyVerification[] = [
  {
    id: 'cv-meridian-01',
    companyId: 'comp-meridian-cloud',
    submittedByUid: 'demo-cadmin-vikram',
    legalName: 'Meridian Cloud Systems Pvt. Ltd.',
    registrationId: 'CIN-U72900KA2021PTC148201',
    supportingDocSummary: 'Certificate of Incorporation, GST registration extract, and corporate DNS TXT ownership proof verified.',
    status: 'verified',
    reviewerNotes: 'Registration verified against corporate registry and authorized HR domain.',
    createdAt: '2026-08-21T10:00:00.000Z',
    updatedAt: '2026-08-24T16:00:00.000Z',
  },
  {
    id: 'cv-apex-02',
    companyId: 'comp-apex-horizon',
    submittedByUid: 'demo-unverified-owner',
    legalName: 'Apex Horizon Technologies LLC',
    registrationId: 'REG-PENDING-4092',
    supportingDocSummary: 'Submitted incorporation claim; authorized HR contact lists a consumer Gmail address.',
    status: 'under_review',
    reviewerNotes: 'Awaiting official corporate domain DNS proof and corporate registrar filing.',
    createdAt: '2026-11-14T15:25:00.000Z',
    updatedAt: '2026-11-19T11:10:00.000Z',
  },
];

export const DEMO_OFFER_DOCUMENTS: OfferDocument[] = [
  {
    id: 'offer-meridian-legit',
    ownerUid: 'demo-candidate-aarav',
    fileName: 'Meridian_Cloud_Senior_Backend_Offer_2026.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 248320,
    sha256Hash: '4f8a92c1d07b3e6a19c54f22d8a1e7b93c02f1a8b6d5e4c3f2a1b0c9d8e7f6a1',
    status: 'completed',
    companyName: 'Meridian Cloud Systems Pvt. Ltd.',
    designation: 'Senior Backend Engineer',
    sharedWithUids: ['demo-hr-priya'],
    qrToken: 'VH-QR-MERIDIAN-8841',
    createdAt: '2026-11-10T10:15:00.000Z',
    updatedAt: '2026-11-11T09:00:00.000Z',
  },
  {
    id: 'offer-apex-modified',
    ownerUid: 'demo-candidate-aarav',
    fileName: 'ApexHorizon_Staff_Architect_Offer_Edited.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 312450,
    sha256Hash: '9c3e71b4a82d5f0e6b12c48a9d7f3e2a1b5c6d8e9f0a1b2c3d4e5f6a7b8c9d02',
    status: 'flagged',
    companyName: 'Apex Horizon Technologies LLC',
    designation: 'Staff Cloud Architect',
    sharedWithUids: [],
    createdAt: '2026-11-18T14:40:00.000Z',
    updatedAt: '2026-11-18T14:42:00.000Z',
  },
  {
    id: 'offer-veloce-duplicate',
    ownerUid: 'demo-candidate-aarav',
    fileName: 'Veloce_Global_Platform_Lead_Offer_Copy.png',
    mimeType: 'image/png',
    fileSizeBytes: 419200,
    sha256Hash: '7b1d45e9c30a8f2d6e4b1a9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d03',
    status: 'needs_review',
    companyName: 'Veloce Global Staffing Group',
    designation: 'Lead Platform Engineer',
    sharedWithUids: [],
    createdAt: '2026-11-22T17:10:00.000Z',
    updatedAt: '2026-11-22T17:12:00.000Z',
  },
];

export const DEMO_EXTRACTED_OFFERS: ExtractedOfferData[] = [
  {
    id: 'offer-meridian-legit',
    offerId: 'offer-meridian-legit',
    ownerUid: 'demo-candidate-aarav',
    sharedWithUids: ['demo-hr-priya'],
    candidateName: 'Aarav Mehta',
    companyName: 'Meridian Cloud Systems Pvt. Ltd.',
    companyDomain: 'meridiancloud.io',
    designation: 'Senior Backend Engineer',
    joiningDate: '2027-01-12',
    annualCTC: 148000,
    fixedPay: 125000,
    variablePay: 15000,
    joiningBonus: 8000,
    currency: 'USD',
    salaryBreakdownSummary: '$125,000 base fixed + $15,000 performance bonus + $8,000 sign-on bonus = $148,000 total first-year compensation.',
    benefitsSummary: 'Comprehensive health insurance, 401(k) 4% match, annual learning stipend ($2,000).',
    hrRepresentative: 'Priya Nair',
    hrEmail: 'priya.nair@meridiancloud.io',
    hrPhone: '+91-80-4112-9000',
    offerReferenceNumber: 'MCS-OFFER-2026-4419',
    documentIssueDate: '2026-11-09',
    createdAt: '2026-11-10T10:15:00.000Z',
  },
  {
    id: 'offer-apex-modified',
    offerId: 'offer-apex-modified',
    ownerUid: 'demo-candidate-aarav',
    sharedWithUids: [],
    candidateName: 'Aarav Mehta',
    companyName: 'Apex Horizon Technologies LLC',
    companyDomain: 'apexhorizon-careers.co',
    designation: 'Staff Cloud Architect',
    joiningDate: '2026-11-15',
    annualCTC: 245000,
    fixedPay: 140000,
    variablePay: 25000,
    joiningBonus: 10000,
    currency: 'USD',
    salaryBreakdownSummary: 'Stated Annual CTC is $245,000, while itemized Fixed ($140,000) + Variable ($25,000) + Joining Bonus ($10,000) sum to $175,000 ($70,000 discrepancy).',
    benefitsSummary: 'Unspecified standard corporate benefits.',
    hrRepresentative: 'Desk Recruitment Team',
    hrEmail: 'hr.apexhorizon.offer@gmail.com',
    hrPhone: '+1-555-0194',
    offerReferenceNumber: 'REF-001',
    documentIssueDate: '2026-11-18',
    createdAt: '2026-11-18T14:40:00.000Z',
  },
  {
    id: 'offer-veloce-duplicate',
    offerId: 'offer-veloce-duplicate',
    ownerUid: 'demo-candidate-aarav',
    sharedWithUids: [],
    candidateName: 'Aarav Mehta',
    companyName: 'Veloce Global Staffing Group',
    companyDomain: 'veloce-talent.org',
    designation: 'Lead Platform Engineer',
    joiningDate: '2026-12-20',
    annualCTC: 162000,
    fixedPay: 142000,
    variablePay: 12000,
    joiningBonus: 8000,
    currency: 'USD',
    salaryBreakdownSummary: '$142,000 base + $12,000 variable + $8,000 sign-on bonus ($162,000 CTC); requires $450 refundable background equipment deposit.',
    benefitsSummary: 'Remote stipend subject to onboarding fee clearance.',
    hrRepresentative: 'Marcus Vance',
    hrEmail: 'onboarding@veloce-talent.org',
    hrPhone: '+1-555-0132',
    offerReferenceNumber: 'VGS-2026-9901',
    documentIssueDate: '2026-11-21',
    createdAt: '2026-11-22T17:10:00.000Z',
  },
];

export const DEMO_VERIFICATION_REPORTS: VerificationReport[] = [
  {
    id: 'rep-meridian-legit',
    offerId: 'offer-meridian-legit',
    ownerUid: 'demo-candidate-aarav',
    sharedWithUids: ['demo-hr-priya'],
    riskScore: 12,
    trustScore: 92,
    riskClassification: 'low_risk',
    duplicateMatchPercent: 0,
    duplicateType: 'none',
    duplicateReasons: [],
    aiSummary:
      'Consistent structural indicators detected across salary arithmetic, timeline sequencing (issued Nov 9, 2026 prior to Jan 12, 2027 joining), and corporate domain alignment (meridiancloud.io). Verified company profile matches the employer, and authorized HR representative Priya Nair confirmed the offer record.',
    authenticityIndicators: [
      'Annual CTC ($148,000) matches exact sum of Fixed ($125,000) + Variable ($15,000) + Sign-On ($8,000).',
      'HR email (priya.nair@meridiancloud.io) aligns with verified company domain meridiancloud.io.',
      'Unique structured reference number MCS-OFFER-2026-4419 with consistent issue/joining chronology.',
      'Zero duplicate hash or template collision across fingerprinted submissions.',
    ],
    suspiciousSections: [],
    warnings: [],
    recommendedNextSteps: [
      'Share verified QR link only with intended background-verification parties.',
      'Keep private compensation breakdown restricted via Consent Management.',
    ],
    trustFactors: [
      {
        label: 'Document Structural Consistency (AI)',
        status: 'consistent',
        impact: 20,
        detail: 'Low AI risk score (12/100). All extracted compensation fields reconcile cleanly.',
      },
      {
        label: 'Company Verification Status',
        status: 'verified',
        impact: 18,
        detail: 'Meridian Cloud Systems Pvt. Ltd. holds an admin-approved corporate verification badge.',
      },
      {
        label: 'Duplicate Document Check',
        status: 'consistent',
        impact: 8,
        detail: '0% match against existing document fingerprints.',
      },
      {
        label: 'Authorized HR Source Confirmation',
        status: 'verified',
        impact: 12,
        detail: 'Confirmed directly by verified HR lead Priya Nair (priya.nair@meridiancloud.io).',
      },
    ],
    authorizedConfirmation: 'confirmed_by_company',
    createdAt: '2026-11-10T10:16:00.000Z',
  },
  {
    id: 'rep-apex-modified',
    offerId: 'offer-apex-modified',
    ownerUid: 'demo-candidate-aarav',
    sharedWithUids: [],
    riskScore: 84,
    trustScore: 22,
    riskClassification: 'high_risk',
    duplicateMatchPercent: 18,
    duplicateType: 'none',
    duplicateReasons: [],
    aiSummary:
      'High-risk forensic anomalies detected: stated Annual CTC ($245,000) exceeds the sum of itemized components ($175,000) by $70,000, indicating possible post-issue figure alteration. Additionally, the HR contact uses a free consumer Gmail domain, the document issue date (Nov 18) is after the stated joining date (Nov 15), and the employer company is unverified.',
    authenticityIndicators: [
      'Standard PDF layout structure with named role title.',
    ],
    suspiciousSections: [
      {
        field: 'Annual CTC vs. Breakdown',
        severity: 'high',
        excerpt: 'Annual CTC: $245,000 | Fixed: $140,000 | Variable: $25,000 | Bonus: $10,000',
        explanation: 'Sum of itemized pay is $175,000, leaving an unexplained $70,000 gap in headline CTC.',
      },
      {
        field: 'HR Contact Email',
        severity: 'high',
        excerpt: 'hr.apexhorizon.offer@gmail.com',
        explanation: 'Consumer webmail domain used instead of an official corporate domain.',
      },
      {
        field: 'Document Issue & Joining Dates',
        severity: 'medium',
        excerpt: 'Issued: 2026-11-18 | Joining: 2026-11-15',
        explanation: 'Offer issue date occurs 3 days after the stated joining date.',
      },
    ],
    warnings: [
      'Company Apex Horizon Technologies LLC has not completed VeriHire corporate verification.',
      'Generic placeholder reference number "REF-001" detected.',
    ],
    recommendedNextSteps: [
      'Do not resign from current employment or share identity/banking documents.',
      'Contact the company through its independently verified corporate switchboard or website.',
      'Submit a Fraud Report if this offer was received from an unverified recruiter.',
    ],
    trustFactors: [
      {
        label: 'Document Structural Consistency (AI)',
        status: 'flagged',
        impact: -32,
        detail: 'High AI anomaly score (84/100) due to $70,000 compensation arithmetic mismatch and date inversion.',
      },
      {
        label: 'Company Verification Status',
        status: 'unavailable',
        impact: -5,
        detail: 'Apex Horizon Technologies LLC is currently pending/unverified.',
      },
      {
        label: 'Recruiter Domain Alignment',
        status: 'flagged',
        impact: -14,
        detail: 'Sender email uses gmail.com rather than corporate domain.',
      },
      {
        label: 'Authorized HR Source Confirmation',
        status: 'unavailable',
        impact: 0,
        detail: 'Unconfirmed by any authorized corporate representative.',
      },
    ],
    authorizedConfirmation: 'unconfirmed',
    createdAt: '2026-11-18T14:42:00.000Z',
  },
  {
    id: 'rep-veloce-duplicate',
    offerId: 'offer-veloce-duplicate',
    ownerUid: 'demo-candidate-aarav',
    sharedWithUids: [],
    riskScore: 91,
    trustScore: 14,
    riskClassification: 'high_risk',
    duplicateMatchPercent: 94,
    duplicateType: 'reused_ref_number',
    duplicateReasons: [
      'Offer reference VGS-2026-9901 matches a previously fingerprinted submission without exposing private owner data.',
      '94% normalized text similarity detected against a flagged boilerplate template.',
    ],
    aiSummary:
      'Elevated fraud and duplicate risk detected. The document matches 94% of a previously fingerprinted template and reuses offer reference VGS-2026-9901. The text also contains a prohibited upfront $450 "refundable background equipment deposit" clause, and Veloce Global Staffing Group has a confirmed fraud record in the human-reviewed Trust Registry.',
    authenticityIndicators: [],
    suspiciousSections: [
      {
        field: 'Onboarding Fee Clause',
        severity: 'high',
        excerpt: 'requires $450 refundable background equipment deposit prior to laptop dispatch',
        explanation: 'Upfront fee or refundable deposit demands are a primary indicator of employment advance-fee scams.',
      },
      {
        field: 'Reused Offer Reference',
        severity: 'high',
        excerpt: 'Reference: VGS-2026-9901',
        explanation: 'Reference identifier collided with prior anonymized fingerprint entries (private user data remains hidden).',
      },
    ],
    warnings: [
      'Entity Veloce Global Staffing Group has a human-reviewed confirmed fraud entry in Trust Registry (TR-2026-104).',
      '94% duplicate template similarity flagged.',
    ],
    recommendedNextSteps: [
      'Do NOT send any payment, deposit, or gift card/wire transfer.',
      'Attach this communication to Fraud Report FR-2026-8419 or file a new evidence record.',
    ],
    trustFactors: [
      {
        label: 'Document Structural Consistency (AI)',
        status: 'flagged',
        impact: -32,
        detail: 'High AI anomaly score (91/100) triggered by advance-fee payment clause.',
      },
      {
        label: 'Duplicate Document Check',
        status: 'flagged',
        impact: -22,
        detail: '94% normalized text similarity & reused offer reference VGS-2026-9901.',
      },
      {
        label: 'Trust Registry Fraud History',
        status: 'flagged',
        impact: -35,
        detail: 'Confirmed human-reviewed fraud record exists for veloce-talent.org.',
      },
    ],
    authorizedConfirmation: 'disputed',
    createdAt: '2026-11-22T17:12:00.000Z',
  },
];

export const DEMO_FINGERPRINTS: DocumentFingerprint[] = [
  {
    sha256Hash: '4f8a92c1d07b3e6a19c54f22d8a1e7b93c02f1a8b6d5e4c3f2a1b0c9d8e7f6a1',
    ownerUid: 'demo-candidate-aarav',
    companyName: 'Meridian Cloud Systems Pvt. Ltd.',
    offerRefHash: '8a1c3f9e2b4d7a0c1e5f8b3d2c6a9e4f1b7d3a5c8e2f0a4b6d8c1e3f5a7b9d01',
    normalizedSignature: 'meridian cloud systems pvt ltd offer of employment senior backend engineer annual total compensation 148000 fixed 125000 performance bonus 15000 sign on 8000',
    submissionCount: 1,
    isFlaggedDuplicate: false,
    firstSeenAt: '2026-11-10T10:15:00.000Z',
    lastSeenAt: '2026-11-10T10:15:00.000Z',
  },
  {
    sha256Hash: '7b1d45e9c30a8f2d6e4b1a9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d03',
    ownerUid: 'demo-candidate-aarav',
    companyName: 'Veloce Global Staffing Group',
    offerRefHash: 'c2e4a6b8d0f123456789abcdef0123456789abcdef0123456789abcdef990100',
    normalizedSignature: 'veloce global staffing group urgent remote offer lead platform engineer annual ctc 162000 refundable background equipment deposit 450 prior to dispatch',
    submissionCount: 4,
    isFlaggedDuplicate: true,
    firstSeenAt: '2026-10-29T08:30:00.000Z',
    lastSeenAt: '2026-11-22T17:10:00.000Z',
  },
];

export const DEMO_COMPENSATION_RECORDS: CompensationRecord[] = [
  {
    id: 'comp-rec-meridian',
    ownerUid: 'demo-candidate-aarav',
    offerId: 'offer-meridian-legit',
    companyName: 'Meridian Cloud Systems Pvt. Ltd.',
    designation: 'Senior Backend Engineer',
    annualCTC: 148000,
    fixedPay: 125000,
    variablePay: 15000,
    joiningBonus: 8000,
    currency: 'USD',
    consentedHrUids: ['demo-hr-priya'],
    consentExpiresAt: '2027-01-15T23:59:59.000Z',
    createdAt: '2026-11-10T10:20:00.000Z',
    updatedAt: '2026-11-12T14:00:00.000Z',
  },
  {
    id: 'comp-rec-prior',
    ownerUid: 'demo-candidate-aarav',
    companyName: 'Northstar FinTech Labs',
    designation: 'Backend Engineer II',
    annualCTC: 122000,
    fixedPay: 108000,
    variablePay: 14000,
    joiningBonus: 0,
    currency: 'USD',
    consentedHrUids: [],
    createdAt: '2026-09-14T11:00:00.000Z',
    updatedAt: '2026-09-14T11:00:00.000Z',
  },
];

export const DEMO_CONSENT_REQUESTS: ConsentRequest[] = [
  {
    id: 'creq-001',
    candidateUid: 'demo-candidate-aarav',
    requesterUid: 'demo-hr-priya',
    requesterName: 'Priya Nair',
    requesterCompany: 'Meridian Cloud Systems Pvt. Ltd.',
    recordId: 'comp-rec-meridian',
    scope: 'full_breakdown',
    status: 'approved',
    expiresAt: '2027-01-15T23:59:59.000Z',
    createdAt: '2026-11-11T09:15:00.000Z',
    updatedAt: '2026-11-12T14:00:00.000Z',
  },
  {
    id: 'creq-002',
    candidateUid: 'demo-candidate-aarav',
    requesterUid: 'demo-hr-rohan',
    requesterName: 'Rohan Kulkarni',
    requesterCompany: 'Meridian Cloud Systems Pvt. Ltd.',
    recordId: 'comp-rec-prior',
    scope: 'compensation_summary',
    status: 'pending',
    expiresAt: '2026-12-30T23:59:59.000Z',
    createdAt: '2026-11-26T16:40:00.000Z',
    updatedAt: '2026-11-26T16:40:00.000Z',
  },
];

export const DEMO_ACCESS_LOGS: AccessLog[] = [
  {
    id: 'alog-01',
    ownerUid: 'demo-candidate-aarav',
    actorUid: 'demo-hr-priya',
    actorName: 'Priya Nair (Meridian Cloud)',
    resourceType: 'offer_document',
    resourceId: 'offer-meridian-legit',
    action: 'Confirmed offer authenticity after candidate consent grant',
    createdAt: '2026-11-11T09:00:00.000Z',
  },
  {
    id: 'alog-02',
    ownerUid: 'demo-candidate-aarav',
    actorUid: 'demo-hr-priya',
    actorName: 'Priya Nair (Meridian Cloud)',
    resourceType: 'compensation_record',
    resourceId: 'comp-rec-meridian',
    action: 'Viewed consented compensation breakdown (expires Jan 15, 2027)',
    createdAt: '2026-11-12T14:05:00.000Z',
  },
];

export const DEMO_FRAUD_REPORTS: FraudReport[] = [
  {
    id: 'FR-2026-8419',
    reporterUid: 'demo-candidate-aarav',
    category: 'payment_demand',
    targetName: 'Veloce Global Staffing Group',
    targetDomain: 'veloce-talent.org',
    targetCompanyAdminUid: 'demo-flagged-owner',
    description:
      'Received unsolicited offer letter (ref VGS-2026-9901) demanding a $450 refundable equipment deposit before onboarding. Document matched existing boilerplate templates.',
    status: 'confirmed_fraud',
    resolutionNotes:
      'Human Trust Operations verified 4 independent evidence bundles showing advance-fee wire demands and non-existent registration numbers. Added to Trust Registry after review window.',
    createdAt: '2026-11-22T18:00:00.000Z',
    updatedAt: '2026-11-24T12:30:00.000Z',
  },
  {
    id: 'FR-2026-8502',
    reporterUid: 'demo-candidate-aarav',
    category: 'fake_recruiter',
    targetName: 'Apex Horizon Technologies LLC',
    targetDomain: 'gmail.com (claiming Apex Horizon)',
    targetCompanyAdminUid: 'demo-unverified-owner',
    description:
      'Recruiter communicating via hr.apexhorizon.offer@gmail.com issued an offer letter with a $70,000 discrepancy between itemized components and headline CTC.',
    status: 'under_investigation',
    resolutionNotes: 'Pending corporate domain ownership verification from Apex Horizon.',
    createdAt: '2026-11-19T10:10:00.000Z',
    updatedAt: '2026-11-20T15:00:00.000Z',
  },
];

export const DEMO_EVIDENCE_FILES: EvidenceFile[] = [
  {
    id: 'ev-001',
    reportId: 'FR-2026-8419',
    uploaderUid: 'demo-candidate-aarav',
    fileName: 'Veloce_Payment_Request_Email_Header.txt',
    sha256Hash: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f01234',
    summary: 'Email headers and wire-transfer instruction asking for $450 equipment deposit.',
    createdAt: '2026-11-22T18:05:00.000Z',
  },
];

export const DEMO_TRUST_REGISTRY: TrustRegistryEntry[] = [
  {
    id: 'TR-2026-001',
    entityName: 'Meridian Cloud Systems Pvt. Ltd.',
    entityType: 'company',
    domain: 'meridiancloud.io',
    reviewStatus: 'verified',
    evidenceRefs: ['cv-meridian-01'],
    decisionSummary: 'Corporate incorporation filing, GST registration, and DNS TXT verification confirmed by Trust Admin.',
    reviewedByAdminUid: 'demo-admin-officer',
    createdAt: '2026-08-24T16:00:00.000Z',
    updatedAt: '2026-08-24T16:00:00.000Z',
  },
  {
    id: 'TR-2026-104',
    entityName: 'Veloce Global Staffing Group',
    entityType: 'company',
    domain: 'veloce-talent.org',
    reviewStatus: 'confirmed_fraud',
    evidenceRefs: ['FR-2026-8419', 'ev-001'],
    decisionSummary: 'Confirmed advance-fee employment scam following human review of 4 corroborated evidence files. Appeals window remains open.',
    reviewedByAdminUid: 'demo-admin-officer',
    createdAt: '2026-11-24T12:30:00.000Z',
    updatedAt: '2026-11-24T12:30:00.000Z',
  },
  {
    id: 'TR-2026-118',
    entityName: 'Apex Horizon Technologies LLC',
    entityType: 'company',
    domain: 'apexhorizon-careers.co',
    reviewStatus: 'under_investigation',
    evidenceRefs: ['FR-2026-8502', 'cv-apex-02'],
    decisionSummary: 'Under human review following consumer-domain recruiter reports and pending corporate registration checks. Not blacklisted.',
    reviewedByAdminUid: 'demo-admin-officer',
    createdAt: '2026-11-20T15:00:00.000Z',
    updatedAt: '2026-11-20T15:00:00.000Z',
  },
];

export const DEMO_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'aud-01',
    actorUid: 'demo-candidate-aarav',
    eventType: 'OFFER_UPLOADED',
    targetId: 'offer-meridian-legit',
    summary: 'Uploaded Meridian_Cloud_Senior_Backend_Offer_2026.pdf (SHA-256 computed)',
    createdAt: '2026-11-10T10:15:00.000Z',
  },
  {
    id: 'aud-02',
    actorUid: 'demo-hr-priya',
    eventType: 'OFFER_CONFIRMED',
    targetId: 'offer-meridian-legit',
    summary: 'Authorized HR representative confirmed offer authenticity for Meridian Cloud Systems',
    createdAt: '2026-11-11T09:00:00.000Z',
  },
  {
    id: 'aud-03',
    actorUid: 'demo-candidate-aarav',
    eventType: 'CONSENT_APPROVED',
    targetId: 'creq-001',
    summary: 'Approved full compensation breakdown consent for Priya Nair (expires Jan 15, 2027)',
    createdAt: '2026-11-12T14:00:00.000Z',
  },
  {
    id: 'aud-04',
    actorUid: 'demo-candidate-aarav',
    eventType: 'DUPLICATE_FLAGGED',
    targetId: 'offer-veloce-duplicate',
    summary: '94% template similarity and reused offer reference VGS-2026-9901 flagged',
    createdAt: '2026-11-22T17:12:00.000Z',
  },
  {
    id: 'aud-05',
    actorUid: 'demo-admin-officer',
    eventType: 'REGISTRY_PUBLISHED',
    targetId: 'TR-2026-104',
    summary: 'Published human-reviewed Trust Registry decision for Veloce Global Staffing Group',
    createdAt: '2026-11-24T12:30:00.000Z',
  },
];

export const DEMO_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-01',
    recipientUid: 'demo-candidate-aarav',
    category: 'consent_request',
    title: 'New Compensation Consent Request',
    message: 'Rohan Kulkarni (Meridian Cloud Systems) requested compensation summary access for Northstar FinTech Labs.',
    read: false,
    actionPath: '/consent',
    createdAt: '2026-11-26T16:40:00.000Z',
  },
  {
    id: 'notif-02',
    recipientUid: 'demo-candidate-aarav',
    category: 'duplicate_alert',
    title: 'Duplicate Offer Template Detected (94%)',
    message: 'Veloce_Global_Platform_Lead_Offer_Copy.png matched existing offer reference VGS-2026-9901.',
    read: false,
    actionPath: '/verify/results/offer-veloce-duplicate',
    createdAt: '2026-11-22T17:12:00.000Z',
  },
  {
    id: 'notif-03',
    recipientUid: 'demo-candidate-aarav',
    category: 'fraud_update',
    title: 'Investigation Resolved: FR-2026-8419',
    message: 'VeriHire Trust Operations confirmed fraud findings against Veloce Global Staffing Group after human review.',
    read: true,
    actionPath: '/trust-registry',
    createdAt: '2026-11-24T12:30:00.000Z',
  },
];

export const DEMO_PUBLIC_VERIFICATIONS: PublicVerification[] = [
  {
    token: 'VH-QR-MERIDIAN-8841',
    ownerUid: 'demo-candidate-aarav',
    offerId: 'offer-meridian-legit',
    companyName: 'Meridian Cloud Systems Pvt. Ltd.',
    designation: 'Senior Backend Engineer',
    verificationStatus: 'Confirmed by Authorized HR',
    trustClassification: 'Low Risk (Trust Score 92/100)',
    sha256Prefix: '4f8a92c1d07b3e6a',
    active: true,
    issuedAt: '2026-11-11T09:05:00.000Z',
  },
];

export const SAMPLE_OFFER_TEXTS = {
  legitimate: {
    fileName: 'Sample_Meridian_Cloud_Offer.txt',
    text: `MERIDIAN CLOUD SYSTEMS PVT. LTD.
Corporate Office: Outer Ring Road, Bengaluru 560103 | https://meridiancloud.io
Offer Reference: MCS-OFFER-2026-4419
Issue Date: 2026-11-09

Dear Aarav Mehta,

We are pleased to extend an offer of employment for the full-time position of Senior Backend Engineer at Meridian Cloud Systems Pvt. Ltd.

Expected Joining Date: 2027-01-12
Compensation Summary (USD):
- Fixed Base Salary: $125,000 per annum
- Performance Variable Pay: $15,000 per annum
- One-Time Sign-On Bonus: $8,000
- Total Annual CTC (First Year): $148,000

Benefits: Comprehensive medical coverage, 401(k) 4% employer match, and $2,000 annual learning budget.

Authorized Signatory:
Priya Nair, Head of Talent Acquisition
Email: priya.nair@meridiancloud.io
Phone: +91-80-4112-9000`,
  },
  suspicious: {
    fileName: 'Sample_Apex_Horizon_Modified_Offer.txt',
    text: `APEX HORIZON TECHNOLOGIES LLC
Offer Reference: REF-001
Date Issued: 2026-11-18

Congratulations Aarav Mehta,

You have been selected for Staff Cloud Architect at Apex Horizon Technologies LLC!
Joining Date: 2026-11-15

Compensation Package:
Annual CTC: $245,000
Fixed Pay: $140,000
Variable Bonus: $25,000
Joining Bonus: $10,000

Please reply urgently to hr.apexhorizon.offer@gmail.com with scanned passport and bank routing details within 12 hours to lock this package.`,
  },
  duplicate: {
    fileName: 'Sample_Veloce_Duplicate_Template.txt',
    text: `VELOCE GLOBAL STAFFING GROUP
Website: https://veloce-talent.org
Offer Reference: VGS-2026-9901
Issue Date: 2026-11-21

Dear Candidate,
Welcome to Veloce Global Staffing Group as Lead Platform Engineer.
Joining Date: 2026-12-20
Annual CTC: $162,000 (Fixed: $142,000, Variable: $12,000, Joining Bonus: $8,000).

Note: All remote hires must submit a $450 refundable background equipment deposit prior to workstation dispatch. Contact onboarding@veloce-talent.org.`,
  },
};
