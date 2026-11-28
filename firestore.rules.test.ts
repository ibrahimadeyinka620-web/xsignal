import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

let testEnv: RulesTestEnvironment;

const PROJECT_ID = 'campus-signal-c0d53';

function getEmulatorHostAndPort(): { host: string; port: number } {
  const raw = process.env.FIRESTORE_EMULATOR_HOST?.trim();
  if (raw) {
    const lastColon = raw.lastIndexOf(':');
    if (lastColon > 0) {
      const host = raw.slice(0, lastColon).replace(/^\[|\]$/g, '');
      const port = Number(raw.slice(lastColon + 1));
      if (host && Number.isInteger(port) && port > 0) {
        return { host, port };
      }
    }
  }
  return { host: '127.0.0.1', port: 8080 };
}

function buildValidOpportunityPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Campus Systems Workshop',
    description: 'Hands-on session covering distributed systems fundamentals.',
    organiserId: 'orgA',
    organiserOwnerUid: 'orgUserA',
    organiserName: 'OAU Tech Society',
    verificationStatus: 'unverified',
    category: 'software-digital',
    type: 'Workshops',
    format: 'in-person',
    eligibility: 'All OAU students',
    location: 'OAU Campus',
    registrationUrl: 'https://example.org/register',
    status: 'open',
    publicationStatus: 'published',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

before(async () => {
  const { host, port } = getEmulatorHostAndPort();
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host,
      port,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const now = serverTimestamp();

    await setDoc(doc(db, 'test', 'connection'), { ok: true });
    await setDoc(doc(db, 'admins', 'admin1'), { grantedAt: now });

    await setDoc(doc(db, 'organisers', 'orgUserA'), {
      uid: 'orgUserA',
      status: 'active',
      grantedBy: 'admin1',
      grantedAt: now,
    });
    await setDoc(doc(db, 'organisers', 'orgUserB'), {
      uid: 'orgUserB',
      status: 'active',
      grantedBy: 'admin1',
      grantedAt: now,
    });
    await setDoc(doc(db, 'organisers', 'orgUserFresh'), {
      uid: 'orgUserFresh',
      status: 'active',
      grantedBy: 'admin1',
      grantedAt: now,
    });
    await setDoc(doc(db, 'organisers', 'orgUserSuspended'), {
      uid: 'orgUserSuspended',
      status: 'suspended',
      grantedBy: 'admin1',
      grantedAt: now,
    });

    await setDoc(doc(db, 'organisations', 'orgA'), {
      name: 'OAU Tech Society',
      description: 'Student engineering and software community.',
      ownerUid: 'orgUserA',
      verificationStatus: 'unverified',
      verifiedAt: null,
      verifiedBy: null,
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'organisations', 'orgB'), {
      name: 'OAU Civic Forum',
      description: 'Campus civic policy dialogue.',
      ownerUid: 'orgUserB',
      verificationStatus: 'verified',
      verifiedAt: now,
      verifiedBy: 'admin1',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'organisations', 'orgSuspended'), {
      name: 'OAU Suspended Org',
      description: 'Organisation belonging to a suspended organiser.',
      ownerUid: 'orgUserSuspended',
      verificationStatus: 'unverified',
      verifiedAt: null,
      verifiedBy: null,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'opportunities', 'oppPublished'), {
      title: 'Intro to Open Source Workshop',
      description: 'Hands-on session covering Git and collaborative workflows.',
      organiserId: 'orgA',
      organiserOwnerUid: 'orgUserA',
      organiserName: 'OAU Tech Society',
      verificationStatus: 'unverified',
      category: 'software-digital',
      type: 'Workshops',
      format: 'in-person',
      eligibility: 'All OAU students',
      location: 'OAU Campus',
      registrationUrl: 'https://example.org/register',
      status: 'open',
      publicationStatus: 'published',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'opportunities', 'oppDraft'), {
      title: 'Draft Hackathon',
      description: 'Internal draft listing not yet published.',
      organiserId: 'orgA',
      organiserOwnerUid: 'orgUserA',
      organiserName: 'OAU Tech Society',
      verificationStatus: 'unverified',
      category: 'software-digital',
      type: 'Hackathons',
      format: 'hybrid',
      eligibility: 'All OAU students',
      location: 'OAU Campus',
      registrationUrl: 'https://example.org/draft',
      status: 'upcoming',
      publicationStatus: 'draft',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'opportunities', 'oppSuspendedPublished'), {
      title: 'Legacy Published Workshop',
      description: 'Published listing created before organiser suspension.',
      organiserId: 'orgSuspended',
      organiserOwnerUid: 'orgUserSuspended',
      organiserName: 'OAU Suspended Org',
      verificationStatus: 'unverified',
      category: 'civic-policy',
      type: 'Workshops',
      format: 'in-person',
      eligibility: 'All OAU students',
      location: 'OAU Campus',
      registrationUrl: 'https://example.org/suspended-pub',
      status: 'open',
      publicationStatus: 'published',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'opportunities', 'oppSuspendedDraft'), {
      title: 'Suspended Organiser Draft',
      description: 'Unpublished draft owned by a suspended organiser.',
      organiserId: 'orgSuspended',
      organiserOwnerUid: 'orgUserSuspended',
      organiserName: 'OAU Suspended Org',
      verificationStatus: 'unverified',
      category: 'civic-policy',
      type: 'Workshops',
      format: 'online',
      eligibility: 'All OAU students',
      location: 'Online',
      registrationUrl: 'https://example.org/suspended-draft',
      status: 'upcoming',
      publicationStatus: 'draft',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'users', 'studentA'), {
      uid: 'studentA',
      displayName: 'Student A',
      selectedInterests: ['software-digital'],
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'users', 'studentA', 'private', 'profile'), {
      email: 'student.a@oauife.edu.ng',
      faculty: 'Technology',
      department: 'Computer Science & Engineering',
      level: '300 Level',
      cloudAiConsent: false,
      notificationPrefs: { inApp: true, email: false },
      updatedAt: now,
    });
    await setDoc(doc(db, 'users', 'studentA', 'participationRecords', 'rec1'), {
      targetType: 'opportunity',
      targetId: 'oppPublished',
      targetTitle: 'Intro to Open Source Workshop',
      selfReported: true,
      notes: 'Completed Git branching lab.',
      completedAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'users', 'studentA', 'reflections', 'refl1'), {
      title: 'First workshop notes',
      content: 'Practised collaborative problem solving.',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'users', 'studentA', 'notifications', 'notif1'), {
      type: 'interest_match',
      title: 'New software opportunity',
      body: 'Intro to Open Source Workshop matches your interests.',
      read: false,
      createdAt: now,
    });
    await setDoc(doc(db, 'users', 'studentA', 'notifications', 'notifWithLink'), {
      type: 'deadline',
      title: 'Application deadline approaching',
      body: 'Intro to Open Source Workshop closes within 48 hours.',
      read: false,
      linkPath: '/opportunities/oppPublished',
      targetType: 'opportunity',
      targetId: 'oppPublished',
      createdAt: now,
    });

    await setDoc(doc(db, 'experiences', 'expPending'), {
      authorUid: 'studentA',
      title: 'Campus Robotics Build Night',
      description: 'Participated in an evening hardware prototype build.',
      category: 'hardware-engineering',
      reviewStatus: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'experiences', 'expApproved'), {
      authorUid: 'studentA',
      title: 'Inter-Faculty Athletics Meet',
      description: 'Competed in the 400m campus relay.',
      category: 'sports-physical',
      reviewStatus: 'approved',
      reviewedBy: 'admin1',
      reviewedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'experiences', 'expChangesRequested'), {
      authorUid: 'studentA',
      title: 'Solar Microgrid Field Visit',
      description: 'Visited the campus solar array with engineering peers.',
      category: 'hardware-engineering',
      reviewStatus: 'changes_requested',
      reviewedBy: 'admin1',
      reviewedAt: now,
      reviewNote: 'Add what specific system measurements your team observed.',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'experiences', 'expRejected'), {
      authorUid: 'studentA',
      title: 'Incomplete Draft Note',
      description: 'Too short and missing context about the event.',
      category: 'civic-policy',
      reviewStatus: 'rejected',
      reviewedBy: 'admin1',
      reviewedAt: now,
      reviewNote: 'Insufficient detail.',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'reports', 'repSeeded'), {
      reporterUid: 'studentA',
      targetType: 'opportunity',
      targetId: 'oppPublished',
      reason: 'Seeded moderation test report.',
      status: 'open',
      createdAt: now,
      updatedAt: now,
    });
  });
});

describe('Campus Signal Milestone 2 Firestore Security Rules', () => {
  it('allows guests to read test/connection and published items, while blocking organisations, drafts, private data, and writes', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore();

    await assertSucceeds(getDoc(doc(guestDb, 'test', 'connection')));
    await assertSucceeds(
      getDocs(
        query(
          collection(guestDb, 'opportunities'),
          where('publicationStatus', '==', 'published')
        )
      )
    );
    await assertSucceeds(
      getDocs(
        query(
          collection(guestDb, 'experiences'),
          where('reviewStatus', '==', 'approved')
        )
      )
    );

    await assertFails(getDoc(doc(guestDb, 'organisations', 'orgA')));
    await assertFails(getDocs(collection(guestDb, 'organisations')));
    await assertFails(getDoc(doc(guestDb, 'opportunities', 'oppDraft')));
    await assertFails(getDoc(doc(guestDb, 'opportunities', 'doesNotExist')));
    await assertFails(getDocs(collection(guestDb, 'opportunities')));
    await assertFails(getDoc(doc(guestDb, 'users', 'studentA')));
    await assertFails(getDoc(doc(guestDb, 'users', 'studentA', 'private', 'profile')));
    await assertFails(getDoc(doc(guestDb, 'reports', 'repSeeded')));
    await assertFails(setDoc(doc(guestDb, 'test', 'connection'), { ok: false }));
    await assertFails(getDoc(doc(guestDb, 'unknownCollection', 'doc1')));
    await assertFails(setDoc(doc(guestDb, 'unknownCollection', 'doc1'), { ok: true }));
  });

  it('enforces student ownership and prevents cross-student or admin reads/writes on profiles, bookmarks, and reflections', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const studentBDb = testEnv.authenticatedContext('studentB').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    // Positive owner operations
    await assertSucceeds(
      setDoc(doc(studentBDb, 'users', 'studentB'), {
        uid: 'studentB',
        displayName: 'Student B',
        selectedInterests: ['civic-policy'],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(studentBDb, 'users', 'studentB'), {
        displayName: 'Student B Updated',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(
        doc(studentADb, 'users', 'studentA', 'savedOpportunities', 'oppPublished'),
        {
          opportunityId: 'oppPublished',
          savedAt: serverTimestamp(),
        }
      )
    );
    await assertSucceeds(
      getDocs(collection(studentADb, 'users', 'studentA', 'savedOpportunities'))
    );
    await assertSucceeds(
      deleteDoc(
        doc(studentADb, 'users', 'studentA', 'savedOpportunities', 'oppPublished')
      )
    );

    // Negative cross-student, immutability, and admin isolation checks
    await assertFails(getDoc(doc(studentBDb, 'users', 'studentA')));
    await assertFails(getDoc(doc(adminDb, 'users', 'studentA')));
    await assertFails(getDocs(collection(studentADb, 'users')));
    await assertFails(
      updateDoc(doc(studentBDb, 'users', 'studentB'), {
        uid: 'studentA',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(studentBDb, 'users', 'studentB'), {
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(studentADb, 'users', 'studentA')));
    await assertFails(getDoc(doc(adminDb, 'users', 'studentA', 'reflections', 'refl1')));
    await assertFails(
      getDoc(doc(studentBDb, 'users', 'studentA', 'reflections', 'refl1'))
    );
    await assertFails(
      setDoc(
        doc(studentBDb, 'users', 'studentA', 'savedOpportunities', 'oppPublished'),
        {
          opportunityId: 'oppPublished',
          savedAt: serverTimestamp(),
        }
      )
    );
  });

  it('protects users/{userId}/private/profile from cross-user, admin, listing, and invalid-doc writes', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const studentBDb = testEnv.authenticatedContext('studentB').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    // Positive owner read and update
    await assertSucceeds(
      getDoc(doc(studentADb, 'users', 'studentA', 'private', 'profile'))
    );
    await assertSucceeds(
      setDoc(doc(studentADb, 'users', 'studentA', 'private', 'profile'), {
        email: 'student.a@oauife.edu.ng',
        faculty: 'Technology',
        department: 'Computer Science & Engineering',
        level: '400 Level',
        cloudAiConsent: true,
        notificationPrefs: { inApp: true, email: true },
        updatedAt: serverTimestamp(),
      })
    );

    // Negative: wrong docId, collection list, missing required nested field, extra field
    await assertFails(
      setDoc(doc(studentADb, 'users', 'studentA', 'private', 'other'), {
        email: 'student.a@oauife.edu.ng',
        cloudAiConsent: false,
        notificationPrefs: { inApp: true, email: false },
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDocs(collection(studentADb, 'users', 'studentA', 'private')));
    await assertFails(
      setDoc(doc(studentADb, 'users', 'studentA', 'private', 'profile'), {
        email: 'student.a@oauife.edu.ng',
        cloudAiConsent: false,
        notificationPrefs: { inApp: true },
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(studentADb, 'users', 'studentA', 'private', 'profile'), {
        email: 'student.a@oauife.edu.ng',
        cloudAiConsent: false,
        notificationPrefs: { inApp: true, email: false },
        isAdmin: true,
        updatedAt: serverTimestamp(),
      })
    );

    // Negative: other student and admin blocked
    await assertFails(
      getDoc(doc(studentBDb, 'users', 'studentA', 'private', 'profile'))
    );
    await assertFails(
      getDoc(doc(adminDb, 'users', 'studentA', 'private', 'profile'))
    );
    await assertFails(
      setDoc(doc(studentBDb, 'users', 'studentA', 'private', 'profile'), {
        email: 'hijack@oauife.edu.ng',
        cloudAiConsent: false,
        notificationPrefs: { inApp: false, email: false },
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('enforces ownership and immutability on participationRecords', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const studentBDb = testEnv.authenticatedContext('studentB').firestore();

    // Positive: create, read, list, update allowed fields, delete
    await assertSucceeds(
      setDoc(doc(studentADb, 'users', 'studentA', 'participationRecords', 'rec2'), {
        targetType: 'experience',
        targetId: 'expApproved',
        targetTitle: 'Inter-Faculty Athletics Meet',
        selfReported: true,
        notes: 'Finished 3rd in heat.',
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      getDocs(collection(studentADb, 'users', 'studentA', 'participationRecords'))
    );
    await assertSucceeds(
      updateDoc(doc(studentADb, 'users', 'studentA', 'participationRecords', 'rec1'), {
        targetTitle: 'Intro to Open Source Workshop (Verified Note)',
        notes: 'Submitted PR after workshop.',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      deleteDoc(doc(studentADb, 'users', 'studentA', 'participationRecords', 'rec2'))
    );

    // Negative: selfReported != true, altering targetId/completedAt, cross-student access
    await assertFails(
      setDoc(doc(studentADb, 'users', 'studentA', 'participationRecords', 'recBad'), {
        targetType: 'opportunity',
        targetId: 'oppPublished',
        targetTitle: 'Invalid Self Report Flag',
        selfReported: false,
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA', 'participationRecords', 'rec1'), {
        targetId: 'oppDraft',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      getDoc(doc(studentBDb, 'users', 'studentA', 'participationRecords', 'rec1'))
    );
    await assertFails(
      deleteDoc(doc(studentBDb, 'users', 'studentA', 'participationRecords', 'rec1'))
    );
  });

  it('allows notification owners to mark read while blocking creates, deletes, content edits, and cross-user reads', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const studentBDb = testEnv.authenticatedContext('studentB').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    // Positive: owner read, list, and mark-as-read update
    await assertSucceeds(
      getDoc(doc(studentADb, 'users', 'studentA', 'notifications', 'notif1'))
    );
    await assertSucceeds(
      getDocs(collection(studentADb, 'users', 'studentA', 'notifications'))
    );
    await assertSucceeds(
      updateDoc(doc(studentADb, 'users', 'studentA', 'notifications', 'notif1'), {
        read: true,
      })
    );

    // Negative: owner cannot create, delete, or tamper with message content
    await assertFails(
      setDoc(doc(studentADb, 'users', 'studentA', 'notifications', 'notifFake'), {
        type: 'interest_match',
        title: 'Spoofed notification',
        body: 'Clients must not create notifications.',
        read: false,
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      deleteDoc(doc(studentADb, 'users', 'studentA', 'notifications', 'notif1'))
    );
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA', 'notifications', 'notif1'), {
        title: 'Tampered notification title',
        read: false,
      })
    );

    // Negative: cross-user and admin reads/updates blocked
    await assertFails(
      getDoc(doc(studentBDb, 'users', 'studentA', 'notifications', 'notif1'))
    );
    await assertFails(
      updateDoc(doc(studentBDb, 'users', 'studentA', 'notifications', 'notif1'), {
        read: true,
      })
    );
    await assertFails(
      getDoc(doc(adminDb, 'users', 'studentA', 'notifications', 'notif1'))
    );
  });

  it('blocks ordinary student accounts from publishing opportunities or granting organiser/admin roles', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();
    const suspendedDb = testEnv.authenticatedContext('orgUserSuspended').firestore();

    // Users can check their own role markers (needed by fetchReadOnlyRoleMarkers),
    // but cannot read other users' role markers or list admins/organisers
    await assertSucceeds(getDoc(doc(studentADb, 'admins', 'studentA')));
    await assertSucceeds(getDoc(doc(studentADb, 'organisers', 'studentA')));
    await assertSucceeds(getDoc(doc(adminDb, 'admins', 'admin1')));
    await assertFails(getDoc(doc(studentADb, 'admins', 'admin1')));
    await assertFails(getDocs(collection(adminDb, 'admins')));
    await assertFails(getDoc(doc(studentADb, 'organisers', 'orgUserA')));
    await assertFails(getDocs(collection(studentADb, 'organisers')));

    // Suspended organiser cannot reactivate their own role marker
    await assertFails(
      updateDoc(doc(suspendedDb, 'organisers', 'orgUserSuspended'), {
        status: 'active',
        grantedAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(doc(studentADb, 'admins', 'studentA'), {
        grantedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(studentADb, 'organisers', 'studentA'), {
        uid: 'studentA',
        status: 'active',
        grantedBy: 'studentA',
        grantedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(studentADb, 'organisations', 'studentOrg'), {
        name: 'Fake Student Org',
        description: 'Attempting to bypass organiser gate.',
        ownerUid: 'studentA',
        verificationStatus: 'unverified',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(
        doc(studentADb, 'opportunities', 'studentOpp'),
        buildValidOpportunityPayload({
          title: 'Unauthorized Event',
          description: 'Ordinary student attempting to publish directly.',
          organiserOwnerUid: 'studentA',
        })
      )
    );
  });

  it('enforces active organisation ownership and blocks self-verification, ownership transfer, or cross-org hijacking', async () => {
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();

    await assertSucceeds(
      updateDoc(doc(orgADb, 'organisations', 'orgA'), {
        description: 'Updated description by legitimate owner.',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(orgADb, 'opportunities', 'oppPublished'), {
        title: 'Updated Open Source Workshop',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDoc(doc(orgADb, 'opportunities', 'oppDraft')));
    await assertSucceeds(
      getDocs(
        query(
          collection(orgADb, 'opportunities'),
          where('organiserOwnerUid', '==', 'orgUserA')
        )
      )
    );

    await assertFails(
      updateDoc(doc(orgADb, 'organisations', 'orgA'), {
        verificationStatus: 'verified',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(orgADb, 'organisations', 'orgA'), {
        ownerUid: 'orgUserB',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(
        doc(orgADb, 'opportunities', 'hijackOpp'),
        buildValidOpportunityPayload({
          title: 'Hijacked Opportunity',
          description: 'Organiser A targeting Organiser B organisation.',
          organiserId: 'orgB',
          organiserOwnerUid: 'orgUserA',
          organiserName: 'OAU Civic Forum',
          verificationStatus: 'verified',
        })
      )
    );
  });

  it('blocks suspended organisers from listing or reading unpublished opportunities and from all organiser writes', async () => {
    const suspendedDb = testEnv.authenticatedContext('orgUserSuspended').firestore();

    // Published opportunity remains readable just like public access
    await assertSucceeds(
      getDoc(doc(suspendedDb, 'opportunities', 'oppSuspendedPublished'))
    );
    await assertSucceeds(
      getDocs(
        query(
          collection(suspendedDb, 'opportunities'),
          where('organiserOwnerUid', '==', 'orgUserSuspended'),
          where('publicationStatus', '==', 'published')
        )
      )
    );

    // Unpublished drafts cannot be read or listed once suspended
    await assertFails(
      getDoc(doc(suspendedDb, 'opportunities', 'oppSuspendedDraft'))
    );
    await assertFails(
      getDocs(
        query(
          collection(suspendedDb, 'opportunities'),
          where('organiserOwnerUid', '==', 'orgUserSuspended')
        )
      )
    );

    // Suspended organiser cannot create/update organisations or opportunities
    await assertFails(
      setDoc(doc(suspendedDb, 'organisations', 'orgSuspendedNew'), {
        name: 'Suspended New Org',
        description: 'Should be blocked while suspended.',
        ownerUid: 'orgUserSuspended',
        verificationStatus: 'unverified',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(suspendedDb, 'organisations', 'orgSuspended'), {
        description: 'Attempting edit while suspended.',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(
        doc(suspendedDb, 'opportunities', 'oppSuspendedNew'),
        buildValidOpportunityPayload({
          organiserId: 'orgSuspended',
          organiserOwnerUid: 'orgUserSuspended',
          organiserName: 'OAU Suspended Org',
        })
      )
    );
    await assertFails(
      updateDoc(doc(suspendedDb, 'opportunities', 'oppSuspendedDraft'), {
        title: 'Trying to edit draft while suspended',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      deleteDoc(doc(suspendedDb, 'opportunities', 'oppSuspendedDraft'))
    );
  });

  it('enforces administrator verification, role granting, and moderation actions without granting access to admins collection', async () => {
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    // Positive: verify and unverify organisations
    await assertSucceeds(
      updateDoc(doc(adminDb, 'organisations', 'orgA'), {
        verificationStatus: 'verified',
        verifiedBy: 'admin1',
        verifiedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, 'organisations', 'orgB'), {
        verificationStatus: 'unverified',
        verifiedBy: null,
        verifiedAt: null,
        updatedAt: serverTimestamp(),
      })
    );

    // Positive: grant and suspend organiser status
    await assertSucceeds(
      setDoc(doc(adminDb, 'organisers', 'studentB'), {
        uid: 'studentB',
        status: 'active',
        grantedBy: 'admin1',
        grantedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, 'organisers', 'studentB'), {
        status: 'suspended',
        grantedBy: 'admin1',
        grantedAt: serverTimestamp(),
      })
    );

    // Positive: admin moderates opportunities and experiences (reject & changes_requested)
    await assertSucceeds(
      updateDoc(doc(adminDb, 'opportunities', 'oppPublished'), {
        publicationStatus: 'archived',
        verificationStatus: 'verified',
        organiserName: 'OAU Tech Society',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, 'experiences', 'expPending'), {
        reviewStatus: 'changes_requested',
        reviewedBy: 'admin1',
        reviewedAt: serverTimestamp(),
        reviewNote: 'Please clarify your role during the build session.',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, 'experiences', 'expPending'), {
        reviewStatus: 'rejected',
        reviewedBy: 'admin1',
        reviewedAt: serverTimestamp(),
        reviewNote: 'Insufficient detail.',
        updatedAt: serverTimestamp(),
      })
    );

    // Negative: admin cannot write admins collection, spoof verifiedBy/reviewedBy, or alter org owner/content
    await assertFails(
      setDoc(doc(adminDb, 'admins', 'studentB'), {
        grantedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(adminDb, 'organisations', 'orgA'), {
        name: 'Admin Overwriting Org Name',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(adminDb, 'organisations', 'orgA'), {
        verificationStatus: 'verified',
        verifiedBy: 'anotherAdmin',
        verifiedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(adminDb, 'experiences', 'expPending'), {
        title: 'Admin Rewriting Student Title',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('protects experience moderation fields and allows only admins to approve or reject', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    await assertSucceeds(
      updateDoc(doc(studentADb, 'experiences', 'expPending'), {
        title: 'Campus Robotics Build Night (Edited)',
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(doc(studentADb, 'experiences', 'expSelfApproved'), {
        authorUid: 'studentA',
        title: 'Self Approved Experience',
        description: 'Attempting to skip admin moderation.',
        category: 'software-digital',
        reviewStatus: 'approved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(studentADb, 'experiences', 'expPending'), {
        reviewStatus: 'approved',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(studentADb, 'experiences', 'expPending'), {
        authorUid: 'studentB',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(studentADb, 'experiences', 'expApproved')));

    await assertSucceeds(
      setDoc(doc(studentADb, 'experiences', 'expDraftToDelete'), {
        authorUid: 'studentA',
        title: 'Temporary Pending Experience',
        description: 'Submitted by student and withdrawn before moderation.',
        category: 'software-digital',
        reviewStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      deleteDoc(doc(studentADb, 'experiences', 'expDraftToDelete'))
    );

    await assertSucceeds(
      updateDoc(doc(adminDb, 'experiences', 'expPending'), {
        reviewStatus: 'approved',
        reviewedBy: 'admin1',
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(studentADb, 'experiences', 'expPending')));
  });

  it('restricts report reads, listing, updates, and deletion strictly to administrators', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    // Positive: signed-in user can submit an open report; admin can read, list, update, delete
    await assertSucceeds(
      setDoc(doc(studentADb, 'reports', 'rep1'), {
        reporterUid: 'studentA',
        targetType: 'opportunity',
        targetId: 'oppPublished',
        reason: 'Broken registration URL reported for review.',
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDoc(doc(adminDb, 'reports', 'rep1')));
    await assertSucceeds(getDocs(collection(adminDb, 'reports')));
    await assertSucceeds(
      updateDoc(doc(adminDb, 'reports', 'rep1'), {
        status: 'resolved',
        reviewedBy: 'admin1',
        resolutionNote: 'Organiser notified and link corrected.',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(deleteDoc(doc(adminDb, 'reports', 'rep1')));

    // Negative: non-admins cannot read/list/update/delete; students cannot spoof reporter or pre-resolve
    await assertFails(getDoc(doc(studentADb, 'reports', 'repSeeded')));
    await assertFails(getDocs(collection(studentADb, 'reports')));
    await assertFails(getDoc(doc(orgADb, 'reports', 'repSeeded')));
    await assertFails(
      updateDoc(doc(studentADb, 'reports', 'repSeeded'), {
        status: 'resolved',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(studentADb, 'reports', 'repSeeded')));
    await assertFails(
      setDoc(doc(studentADb, 'reports', 'repSpoof'), {
        reporterUid: 'studentB',
        targetType: 'opportunity',
        targetId: 'oppPublished',
        reason: 'Spoofing reporter identity.',
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(studentADb, 'reports', 'repPreResolved'), {
        reporterUid: 'studentA',
        targetType: 'opportunity',
        targetId: 'oppPublished',
        reason: 'Attempting to bypass admin review.',
        status: 'resolved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Negative: admin cannot mutate reporterUid/reason or spoof another admin in reviewedBy
    await assertFails(
      updateDoc(doc(adminDb, 'reports', 'repSeeded'), {
        reporterUid: 'studentB',
        reviewedBy: 'admin1',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(adminDb, 'reports', 'repSeeded'), {
        status: 'reviewed',
        reviewedBy: 'otherAdmin',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('rejects shadow-field injection, invalid registration URLs, invalid categories, and oversized fields', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const studentBDb = testEnv.authenticatedContext('studentB').firestore();
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();

    // Shadow-field injection on user creation
    await assertFails(
      setDoc(doc(studentBDb, 'users', 'studentB'), {
        uid: 'studentB',
        displayName: 'Student B',
        selectedInterests: [],
        isAdmin: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Oversized user displayName (> 80 chars)
    await assertFails(
      setDoc(doc(studentBDb, 'users', 'studentB'), {
        uid: 'studentB',
        displayName: 'A'.repeat(81),
        selectedInterests: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Invalid opportunity registration URLs (non-HTTPS, javascript:, and multiline injection)
    await assertFails(
      setDoc(
        doc(orgADb, 'opportunities', 'oppHttpUrl'),
        buildValidOpportunityPayload({
          registrationUrl: 'http://example.org/register',
        })
      )
    );
    await assertFails(
      setDoc(
        doc(orgADb, 'opportunities', 'oppJsUrl'),
        buildValidOpportunityPayload({
          registrationUrl: 'javascript:alert(1)',
        })
      )
    );
    await assertFails(
      setDoc(
        doc(orgADb, 'opportunities', 'oppNewlineUrl'),
        buildValidOpportunityPayload({
          registrationUrl: 'https://example.org\njavascript:alert(1)',
        })
      )
    );

    // Invalid category on opportunity and experience
    await assertFails(
      setDoc(
        doc(orgADb, 'opportunities', 'oppBadCat'),
        buildValidOpportunityPayload({
          category: 'unauthorized-category',
        })
      )
    );
    await assertFails(
      setDoc(doc(studentADb, 'experiences', 'expBadCat'), {
        authorUid: 'studentA',
        title: 'Invalid Category Experience',
        description: 'Testing category allow-list validation on experiences.',
        category: 'invalid-category',
        reviewStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Oversized opportunity title (> 160), description (> 5000), cost (> 100)
    await assertFails(
      setDoc(
        doc(orgADb, 'opportunities', 'oppLongTitle'),
        buildValidOpportunityPayload({
          title: 'T'.repeat(161),
        })
      )
    );
    await assertFails(
      setDoc(
        doc(orgADb, 'opportunities', 'oppLongDesc'),
        buildValidOpportunityPayload({
          description: 'D'.repeat(5001),
        })
      )
    );
    await assertFails(
      setDoc(
        doc(orgADb, 'opportunities', 'oppLongCost'),
        buildValidOpportunityPayload({
          cost: 'C'.repeat(101),
        })
      )
    );

    // Oversized reflection content (> 5000) and report reason (> 1000)
    await assertFails(
      setDoc(doc(studentADb, 'users', 'studentA', 'reflections', 'reflTooLong'), {
        title: 'Oversized reflection',
        content: 'R'.repeat(5001),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(studentADb, 'reports', 'repTooLong'), {
        reporterUid: 'studentA',
        targetType: 'opportunity',
        targetId: 'oppPublished',
        reason: 'X'.repeat(1001),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('validates every element of selectedInterests (0..20 items, boundaries, types) and blocks unauthorized updates', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const studentBDb = testEnv.authenticatedContext('studentB').firestore();

    // 1. Valid array with one entry
    await assertSucceeds(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: ['software-digital'],
        updatedAt: serverTimestamp(),
      })
    );

    // 2. Valid array with several entries
    await assertSucceeds(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: ['software-digital', 'civic-policy', 'sports-physical'],
        updatedAt: serverTimestamp(),
      })
    );

    // 3. Empty array
    await assertSucceeds(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: [],
        updatedAt: serverTimestamp(),
      })
    );

    // 4. Exactly 20 valid entries
    const twentyInterests = Array.from(
      { length: 20 },
      (_, index) => `interest-topic-${index + 1}`
    );
    await assertSucceeds(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: twentyInterests,
        updatedAt: serverTimestamp(),
      })
    );

    // 5. More than 20 entries (21 items)
    const twentyOneInterests = Array.from(
      { length: 21 },
      (_, index) => `interest-topic-${index + 1}`
    );
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: twentyOneInterests,
        updatedAt: serverTimestamp(),
      })
    );

    // 6. Invalid non-string value in the first position (index 0)
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: [123, 'software-digital'],
        updatedAt: serverTimestamp(),
      })
    );

    // 7. Invalid non-string value in a middle position (index 1)
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: ['software-digital', { bad: true }, 'civic-policy'],
        updatedAt: serverTimestamp(),
      })
    );

    // 8. Invalid value at index 9 (last slot of isValidInterestSliceA)
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: [
          ...Array.from({ length: 9 }, (_, index) => `topic-${index + 1}`),
          999,
        ],
        updatedAt: serverTimestamp(),
      })
    );

    // 9. Invalid value at index 10 (first slot of isValidInterestSliceB)
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: [
          ...Array.from({ length: 10 }, (_, index) => `topic-${index + 1}`),
          null,
        ],
        updatedAt: serverTimestamp(),
      })
    );

    // 10. Invalid value at index 18 (penultimate slot of isValidInterestSliceB)
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: [
          ...Array.from({ length: 18 }, (_, index) => `topic-${index + 1}`),
          42,
          'topic-20',
        ],
        updatedAt: serverTimestamp(),
      })
    );

    // 11. Invalid non-string value in the last position (index 19)
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: [
          ...Array.from({ length: 19 }, (_, index) => `topic-${index + 1}`),
          false,
        ],
        updatedAt: serverTimestamp(),
      })
    );

    // 12. Empty string in a later position
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: ['software-digital', 'civic-policy', ''],
        updatedAt: serverTimestamp(),
      })
    );

    // 13. Valid string of exactly 60 characters
    await assertSucceeds(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: ['software-digital', 'A'.repeat(60)],
        updatedAt: serverTimestamp(),
      })
    );

    // 14. Invalid string of 61 characters (index 0 and later position)
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: ['B'.repeat(61)],
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: ['software-digital', 'A'.repeat(61)],
        updatedAt: serverTimestamp(),
      })
    );

    // 15. Missing selectedInterests on user creation
    await assertFails(
      setDoc(doc(studentBDb, 'users', 'studentB'), {
        uid: 'studentB',
        displayName: 'Student B',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // 16. selectedInterests supplied as a non-list value (string and map)
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: 'software-digital',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA'), {
        selectedInterests: { topic: 'software-digital' },
        updatedAt: serverTimestamp(),
      })
    );

    // 17. Valid custom interest tag (also verified on initial document creation)
    await assertSucceeds(
      setDoc(doc(studentBDb, 'users', 'studentB'), {
        uid: 'studentB',
        displayName: 'Student B',
        selectedInterests: ['software-digital', 'Renewable Campus Microgrids'],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // 18. Unauthorised student attempting to update another student's interests
    await assertFails(
      updateDoc(doc(studentBDb, 'users', 'studentA'), {
        selectedInterests: ['civic-policy'],
        updatedAt: serverTimestamp(),
      })
    );
  });
});

describe('Campus Signal Milestone 4 Discovery & Publishing Security Rules', () => {
  it('blocks guests and ordinary students from reading or listing organisation documents while permitting own-org active organiser and admin access', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore();
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    // Guests cannot get or list organisations
    await assertFails(getDoc(doc(guestDb, 'organisations', 'orgA')));
    await assertFails(getDocs(collection(guestDb, 'organisations')));

    // Ordinary students cannot get or list organisations
    await assertFails(getDoc(doc(studentADb, 'organisations', 'orgA')));
    await assertFails(getDocs(collection(studentADb, 'organisations')));
    await assertFails(
      getDocs(
        query(
          collection(studentADb, 'organisations'),
          where('ownerUid', '==', 'orgUserA')
        )
      )
    );

    // Active organiser can read and list only their own organisation (including orderBy query used in organisations.ts)
    await assertSucceeds(getDoc(doc(orgADb, 'organisations', 'orgA')));
    await assertSucceeds(
      getDocs(
        query(
          collection(orgADb, 'organisations'),
          where('ownerUid', '==', 'orgUserA'),
          orderBy('updatedAt', 'desc')
        )
      )
    );
    await assertFails(getDoc(doc(orgADb, 'organisations', 'orgB')));
    await assertFails(getDocs(collection(orgADb, 'organisations')));
    await assertFails(
      getDocs(
        query(
          collection(orgADb, 'organisations'),
          where('ownerUid', '==', 'orgUserB')
        )
      )
    );

    // Suspended organiser cannot read or list even their own organisation
    const suspendedDb = testEnv.authenticatedContext('orgUserSuspended').firestore();
    await assertFails(getDoc(doc(suspendedDb, 'organisations', 'orgSuspended')));
    await assertFails(
      getDocs(
        query(
          collection(suspendedDb, 'organisations'),
          where('ownerUid', '==', 'orgUserSuspended')
        )
      )
    );

    // Administrators retain full organisation read and list access
    await assertSucceeds(getDoc(doc(adminDb, 'organisations', 'orgA')));
    await assertSucceeds(getDocs(collection(adminDb, 'organisations')));
  });

  it('enforces one organisation per active organiser, blocks renaming by ordinary organisers, and protects verification fields', async () => {
    const freshOrgDb = testEnv.authenticatedContext('orgUserFresh').firestore();
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    // Active organiser without an organisation can check their own deterministic slot and create one profile
    await assertSucceeds(getDoc(doc(freshOrgDb, 'organisations', 'orgUserFresh')));
    await assertSucceeds(
      setDoc(doc(freshOrgDb, 'organisations', 'orgUserFresh'), {
        name: 'OAU Energy Innovation Lab',
        description: 'Student solar and microgrid engineering group.',
        ownerUid: 'orgUserFresh',
        verificationStatus: 'unverified',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Cannot create a second organisation under another ID or overwrite via setDoc
    await assertFails(
      setDoc(doc(freshOrgDb, 'organisations', 'orgUserFreshSecond'), {
        name: 'Second Org Attempt',
        description: 'Attempting to create a second organisation.',
        ownerUid: 'orgUserFresh',
        verificationStatus: 'unverified',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(freshOrgDb, 'organisations', 'orgUserFresh'), {
        name: 'Renamed Via Overwrite',
        description: 'Overwrite attempt.',
        ownerUid: 'orgUserFresh',
        verificationStatus: 'unverified',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Active organiser can update description only; renaming, verification, and ownership edits fail
    await assertSucceeds(
      updateDoc(doc(freshOrgDb, 'organisations', 'orgUserFresh'), {
        description: 'Updated microgrid lab description.',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(freshOrgDb, 'organisations', 'orgUserFresh'), {
        name: 'Renamed Organisation',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(freshOrgDb, 'organisations', 'orgUserFresh'), {
        verificationStatus: 'verified',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(freshOrgDb, 'organisations', 'orgUserFresh'), {
        ownerUid: 'orgUserA',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(orgADb, 'organisations', 'orgUserFresh'), {
        description: 'Cross-organiser tamper attempt.',
        updatedAt: serverTimestamp(),
      })
    );

    // Administrator can verify the newly created organisation
    await assertSucceeds(
      updateDoc(doc(adminDb, 'organisations', 'orgUserFresh'), {
        verificationStatus: 'verified',
        verifiedBy: 'admin1',
        verifiedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Verified organisation owner can still update description without altering verificationStatus
    await assertSucceeds(
      updateDoc(doc(freshOrgDb, 'organisations', 'orgUserFresh'), {
        description: 'Description updated after administrator verification.',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('enforces public published-only opportunity queries and owner-scoped active organiser opportunity management', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore();
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();
    const orgBDb = testEnv.authenticatedContext('orgUserB').firestore();
    const suspendedDb = testEnv.authenticatedContext('orgUserSuspended').firestore();

    // Public guest and student queries matching opportunities.ts (publicationStatus == published + orderBy updatedAt desc)
    const guestSnap = await assertSucceeds(
      getDocs(
        query(
          collection(guestDb, 'opportunities'),
          where('publicationStatus', '==', 'published'),
          orderBy('updatedAt', 'desc')
        )
      )
    );
    const guestIds = guestSnap.docs.map((d) => d.id);
    if (guestIds.includes('oppDraft') || guestIds.includes('oppSuspendedDraft')) {
      throw new Error('Draft opportunity leaked into published guest query');
    }

    await assertSucceeds(
      getDocs(
        query(
          collection(studentADb, 'opportunities'),
          where('publicationStatus', '==', 'published'),
          where('category', '==', 'software-digital'),
          orderBy('updatedAt', 'desc')
        )
      )
    );

    // Unfiltered opportunity list fails for guests, students, and suspended organisers
    await assertFails(getDocs(collection(guestDb, 'opportunities')));
    await assertFails(getDocs(collection(studentADb, 'opportunities')));
    await assertFails(getDocs(collection(suspendedDb, 'opportunities')));

    // Student cannot query another organiser's owner-scoped drafts
    await assertFails(
      getDocs(
        query(
          collection(studentADb, 'opportunities'),
          where('organiserOwnerUid', '==', 'orgUserA')
        )
      )
    );

    // Active organiser can query their own listings with orderBy, create with explicit optional fields (null or Timestamp), and publish/archive/delete
    await assertSucceeds(
      getDocs(
        query(
          collection(orgADb, 'opportunities'),
          where('organiserOwnerUid', '==', 'orgUserA'),
          orderBy('updatedAt', 'desc')
        )
      )
    );

    await assertSucceeds(
      setDoc(
        doc(orgADb, 'opportunities', 'oppWithNullOptionals'),
        buildValidOpportunityPayload({
          deadline: null,
          eventDate: null,
          cost: null,
          publicationStatus: 'draft',
        })
      )
    );
    await assertSucceeds(
      setDoc(
        doc(orgADb, 'opportunities', 'oppWithDatedOptionals'),
        buildValidOpportunityPayload({
          deadline: Timestamp.fromDate(new Date('2027-01-15T12:00:00Z')),
          eventDate: Timestamp.fromDate(new Date('2027-01-20T09:00:00Z')),
          cost: 'Free',
          publicationStatus: 'published',
        })
      )
    );

    await assertSucceeds(
      updateDoc(doc(orgADb, 'opportunities', 'oppDraft'), {
        publicationStatus: 'published',
        status: 'open',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(orgADb, 'opportunities', 'oppDraft'), {
        publicationStatus: 'archived',
        status: 'closed',
        updatedAt: serverTimestamp(),
      })
    );

    // Organiser cannot spoof verificationStatus or alter ownership/organisation identity on update
    await assertFails(
      updateDoc(doc(orgADb, 'opportunities', 'oppPublished'), {
        verificationStatus: 'verified',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(orgADb, 'opportunities', 'oppPublished'), {
        organiserOwnerUid: 'orgUserB',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(orgADb, 'opportunities', 'oppPublished'), {
        organiserId: 'orgB',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(orgADb, 'opportunities', 'oppPublished'), {
        organiserName: 'OAU Civic Forum',
        updatedAt: serverTimestamp(),
      })
    );

    // Organiser B cannot edit or delete Organiser A's opportunity
    await assertFails(
      updateDoc(doc(orgBDb, 'opportunities', 'oppPublished'), {
        title: 'Cross-org edit attempt',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(orgBDb, 'opportunities', 'oppPublished')));

    // Active organiser can delete their own draft/opportunity
    await assertSucceeds(deleteDoc(doc(orgADb, 'opportunities', 'oppDraft')));
  });
});

describe('Campus Signal Milestone 5 Participation & Experiences Security Rules', () => {
  it('enforces owner-only access, immutability, and schema validation on interestedOpportunities separate from savedOpportunities', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore();
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const studentBDb = testEnv.authenticatedContext('studentB').firestore();
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    // Positive: owner creates, reads, lists, and deletes interested opportunity
    await assertSucceeds(
      setDoc(
        doc(studentADb, 'users', 'studentA', 'interestedOpportunities', 'oppPublished'),
        {
          opportunityId: 'oppPublished',
          markedAt: serverTimestamp(),
        }
      )
    );
    await assertSucceeds(
      getDoc(
        doc(studentADb, 'users', 'studentA', 'interestedOpportunities', 'oppPublished')
      )
    );
    await assertSucceeds(
      getDocs(
        query(
          collection(studentADb, 'users', 'studentA', 'interestedOpportunities'),
          orderBy('markedAt', 'desc')
        )
      )
    );

    // Negative: updates forbidden, mismatched ID or invalid fields forbidden
    await assertFails(
      updateDoc(
        doc(studentADb, 'users', 'studentA', 'interestedOpportunities', 'oppPublished'),
        { markedAt: serverTimestamp() }
      )
    );
    await assertFails(
      setDoc(
        doc(studentADb, 'users', 'studentA', 'interestedOpportunities', 'oppPublished'),
        {
          opportunityId: 'differentId',
          markedAt: serverTimestamp(),
        }
      )
    );
    await assertFails(
      setDoc(
        doc(studentADb, 'users', 'studentA', 'interestedOpportunities', 'oppExtra'),
        {
          opportunityId: 'oppExtra',
          markedAt: serverTimestamp(),
          extraField: 'not-allowed',
        }
      )
    );

    // Negative: guests, other students, organisers, and admins cannot read, list, write, or delete
    await assertFails(
      getDoc(
        doc(guestDb, 'users', 'studentA', 'interestedOpportunities', 'oppPublished')
      )
    );
    await assertFails(
      getDoc(
        doc(studentBDb, 'users', 'studentA', 'interestedOpportunities', 'oppPublished')
      )
    );
    await assertFails(
      getDocs(collection(studentBDb, 'users', 'studentA', 'interestedOpportunities'))
    );
    await assertFails(
      getDoc(
        doc(orgADb, 'users', 'studentA', 'interestedOpportunities', 'oppPublished')
      )
    );
    await assertFails(
      getDocs(collection(orgADb, 'users', 'studentA', 'interestedOpportunities'))
    );
    await assertFails(
      getDoc(
        doc(adminDb, 'users', 'studentA', 'interestedOpportunities', 'oppPublished')
      )
    );
    await assertFails(
      deleteDoc(
        doc(studentBDb, 'users', 'studentA', 'interestedOpportunities', 'oppPublished')
      )
    );

    // Positive: owner deletes interested record without affecting savedOpportunities
    await assertSucceeds(
      deleteDoc(
        doc(studentADb, 'users', 'studentA', 'interestedOpportunities', 'oppPublished')
      )
    );
  });

  it('blocks active organisers from reading or listing private student saved items, participation records, and reflections', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();

    await assertSucceeds(
      setDoc(doc(studentADb, 'users', 'studentA', 'savedOpportunities', 'oppPublished'), {
        opportunityId: 'oppPublished',
        savedAt: serverTimestamp(),
      })
    );

    await assertFails(
      getDoc(doc(orgADb, 'users', 'studentA', 'savedOpportunities', 'oppPublished'))
    );
    await assertFails(
      getDocs(collection(orgADb, 'users', 'studentA', 'savedOpportunities'))
    );
    await assertFails(
      getDoc(doc(orgADb, 'users', 'studentA', 'participationRecords', 'rec1'))
    );
    await assertFails(
      getDocs(collection(orgADb, 'users', 'studentA', 'participationRecords'))
    );
    await assertFails(
      getDoc(doc(orgADb, 'users', 'studentA', 'reflections', 'refl1'))
    );
    await assertFails(
      getDocs(collection(orgADb, 'users', 'studentA', 'reflections'))
    );
    await assertFails(
      setDoc(doc(orgADb, 'users', 'studentA', 'reflections', 'orgInjected'), {
        title: 'Injected Note',
        content: 'Organiser must never write student reflections.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('keeps non-approved student experiences private while allowing approved public listing and strict changes_requested resubmission', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore();
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const studentBDb = testEnv.authenticatedContext('studentB').firestore();
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();

    // Public approved query with orderBy succeeds for guests and other students, excluding non-approved items
    const publicSnap = await assertSucceeds(
      getDocs(
        query(
          collection(guestDb, 'experiences'),
          where('reviewStatus', '==', 'approved'),
          orderBy('updatedAt', 'desc')
        )
      )
    );
    const publicIds = publicSnap.docs.map((d) => d.id);
    if (
      !publicIds.includes('expApproved') ||
      publicIds.includes('expPending') ||
      publicIds.includes('expChangesRequested') ||
      publicIds.includes('expRejected')
    ) {
      throw new Error('Non-approved experience leaked or approved item missing from public query');
    }

    // Guests, other students, and organisers cannot read pending, changes_requested, or rejected submissions
    await assertFails(getDoc(doc(guestDb, 'experiences', 'expPending')));
    await assertFails(getDoc(doc(guestDb, 'experiences', 'expChangesRequested')));
    await assertFails(getDoc(doc(guestDb, 'experiences', 'expRejected')));
    await assertFails(getDoc(doc(studentBDb, 'experiences', 'expPending')));
    await assertFails(getDoc(doc(studentBDb, 'experiences', 'expChangesRequested')));
    await assertFails(getDoc(doc(studentBDb, 'experiences', 'expRejected')));
    await assertFails(getDoc(doc(orgADb, 'experiences', 'expPending')));
    await assertFails(getDocs(collection(guestDb, 'experiences')));
    await assertFails(getDocs(collection(studentBDb, 'experiences')));

    // Author can view their own submissions with orderBy(updatedAt desc)
    await assertSucceeds(
      getDocs(
        query(
          collection(studentADb, 'experiences'),
          where('authorUid', '==', 'studentA'),
          orderBy('updatedAt', 'desc')
        )
      )
    );

    // Author can edit changes_requested while keeping reviewStatus == changes_requested
    await assertSucceeds(
      updateDoc(doc(studentADb, 'experiences', 'expChangesRequested'), {
        description:
          'Updated description with voltage and load observations from the campus solar array visit.',
        updatedAt: serverTimestamp(),
      })
    );

    // Author cannot transition changes_requested -> approved or rejected, nor tamper with review metadata
    await assertFails(
      updateDoc(doc(studentADb, 'experiences', 'expChangesRequested'), {
        reviewStatus: 'approved',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(studentADb, 'experiences', 'expChangesRequested'), {
        reviewStatus: 'rejected',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(studentADb, 'experiences', 'expChangesRequested'), {
        reviewStatus: 'pending',
        reviewNote: 'Attempting to erase admin review note.',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(studentADb, 'experiences', 'expChangesRequested'), {
        reviewStatus: 'pending',
        reviewedBy: 'studentA',
        updatedAt: serverTimestamp(),
      })
    );

    // Author CAN resubmit changes_requested -> pending cleanly without touching review fields
    await assertSucceeds(
      updateDoc(doc(studentADb, 'experiences', 'expChangesRequested'), {
        title: 'Solar Microgrid Field Visit (Revised)',
        description:
          'Observed inverter load balancing and recorded daily solar array generation metrics.',
        reviewStatus: 'pending',
        updatedAt: serverTimestamp(),
      })
    );

    // Rejected experiences cannot be edited by author, though author may withdraw/delete non-approved
    await assertFails(
      updateDoc(doc(studentADb, 'experiences', 'expRejected'), {
        title: 'Trying to edit rejected experience',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(deleteDoc(doc(studentADb, 'experiences', 'expRejected')));
  });
});

describe('Campus Signal Milestone 7 Notifications, Reporting & Admin Audit Security Rules', () => {
  it('allows notification owners to filter unread, mark read, and dismiss while keeping notification creation backend-only', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore();
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const studentBDb = testEnv.authenticatedContext('studentB').firestore();
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    // Positive: owner reads deep-linked notification, queries unread ordered by createdAt desc, marks read, and dismisses
    await assertSucceeds(
      getDoc(doc(studentADb, 'users', 'studentA', 'notifications', 'notifWithLink'))
    );
    await assertSucceeds(
      getDocs(
        query(
          collection(studentADb, 'users', 'studentA', 'notifications'),
          where('read', '==', false),
          orderBy('createdAt', 'desc')
        )
      )
    );
    await assertSucceeds(
      updateDoc(doc(studentADb, 'users', 'studentA', 'notifications', 'notifWithLink'), {
        read: true,
      })
    );
    await assertSucceeds(
      deleteDoc(doc(studentADb, 'users', 'studentA', 'notifications', 'notifWithLink'))
    );

    // Negative: neither students nor admins can create notification documents or alter linkPath/title
    await assertFails(
      setDoc(doc(studentADb, 'users', 'studentA', 'notifications', 'clientMint'), {
        type: 'interest_match',
        title: 'Client minted notification',
        body: 'Must be blocked.',
        read: false,
        linkPath: '/opportunities/oppPublished',
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(adminDb, 'users', 'studentA', 'notifications', 'adminMint'), {
        type: 'submission_decision',
        title: 'Admin client minted notification',
        body: 'Must also be backend-only via Admin SDK.',
        read: false,
        linkPath: '/workspace',
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(studentADb, 'users', 'studentA', 'notifications', 'notif1'), {
        read: true,
        linkPath: 'https://evil.example.com',
      })
    );

    // Negative: guests, other students, organisers, and admins cannot read, update, or delete student notifications
    await assertFails(
      getDoc(doc(guestDb, 'users', 'studentA', 'notifications', 'notif1'))
    );
    await assertFails(
      getDoc(doc(studentBDb, 'users', 'studentA', 'notifications', 'notif1'))
    );
    await assertFails(
      deleteDoc(doc(studentBDb, 'users', 'studentA', 'notifications', 'notif1'))
    );
    await assertFails(
      getDocs(collection(orgADb, 'users', 'studentA', 'notifications'))
    );
    await assertFails(
      deleteDoc(doc(adminDb, 'users', 'studentA', 'notifications', 'notif1'))
    );
  });

  it('enforces append-only, admin-only, atomically paired adminAuditLogs and blocks arbitrary client audit entries', async () => {
    const studentADb = testEnv.authenticatedContext('studentA').firestore();
    const orgADb = testEnv.authenticatedContext('orgUserA').firestore();
    const adminDb = testEnv.authenticatedContext('admin1').firestore();

    // Negative: standalone admin audit entry without atomic target mutation fails
    await assertFails(
      setDoc(doc(adminDb, 'adminAuditLogs', 'logFakeStandalone'), {
        actorUid: 'admin1',
        action: 'experience_moderated',
        targetCollection: 'experiences',
        targetId: 'expPending',
        summary: 'Fake standalone log without real mutation.',
        createdAt: serverTimestamp(),
      })
    );

    // Negative: non-admins cannot read or create audit logs
    await assertFails(getDocs(collection(studentADb, 'adminAuditLogs')));
    await assertFails(getDocs(collection(orgADb, 'adminAuditLogs')));
    await assertFails(
      setDoc(doc(studentADb, 'adminAuditLogs', 'logStudent'), {
        actorUid: 'studentA',
        action: 'report_updated',
        targetCollection: 'reports',
        targetId: 'repSeeded',
        summary: 'Student attempt.',
        createdAt: serverTimestamp(),
      })
    );

    // Positive: atomic batch pairing experience moderation + audit log succeeds
    const expBatch = writeBatch(adminDb);
    expBatch.update(doc(adminDb, 'experiences', 'expPending'), {
      reviewStatus: 'changes_requested',
      reviewedBy: 'admin1',
      reviewedAt: serverTimestamp(),
      reviewNote: 'Please add reflection context.',
      updatedAt: serverTimestamp(),
    });
    expBatch.set(doc(adminDb, 'adminAuditLogs', 'logExp1'), {
      actorUid: 'admin1',
      action: 'experience_moderated',
      targetCollection: 'experiences',
      targetId: 'expPending',
      summary: 'Requested changes on Campus Robotics Build Night.',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(expBatch.commit());

    // Positive: atomic batch pairing organisation verification + audit log succeeds
    const orgBatch = writeBatch(adminDb);
    orgBatch.update(doc(adminDb, 'organisations', 'orgA'), {
      verificationStatus: 'verified',
      verifiedBy: 'admin1',
      verifiedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    orgBatch.set(doc(adminDb, 'adminAuditLogs', 'logOrg1'), {
      actorUid: 'admin1',
      action: 'organisation_verified',
      targetCollection: 'organisations',
      targetId: 'orgA',
      summary: 'Verified OAU Tech Society.',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(orgBatch.commit());

    // Positive: atomic batch pairing organiser suspension + audit log succeeds
    const roleBatch = writeBatch(adminDb);
    roleBatch.update(doc(adminDb, 'organisers', 'orgUserA'), {
      status: 'suspended',
      grantedBy: 'admin1',
      grantedAt: serverTimestamp(),
    });
    roleBatch.set(doc(adminDb, 'adminAuditLogs', 'logRole1'), {
      actorUid: 'admin1',
      action: 'organiser_suspended',
      targetCollection: 'organisers',
      targetId: 'orgUserA',
      summary: 'Suspended organiser orgUserA.',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(roleBatch.commit());

    // Immediately verify suspended organiser loses write access
    await assertFails(
      updateDoc(doc(orgADb, 'opportunities', 'oppPublished'), {
        title: 'Write after suspension must fail',
        updatedAt: serverTimestamp(),
      })
    );

    // Positive: atomic batch pairing report resolution + audit log, then report deletion + audit log
    const repUpdateBatch = writeBatch(adminDb);
    repUpdateBatch.update(doc(adminDb, 'reports', 'repSeeded'), {
      status: 'resolved',
      reviewedBy: 'admin1',
      resolutionNote: 'Verified and closed.',
      updatedAt: serverTimestamp(),
    });
    repUpdateBatch.set(doc(adminDb, 'adminAuditLogs', 'logRep1'), {
      actorUid: 'admin1',
      action: 'report_updated',
      targetCollection: 'reports',
      targetId: 'repSeeded',
      summary: 'Marked report repSeeded resolved.',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(repUpdateBatch.commit());

    const repDeleteBatch = writeBatch(adminDb);
    repDeleteBatch.delete(doc(adminDb, 'reports', 'repSeeded'));
    repDeleteBatch.set(doc(adminDb, 'adminAuditLogs', 'logRep2'), {
      actorUid: 'admin1',
      action: 'report_deleted',
      targetCollection: 'reports',
      targetId: 'repSeeded',
      summary: 'Deleted resolved report repSeeded.',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(repDeleteBatch.commit());

    // Positive: admin can read and list audit logs; Negative: audit logs are strictly immutable
    await assertSucceeds(getDoc(doc(adminDb, 'adminAuditLogs', 'logExp1')));
    await assertSucceeds(
      getDocs(
        query(collection(adminDb, 'adminAuditLogs'), orderBy('createdAt', 'desc'))
      )
    );
    await assertFails(
      updateDoc(doc(adminDb, 'adminAuditLogs', 'logExp1'), {
        summary: 'Tampered audit summary',
      })
    );
    await assertFails(deleteDoc(doc(adminDb, 'adminAuditLogs', 'logExp1')));
  });
});



