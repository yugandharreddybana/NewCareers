// Fictional account on isolated H2; stop immediately on HTTP 429.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
const require = createRequire(resolve('frontend/package.json'));
const { request } = require('@playwright/test');
const base = 'http://127.0.0.1:18100/api/v1';
const results = { label: 'SYNTHETIC AUDIT / paused watchlist', steps: [] };
const context = await request.newContext();
async function check(path, response) {
  if (response.status() === 429) { console.error('HTTP 429 observed; stopping audit immediately'); process.exit(29); }
  const body = await response.json().catch(() => ({}));
  results.steps.push({ path, status: response.status(), statusField: body.status, alertEmail: body.alertEmail,
    matchedTotal: body.matchedTotal, runs: Array.isArray(body) ? body.length : undefined });
  return body;
}
try {
  const csrf = await context.get(base + '/csrf');
  const token = (await check('/csrf', csrf)).token;
  const headers = { 'X-CSRF-Token': token, 'X-Requested-With': 'XMLHttpRequest' };
  await check('/auth/login', await context.post(base + '/auth/login', { headers,
    data: { email: 'audit-session6-p06@careerops.test', password: 'AuditOnly!23456' } }));
  const created = await check('/watchlists', await context.post(base + '/watchlists', { headers,
    data: { name: 'Audit role search', queryKeywords: 'Synthetic engineer', minMatchScore: 60,
      alertEmail: true } }));
  if (!created.id) throw new Error('No watchlist ID');
  await check('/watchlists/{id}/toggle', await context.post(base + `/watchlists/${created.id}/toggle`, { headers }));
  await check('/watchlists/{id}/runs', await context.get(base + `/watchlists/${created.id}/runs`));
} catch (error) { results.error = String(error); }
finally { await context.dispose();
  writeFileSync(resolve('docs/audit/api-session6-watchlist-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2)); }
