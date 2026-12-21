const { test, expect } = require('@playwright/test');
const { submitLogin } = require('./login-submit.cjs');
async function login(page, identity, portal) {
  await page.goto('/login');
  await page.getByLabel('Email or username').fill(`${identity}@phase1.example.test`);
  await page.getByLabel('Password', { exact: true }).fill('Phase1-Only-Test-Password!');
  await submitLogin(page); await expect(page).toHaveURL(`/${portal}/dashboard`);
}
async function noOverflow(page) { await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true); }
for (const [identity, portal] of [['super', 'super-admin'], ['admin.a', 'admin'], ['lecturer1.a', 'lecturer'], ['student1.a', 'student']]) {
  test(`${portal} persisted deep links, responsive navigation and keyboard focus`, async ({ page }, info) => {
    test.setTimeout(150000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await login(page, identity, portal);
    if (portal === 'admin') {
      const session = await page.evaluate(() => JSON.parse(sessionStorage.getItem('echo_user_session') || localStorage.getItem('echo_user_session')));
      const response = await page.request.get('http://127.0.0.1:5001/api/data/summary?resources=students,lecturers,classes', { headers: { Authorization: `Bearer ${session.token}` } });
      expect(response.ok()).toBe(true); const summaries = (await response.json()).data;
      for (const resource of ['students', 'lecturers', 'classes']) await expect(page.locator(`.ua-dashboard-kpis a[href="/admin/${resource}"] strong`)).toHaveText(String(summaries[resource].total));
    }
    await page.goto(`/${portal}/notifications`); await page.reload();
    await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 1000 }); await noOverflow(page);
      if (width <= 800) {
        const open = page.getByRole('button', { name: 'Open navigation', exact: true });
        await expect(page.getByRole('navigation', { name: /navigation$/ })).toHaveCount(0);
        await open.focus(); await page.keyboard.press('Enter');
        const panel = page.getByRole('complementary', { name: /navigation panel$/ });
        await expect(panel).toBeVisible();
        const first = panel.getByRole('button', { name: 'Close navigation', exact: true });
        await first.focus(); await page.keyboard.press('Shift+Tab');
        await expect.poll(() => panel.evaluate(node => node.contains(document.activeElement))).toBe(true);
        await page.keyboard.press('Escape'); await expect(panel).toHaveCount(0); await expect(open).toBeFocused();
        await open.click(); await first.click(); await expect(open).toBeFocused();
        await open.click(); await panel.getByRole('link', { name: 'Dashboard', exact: true }).click();
        await expect(panel).toHaveCount(0);
        await expect(page).toHaveURL(`/${portal}/dashboard`);
        await page.goto(`/${portal}/notifications`); await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
      } else {
        await expect(page.getByRole('navigation', { name: /navigation$/ })).toHaveCount(1);
        await page.getByRole('link', { name: 'Skip to content', exact: true }).focus(); await page.keyboard.press('Enter');
        await expect(page.getByRole('main')).toBeFocused();
      }
      await page.screenshot({ path: info.outputPath(`${portal}-${width}.png`), fullPage: true, animations: 'disabled' });
    }
    // 320 CSS px exercises reflow equivalent to 400% zoom on a 1280px viewport.
    await page.setViewportSize({ width: 320, height: 900 }); await noOverflow(page);
    expect(errors).toEqual([]);
  });
}

test('public claims, FAQ keyboard controls and real links work at narrow widths', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your university');
  await expect(page.locator('body')).not.toContainText(/AI-driven|biometric|Get Started Free|99.98%|Google Play Store|iOS App Store/);
  const details = page.locator('details').first(); await details.locator('summary').focus(); await page.keyboard.press('Enter'); await expect(details).toHaveAttribute('open', '');
  const portals = page.getByRole('group', { name: 'Explore portals' });
  const university = portals.getByRole('button', { name: 'University administration', exact: true });
  await expect(university).toHaveAttribute('aria-pressed', 'false');
  await university.press('Enter');
  await expect(university).toHaveAttribute('aria-pressed', 'true');
  await expect(portals.getByRole('button', { name: 'Student portal', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('heading', { name: 'University administration', exact: true })).toBeVisible();
  for (const width of [320, 390, 768, 1440]) { await page.setViewportSize({ width, height: 1000 }); await noOverflow(page); await page.screenshot({ path: info.outputPath(`landing-${width}.png`), fullPage: true, animations: 'disabled' }); }
  const invalid = await page.locator('a[href^="#"]').evaluateAll(links => links.filter(link => !document.getElementById(link.hash.slice(1))).map(link => link.hash)); expect(invalid).toEqual([]);
});

test('service status retries offline failures and returns to a recovered portal', async ({ page }) => {
  await login(page, 'student1.a', 'student');
  await page.route('**/api/status', route => route.abort('connectionrefused'));
  await page.goto('/maintenance'); await expect(page.getByRole('alert')).toContainText('could not be verified'); await expect(page.getByText('Unverified', { exact: true })).toHaveCount(2);
  await page.unroute('**/api/status'); await page.getByRole('button', { name: 'Check again', exact: true }).click();
  await expect(page.getByText('Connected', { exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Return to your portal', exact: true }).click(); await expect(page).toHaveURL('/student/dashboard');
});

test('offline account verification retries and expired credentials clear protected views', async ({ page }) => {
  await login(page, 'student1.a', 'student');
  await page.route('**/api/auth/me', route => route.abort('connectionrefused'));
  await page.reload(); await expect(page.getByRole('heading', { name: 'Service temporarily unavailable' })).toBeVisible();
  await expect(page.locator('#academic-content')).toHaveCount(0);
  await page.unroute('**/api/auth/me'); await page.getByRole('button', { name: 'Retry', exact: true }).click(); await expect(page.locator('#academic-content h1')).toBeVisible();
  await page.route('**/api/auth/me', route => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Session expired.' }) }));
  await page.reload(); await expect(page).toHaveURL(/\/login\?session=expired/); expect(await page.evaluate(() => localStorage.getItem('echo_user_session') || sessionStorage.getItem('echo_user_session'))).toBeNull(); await expect(page.locator('#academic-content')).toHaveCount(0);
});

test('unsaved form dismissal and refresh require a deliberate discard', async ({ page }) => {
  await login(page, 'admin.a', 'admin'); await page.goto('/admin/faculties');
  await page.getByRole('button', { name: 'Add faculty', exact: true }).click();
  const dialog = page.getByRole('dialog'); await dialog.getByLabel(/^Name/).fill('Unsaved Phase 8 faculty');
  page.once('dialog', prompt => { expect(prompt.type()).toBe('confirm'); return prompt.dismiss(); });
  await page.keyboard.press('Escape'); await expect(dialog).toBeVisible(); await expect(dialog.getByLabel(/^Name/)).toHaveValue('Unsaved Phase 8 faculty');
  page.once('dialog', prompt => prompt.dismiss()); await dialog.getByRole('button', { name: 'Cancel', exact: true }).click(); await expect(dialog).toBeVisible();
  page.once('dialog', prompt => prompt.accept()); await dialog.getByRole('button', { name: 'Cancel', exact: true }).click(); await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Add faculty', exact: true }).click(); await expect(dialog.getByLabel(/^Name/)).toHaveValue('');
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0);
});
