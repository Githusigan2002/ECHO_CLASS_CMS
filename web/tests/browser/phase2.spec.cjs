const { test, expect } = require('@playwright/test');
const api = 'http://127.0.0.1:5001/api';
const password = 'Phase1-Only-Test-Password!';
async function login(page, email, pass = password) {
  await page.goto('/login'); await page.getByLabel('Email or username').fill(email); await page.getByLabel('Password', { exact: true }).fill(pass);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const prefix = email.startsWith('super@') ? 'super-admin' : email.startsWith('admin.') ? 'admin' : 'student';
  await expect(page).toHaveURL(`/${prefix}/dashboard`); await expect(page.locator('main h1')).toBeVisible();
}
const session = page => page.evaluate(() => JSON.parse(localStorage.getItem('echo_user_session') || sessionStorage.getItem('echo_user_session')));

test('stored role tampering is refreshed from the server before protected content renders', async ({ page }) => {
  await login(page, 'student1.a@phase1.example.test');
  await page.evaluate(() => { const key = 'echo_user_session', user = JSON.parse(sessionStorage.getItem(key)); user.role = 'super_admin'; user.name = 'Forged operator'; sessionStorage.setItem(key, JSON.stringify(user)); });
  await page.goto('/super-admin/dashboard'); await expect(page).toHaveURL('/student/dashboard');
  expect((await session(page)).role).toBe('student'); await expect(page.locator('header')).not.toContainText('Forged operator');
  await page.route('**/api/auth/me', route => route.abort('connectionrefused'));
  await page.reload(); await expect(page.getByRole('heading', { name: 'Service temporarily unavailable' })).toBeVisible();
  await expect(page.locator('#academic-content')).toHaveCount(0);
  await page.unroute('**/api/auth/me'); await page.getByRole('button', { name: 'Retry', exact: true }).click(); await expect(page.locator('#academic-content h1')).toBeVisible();
});

test('web sign-out revokes the saved token and preserves unrelated browser storage', async ({ page }) => {
  await login(page, 'student1.a@phase1.example.test'); const before = await session(page);
  await page.evaluate(() => { localStorage.setItem('unrelated-preference', 'retain'); sessionStorage.setItem('unrelated-draft', 'retain'); });
  await page.getByRole('button', { name: 'Sign out', exact: true }).click(); await expect(page).toHaveURL('/login');
  expect((await page.request.get(`${api}/auth/me`, { headers: { Authorization: `Bearer ${before.token}` } })).status()).toBe(401);
  expect(await page.evaluate(() => [localStorage.getItem('unrelated-preference'), sessionStorage.getItem('unrelated-draft')])).toEqual(['retain', 'retain']);
});

test('platform grant UI controls handler access and records redacted audit events', async ({ page, browser }) => {
  await login(page, 'super@phase1.example.test'); const platform = await session(page);
  await page.goto('/super-admin/administrators');
  const row = page.locator('tbody tr').filter({ hasText: 'admin.a@phase1.example.test' });
  await row.getByRole('button', { name: 'Grant case access', exact: true }).click(); await expect(row.getByRole('button', { name: 'Revoke case access', exact: true })).toBeEnabled();
  const context = await browser.newContext(); const handler = await context.newPage();
  try {
    const caseRequests = []; handler.on('request', request => { if (request.url().includes('/api/data/harassment-reports')) caseRequests.push(request.url()); });
    await login(handler, 'admin.a@phase1.example.test'); await expect(handler.locator('main')).toContainText('Open assigned case access'); expect(caseRequests).toHaveLength(0);
    await handler.goto('/admin/harassment'); await expect(handler.getByRole('button', { name: 'Open report', exact: true })).toHaveCount(1);
    await page.goto('/super-admin/audit-logs'); await expect(page.locator('main')).toContainText('case handler granted');
    const denied = await page.request.get(`${api}/data/harassment-reports`, { headers: { Authorization: `Bearer ${platform.token}` } }); expect(denied.status()).toBe(403);
    await page.goto('/super-admin/administrators'); await row.getByRole('button', { name: 'Revoke case access', exact: true }).click(); await expect(row.getByRole('button', { name: 'Grant case access', exact: true })).toBeEnabled();
    await handler.reload(); await expect(handler.getByRole('alert').filter({ hasText: 'designated-handler grant' })).toBeVisible();
  } finally { await context.close(); }
});

test('password recovery uses the real local SMTP inbox and invalidates an earlier session', async ({ page }) => {
  const email = 'student3.a@phase1.example.test'; await login(page, email); const before = await session(page);
  await page.goto('/forgot-password'); await page.getByLabel('Email address', { exact: true }).fill(email); await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Check your email', exact: true })).toBeVisible();
  const received = await page.request.get(`http://127.0.0.1:5001/__fixture/inbox?recipient=${encodeURIComponent(email)}`, { headers: { 'X-Fixture-Owner': process.env.TEST_DB_TOKEN } });
  expect(received.status()).toBe(200); const { code } = await received.json(); expect(code).toMatch(/^\d{6}$/);
  await page.getByLabel('Verification code', { exact: true }).fill(code); await page.getByRole('button', { name: 'Verify code', exact: true }).click();
  await page.getByLabel('New password', { exact: true }).fill('Phase2-Browser-Password!'); await page.getByLabel('Confirm new password', { exact: true }).fill('Phase2-Browser-Password!');
  await page.getByRole('button', { name: 'Update password', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Password updated', exact: true })).toBeVisible();
  expect((await page.request.get(`${api}/auth/me`, { headers: { Authorization: `Bearer ${before.token}` } })).status()).toBe(401);
  await login(page, email, 'Phase2-Browser-Password!'); await expect(page).toHaveURL('/student/dashboard');
});

test('maintenance page reads minimal public status and displays observed health', async ({ page }) => {
  const response = await page.request.post(`${api}/auth/login`, { data: { identifier: 'super@phase1.example.test', password } }); const platform = (await response.json()).user;
  const headers = { Authorization: `Bearer ${platform.token}` };
  try {
    expect((await page.request.post(`${api}/admin/toggle-maintenance`, { headers, data: { isMaintenanceMode: true, maintenanceMessage: 'Synthetic scheduled service window' } })).status()).toBe(200);
    const configReads = []; page.on('request', request => { if (request.url().endsWith('/api/admin/system-config')) configReads.push(request.url()); });
    await page.goto('/maintenance'); await expect(page.getByText('Synthetic scheduled service window', { exact: true })).toBeVisible(); await expect(page.getByText('Connected', { exact: true })).toBeVisible(); expect(configReads).toHaveLength(0);
    await page.evaluate(() => localStorage.setItem('unrelated-preference', 'retain'));
    await page.getByRole('button', { name: 'Return to login', exact: true }).click(); await expect(page).toHaveURL('/login'); expect(await page.evaluate(() => localStorage.getItem('unrelated-preference'))).toBe('retain');
  } finally { await page.request.post(`${api}/admin/toggle-maintenance`, { headers, data: { isMaintenanceMode: false } }); }
});
