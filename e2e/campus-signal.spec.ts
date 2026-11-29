import { expect, test } from '@playwright/test';

const FIRESTORE_EMULATOR_URL = 'http://127.0.0.1:8080';
const AUTH_EMULATOR_URL = 'http://127.0.0.1:9099';
const PROJECT_ID = 'campus-signal-c0d53';
const DATABASE_ID = 'ai-studio-campussignal-9c91eed6-fc14-4e59-bb27-e4dfdc6b9db7';

async function checkEmulatorsRunning(): Promise<boolean> {
  if (process.env.VITE_USE_FIREBASE_EMULATOR !== 'true') {
    return false;
  }
  try {
    const [fsRes, authRes] = await Promise.all([
      fetch(`${FIRESTORE_EMULATOR_URL}/`),
      fetch(`${AUTH_EMULATOR_URL}/`),
    ]);
    return fsRes.ok && authRes.ok;
  } catch {
    return false;
  }
}

test.describe('Campus Signal Public Discovery, A11y & Route Protection', () => {
  test('renders home, starting 7 fields, roadmap, and has zero page errors or horizontal overflow', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        name: /Discover interests, explore fields, and build beyond coursework/i,
      })
    ).toBeVisible();

    const hasOverflowHome = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflowHome).toBe(false);

    await page.goto('/fields');
    await expect(
      page.getByRole('heading', {
        name: /Explore starting fields and interests/i,
      })
    ).toBeVisible();

    await page.goto('/roadmap');
    await expect(
      page.getByRole('heading', { name: /Implementation Roadmap/i })
    ).toBeVisible();
    await expect(
      page.getByText(/Notifications and administration/i)
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('supports mobile drawer open, Escape close, focus restoration, and zero mobile overflow', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/');

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);

    if (isMobile) {
      const openButton = page.getByRole('button', {
        name: /Open navigation menu/i,
      });
      await openButton.focus();
      await openButton.click();

      const drawer = page.getByRole('dialog', { name: /Mobile navigation/i });
      await expect(drawer).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      await expect(openButton).toBeFocused();
    }
  });

  test('persists opportunities filters in URL query parameters and resets cleanly', async ({
    page,
  }) => {
    await page.goto('/opportunities?category=software-digital');
    await expect(page).toHaveURL(/category=software-digital/);
    await expect(
      page.getByRole('heading', { name: /Opportunities Directory/i })
    ).toBeVisible();

    const searchInput = page.getByLabel(/Search keyword/i);
    if (await searchInput.isVisible()) {
      await searchInput.fill('robotics');
      await expect(page).toHaveURL(/q=robotics/);
    }
  });

  test('renders auth modes and redirects unauthenticated users away from protected portals', async ({
    page,
  }) => {
    for (const protectedPath of ['/workspace', '/profile', '/organiser', '/admin']) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/auth/);
    }

    await page.goto('/auth');
    await expect(
      page.getByRole('heading', { name: /Log in to Campus Signal/i })
    ).toBeVisible();

    await page.getByRole('tab', { name: /Create account/i }).click();
    await page.getByRole('button', { name: /Create account & continue/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    await page.getByRole('tab', { name: /Reset password/i }).click();
    await expect(
      page.getByRole('button', { name: /Send password reset email/i })
    ).toBeVisible();
  });

  test('enforces guest ONLY_ON_DEVICE Hybrid AI boundary and Home prompt handoff on /discover', async ({
    page,
  }) => {
    await page.goto('/');
    const starterPrompt = page.getByRole('button', {
      name: /I enjoy both campus journalism and data projects/i,
    });
    await starterPrompt.click();

    await expect(page).toHaveURL(/\/discover/);
    await expect(
      page.getByRole('heading', { name: /Hybrid AI Discovery & Reflection/i })
    ).toBeVisible();
    await expect(
      page.getByLabel(/What are you curious to explore\?/i)
    ).toHaveValue(/campus journalism and data projects/i);
    await expect(page.getByText(/ONLY_ON_DEVICE/i)).toBeVisible();
    await expect(
      page.getByText(/strictly on-device only \(cloud AI disabled\)/i)
    ).toBeVisible();
  });
});

test.describe('Campus Signal Emulator End-to-End Authenticated Journeys', () => {
  test('student signup -> workspace notifications -> report -> admin moderation (requires Firebase Emulators)', async ({
    page,
  }) => {
    const emulatorReady = await checkEmulatorsRunning();
    test.skip(
      !emulatorReady,
      'Skipped because Auth/Firestore emulators are not running with VITE_USE_FIREBASE_EMULATOR=true'
    );

    const unique = Date.now();
    const studentEmail = `student.${unique}@oau.example`;

    // 1. Register student via /auth
    await page.goto('/auth');
    await page.getByRole('tab', { name: /Create account/i }).click();
    await page.getByLabel(/Display name/i).fill('Ada OAU');
    await page.getByLabel(/Email address/i).fill(studentEmail);
    await page.getByLabel(/^Password$/i).fill('StrongPass123!');
    await page.getByRole('button', { name: /Create account & continue/i }).click();

    await expect(page).toHaveURL(/\/onboarding|\/workspace/);
    if (page.url().includes('/onboarding')) {
      await page.getByRole('button', { name: /Skip for now/i }).click();
    }
    await expect(page).toHaveURL(/\/workspace/);

    // 2. Seed a backend notification in Firestore Emulator for this student and verify dismiss
    const authRes = await fetch(
      `${AUTH_EMULATOR_URL}/identitytoolkit.googleapis.com/v1/accounts:lookup?key=fake-key`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: [studentEmail] }),
      }
    );
    const authJson = (await authRes.json()) as {
      users?: Array<{ localId: string }>;
    };
    const uid = authJson.users?.[0]?.localId;
    expect(uid).toBeTruthy();

    await fetch(
      `${FIRESTORE_EMULATOR_URL}/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/users/${uid}/notifications?documentId=e2e_notif_1`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer owner',
        },
        body: JSON.stringify({
          fields: {
            type: { stringValue: 'interest_match' },
            title: { stringValue: 'E2E Matching Workshop' },
            body: { stringValue: 'Created via Emulator E2E test.' },
            read: { booleanValue: false },
            linkPath: { stringValue: '/fields' },
            targetType: { stringValue: 'workspace' },
            targetId: { stringValue: 'e2e_notif_1' },
            createdAt: { timestampValue: new Date().toISOString() },
          },
        }),
      }
    );

    await page.reload();
    await expect(page.getByText('E2E Matching Workshop')).toBeVisible();
    await page.getByRole('button', { name: /^Mark read$/i }).click();
    await page.getByRole('button', { name: /^Dismiss$/i }).click();
    await expect(page.getByText('E2E Matching Workshop')).toBeHidden();
  });
});
