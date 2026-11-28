import { FieldValue, Firestore, Timestamp } from 'firebase-admin/firestore';
import { EmailTransport, sendTransactionalNotificationEmail } from './email';
import {
  buildDeadlineReminderNotification,
  buildDeadlineWindowKey,
  buildExperienceDecisionNotification,
  buildInterestMatchNotification,
  buildOpportunityChangeNotification,
  BuiltNotificationPayload,
  deduplicateUids,
  detectSignificantOpportunityChanges,
  doesInterestMatchOpportunity,
  ExperienceDocData,
  OpportunityDocData,
  PrivateProfileData,
  shouldSendEmail,
  shouldSendInApp,
  toEpochMillis,
} from './logic';

export interface NotificationDataStore {
  getUsersWithInterests: () => Promise<
    Array<{ uid: string; selectedInterests: unknown }>
  >;
  getSavedAndInterestedUidsForOpportunity: (
    opportunityId: string
  ) => Promise<string[]>;
  getPrivateProfile: (uid: string) => Promise<PrivateProfileData | null>;
  createNotificationIfAbsent: (
    uid: string,
    notificationId: string,
    payload: BuiltNotificationPayload
  ) => Promise<boolean>;
  hasNotificationMarker: (uid: string, notificationId: string) => Promise<boolean>;
  recordEmailDeliveryMarker: (
    uid: string,
    notificationId: string
  ) => Promise<void>;
  getPublishedOpportunitiesWithUpcomingDeadlines: (
    fromMs: number,
    toMs: number
  ) => Promise<Array<{ id: string; data: OpportunityDocData }>>;
  syncOrganisationVerificationToOpportunities: (
    organiserId: string,
    verificationStatus: 'unverified' | 'verified'
  ) => Promise<number>;
}

export interface DispatchSummary {
  targetedUsers: number;
  inAppCreated: number;
  emailsSent: number;
  skippedDuplicates: number;
}

export function createFirestoreDataStore(db: Firestore): NotificationDataStore {
  return {
    getUsersWithInterests: async () => {
      const snapshot = await db.collection('users').get();
      return snapshot.docs.map((doc) => ({
        uid: doc.id,
        selectedInterests: doc.get('selectedInterests'),
      }));
    },

    getSavedAndInterestedUidsForOpportunity: async (opportunityId: string) => {
      const [savedSnap, interestedSnap] = await Promise.all([
        db
          .collectionGroup('savedOpportunities')
          .where('opportunityId', '==', opportunityId)
          .get(),
        db
          .collectionGroup('interestedOpportunities')
          .where('opportunityId', '==', opportunityId)
          .get(),
      ]);

      const rawUids: string[] = [];
      for (const doc of savedSnap.docs) {
        const userDoc = doc.ref.parent.parent;
        if (userDoc) rawUids.push(userDoc.id);
      }
      for (const doc of interestedSnap.docs) {
        const userDoc = doc.ref.parent.parent;
        if (userDoc) rawUids.push(userDoc.id);
      }
      return deduplicateUids(rawUids);
    },

    getPrivateProfile: async (uid: string) => {
      const snap = await db
        .collection('users')
        .doc(uid)
        .collection('private')
        .doc('profile')
        .get();
      if (!snap.exists) {
        return null;
      }
      return snap.data() as PrivateProfileData;
    },

    createNotificationIfAbsent: async (
      uid: string,
      notificationId: string,
      payload: BuiltNotificationPayload
    ) => {
      const ref = db
        .collection('users')
        .doc(uid)
        .collection('notifications')
        .doc(notificationId);
      try {
        await ref.create({
          ...payload,
          createdAt: FieldValue.serverTimestamp(),
        });
        return true;
      } catch (error) {
        const code = (error as { code?: unknown }).code;
        if (code === 6 || code === 'already-exists') {
          return false;
        }
        throw error;
      }
    },

    hasNotificationMarker: async (uid: string, notificationId: string) => {
      const markerRef = db
        .collection('users')
        .doc(uid)
        .collection('private')
        .doc(`notif_email_${notificationId}`.slice(0, 128));
      const snap = await markerRef.get();
      return snap.exists;
    },

    recordEmailDeliveryMarker: async (uid: string, notificationId: string) => {
      const markerRef = db
        .collection('users')
        .doc(uid)
        .collection('private')
        .doc(`notif_email_${notificationId}`.slice(0, 128));
      await markerRef.set({
        sentAt: FieldValue.serverTimestamp(),
      });
    },

    getPublishedOpportunitiesWithUpcomingDeadlines: async (
      fromMs: number,
      toMs: number
    ) => {
      const snap = await db
        .collection('opportunities')
        .where('publicationStatus', '==', 'published')
        .where('deadline', '>=', Timestamp.fromMillis(fromMs))
        .where('deadline', '<=', Timestamp.fromMillis(toMs))
        .get();

      return snap.docs.map((doc) => ({
        id: doc.id,
        data: doc.data() as OpportunityDocData,
      }));
    },

    syncOrganisationVerificationToOpportunities: async (
      organiserId: string,
      verificationStatus: 'unverified' | 'verified'
    ) => {
      const snap = await db
        .collection('opportunities')
        .where('organiserId', '==', organiserId)
        .get();

      const docsToUpdate = snap.docs.filter(
        (doc) => doc.get('verificationStatus') !== verificationStatus
      );
      if (docsToUpdate.length === 0) {
        return 0;
      }

      for (let i = 0; i < docsToUpdate.length; i += 400) {
        const batch = db.batch();
        for (const doc of docsToUpdate.slice(i, i + 400)) {
          batch.update(doc.ref, {
            verificationStatus,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
        await batch.commit();
      }

      return docsToUpdate.length;
    },
  };
}

export async function dispatchToUsers(options: {
  store: NotificationDataStore;
  uids: string[];
  notificationId: string;
  payload: BuiltNotificationPayload;
  resendApiKey?: string;
  emailTransport?: EmailTransport;
}): Promise<DispatchSummary> {
  const uniqueUids = deduplicateUids(options.uids);
  const summary: DispatchSummary = {
    targetedUsers: uniqueUids.length,
    inAppCreated: 0,
    emailsSent: 0,
    skippedDuplicates: 0,
  };

  for (const uid of uniqueUids) {
    const profile = await options.store.getPrivateProfile(uid);
    let inAppCreatedThisRun = false;

    if (shouldSendInApp(profile)) {
      const created = await options.store.createNotificationIfAbsent(
        uid,
        options.notificationId,
        options.payload
      );
      if (created) {
        summary.inAppCreated += 1;
        inAppCreatedThisRun = true;
      } else {
        summary.skippedDuplicates += 1;
        continue;
      }
    }

    if (shouldSendEmail(profile) && profile?.email) {
      if (!inAppCreatedThisRun) {
        const alreadyEmailed = await options.store.hasNotificationMarker(
          uid,
          options.notificationId
        );
        if (alreadyEmailed) {
          summary.skippedDuplicates += 1;
          continue;
        }
      }

      const emailResult = await sendTransactionalNotificationEmail({
        toEmail: profile.email,
        payload: options.payload,
        apiKey: options.resendApiKey,
        transport: options.emailTransport,
      });

      if (emailResult.sent) {
        summary.emailsSent += 1;
        if (!inAppCreatedThisRun) {
          await options.store.recordEmailDeliveryMarker(
            uid,
            options.notificationId
          );
        }
      }
    }
  }

  return summary;
}

export async function processPublishedOpportunityInterests(options: {
  store: NotificationDataStore;
  opportunityId: string;
  opportunity: OpportunityDocData;
  resendApiKey?: string;
  emailTransport?: EmailTransport;
}): Promise<DispatchSummary> {
  if (options.opportunity.publicationStatus !== 'published') {
    return { targetedUsers: 0, inAppCreated: 0, emailsSent: 0, skippedDuplicates: 0 };
  }

  const users = await options.store.getUsersWithInterests();
  const matchedUids = deduplicateUids(
    users
      .filter((u) =>
        doesInterestMatchOpportunity(u.selectedInterests, options.opportunity)
      )
      .map((u) => u.uid),
    options.opportunity.organiserOwnerUid
  );

  if (matchedUids.length === 0) {
    return { targetedUsers: 0, inAppCreated: 0, emailsSent: 0, skippedDuplicates: 0 };
  }

  const { notificationId, payload } = buildInterestMatchNotification(
    options.opportunityId,
    options.opportunity
  );

  return dispatchToUsers({
    store: options.store,
    uids: matchedUids,
    notificationId,
    payload,
    resendApiKey: options.resendApiKey,
    emailTransport: options.emailTransport,
  });
}

export async function processSignificantOpportunityUpdate(options: {
  store: NotificationDataStore;
  opportunityId: string;
  before: OpportunityDocData;
  after: OpportunityDocData;
  eventTag: string;
  resendApiKey?: string;
  emailTransport?: EmailTransport;
}): Promise<DispatchSummary> {
  const changedFields = detectSignificantOpportunityChanges(
    options.before,
    options.after
  );
  if (changedFields.length === 0) {
    return { targetedUsers: 0, inAppCreated: 0, emailsSent: 0, skippedDuplicates: 0 };
  }

  const audienceUids = deduplicateUids(
    await options.store.getSavedAndInterestedUidsForOpportunity(
      options.opportunityId
    ),
    options.after.organiserOwnerUid
  );

  if (audienceUids.length === 0) {
    return { targetedUsers: 0, inAppCreated: 0, emailsSent: 0, skippedDuplicates: 0 };
  }

  const { notificationId, payload } = buildOpportunityChangeNotification(
    options.opportunityId,
    options.after,
    changedFields,
    options.eventTag
  );

  return dispatchToUsers({
    store: options.store,
    uids: audienceUids,
    notificationId,
    payload,
    resendApiKey: options.resendApiKey,
    emailTransport: options.emailTransport,
  });
}

export async function processExperienceDecisionNotification(options: {
  store: NotificationDataStore;
  experienceId: string;
  before: ExperienceDocData;
  after: ExperienceDocData;
  eventTag: string;
  resendApiKey?: string;
  emailTransport?: EmailTransport;
}): Promise<DispatchSummary> {
  if (options.before.reviewStatus === options.after.reviewStatus) {
    return { targetedUsers: 0, inAppCreated: 0, emailsSent: 0, skippedDuplicates: 0 };
  }

  if (
    options.after.reviewStatus !== 'approved' &&
    options.after.reviewStatus !== 'rejected' &&
    options.after.reviewStatus !== 'changes_requested'
  ) {
    return { targetedUsers: 0, inAppCreated: 0, emailsSent: 0, skippedDuplicates: 0 };
  }

  const { notificationId, payload } = buildExperienceDecisionNotification(
    options.experienceId,
    options.after,
    options.eventTag
  );

  return dispatchToUsers({
    store: options.store,
    uids: [options.after.authorUid],
    notificationId,
    payload,
    resendApiKey: options.resendApiKey,
    emailTransport: options.emailTransport,
  });
}

export async function processUpcomingDeadlines(options: {
  store: NotificationDataStore;
  nowMs?: number;
  resendApiKey?: string;
  emailTransport?: EmailTransport;
}): Promise<{
  opportunitiesScanned: number;
  notificationsDispatched: DispatchSummary;
}> {
  const nowMs = options.nowMs ?? Date.now();
  const horizonMs = nowMs + 48 * 60 * 60 * 1000;
  const opportunities =
    await options.store.getPublishedOpportunitiesWithUpcomingDeadlines(
      nowMs,
      horizonMs
    );

  const totals: DispatchSummary = {
    targetedUsers: 0,
    inAppCreated: 0,
    emailsSent: 0,
    skippedDuplicates: 0,
  };

  for (const item of opportunities) {
    if (item.data.status !== 'open' && item.data.status !== 'upcoming') {
      continue;
    }

    const deadlineMs = toEpochMillis(item.data.deadline);
    if (deadlineMs === null) continue;

    const windowKey = buildDeadlineWindowKey(deadlineMs, nowMs);
    if (!windowKey) continue;

    const uids = await options.store.getSavedAndInterestedUidsForOpportunity(
      item.id
    );
    if (uids.length === 0) continue;

    const { notificationId, payload } = buildDeadlineReminderNotification(
      item.id,
      item.data,
      windowKey
    );

    const summary = await dispatchToUsers({
      store: options.store,
      uids,
      notificationId,
      payload,
      resendApiKey: options.resendApiKey,
      emailTransport: options.emailTransport,
    });

    totals.targetedUsers += summary.targetedUsers;
    totals.inAppCreated += summary.inAppCreated;
    totals.emailsSent += summary.emailsSent;
    totals.skippedDuplicates += summary.skippedDuplicates;
  }

  return {
    opportunitiesScanned: opportunities.length,
    notificationsDispatched: totals,
  };
}
