import { request } from '@playwright/test';

const API = 'http://localhost:8100/api/v1';
const headers = { 'X-Requested-With': 'XMLHttpRequest' };
const ctx = await request.newContext();
const login = await ctx.post(`${API}/auth/login`, {
  data: { email: 'test@newcareer.com', password: 'Test@1234' },
  headers,
});
if (!login.ok()) {
  console.log('login failed', login.status(), await login.text());
  await ctx.dispose();
  process.exit(1);
}
const refreshed = await ctx.post(`${API}/auth/refresh`, { data: {}, headers });
const body = await refreshed.json();
const del = await ctx.post(`${API}/account/delete`, {
  data: { password: 'Test@1234' },
  headers: {
    Authorization: `Bearer ${body.token}`,
    'X-Requested-With': 'XMLHttpRequest',
  },
});
console.log('playwright delete', del.status(), await del.text());
const check = await ctx.post(`${API}/auth/onboarding/check-email`, {
  data: { email: 'test@newcareer.com' },
  headers,
});
console.log('check-email after delete', check.status(), await check.text());
await ctx.dispose();
