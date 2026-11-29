import {
  AIError,
  AIErrorCode,
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  LanguageModelCreateOptions,
  Schema,
  TypedSchema,
} from 'firebase/ai';
import {
  AiExecutionMetadata,
  AiResponseEnvelope,
  DeviceModelAvailabilityStatus,
} from '../../types/ai';
import { firebaseApp } from '../firebase/app';

export const HYBRID_CLOUD_MODEL_NAME = 'gemini-4-hydrogen';

interface BrowserLanguageModelGlobal {
  availability?: (
    options?: LanguageModelCreateOptions
  ) => Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
}

const DEFAULT_DEVICE_CREATE_OPTIONS: LanguageModelCreateOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

let cachedAiInstance: ReturnType<typeof getAI> | null = null;

function getFirebaseAiInstance() {
  if (!cachedAiInstance) {
    cachedAiInstance = getAI(firebaseApp, {
      backend: new GoogleAIBackend(),
    });
  }
  return cachedAiInstance;
}

function getBrowserLanguageModel(): BrowserLanguageModelGlobal | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const maybeGlobal = (
    window as unknown as { LanguageModel?: BrowserLanguageModelGlobal }
  ).LanguageModel;
  return maybeGlobal && typeof maybeGlobal.availability === 'function'
    ? maybeGlobal
    : null;
}

export async function checkDeviceModelAvailability(): Promise<DeviceModelAvailabilityStatus> {
  const languageModel = getBrowserLanguageModel();
  if (!languageModel?.availability) {
    return 'unsupported-browser';
  }
  try {
    const status = await languageModel.availability(DEFAULT_DEVICE_CREATE_OPTIONS);
    if (
      status === 'available' ||
      status === 'downloadable' ||
      status === 'downloading' ||
      status === 'unavailable'
    ) {
      return status;
    }
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function downloadDeviceModelWithUserGesture(
  onDownloadProgress: (progressRatio: number) => void
): Promise<DeviceModelAvailabilityStatus> {
  const languageModel = getBrowserLanguageModel();
  if (!languageModel?.availability) {
    throw new Error(
      'On-device browser AI (Chrome Prompt API) is not supported in this browser.'
    );
  }

  const ai = getFirebaseAiInstance();
  const model = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: DEFAULT_DEVICE_CREATE_OPTIONS,
    },
    inCloudParams: {
      model: HYBRID_CLOUD_MODEL_NAME,
    },
  });

  await model.initializeDeviceModel((progress) => {
    onDownloadProgress(Math.max(0, Math.min(1, progress)));
  });

  return checkDeviceModelAvailability();
}

export function formatHybridAiErrorMessage(
  error: unknown,
  requestedMode: InferenceMode
): string {
  if (error instanceof AIError) {
    const detail = error.message || '';
    const detailLower = detail.toLowerCase();

    if (error.code === AIErrorCode.API_NOT_ENABLED) {
      if (requestedMode === InferenceMode.ONLY_ON_DEVICE) {
        return 'On-device AI is unavailable in this browser, and cloud fallback is blocked because cloud AI consent is off or unconfirmed.';
      }
      return 'Cloud AI inference is not enabled in the Firebase project yet (Firebase AI Logic API must be enabled in Firebase Console).';
    }
    if (error.code === AIErrorCode.UNSUPPORTED) {
      if (requestedMode === InferenceMode.ONLY_ON_DEVICE) {
        return 'On-device AI is not ready in this browser yet, and cloud fallback is disabled to protect your privacy preferences.';
      }
      return 'This AI request configuration is unsupported in the current environment.';
    }
    if (error.code === AIErrorCode.FETCH_ERROR) {
      if (
        detailLower.includes('app check') ||
        detailLower.includes('401') ||
        detailLower.includes('unauthenticated')
      ) {
        return 'Firebase App Check rejected the Cloud AI request (401). On a deployed site, add your hosting domain in Google reCAPTCHA Admin. In local dev, use http://localhost:3000 and register your App Check debug token in Firebase Console.';
      }
      if (
        detailLower.includes('429') ||
        detailLower.includes('resource_exhausted') ||
        detailLower.includes('quota')
      ) {
        return 'Cloud AI quota or rate limit was reached temporarily. Please wait a moment and retry.';
      }
      if (
        detailLower.includes('403') ||
        detailLower.includes('permission_denied')
      ) {
        return 'Cloud AI request was denied (403). Verify Firebase AI Logic is enabled in Firebase Console and this site domain is allowed by your API key and reCAPTCHA settings.';
      }
      if (
        detailLower.includes('[404') ||
        detailLower.includes('not found') ||
        detailLower.includes('genai config')
      ) {
        const serverReason = detail
          .replace(/^Error fetching from [^:]+:\s*(\[\d{3}[^\]]*\]\s*)?/i, '')
          .trim();
        const reasonSuffix = serverReason ? ` (${serverReason})` : '';
        return `Firebase AI Logic returned 404 Not Found${reasonSuffix}. Open Firebase Console → AI Logic, complete "Get started" for the Gemini Developer API provider, and confirm the active model ID.`;
      }
      const compactStatusMatch = detail.match(/\[(\d{3}[^\]]*)\]/);
      const statusHint = compactStatusMatch ? ` (${compactStatusMatch[1].trim()})` : '';
      return `Network request to Firebase AI Logic failed${statusHint}. Check your connection or App Check configuration and retry.`;
    }
    if (
      detailLower.includes('failed to fetch') ||
      detailLower.includes('networkerror')
    ) {
      return 'Could not reach Firebase AI Logic from your browser (network fetch failed). Check your internet connection, disable any ad-blocker/shield blocking google.com/recaptcha or firebasevertexai.googleapis.com, and make sure your domain (reCAPTCHA Admin) or local debug token (Firebase App Check) is registered.';
    }
    return detail || 'Firebase AI request failed.';
  }
  if (error instanceof Error) {
    const lower = error.message.toLowerCase();
    if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
      return 'Could not reach Firebase AI Logic from your browser (network fetch failed). Check your connection, ad-blockers/privacy shields, and App Check domain/debug token settings.';
    }
    return error.message;
  }
  return 'Unable to complete AI request right now.';
}

export function formatInferenceSourceLabel(source: InferenceSource): string {
  return source === InferenceSource.ON_DEVICE
    ? 'Processed on your device'
    : 'Processed using cloud AI';
}

export async function generateStructuredHybridJson<T>(options: {
  mode: InferenceMode;
  systemInstruction: string;
  userPrompt: string;
  inCloudSchema: TypedSchema;
  onDeviceJsonSchema: Record<string, unknown>;
  parseAndValidate: (rawText: string) => T;
}): Promise<AiResponseEnvelope<T>> {
  const ai = getFirebaseAiInstance();

  const model = getGenerativeModel(ai, {
    mode: options.mode,
    onDeviceParams: {
      createOptions: {
        ...DEFAULT_DEVICE_CREATE_OPTIONS,
        initialPrompts: [
          {
            role: 'system',
            content: [{ type: 'text', value: options.systemInstruction }],
          },
        ],
      },
      promptOptions: {
        responseConstraint: options.onDeviceJsonSchema,
      },
    },
    inCloudParams: {
      model: HYBRID_CLOUD_MODEL_NAME,
      systemInstruction: options.systemInstruction,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: options.inCloudSchema,
      },
    },
  });

  let rawResponseText = '';
  let actualSource: InferenceSource;

  try {
    const result = await model.generateContent(options.userPrompt);
    rawResponseText = result.response.text();
    actualSource = result.response.inferenceSource ?? InferenceSource.IN_CLOUD;
  } catch (error) {
    console.warn('[Campus Signal] Hybrid AI request failed:', error);
    throw new Error(formatHybridAiErrorMessage(error, options.mode));
  }

  const parsed = options.parseAndValidate(rawResponseText);

  const meta: AiExecutionMetadata = {
    inferenceSource: actualSource,
    requestedMode: options.mode,
    modelLabel:
      actualSource === InferenceSource.ON_DEVICE
        ? 'Browser On-Device Model'
        : HYBRID_CLOUD_MODEL_NAME,
  };

  return { data: parsed, meta };
}

export { InferenceMode, InferenceSource, Schema };
