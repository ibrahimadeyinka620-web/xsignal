import { FirebaseApp } from 'firebase/app';
import {
  AppCheck,
  CustomProvider,
  initializeAppCheck,
  ReCaptchaV3Provider,
} from 'firebase/app-check';
import { FIREBASE_PROJECT_META } from './app';

export type AppCheckStatus =
  | 'initialized-dev'
  | 'debug-token-pending'
  | 'initialized-prod'
  | 'unconfigured-dev'
  | 'misconfigured';

export interface AppCheckInitResult {
  status: AppCheckStatus;
  appCheck: AppCheck | null;
  message?: string;
}

declare global {
  interface Window {
    FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean;
  }
}

const appCheckResultCache = new WeakMap<FirebaseApp, AppCheckInitResult>();

export function initializeCampusSignalAppCheck(
  app: FirebaseApp
): AppCheckInitResult {
  const cached = appCheckResultCache.get(app);
  if (cached) {
    return cached;
  }

  const siteKey = (
    import.meta.env.VITE_RECAPTCHA_SITE_KEY ||
    FIREBASE_PROJECT_META.recaptchaSiteKey ||
    ''
  ).trim();

  if (import.meta.env.PROD) {
    if (!siteKey) {
      const errorMessage =
        'Production Firebase App Check configuration is missing: VITE_RECAPTCHA_SITE_KEY (reCAPTCHA v3 site key) is required.';
      console.error(`[Campus Signal] ${errorMessage}`);
      return {
        status: 'misconfigured',
        appCheck: null,
        message: errorMessage,
      };
    }

    try {
      const appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider(siteKey),
        isTokenAutoRefreshEnabled: true,
      });

      const result: AppCheckInitResult = {
        status: 'initialized-prod',
        appCheck,
      };
      appCheckResultCache.set(app, result);
      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error(
        '[Campus Signal] Production App Check initialization failed:',
        errorMessage
      );
      return {
        status: 'misconfigured',
        appCheck: null,
        message: `Production App Check initialization failed: ${errorMessage}`,
      };
    }
  }

  // Development branch only: never executed in production builds
  const rawDebugToken = (import.meta.env.VITE_APP_CHECK_DEBUG_TOKEN || '').trim();
  const normalizedLower = rawDebugToken.toLowerCase();
  const isSentinelPlaceholder =
    normalizedLower === '' ||
    normalizedLower === 'true' ||
    normalizedLower === 'false' ||
    normalizedLower === 'null' ||
    normalizedLower === 'undefined';
  const debugToken = isSentinelPlaceholder ? '' : rawDebugToken;

  if (!siteKey && !debugToken) {
    const devSiteKeyMessage =
      'Development App Check is waiting for VITE_APP_CHECK_DEBUG_TOKEN or VITE_RECAPTCHA_SITE_KEY in .env.local; App Check is not initialized yet.';
    console.warn(`[Campus Signal] ${devSiteKeyMessage}`);
    return {
      status: 'unconfigured-dev',
      appCheck: null,
      message: devSiteKeyMessage,
    };
  }

  // When VITE_APP_CHECK_DEBUG_TOKEN is unset (or set to "true") in local development,
  // setting FIREBASE_APPCHECK_DEBUG_TOKEN = true instructs the Firebase App Check SDK
  // to generate a debug token in the browser console for registration in Firebase Console.
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken || true;

  try {
    const provider = siteKey
      ? new ReCaptchaV3Provider(siteKey)
      : new CustomProvider({
          getToken: async () => {
            throw new Error(
              'Development App Check relies on FIREBASE_APPCHECK_DEBUG_TOKEN.'
            );
          },
        });

    const appCheck = initializeAppCheck(app, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });

    if (!debugToken) {
      const pendingMessage =
        'VITE_APP_CHECK_DEBUG_TOKEN is unset. Firebase App Check debug-token generation is active—check the browser DevTools console for the generated debug token, register it in Firebase Console (App Check → Manage debug tokens), and optionally store it in .env.local.';
      console.info(`[Campus Signal] ${pendingMessage}`);
      const pendingResult: AppCheckInitResult = {
        status: 'debug-token-pending',
        appCheck,
        message: pendingMessage,
      };
      appCheckResultCache.set(app, pendingResult);
      return pendingResult;
    }

    const devResult: AppCheckInitResult = {
      status: 'initialized-dev',
      appCheck,
    };
    appCheckResultCache.set(app, devResult);
    return devResult;
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    console.error(
      '[Campus Signal] Development App Check initialization failed:',
      errorMessage
    );
    return {
      status: 'unconfigured-dev',
      appCheck: null,
      message: `Development App Check initialization failed: ${errorMessage}`,
    };
  }
}
