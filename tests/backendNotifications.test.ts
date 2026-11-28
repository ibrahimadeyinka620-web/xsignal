import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sendTransactionalNotificationEmail } from '../functions/src/notifications/email.ts';
import {
  buildDeadlineWindowKey,
  BuiltNotificationPayload,
  deduplicateUids,
  detectSignificantOpportunityChanges,
  doesInterestMatchOpportunity,
  ExperienceDocData,
  OpportunityDocData,
  PrivateProfileData,
  sanitizeInternalNotificationLinkPath,
} from '../functions/src/notifications/logic.ts';
import {
  NotificationDataStore,
  processExperienceDecisionNotification,
  processPublishedOpportunityInterests,
  processSignificantOpportunityUpdate,
  processUpcomingDeadlines,
} from '../functions/src/notifications/service.ts';

function createMockStore(seed?: {
  users?: Array<{ uid: string; selectedInterests: unknown }>;
  profiles?: Record<string, PrivateProfileData>;
  savedAndInterested?: Record<string, string[]>;
  upcoming?: Array<{ id: string; data: OpportunityDocData }>;
}) {
  const notifications = new Map<
    string,
    Array<{ id: string; payload: BuiltNotificationPayload }>
  >();
  const emailMarkers = new Set<string>();

  const store: NotificationDataStore = {
    getUsersWithInterests: async () => seed?.users ?? [],
    getSavedAndInterestedUidsForOpportunity: async (oppId) =>
      deduplicateUids(seed?.savedAndInterested?.[oppId] ?? []),
    getPrivateProfile: async (uid) => seed?.profiles?.[uid] ?? null,
    createNotificationIfAbsent: async (uid, notificationId, payload) => {
      const list = notifications.get(uid) ?? [];
      if (list.some((item) => item.id === notificationId)) {
        return false;
      }
      list.push({ id: notificationId, payload });
      notifications.set(uid, list);
      return true;
    },
    hasNotificationMarker: async (uid, notificationId) =>
      emailMarkers.has(`${uid}:${notificationId}`),
    recordEmailDeliveryMarker: async (uid, notificationId) => {
      emailMarkers.add(`${uid}:${notificationId}`);
    },
    getPublishedOpportunitiesWithUpcomingDeadlines: async () =>
      seed?.upcoming ?? [],
    syncOrganisationVerificationToOpportunities: async () => 0,
  };

  return { store, notifications, emailMarkers };
}

describe('Campus Signal Backend Notification Logic & Service', () => {
  it('sanitizes internal notification links and blocks open redirects', () => {
    assert.equal(
      sanitizeInternalNotificationLinkPath('/opportunities/opp_1'),
      '/opportunities/opp_1'
    );
    assert.equal(
      sanitizeInternalNotificationLinkPath('/workspace#notifications'),
      '/workspace#notifications'
    );
    assert.equal(
      sanitizeInternalNotificationLinkPath('https://evil.example/phish'),
      '/workspace'
    );
    assert.equal(sanitizeInternalNotificationLinkPath('//evil.example'), '/workspace');
    assert.equal(sanitizeInternalNotificationLinkPath('/unknown-route'), '/workspace');
  });

  it('detects only significant opportunity changes and ignores description/verification edits', () => {
    const base: OpportunityDocData = {
      title: 'OAU AI Study Jam',
      description: 'Original description',
      category: 'software-digital',
      status: 'open',
      publicationStatus: 'published',
      location: 'ICT Hall A',
      deadline: 1_750_000_000_000,
      eventDate: 1_750_500_000_000,
      verificationStatus: 'unverified',
    };

    assert.deepEqual(
      detectSignificantOpportunityChanges(base, {
        ...base,
        description: 'Updated minor typo in description',
        verificationStatus: 'verified',
      }),
      []
    );

    assert.deepEqual(
      detectSignificantOpportunityChanges(base, {
        ...base,
        status: 'closed',
        location: 'Faculty of Tech Auditorium',
        deadline: 1_750_100_000_000,
      }),
      ['status', 'deadline', 'location']
    );
  });

  it('matches both starting field titles and custom interests cleanly', () => {
    const opp = {
      category: 'hardware-engineering',
      title: 'OAU Embedded Robotics Hackathon',
      type: 'Hackathon',
    };

    assert.equal(
      doesInterestMatchOpportunity(['Hardware & Engineering'], opp),
      true
    );
    assert.equal(doesInterestMatchOpportunity(['Robotics'], opp), true);
    assert.equal(
      doesInterestMatchOpportunity(['Sports & Physical Activities'], opp),
      false
    );
  });

  it('enforces independent inApp and email notificationPrefs for interest matches', async () => {
    const { store, notifications } = createMockStore({
      users: [
        { uid: 'stu_both', selectedInterests: ['Software & Digital Systems'] },
        { uid: 'stu_inapp_only', selectedInterests: ['software-digital'] },
        { uid: 'stu_email_only', selectedInterests: ['Cybersecurity'] },
        { uid: 'stu_none', selectedInterests: ['Software & Digital Systems'] },
        { uid: 'org_owner', selectedInterests: ['Software & Digital Systems'] },
      ],
      profiles: {
        stu_both: {
          email: 'both@oau.example',
          notificationPrefs: { inApp: true, email: true },
        },
        stu_inapp_only: {
          email: 'inapp@oau.example',
          notificationPrefs: { inApp: true, email: false },
        },
        stu_email_only: {
          email: 'emailonly@oau.example',
          notificationPrefs: { inApp: false, email: true },
        },
        stu_none: {
          email: 'none@oau.example',
          notificationPrefs: { inApp: false, email: false },
        },
        org_owner: {
          email: 'owner@oau.example',
          notificationPrefs: { inApp: true, email: true },
        },
      },
    });

    const sentEmails: string[] = [];
    const summary = await processPublishedOpportunityInterests({
      store,
      opportunityId: 'opp_cyber_1',
      opportunity: {
        title: 'Campus Cybersecurity Bootcamp',
        category: 'software-digital',
        type: 'Workshop',
        organiserOwnerUid: 'org_owner',
        organiserName: 'OAU Infosec Club',
        status: 'open',
        publicationStatus: 'published',
      },
      emailTransport: {
        send: async (params) => {
          sentEmails.push(...params.to);
          return { data: { id: 're_mock_1' }, error: null };
        },
      },
    });

    assert.equal(summary.targetedUsers, 4);
    assert.equal(summary.inAppCreated, 2);
    assert.equal(summary.emailsSent, 2);
    assert.deepEqual(sentEmails.sort(), ['both@oau.example', 'emailonly@oau.example']);
    assert.equal(notifications.get('stu_both')?.length, 1);
    assert.equal(notifications.get('stu_inapp_only')?.length, 1);
    assert.equal(notifications.get('stu_email_only') ?? undefined, undefined);
    assert.equal(notifications.get('stu_none') ?? undefined, undefined);
    assert.equal(notifications.get('org_owner') ?? undefined, undefined);
  });

  it('deduplicates saved and interested students on significant opportunity updates', async () => {
    const { store, notifications } = createMockStore({
      savedAndInterested: {
        opp_1: ['stu_1', 'stu_2', 'stu_1'],
      },
      profiles: {
        stu_1: { email: 's1@oau.example', notificationPrefs: { inApp: true, email: true } },
        stu_2: { email: 's2@oau.example', notificationPrefs: { inApp: true, email: false } },
      },
    });

    const sentTo: string[] = [];
    const summary = await processSignificantOpportunityUpdate({
      store,
      opportunityId: 'opp_1',
      before: {
        title: 'OAU Design Sprint',
        category: 'design-storytelling',
        status: 'open',
        publicationStatus: 'published',
        location: 'SUB Hall',
      },
      after: {
        title: 'OAU Design Sprint',
        category: 'design-storytelling',
        status: 'open',
        publicationStatus: 'published',
        location: 'Amphitheatre',
      },
      eventTag: 'evt_loc_change',
      emailTransport: {
        send: async (params) => {
          sentTo.push(...params.to);
          return { data: { id: 're_mock_2' }, error: null };
        },
      },
    });

    assert.equal(summary.targetedUsers, 2);
    assert.equal(summary.inAppCreated, 2);
    assert.equal(summary.emailsSent, 1);
    assert.deepEqual(sentTo, ['s1@oau.example']);
    assert.equal(notifications.get('stu_1')?.[0]?.payload.type, 'opportunity_change');
  });

  it('keeps scheduled deadline reminders idempotent across repeated runs', async () => {
    const nowMs = 1_750_000_000_000;
    const deadlineIn18Hours = nowMs + 18 * 60 * 60 * 1000;
    assert.equal(buildDeadlineWindowKey(deadlineIn18Hours, nowMs), '24h');

    const { store, notifications } = createMockStore({
      upcoming: [
        {
          id: 'opp_deadline_1',
          data: {
            title: 'Research Colloquium Abstract Call',
            category: 'research-inquiry',
            status: 'open',
            publicationStatus: 'published',
            deadline: deadlineIn18Hours,
          },
        },
      ],
      savedAndInterested: {
        opp_deadline_1: ['stu_1'],
      },
      profiles: {
        stu_1: { email: 's1@oau.example', notificationPrefs: { inApp: true, email: true } },
      },
    });

    let emailSendCount = 0;
    const transport = {
      send: async () => {
        emailSendCount += 1;
        return { data: { id: 're_mock_dl' }, error: null };
      },
    };

    const firstRun = await processUpcomingDeadlines({
      store,
      nowMs,
      emailTransport: transport,
    });
    const secondRun = await processUpcomingDeadlines({
      store,
      nowMs: nowMs + 6 * 60 * 60 * 1000,
      emailTransport: transport,
    });

    assert.equal(firstRun.notificationsDispatched.inAppCreated, 1);
    assert.equal(firstRun.notificationsDispatched.emailsSent, 1);
    assert.equal(secondRun.notificationsDispatched.inAppCreated, 0);
    assert.equal(secondRun.notificationsDispatched.emailsSent, 0);
    assert.equal(secondRun.notificationsDispatched.skippedDuplicates, 1);
    assert.equal(emailSendCount, 1);
    assert.equal(notifications.get('stu_1')?.length, 1);
  });

  it('notifies student author on experience moderation decision without leaking admin UID', async () => {
    const { store, notifications } = createMockStore({
      profiles: {
        stu_author: {
          email: 'author@oau.example',
          notificationPrefs: { inApp: true, email: false },
        },
      },
    });

    const before: ExperienceDocData = {
      authorUid: 'stu_author',
      title: 'Solar Mini-Grid Field Visit',
      category: 'hardware-engineering',
      reviewStatus: 'pending',
    };
    const after: ExperienceDocData = {
      ...before,
      reviewStatus: 'changes_requested',
      reviewNote: 'Please clarify which cohort and month this field visit occurred.',
    };

    const summary = await processExperienceDecisionNotification({
      store,
      experienceId: 'exp_1',
      before,
      after,
      eventTag: 'evt_review_1',
    });

    assert.equal(summary.inAppCreated, 1);
    const notif = notifications.get('stu_author')?.[0]?.payload;
    assert.ok(notif);
    assert.equal(notif.type, 'submission_decision');
    assert.equal(notif.linkPath, '/workspace');
    assert.ok(notif.body.includes('clarify which cohort'));
  });

  it('retries transient Resend 5xx errors and skips gracefully when API key is missing', async () => {
    const payload: BuiltNotificationPayload = {
      type: 'deadline',
      title: 'Deadline tomorrow',
      body: 'Submit before noon WAT.',
      read: false,
      linkPath: '/opportunities/opp_1',
      targetType: 'opportunity',
      targetId: 'opp_1',
    };

    const missingKeyResult = await sendTransactionalNotificationEmail({
      toEmail: 'student@oau.example',
      payload,
      apiKey: '',
    });
    assert.equal(missingKeyResult.sent, false);
    assert.equal(missingKeyResult.skippedReason, 'missing_resend_api_key');

    let calls = 0;
    const retriedResult = await sendTransactionalNotificationEmail({
      toEmail: 'student@oau.example',
      payload,
      delayMs: async () => Promise.resolve(),
      transport: {
        send: async () => {
          calls += 1;
          if (calls === 1) {
            return {
              data: null,
              error: { message: 'Temporary server error', statusCode: 503 },
            };
          }
          return { data: { id: 're_retry_ok' }, error: null };
        },
      },
    });

    assert.equal(retriedResult.sent, true);
    assert.equal(retriedResult.attempts, 2);
    assert.equal(retriedResult.id, 're_retry_ok');
  });
});
