const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function client(session) {
  const storage = new Map(session ? [['echo_user_session', JSON.stringify(session)]] : []);
  const redirects = [];
  const store = { getItem: key => storage.get(key) || null, removeItem: key => storage.delete(key) };
  let rejectResponse;
  const axios = { create: () => ({ interceptors: { request: { use() {} }, response: { use(_success, failure) { rejectResponse = failure; } } } }), isAxiosError: () => false };
  const source = fs.readFileSync(path.resolve(__dirname, '../src/services/apiClient.ts'), 'utf8').replace('import.meta.env.VITE_API_URL', "'http://fixture/api'");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  vm.runInNewContext(output, { exports: {}, require: name => { assert.equal(name, 'axios'); return axios; }, localStorage: store, sessionStorage: store, window: { location: { pathname: '/student/dashboard', assign: url => redirects.push(url) } } });
  return { storage, redirects, rejectResponse };
}
const failure = (token, status = 401) => ({ config: { headers: { Authorization: `Bearer ${token}` } }, response: { status, data: { maintenance: status === 503 } } });
test('late authorization errors preserve a replacement account and its navigation', async () => {
  const state = client({ role: 'university_admin', token: 'new-session' });
  for (const status of [401, 503]) await assert.rejects(state.rejectResponse(failure('old-session', status)));
  assert.equal(JSON.parse(state.storage.get('echo_user_session')).token, 'new-session'); assert.deepEqual(state.redirects, []);
});
test('late responses after intentional sign-out do not turn login into session-expired navigation', async () => {
  const state = client(null); await assert.rejects(state.rejectResponse(failure('signed-out-session')));
  assert.equal(state.storage.size, 0); assert.deepEqual(state.redirects, []);
});
test('a current-session 401 still clears the session and redirects to expired login', async () => {
  const state = client({ role: 'student', token: 'current-session' }); await assert.rejects(state.rejectResponse(failure('current-session')));
  assert.equal(state.storage.size, 0); assert.deepEqual(state.redirects, ['/login?session=expired']);
});
