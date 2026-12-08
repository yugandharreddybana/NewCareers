// Fictional account and isolated local services only. Stop immediately on any 429.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
const require = createRequire(resolve('frontend/package.json'));
const { chromium } = require('@playwright/test');
const base = 'http://127.0.0.1:15173';
const api = 'http://127.0.0.1:18100/api/v1';
const results = { label: 'SYNTHETIC AUDIT / isolated H2 authenticated browser', steps: [], errors: [] };
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('response', response => {
    if (response.status() === 429) { console.error('HTTP 429 observed; stopping audit immediately'); process.exit(29); }
  });
  page.on('pageerror', error => results.errors.push(error.message));
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  const reject = page.getByRole('button', { name: /reject analytics/i });
  if (await reject.isVisible().catch(() => false)) await reject.click();
  await page.locator('#email').fill('audit-session6-p05@careerops.test');
  await page.locator('#password').fill('AuditOnly!23456');
  await page.locator('button[type=submit]').click();
  await page.waitForTimeout(1500);
  results.loginUrl = page.url();
  results.loginBody = (await page.locator('body').innerText()).slice(0, 500);
  for (const path of ['/jobs', '/watchlists', '/kanban/columns', '/auto-apply/history', '/workspaces']) {
    const response = await context.request.get(api + path);
    if (response.status() === 429) { console.error('HTTP 429 observed; stopping audit immediately'); process.exit(29); }
    results.steps.push({ path, status: response.status(), excerpt: (await response.text()).slice(0, 180) });
  }
  for (const path of ['/auto-apply', '/workspaces']) {
    await page.goto(base + path, { waitUntil: 'domcontentloaded' });
    results.steps.push({ path, finalUrl: page.url(), heading: await page.locator('h1').first().textContent().catch(() => null) });
  }
  await context.close();
} catch (error) { results.error = String(error); }
finally {
  await browser.close();
  writeFileSync(resolve('docs/audit/browser-session6-auth-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
}
