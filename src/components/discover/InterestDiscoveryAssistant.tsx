import { useEffect, useState } from 'react';
import { AlertCircle, Compass, Cpu, Cloud, Sparkles } from 'lucide-react';
import { runInterestDiscoveryAssistant } from '../../services/ai/groundedDiscovery';
import { formatInferenceSourceLabel } from '../../services/ai/hybridAiClient';
import {
  AI_INPUT_MAX_LENGTH,
  AI_INPUT_MIN_LENGTH,
} from '../../services/ai/hybridAiValidation';
import { AiResponseEnvelope, InterestDiscoveryResult } from '../../types/ai';
import { InferenceSource } from 'firebase/ai';

interface InterestDiscoveryAssistantProps {
  isSignedIn: boolean;
  cloudAiConsent: boolean;
  selectedInterests: readonly string[];
  initialPrompt?: string;
}

export function InterestDiscoveryAssistant({
  isSignedIn,
  cloudAiConsent,
  selectedInterests,
  initialPrompt = '',
}: InterestDiscoveryAssistantProps) {
  const [promptText, setPromptText] = useState(initialPrompt);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [envelope, setEnvelope] =
    useState<AiResponseEnvelope<InterestDiscoveryResult> | null>(null);

  useEffect(() => {
    if (initialPrompt.trim().length > 0) {
      setPromptText(initialPrompt);
    }
  }, [initialPrompt]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const clean = promptText.trim();
    if (clean.length < AI_INPUT_MIN_LENGTH) {
      setErrorMessage(
        `Describe your curiosity in at least ${AI_INPUT_MIN_LENGTH} characters.`
      );
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await runInterestDiscoveryAssistant({
        promptText: clean,
        selectedInterests,
        isSignedIn,
        cloudAiConsent,
      });
      setEnvelope(response);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not run Interest Discovery Assistant right now.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section
      aria-labelledby="interest-discovery-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6"
    >
      <div className="flex items-start gap-2.5 border-b border-[#E5DFD3] pb-4">
        <Compass className="mt-0.5 h-5 w-5 shrink-0 text-[#162A4C]" aria-hidden="true" />
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            Assistant A · Single-Turn Exploration
          </p>
          <h2
            id="interest-discovery-heading"
            className="mt-1 font-serif text-2xl font-semibold text-[#181B22]"
          >
            Interest Discovery Assistant
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#545A68]">
            Share something you are curious about—even if it spans multiple
            fields. This assistant surfaces related areas, open questions, and
            activity ideas without choosing a track for you.
          </p>
        </div>
      </div>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="mt-5 space-y-4"
      >
        <div>
          <label
            htmlFor="interest-discovery-input"
            className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
          >
            What are you curious to explore?
          </label>
          <textarea
            id="interest-discovery-input"
            rows={3}
            maxLength={AI_INPUT_MAX_LENGTH}
            value={promptText}
            onChange={(event) => setPromptText(event.target.value)}
            placeholder="e.g. I enjoy both campus journalism and data visualisation, and want to see what student projects combine them..."
            className="mt-2 w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#181B22]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>
              {isLoading ? 'Exploring ideas...' : 'Explore interests'}
            </span>
          </button>

          <p className="text-xs text-[#545A68]">
            Guest and opted-out prompts run locally only (no cloud fallback, no
            permanent storage).
          </p>
        </div>
      </form>

      {errorMessage && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-md border border-[#B45309]/40 bg-[#FEF3C7]/50 p-4 text-sm text-[#181B22]"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
            aria-hidden="true"
          />
          <p>{errorMessage}</p>
        </div>
      )}

      {envelope && (
        <div className="mt-6 space-y-5 border-t border-[#E5DFD3] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E5DFD3] bg-[#F3EFE6]/60 px-3.5 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#162A4C]">
              {envelope.meta.inferenceSource === InferenceSource.ON_DEVICE ? (
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {formatInferenceSourceLabel(envelope.meta.inferenceSource)}
              </span>
            </span>
            <span className="font-mono text-[#545A68]">
              {envelope.meta.modelLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                Possible Interests
              </h3>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-[#181B22]">
                {envelope.data.possible_interests.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                Related Fields
              </h3>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-[#181B22]">
                {envelope.data.related_fields.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#162A4C]">
                Questions to Ask Yourself
              </h3>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-[#545A68]">
                {envelope.data.exploration_questions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#162A4C]">
                Activity Types to Try
              </h3>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-[#545A68]">
                {envelope.data.suggested_activity_types.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#162A4C]">
              Exploratory Starting Steps
            </h3>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-[#181B22]">
              {envelope.data.next_steps.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs italic text-[#545A68]">
              These suggestions are optional starting points for curiosity—never
              a prescription or career verdict.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
