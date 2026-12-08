import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const require = createRequire(resolve('frontend/package.json'));
const { request } = require('@playwright/test');
const ctx = await request.newContext();
const paths = ['/jobs', '/jobs/recommended', '/kanban/columns', '/workspaces', '/auto-apply/history', '/profile'];
const result = { label: 'SYNTHETIC AUDIT / signed-out API checks', responses: [] };
try {
  for (const path of paths) {
    const r = await ctx.get('http://localhost:18100/api/v1' + path);
    if (r.status() === 429) { console.error('HTTP 429 observed; stopping audit immediately'); process.exit(29); }
    result.responses.push({ path, status: r.status() });
  }
} finally {
  await ctx.dispose();
  writeFileSync(resolve('docs/audit/api-unauthorized-results.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
}
