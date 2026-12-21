const { test, expect } = require('@playwright/test');
const { submitLogin } = require('./login-submit.cjs');
async function login(page, identity) { await page.goto('/login'); await page.getByLabel('Email or username').fill(`${identity}@phase1.example.test`); await page.getByLabel('Password', { exact: true }).fill('Phase1-Only-Test-Password!'); await submitLogin(page); await expect(page).toHaveURL(/\/(lecturer|student|admin|super-admin)\/dashboard$/); }
async function api(page, route, method = 'GET', data) {
  const session = await page.evaluate(() => JSON.parse(sessionStorage.getItem('echo_user_session') || localStorage.getItem('echo_user_session')));
  return page.request.fetch(`http://127.0.0.1:5001/api${route}`, { method, headers: { Authorization: `Bearer ${session.token}` }, ...(data ? { data } : {}) });
}
async function ensurePhase7Teaching(page) {
  const policy = (await (await api(page, '/academic/policy')).json()).data;
  if (!policy.enabled) return; // Standalone Phase 7 fixtures retain the legacy timetable.
  const id = value => value.toString(16).padStart(24, '0');
  const pair = { classId: id(1011), subjectId: id(1021), lecturerId: id(1201) };
  const query = new URLSearchParams({ ...pair, status: 'active', limit: '100' });
  const allocations = (await (await api(page, `/academic/allocations?${query}`)).json()).data;
  const current = Date.parse(policy.now);
  if (!allocations.some(row => Date.parse(row.validFrom) <= current && (!row.validUntil || Date.parse(row.validUntil) > current))) {
    // The earlier revocation test deliberately ended this assignment. Create a
    // new authorized allocation; never revive or erase the revoked history.
    const created = await api(page, '/academic/allocations', 'POST', { ...pair, validFrom: '2026-10-01T00:00:00Z', validUntil: '2026-12-31T23:59:59Z' });
    expect(created.status()).toBe(201);
  }
}

test('committed notice reaches the class inbox, read controls persist and expired links fail safely', async ({ page, browser }, info) => {
  await login(page, 'admin.a'); await ensurePhase7Teaching(page);
  await login(page, 'lecturer1.a');
  const classes = (await (await api(page, '/data/classes')).json()).data;
  const created = await api(page, '/data/announcements', 'POST', { title: 'Phase 7 browser notice', message: 'Synthetic class audience notice', targetRoles: ['student'], targetClassId: classes[0]._id }); expect(created.status()).toBe(201); const notice = (await created.json()).data;
  const delivered = await page.request.post('http://127.0.0.1:5001/__fixture/communications-delivery', { headers: { 'X-Fixture-Owner': process.env.TEST_DB_TOKEN } }); expect(delivered.ok()).toBe(true);
  const context = await browser.newContext();
  try {
    const student = await context.newPage(); await login(student, 'student1.a'); await student.goto('/student/notifications');
    const article = student.getByRole('article').filter({ hasText: 'New announcement' }); await expect(article).toHaveCount(1); await expect(article).toContainText('Unread');
    await article.getByRole('button', { name: 'Mark read', exact: true }).click(); await expect(article.getByRole('button', { name: 'Mark unread', exact: true })).toBeVisible(); await student.reload(); await expect(article.getByRole('button', { name: 'Mark unread', exact: true })).toBeVisible();
    await article.getByRole('button', { name: 'Mark unread', exact: true }).click(); await expect(article).toContainText('Unread');
    await article.getByRole('button', { name: 'Open item', exact: true }).click(); await expect(student).toHaveURL('/student/announcements'); await expect(student.getByRole('main')).toContainText('Phase 7 browser notice');
    const result = await api(page, `/data/announcements/${notice._id}`, 'PATCH', { expiresAt: new Date(Date.now() - 1000).toISOString(), publishedAt: '2020-01-01T00:00:00Z' }); expect(result.ok()).toBe(true);
    await student.goto('/student/notifications'); await article.getByRole('button', { name: 'Open item', exact: true }).click(); await expect(student.getByRole('alert')).toContainText('no longer available'); await expect(student).toHaveURL('/student/notifications');
    await student.getByRole('button', { name: 'Refresh notifications', exact: true }).click(); await expect(student.getByRole('alert')).toHaveCount(0);
    await student.screenshot({ path: info.outputPath('phase7-notifications-desktop.png'), fullPage: true, animations: 'disabled' });
  } finally { await context.close(); }
});

test('320px inbox supports keyboard read controls without page overflow', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await login(page, 'student1.a'); await page.goto('/student/notifications'); const article = page.getByRole('article').filter({ hasText: 'Fixture notification' }); await expect(article).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  const mark = article.getByRole('button', { name: 'Mark read', exact: true }); await mark.focus(); await page.keyboard.press('Enter'); await expect(article.getByRole('button', { name: 'Mark unread', exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('phase7-notifications-320.png'), fullPage: true, animations: 'disabled' });
});

test('notification errors recover and platform audit stays connected to its permitted API', async ({ page }) => {
  await login(page, 'admin.a'); await page.goto('/admin/notifications'); await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
  await page.route('**/api/data/notifications?*', route => route.abort('connectionrefused')); await page.getByRole('button', { name: 'Refresh notifications', exact: true }).click(); await expect(page.getByRole('alert')).toBeVisible();
  await page.unroute('**/api/data/notifications?*'); await page.getByRole('button', { name: 'Refresh notifications', exact: true }).click(); await expect(page.getByRole('alert')).toHaveCount(0);
  await login(page, 'super'); await page.goto('/super-admin/notifications'); await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
  const response = page.waitForResponse(response => response.url().includes('/api/security/audit') && response.status() === 200); await page.goto('/super-admin/audit-logs'); await response; await expect(page.getByRole('heading', { name: 'Administrative audit' })).toBeVisible();
});

async function fixture(page, name, data = {}) {
  const result = await page.request.post(`http://127.0.0.1:5001/__fixture/${name}`, { headers: { 'X-Fixture-Owner': process.env.TEST_DB_TOKEN }, data }); expect(result.ok()).toBe(true); return result;
}
async function choose(page, label, option) { await page.getByRole('combobox', { name: label, exact: true }).click(); await page.getByRole('option', { name: option }).click(); }

test('anonymous feedback is moderated and publishes only one final lecturer aggregate after five responses', async ({ page, browser }, info) => {
  test.setTimeout(150000);
  await fixture(page, 'phase7-cohort'); await fixture(page, 'academic-clock', { now: '2026-10-31T12:00:00Z' });
  await login(page, 'admin.a'); await ensurePhase7Teaching(page); await page.goto('/admin/feedback');
  await choose(page, 'Subject', /^Subject 1/); await choose(page, 'Lecturer', /^Test Lecturer 1/);
  await page.getByLabel(/^Teaching period label/).fill('Phase 7 browser fixed period');
  await page.getByLabel(/^Academic year/).fill('2026/2027');
  await page.getByLabel(/^Opens at/).fill('2026-10-30T00:00'); await page.getByLabel(/^Closes at/).fill('2026-11-01T00:00');
  await page.getByRole('button', { name: 'Create feedback period', exact: true }).click(); await expect(page.getByRole('alert').filter({ hasText: 'Fixed feedback period created' })).toBeVisible();
  const period = (await (await api(page, '/feedback/periods')).json()).data.find(row => row.label === 'Phase 7 browser fixed period'); expect(period).toBeTruthy();
  const context = await browser.newContext();
  try {
    const student = await context.newPage(); await login(student, 'student1.a'); await student.goto('/student/anonymous-feedback');
    await student.getByRole('button', { name: 'Give anonymous feedback', exact: true }).click(); await student.getByLabel('Comments (optional, moderators only)', { exact: true }).fill('PRIVATE browser anonymous comment');
    const submit = student.getByRole('button', { name: 'Submit anonymous response', exact: true }); await submit.focus(); await student.keyboard.press('Enter'); await expect(student.getByRole('alert').filter({ hasText: 'Your anonymous response was submitted' })).toBeVisible();
    await student.reload(); await expect(student.getByText('Response submitted', { exact: true })).toBeVisible();
    for (const identity of ['student2.a', 'feedback5.a', 'feedback6.a', 'feedback7.a']) {
      const loginResult = await page.request.post('http://127.0.0.1:5001/api/auth/login', { data: { identifier: `${identity}@phase1.example.test`, password: 'Phase1-Only-Test-Password!' } }); expect(loginResult.ok()).toBe(true); const token = (await loginResult.json()).user.token;
      const response = await page.request.post(`http://127.0.0.1:5001/api/feedback/periods/${period._id}/responses`, { headers: { Authorization: `Bearer ${token}` }, data: { rating: 5, teachingQuality: 5, communication: 5, comments: 'Synthetic browser cohort' } }); expect(response.status()).toBe(201);
    }
    await page.getByRole('button', { name: 'Moderate period', exact: true }).click();
    for (let remaining = 5; remaining > 0; remaining--) { await expect(page.getByRole('button', { name: 'Approve response', exact: true })).toHaveCount(remaining); await page.getByRole('button', { name: 'Approve response', exact: true }).first().click(); }
    await expect(page.getByRole('button', { name: 'Approve response', exact: true })).toHaveCount(0);
    await fixture(page, 'academic-clock', { now: '2026-11-01T01:00:00Z' });
    await page.clock.setFixedTime(new Date('2026-11-01T01:00:00Z')); await page.reload(); await page.getByRole('button', { name: 'Moderate period', exact: true }).click();
    await page.getByRole('button', { name: 'Finalize closed period', exact: true }).click(); await expect(page.getByRole('alert').filter({ hasText: 'Period finalized' })).toBeVisible();
    await login(student, 'lecturer1.a'); await student.goto('/lecturer/feedback'); await student.getByRole('button', { name: 'View final ratings', exact: true }).click();
    await expect(student.getByText('Final ratings from five or more approved responses', { exact: true })).toBeVisible(); await expect(student.getByText('Overall: 5 / 5', { exact: true })).toBeVisible(); await expect(student.getByRole('main')).not.toContainText('PRIVATE browser anonymous comment');
    expect((await api(student, `/feedback/periods/${period._id}/aggregate?classId=0000000000000000000003f3`)).status()).toBe(400);
    await student.screenshot({ path: info.outputPath('phase7-feedback-desktop.png'), fullPage: true, animations: 'disabled' });
    await student.setViewportSize({ width: 320, height: 900 }); await student.emulateMedia({ reducedMotion: 'reduce' }); await expect.poll(() => student.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await student.evaluate(() => window.scrollTo(0, 0));
    await student.screenshot({ path: info.outputPath('phase7-feedback-320.png'), fullPage: true, animations: 'disabled' });
  } finally { await context.close(); await fixture(page, 'academic-clock', { now: new Date().toISOString() }); }
});

test('student case, evidence, private handler notes, shared updates and grant revocation survive browser navigation', async ({ page, browser }, info) => {
  test.setTimeout(150000);
  await login(page, 'student1.a'); await page.goto('/student/harassment'); await page.getByRole('button', { name: 'Report a concern', exact: true }).click();
  await page.getByLabel(/^Subject/).fill('Phase 7 browser private concern'); await page.getByLabel(/^Describe your concern/).fill('Synthetic private concern from the browser.');
  await page.getByLabel('Choose private file', { exact: true }).setInputFiles({ name: 'phase7-browser-evidence.txt', mimeType: 'text/plain', buffer: Buffer.from('Synthetic browser safeguarding evidence.\n') });
  await expect(page.getByRole('status').filter({ hasText: 'is ready.' })).toBeVisible(); await page.getByRole('button', { name: 'Save private report', exact: true }).click(); await expect(page.getByRole('alert').filter({ hasText: 'Your private report was saved.' })).toBeVisible();
  const row = (await (await api(page, '/data/harassment-reports')).json()).data.find(record => record.subject === 'Phase 7 browser private concern'); expect(row.fileIds).toHaveLength(1);
  const context = await browser.newContext();
  try {
    const admin = await context.newPage(); await login(admin, 'admin.a'); await admin.goto('/admin/harassment'); await expect(admin.getByRole('alert').filter({ hasText: 'designated-handler grant' })).toBeVisible(); await expect(admin.getByText('Phase 7 browser private concern', { exact: true })).toHaveCount(0);
    const operator = await context.newPage(); await login(operator, 'super'); const grantPath = '/security/case-handlers/' + (1050).toString(16).padStart(24, '0'); expect((await api(operator, grantPath, 'PATCH', { active: true })).ok()).toBe(true);
    await admin.getByRole('button', { name: 'Refresh reports', exact: true }).click(); await expect(admin.getByRole('alert').filter({ hasText: 'designated-handler grant' })).toHaveCount(0);
    await admin.locator('main .MuiPaper-root').filter({ has: admin.getByRole('heading', { name: 'Phase 7 browser private concern', exact: true }) }).getByRole('button', { name: 'Open report', exact: true }).click();
    await admin.getByRole('button', { name: 'Save case status', exact: true }).click(); await expect(admin.getByText('Status: under review', { exact: true })).toBeVisible();
    await admin.getByLabel('Update text', { exact: true }).fill('SECRET handler-only browser note'); await admin.getByRole('button', { name: 'Save internal note', exact: true }).click(); await expect(admin.getByText('SECRET handler-only browser note', { exact: true })).toBeVisible();
    await admin.getByLabel('Update text', { exact: true }).fill('PRIVATE shared browser update'); await admin.getByRole('button', { name: 'Share update with student', exact: true }).click(); await expect(admin.getByText('PRIVATE shared browser update', { exact: true })).toBeVisible();
    await page.reload(); await page.locator('main .MuiPaper-root').filter({ has: page.getByRole('heading', { name: 'Phase 7 browser private concern', exact: true }) }).getByRole('button', { name: 'Open report', exact: true }).click(); await expect(page.getByText('PRIVATE shared browser update', { exact: true })).toBeVisible(); await expect(page.getByRole('main')).not.toContainText('SECRET handler-only browser note');
    await expect(page.getByRole('button', { name: 'Download phase7-browser-evidence.txt', exact: true })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath('phase7-case-student-desktop.png'), fullPage: true, animations: 'disabled' });
    await admin.setViewportSize({ width: 320, height: 900 }); await admin.emulateMedia({ reducedMotion: 'reduce' }); await expect.poll(() => admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await admin.evaluate(() => window.scrollTo(0, 0));
    await admin.screenshot({ path: info.outputPath('phase7-case-handler-320.png'), fullPage: true, animations: 'disabled' });
    expect((await api(operator, grantPath, 'PATCH', { active: false })).ok()).toBe(true); await admin.getByRole('button', { name: 'Refresh reports', exact: true }).click(); await expect(admin.getByRole('alert').filter({ hasText: 'designated-handler grant' })).toBeVisible(); await expect(admin.getByRole('main')).not.toContainText('SECRET handler-only browser note'); await expect(admin.getByLabel('Update text', { exact: true })).toHaveCount(0);
    expect((await api(admin, `/files/${row.fileIds[0]}/content`)).status()).toBe(403); expect((await api(page, `/files/${row.fileIds[0]}/content`)).status()).toBe(200);
    await fixture(page, 'communications-delivery'); await page.goto('/student/notifications'); await expect(page.getByRole('main')).toContainText('Case update available'); await expect(page.getByRole('main')).not.toContainText('PRIVATE shared browser update');
  } finally { await context.close(); }
});
