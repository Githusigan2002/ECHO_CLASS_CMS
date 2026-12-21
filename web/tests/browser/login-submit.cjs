const { setTimeout: delay } = require('node:timers/promises');

// The combined suite shares one loopback IP and can legitimately hit the real
// production login limiter. Respect its bounded Retry-After; never disable it.
async function submitLogin(page) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const pending = page.waitForResponse(response => new URL(response.url()).pathname === '/api/auth/login' && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    const response = await pending;
    if (response.status() !== 429) return;
    const seconds = Number(await response.headerValue('retry-after'));
    if (attempt || !Number.isInteger(seconds) || seconds < 1 || seconds > 60) throw new Error('Unexpected login throttling response.');
    await delay(seconds * 1000 + 100);
  }
}
module.exports = { submitLogin };
