const { test, expect } = require('@playwright/test');
const { submitLogin } = require('./login-submit.cjs');
async function login(page, identity) { await page.goto('/login'); await page.getByLabel('Email or username').fill(`${identity}@phase1.example.test`); await page.getByLabel('Password', { exact: true }).fill('Phase1-Only-Test-Password!'); await submitLogin(page); await expect(page).toHaveURL(/\/(lecturer|student|admin)\/dashboard$/); }
async function api(page, route) { const session = await page.evaluate(() => JSON.parse(sessionStorage.getItem('echo_user_session') || localStorage.getItem('echo_user_session'))); return page.request.get('http://127.0.0.1:5001/api' + route, { headers: { Authorization: `Bearer ${session.token}` } }); }
async function saveAssessment(page, name) { const button = page.getByRole('button', { name, exact: true }); await button.click(); await expect(button).toHaveCount(0); }
async function choose(page, label, option) { await page.getByRole('combobox', { name: new RegExp(`^${label}`) }).click(); await page.getByRole('option', { name: new RegExp(option) }).click(); }
async function createTask(page, resource, title) {
  await page.goto(`/lecturer/${resource}`); const add = page.getByRole('button', { name: resource === 'assignments' ? 'Add assignment' : 'Add practical exercise', exact: true }); await expect(add).toBeEnabled(); await add.click();
  const dialog = page.getByRole('dialog'); await dialog.getByLabel(/^Title/).fill(title); await choose(page, 'Class', '^Section 2'); await choose(page, 'Subject', '^Subject 2'); await dialog.getByLabel(/^Due date/).fill('2099-01-01T12:00'); await dialog.getByLabel(/^Total marks/).fill('40'); await dialog.getByRole('button', { name: 'Create record', exact: true }).click(); await expect(dialog).toHaveCount(0);
  const row = page.locator('tbody tr').filter({ hasText: title }); await expect(row).toContainText('draft'); return row;
}

test('lecturer publishes, student uploads, lecturer drafts/releases/corrects and student sees only released assignment results', async ({ page, browser }, testInfo) => {
  await login(page, 'lecturer2.a'); const title = 'Phase 6 browser assignment';
  const row = await createTask(page, 'assignments', title);
  const context = await browser.newContext();
  try {
    const student = await context.newPage(); await login(student, 'files.a'); await student.goto('/student/assignments'); await expect(student.locator('tbody tr').filter({ hasText: title })).toHaveCount(0);
    await row.getByRole('button', { name: 'Publish task', exact: true }).click(); await page.getByRole('button', { name: 'Confirm coursework state', exact: true }).click(); await expect(row).toContainText('published');
    await student.reload(); await student.locator('tbody tr').filter({ hasText: title }).getByRole('button', { name: 'Submit work', exact: true }).click();
    await student.getByLabel('Choose private file').setInputFiles({ name: 'phase6-browser-work.txt', mimeType: 'text/plain', buffer: Buffer.from('Synthetic Phase 6 browser coursework.\n') }); await expect(student.getByRole('status').filter({ hasText: 'is ready.' })).toBeVisible();
    await student.getByRole('dialog').getByRole('button', { name: 'Submit', exact: true }).click(); await expect(student).toHaveURL('/student/assignment-submissions'); await student.reload(); await expect(student.locator('tbody')).toContainText(title);
    await row.getByRole('button', { name: 'Assessment queue', exact: true }).click(); await page.getByRole('button', { name: 'Assess submission', exact: true }).click();
    await page.getByLabel(/^Assessment marks/).fill('0'); await page.getByLabel('Assessment feedback', { exact: true }).fill('Private initial draft'); await saveAssessment(page, 'Save assessment draft');
    const own = await api(student, '/data/assignment-submissions'); const ownRow = (await own.json()).data.find(item => item.assignmentId?.title === title); expect(ownRow.marks).toBeUndefined(); expect(ownRow.draftAssessment).toBeUndefined(); expect(ownRow.submissionLocked).toBe(true);
    await student.reload(); await expect(student.locator('tbody tr').filter({ hasText: title }).getByRole('button', { name: 'Replace work', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Assess submission', exact: true }).click(); await saveAssessment(page, 'Release saved result');
    await student.reload(); const released = (await (await api(student, '/data/assignment-submissions')).json()).data.find(item => item.assignmentId?.title === title); expect(released.marks).toBe(0); expect(released.status).toBe('graded'); expect(released.feedback).toBe('Private initial draft');
    await page.getByRole('button', { name: 'Assess submission', exact: true }).click(); await page.getByLabel(/^Assessment marks/).fill('25'); await page.getByLabel('Correction or oversight reason').fill('Rechecked synthetic browser coursework'); await saveAssessment(page, 'Save assessment draft');
    expect((await (await api(student, `/data/assignment-submissions/${released._id}`)).json()).data.marks).toBe(0);
    await page.getByRole('button', { name: 'Assess submission', exact: true }).click(); await saveAssessment(page, 'Release saved result');
    await student.reload(); expect((await (await api(student, `/data/assignment-submissions/${released._id}`)).json()).data.marks).toBe(25);
    await page.screenshot({ path: testInfo.outputPath('phase6-assessment-queue-desktop.png'), fullPage: true, animations: 'disabled' });
    await page.setViewportSize({ width: 390, height: 844 }); await page.emulateMedia({ reducedMotion: 'reduce' }); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('phase6-assessment-queue-small-screen.png'), fullPage: true, animations: 'disabled' });
  } finally { await context.close(); }
});

test('practical text can be replaced before assessment and closed tasks reject new work', async ({ page, browser }) => {
  await login(page, 'lecturer2.a'); const title = 'Phase 6 browser practical'; const row = await createTask(page, 'practicals', title);
  await row.getByRole('button', { name: 'Publish task', exact: true }).click(); await page.getByRole('button', { name: 'Confirm coursework state', exact: true }).click(); await expect(row).toContainText('published');
  const context = await browser.newContext();
  try {
    const student = await context.newPage(); await login(student, 'files.a'); await student.goto('/student/practicals'); await student.locator('tbody tr').filter({ hasText: title }).getByRole('button', { name: 'Submit work', exact: true }).click(); await student.getByLabel('Submission text', { exact: true }).fill('Initial practical response'); await student.getByRole('dialog').getByRole('button', { name: 'Submit', exact: true }).click(); await expect(student).toHaveURL('/student/practical-submissions');
    await student.locator('tbody tr').filter({ hasText: title }).getByRole('button', { name: 'Replace work', exact: true }).click(); await student.getByLabel('Submission text', { exact: true }).fill('Replaced practical response'); await student.getByRole('button', { name: 'Save changes', exact: true }).click(); await expect(student.getByRole('dialog')).toHaveCount(0); await student.reload();
    const own = (await (await api(student, '/data/practical-submissions')).json()).data.filter(item => item.practicalExerciseId?.title === title); expect(own).toHaveLength(1); expect(own[0].submissionText).toBe('Replaced practical response');
    await row.getByRole('button', { name: 'Close submissions', exact: true }).click(); await page.getByRole('button', { name: 'Confirm coursework state', exact: true }).click(); await expect(row).toContainText('closed');
    await student.goto('/student/practicals'); await expect(student.locator('tbody tr').filter({ hasText: title }).getByRole('button', { name: 'Submit work', exact: true })).toHaveCount(0);
  } finally { await context.close(); }
});

test('separate subject grades release explicitly and reports export the full authorized result set', async ({ page, browser }, testInfo) => {
  await login(page, 'lecturer2.a'); await page.goto('/lecturer/grades'); const add = page.getByRole('button', { name: 'Add grade', exact: true }); await expect(add).toBeEnabled(); await add.click();
  await choose(page, 'Student', 'File Fixture'); await choose(page, 'Subject', '^Subject 2'); await page.getByLabel('Marks', { exact: true }).fill('76'); await page.getByLabel('Letter grade', { exact: true }).fill('Manual grade'); await page.getByRole('button', { name: 'Create record', exact: true }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  const context = await browser.newContext();
  try {
    const student = await context.newPage(); await login(student, 'files.a'); await student.goto('/student/grades'); await expect(student.locator('main')).toContainText('No records found');
    const grade = page.locator('tbody tr').filter({ hasText: 'PHASE5-FILE-STUDENT' }); await grade.getByRole('button', { name: 'Assess', exact: true }).click(); await saveAssessment(page, 'Release saved result');
    await student.reload(); await expect(student.locator('tbody')).toContainText('76');
    await page.goto('/lecturer/reports'); await expect(page.locator('main')).toContainText('matching rows'); const pending = page.waitForEvent('download'); await page.getByRole('button', { name: 'Download all matching rows as CSV', exact: true }).click(); const file = await pending; expect(file.suggestedFilename()).toBe('academic-grades.csv');
    const chunks = []; for await (const chunk of await file.createReadStream()) chunks.push(chunk); const csv = Buffer.concat(chunks).toString(); expect(csv).toContain('PHASE5-FILE-STUDENT'); expect(csv).not.toContain('draftAssessment');
    await page.screenshot({ path: testInfo.outputPath('phase6-reports-desktop.png'), fullPage: true, animations: 'disabled' });
    await page.setViewportSize({ width: 390, height: 844 }); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.evaluate(() => window.scrollTo(0, 0)); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true); await page.screenshot({ path: testInfo.outputPath('phase6-reports-small-screen.png'), fullPage: true, animations: 'disabled' });
  } finally { await context.close(); }
});

test('report errors recover and keyboard assessment review preserves focus and blocks unsaved release', async ({ page }, testInfo) => {
  await login(page, 'lecturer2.a'); await page.goto('/lecturer/reports'); await expect(page.locator('main')).toContainText('matching rows');
  await page.route('**/api/coursework/reports/grades?*', route => route.abort('connectionrefused')); await page.getByRole('button', { name: 'Refresh reports', exact: true }).click(); await expect(page.locator('main [role="alert"]')).toBeVisible();
  await page.unroute('**/api/coursework/reports/grades?*'); await page.getByRole('button', { name: 'Refresh reports', exact: true }).click(); await expect(page.locator('main [role="alert"]')).toHaveCount(0); await expect(page.locator('main')).toContainText('matching rows');
  await page.goto('/lecturer/grades'); const row = page.locator('tbody tr').filter({ hasText: 'PHASE5-FILE-STUDENT' }); const opener = row.getByRole('button', { name: 'Assess', exact: true });
  await expect(opener).toBeEnabled(); await opener.focus(); await page.keyboard.press('Enter');
  await page.getByLabel('Correction or oversight reason').fill('Keyboard accessibility review draft'); await saveAssessment(page, 'Save assessment draft');
  await opener.focus(); await page.keyboard.press('Enter'); const marks = page.getByRole('spinbutton', { name: 'Assessment marks' });
  for (let step = 0; step < 20 && !await marks.evaluate(el => el === document.activeElement); step++) await page.keyboard.press('Tab');
  await expect(marks).toBeFocused(); await marks.fill('77'); await expect(page.getByRole('button', { name: 'Release saved result', exact: true })).toBeDisabled(); await expect(page.getByRole('status').filter({ hasText: 'Save your changed assessment' })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' }); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true); await page.screenshot({ path: testInfo.outputPath('phase6-assessment-keyboard-320.png'), fullPage: true, animations: 'disabled' });
  await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0); await expect(opener).toBeFocused();
});
