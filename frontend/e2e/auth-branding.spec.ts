import { test, expect } from '@playwright/test';
import {
  expectLoginBrandVisible,
  expectPageTitleContainsNewCareers,
} from './helpers/auth';

test.describe('NewCareers branding', () => {
  test('login page shows NewCareers branding and document title', async ({ page }) => {
    await page.goto('/login');
    await expectLoginBrandVisible(page);
    await expect(page).toHaveTitle(/NewCareers/i);
    await expect(page.getByRole('heading', { name: /^sign in$/i })).toBeVisible();
    await expect(page.getByText('Job search desk for Ireland')).toHaveCount(0);
  });

  test('signup page shows NewCareers header and title', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByRole('link', { name: 'NewCareers' }).first()).toBeVisible();
    await expect(page).toHaveTitle(/NewCareers/i);
    await expect(page.getByRole('heading', { name: /^sign up$/i })).toBeVisible();
  });

  test('forgot-password page uses AuthPageShell with NewCareers link', async ({ page }) => {
    await page.goto('/forgot-password');
    const brand = page.getByRole('link', { name: 'NewCareers' });
    await expect(brand).toBeVisible();
    await expect(brand).toHaveAttribute('href', '/');
    await expectPageTitleContainsNewCareers(page);
  });

  test('login page shows create account CTA and pipeline aside', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', '/signup');
    await expect(page.getByText('Continue with Google')).toHaveCount(0);
    await expect(page.getByText(/New to NewCareers\?/)).toBeVisible();
    await expect(page.getByRole('button', { name: /^sign in$/i })).toBeVisible();
    await expect(page.getByText('Permit OK')).toBeAttached();
  });

  test('forgot-password footer links to legal pages', async ({ page }) => {
    await page.goto('/forgot-password');
    const footer = page.getByRole('main');
    await expect(footer.getByRole('link', { name: /privacy policy/i })).toHaveAttribute('href', '/privacy');
    await expect(footer.getByRole('link', { name: /terms of service/i })).toHaveAttribute('href', '/terms');
    await expect(footer.getByRole('link', { name: /help center/i })).toHaveAttribute('href', '/help');
  });

  test('signup page shows pipeline aside', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByText('Executive Analytics')).toHaveCount(0);
    await expect(page.getByText('Permit OK')).toBeAttached();
    await expect(page.getByRole('button', { name: /continue to profile/i })).toBeVisible();
  });
});
