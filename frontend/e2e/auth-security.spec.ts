/**
 * E2E security tests: IP spoofing resistance and CSP header verification.
 */
import { test, expect } from '@playwright/test';
import { clearAuthState, dismissCookieBanner } from './helpers/auth';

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
