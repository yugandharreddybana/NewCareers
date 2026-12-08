// Session 3 synthetic browser exercise. Never targets an existing account.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(resolve('frontend/package.json'));
const { chromium } = require('@playwright/test');
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const result = { label: 'SYNTHETIC AUDIT / onboarding CV boundaries', events: [] };
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('response', r => {
    if (r.status() === 429) { console.error('HTTP 429 observed; stopping audit immediately'); process.exit(29); }
    if (r.url().includes('/api/')) result.events.push({ status: r.status(), path: new URL(r.url()).pathname });
  });
  page.on('pageerror', e => result.events.push({ pageerror: e.message }));
  await page.goto('http://localhost:15173/signup');
  const reject = page.getByRole('button', { name: /reject analytics/i });
  if (await reject.isVisible().catch(() => false)) await reject.click();
  await page.locator('#name').fill('Mira Vale');
  await page.locator('#email').fill('audit.session3.p07@example.test');
  await page.locator('#password').fill('AuditOnly!23456');
  await page.getByRole('checkbox', { name: /terms of service/i }).check();
  await page.getByRole('checkbox', { name: /ai processing/i }).check();
  await page.locator('button[type=submit]').click();
  await page.waitForURL('**/onboarding');
  await page.locator('#headline').fill('Junior Data Analyst');
  await page.locator('#experience').selectOption('0-2');
  await page.locator('#linkedInUrl').fill('bad url');
  await page.locator('#linkedInUrl').blur();
  result.invalidUrlAlert = await page.locator('#linkedInUrl-error').textContent().catch(() => null);
  await page.locator('#linkedInUrl').fill('https://example.test/mira');
  for (const filename of ['valid-cv.txt', 'oversized.pdf']) {
    await page.locator('#cvUpload').setInputFiles(resolve('docs/audit/fixtures', filename));
    result[filename] = (await page.locator('body').innerText()).includes(filename);
  }
  await page.locator('#cvUpload').setInputFiles(resolve('docs/audit/fixtures/valid-cv.pdf'));
  result.validSelected = (await page.locator('body').innerText()).includes('valid-cv.pdf');
  await page.getByRole('button', { name: /continue/i }).last().click();
  await page.waitForTimeout(2500);
  result.afterUploadUrl = page.url();
  result.afterUploadHeading = await page.locator('h1').first().textContent().catch(() => null);
  result.afterUploadExcerpt = (await page.locator('body').innerText()).slice(0, 850);
  await page.screenshot({ path: resolve('docs/audit/screenshots/onboarding-after-upload.png'), fullPage: true });
  await page.reload();
  result.afterReloadHeading = await page.locator('h1').first().textContent().catch(() => null);
  result.afterReloadExcerpt = (await page.locator('body').innerText()).slice(0, 300);
  await context.close();
} finally {
  await browser.close();
  writeFileSync(resolve('docs/audit/browser-onboarding-results.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
}
