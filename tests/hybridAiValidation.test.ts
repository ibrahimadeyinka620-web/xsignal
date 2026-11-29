import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AIError, AIErrorCode, InferenceMode } from 'firebase/ai';
import { Timestamp } from 'firebase/firestore';
import { selectGroundedPromptCandidates } from '../src/services/ai/groundedDiscovery.ts';
import { formatHybridAiErrorMessage } from '../src/services/ai/hybridAiClient.ts';
import {
  extractJsonStringFromModelText,
  parseAndGroundDevelopmentSuggestions,
  parseAndValidateExperienceReflection,
  parseAndValidateInterestDiscovery,
  resolveInferenceModeForUser,
} from '../src/services/ai/hybridAiValidation.ts';
import { OpportunityRecord } from '../src/types/opportunity.ts';

function buildOpportunity(
  overrides: Partial<OpportunityRecord> = {}
): OpportunityRecord {
  const now = Timestamp.now();
  return {
    id: 'opp-1',
    title: 'OAU Civic Tech Fellowship',
    description: 'Build open civic tools for student participation.',
    organiserId: 'orgUserA',
    organiserOwnerUid: 'orgUserA',
    organiserName: 'OAU Civic Tech Lab',
    verificationStatus: 'verified',
    category: 'civic-policy',
    type: 'Peer-learning activities',
    format: 'hybrid',
    eligibility: 'All OAU students',
    location: 'OAU Campus',
    deadline: null,
    eventDate: null,
    cost: 'Free',
    registrationUrl: 'https://example.org/civic-fellowship',
    status: 'open',
    publicationStatus: 'published',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('Campus Signal Milestone 6 Hybrid AI Privacy, Schema & Grounding Rules', () => {
  it('forces ONLY_ON_DEVICE for guests and unconsented users, and enforces extra reflection confirmation', () => {
    // Guest never gets cloud access even if consent boolean were accidentally true
    assert.equal(
      resolveInferenceModeForUser({
        isSignedIn: false,
        cloudAiConsent: false,
      }),
      InferenceMode.ONLY_ON_DEVICE
    );
    assert.equal(
      resolveInferenceModeForUser({
        isSignedIn: false,
        cloudAiConsent: true,
      }),
      InferenceMode.ONLY_ON_DEVICE
    );

    // Signed-in user with cloudAiConsent false must stay strictly on-device
    assert.equal(
      resolveInferenceModeForUser({
        isSignedIn: true,
        cloudAiConsent: false,
      }),
      InferenceMode.ONLY_ON_DEVICE
    );

    // Signed-in user with cloudAiConsent true unlocks PREFER_ON_DEVICE for discovery/suggestions
    assert.equal(
      resolveInferenceModeForUser({
        isSignedIn: true,
        cloudAiConsent: true,
      }),
      InferenceMode.PREFER_ON_DEVICE
    );

    // Reflection assistant requires explicit per-action confirmation even when cloudAiConsent is true
    assert.equal(
      resolveInferenceModeForUser({
        isSignedIn: true,
        cloudAiConsent: true,
        requireExplicitCloudConfirmation: true,
        explicitCloudConfirmed: false,
      }),
      InferenceMode.ONLY_ON_DEVICE
    );
    assert.equal(
      resolveInferenceModeForUser({
        isSignedIn: true,
        cloudAiConsent: true,
        requireExplicitCloudConfirmation: true,
        explicitCloudConfirmed: true,
      }),
      InferenceMode.PREFER_ON_DEVICE
    );
  });

  it('extracts JSON from markdown fences and validates Interest Discovery output', () => {
    const fenced = [
      '```json',
      JSON.stringify({
        possible_interests: ['Civic data mapping', 'Community energy systems'],
        related_fields: ['Civic, Policy & Campus Leadership', 'Research & Academic Inquiry'],
        exploration_questions: ['Which local campus problem feels worth investigating for two weeks?'],
        suggested_activity_types: ['Workshops', 'Volunteer activities'],
        next_steps: ['Attend one open club meetup and note what felt engaging.'],
      }),
      '```',
    ].join('\n');

    const extracted = extractJsonStringFromModelText(fenced);
    assert.ok(extracted.startsWith('{'));

    const parsed = parseAndValidateInterestDiscovery(fenced);
    assert.deepEqual(parsed.possible_interests, [
      'Civic data mapping',
      'Community energy systems',
    ]);
    assert.equal(parsed.related_fields.length, 2);
    assert.equal(parsed.exploration_questions.length, 1);

    assert.throws(() =>
      parseAndValidateInterestDiscovery(
        JSON.stringify({
          possible_interests: ['Robotics'],
          related_fields: [],
          exploration_questions: ['Why?'],
          suggested_activity_types: ['Workshops'],
          next_steps: ['Try one lab'],
        })
      )
    );
  });

  it('validates structured Experience Reflection responses and rejects malformed payloads', () => {
    const valid = parseAndValidateExperienceReflection(
      JSON.stringify({
        themes_noticed: ['Enjoyed debugging with peers more than working alone'],
        skills_or_habits_practiced: ['Structured problem decomposition'],
        follow_up_questions: ['What part of the session felt effortless vs draining?'],
        gentle_next_step: 'Write down one small follow-up experiment you want to try next month.',
      })
    );

    assert.equal(valid.themes_noticed.length, 1);
    assert.match(valid.gentle_next_step, /follow-up experiment/);

    assert.throws(() =>
      parseAndValidateExperienceReflection('Not JSON at all')
    );
    assert.throws(() =>
      parseAndValidateExperienceReflection(
        JSON.stringify({
          themes_noticed: ['Theme'],
          skills_or_habits_practiced: ['Habit'],
          follow_up_questions: ['Question?'],
          gentle_next_step: '   ',
        })
      )
    );
  });

  it('grounds Development Suggestions strictly to retrieved published Firestore opportunities and strips fabricated IDs', () => {
    const publishedOpp = buildOpportunity({
      id: 'real-published-id',
      title: 'OAU Open Data Sprint',
      registrationUrl: 'https://example.org/open-data-sprint',
      publicationStatus: 'published',
    });
    const draftOpp = buildOpportunity({
      id: 'hidden-draft-id',
      title: 'Unpublished Draft',
      publicationStatus: 'draft',
    });

    const rawAiJson = JSON.stringify({
      summary: 'Two paths may align with your interest in civic data.',
      recommendations: [
        {
          opportunityId: 'real-published-id',
          reason: 'Connects directly to civic policy and collaborative building.',
          suggestedAction: 'Review eligibility and decide if the weekend schedule fits.',
        },
        {
          opportunityId: 'hallucinated-nonexistent-id',
          reason: 'Invented by model.',
          suggestedAction: 'Visit fake-url.example.com',
        },
        {
          opportunityId: 'hidden-draft-id',
          reason: 'Draft should never pass grounding.',
          suggestedAction: 'Check draft',
        },
        {
          opportunityId: 'real-published-id',
          reason: 'Duplicate ID should be ignored.',
          suggestedAction: 'Duplicate action.',
        },
      ],
      exploratory_prompts: ['Which skill would you most enjoy practising this semester?'],
    });

    const grounded = parseAndGroundDevelopmentSuggestions(rawAiJson, [
      publishedOpp,
      draftOpp,
    ]);

    assert.equal(grounded.recommendations.length, 1);
    assert.equal(grounded.recommendations[0].opportunityId, 'real-published-id');
    assert.equal(
      grounded.recommendations[0].opportunity.registrationUrl,
      'https://example.org/open-data-sprint'
    );
    assert.equal(grounded.discardedUnverifiedCount, 3);
    assert.equal(grounded.exploratory_prompts.length, 1);
  });

  it('prioritizes open and interest-matched published opportunities in candidate selection', () => {
    const closedUnmatched = buildOpportunity({
      id: 'closed-1',
      title: 'Archived Sports Event',
      category: 'sports-physical',
      status: 'closed',
      description: 'Past athletics competition.',
      eligibility: 'Athletes',
    });
    const openMatched = buildOpportunity({
      id: 'open-1',
      title: 'Embedded Robotics Lab',
      category: 'hardware-engineering',
      status: 'open',
      description: 'Hands-on robotics microcontroller build.',
      eligibility: 'All OAU students',
    });
    const draftMatched = buildOpportunity({
      id: 'draft-1',
      title: 'Draft Robotics Session',
      category: 'hardware-engineering',
      status: 'open',
      publicationStatus: 'draft',
    });

    const selected = selectGroundedPromptCandidates(
      [closedUnmatched, openMatched, draftMatched],
      ['hardware-engineering'],
      'I want to learn embedded robotics'
    );

    assert.equal(selected.length, 2);
    assert.equal(selected[0].id, 'open-1');
    assert.equal(selected.some((opp) => opp.id === 'draft-1'), false);
  });

  it('formats App Check 401, quota 429, and browser network fetch errors into actionable diagnostics', () => {
    const appCheckErr = new AIError(
      AIErrorCode.FETCH_ERROR,
      'Error fetching from https://firebasevertexai.googleapis.com/v1beta/projects/campus-signal-c0d53/models/gemini-2.5-flash:generateContent: [401 ] Firebase App Check token is invalid.'
    );
    const appCheckMsg = formatHybridAiErrorMessage(
      appCheckErr,
      InferenceMode.PREFER_ON_DEVICE
    );
    assert.match(appCheckMsg, /App Check rejected/i);
    assert.match(appCheckMsg, /reCAPTCHA Admin/i);

    const quotaErr = new AIError(
      AIErrorCode.FETCH_ERROR,
      'Error fetching from https://firebasevertexai.googleapis.com/...: [429 Too Many Requests] RESOURCE_EXHAUSTED'
    );
    assert.match(
      formatHybridAiErrorMessage(quotaErr, InferenceMode.PREFER_ON_DEVICE),
      /quota/i
    );

    const browserFetchErr = new AIError(
      AIErrorCode.ERROR,
      'Error fetching from https://firebasevertexai.googleapis.com/v1beta/projects/campus-signal-c0d53/models/gemini-4-hydrogen:generateContent: Failed to fetch'
    );
    const fetchMsg = formatHybridAiErrorMessage(
      browserFetchErr,
      InferenceMode.PREFER_ON_DEVICE
    );
    assert.match(fetchMsg, /network fetch failed/i);
    assert.match(fetchMsg, /reCAPTCHA/i);

    const notFoundErr = new AIError(
      AIErrorCode.FETCH_ERROR,
      'Error fetching from https://firebasevertexai.googleapis.com/v1beta/projects/campus-signal-c0d53/models/gemini-2.5-flash:generateContent: [404 ] Firebase AI Logic genai config not found'
    );
    const notFoundMsg = formatHybridAiErrorMessage(
      notFoundErr,
      InferenceMode.PREFER_ON_DEVICE
    );
    assert.match(notFoundMsg, /404 Not Found/i);
    assert.match(notFoundMsg, /AI Logic/i);
    assert.match(notFoundMsg, /genai config not found/i);
  });
});
