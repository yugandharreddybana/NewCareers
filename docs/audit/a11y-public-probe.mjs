// Audit-only public-page axe and keyboard pass. No account or external API action.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const require = createRequire(resolve('frontend/package.json'));
const { chromium } = require('@playwright/test');
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const results = { label: 'SYNTHETIC AUDIT / public accessibility', pages: [] };
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('response', r => {
    if (r.status() === 429) { console.error('HTTP 429 observed; stopping audit immediately'); process.exit(29); }
  });
  for (const path of ['/login', '/signup', '/forgot-password', '/billing']) {
    await page.goto('http://127.0.0.1:15174' + path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('load');
    await page.waitForTimeout(1200);
    await page.addScriptTag({ path: resolve('frontend/node_modules/axe-core/axe.min.js') });
    const data = await page.evaluate(async () => {
      const a = window.axe;
      const r = await a.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
      return {
        violations: r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })).slice(0, 8) })),
        passes: r.passes.length, incomplete: r.incomplete.map(v => ({ id: v.id, nodes: v.nodes.length })),
      };
    });
    const styles = await page.evaluate(() => {
      const pricing = document.querySelector('.pricing-page');
      const panel = document.querySelector('.pricing-page .glass-panel');
      const cookieLink = document.querySelector('[aria-labelledby="cookie-consent-title"] a');
      return {
        theme: document.documentElement.className,
        pricingInk: pricing ? getComputedStyle(pricing).getPropertyValue('--home-ink').trim() : null,
        panelBackground: panel ? getComputedStyle(panel).backgroundColor : null,
        cookieLinkColor: cookieLink ? getComputedStyle(cookieLink).color : null,
      };
    });
    results.pages.push({ path, ...data, styles });
  }
  await page.goto('http://127.0.0.1:15174/login');
  const reject = page.getByRole('button', { name: /reject analytics/i });
  if (await reject.isVisible().catch(() => false)) await reject.click();
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  results.tabSequence = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab');
    results.tabSequence.push(await page.evaluate(() => {
      const e = document.activeElement;
      return { tag: e?.tagName, id: e?.id, text: (e?.textContent || '').trim().slice(0, 60), name: e?.getAttribute('aria-label') };
    }));
  }
  await page.setViewportSize({ width: 640, height: 720 });
  await page.evaluate(() => { document.documentElement.style.zoom = '200%'; });
  results.zoom200HorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await page.screenshot({ path: resolve('docs/audit/screenshots/login-zoom-200.png'), fullPage: true });
  await context.close();
} finally {
  await browser.close();
  writeFileSync(resolve('docs/audit/a11y-public-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ pages: results.pages.map(p => ({ path: p.path, violations: p.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), passes: p.passes, incomplete: p.incomplete.length })), tabSequence: results.tabSequence, zoom200HorizontalOverflow: results.zoom200HorizontalOverflow }, null, 2));
}
