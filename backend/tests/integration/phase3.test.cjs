const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
let mongoose, fixture, models, db, server, base, admin, platform, foreign, student, lecturer;
before(async () => {
  mongoose = (await import('mongoose')).default;
  const guard = await import('../../dist/testing/disposableDatabase.js'), target = guard.disposableTarget();
  await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false });
  await guard.requireDisposableMarker(mongoose.connection, target);
  fixture = await import('../../dist/testing/phase1Fixtures.js'); models = fixture.fixtureModels;
  await fixture.seedPhase1Fixtures(); db = mongoose.connection.db;
  server = (await import('../../dist/app.js')).createApp().listen(0, '127.0.0.1');
  await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}/api`;
  const tokens = await Promise.all(['admin.a', 'admin.b', 'student1.a', 'lecturer1.a'].map(async name => (await login(`${name}@phase1.example.test`)).body.user.token));
  [admin, foreign, student, lecturer] = tokens;
  platform = (await login('super@phase1.example.test')).body.user.token;
});
after(async () => { if (server) await new Promise(resolve => server.close(resolve)); if (mongoose) await mongoose.disconnect(); });
const request = async (path, token, method = 'GET', body) => {
  const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, body: await response.json() };
};
const login = (identifier, password = 'Phase1-Only-Test-Password!') => request('/auth/login', null, 'POST', { identifier, password });
const oid = n => fixture.fixtureId(n);
const create = async (resource, body, token = admin) => {
  const result = await request(`/data/${resource}`, token, 'POST', body);
  assert.equal(result.status, 201, `${resource}: ${JSON.stringify(result.body)}`); return result.body.data;
};
async function hierarchy(suffix) {
  const faculty = await create('faculties', { name: `Faculty ${suffix}`, code: `F-${suffix}` });
  const department = await create('departments', { name: `Department ${suffix}`, code: `D-${suffix}`, facultyId: faculty._id });
  const programme = await create('programmes', { name: `Programme ${suffix}`, code: `P-${suffix}`, departmentId: department._id });
  const batch = await create('batches', { name: `Batch ${suffix}`, courseId: programme._id });
  const cls = await create('classes', { name: `Class ${suffix}`, batchId: batch._id });
  const subject = await create('subjects', { name: `Subject ${suffix}`, code: `S-${suffix}`, courseId: programme._id });
  return { faculty, department, programme, batch, cls, subject };
}
const person = (suffix, tree) => ({ firstName: 'Phase3', lastName: suffix, email: `${suffix}@phase3.example.test`, password: 'Phase3-Initial-Password!', studentId: `P3-${suffix}`, departmentId: tree.department._id, courseId: tree.programme._id, batchId: tree.batch._id, classId: tree.cls._id });

test('guided university onboarding preserves distinct facts and retries do not duplicate institutions/admins', async () => {
  const body = { name: 'Onboarding institution', code: 'PHASE3-ONBOARD', email: 'office@phase3.example.test' };
  assert.equal((await request('/data/universities', admin, 'POST', body)).status, 403);
  const university = await create('universities', body, platform);
  const path = `/data/universities/${university._id}/onboarding`;
  assert.equal((await request(path, admin)).status, 403);
  let progress = (await request(path, platform)).body.data;
  assert.equal(progress.administrators, 0); assert.equal(progress.accessStatus, 'pending'); assert.equal(progress.ready, false);
  assert.equal((await request('/data/universities', platform, 'POST', body)).status, 409);
  const initial = { firstName: 'University', lastName: 'Owner', email: 'owner@phase3.example.test', password: 'Phase3-Initial-Password!', universityId: university._id };
  assert.equal((await request('/people/university-admins', admin, 'POST', initial)).status, 403);
  assert.equal((await request('/people/university-admins', platform, 'POST', initial)).status, 201);
  assert.equal((await request('/people/university-admins', platform, 'POST', initial)).status, 409);
  progress = (await request(path, platform)).body.data; assert.equal(progress.administrators, 1); assert.equal(progress.ready, false);
  assert.equal((await login(initial.email, initial.password)).status, 403);
  assert.equal((await request(`/data/universities/${university._id}`, platform, 'PATCH', { status: 'active' })).status, 200);
  assert.equal((await request(path, platform)).body.data.ready, true);
  assert.equal((await login(initial.email, initial.password)).status, 200);
});

test('full hierarchy and linked student/lecturer provisioning persist and both new users can sign in', async () => {
  const tree = await hierarchy('PROVISION');
  const body = person('provision', tree);
  const result = await request('/people/students', admin, 'POST', body); assert.equal(result.status, 201);
  const signed = await login(body.email, body.password); assert.equal(signed.status, 200); assert.equal(signed.body.user.role, 'student');
  const staff = { firstName: 'New', lastName: 'Lecturer', email: 'lecturer@phase3.example.test', password: body.password, departmentId: tree.department._id, lecturerId: 'P3-STAFF' };
  assert.equal((await request('/people/lecturers', admin, 'POST', staff)).status, 201);
  assert.equal((await login(staff.email, staff.password)).status, 200);
  const detail = await request(`/people/students/${result.body.data._id}`, admin);
  assert.equal(detail.body.data.courseId._id, tree.programme._id); assert.equal(detail.body.data.classId._id, tree.cls._id);
});

test('full-chain validation rejects wrong-tenant parents and corrupt ancestors without partial account writes', async () => {
  const tree = await hierarchy('INVALID');
  const missingParent = await request('/people/students', admin, 'POST', { ...person('missing-parent', tree), courseId: '' });
  assert.equal(missingParent.status, 400); assert.ok(missingParent.body.fields.courseId);
  assert.equal((await request('/data/departments', admin, 'POST', { name: 'Foreign parent', code: 'NO', facultyId: String(oid(2001)) })).status, 403);
  await models.Department.collection.updateOne({ _id: new mongoose.Types.ObjectId(tree.department._id) }, { $set: { facultyId: oid(2001) } });
  const result = await request('/people/students', admin, 'POST', person('invalid-chain', tree));
  assert.equal(result.status, 403); assert.equal(await models.User.countDocuments({ email: 'invalid-chain@phase3.example.test' }), 0);
  assert.equal((await request('/data/programmes', admin, 'POST', { name: 'Broken chain', code: 'BROKEN', departmentId: tree.department._id })).status, 403);
});

test('referenced hierarchy cannot be reparented; unreferenced moves validate the complete replacement chain', async () => {
  const tree = await hierarchy('REPARENT');
  assert.equal((await request(`/data/departments/${tree.department._id}`, admin, 'PATCH', { facultyId: String(oid(1001)) })).status, 409);
  assert.equal((await request(`/data/classes/${tree.cls._id}`, admin, 'PATCH', { batchId: String(oid(2004)) })).status, 403);
  assert.equal((await request(`/data/classes/${tree.cls._id}`, admin, 'PATCH', { batchId: String(oid(1004)) })).status, 200);
  const before = await models.Department.findById(tree.department._id).lean();
  assert.equal(String(before.facultyId), tree.faculty._id);
});

test('every declared class/subject dependency, including practicals/resources/feedback/notices, blocks hard deletion', async () => {
  const tree = await hierarchy('DEPENDENCIES');
  let checked = 0;
  for (const [resource, modelName, id] of [['classes', 'AcademicClass', tree.cls._id], ['subjects', 'Subject', tree.subject._id]]) {
    for (const model of Object.values(models)) for (const [field, path] of Object.entries(model.schema.paths)) {
      if (path.options.ref !== modelName) continue;
      const row = { _id: new mongoose.Types.ObjectId(), universityId: oid(1000), [field]: new mongoose.Types.ObjectId(id) };
      await model.collection.insertOne(row);
      try { assert.equal((await request(`/data/${resource}/${id}`, admin, 'DELETE')).status, 409, `${model.modelName}.${field}`); checked++; }
      finally { await model.collection.deleteOne({ _id: row._id }); }
    }
  }
  assert.ok(checked >= 14, `Covered ${checked} reference paths`);
  assert.equal((await request(`/data/classes/${tree.cls._id}`, admin, 'DELETE')).status, 200);
});

test('simultaneous link versus parent delete never commits an orphan, including profile provisioning', async () => {
  for (let run = 0; run < 4; run++) {
    const tree = await hierarchy(`RACE-${run}`);
    const [created, deleted] = await Promise.all([
      request('/people/students', admin, 'POST', person(`race-${run}`, tree)),
      request(`/data/classes/${tree.cls._id}`, admin, 'DELETE'),
    ]);
    assert.ok([201, 403].includes(created.status), JSON.stringify(created));
    assert.ok([200, 409].includes(deleted.status), JSON.stringify(deleted));
    const exists = await models.AcademicClass.exists({ _id: tree.cls._id });
    const references = await models.Student.countDocuments({ classId: tree.cls._id });
    assert.ok(!references || exists, 'No committed student points to a deleted class');
    assert.ok(created.status !== 201 || deleted.status === 409);
  }
});

test('concurrent hierarchy reparent versus descendant create cannot commit an inconsistent hierarchy', async () => {
  const faculty = await create('faculties', { name: 'Race faculty', code: 'P3-FAC-RACE' });
  const department = await create('departments', { name: 'Race department', code: 'P3-DEP-RACE', facultyId: faculty._id });
  const [created, changed] = await Promise.all([
    request('/data/programmes', admin, 'POST', { name: 'Child programme', code: 'P3-CHILD', departmentId: department._id }),
    request(`/data/departments/${department._id}`, admin, 'PATCH', { facultyId: String(oid(1001)) }),
  ]);
  assert.equal(created.status, 201); assert.ok([200, 409].includes(changed.status));
  const current = await models.Department.findById(department._id).lean();
  assert.ok(await models.Faculty.exists({ _id: current.facultyId, universityId: oid(1000) }));
});

test('last-active administrator and self-deactivation protections apply to PATCH and DELETE', async () => {
  for (const [method, body] of [['PATCH', { status: 'inactive' }], ['DELETE', undefined]]) {
    assert.equal((await request(`/people/university-admins/${oid(2050)}`, platform, method, body)).status, 409);
    assert.equal((await request(`/people/super-admins/${oid(1)}`, platform, method, body)).status, 403);
  }
  assert.equal((await request(`/people/university-admins/${oid(2050)}`, platform, 'PATCH', { universityId: String(oid(1000)) })).status, 409);
  assert.equal((await models.User.findById(oid(2050)).lean()).status, 'active');
});

test('concurrent administrator deactivation retains at least one active university owner', async () => {
  const university = await create('universities', { name: 'Race owners', code: 'P3-OWNERS', email: 'owners@phase3.example.test' }, platform);
  const owners = [];
  for (let n = 1; n <= 2; n++) {
    const result = await request('/people/university-admins', platform, 'POST', { firstName: 'Owner', lastName: String(n), email: `owner-${n}@phase3.example.test`, password: 'Phase3-Initial-Password!', universityId: university._id });
    assert.equal(result.status, 201); owners.push(result.body.data._id);
  }
  const results = await Promise.all(owners.map(id => request(`/people/university-admins/${id}`, platform, 'DELETE')));
  assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
  assert.equal(await models.User.countDocuments({ universityId: university._id, role: 'university_admin', status: 'active' }), 1);
});

test('bounded server pagination/search/sort remain correct beyond 100 records and preserve tenant scope', async () => {
  const rows = Array.from({ length: 137 }, (_, n) => ({ universityId: oid(1000), name: `Paged faculty ${String(n).padStart(3, '0')}`, code: `PAGE-${n}`, createdAt: new Date('2026-01-01') }));
  await models.Faculty.insertMany(rows);
  const first = await request('/data/faculties?search=Paged%20faculty&sort=name&order=asc&limit=10&page=1', admin);
  const last = await request('/data/faculties?search=Paged%20faculty&sort=name&order=asc&limit=10&page=14', admin);
  assert.equal(first.status, 200); assert.equal(first.body.pagination.total, 137); assert.equal(first.body.pagination.pages, 14); assert.equal(first.body.data.length, 10);
  assert.equal(first.body.data[0].name, 'Paged faculty 000'); assert.equal(last.body.data.length, 7); assert.equal(last.body.data.at(-1).name, 'Paged faculty 136');
  assert.equal((await request('/data/faculties?search=Paged%20faculty', foreign)).body.pagination.total, 0);
  const empty = await request('/data/faculties?search=%5B.%2A%5D', admin); assert.equal(empty.status, 200); assert.equal(empty.body.pagination.total, 0, 'Regex input is literal');
});

test('people name/email search, directory paging and independent direct-ID reads use linked users', async () => {
  const sourceUser = await models.User.collection.findOne({ _id: oid(1401) });
  const sourceProfile = await models.Student.collection.findOne({ _id: oid(1501) });
  await models.User.collection.insertMany(Array.from({ length: 117 }, (_, n) => ({ ...sourceUser, _id: oid(60000 + n), email: `paged-${n}@phase3.example.test`, username: `paged-${n}`, firstName: 'Paged', lastName: `Person ${n}` })));
  await models.Student.collection.insertMany(Array.from({ length: 117 }, (_, n) => ({ ...sourceProfile, _id: oid(61000 + n), userId: oid(60000 + n), studentId: `PAGED-${n}`, registrationNo: `PAGED-REG-${n}` })));
  const beyond = await request('/people/students?search=paged-&page=12&limit=10&sort=studentId&order=asc', admin);
  assert.equal(beyond.body.pagination.total, 117); assert.equal(beyond.body.data.length, 7);
  const page = await request('/people/students?search=provision%40phase3&limit=1', admin);
  assert.equal(page.status, 200); assert.equal(page.body.pagination.total, 1); assert.equal(page.body.data[0].userId.email, 'provision@phase3.example.test');
  assert.equal((await request(`/people/students/${page.body.data[0]._id}`, foreign)).status, 403);
  for (const token of [student, lecturer, platform]) assert.equal((await request('/people/students', token)).status, 403);
});

test('query operators, invalid pagination, unsupported sorts/filters and tenant spoofing are rejected', async () => {
  for (const query of ['page=0', 'limit=101', 'limit=NaN', 'page=1.5', 'sort=password', 'order=sideways', 'name[$ne]=x', 'search=x&search=y', 'unknown=x', 'universityId=0000000000000000000007']) {
    assert.equal((await request(`/data/faculties?${query}`, admin)).status, 400, query);
  }
  assert.equal((await request(`/people/students?universityId=${oid(2000)}`, admin)).status, 403);
});

test('searchable options resolve an authorized selected record outside its page without foreign selections or private fields', async () => {
  const target = await models.Faculty.findOne({ code: 'PAGE-136' }).lean();
  const result = await request(`/data/options/faculties?limit=5&search=Paged%20faculty%20000&selectedId=${target._id}`, admin);
  assert.equal(result.status, 200); assert.equal(result.body.data.length, 1); assert.equal(result.body.selected._id, String(target._id));
  const foreignResult = await request(`/data/options/faculties?selectedId=${oid(2001)}`, admin); assert.equal(foreignResult.body.selected, null);
  const people = await request('/data/options/students?search=provision', admin); assert.equal(people.body.data.length, 1);
  for (const field of ['email', 'phone', 'address', 'userId', 'password']) assert.ok(!(field in people.body.data[0]));
  assert.equal((await request('/data/options/users', student)).status, 403);
  assert.equal((await request('/data/options/students', student)).status, 403);
  const options = await request('/data/options/subjects', lecturer);
  assert.ok(options.body.data.every(row => String(row._id) === String(oid(1021))));
});

test('dashboard summary totals include all records while previews and private fields remain bounded', async () => {
  const result = await request('/data/summary?resources=faculties,students,announcements', admin);
  assert.equal(result.status, 200); assert.equal(result.body.data.faculties.total, await models.Faculty.countDocuments({ universityId: oid(1000) }));
  assert.ok(result.body.data.announcements.preview.length <= 8); assert.ok(result.body.data.students.preview.length === 0);
  assert.ok(!JSON.stringify(result.body).includes('guardianPhone'));
  assert.equal((await request('/data/summary?resources=harassment-reports', admin)).status, 400);
  assert.equal((await request('/data/summary?resources=students', platform)).status, 403);
  const own = await request('/data/summary?resources=grades', student); assert.equal(own.status, 200); assert.equal(own.body.data.grades.total, 1);
});

test('transactional academic audit failure rolls back changes and returns field errors without a success response', async () => {
  const save = models.AuditEvent.prototype.save;
  const before = await models.Faculty.countDocuments();
  models.AuditEvent.prototype.save = async () => { throw new Error('PRIVATE_PHASE3_AUDIT_FAILURE'); };
  try {
    const result = await request('/data/faculties', admin, 'POST', { name: 'Must rollback', code: 'ROLLBACK-P3' });
    assert.equal(result.status, 500); assert.ok(!JSON.stringify(result).includes('PRIVATE_PHASE3'));
    assert.equal(await models.Faculty.countDocuments(), before);
  } finally { models.AuditEvent.prototype.save = save; }
  const validation = await request('/data/faculties', admin, 'POST', { code: 'MISSING-NAME' });
  assert.equal(validation.status, 400); assert.ok(validation.body.fields.name);
});
