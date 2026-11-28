# Campus Signal — Milestone 2 Security Specification & Test Guide

## Data & Access Invariants

1. **Default-Deny Baseline**: Every unspecified document path is rejected (`allow read, write: if false`).
2. **PII & Reflection Isolation**: Student private profiles (`users/{userId}/private/profile`), saved opportunities, self-reported participation records, notifications, and private reflections are readable and writable only by `request.auth.uid == userId`. Organisers, other students, and administrators cannot access them.
3. **Trusted Role Separation**: `admins/{userId}` is never writable by clients. `organisers/{userId}` is writable only by verified administrators (`isAdmin()`). Ordinary student accounts cannot grant themselves organiser or admin privileges.
4. **Organisation Ownership vs. Verification**: Only active organisers (`isOrganiser()`, requiring `organisers/{uid}.status == 'active'`) can read or list their own `organisations/{orgId}` document and create **at most one** organisation profile (`orgId == request.auth.uid`, `ownerUid == request.auth.uid`, `verificationStatus == 'unverified'`). Guests, ordinary students, and suspended organisers cannot `get` or `list` organisation documents, preventing public enumeration of `ownerUid` and `verifiedBy`. Active owners can edit only `description` and `updatedAt` (organisation `name` is immutable to ordinary organisers); only `isAdmin()` can read all organisations and update `verificationStatus`, `verifiedAt`, and `verifiedBy`.
5. **Opportunity Publishing & Suspended Organiser Gate**: Only an active organiser owning the referenced `organisations/{organiserId}` (`ownerUid == request.auth.uid`) can create, update, or delete opportunities for that organisation, or `get`/`list` unpublished (`draft`/`archived`) opportunities. Suspended organisers (`status == 'suspended'`) retain public read access to published listings only and are blocked from listing unpublished opportunities or performing any writes. Public directory views read publisher attribution (`organiserName`) and `verificationStatus` directly from published `opportunities` records. Administrators retain separate moderation control over `publicationStatus`, `verificationStatus`, and `organiserName`.
6. **Experience Moderation Gate**: Students can submit experiences with `reviewStatus == 'pending'` and edit content only while `pending` or `changes_requested`. Students cannot modify `authorUid`, `reviewStatus`, `reviewedBy`, `reviewedAt`, or `reviewNote`, and cannot delete approved experiences. Only `isAdmin()` can approve, reject, or request changes.
7. **Report Governance**: Signed-in users can submit reports with `reporterUid == request.auth.uid` and `status == 'open'`. Reading, listing, updating (`status`, `reviewedBy`, `resolutionNote`), and deleting reports are restricted exclusively to `isAdmin()`.
8. **MVP Email Verification Rule**: Per Technical Architecture Draft 1.1 Section 5.1 and Milestone 2 approval, `request.auth.token.email_verified == true` is **not** required for ordinary email/password MVP writes.
9. **Connectivity Probe Isolation**: `test/connection` allows single-document `get` only and denies all `list`, `create`, `update`, and `delete` operations.
10. **Full `selectedInterests` Element Validation**: `users/{userId}.selectedInterests` must be a `list` of `0..20` items (`isValidInterestsList` delegating to `isValidInterestSliceA` for indices `0..9` and `isValidInterestSliceB` for indices `10..19` via short-circuited `isValidInterestItemAt`) where every element is a string of `1..60` characters, supporting custom interest tags while rejecting missing fields, non-list values, >20 items, and malformed entries at any position.

## Security Test Matrix (`firestore.rules.test.ts`)

1. **Guest & Public Queries**: Public reads on `test/connection`, published `opportunities`, and approved `experiences`; denies `organisations`, drafts, unfiltered `opportunities` list queries, `users`, `private/profile`, `reports`, and client writes to `test/connection`.
2. **Student Isolation**: Owner CRUD on `users/{uid}`, `savedOpportunities`, and `reflections`; blocks cross-student and administrator reads/writes.
3. **Private Profile (`users/{userId}/private/profile`)**: Owner read/write with strict `docId == 'profile'`, `notificationPrefs` nested key checks, and no `list`; blocks other students, admins, and shadow fields.
4. **Participation Records (`users/{userId}/participationRecords`)**: Enforces `isOwner(uid)`, `selfReported == true`, immutable `targetId`/`completedAt`, and blocks cross-student/admin access.
5. **Notifications (`users/{userId}/notifications`)**: Allows owner `get`, `list`, `read`-only update (with validated internal `linkPath`, `targetType`, and `targetId`), and owner `delete` (dismissal); denies client `create`, content edits (`title`/`body`/`type`), open-redirect `linkPath` values, and cross-user/admin access.
6. **Role Escalation Prevention**: Blocks students from writing `admins`, `organisers`, `organisations`, or `opportunities`.
7. **Organisation Ownership & Cross-Org Protection**: Blocks self-verification, `ownerUid` transfer, and creating opportunities under another organiser's `organisations/{orgId}`.
8. **Suspended Organiser Isolation**: Verifies suspended organisers (`status == 'suspended'`) cannot `get` or `list` unpublished opportunities and cannot create, update, or delete organisations or opportunities.
9. **Administrator Verification & Moderation**: Verifies admin ability to verify/unverify organisations, grant/suspend `organisers`, moderate opportunities, and approve/reject/request changes on experiences while blocking `verifiedBy`/`reviewedBy` spoofing, org/experience content tampering, and writes to `admins/{uid}`.
10. **Experience Moderation & Deletion Locks**: Allows student edits/deletions only before approval; blocks self-approval, `authorUid` changes, and deletion after approval.
11. **Report Administration**: Allows signed-in open report submission while restricting `get`, `list`, `update`, and `delete` strictly to `isAdmin()`.
12. **Schema & Boundary Guards**: Rejects shadow-field injection (`isAdmin: true`), non-HTTPS `registrationUrl` (`http://`, `javascript:`), invalid categories, and oversized string fields (`displayName`, `title`, `description`, `cost`, `content`, `reason`).
13. **Bounded Array Validation (`selectedInterests`)**: Verifies empty, 1-item, multi-item, custom tag, exact 60-char strings, and 20-item arrays succeed while missing `selectedInterests`, non-list values (string/map), 21+ items, non-strings (at indices `0`, `1`, `9`, `10`, `18`, and `19`), empty strings, 61-char strings (index `0` and later positions), and cross-student updates fail.
14. **Milestone 4 Organisation & Opportunity Isolation**: Verifies guests/students/suspended organisers cannot read or list `organisations`; active organisers access only their own organisation, can create at most one (`orgId == uid`), cannot rename or alter verification/ownership fields, and can only manage their own opportunities with owner-scoped queries while public queries return published items only.
15. **Milestone 5 Participation & Experience Ownership**: Verifies student-only ownership for `savedOpportunities`, `interestedOpportunities`, `participationRecords`, and `reflections`, plus student submission/resubmission and admin approval gates on `experiences`.
16. **Milestone 7 Notifications, Reporting & Admin Audit Logging**: Verifies owner notification dismissal, validated internal `linkPath` values, backend-only notification creation (`allow create: if false`), and `adminAuditLogs` requiring an atomic `writeBatch` mutation against the corresponding target document (`isValidAuditTargetMutation`) while denying standalone/forged audit logs, updates, and deletions.

---

## Executing the Complete Security Test Suite on Windows (Java 11+ / JDK 21 Required for Firebase CLI v15)

The Firebase Local Emulator Suite (`firebase emulators:exec --only firestore ...`) requires **Java 11 or newer** generally, and the installed **Firebase CLI (`firebase-tools` v15.36.0) specifically requires JDK 21 or newer** (`MIN_SUPPORTED_JAVA_MAJOR_VERSION = 21`) available on your system `PATH`. Installing **Eclipse Temurin JDK 21 LTS** satisfies both requirements.

### Step 1: Install JDK 21 LTS on Windows

Choose either **winget** (recommended) or the **MSI installer**:

#### Option A — Using Windows Package Manager (`winget`)

Open **PowerShell** or **Command Prompt** and install JDK 21 LTS:

```powershell
winget install EclipseAdoptium.Temurin.21.JDK
```

*(Alternative: `winget install Microsoft.OpenJDK.21`)*

Close and reopen your terminal window so the updated `PATH` and `JAVA_HOME` environment variables take effect.

#### Option B — Using the Graphical Installer (MSI)

1. Download **Eclipse Temurin JDK 21 LTS** for **Windows x64** (`.msi`) from <https://adoptium.net/temurin/releases/>.
2. Run the `.msi` installer and ensure **"Add to PATH"** and **"Set JAVA_HOME variable"** are enabled in the setup options.
3. Open a new **PowerShell** or **Command Prompt** window after installation completes.

#### Verify Java Installation

Run:

```powershell
java -version
```

Confirm the output reports version `21` or higher (for example, `openjdk version "21.x.x"`). If Windows reports that `java` is not recognized, verify that `%JAVA_HOME%\bin` (for example, `C:\Program Files\Eclipse Adoptium\jdk-21...\bin`) is listed in **System Properties -> Environment Variables -> Path**, then restart your terminal.

---

### Step 2: Verify Node.js & Firebase CLI Prerequisites

From the project root directory in PowerShell or Command Prompt:

1. Install project dependencies (if not already installed):
   ```powershell
   npm install
   ```
2. Ensure Firebase CLI (`firebase`) is installed globally or available via `npx`:
   ```powershell
   npm install -g firebase-tools
   firebase --version
   ```
   *(If you prefer not to install globally, substitute `npx firebase-tools` for `firebase` in Step 4 below.)*

---

### Step 3: Run Static Checks Before the Emulator Suite

Run rules linting, unit validation tests, TypeScript type checking, and the production build:

```powershell
npm run lint:rules
npm run test:unit
npm run test:functions
npm run lint
npm run build
```

---

### Step 4: Execute the Complete Firebase Emulator Security & E2E Test Suites

Ensure local ports `8080` (Firestore), `9099` (Auth), and `5001` (Functions) configured in `firebase.json` are free, then run:

```powershell
npm run test:rules
```

To also run Playwright browser journeys against local Firebase Emulators:

```powershell
$env:VITE_USE_FIREBASE_EMULATOR="true"
firebase emulators:exec --only auth,firestore "npx playwright test"
```

*Notes for Windows:*
- The first run may take up to a minute while `firebase-tools` downloads the Emulator JARs into `%USERPROFILE%\.cache\firebase\emulators`.
- `firebase.json` points the Firestore emulator to `firestore.rules` on `127.0.0.1:8080`, and `firestore.rules.test.ts` clears emulator state before every test case via `testEnv.clearFirestore()`.
- All Milestone 2–7 security test suites in `firestore.rules.test.ts` execute in-process against the local emulator without touching live cloud data in `campus-signal-c0d53`.
- See `RELEASE_AND_OPERATIONS.md` for production App Check, Cloud Functions/Resend Secret Manager, PITR backup, and monitoring procedures.
