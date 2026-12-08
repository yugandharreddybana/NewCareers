// Creates one fictional user in the audit-only H2 database; no retries on 429.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const require = createRequire(resolve('frontend/package.json'));
const { request, chromium } = require('@playwright/test');
const api = 'http://127.0.0.1:18100/api/v1';
const email = 'audit-session6-p06@careerops.test';
const password = 'AuditOnly!23456';
const results = { label: 'SYNTHETIC AUDIT / isolated H2 account', email, steps: [] };
const ctx = await request.newContext({ baseURL: api, extraHTTPHeaders: { 'X-Requested-With': 'XMLHttpRequest' } });
let csrfToken = '';
async function post(path, data) {
  const r = await ctx.post(api + path, { data, headers: { 'X-CSRF-Token': csrfToken } });
  if (r.status() === 429) { console.error('HTTP 429 observed; stopping audit immediately'); process.exit(29); }
  results.steps.push({ path, status: r.status() });
  if (!r.ok()) throw new Error(`${path}: HTTP ${r.status()} ${(await r.text()).slice(0, 250)}`);
  return r.json().catch(() => ({}));
}
try {
  const csrf = await ctx.get(api + '/csrf');
  if (csrf.status() === 429) process.exit(29);
  results.steps.push({ path: '/csrf', status: csrf.status() });
  csrfToken = (await csrf.json()).token;
  await post('/auth/onboarding/send-verification-otp', { email, firstName: 'Asha' });
  const verified = await post('/auth/onboarding/verify-email', { email, otp: '00000000', captchaToken: '' });
  if (!verified.verificationId) throw new Error('Missing verification ID');
  await post('/auth/signup', {
    name: 'Asha Rowan', email, password, username: 'audit_session6_p06',
    emailVerificationId: verified.verificationId,
    consents: { termsAccepted: true, aiProcessingAccepted: true, marketingAccepted: false, analyticsAccepted: false },
  });
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const bctx = await browser.newContext({ serviceWorkers: 'block' });
    const page = await bctx.newPage();
    page.on('response', r => {
      if (r.status() === 429) { console.error('HTTP 429 observed; stopping audit immediately'); process.exit(29); }
      if (r.url().includes('/api/')) results.steps.push({ path: new URL(r.url()).pathname, status: r.status() });
    });
    page.on('pageerror', e => results.steps.push({ pageerror: e.message }));
    await page.goto('http://127.0.0.1:15173/login');
    const reject = page.getByRole('button', { name: /reject analytics/i });
    if (await reject.isVisible().catch(() => false)) await reject.click();
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.locator('button[type=submit]').click();
    await page.waitForTimeout(1800);
    results.loginUrl = page.url();
    results.loginHeading = await page.locator('h1').first().textContent().catch(() => null);
    results.loginExcerpt = (await page.locator('body').innerText()).slice(0, 600);
    results.cookieNames = (await bctx.cookies()).map(c => c.name);
    await page.screenshot({ path: resolve('docs/audit/screenshots/login-synthetic-account-session6.png'), fullPage: true });
    await bctx.close();
  } finally { await browser.close(); }
} catch (e) { results.error = String(e); }
finally {
  await ctx.dispose();
  writeFileSync(resolve('docs/audit/api-synthetic-account-session6-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
}



