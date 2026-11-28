import { InferenceMode, InferenceSource } from 'firebase/ai';
import { OpportunityRecord } from './opportunity';

export type DeviceModelAvailabilityStatus =
  | 'checking'
  | 'unavailable'
  | 'downloadable'
  | 'downloading'
  | 'available'
  | 'unsupported-browser';

export type EffectiveInferenceSource = InferenceSource;

export interface AiExecutionMetadata {
  inferenceSource: EffectiveInferenceSource;
  requestedMode: InferenceMode;
  modelLabel: string;
}

export interface InterestDiscoveryResult {
  possible_interests: string[];
  related_fields: string[];
  exploration_questions: string[];
  suggested_activity_types: string[];
  next_steps: string[];
}

export interface ExperienceReflectionResult {
  themes_noticed: string[];
  skills_or_habits_practiced: string[];
  follow_up_questions: string[];
  gentle_next_step: string;
}

export interface GroundedOpportunityRecommendation {
  opportunityId: string;
  reason: string;
  suggestedAction: string;
  opportunity: OpportunityRecord;
}

export interface DevelopmentSuggestionRawItem {
  opportunityId: string;
  reason: string;
  suggestedAction: string;
}

export interface DevelopmentSuggestionsRawResult {
  summary: string;
  recommendations: DevelopmentSuggestionRawItem[];
  exploratory_prompts: string[];
}

export interface DevelopmentSuggestionsResult {
  summary: string;
  recommendations: GroundedOpportunityRecommendation[];
  exploratory_prompts: string[];
  discardedUnverifiedCount: number;
}

export interface AiResponseEnvelope<T> {
  data: T;
  meta: AiExecutionMetadata;
}
