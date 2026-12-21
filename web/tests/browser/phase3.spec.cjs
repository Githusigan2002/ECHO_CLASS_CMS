const { test, expect } = require('@playwright/test');
const { submitLogin } = require('./login-submit.cjs');
const api = 'http://127.0.0.1:5001/api';
const password = 'Phase1-Only-Test-Password!';
async function login(page, email, pass = password) {
  await page.goto('/login'); await page.getByLabel('Email or username').fill(email); await page.getByLabel('Password', { exact: true }).fill(pass);
  await submitLogin(page); await expect(page).toHaveURL(/\/(super-admin|admin|student|lecturer)\/dashboard$/); await expect(page.locator('main h1')).toBeVisible();
}
const session = page => page.evaluate(() => JSON.parse(localStorage.getItem('echo_user_session') || sessionStorage.getItem('echo_user_session')));

test('university onboarding guides assignment, preserves incomplete progress, and the new owner can sign in', async ({ page, browser }) => {
  await login(page, 'super@phase1.example.test');
  await page.goto('/super-admin/universities/register');
  await page.getByLabel('University name', { exact: true }).fill('Phase 3 browser institution');
  await page.getByLabel('Institution code', { exact: true }).fill('P3-BROWSER');
  await page.getByLabel('Contact email', { exact: true }).fill('office.browser@phase3.example.test');
  await page.getByRole('button', { name: 'Register university', exact: true }).click();
  await expect(page.locator('main')).toContainText('Onboarding is incomplete');
  await page.reload(); await expect(page.locator('main')).toContainText('0 administrator(s) assigned');
  await page.getByRole('link', { name: 'Assign university administrator', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/First name/).fill('Browser'); await dialog.getByLabel(/Last name/).fill('Owner');
  await dialog.getByLabel(/Email/).fill('owner.browser@phase3.example.test');
  await dialog.getByLabel(/Initial password/).fill('Phase3-Browser-Initial!');
  await expect(dialog.getByRole('combobox', { name: 'University', exact: true })).toHaveValue('Phase 3 browser institution (P3-BROWSER)');
  await dialog.getByRole('button', { name: 'Save account', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Initial sign-in credentials');
  await page.getByRole('button', { name: 'Clear credentials', exact: true }).click();
  const platform = await session(page);
  const search = await page.request.get(`${api}/data/universities?search=P3-BROWSER`, { headers: { Authorization: `Bearer ${platform.token}` } });
  const university = (await search.json()).data[0];
  await page.goto(`/super-admin/universities/${university._id}`);
  await expect(page.locator('main')).toContainText('1 administrator(s) assigned; 1 active');
  await page.getByRole('button', { name: 'Approve registration', exact: true }).click();
  await expect(page.locator('main')).toContainText('Ready for administrator sign-in.');
  const context = await browser.newContext();
  try { const owner = await context.newPage(); await login(owner, 'owner.browser@phase3.example.test', 'Phase3-Browser-Initial!'); await expect(owner).toHaveURL('/admin/dashboard'); }
  finally { await context.close(); }
});

test('academic directories request bounded pages, persist deep-link filters, and search beyond record 100', async ({ page }) => {
  await login(page, 'admin.a@phase1.example.test');
  const requests = []; page.on('request', request => { if (request.url().includes('/api/data/faculties')) requests.push(new URL(request.url())); });
  await page.goto('/admin/faculties?search=Paged%20faculty&page=13&sort=name');
  await expect(page.locator('tbody tr')).toHaveCount(7);
  await expect(page.locator('main')).toContainText('Page 13 of 13');
  await page.reload(); await expect(page.locator('main')).toContainText('Page 13 of 13');
  await page.getByRole('textbox', { name: 'Search Faculties', exact: true }).fill('Paged faculty 126');
  await expect(page.locator('tbody tr')).toHaveCount(1); await expect(page.locator('tbody')).toContainText('Paged faculty 126');
  expect(new URL(page.url()).searchParams.get('page')).toBeNull();
  expect(requests.every(url => url.searchParams.get('limit') === '10')).toBe(true);
  expect(requests.some(url => url.searchParams.get('page') === '13')).toBe(true);
});

test('editing resolves saved parents outside the choices page and rejects a referenced parent change', async ({ page }) => {
  await login(page, 'admin.a@phase1.example.test');
  await page.goto('/admin/departments?search=Paged%20selected');
  await page.locator('tbody tr').getByRole('button', { name: 'Edit', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox', { name: 'Faculty', exact: true })).toHaveValue('Paged faculty 126 (PAGE-126)');
  await dialog.getByRole('button', { name: 'Save changes', exact: true }).click(); await expect(dialog).toHaveCount(0);
  await page.goto('/admin/departments?search=Software');
  await page.locator('tbody tr').getByRole('button', { name: 'Edit', exact: true }).click();
  const faculty = page.getByRole('dialog').getByRole('combobox', { name: 'Faculty', exact: true });
  await faculty.fill('Paged faculty 126'); await page.getByRole('option', { name: 'Paged faculty 126 (PAGE-126)', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('referenced');
});

test('people pages search server-side beyond 100 and direct profile links work independently of directory pages', async ({ page }) => {
  await login(page, 'admin.a@phase1.example.test');
  await page.goto('/admin/students?search=paged-126%40phase3');
  await expect(page.locator('tbody tr')).toHaveCount(1); await expect(page.locator('tbody')).toContainText('paged-126@phase3.example.test');
  await page.locator('tbody tr').getByRole('button', { name: 'Details', exact: true }).click();
  await expect(page.locator('main')).toContainText('paged-126@phase3.example.test');
  await page.goto('/admin/students/0000000000000000000005dd?page=900');
  await expect(page.locator('main')).toContainText('student1.a@phase1.example.test');
});

test('student provisioning uses dependent searches, displays initial credentials, and signs in as the new account', async ({ page, browser }) => {
  await login(page, 'admin.a@phase1.example.test');
  await page.goto('/admin/students/add');
  await page.getByLabel(/First name/).fill('New'); await page.getByLabel(/Last name/).fill('Learner');
  await page.getByLabel(/Email/).fill('browser.student@phase3.example.test');
  await page.getByLabel(/Initial password/).fill('Phase3-Browser-Initial!');
  await page.getByLabel(/Student ID/).fill('P3-BROWSER-STUDENT');
  for (const [label, search, option] of [['Department', 'Software', 'Software (SE)'], ['Programme', 'Software Engineering', 'Software Engineering (BENG)'], ['Batch', '2026 Intake', '2026 Intake'], ['Class', 'Section 1', 'Section 1']]) {
    await page.getByRole('combobox', { name: label, exact: true }).fill(search);
    await page.getByRole('option', { name: option, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Create record', exact: true }).click();
  await expect(page.locator('main')).toContainText('Account created. Share these initial credentials privately');
  await expect(page.locator('main')).toContainText('Phase3-Browser-Initial!');
  const context = await browser.newContext();
  try { const learner = await context.newPage(); await login(learner, 'browser.student@phase3.example.test', 'Phase3-Browser-Initial!'); await expect(learner).toHaveURL('/student/dashboard'); }
  finally { await context.close(); }
  await page.getByRole('button', { name: 'Clear credentials', exact: true }).click(); await expect(page.locator('main')).not.toContainText('Phase3-Browser-Initial!');
});
