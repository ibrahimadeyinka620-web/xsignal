# Campus Signal — Production Setup, Release & Operations Guide

This guide documents the production configuration, security controls, operational runbooks, and release gates for **Campus Signal** (`campus-signal-c0d53`, Firestore named database `ai-studio-campussignal-9c91eed6-fc14-4e59-bb27-e4dfdc6b9db7`).

> **Current Environment Boundary:** Cloud Functions, Blaze billing, Secret Manager values, Firestore rules/indexes, and Firebase Hosting have **not** been deployed or activated in this workspace. Execute the steps below intentionally only when ready for staging or production release.

---

## 1. Production App Check Configuration (Not Activated Here)

Campus Signal initializes Firebase App Check via `src/services/firebase/appCheck.ts`:

- **Development (`import.meta.env.DEV`)**: Uses `self.FIREBASE_APPCHECK_DEBUG_TOKEN` when `VITE_APP_CHECK_DEBUG_TOKEN` or `VITE_RECAPTCHA_SITE_KEY` is provided in `.env.local` (auto-generating a console debug token when `VITE_RECAPTCHA_SITE_KEY` is set without `VITE_APP_CHECK_DEBUG_TOKEN`).
- **Production (`import.meta.env.PROD`)**: Requires a real **reCAPTCHA v3 public site key** supplied via `VITE_RECAPTCHA_SITE_KEY` at build time (or `recaptchaSiteKey` in `firebase-applet-config.json`). No placeholder or invented key is committed.

### Steps to Enable in Production
1. Register your production hosting domain(s) (e.g., `campus-signal-c0d53.web.app`, `campus-signal-c0d53.firebaseapp.com`, and any custom domain) in **Google reCAPTCHA Admin** using **reCAPTCHA v3**.
2. In **Firebase Console → App Check → Apps → Web app**, register the reCAPTCHA v3 secret key.
3. Build the frontend with `VITE_RECAPTCHA_SITE_KEY="<your-real-recaptcha-v3-site-key>" npm run build`.
4. Verify in Firebase Console App Check metrics that genuine requests return verified App Check tokens **before** switching Cloud Firestore / Authentication enforcement from *Unenforced* to *Enforced*.
5. Confirm `ErrorBoundary` and `FirebaseProvider` show zero `misconfigured` alerts in the production build.

---

## 2. Cloud Functions (2nd Gen), Cloud Scheduler & Resend Email Setup

Backend notification triggers and scheduled deadline reminders live in `functions/` and target the named Firestore database `ai-studio-campussignal-9c91eed6-fc14-4e59-bb27-e4dfdc6b9db7`.

### Required Firebase Project Prerequisites (Not Activated Here)
1. **Upgrade to Firebase Blaze (pay-as-you-go) plan** in Firebase Console (required for Cloud Functions v2, Cloud Build, Artifact Registry, Secret Manager, and Cloud Scheduler).
2. Enable required Google Cloud APIs (automated on first `firebase deploy --only functions` or manually):
   - `cloudfunctions.googleapis.com`
   - `run.googleapis.com`
   - `cloudscheduler.googleapis.com`
   - `secretmanager.googleapis.com`
   - `eventarc.googleapis.com`
3. **Configure Resend & Secret Manager** (NEVER expose `RESEND_API_KEY` in frontend code or `VITE_*`):
   - Verify a sender domain in Resend (e.g. `notifications@<your-domain>`).
   - Store the secret:
     ```bash
     firebase functions:secrets:set RESEND_API_KEY
     ```
   - Set non-secret runtime parameters (optional environment config for `functions`):
     - `APP_BASE_URL=https://campus-signal-c0d53.web.app`
     - `RESEND_FROM_EMAIL="Campus Signal <notifications@your-verified-domain>"`
     - `FIRESTORE_DATABASE_ID=ai-studio-campussignal-9c91eed6-fc14-4e59-bb27-e4dfdc6b9db7`
4. **Deploy Functions**:
   ```bash
   npm --prefix functions run build
   firebase deploy --only functions
   ```
   Deployed functions:
   - `onOpportunityCreated` — interest-match notifications for published opportunities
   - `onOpportunityUpdated` — transition-to-published interest matching + significant-field updates (`status`, `publicationStatus`, `deadline`, `eventDate`, `location`, `title`) deduplicated per saved/interested user
   - `onExperienceUpdated` — notifies student author on `approved` / `rejected` / `changes_requested`
   - `onOrganisationUpdated` — syncs `verificationStatus` changes across that organisation's `opportunities`
   - `sendUpcomingDeadlineReminders` — scheduled `every 6 hours` (`Africa/Lagos`) for 48h/24h windows with deterministic idempotency keys (`deadline_{oppId}_{windowKey}`)

---

## 3. Firestore Rules & Indexes Deployment

Ensure `firestore.rules` and `DRAFT_firestore.rules` remain byte-for-byte identical:
```bash
npm run lint:rules
```
When ready to deploy security rules and composite/collection-group indexes:
```bash
firebase deploy --only firestore:rules,firestore:indexes
```
> **Note:** `firestore.indexes.json` includes `COLLECTION_GROUP` field overrides for `savedOpportunities.opportunityId` and `interestedOpportunities.opportunityId`. Allow index build completion in Firebase Console before high-volume `onOpportunityUpdated` / `sendUpcomingDeadlineReminders` triggers run.

---

## 4. Backup, Point-in-Time Recovery (PITR) & Recovery Procedures

### Enable Automated Backups & PITR (Named Database)
1. Enable **Firestore Point-in-Time Recovery (PITR)** (7-day retention) on database `ai-studio-campussignal-9c91eed6-fc14-4e59-bb27-e4dfdc6b9db7`:
   ```bash
   gcloud firestore databases update \
     --database="ai-studio-campussignal-9c91eed6-fc14-4e59-bb27-e4dfdc6b9db7" \
     --enable-pitr \
     --project="campus-signal-c0d53"
   ```
2. Configure **daily scheduled Firestore exports** to a versioned, retention-locked GCS bucket in the same region:
   ```bash
   gcloud firestore backups schedules create \
     --database="ai-studio-campussignal-9c91eed6-fc14-4e59-bb27-e4dfdc6b9db7" \
     --recurrence=daily \
     --retention=30d \
     --project="campus-signal-c0d53"
   ```

### Recovery Runbook
- **Accidental deletion / data corruption:** Restore to a new temporary Firestore database or target collections from the latest PITR timestamp or daily backup via `gcloud firestore databases restore`, validate integrity, then promote/merge affected documents.
- **Bad rules deployment:** Roll back in Firebase Console → Firestore → Rules → Version history, or redeploy verified `firestore.rules` from Git.
- **Bad frontend release:** Use Firebase Hosting rollback (`firebase hosting:rollback`) or redeploy previous tagged build.

---

## 5. Monitoring, Alerting & Security Incident Response

1. **Cloud Monitoring Alerts**:
   - Cloud Functions error rate > 2% or 5xx latency spikes on `onOpportunityCreated`, `onOpportunityUpdated`, `sendUpcomingDeadlineReminders`.
   - Firestore denied-requests spike (monitors abuse or misconfigured client queries).
   - Resend delivery bounce / failure logs via Cloud Logging metric on `Skipped`/`Failed` email delivery warnings.
2. **Billing & Quota Budgets**:
   - Configure a Firebase / GCP budget alert at 50%, 80%, and 100% of monthly threshold, plus Gemini / Firebase AI Logic quota caps.
3. **Audit Trail**:
   - Every client-side administrative action (experience review, organisation verification, organiser role grant/suspension, opportunity moderation, report update/deletion) is enforced by `firestore.rules` (`isValidAuditTargetMutation`) to require an atomic `writeBatch` record in `adminAuditLogs/{logId}`.

---

## 6. Dependency Audit & Cleanup Assessment

### Security Audit (`bun audit`)
- Current `bun audit` flags **2 transitive advisories** in `@grpc/grpc-js@1.9.16` (`GHSA-m9gg-hp2v-232j` High, `GHSA-f596-whhp-79r4` Low) pulled by `firebase > @firebase/firestore-compat > @firebase/firestore`.
- Campus Signal does **not** directly invoke gRPC server code in the browser, and `@grpc/grpc-js` should not be force-overridden without testing full `firebase` SDK compatibility. Track upstream `firebase` JS SDK releases for a non-breaking patch bump.

### Unused / Dormant Dependency Recommendations (Retained for Safe Separation)
The following dependencies remain in `package.json` and were intentionally **not** removed during Milestone 7/8 to avoid unapproved dependency deletions:
- `@google/genai` — unused at runtime (`src/` uses `firebase/ai` for Hybrid AI). Safe candidate to remove in a post-release cleanup PR.
- `express` & `@types/express` — unused in this Vite SPA (`vite.config.ts` / SPA routing). Safe candidate to remove in cleanup PR.
- `dotenv` — unused by Vite directly (Vite reads `.env*` automatically). Safe candidate to remove in cleanup PR.
- `motion` — unused across `src/` (CSS transitions used instead). Safe candidate to remove in cleanup PR.
