// Fictional rows on isolated H2; stop immediately on HTTP 429.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
const require = createRequire(resolve('frontend/package.json'));
const { request } = require('@playwright/test');
const base = 'http://127.0.0.1:18100/api/v1';
const results = { label: 'SYNTHETIC AUDIT / mixed-stage pipeline', steps: [] };
const context = await request.newContext();
async function check(label, response) {
  if (response.status() === 429) { console.error('HTTP 429 observed; stopping audit immediately'); process.exit(29); }
  const body = await response.json().catch(() => ({}));
  results.steps.push({ label, status: response.status(), items: body.items?.map(item => ({ id: item.id, stage: item.kanbanColumn, favorite: item.isFavorite })),
    stage: body.kanbanColumn, responseStatus: body.status, error: body.error });
  return body;
}
try {
  const token = (await check('csrf', await context.get(base + '/csrf'))).token;
  const headers = { 'X-CSRF-Token': token, 'X-Requested-With': 'XMLHttpRequest' };
  await check('login', await context.post(base + '/auth/login', { headers,
    data: { email: 'audit-session6-p06@careerops.test', password: 'AuditOnly!23456' } }));
  await check('before', await context.get(base + '/jobs'));
  await check('favorite applied', await context.patch(base + '/kanban/22222222-2222-4222-8222-222222222202',
    { headers, data: { isFavorite: true } }));
  await check('reject invalid stage', await context.patch(base + '/kanban/22222222-2222-4222-8222-222222222203',
    { headers, data: { status: 'favorite' } }));
  await check('clear discovery', await context.delete(base + '/jobs/pipeline', { headers }));
  await check('after', await context.get(base + '/jobs'));
  await check('after search', await context.get(base + '/jobs/search?q=Audit'));
} catch (error) { results.error = String(error); }
finally { await context.dispose();
  writeFileSync(resolve('docs/audit/api-session6-pipeline-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2)); }
