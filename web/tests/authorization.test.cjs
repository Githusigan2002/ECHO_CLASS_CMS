const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, dependencies = {}, globals = {}) {
  const source = readFileSync(resolve(__dirname, '../src', file), 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(output, { exports, ...globals, require: name => {
    if (name in dependencies) return dependencies[name];
    if (name === 'react/jsx-runtime') return require(name);
    throw new Error(`Unexpected dependency: ${name}`);
  } });
  return exports;
}
const roles = ['super_admin', 'university_admin', 'lecturer', 'student'];
const permissions = load('services/permissions.ts');
const config = load('pages/features/portalConfig.ts');
const home = { super_admin: '/super-admin/dashboard', university_admin: '/admin/dashboard', lecturer: '/lecturer/dashboard', student: '/student/dashboard' };

test('frontend role/action policy exactly matches the backend middleware policy', async () => {
  const backend = await import(pathToFileURL(resolve(__dirname, '../../backend/dist/middleware/accessControl.js')));
  assert.deepEqual(JSON.parse(JSON.stringify(permissions.resourcePermissions)), backend.resourcePermissions);
});

test('every active frontend route rejects all other roles and unauthenticated visitors', () => {
  const app = readFileSync(resolve(__dirname, '../src/App.tsx'), 'utf8');
  const prefixes = { '/super-admin': 'super_admin', '/admin': 'university_admin', '/lecturer': 'lecturer', '/student': 'student' };
  const paths = [...app.matchAll(/<Route path="([^"]+)"/g)].map(match => match[1]);
  for (const path of paths) {
    const required = Object.entries(prefixes).find(([prefix]) => path === prefix || path.startsWith(prefix + '/'))?.[1];
    if (!required) continue;
    for (const role of [null, ...roles]) {
      const guard = load('components/auth/RouteGuard.tsx', {
        'react': { useEffect() {}, useState(initial) { return [initial === undefined ? { revision: 0, key: `${required}:signed-session`, user: role ? { role } : null } : initial, () => {}]; } },
        'axios': { isAxiosError: () => false },
        './VerificationErrorPage': { VerificationErrorPage: 'VerificationErrorPage' },
        'react-router-dom': { Navigate: 'Navigate', useLocation: () => ({ pathname: path }) },
        '../../services/authService': { getSession: () => role ? { role, token: 'signed-session' } : null, roleHome: home },
        '../../services/apiClient': { apiErrorMessage: error => error.message },
      });
      const result = guard.RouteGuard({ children: 'authorized-page' });
      if (role === required) assert.equal(result, 'authorized-page', `${role} ${path}`);
      else assert.equal(result.props.to, role ? home[role] : '/login', `${role} ${path}`);
    }
  }
});

test('all routed resource pages and writable actions are permitted for their portal role', () => {
  const app = readFileSync(resolve(__dirname, '../src/App.tsx'), 'utf8');
  for (const match of app.matchAll(/<AcademicResourcePage portal="([^"]+)" resource="([^"]+)"([^}]*)/g)) {
    const [, portal, resource, attributes] = match;
    const role = portal === 'admin' ? 'university_admin' : portal;
    assert.equal(permissions.canResourceAction(role, resource, 'read'), true, `${portal} ${resource}`);
    if (attributes.includes('writable')) assert.ok(['create', 'update', 'delete'].some(action => permissions.canResourceAction(role, resource, action)), `${portal} writable ${resource}`);
  }
});

test('navigation is role-specific and exposes only existing authorized pages', () => {
  const app = readFileSync(resolve(__dirname, '../src/App.tsx'), 'utf8');
  for (const [portal, navigation] of Object.entries(config.portalNavigation)) for (const [path] of navigation) assert.ok(app.includes(`path="/${portal}/${path}"`), `${portal}/${path}`);
  assert.ok(!config.portalNavigation.student.some(([path]) => path === 'profile'));
  assert.ok(!config.portalNavigation.lecturer.some(([path]) => ['students', 'lecturers', 'faculties', 'harassment'].includes(path)));
});

test('row action permissions hide notifications editing, other authors’ notices and locked student work', () => {
  const item = { _id: 'record', universityId: 'tenant', createdByUserId: { _id: 'author' }, status: 'submitted' };
  for (const role of roles) assert.equal(permissions.canEditRecord(role, 'notifications', item, 'author'), false);
  assert.equal(permissions.canEditRecord('student', 'grades', item, 'author'), false);
  assert.equal(permissions.canEditRecord('lecturer', 'announcements', item, 'other'), false);
  assert.equal(permissions.canEditRecord('lecturer', 'announcements', item, 'author'), true);
  assert.equal(permissions.canEditRecord('university_admin', 'announcements', { ...item, universityId: null }, 'author'), false);
  assert.equal(permissions.canEditRecord('student', 'assignment-submissions', { ...item, status: 'graded' }, 'author'), false);
  assert.equal(permissions.canEditRecord('student', 'harassment-reports', { ...item, status: 'under_review' }, 'author'), false);
});

test('forms do not offer platform university controls or unrestricted lecturer announcement audiences', () => {
  const fields = config.fieldsFor('universities', 'admin', true);
  assert.ok(!fields.some(field => ['code', 'status', 'subscriptionPlan', 'maxStudents'].includes(field.key)));
  const notice = config.fieldsFor('announcements', 'lecturer', false);
  assert.equal(notice.find(field => field.key === 'targetRoles').options.join(','), 'student');
  assert.equal(notice.find(field => field.key === 'targetClassId').required, true);
});

test('invalid session roles and malformed session data are cleared instead of rendering a protected portal', () => {
  const storage = new Map();
  const store = { getItem: key => storage.get(key) || null, removeItem: key => storage.delete(key) };
  const auth = load('services/authService.ts', { './apiClient': { SESSION_KEY: 'session', apiClient: {}, clearSession: () => storage.delete('session') } }, { localStorage: store, sessionStorage: store });
  for (const invalid of ['{}', '{"role":"owner","token":"token","id":"account"}', '{"role":"student"}', 'null', 'invalid-json']) {
    storage.set('session', invalid); assert.equal(auth.getSession(), null); assert.equal(storage.has('session'), false);
  }
  storage.set('session', JSON.stringify({ id: 'account', role: 'student', token: 'signed-session' }));
  assert.equal(auth.getSession().role, 'student');
});
