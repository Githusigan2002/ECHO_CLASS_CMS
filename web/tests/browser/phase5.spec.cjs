const { test, expect } = require('@playwright/test');
const { submitLogin } = require('./login-submit.cjs');
const { createHash } = require('node:crypto');
const content = Buffer.from('Phase 5 browser coursework fixture.\n');
async function login(page, identifier) {
  await page.goto('/login'); await page.getByLabel('Email or username').fill(`${identifier}@phase1.example.test`); await page.getByLabel('Password', { exact: true }).fill('Phase1-Only-Test-Password!');
  await submitLogin(page); await expect(page).toHaveURL(/\/(admin|lecturer|student)\/dashboard$/);
}
async function upload(page, name, buffer = content) {
  await page.getByLabel('Choose private file', { exact: true }).setInputFiles({ name, mimeType: 'text/plain', buffer });
  await expect(page.getByRole('status').filter({ hasText: 'is ready. Save this form to attach it.' })).toBeVisible();
}
async function downloaded(page, name) {
  const pending = page.waitForEvent('download'); await page.getByRole('button', { name: `Download ${name}`, exact: true }).first().click();
  const file = await pending, chunks = [], stream = await file.createReadStream(); for await (const chunk of stream) chunks.push(chunk);
  expect(file.suggestedFilename()).toBe(name); expect(createHash('sha256').update(Buffer.concat(chunks)).digest('hex')).toBe(createHash('sha256').update(content).digest('hex'));
}

test('student uploads, attaches, refreshes and downloads real private assignment bytes without editing a URL', async ({ page, browser }) => {
  // Phase 4 deliberately revokes lecturer1. Use the still-assigned class-2
  // lecturer and an eligible task; never weaken revoked-allocation denial.
  const context = await browser.newContext();
  try {
    const teacher = await context.newPage(); await login(teacher, 'lecturer2.a');
    const session = await teacher.evaluate(() => JSON.parse(sessionStorage.getItem('echo_user_session') || localStorage.getItem('echo_user_session')));
    const headers = { Authorization: `Bearer ${session.token}` }, oid = value => value.toString(16).padStart(24, '0');
    const created = await teacher.request.post('http://127.0.0.1:5001/api/data/assignments', { headers, data: { title: 'Published file fixture assignment', classId: oid(1012), subjectId: oid(1022), totalMarks: 100, dueDate: '2099-01-01T00:00:00Z' } }); expect(created.status()).toBe(201);
    const task = (await created.json()).data;
    const published = await teacher.request.patch(`http://127.0.0.1:5001/api/data/assignments/${task._id}`, { headers, data: { status: 'published', expectedVersion: task.version } }); expect(published.status()).toBe(200);
  } finally { await context.close(); }
  await login(page, 'files.a'); await page.goto('/student/assignments');
  await page.locator('tbody tr').filter({ hasText: 'Published file fixture assignment' }).getByRole('button', { name: 'Submit work', exact: true }).click();
  const dialog = page.getByRole('dialog'); await expect(dialog.getByLabel(/file URL/i)).toHaveCount(0);
  await upload(page, 'browser-assignment.txt');
  await dialog.getByRole('button', { name: 'Submit', exact: true }).click(); await expect(page).toHaveURL('/student/assignment-submissions');
  await expect(page.getByRole('button', { name: 'Download browser-assignment.txt', exact: true })).toBeVisible();
  await page.reload(); await downloaded(page, 'browser-assignment.txt');
  const session = await page.evaluate(() => JSON.parse(sessionStorage.getItem('echo_user_session') || localStorage.getItem('echo_user_session')));
  const list = await page.request.get('http://127.0.0.1:5001/api/data/assignment-submissions', { headers: { Authorization: `Bearer ${session.token}` } });
  const rows = (await list.json()).data; expect(rows).toHaveLength(1); expect(rows[0].fileIds).toHaveLength(1); expect(rows[0].fileUrl).toBeUndefined();
});

test('lecturer publishes a private learning file and the assigned student downloads it', async ({ page, browser }) => {
  await login(page, 'lecturer2.a'); await page.goto('/lecturer/resources'); await page.getByRole('button', { name: 'Add learning resource', exact: true }).click();
  const dialog = page.getByRole('dialog'); await dialog.getByLabel(/^Title/).fill('Phase 5 private lesson');
  for (const [label, option] of [['Class', 'Section 2'], ['Subject', 'Subject 2']]) { await dialog.getByRole('combobox', { name: new RegExp(`^${label}`) }).click(); await page.getByRole('option', { name: new RegExp(`^${option}`) }).click(); }
  await upload(page, 'browser-lesson.txt'); await dialog.getByRole('button', { name: 'Create record', exact: true }).click(); await expect(dialog).toHaveCount(0);
  await expect(page.locator('tbody')).toContainText('Phase 5 private lesson');
  const context = await browser.newContext();
  try { const student = await context.newPage(); await login(student, 'files.a'); await student.goto('/student/resources'); await downloaded(student, 'browser-lesson.txt'); }
  finally { await context.close(); }
});

test('failed upload retries the original intent and form cancellation cannot lose submitted work', async ({ page }) => {
  await login(page, 'files.a'); await page.goto('/student/assignment-submissions'); await page.getByRole('button', { name: 'Replace work', exact: true }).click();
  let intercepted = false;
  await page.route('**/api/files/*/content', async route => { if (route.request().method() === 'PUT' && !intercepted) { intercepted = true; await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Synthetic temporary upload failure.' }) }); } else await route.continue(); });
  await page.getByLabel('Choose private file').setInputFiles({ name: 'browser-retry.txt', mimeType: 'text/plain', buffer: content });
  await expect(page.getByRole('alert')).toContainText('Synthetic temporary upload failure.');
  await page.getByRole('button', { name: 'Retry upload', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'is ready.' })).toBeVisible();
  page.once('dialog', prompt => { expect(prompt.type()).toBe('confirm'); return prompt.accept(); });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click(); await page.reload(); await downloaded(page, 'browser-assignment.txt');
  await page.getByRole('button', { name: 'Replace work', exact: true }).click(); await page.getByLabel('Choose private file').setInputFiles({ name: 'not-allowed.html', mimeType: 'text/html', buffer: Buffer.from('<html>invalid</html>') });
  await expect(page.getByRole('alert')).toContainText('Allowed files are'); await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Download browser-assignment.txt', exact: true })).toBeVisible();
});

test('private evidence upload works at a small viewport and an ordinary administrator cannot retrieve it', async ({ page, browser }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await login(page, 'files.a'); await page.goto('/student/harassment'); await page.getByRole('button', { name: 'Report a concern', exact: true }).click();
  const dialog = page.getByRole('dialog'); await dialog.getByLabel(/^Subject/).fill('Phase 5 synthetic evidence'); await dialog.getByLabel(/^Describe your concern/).fill('Synthetic report for private upload verification only.');
  await upload(page, 'browser-evidence.txt');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('phase5-evidence-upload-small-screen.png'), fullPage: true, animations: 'disabled' });
  await dialog.getByRole('button', { name: 'Save private report', exact: true }).click(); await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Phase 5 synthetic evidence', exact: true }).last()).toBeVisible();
  await downloaded(page, 'browser-evidence.txt');
  const session = await page.evaluate(() => JSON.parse(sessionStorage.getItem('echo_user_session') || localStorage.getItem('echo_user_session')));
  const reports = await page.request.get('http://127.0.0.1:5001/api/data/harassment-reports', { headers: { Authorization: `Bearer ${session.token}` } });
  const id = (await reports.json()).data.find(row => row.subject === 'Phase 5 synthetic evidence').fileIds[0];
  const context = await browser.newContext();
  try {
    const admin = await context.newPage(); await login(admin, 'admin.a'); const stored = await admin.evaluate(() => JSON.parse(sessionStorage.getItem('echo_user_session') || localStorage.getItem('echo_user_session')));
    const denied = await admin.request.get(`http://127.0.0.1:5001/api/files/${id}/content`, { headers: { Authorization: `Bearer ${stored.token}` } }); expect(denied.status()).toBe(403);
  } finally { await context.close(); }
});

test('private file dialog supports keyboard actions and long filenames at narrow and desktop widths', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await login(page, 'files.a');
  await page.goto('/student/harassment');
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const opener = page.getByRole('button', { name: 'Report a concern', exact: true });
    await expect(opener).toBeEnabled(); await opener.focus(); await expect(opener).toBeFocused(); await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog'); await expect(dialog).toBeVisible();
    const chooser = dialog.getByLabel('Choose private file', { exact: true });
    // Traverse the actual dialog tab order, including the native file chooser.
    for (let step = 0; step < 30 && !await chooser.evaluate(el => el === document.activeElement); step++) await page.keyboard.press('Tab');
    await expect(chooser).toBeFocused();
    await upload(page, `${'coursework'.repeat(14)}-${width}.txt`);
    await expect.poll(() => dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await expect.poll(() => dialog.getByRole('region', { name: 'Private file attachments' }).evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const remove = dialog.getByRole('button', { name: 'Remove file selection', exact: true });
    for (let step = 0; step < 30 && !await remove.evaluate(el => el === document.activeElement); step++) await page.keyboard.press('Tab');
    await expect(remove).toBeFocused();
    await page.screenshot({ path: testInfo.outputPath(`phase5-keyboard-${width}.png`), fullPage: true, animations: 'disabled' });
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('status')).toContainText('File selection removed.');
    await page.keyboard.press('Tab'); await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
    await page.keyboard.press('Tab'); await expect(dialog.getByRole('button', { name: 'Save private report', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect.poll(() => dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(opener).toBeFocused();
  }
});
