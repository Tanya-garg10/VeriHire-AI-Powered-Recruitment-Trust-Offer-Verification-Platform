# VeriHire Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity & Role Integrity**: No user may create a profile with `role: 'admin'` or escalate their own role to `'admin'` via client writes. Admin authority is verified strictly via `admins/{uid}` or verified admin email `gargtanya290@gmail.com` with `email_verified == true`.
2. **PII & Compensation Isolation**: Personal compensation records (`compensation_records`) and personal user profiles (`users`, `candidate_profiles`) are never publicly readable or listable. HR access to `compensation_records` requires the HR user's UID to be explicitly present in `consentedHrUids` and `consentExpiresAt > request.time`.
3. **Offer & Report Ownership**: `offer_documents`, `extracted_offer_data`, and `verification_reports` may only be read by `ownerUid`, UIDs explicitly added to `sharedWithUids`, or a verified Admin.
4. **Duplicate Detection Privacy**: `document_fingerprints` never stores candidate names, emails, or compensation values. List queries are restricted to `ownerUid == request.auth.uid` or Admin.
5. **Due Process in Trust Registry**: Only verified Admins can create or update `trust_registry` entries (preventing automatic AI blacklisting or unreviewed defamation).
6. **Temporal Integrity & Path Hardening**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (`size <= 128`), and `createdAt`/`updatedAt` timestamps are validated against `request.time`.

## 2. Dirty Dozen Adversarial Payloads

1. **Self-Privilege Escalation on Create**: Creating `/users/attacker` with `role: "admin"` -> **REJECTED** (`PERMISSION_DENIED`).
2. **Role Escalation on Update**: Updating `/users/attacker` `affectedKeys: ['role']` to `"admin"` -> **REJECTED** (`PERMISSION_DENIED`).
3. **Spoofed Unverified Email Admin**: Accessing admin collections with `token.email == "gargtanya290@gmail.com"` and `email_verified: false` -> **REJECTED** (`PERMISSION_DENIED`).
4. **Cross-Tenant Compensation Read**: HR user reading `/compensation_records/comp_1` when not in `consentedHrUids` -> **REJECTED** (`PERMISSION_DENIED`).
5. **Expired Consent Compensation Read**: HR user reading `/compensation_records/comp_1` when `consentExpiresAt <= request.time` -> **REJECTED** (`PERMISSION_DENIED`).
6. **Blanket List Scraping on Offers**: Querying `/offer_documents` without `where('ownerUid', '==', uid)` -> **REJECTED** (`PERMISSION_DENIED`).
7. **Shadow Field Injection on Offer Create**: Creating `/offer_documents/offer_1` with extra ghost key `isOfficialVerified: true` -> **REJECTED** (`PERMISSION_DENIED`).
8. **ID Poisoning**: Creating `/offer_documents/` with a 256-character or symbol-injected ID `../admin` -> **REJECTED** (`PERMISSION_DENIED`).
9. **Unauthorized Trust Registry Blacklisting**: Candidate or HR creating `/trust_registry/bad_co` with `reviewStatus: "confirmed_fraud"` -> **REJECTED** (`PERMISSION_DENIED`).
10. **Company Verification Self-Approval**: Company admin updating `/company_verifications/cv_1` `status` from `"pending"` to `"verified"` -> **REJECTED** (`PERMISSION_DENIED`).
11. **Timestamp Forgery**: Creating `/fraud_reports/fr_1` with backdated `createdAt` not equal to `request.time` -> **REJECTED** (`PERMISSION_DENIED`).
12. **Terminal State Bypass**: Updating a `fraud_reports` document whose status is already `"confirmed_fraud"` as a non-admin -> **REJECTED** (`PERMISSION_DENIED`).
