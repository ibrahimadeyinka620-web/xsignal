import { MilestoneSummary } from '../types/navigation';
import { ROUTES } from './navigation';

export const DRAFT_MILESTONES: MilestoneSummary[] = [
  {
    number: '01',
    title: 'Project foundation',
    status: 'Completed',
    summary:
      'Modular React, TypeScript, and Vite application shell with responsive navigation, client-side routing, public discovery scaffolding, and honest milestone boundaries.',
    deliverables: [
      'React + TypeScript + Vite project structure',
      'Responsive desktop top bar & Escape-accessible mobile drawer',
      'Public discovery pages & milestone routes',
      'Zero premature auth, database, or AI simulation',
    ],
    routeLink: { label: 'Explore Fields', to: ROUTES.FIELDS },
  },
  {
    number: '02',
    title: 'Firebase foundation',
    status: 'Completed',
    summary:
      'Connected Campus Signal to dedicated Firebase project campus-signal-c0d53 with Authentication, Cloud Firestore, security rules, and App Check setup.',
    deliverables: [
      'Dedicated Firebase project & web application registration',
      'Firebase Authentication & Cloud Firestore connection',
      'Firebase App Check debug & production configuration',
      'Deployed Firestore security rules & static lint checks',
    ],
  },
  {
    number: '03',
    title: 'Accounts and permissions',
    status: 'Completed',
    summary:
      'Student email-and-password accounts without mandatory email verification for the MVP, optional skippable interest onboarding, private profile storage, and backend-enforced role separation.',
    deliverables: [
      'Single /auth page for registration, login, and password reset',
      'Optional, skippable /onboarding and /profile management',
      'Protected student, active organiser, and administrator routes',
      'Private student profile & full selectedInterests validation',
    ],
    routeLink: { label: 'Account Access', to: ROUTES.AUTH },
  },
  {
    number: '04',
    title: 'Discovery and opportunities',
    status: 'Completed',
    summary:
      'Live Cloud Firestore opportunity directory, multi-facet search and filtering, public detail pages with WAT timestamps, and direct organiser organisation and opportunity publishing.',
    deliverables: [
      'Live Firestore opportunity directory & public detail pages',
      'Category, canonical type, format, location, keyword & status filters',
      'Active organiser organisation setup & opportunity publishing',
      'Publisher attribution separate from verification status',
    ],
    routeLink: { label: 'Opportunities Directory', to: ROUTES.OPPORTUNITIES },
  },
  {
    number: '05',
    title: 'Student participation',
    status: 'Completed',
    summary:
      'Students can save opportunities, mark interest separately, record self-reported completion history, write strictly private reflections, and submit experiences pending administrator approval.',
    deliverables: [
      'Separate Saved & Interested opportunity lists in Student Workspace',
      'Self-reported completion records (unverified) & history',
      'Student experience submissions, editing, resubmission & public approved list',
      'Strictly private-by-default student reflections',
    ],
    routeLink: { label: 'Student Workspace', to: ROUTES.WORKSPACE },
  },
  {
    number: '06',
    title: 'Hybrid AI',
    status: 'Completed',
    summary:
      'Firebase AI Logic hybrid inference with ONLY_ON_DEVICE default for guests/unconsented users, PREFER_ON_DEVICE when consented, user-triggered local model download, and grounded opportunity matching.',
    deliverables: [
      'Browser Prompt API availability check & user-triggered download progress',
      'Interest Discovery Assistant with structured JSON validation',
      'Reflection Assistant with extra per-action cloud confirmation safeguard',
      'Development Suggestions grounded strictly in published Firestore opportunities',
    ],
    routeLink: { label: 'Hybrid AI Discovery', to: ROUTES.DISCOVER },
  },
  {
    number: '07',
    title: 'Notifications and administration',
    status: 'Completed',
    summary:
      'Preference-controlled in-app and Resend email notifications via 2nd Gen Cloud Functions, student dismissal with validated deep links, content reporting, and an audited administrator moderation console.',
    deliverables: [
      '2nd Gen Cloud Functions & scheduled deadline reminders (Blaze deployment gated)',
      'In-app Workspace notifications with read/dismiss & Resend secret integration',
      'Content reporting & atomic writeBatch admin moderation + audit logs',
      'Organisation verification sync & organiser role granting/suspension',
    ],
    routeLink: { label: 'Admin & Moderation', to: ROUTES.ADMIN },
  },
  {
    number: '08',
    title: 'Testing and release',
    status: 'Release Ready (Pending Deployment)',
    summary:
      'Expanded unit, security-rule, Cloud Functions, and Playwright browser test suites alongside production App Check, Secret Manager, backup, and deployment documentation.',
    deliverables: [
      'Authorised vs. unauthorised Firestore security rule suite (incl. M7 audit/reports)',
      'Backend notification unit suite & Playwright desktop/mobile browser tests',
      'Production App Check, Blaze/Functions, backup & monitoring documentation',
    ],
  },
];
