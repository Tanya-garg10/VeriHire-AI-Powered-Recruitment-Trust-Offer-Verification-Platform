/**
 * VeriHire Dirty Dozen Security Rules Verification Spec
 * Maps each of the 12 adversarial payloads in security_spec.md to expected PERMISSION_DENIED behavior.
 */
export interface RuleTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: RuleTestCase[] = [
  {
    id: 1,
    name: 'Self-Privilege Escalation on Create',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Users cannot create user documents with role == "admin" unless already isAdmin().'
  },
  {
    id: 2,
    name: 'Role Escalation on Update',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Users cannot alter role to "admin" on update.'
  },
  {
    id: 3,
    name: 'Spoofed Unverified Email Admin',
    collection: 'trust_registry',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() requires request.auth.token.email_verified == true.'
  },
  {
    id: 4,
    name: 'Cross-Tenant Compensation Read',
    collection: 'compensation_records',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'HR UID must be in consentedHrUids to read compensation_records.'
  },
  {
    id: 5,
    name: 'Expired Consent Compensation Read',
    collection: 'compensation_records',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'consentExpiresAt must be strictly greater than request.time.'
  },
  {
    id: 6,
    name: 'Blanket List Scraping on Offers',
    collection: 'offer_documents',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list requires resource.data.ownerUid == request.auth.uid or uid in sharedWithUids or isAdmin().'
  },
  {
    id: 7,
    name: 'Shadow Field Injection on Offer Create',
    collection: 'offer_documents',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidOfferDocument enforces data.keys().hasOnly(...) to block ghost keys.'
  },
  {
    id: 8,
    name: 'ID Poisoning',
    collection: 'offer_documents',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128.'
  },
  {
    id: 9,
    name: 'Unauthorized Trust Registry Blacklisting',
    collection: 'trust_registry',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Only verified human admins can write to trust_registry.'
  },
  {
    id: 10,
    name: 'Company Verification Self-Approval',
    collection: 'company_verifications',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Only isAdmin() can transition verification status to verified or rejected.'
  },
  {
    id: 11,
    name: 'Timestamp Forgery',
    collection: 'fraud_reports',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'createdAt and updatedAt must equal request.time on create.'
  },
  {
    id: 12,
    name: 'Terminal State Bypass',
    collection: 'fraud_reports',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Once fraud_reports reaches confirmed_fraud or resolved, non-admins cannot mutate it.'
  }
];
