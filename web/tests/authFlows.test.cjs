const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Exercise form events with isolated state and API mocks; never change real accounts.
function pageHarness(page, service) {
  const state = [];
  let cursor = 0;
  const routes = [];
  const exports = {};
  const source = readFileSync(resolve(__dirname, `../src/pages/${page}.tsx`), 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(output, { exports, require: name => {
    if (name === 'react') return { useState(initial) { const index = cursor++; if (!(index in state)) state[index] = initial; return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value; }]; } };
    if (name === 'react/jsx-runtime') return require(name);
    if (name === 'react-router-dom') return { Link: 'Link', useNavigate: () => route => routes.push(route) };
    if (name === 'lucide-react') return new Proxy({}, { get: (_target, key) => String(key) });
    if (name.endsWith('/AuthLayout')) return { AuthLayout: 'AuthLayout' };
    if (name.endsWith('/AuthPasswordField')) return { AuthPasswordField: 'AuthPasswordField' };
    if (name.endsWith('/authService')) return { authService: service, roleHome: { student: '/student/dashboard', super_admin: '/super-admin/dashboard' } };
    if (name.endsWith('/apiClient')) return { apiErrorMessage: error => error.message };
    throw new Error(`Unexpected dependency: ${name}`);
  } });
  function render() { cursor = 0; return exports[page](); }
  function collect(node) {
    if (Array.isArray(node)) return node.flatMap(child => collect(child));
    if (!node || typeof node !== 'object') return [];
    return [node, ...collect(node.props?.children)];
  }
  const nodes = () => collect(render());
  function find(predicate) { const result = nodes().find(predicate); assert.ok(result, 'Expected control to be rendered'); return result; }
  function field(id, value) { const element = find(node => node.props?.id === id); element.props.onChange(element.type === 'AuthPasswordField' ? value : { target: { value } }); }
  async function submit() { await find(node => node.type === 'form').props.onSubmit({ preventDefault() {} }); }
  return { routes, nodes, find, field, submit };
}

test('sign-in submits manually entered credentials and routes to the user portal', async () => {
  const calls = [];
  const h = pageHarness('LoginPage', { login: async (...args) => { calls.push(args); return { success: true, user: { role: 'student' } }; } });
  h.field('signin-identifier', 'student@example.test');
  h.field('signin-password', 'FixturePassword123!');
  assert.equal(calls.length, 0);
  await h.submit();
  assert.deepEqual(calls[0], ['student@example.test', 'FixturePassword123!', false]);
  assert.equal(h.routes[0], '/student/dashboard');
});

test('2FA keeps the remember-me preference and uses the server challenge token', async () => {
  const calls = [];
  const h = pageHarness('LoginPage', {
    login: async () => ({ success: true, require2FA: true, tempToken: 'challenge-token' }),
    login2FA: async (...args) => { calls.push(args); return { success: true, user: { role: 'super_admin' } }; },
  });
  h.field('signin-identifier', 'admin@example.edu'); h.field('signin-password', 'Secret123!');
  h.find(node => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } });
  await h.submit();
  assert.ok(!h.nodes().some(node => node.props?.id === 'demo-accounts-title'));
  h.field('signin-code', '012345'); await h.submit();
  assert.deepEqual(calls[0], ['challenge-token', '012345', true]);
  assert.equal(h.routes[0], '/super-admin/dashboard');
});

test('sign-in failure displays the API error and allows another attempt', async () => {
  const h = pageHarness('LoginPage', { login: async () => { throw new Error('Invalid credentials.'); } });
  h.field('signin-identifier', 'user@example.edu'); h.field('signin-password', 'WrongPassword');
  await h.submit();
  assert.equal(h.find(node => node.props?.role === 'alert').props.children, 'Invalid credentials.');
  assert.equal(h.find(node => node.type === 'fieldset').props.disabled, false);
  assert.equal(h.routes.length, 0);
});

async function verifyReset(h) {
  h.field('reset-email', 'User@example.edu'); await h.submit();
  h.field('reset-code', '012345'); await h.submit();
}

test('password reset submits the verified token and preserves leading zeroes in codes', async () => {
  const calls = [];
  const h = pageHarness('ForgotPasswordPage', {
    requestPasswordReset: async email => { calls.push(['request', email]); return { success: true }; },
    verifyOTP: async (...args) => { calls.push(['verify', ...args]); return { success: true, resetToken: 'verified-token' }; },
    resetPassword: async (...args) => { calls.push(['reset', ...args]); return { success: true }; },
  });
  await verifyReset(h);
  h.field('reset-password', 'NewPassword123!'); h.field('reset-confirm', 'NewPassword123!'); await h.submit();
  assert.deepEqual(calls, [['request', 'user@example.edu'], ['verify', 'user@example.edu', '012345'], ['reset', 'user@example.edu', 'verified-token', 'NewPassword123!']]);
  assert.ok(h.nodes().some(node => node.type === 'h1' && node.props.children === 'Password updated'));
});

test('a verification response without a reset token cannot open the password form', async () => {
  const h = pageHarness('ForgotPasswordPage', { requestPasswordReset: async () => ({ success: true }), verifyOTP: async () => ({ success: true, message: 'Verified.' }) });
  await verifyReset(h);
  assert.ok(!h.nodes().some(node => node.props?.id === 'reset-password'));
  assert.match(h.find(node => node.props?.role === 'alert').props.children, /could not be completed/);
});

test('mismatched passwords do not call the reset API', async () => {
  let resets = 0;
  const h = pageHarness('ForgotPasswordPage', { requestPasswordReset: async () => ({ success: true }), verifyOTP: async () => ({ success: true, resetToken: 'token' }), resetPassword: async () => { resets++; return { success: true }; } });
  await verifyReset(h);
  h.field('reset-password', 'NewPassword123!'); h.field('reset-confirm', 'DifferentPassword!'); await h.submit();
  assert.equal(resets, 0);
  assert.equal(h.find(node => node.props?.role === 'alert').props.children, 'The new passwords do not match.');
});

test('production login does not display seeded demo credentials', () => {
  const h = pageHarness('LoginPage', {});
  assert.ok(!h.nodes().some(node => node.props?.id === 'demo-accounts-title'));
});
