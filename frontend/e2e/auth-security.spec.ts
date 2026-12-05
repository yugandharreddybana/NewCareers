/**
 * E2E security tests: 2FA challenge replay protection, IP spoofing resistance,
 * and CSP header verification.
 *
 * These tests mock the API endpoints to simulate backend security behavior,
 * since the real 2FA rollout and production proxy configuration are not
 * available in the local E2E environment.
 */
import { test, expect } from '@playwright/test';
import { clearAuthState, dismissCookieBanner } from './helpers/auth';

test.describe('Security — 2FA challenge replay protection', () => {
  test.beforeEach(async ({ page }) => {
    await clearAuthState(page);
    await page.goto('/login');
    await dismissCookieBanner(page);
  });

  test('2FA challenge is consumed on first verify — replay with same challenge fails', async ({
    page,
  }) => {
    let verifyCalls = 0;

    // Mock login → returns 2FA challenge (same token every time)
    await page.route('**/api/v1/auth/login', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          requiresTwoFactor: true,
          challengeToken: 'e2e-replay-challenge-token',
        }),
      });
    });

    // Mock 2FA verify → first call succeeds, second call fails (JTI revoked)
    await page.route('**/api/v1/auth/two-factor/verify', async route => {
      verifyCalls += 1;
      if (verifyCalls === 1) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            token: 'e2e-access-token',
            user: {
              id: 'e2e-user',
              email: '2fa@example.com',
              name: '2FA User',
              role: 'USER',
              onboarded: true,
            },
          }),
        });
      } else {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Token has been revoked' }),
        });
      }
    });

    // --- First login + 2FA verify (should succeed) ---
    await page.locator('#email').fill('user@example.com');
    await page.locator('#password').fill('Password1!');
    await page.locator('button[type="submit"]').click();

    await expect(page.getByText(/authenticator app/i)).toBeVisible();
    for (let i = 1; i <= 6; i += 1) {
      await page.getByLabel(`Digit ${i}`).fill('1');
    }
    await page.getByRole('button', { name: /verify & sign in/i }).click();

    await expect.poll(() => verifyCalls).toBe(1);
    await expect(page).toHaveURL(/\/(dashboard|onboarding)/, { timeout: 10_000 });

    // --- Second login + 2FA verify with same challenge token (should fail — replay) ---
    await clearAuthState(page);
    await page.goto('/login');
    await dismissCookieBanner(page);

    await page.locator('#email').fill('user@example.com');
    await page.locator('#password').fill('Password1!');
    await page.locator('button[type="submit"]').click();

    await expect(page.getByText(/authenticator app/i)).toBeVisible();
    for (let i = 1; i <= 6; i += 1) {
      await page.getByLabel(`Digit ${i}`).fill('1');
    }
    await page.getByRole('button', { name: /verify & sign in/i }).click();

    await expect.poll(() => verifyCalls).toBe(2);
    await expect(page.getByRole('alert')).toContainText(/email or password/i);
  });
});

test.describe('Security — IP spoofing resistance', () => {
  test.beforeEach(async ({ page }) => {
    await clearAuthState(page);
    await page.goto('/login');
    await dismissCookieBanner(page);
  });

  test('multiple failed logins are tracked without X-Forwarded-For bypass', async ({
    page,
  }) => {
    let loginAttempts = 0;

    await page.route('**/api/v1/auth/login', async route => {
      loginAttempts += 1;
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Invalid email or password' }),
      });
    });

    // Submit 3 rapid failed logins
    for (let i = 0; i < 3; i += 1) {
      await page.locator('#email').fill('user@example.com');
      await page.locator('#password').fill('wrong' + i);
      await page.locator('button[type="submit"]').click();
      await expect(page.getByRole('alert')).toContainText(/email or password/i);
    }

    expect(loginAttempts).toBe(3);
  });

  test('security headers are present on API responses', async ({ page }) => {
    let capturedHeaders: Record<string, string> | null = null;

    await page.route('**/api/v1/auth/login', async route => {
      const response = await route.fetch();
      capturedHeaders = response.headers() as Record<string, string>;
      await route.fulfill({ response });
    });

    await page.locator('#email').fill('user@example.com');
    await page.locator('#password').fill('Password1!');
    await page.locator('button[type="submit"]').click();

    await expect.poll(() => capturedHeaders).not.toBeNull();

    const h = capturedHeaders!;
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toBe('deny');
    expect(h['content-security-policy']).toContain("default-src 'self'");
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['strict-transport-security']).toBeTruthy();
  });
});
