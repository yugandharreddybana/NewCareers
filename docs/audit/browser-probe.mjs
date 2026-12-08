// Session 3: read-only real Chromium route probe against isolated local stack.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(resolve('frontend/package.json'));
const { chromium } = require('@playwright/test');
const base = 'http://localhost:15173';
const output = resolve('docs/audit/browser-probe-results.json');
const screenshotDir = resolve('docs/audit/screenshots');
mkdirSync(screenshotDir, { recursive: true });

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const results = [];
try {
  for (const viewport of [{ name: 'desktop', width: 1365, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, serviceWorkers: 'block' });
    const page = await context.newPage();
    const consoleErrors = [];
    const failedRequests = [];
    const apiResponses = [];
    page.on('pageerror', error => consoleErrors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('requestfailed', request => failedRequests.push({ url: request.url(), failure: request.failure()?.errorText }));
    page.on('response', response => { if (response.url().includes('/api/')) apiResponses.push({ url: response.url().replace(/\?.*$/, ''), status: response.status() }); });
    const routes = viewport.name === 'desktop'
      ? ['/login', '/signup', '/forgot-password', '/billing', '/dashboard', '/workspaces', '/auto-apply']
      : ['/login', '/signup', '/dashboard'];
    for (const route of routes) {
      consoleErrors.length = 0; failedRequests.length = 0; apiResponses.length = 0;
      const started = Date.now();
      let responseStatus = null;
      let navigationError = null;
      try {
        const response = await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 20000 });
        responseStatus = response?.status() ?? null;
        await page.waitForTimeout(1000);
      } catch (error) {
        navigationError = String(error);
      }
      const item = {
        viewport: viewport.name, requested: route, finalUrl: page.url(), status: responseStatus,
        title: await page.title().catch(() => ''),
        h1: await page.locator('h1').first().textContent().catch(() => null),
        bodyExcerpt: (await page.locator('body').innerText().catch(() => '')).slice(0, 300),
        durationMs: Date.now() - started,
        horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth).catch(() => null),
        consoleErrors: [...consoleErrors].slice(0, 8), failedRequests: [...failedRequests].slice(0, 8), apiResponses: [...apiResponses].slice(0, 16), navigationError,
      };
      results.push(item);
      if (route === '/login') await page.screenshot({ path: resolve(screenshotDir, `login-${viewport.name}.png`), fullPage: true });
      if (route === '/billing' && viewport.name === 'desktop') await page.screenshot({ path: resolve(screenshotDir, 'billing-desktop.png'), fullPage: true });
    }
    await context.close();
  }
} finally {
  await browser.close();
  writeFileSync(output, JSON.stringify({ label: 'SYNTHETIC AUDIT / real Chromium / no customer data', results }, null, 2));
  console.log(`Recorded ${results.length} browser routes in ${output}`);
  for (const row of results) console.log(`${row.viewport} ${row.requested} -> ${row.finalUrl} status=${row.status} h1=${JSON.stringify(row.h1)} console=${row.consoleErrors.length} failed=${row.failedRequests.length}`);
}
