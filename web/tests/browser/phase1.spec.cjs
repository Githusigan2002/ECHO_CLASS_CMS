const { test, expect } = require('@playwright/test');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const backendRequire = createRequire(resolve(__dirname, '../../../backend/package.json'));
const password = 'Phase1-Only-Test-Password!';
const roles = [
  { role: 'super_admin', prefix: 'super-admin', email: 'super@phase1.example.test', identity: 'Platform Operator' },
  { role: 'university_admin', prefix: 'admin', email: 'admin.a@phase1.example.test', identity: 'Phase 1 University A' },
  { role: 'lecturer', prefix: 'lecturer', email: 'lecturer1.a@phase1.example.test', identity: 'Test Lecturer 1' },
  { role: 'student', prefix: 'student', email: 'student1.a@phase1.example.test', identity: 'Same Student 1' },
];

async function enterCredentials(page, email, pass = password) {
  await page.getByLabel('Email or username').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(pass);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
async function login(page, account) {
  await page.goto('/login');
  await enterCredentials(page, account.email);
  await expect(page).toHaveURL(`/${account.prefix}/dashboard`);
  await expect(page.locator('main h1')).toBeVisible();
  await savedDataReady(page);
}
async function savedDataReady(page) {
  await expect(page.locator('main').getByRole('button', { name: /refresh/i }).first()).toBeEnabled();
  await expect(page.locator('main [role="alert"]')).toHaveCount(0);
}
async function noHorizontalOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
}

for (const account of roles) {
  test(`${account.role}: real login, identity, refresh, security and responsive navigation`, async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await login(page, account);
    await expect(page.locator('header').getByText(account.identity, { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.locator('main h1')).toBeVisible();
    await savedDataReady(page);
    await expect(page.locator('header').getByText(account.identity, { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`${account.role}-desktop.png`), fullPage: true, animations: 'disabled' });
    await page.goto(`/${account.prefix}/settings`);
    const enable = page.getByRole('button', { name: account.prefix === 'super-admin' ? 'Enable 2FA Now' : 'Enable 2FA', exact: true });
    await expect(enable).toBeEnabled();
    if (account.prefix !== 'super-admin') {
      await expect(page.getByRole('heading', { name: 'Security & 2FA' })).toBeVisible();
      await expect(page.getByText('Two-factor authentication is disabled.')).toBeVisible();
    }
    await page.reload();
    await expect(enable).toBeEnabled();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/${account.prefix}/dashboard`);
    await expect(page.locator('main h1')).toBeVisible();
    if (account.prefix !== 'super-admin') {
      const menu = page.getByRole('button', { name: 'Open navigation', exact: true });
      await menu.click();
      await expect(page.getByRole('complementary', { name: /navigation panel$/ })).toBeVisible();
      await page.getByRole('navigation').getByRole('link', { name: account.prefix === 'admin' ? 'Timetable' : 'My timetable', exact: true }).click();
      await expect(page).toHaveURL(`/${account.prefix}/timetable`);
      await expect(page.locator('main h1')).toHaveText(/timetable/i);
      await savedDataReady(page);
      await expect(menu).toHaveAttribute('aria-expanded', 'false');
      const bell = page.getByRole('link', { name: 'Notifications', exact: true });
      await bell.focus();
      await expect(bell).toBeFocused();
      await bell.press('Enter');
      await expect(page).toHaveURL(`/${account.prefix}/notifications`);
      await expect(page.locator('main h1')).toHaveText('Notifications');
      await savedDataReady(page);
    } else {
      await expect(page.getByRole('button', { name: 'My profile', exact: true })).toBeVisible();
      await savedDataReady(page);
    }
    await noHorizontalOverflow(page);
    await page.screenshot({ path: testInfo.outputPath(`${account.role}-small-screen.png`), fullPage: true, animations: 'disabled' });
    expect(errors).toEqual([]);
  });
}

test('student deep link, wrong-role redirect, own grades and retained refresh state', async ({ page }) => {
  await page.goto('/student/grades');
  await expect(page).toHaveURL('/login');
  await enterCredentials(page, roles[3].email);
  await expect(page).toHaveURL('/student/dashboard');
  await page.goto('/student/grades');
  await expect(page.locator('main h1')).toHaveText('Grades');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody')).toContainText('75');
  await page.reload();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.goto('/admin/students');
  await expect(page).toHaveURL('/student/dashboard');
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Students', exact: true })).toHaveCount(0);
});

for (const account of [
  { label: 'wrong password', email: roles[3].email, pass: 'incorrect-password' },
  { label: 'inactive user', email: 'inactive.a@phase1.example.test', pass: password },
  { label: 'suspended tenant', email: 'admin.suspended@phase1.example.test', pass: password },
]) {
  test(`login failure: ${account.label} retains login and stores no full session`, async ({ page }) => {
    await page.goto('/login');
    await enterCredentials(page, account.email, account.pass);
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL('/login');
    expect(await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter(key => key.startsWith('echo')))).toEqual([]);
  });
}

test('student sees actual empty work and recovers from an unavailable grade API', async ({ page }) => {
  await login(page, { email: 'student3.a@phase1.example.test', prefix: 'student' });
  await page.goto('/student/assignments');
  await expect(page.locator('main h1')).toHaveText('Assignments');
  await expect(page.locator('main')).toContainText(/no .*found|no records|nothing/i);
  await page.route('**/api/data/grades*', route => route.abort('connectionrefused'));
  await page.goto('/student/grades');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.unroute('**/api/data/grades*');
  await page.reload();
  await expect(page.locator('tbody tr')).toHaveCount(1);
});

test('2FA UI enables an authenticator and requires verification before a full session', async ({ page }) => {
  const account = { email: 'student4.a@phase1.example.test', prefix: 'student' };
  await login(page, account);
  await page.goto('/student/settings');
  await page.getByRole('button', { name: 'Enable 2FA', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Set up two-factor authentication' })).toBeVisible();
  const secret = await dialog.getByLabel('Manual setup key').inputValue();
  const { generateSync } = backendRequire('otplib');
  await dialog.getByLabel('Authenticator code').fill(generateSync({ secret }));
  await dialog.getByRole('button', { name: 'Verify and enable' }).click();
  await expect(dialog.getByRole('heading', { name: 'Save your recovery codes' })).toBeVisible();
  await dialog.getByRole('button', { name: 'I have saved my recovery codes' }).click();
  await expect(page.getByText('Two-factor authentication is enabled.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL('/login');
  const challengeResponse = page.waitForResponse(response => response.url().endsWith('/api/auth/login') && response.request().method() === 'POST');
  await enterCredentials(page, account.email);
  const challenge = await (await challengeResponse).json();
  await expect(page.getByRole('heading', { name: 'Verify your sign-in' })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('echo_user_session') || localStorage.getItem('echo_user_session'))).toBeNull();
  // The challenge token alone cannot authorize protected data.
  const denied = await page.request.get('http://127.0.0.1:5001/api/data/grades', { headers: { Authorization: `Bearer ${challenge.tempToken}` } });
  expect(denied.status()).toBe(401);
  await page.getByLabel('Verification code').fill(generateSync({ secret }));
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page).toHaveURL('/student/dashboard');
  await page.goto('/student/settings');
  await expect(page.getByText('Two-factor authentication is enabled.')).toBeVisible();
});
