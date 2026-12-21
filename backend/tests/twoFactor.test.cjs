const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');

let User, University, auth, totp, server, base, users, university;
const universityId = '000000000000000000000100';
const password = 'TestPassword123!';
// Substitute database I/O only. Exercise the real routes, JWTs and TOTP verification.
const query = value => ({ select() { return this; }, lean() { return this; }, then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); } });
before(async () => {
  process.env.JWT_SECRET = 'two-factor-tests-only-secret';
  User = (await import('../dist/models/User.js')).default;
  University = (await import('../dist/models/University.js')).default;
  auth = await import('../dist/utils/auth.js');
  totp = await import('otplib');
  users = ['super_admin', 'university_admin', 'lecturer', 'student'].map((role, index) => ({
    _id: String(index + 1).padStart(24, '0'), role, universityId: index ? universityId : null,
    status: 'active', firstName: 'Test', lastName: role, email: `${role}@example.test`,
    password: 'fake-test-password-hash', sessionVersion: 0, twoFactorFailedAttempts: 0,
    twoFactorEnabled: false, async comparePassword(value) { return value === password; }, async save() { return this; },
  }));
  university = { _id: universityId, status: 'active' };
  User.findById = id => query(users.find(user => user._id === String(id)) || null);
  User.findOne = filter => query(users.find(user => filter.$or.some(part => part.email === user.email || part.username && part.username === user.username)) || null);
  const compare = (actual, expected) => {
    if (expected === null) return actual == null;
    if (expected && typeof expected === 'object' && !(expected instanceof Date)) return Object.entries(expected).every(([op, value]) => op === '$exists' ? (actual !== undefined) === value : op === '$lt' ? actual < value : op === '$gte' ? actual >= value : op === '$lte' ? actual != null && actual <= value : op === '$gt' ? actual != null && actual > value : false);
    return Array.isArray(actual) ? actual.includes(expected) : String(actual) === String(expected);
  };
  const matches = (user, filter) => Object.entries(filter).every(([key, value]) => key === '$and' ? value.every(part => matches(user, part)) : key === '$or' ? value.some(part => matches(user, part)) : compare(user[key], value));
  User.findOneAndUpdate = (filter, update) => {
    const user = users.find(user => matches(user, filter));
    if (user) {
      Object.assign(user, update.$set || {});
      for (const key of Object.keys(update.$unset || {})) delete user[key];
      for (const [key, value] of Object.entries(update.$inc || {})) user[key] = (user[key] || 0) + value;
      for (const [key, value] of Object.entries(update.$pull || {})) user[key] = user[key].filter(item => item !== value);
    }
    return query(user || null);
  };
  User.updateOne = async (filter, update) => User.findOneAndUpdate(filter, update);
  const mongoose = (await import('mongoose')).default;
  mongoose.startSession = async () => ({ withTransaction: async fn => fn(), inTransaction: () => true, endSession: async () => {} });
  (await import('../dist/models/AuditEvent.js')).default.prototype.save = async function () { return this; };
  University.findById = id => query(String(id) === universityId ? university : null);
  University.exists = async filter => filter._id === universityId && university.status === filter.status;
  const { createApp } = await import('../dist/app.js');
  server = createApp(() => true).listen(0, '127.0.0.1');
  await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}/api/auth`;
});
after(() => new Promise(resolve => server.close(resolve)));
async function request(path, body, user) {
  const token = user && auth.generateToken({ id: user._id, role: user.role, universityId: user.universityId });
  const response = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, body: await response.json() };
}
test('all roles can manage 2FA and must complete it before receiving a session', async () => {
  for (const user of users) {
    assert.equal((await request('/2fa/status')).status, 401);
    assert.equal((await request('/2fa/status', undefined, user)).body.data.twoFactorEnabled, false);
    const setup = await request('/2fa/setup', {}, user);
    assert.equal(setup.status, 200, user.role);
    assert.match(setup.body.data.qrCode, /^data:image\/png;base64,/);
    const enabled = await request('/2fa/enable', { code: totp.generateSync({ secret: setup.body.data.secret }) }, user);
    assert.equal(enabled.status, 200, user.role);
    assert.equal(enabled.body.data.recoveryCodes.length, 8);
    assert.ok(user.twoFactorRecoveryCodes.every(code => !enabled.body.data.recoveryCodes.includes(code)));
    assert.equal((await request('/2fa/setup', {}, user)).status, 400);
    const first = await request('/login', { identifier: user.email, password });
    assert.equal(first.body.require2FA, true, user.role);
    assert.equal(first.body.user, undefined);
    const challenge = first.body.tempToken;
    const verified = await request('/login-2fa', { tempToken: challenge, code: totp.generateSync({ secret: user.twoFactorSecret }) });
    assert.equal(verified.status, 200, user.role);
    assert.equal(auth.verifyToken(verified.body.user.token).role, user.role);
    const recoveryCode = enabled.body.data.recoveryCodes[0];
    assert.equal((await request('/login-2fa', { tempToken: challenge, code: recoveryCode })).status, 401, 'completed challenge cannot be replayed');
    const recoveryChallenge = (await request('/login', { identifier: user.email, password })).body.tempToken;
    assert.equal((await request('/login-2fa', { tempToken: recoveryChallenge, code: recoveryCode })).status, 200);
    assert.equal((await request('/login-2fa', { tempToken: recoveryChallenge, code: recoveryCode })).status, 401);
    if (user.role !== 'super_admin') {
      const suspendedChallenge = (await request('/login', { identifier: user.email, password })).body.tempToken;
      university.status = 'inactive';
      assert.equal((await request('/login-2fa', { tempToken: suspendedChallenge, code: totp.generateSync({ secret: user.twoFactorSecret }) })).status, 403);
      university.status = 'active';
    }
    assert.equal((await request('/2fa/regenerate-recovery-codes', { password: 'incorrect' }, user)).status, 400);
    const regenerated = await request('/2fa/regenerate-recovery-codes', { password }, user);
    assert.equal(regenerated.status, 200);
    assert.ok(!user.twoFactorRecoveryCodes.includes(auth.hashRecoveryCode(enabled.body.data.recoveryCodes[1])));
    assert.equal((await request('/2fa/disable', { password: 'incorrect' }, user)).status, 400);
    assert.equal((await request('/2fa/disable', { password }, user)).status, 200);
    assert.equal(user.twoFactorSecret, undefined);
    assert.deepEqual(user.twoFactorRecoveryCodes, []);
    const without2FA = await request('/login', { identifier: user.email, password });
    assert.equal(without2FA.status, 200);
    assert.ok(without2FA.body.user.token);
  }
});
