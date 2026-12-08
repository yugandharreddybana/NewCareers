// Session 3 synthetic signup browser exercise. No production accounts or mail.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(resolve('frontend/package.json'));
const { chromium } = require('@playwright/test');
const base = 'http://localhost:15173';
const email = 'audit.session3.p01@example.test';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const results = { label: 'SYNTHETIC AUDIT / Chrome signup / no customer data', email, events: [] };
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('response', response => {
    if (response.status() === 429) {
      console.error('HTTP 429 observed; stopping audit immediately');
      process.exit(29);
    }
    if (response.url().includes('/api/')) results.events.push({ type: 'api', status: response.status(), url: response.url().replace(/\?.*$/, '') });
  });
  page.on('pageerror', error => results.events.push({ type: 'pageerror', message: error.message }));
  await page.goto(base + '/signup', { waitUntil: 'domcontentloaded' });
  const reject = page.getByRole('button', { name: /reject analytics/i });
  if (await reject.isVisible().catch(() => false)) await reject.click();
  await page.locator('button[type="submit"]').click();
  results.emptyAlert = await page.getByRole('alert').first().innerText().catch(() => null);
  await page.locator('#name').fill('Asha Rowan');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill('AuditOnly!23456');
  await page.getByRole('checkbox', { name: /terms of service/i }).check();
  await page.getByRole('checkbox', { name: /ai processing/i }).check();
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(2000);
  results.finalUrl = page.url();
  results.h1 = await page.locator('h1').first().textContent().catch(() => null);
  results.bodyExcerpt = (await page.locator('body').innerText()).slice(0, 900);
  results.cookies = (await context.cookies()).map(cookie => cookie.name);
  await page.screenshot({ path: resolve('docs/audit/screenshots/signup-after-submit.png'), fullPage: true });
  await context.close();
} finally {
  await browser.close();
  writeFileSync(resolve('docs/audit/browser-signup-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ emptyAlert: results.emptyAlert, finalUrl: results.finalUrl, h1: results.h1, api: results.events, cookies: results.cookies, bodyExcerpt: results.bodyExcerpt }, null, 2));
}
