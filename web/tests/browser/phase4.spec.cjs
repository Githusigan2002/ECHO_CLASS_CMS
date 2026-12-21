const { test, expect } = require('@playwright/test');
const { submitLogin } = require('./login-submit.cjs');
const api = 'http://127.0.0.1:5001/api';
const password = 'Phase1-Only-Test-Password!';
async function login(page, identifier) {
  await page.goto('/login'); await page.getByLabel('Email or username').fill(identifier); await page.getByLabel('Password', { exact: true }).fill(password);
  await submitLogin(page); await expect(page).toHaveURL(/\/(admin|lecturer|student)\/dashboard$/);
}
async function clock(page, now) {
  const response = await page.request.post('http://127.0.0.1:5001/__fixture/academic-clock', { headers: { 'X-Fixture-Owner': process.env.TEST_DB_TOKEN }, data: { now } });
  expect(response.status()).toBe(200);
}
const session = page => page.evaluate(() => JSON.parse(localStorage.getItem('echo_user_session') || sessionStorage.getItem('echo_user_session')));
async function choose(page, label, name) { await page.getByRole('combobox', { name: label, exact: true }).click(); await page.getByRole('option', { name, exact: true }).click(); }

test('university administrator reviews current teaching, enables sessions and creates a dated weekly booking', async ({ page }) => {
  await clock(page, '2026-11-02T07:00:00Z');
  await login(page, 'admin.a@phase1.example.test'); await page.goto('/admin/timetable');
  await page.getByLabel('Institution timezone', { exact: true }).fill('Asia/Colombo');
  await page.getByRole('button', { name: 'Review current teaching', exact: true }).click();
  await expect(page.locator('main')).toContainText('2 distinct teaching allocations');
  await page.getByRole('button', { name: 'Confirm and enable session attendance', exact: true }).click();
  await expect(page.locator('main')).toContainText('Session attendance is available.');
  await page.getByRole('button', { name: 'Teaching allocations', exact: true }).click(); await expect(page.locator('tbody tr')).toHaveCount(2);
  await page.getByRole('button', { name: 'Weekly timetable', exact: true }).click();
  await page.getByRole('button', { name: 'Add weekly booking', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await choose(page, 'Teaching allocation', 'Section 1 / Subject 1 / LEC1');
  await choose(page, 'Weekday', 'Tuesday');
  await dialog.getByLabel(/Start time/).fill('14:00'); await dialog.getByLabel(/End time/).fill('15:00');
  await dialog.getByLabel('Room', { exact: true }).fill('Browser Room');
  await dialog.getByLabel(/First date/).fill('2026-11-03'); await dialog.getByLabel(/Last date/).fill('2026-11-03');
  await dialog.getByRole('button', { name: 'Save weekly booking', exact: true }).click(); await expect(dialog).toHaveCount(0);
  await expect(page.locator('tbody')).toContainText('Browser Room');
  const stored = await session(page);
  const denied = await page.request.get(`${api}/academic/allocations`, { headers: { Authorization: `Bearer ${stored.token}` } }); expect(denied.status()).toBe(200);
});

test('lecturer materializes a weekly session, confirms it held, and saves every roster member atomically', async ({ page }) => {
  await login(page, 'lecturer1.a@phase1.example.test'); await page.goto('/lecturer/attendance');
  await page.getByRole('button', { name: 'Schedule teaching session', exact: true }).click();
  await choose(page, 'Booking source', 'Reviewed weekly booking');
  await choose(page, 'Weekly booking', 'Section 1 / Subject 1 / Tuesday 14:00-15:00');
  const editor = page.getByRole('dialog'); await editor.getByLabel(/Session date/).fill('2026-11-03');
  await editor.getByRole('button', { name: 'Save teaching session', exact: true }).click(); await expect(editor).toHaveCount(0);
  await expect(page.locator('tbody tr')).toHaveCount(1); await expect(page.getByRole('button', { name: 'Confirm held', exact: true })).toBeDisabled();
  await clock(page, '2026-11-03T10:00:00Z'); await page.reload();
  await page.getByRole('button', { name: 'Confirm held', exact: true }).click();
  await page.getByRole('dialog').getByLabel(/Reason/).fill('The scheduled lesson was delivered.');
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm held', exact: true }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open roster', exact: true }).click();
  const roster = page.getByRole('dialog'); await expect(roster).toContainText('Same Student 1');
  await roster.getByRole('button', { name: 'Mark all present', exact: true }).click();
  await roster.getByRole('button', { name: 'Save complete roster', exact: true }).click();
  await expect(page.locator('main')).toContainText('The complete roster was saved.');
  await roster.getByRole('button', { name: 'View attendance history', exact: true }).click();
  await expect(roster).toContainText('Initial lecturer roster submission.');
});

test('student sees only own attendance/history and a denominator based on held sessions', async ({ page }) => {
  await login(page, 'student1.a@phase1.example.test'); await page.goto('/student/attendance');
  await expect(page.locator('main')).toContainText('100.0%'); await expect(page.locator('main')).toContainText('Denominator: 1 held sessions');
  await page.getByRole('button', { name: 'My attendance', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Same Student 1'); await expect(dialog).not.toContainText('Same Student 2');
  await expect(dialog.getByRole('button', { name: 'Save complete roster', exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'View attendance history', exact: true }).click(); await expect(dialog).toContainText('Initial lecturer roster submission.');
  const stored = await session(page);
  const denied = await page.request.post(`${api}/academic/sessions`, { headers: { Authorization: `Bearer ${stored.token}` }, data: {} }); expect(denied.status()).toBe(403);
  await dialog.getByRole('button', { name: 'Close roster', exact: true }).click();
  await page.getByRole('link', { name: 'View legacy attendance', exact: true }).click(); await expect(page.locator('main h1')).toHaveText('Legacy attendance'); await expect(page.locator('tbody tr')).toHaveCount(1);
});

test('closed lecturer rosters are read-only and an administrator correction records actor/reason/history', async ({ page, browser }) => {
  await clock(page, '2026-11-04T11:00:00Z');
  await login(page, 'lecturer1.a@phase1.example.test'); await page.goto('/lecturer/attendance');
  await page.getByRole('button', { name: 'Open roster', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('This roster is read-only.'); await expect(page.getByRole('button', { name: 'Save complete roster', exact: true })).toHaveCount(0);
  const context = await browser.newContext();
  try {
    const admin = await context.newPage(); await login(admin, 'admin.a@phase1.example.test'); await admin.goto('/admin/attendance');
    await admin.getByRole('button', { name: 'Open roster', exact: true }).click();
    await choose(admin, 'Attendance for STU1', 'excused');
    await admin.getByRole('dialog').getByLabel(/Correction reason/).fill('Approved documented absence.');
    await admin.getByRole('button', { name: 'Save complete roster', exact: true }).click(); await expect(admin.locator('main')).toContainText('The complete roster was saved.');
    await admin.getByRole('button', { name: 'View attendance history', exact: true }).click(); await expect(admin.getByRole('dialog')).toContainText('Approved documented absence.'); await expect(admin.getByRole('dialog')).toContainText('Tenant Administrator');
  } finally { await context.close(); }
});

test('explicit allocation revocation retains historical attendance and current rosters cannot leak to peers', async ({ page }, testInfo) => {
  await login(page, 'admin.a@phase1.example.test'); await page.goto('/admin/timetable?view=allocations');
  const row = page.locator('tbody tr').filter({ hasText: 'LEC1' });
  await row.getByRole('button', { name: 'Revoke allocation', exact: true }).click();
  await page.getByRole('dialog').getByLabel(/Reason/).fill('Teaching allocation ended after handover.');
  await page.getByRole('button', { name: 'Confirm revocation', exact: true }).click(); await expect(page.getByRole('dialog')).toHaveCount(0); await expect(row).toContainText('revoked');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await login(page, 'lecturer1.a@phase1.example.test'); await page.goto('/lecturer/attendance');
  await page.getByRole('button', { name: 'Open roster', exact: true }).click(); await expect(page.getByRole('dialog')).toContainText('This roster is read-only.');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('phase4-historical-roster-small-screen.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Close roster', exact: true }).click();
  await page.goto('/lecturer/classes'); await expect(page.locator('main')).toContainText('No active teaching allocations.');
});

test('teaching and session dialogs support keyboard focus, Escape, reduced motion and a small viewport', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, 'admin.a@phase1.example.test');
  for (const [route, button, title] of [
    ['/admin/timetable', 'Add weekly booking', 'Add weekly booking'],
    ['/admin/attendance', 'Schedule teaching session', 'Schedule teaching session'],
  ]) {
    await page.goto(route);
    const label = page.locator('.MuiInputLabel-root').filter({ hasText: route.endsWith('timetable') ? /^Marking window for newly held sessions$/ : /^Session status$/ });
    await expect(label).toBeVisible();
    await expect.poll(() => label.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    if (route.endsWith('attendance')) await expect(page.getByRole('combobox', { name: 'Session status', exact: true })).toHaveText('All sessions');
    await page.screenshot({ path: testInfo.outputPath(`phase4-${route.endsWith('timetable') ? 'timetable' : 'attendance'}-labels-small-screen.png`), fullPage: true, animations: 'disabled' });
    const trigger = page.getByRole('button', { name: button, exact: true });
    await trigger.focus(); await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: title, exact: true });
    await expect(dialog).toBeVisible();
    for (const key of ['Tab', 'Shift+Tab']) for (let index = 0; index < 14; index++) {
      await page.keyboard.press(key);
      await expect.poll(() => dialog.evaluate(node => node.contains(document.activeElement))).toBe(true);
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`phase4-${route.endsWith('timetable') ? 'weekly' : 'session'}-keyboard-small-screen.png`), fullPage: true, animations: 'disabled' });
    await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  }
});
