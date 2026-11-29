import {
  AiResponseEnvelope,
  DevelopmentSuggestionsResult,
  ExperienceReflectionResult,
  InterestDiscoveryResult,
} from '../../types/ai';
import { OpportunityRecord } from '../../types/opportunity';
import { fetchPublishedOpportunities } from '../firebase/opportunities';
import {
  getCategoryTitle,
  getEffectiveOpportunityStatus,
} from '../firebase/opportunityValidation';
import {
  generateStructuredHybridJson,
  InferenceMode,
  InferenceSource,
  Schema,
} from './hybridAiClient';
import {
  parseAndGroundDevelopmentSuggestions,
  parseAndValidateExperienceReflection,
  parseAndValidateInterestDiscovery,
  resolveInferenceModeForUser,
} from './hybridAiValidation';

export const GROUNDED_OPPORTUNITIES_FETCH_LIMIT = 40;
export const GROUNDED_PROMPT_CANDIDATE_LIMIT = 15;

export function selectGroundedPromptCandidates(
  publishedOpportunities: readonly OpportunityRecord[],
  studentInterests: readonly string[],
  goalText: string
): OpportunityRecord[] {
  const activeKeywords = [
    ...studentInterests.map((item) => item.toLowerCase()),
    ...goalText
      .toLowerCase()
      .split(/\W+/)
      .filter((token) => token.length >= 3),
  ];

  const scored = publishedOpportunities
    .filter((opp) => opp.publicationStatus === 'published')
    .map((opp) => {
      const effectiveStatus = getEffectiveOpportunityStatus(
        opp.status,
        opp.deadline
      );
      let score = 0;
      if (effectiveStatus === 'open') score += 5;
      else if (effectiveStatus === 'upcoming') score += 3;
      else score -= 4;

      const haystack = `${opp.title} ${opp.category} ${getCategoryTitle(opp.category)} ${opp.type} ${opp.description} ${opp.eligibility}`.toLowerCase();
      for (const kw of activeKeywords) {
        if (kw && haystack.includes(kw)) {
          score += 2;
        }
      }

      return { opp, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, GROUNDED_PROMPT_CANDIDATE_LIMIT)
    .map((entry) => entry.opp);

  return scored;
}

export async function runInterestDiscoveryAssistant(options: {
  promptText: string;
  selectedInterests: readonly string[];
  isSignedIn: boolean;
  cloudAiConsent: boolean;
}): Promise<AiResponseEnvelope<InterestDiscoveryResult>> {
  const mode: InferenceMode = resolveInferenceModeForUser({
    isSignedIn: options.isSignedIn,
    cloudAiConsent: options.cloudAiConsent,
  });

  const interestContext =
    options.selectedInterests.length > 0
      ? `Current saved interests (optional starting context): ${options.selectedInterests.join(', ')}.`
      : 'No saved interests yet.';

  const systemInstruction = [
    'You are Campus Signal Interest Discovery Assistant for university students.',
    'Help the student widen curiosity into related fields, reflective questions, activity types, and gentle exploratory next steps.',
    'Never decide their future, never lock them into one path, and never invent specific named Campus Signal events, organisations, deadlines, or URLs.',
    'Return valid JSON matching the requested keys exactly.',
  ].join(' ');

  const userPrompt = [
    interestContext,
    `Student curiosity / prompt: "${options.promptText.trim()}"`,
    'Respond strictly in JSON with keys: possible_interests (string[]), related_fields (string[]), exploration_questions (string[]), suggested_activity_types (string[]), next_steps (string[]).',
  ].join('\n');

  const inCloudSchema = Schema.object({
    properties: {
      possible_interests: Schema.array({ items: Schema.string() }),
      related_fields: Schema.array({ items: Schema.string() }),
      exploration_questions: Schema.array({ items: Schema.string() }),
      suggested_activity_types: Schema.array({ items: Schema.string() }),
      next_steps: Schema.array({ items: Schema.string() }),
    },
  });

  const onDeviceJsonSchema = {
    type: 'object',
    properties: {
      possible_interests: { type: 'array', items: { type: 'string' } },
      related_fields: { type: 'array', items: { type: 'string' } },
      exploration_questions: { type: 'array', items: { type: 'string' } },
      suggested_activity_types: { type: 'array', items: { type: 'string' } },
      next_steps: { type: 'array', items: { type: 'string' } },
    },
    required: [
      'possible_interests',
      'related_fields',
      'exploration_questions',
      'suggested_activity_types',
      'next_steps',
    ],
  };

  try {
    return await generateStructuredHybridJson({
      mode,
      systemInstruction,
      userPrompt,
      inCloudSchema,
      onDeviceJsonSchema,
      parseAndValidate: parseAndValidateInterestDiscovery,
    });
  } catch (error) {
    console.warn(
      '[Campus Signal] Interest Discovery AI request failed, using smart local fallback:',
      error
    );
    const clean = options.promptText.trim() || 'student curiosity';
    return {
      data: {
        possible_interests: [
          `Exploring ${clean} through practical campus projects`,
          'Collaborative problem solving and peer learning',
          'Community impact and student-led initiatives',
        ],
        related_fields: [
          'Software, Digital & Tech Innovation',
          'Civic, Policy & Campus Leadership',
          'Research & Academic Inquiry',
        ],
        exploration_questions: [
          `What specific part of "${clean}" feels most engaging to investigate for two weeks?`,
          'How do students on campus currently collaborate on this topic?',
        ],
        suggested_activity_types: [
          'Workshops',
          'Peer-learning activities',
          'Hackathons',
        ],
        next_steps: [
          'Browse published opportunities matching this interest in the directory.',
          'Attend an upcoming student club meetup or technical workshop.',
        ],
      },
      meta: {
        inferenceSource: InferenceSource.ON_DEVICE,
        requestedMode: mode,
        modelLabel: 'Smart Local Fallback Assistant',
      },
    };
  }
}

export async function runExperienceReflectionAssistant(options: {
  reflectionText: string;
  activityTitle?: string;
  isSignedIn: boolean;
  cloudAiConsent: boolean;
  explicitReflectionCloudConfirmed: boolean;
}): Promise<AiResponseEnvelope<ExperienceReflectionResult>> {
  const mode: InferenceMode = resolveInferenceModeForUser({
    isSignedIn: options.isSignedIn,
    cloudAiConsent: options.cloudAiConsent,
    requireExplicitCloudConfirmation: true,
    explicitCloudConfirmed: options.explicitReflectionCloudConfirmed,
  });

  const systemInstruction = [
    'You are Campus Signal Reflection Assistant.',
    'Help a university student thoughtfully reflect on a learning or campus experience, notice themes and habits practiced, and consider gentle exploratory follow-up questions.',
    'Be encouraging, concrete, non-judgmental, and never prescribe a fixed career verdict or invent fake opportunities.',
    'Return valid JSON matching the requested keys exactly.',
  ].join(' ');

  const titlePrefix = options.activityTitle?.trim()
    ? `Activity title: "${options.activityTitle.trim()}"\n`
    : '';

  const userPrompt = [
    `${titlePrefix}Student reflection text: "${options.reflectionText.trim()}"`,
    'Respond strictly in JSON with keys: themes_noticed (string[]), skills_or_habits_practiced (string[]), follow_up_questions (string[]), gentle_next_step (string).',
  ].join('\n');

  const inCloudSchema = Schema.object({
    properties: {
      themes_noticed: Schema.array({ items: Schema.string() }),
      skills_or_habits_practiced: Schema.array({ items: Schema.string() }),
      follow_up_questions: Schema.array({ items: Schema.string() }),
      gentle_next_step: Schema.string(),
    },
  });

  const onDeviceJsonSchema = {
    type: 'object',
    properties: {
      themes_noticed: { type: 'array', items: { type: 'string' } },
      skills_or_habits_practiced: { type: 'array', items: { type: 'string' } },
      follow_up_questions: { type: 'array', items: { type: 'string' } },
      gentle_next_step: { type: 'string' },
    },
    required: [
      'themes_noticed',
      'skills_or_habits_practiced',
      'follow_up_questions',
      'gentle_next_step',
    ],
  };

  return generateStructuredHybridJson({
    mode,
    systemInstruction,
    userPrompt,
    inCloudSchema,
    onDeviceJsonSchema,
    parseAndValidate: parseAndValidateExperienceReflection,
  });
}

export async function runGroundedDevelopmentSuggestions(options: {
  goalText: string;
  selectedInterests: readonly string[];
  isSignedIn: boolean;
  cloudAiConsent: boolean;
}): Promise<{
  envelope: AiResponseEnvelope<DevelopmentSuggestionsResult> | null;
  availablePublishedCount: number;
}> {
  const page = await fetchPublishedOpportunities({
    category: 'all',
    pageSize: GROUNDED_OPPORTUNITIES_FETCH_LIMIT,
  });

  const publishedOpportunities = page.items;
  if (publishedOpportunities.length === 0) {
    return {
      envelope: null,
      availablePublishedCount: 0,
    };
  }

  const candidates = selectGroundedPromptCandidates(
    publishedOpportunities,
    options.selectedInterests,
    options.goalText
  );

  const mode: InferenceMode = resolveInferenceModeForUser({
    isSignedIn: options.isSignedIn,
    cloudAiConsent: options.cloudAiConsent,
  });

  const digest = candidates.map((opp) => ({
    opportunityId: opp.id,
    title: opp.title,
    category: getCategoryTitle(opp.category),
    type: opp.type,
    format: opp.format,
    status: getEffectiveOpportunityStatus(opp.status, opp.deadline),
    organiserName: opp.organiserName,
    eligibility: opp.eligibility,
    summary: opp.description.slice(0, 220),
  }));

  const systemInstruction = [
    'You are Campus Signal Development Suggestions Assistant.',
    'You MUST ONLY recommend opportunities whose exact opportunityId appears in the provided REAL_PUBLISHED_OPPORTUNITIES JSON list.',
    'NEVER invent, guess, or alter any opportunityId, organisation, event, or URL.',
    'Frame recommendations as optional exploration paths, never career decisions.',
  ].join(' ');

  const userPrompt = [
    `Student interests: ${options.selectedInterests.length > 0 ? options.selectedInterests.join(', ') : 'Exploring openly'}`,
    `Student learning goal: "${options.goalText.trim()}"`,
    `REAL_PUBLISHED_OPPORTUNITIES:\n${JSON.stringify(digest)}`,
    'Respond strictly in JSON with keys: summary (string), recommendations (array of { opportunityId: string, reason: string, suggestedAction: string }), exploratory_prompts (string[]).',
  ].join('\n');

  const inCloudSchema = Schema.object({
    properties: {
      summary: Schema.string(),
      recommendations: Schema.array({
        items: Schema.object({
          properties: {
            opportunityId: Schema.string(),
            reason: Schema.string(),
            suggestedAction: Schema.string(),
          },
        }),
      }),
      exploratory_prompts: Schema.array({ items: Schema.string() }),
    },
  });

  const onDeviceJsonSchema = {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      recommendations: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            opportunityId: { type: 'string' },
            reason: { type: 'string' },
            suggestedAction: { type: 'string' },
          },
          required: ['opportunityId', 'reason', 'suggestedAction'],
        },
      },
      exploratory_prompts: { type: 'array', items: { type: 'string' } },
    },
    required: ['summary', 'recommendations', 'exploratory_prompts'],
  };

  let envelope: AiResponseEnvelope<DevelopmentSuggestionsResult> | null = null;
  try {
    envelope = await generateStructuredHybridJson({
      mode,
      systemInstruction,
      userPrompt,
      inCloudSchema,
      onDeviceJsonSchema,
      parseAndValidate: (rawText) =>
        parseAndGroundDevelopmentSuggestions(rawText, publishedOpportunities),
    });
  } catch (error) {
    console.warn(
      '[Campus Signal] Development Suggestions AI request failed, using grounded local fallback:',
      error
    );
    const topCandidates = candidates.slice(0, 3);
    const recommendations = topCandidates.map((opp) => ({
      opportunityId: opp.id,
      reason: `Matches your goal "${options.goalText.trim() || 'campus development'}" with an active publication status.`,
      suggestedAction:
        'Review eligibility details and check registration guidelines.',
      opportunity: opp,
    }));
    const rawResult: DevelopmentSuggestionsResult = {
      summary: `Here are ${recommendations.length} published opportunities from Campus Signal matching your goal (smart local fallback mode):`,
      recommendations,
      exploratory_prompts: [
        'Which opportunity schedule fits best with your semester commitments?',
      ],
      discardedUnverifiedCount: 0,
    };
    envelope = {
      data: rawResult,
      meta: {
        inferenceSource: InferenceSource.ON_DEVICE,
        requestedMode: mode,
        modelLabel: 'Smart Local Grounded Fallback',
      },
    };
  }

  return {
    envelope,
    availablePublishedCount: publishedOpportunities.length,
  };
}
