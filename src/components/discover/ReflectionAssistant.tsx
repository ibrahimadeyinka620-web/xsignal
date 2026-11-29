import { useEffect, useState } from 'react';
import { InferenceSource } from 'firebase/ai';
import {
  AlertCircle,
  BookOpen,
  Cloud,
  Cpu,
  Lock,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { runExperienceReflectionAssistant } from '../../services/ai/groundedDiscovery';
import { formatInferenceSourceLabel } from '../../services/ai/hybridAiClient';
import {
  AI_INPUT_MAX_LENGTH,
  AI_INPUT_MIN_LENGTH,
} from '../../services/ai/hybridAiValidation';
import {
  AiResponseEnvelope,
  DeviceModelAvailabilityStatus,
  ExperienceReflectionResult,
} from '../../types/ai';
import { StudentReflectionRecord } from '../../types/participation';

interface ReflectionAssistantProps {
  isSignedIn: boolean;
  cloudAiConsent: boolean;
  deviceStatus: DeviceModelAvailabilityStatus;
  savedReflections: StudentReflectionRecord[];
  initialTitle?: string;
  initialText?: string;
}

export function ReflectionAssistant({
  isSignedIn,
  cloudAiConsent,
  deviceStatus,
  savedReflections,
  initialTitle = '',
  initialText = '',
}: ReflectionAssistantProps) {
  const [activityTitle, setActivityTitle] = useState(initialTitle);
  const [reflectionText, setReflectionText] = useState(initialText);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [awaitingCloudConfirmation, setAwaitingCloudConfirmation] =
    useState(false);
  const [envelope, setEnvelope] =
    useState<AiResponseEnvelope<ExperienceReflectionResult> | null>(null);

  useEffect(() => {
    if (initialTitle.trim().length > 0) {
      setActivityTitle(initialTitle);
    }
    if (initialText.trim().length > 0) {
      setReflectionText(initialText);
    }
  }, [initialTitle, initialText]);

  const canRunLocallyNow = deviceStatus === 'available';
  const mayNeedCloudFallback =
    isSignedIn && cloudAiConsent && !canRunLocallyNow;

  const executeReflection = async (explicitReflectionCloudConfirmed: boolean) => {
    const clean = reflectionText.trim();
    if (clean.length < AI_INPUT_MIN_LENGTH) {
      setErrorMessage(
        `Enter at least ${AI_INPUT_MIN_LENGTH} characters about your experience before reflecting.`
      );
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setAwaitingCloudConfirmation(false);
    try {
      const response = await runExperienceReflectionAssistant({
        reflectionText: clean,
        activityTitle,
        isSignedIn,
        cloudAiConsent,
        explicitReflectionCloudConfirmed,
      });
      setEnvelope(response);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not complete Reflection Assistant request.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const clean = reflectionText.trim();
    if (clean.length < AI_INPUT_MIN_LENGTH) {
      setErrorMessage(
        `Enter at least ${AI_INPUT_MIN_LENGTH} characters about your experience before reflecting.`
      );
      return;
    }

    setErrorMessage(null);

    // Additional reflection privacy safeguard:
    // Even when general cloudAiConsent is enabled, never automatically send
    // private reflection content to cloud AI without a separate explicit confirmation.
    if (mayNeedCloudFallback) {
      setAwaitingCloudConfirmation(true);
      return;
    }

    await executeReflection(false);
  };

  const handleDeclineCloudReflection = () => {
    setAwaitingCloudConfirmation(false);
    setErrorMessage(
      'Cloud processing declined. On-device AI is currently unavailable in this browser, so your private reflection text was kept strictly local and not sent anywhere.'
    );
  };

  const handleLoadSavedReflection = (reflectionId: string) => {
    const match = savedReflections.find((item) => item.id === reflectionId);
    if (!match) return;
    setActivityTitle(match.title);
    setReflectionText(match.content);
    setAwaitingCloudConfirmation(false);
    setErrorMessage(null);
  };

  return (
    <section
      aria-labelledby="reflection-assistant-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6"
    >
      <div className="flex items-start gap-2.5 border-b border-[#E5DFD3] pb-4">
        <BookOpen
          className="mt-0.5 h-5 w-5 shrink-0 text-[#162A4C]"
          aria-hidden="true"
        />
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            Assistant B · Private Experience Reflection
          </p>
          <h2
            id="reflection-assistant-heading"
            className="mt-1 font-serif text-2xl font-semibold text-[#181B22]"
          >
            Reflection Assistant
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#545A68]">
            Think through an experience, notice themes and habits you practised,
            and explore gentle follow-up questions.
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-md border border-[#E5DFD3] bg-[#F3EFE6]/50 p-3.5 text-xs text-[#545A68]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#162A4C]" aria-hidden="true" />
        <p>
          <strong className="text-[#181B22]">Extra reflection safeguard:</strong>{' '}
          even if general cloud AI consent is enabled in your profile, private
          reflection content is never sent to cloud AI without a separate
          per-action confirmation when on-device AI is unavailable.
        </p>
      </div>

      {isSignedIn && savedReflections.length > 0 && (
        <div className="mt-4">
          <label
            htmlFor="load-private-reflection"
            className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
          >
            Optionally load one of your private workspace reflections
          </label>
          <select
            id="load-private-reflection"
            defaultValue=""
            onChange={(event) => handleLoadSavedReflection(event.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
          >
            <option value="">Choose a saved reflection (optional)...</option>
            {savedReflections.map((refl) => (
              <option key={refl.id} value={refl.id}>
                {refl.title}
              </option>
            ))}
          </select>
        </div>
      )}

      <form
        onSubmit={(event) => void handleFormSubmit(event)}
        className="mt-5 space-y-4"
      >
        <div>
          <label
            htmlFor="reflection-assistant-title"
            className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
          >
            Activity or experience title (optional)
          </label>
          <input
            id="reflection-assistant-title"
            type="text"
            maxLength={160}
            value={activityTitle}
            onChange={(event) => setActivityTitle(event.target.value)}
            placeholder="e.g. Campus Civic Policy Roundtable"
            className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22]"
          />
        </div>

        <div>
          <label
            htmlFor="reflection-assistant-text"
            className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
          >
            Your experience notes or reflection
          </label>
          <textarea
            id="reflection-assistant-text"
            rows={4}
            maxLength={AI_INPUT_MAX_LENGTH}
            value={reflectionText}
            onChange={(event) => {
              setReflectionText(event.target.value);
              setAwaitingCloudConfirmation(false);
            }}
            placeholder="What happened, what challenged or energised you, and what are you wondering about next?"
            className="mt-1.5 w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#181B22]"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>{isLoading ? 'Reflecting...' : 'Reflect on experience'}</span>
        </button>
      </form>

      {awaitingCloudConfirmation && (
        <div
          role="dialog"
          aria-label="Confirm cloud processing for private reflection"
          className="mt-5 rounded-md border border-[#B45309]/50 bg-[#FEF3C7]/60 p-4 space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]"
              aria-hidden="true"
            />
            <div className="text-xs leading-relaxed text-[#181B22]">
              <p className="font-semibold">
                Explicit confirmation required before sending private reflection
                to cloud AI
              </p>
              <p className="mt-1 text-[#545A68]">
                On-device inference is unavailable in this browser ({deviceStatus}
                ). Confirming will transmit the reflection text above to
                Firebase AI Logic (Cloud Gemini) for processing. Declining keeps
                your reflection strictly local.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void executeReflection(true)}
              className="inline-flex min-h-[40px] items-center rounded-md bg-[#162A4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
            >
              Confirm & send reflection to cloud AI
            </button>
            <button
              type="button"
              onClick={handleDeclineCloudReflection}
              className="inline-flex min-h-[40px] items-center rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#181B22] hover:bg-[#F3EFE6]"
            >
              Decline cloud processing
            </button>
          </div>
        </div>
      )}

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
                Themes Noticed
              </h3>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-[#181B22]">
                {envelope.data.themes_noticed.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                Skills & Habits Practised
              </h3>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-[#181B22]">
                {envelope.data.skills_or_habits_practiced.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#162A4C]">
              Follow-Up Reflection Questions
            </h3>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-[#545A68]">
              {envelope.data.follow_up_questions.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-4 border-t border-[#E5DFD3] pt-3 text-sm text-[#181B22]">
              <strong className="text-[#162A4C]">Gentle next step:</strong>{' '}
              {envelope.data.gentle_next_step}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
