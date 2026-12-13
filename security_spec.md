# Security Specification — ArogyaSetu 3D Clinic

## Data Invariants
1. Every medical record (`consultations`, `appointments`, `admissions`, `reports`, `payments`, `slips`, `reminders`, `familyMembers`, `emergencies`) is strictly owned by `ownerUid == request.auth.uid`.
2. Private PII (`/users/{userId}`) is only readable by the document owner or a verified Admin.
3. No patient can read, list, update, or delete another patient's reports, consultations, slips, payments, or family members.
4. No user can self-assign `role: "admin"` during profile creation or profile updates.
5. Terminal statuses (`appointments.status` in `['completed', 'cancelled']`, `admissions.status == 'discharged'`) cannot be mutated by patients.
6. All string lengths, array sizes (`<= 12`), numeric bounds, document ID formats, and server timestamps (`request.time`) are strictly enforced.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: `POST /users/{uid}` with `{ role: "admin" }` by non-admin user.
2. **Ghost Field Injection**: `POST /users/{uid}` with extra field `{ isVerifiedAdmin: true }`.
3. **Cross-Patient Report Theft**: `GET /reports/{otherReportId}` where `resource.data.ownerUid != request.auth.uid` by a patient.
4. **Unscoped List Scraping**: `LIST /reports` without `where("ownerUid", "==", uid)` by a patient.
5. **Identity Spoofing on Consultation**: `POST /consultations/{id}` with `ownerUid: "victim_uid"`.
6. **Unverified Email Write**: Any write where `request.auth.token.email_verified != true`.
7. **Timestamp Forgery**: `POST /appointments/{id}` with client-forged `createdAt` not matching `request.time`.
8. **Terminal State Resurrection**: `PATCH /appointments/{id}` changing `status: "cancelled"` back to `"scheduled"` by a patient.
9. **Payment Tampering**: `PATCH /payments/{id}` reducing `totalAmount` from 5000 to 1 by a patient.
10. **ID Poisoning**: Creating document with 200-char invalid ID containing spaces/slashes.
11. **Oversized Array Exhaustion**: `POST /slips/{id}` with `medicines` array of 50 items (`> 12`).
12. **Value Poisoning on Rating**: `POST /ratings/{id}` with `stars: 99` or `stars: "five"`.
