import { InferenceMode } from 'firebase/ai';
import {
  DevelopmentSuggestionsRawResult,
  DevelopmentSuggestionsResult,
  ExperienceReflectionResult,
  GroundedOpportunityRecommendation,
  InterestDiscoveryResult,
} from '../../types/ai';
import { OpportunityRecord } from '../../types/opportunity';

export const AI_INPUT_MIN_LENGTH = 8;
export const AI_INPUT_MAX_LENGTH = 3000;

export function resolveInferenceModeForUser(options: {
  isSignedIn: boolean;
  cloudAiConsent: boolean;
  requireExplicitCloudConfirmation?: boolean;
  explicitCloudConfirmed?: boolean;
}): InferenceMode {
  if (!options.isSignedIn || options.cloudAiConsent !== true) {
    return InferenceMode.ONLY_ON_DEVICE;
  }

  if (
    options.requireExplicitCloudConfirmation &&
    options.explicitCloudConfirmed !== true
  ) {
    return InferenceMode.ONLY_ON_DEVICE;
  }

  return InferenceMode.PREFER_ON_DEVICE;
}

export function extractJsonStringFromModelText(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith('```')) {
    const withoutStart = trimmed.replace(/^```(?:json)?\s*/i, '');
    return withoutStart.replace(/\s*```$/, '').trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function normalizeStringArray(
  value: unknown,
  minItems: number,
  maxItems: number,
  maxItemLength = 240
): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const cleaned = value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim().replace(/\s+/g, ' '))
    .filter((entry) => entry.length > 0)
    .map((entry) => entry.slice(0, maxItemLength))
    .slice(0, maxItems);

  if (cleaned.length < minItems) {
    return null;
  }
  return cleaned;
}

export function parseAndValidateInterestDiscovery(
  rawText: string
): InterestDiscoveryResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonStringFromModelText(rawText));
  } catch {
    throw new Error(
      'The AI response was not valid structured JSON. Please try again.'
    );
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Interest discovery response did not return an object.');
  }

  const record = parsed as Record<string, unknown>;
  const possible_interests = normalizeStringArray(record.possible_interests, 1, 6, 120);
  const related_fields = normalizeStringArray(record.related_fields, 1, 5, 120);
  const exploration_questions = normalizeStringArray(
    record.exploration_questions,
    1,
    5,
    240
  );
  const suggested_activity_types = normalizeStringArray(
    record.suggested_activity_types,
    1,
    5,
    120
  );
  const next_steps = normalizeStringArray(record.next_steps, 1, 5, 240);

  if (
    !possible_interests ||
    !related_fields ||
    !exploration_questions ||
    !suggested_activity_types ||
    !next_steps
  ) {
    throw new Error(
      'The AI response was missing required interest exploration sections.'
    );
  }

  return {
    possible_interests,
    related_fields,
    exploration_questions,
    suggested_activity_types,
    next_steps,
  };
}

export function parseAndValidateExperienceReflection(
  rawText: string
): ExperienceReflectionResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonStringFromModelText(rawText));
  } catch {
    throw new Error(
      'The AI response was not valid structured JSON. Please try again.'
    );
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Reflection response did not return an object.');
  }

  const record = parsed as Record<string, unknown>;
  const themes_noticed = normalizeStringArray(record.themes_noticed, 1, 5, 220);
  const skills_or_habits_practiced = normalizeStringArray(
    record.skills_or_habits_practiced,
    1,
    5,
    160
  );
  const follow_up_questions = normalizeStringArray(
    record.follow_up_questions,
    1,
    5,
    240
  );
  const rawNextStep =
    typeof record.gentle_next_step === 'string'
      ? record.gentle_next_step.trim().replace(/\s+/g, ' ').slice(0, 320)
      : '';

  if (
    !themes_noticed ||
    !skills_or_habits_practiced ||
    !follow_up_questions ||
    rawNextStep.length === 0
  ) {
    throw new Error(
      'The AI response was missing required reflection insight fields.'
    );
  }

  return {
    themes_noticed,
    skills_or_habits_practiced,
    follow_up_questions,
    gentle_next_step: rawNextStep,
  };
}

export function parseAndGroundDevelopmentSuggestions(
  rawText: string,
  retrievedOpportunities: readonly OpportunityRecord[]
): DevelopmentSuggestionsResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonStringFromModelText(rawText));
  } catch {
    throw new Error(
      'The AI response was not valid structured JSON. Please try again.'
    );
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Development suggestions response did not return an object.');
  }

  const record = parsed as Partial<DevelopmentSuggestionsRawResult>;
  const summary =
    typeof record.summary === 'string'
      ? record.summary.trim().replace(/\s+/g, ' ').slice(0, 500)
      : '';

  if (!summary) {
    throw new Error('The AI response did not provide a valid summary.');
  }

  const oppMap = new Map<string, OpportunityRecord>();
  for (const opp of retrievedOpportunities) {
    if (opp.publicationStatus === 'published') {
      oppMap.set(opp.id, opp);
    }
  }

  const rawItems = Array.isArray(record.recommendations)
    ? record.recommendations
    : [];

  const recommendations: GroundedOpportunityRecommendation[] = [];
  const seenIds = new Set<string>();
  let discardedUnverifiedCount = 0;

  for (const item of rawItems) {
    if (!item || typeof item !== 'object') {
      discardedUnverifiedCount++;
      continue;
    }
    const candidateId =
      typeof item.opportunityId === 'string' ? item.opportunityId.trim() : '';
    const realOpp = oppMap.get(candidateId);
    if (!realOpp || seenIds.has(candidateId)) {
      discardedUnverifiedCount++;
      continue;
    }

    const reason =
      typeof item.reason === 'string'
        ? item.reason.trim().replace(/\s+/g, ' ').slice(0, 320)
        : '';
    const suggestedAction =
      typeof item.suggestedAction === 'string'
        ? item.suggestedAction.trim().replace(/\s+/g, ' ').slice(0, 240)
        : '';

    if (!reason || !suggestedAction) {
      discardedUnverifiedCount++;
      continue;
    }

    seenIds.add(candidateId);
    recommendations.push({
      opportunityId: realOpp.id,
      reason,
      suggestedAction,
      opportunity: realOpp,
    });

    if (recommendations.length >= 5) {
      break;
    }
  }

  const exploratory_prompts =
    normalizeStringArray(record.exploratory_prompts, 0, 4, 240) ?? [];

  return {
    summary,
    recommendations,
    exploratory_prompts,
    discardedUnverifiedCount,
  };
}
