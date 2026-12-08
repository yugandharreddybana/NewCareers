// Fictional account on isolated H2; stop immediately on HTTP 429.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
const require = createRequire(resolve('frontend/package.json'));
const { request } = require('@playwright/test');
const base = 'http://127.0.0.1:18100/api/v1';
const results = { label: 'SYNTHETIC AUDIT / isolated H2 authenticated API', steps: [] };
const context = await request.newContext();
async function record(path, response) {
  if (response.status() === 429) { console.error('HTTP 429 observed; stopping audit immediately'); process.exit(29); }
  const body = (await response.text()).slice(0, 250);
  results.steps.push({ path, status: response.status(), excerpt: path === '/csrf' ? '[redacted]' : body });
  return body;
}
try {
  const csrf = await context.get(base + '/csrf');
  const csrfBody = await record('/csrf', csrf);
  const token = JSON.parse(csrfBody).token;
  const login = await context.post(base + '/auth/login', {
    data: { email: 'audit-session6-p06@careerops.test', password: 'AuditOnly!23456', rememberMe: false },
    headers: { 'X-CSRF-Token': token, 'X-Requested-With': 'XMLHttpRequest' },
  });
  await record('/auth/login', login);
  for (const path of ['/auth/me', '/jobs', '/watchlists', '/kanban/columns', '/auto-apply/history', '/workspaces']) {
    const response = await context.get(base + path);
    await record(path, response);
  }
} catch (error) { results.error = String(error); }
finally {
  await context.dispose();
  writeFileSync(resolve('docs/audit/api-session6-auth-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
}

