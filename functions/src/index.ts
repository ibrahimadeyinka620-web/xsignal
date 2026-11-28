import { logger } from 'firebase-functions/v2';
import {
  onDocumentCreated,
  onDocumentUpdated,
} from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import {
  FIRESTORE_DATABASE_ID,
  FUNCTIONS_REGION,
  getNamedFirestore,
  resendApiKeySecret,
} from './config';
import { ExperienceDocData, OpportunityDocData } from './notifications/logic';
import {
  createFirestoreDataStore,
  processExperienceDecisionNotification,
  processPublishedOpportunityInterests,
  processSignificantOpportunityUpdate,
  processUpcomingDeadlines,
} from './notifications/service';

export const onOpportunityCreated = onDocumentCreated(
  {
    document: 'opportunities/{opportunityId}',
    database: FIRESTORE_DATABASE_ID,
    region: FUNCTIONS_REGION,
    secrets: [resendApiKeySecret],
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const opportunity = snap.data() as OpportunityDocData;
    const store = createFirestoreDataStore(getNamedFirestore());
    const summary = await processPublishedOpportunityInterests({
      store,
      opportunityId: event.params.opportunityId,
      opportunity,
      resendApiKey: resendApiKeySecret.value(),
    });

    logger.info('Processed created opportunity notifications', {
      opportunityId: event.params.opportunityId,
      summary,
    });
  }
);

export const onOpportunityUpdated = onDocumentUpdated(
  {
    document: 'opportunities/{opportunityId}',
    database: FIRESTORE_DATABASE_ID,
    region: FUNCTIONS_REGION,
    secrets: [resendApiKeySecret],
  },
  async (event) => {
    if (!event.data) return;
    const before = event.data.before.data() as OpportunityDocData;
    const after = event.data.after.data() as OpportunityDocData;
    const store = createFirestoreDataStore(getNamedFirestore());
    const apiKey = resendApiKeySecret.value();

    // If an opportunity transitioned from non-published -> published, notify matching interests.
    if (
      before.publicationStatus !== 'published' &&
      after.publicationStatus === 'published'
    ) {
      await processPublishedOpportunityInterests({
        store,
        opportunityId: event.params.opportunityId,
        opportunity: after,
        resendApiKey: apiKey,
      });
    }

    const changeSummary = await processSignificantOpportunityUpdate({
      store,
      opportunityId: event.params.opportunityId,
      before,
      after,
      eventTag: event.id,
      resendApiKey: apiKey,
    });

    logger.info('Processed opportunity update notifications', {
      opportunityId: event.params.opportunityId,
      changeSummary,
    });
  }
);

export const onExperienceUpdated = onDocumentUpdated(
  {
    document: 'experiences/{experienceId}',
    database: FIRESTORE_DATABASE_ID,
    region: FUNCTIONS_REGION,
    secrets: [resendApiKeySecret],
  },
  async (event) => {
    if (!event.data) return;
    const before = event.data.before.data() as ExperienceDocData;
    const after = event.data.after.data() as ExperienceDocData;
    const store = createFirestoreDataStore(getNamedFirestore());

    const summary = await processExperienceDecisionNotification({
      store,
      experienceId: event.params.experienceId,
      before,
      after,
      eventTag: event.id,
      resendApiKey: resendApiKeySecret.value(),
    });

    logger.info('Processed experience review notification', {
      experienceId: event.params.experienceId,
      summary,
    });
  }
);

export const onOrganisationUpdated = onDocumentUpdated(
  {
    document: 'organisations/{orgId}',
    database: FIRESTORE_DATABASE_ID,
    region: FUNCTIONS_REGION,
  },
  async (event) => {
    if (!event.data) return;
    const beforeStatus = event.data.before.get('verificationStatus');
    const afterStatus = event.data.after.get('verificationStatus');
    if (beforeStatus === afterStatus) {
      return;
    }
    if (afterStatus !== 'verified' && afterStatus !== 'unverified') {
      return;
    }

    const store = createFirestoreDataStore(getNamedFirestore());
    const updatedCount = await store.syncOrganisationVerificationToOpportunities(
      event.params.orgId,
      afterStatus
    );

    logger.info('Synced organisation verification status to opportunities', {
      orgId: event.params.orgId,
      verificationStatus: afterStatus,
      updatedCount,
    });
  }
);

export const sendUpcomingDeadlineReminders = onSchedule(
  {
    schedule: 'every 6 hours',
    timeZone: 'Africa/Lagos',
    region: FUNCTIONS_REGION,
    secrets: [resendApiKeySecret],
  },
  async () => {
    const store = createFirestoreDataStore(getNamedFirestore());
    const result = await processUpcomingDeadlines({
      store,
      resendApiKey: resendApiKeySecret.value(),
    });

    logger.info('Completed scheduled deadline reminder sweep', result);
  }
);
