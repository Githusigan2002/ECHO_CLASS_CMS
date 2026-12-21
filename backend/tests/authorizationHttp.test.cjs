const { before, beforeEach, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');

// Exercise the real Express routers, JWT verification, middleware and controllers.
// Only database I/O is substituted; filters, projections and populate matches are evaluated.
const id = number => number.toString(16).padStart(24, '0');
const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
const uid = { super_admin: id(1), university_admin: id(2), lecturer: id(3), student: id(4) };
const A = id(101), B = id(102), C1 = id(201), C2 = id(202), CB = id(203);
const S1 = id(301), S2 = id(302), SB = id(303), L1 = id(401), L2 = id(402), LB = id(403);
const ST1 = id(501), ST2 = id(502), ST3 = id(503), STB = id(504);
const records = (items, universityId = A) => items.map(item => ({ universityId, ...item }));
const past = '2020-01-01T00:00:00.000Z', future = '2099-01-01T00:00:00.000Z';
const seed = {
  CommunicationEvent: [],
  PrivateFile: [],
  AuditEvent: [],
  CaseHandlerGrant: [{ _id: uid.university_admin, userId: uid.university_admin, universityId: A, active: true }],
  User: [
    { _id: uid.super_admin, role: 'super_admin', universityId: null, status: 'active', firstName: 'Platform', lastName: 'Owner', email: 'super@test.example' },
    ...records([
      { _id: uid.university_admin, role: 'university_admin' }, { _id: uid.lecturer, role: 'lecturer' },
      { _id: uid.student, role: 'student' }, { _id: id(5), role: 'student' }, { _id: id(6), role: 'student' }, { _id: id(10), role: 'lecturer' },
    ]), ...records([{ _id: id(7), role: 'university_admin' }, { _id: id(8), role: 'student' }, { _id: id(9), role: 'lecturer' }], B),
  ].map(user => ({ status: 'active', firstName: 'Test', lastName: 'User', email: `${user._id}@test.example`, phone: 'private-contact', ...user })),
  University: [{ _id: A, name: 'A', code: 'A', status: 'active' }, { _id: B, name: 'B', code: 'B', status: 'active' }],
  Student: [...records([{ _id: ST1, userId: uid.student, classId: C1, studentId: 'ST1', guardianPhone: 'private-guardian' }, { _id: ST2, userId: id(5), classId: C1 }, { _id: ST3, userId: id(6), classId: C2 }]), ...records([{ _id: STB, userId: id(8), classId: CB }], B)],
  Lecturer: [...records([{ _id: L1, userId: uid.lecturer }, { _id: L2, userId: id(10) }]), ...records([{ _id: LB, userId: id(9) }], B)],
  AcademicClass: [...records([{ _id: C1, batchId: id(1201), name: 'Class 1' }, { _id: C2, batchId: id(1201), name: 'Class 2' }]), ...records([{ _id: CB, batchId: id(1202), name: 'Foreign class' }], B)],
  Batch: [...records([{ _id: id(1201), courseId: id(1301) }]), ...records([{ _id: id(1202), courseId: id(1302) }], B)],
  Subject: [...records([{ _id: S1, courseId: id(1301), name: 'Subject 1' }, { _id: S2, courseId: id(1301), name: 'Subject 2' }]), ...records([{ _id: SB, courseId: id(1302) }], B)],
  Timetable: records([{ _id: id(1401), lecturerId: L1, classId: C1, subjectId: S1 }, { _id: id(1402), lecturerId: L1, classId: C2, subjectId: S2 }, { _id: id(1403), lecturerId: L2, classId: C2, subjectId: S1 }]),
  Assignment: [...records([
    { _id: id(601), classId: C1, subjectId: S1, lecturerId: L1, status: 'published', title: 'Allowed', dueDate: future, totalMarks: 100 },
    { _id: id(602), classId: C1, subjectId: S1, lecturerId: L1, status: 'draft', title: 'Draft' },
    { _id: id(603), classId: C2, subjectId: S1, lecturerId: L2, status: 'published', title: 'Other class' },
    { _id: id(605), classId: C1, subjectId: S2, lecturerId: L1, status: 'published', title: 'Stale assignment' },
  ]), ...records([{ _id: id(604), classId: CB, subjectId: SB, lecturerId: LB, status: 'published', title: 'Foreign' }], B)],
  PracticalExercise: records([{ _id: id(611), classId: C1, subjectId: S1, lecturerId: L1, status: 'published', title: 'Practical', dueDate: future }]),
  AssignmentSubmission: [...records([{ _id: id(621), assignmentId: id(601), studentId: ST1, status: 'submitted', fileUrl: 'https://test.example/work' }, { _id: id(622), assignmentId: id(603), studentId: ST3, status: 'submitted' }, { _id: id(624), assignmentId: id(605), studentId: ST1, status: 'submitted' }]), ...records([{ _id: id(623), assignmentId: id(604), studentId: STB, status: 'submitted' }], B)],
  PracticalSubmission: records([{ _id: id(631), practicalExerciseId: id(611), studentId: ST1, status: 'submitted' }]),
  Grade: [...records([{ _id: id(701), studentId: ST1, subjectId: S1, marks: 75, status: 'published' }, { _id: id(702), studentId: ST2, subjectId: S1, marks: 65, status: 'published' }, { _id: id(703), studentId: ST1, subjectId: S1, marks: 80, status: 'draft' }, { _id: id(704), studentId: ST1, subjectId: S2, marks: 90, status: 'published' }]), ...records([{ _id: id(705), studentId: STB, subjectId: SB, marks: 99, status: 'published' }], B)],
  Attendance: records([{ _id: id(711), studentId: ST1, subjectId: S1, lecturerId: L1, status: 'present' }, { _id: id(712), studentId: ST2, subjectId: S1, lecturerId: L1, status: 'absent' }]),
  LearningResource: records([{ _id: id(721), classId: C1, subjectId: S1, lecturerId: L1, isPublished: true }, { _id: id(722), classId: C1, subjectId: S1, lecturerId: L1, isPublished: false }, { _id: id(723), classId: C2, subjectId: S1, lecturerId: L2, isPublished: true }]),
  Feedback: records([{ _id: id(731), lecturerId: L1, subjectId: S1, classId: C1, submittedByUserId: uid.student, isAnonymous: false }, { _id: id(732), lecturerId: L2, subjectId: S1, classId: C2, submittedByUserId: id(6), isAnonymous: false }, { _id: id(733), lecturerId: L1, subjectId: S1, classId: C1, submittedByUserId: null, isAnonymous: true }]),
  HarassmentReport: records([{ _id: id(801), reportedByUserId: uid.student, category: 'other', subject: 'Own report', description: 'Synthetic concern', status: 'submitted', adminNotes: 'Internal' }, { _id: id(802), reportedByUserId: id(5), category: 'other', subject: 'Peer report', description: 'Synthetic peer concern', status: 'submitted' }]),
  Notification: [...records([{ _id: id(901), userId: uid.student, isRead: false, title: 'Student' }, { _id: id(902), userId: id(5), isRead: false }, { _id: id(903), userId: uid.university_admin, isRead: false }]), ...records([{ _id: id(904), userId: id(8), isRead: false }], B)],
  Announcement: [
    { _id: id(1001), universityId: null, targetRoles: ['student'], publishedAt: past, createdByUserId: uid.super_admin, title: 'Platform notice' },
    { _id: id(1002), universityId: null, targetRoles: ['super_admin'], publishedAt: future, createdByUserId: uid.super_admin },
    ...records([{ _id: id(1003), targetRoles: ['all'], publishedAt: past, createdByUserId: uid.university_admin }, { _id: id(1004), targetRoles: ['student'], targetClassId: C2, publishedAt: past, createdByUserId: id(10) }, { _id: id(1005), targetRoles: ['student'], targetClassId: C1, publishedAt: past, createdByUserId: uid.lecturer }, { _id: id(1006), targetRoles: ['student'], targetClassId: C1, publishedAt: past, createdByUserId: uid.university_admin }]),
    { _id: id(1007), universityId: null, targetRoles: ['all'], publishedAt: past, expiresAt: past, createdByUserId: uid.super_admin },
    ...records([{ _id: id(1008), targetRoles: ['all'], publishedAt: past, createdByUserId: id(7) }], B),
  ],
  Faculty: [...records([{ _id: id(1101), name: 'Own faculty' }]), ...records([{ _id: id(1102), name: 'Foreign faculty' }], B)],
  Department: records([{ _id: id(1601), facultyId: id(1101) }]), Course: records([{ _id: id(1301), departmentId: id(1601) }]), SystemConfig: [{ _id: id(1501), key: 'global', isMaintenanceMode: false }],
};
seed.Student.filter(student => student.universityId === A).forEach(student => Object.assign(student, { departmentId: id(1601), courseId: id(1301), batchId: id(1201) }));
let database, models, server, url, token, mongoose;
for (const row of seed.Student) row.status ??= 'active';
const valueOf = value => value && typeof value === 'object' && value._id ? String(value._id) : String(value);
function condition(actual, expected) {
  if (expected === null) return actual == null;
  if (expected?._bsontype === 'ObjectId') return valueOf(actual) === String(expected);
  if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
    return Object.entries(expected).every(([operator, value]) => {
      if (operator === '$in') return value.some(item => Array.isArray(actual) ? actual.some(a => condition(a, item)) : condition(actual, item));
      if (operator === '$exists') return (actual !== undefined) === value;
      if (operator === '$ne') return !condition(actual, value);
      if (operator === '$lte' || operator === '$gt') return actual != null && (operator === '$lte' ? new Date(actual) <= new Date(value) : new Date(actual) > new Date(value));
      throw new Error(`Unsupported test operator: ${operator}`);
    });
  }
  return valueOf(actual) === valueOf(expected);
}
function matches(record, filter) {
  return Object.entries(filter).every(([key, value]) => key === '$and' ? value.every(part => matches(record, part)) : key === '$or' ? value.some(part => matches(record, part)) : condition(record[key], value));
}
function projection(record, selected, modelName) {
  const result = clone(record);
  if (modelName === 'User') for (const field of ['password', 'resetOtp', 'resetToken', 'twoFactorSecret', 'twoFactorRecoveryCodes']) if (!String(selected).includes(`+${field}`)) delete result[field];
  if (typeof selected !== 'string') return result;
  const positive = selected.split(/\s+/).filter(field => field && !field.startsWith('-') && !field.startsWith('+'));
  if (positive.length) return Object.fromEntries(['_id', ...positive, ...selected.split(/\s+/).filter(field => field.startsWith('+')).map(field => field.slice(1))].filter(key => key in result).map(key => [key, result[key]]));
  for (const field of selected.split(/\s+/)) if (field.startsWith('-')) delete result[field.slice(1)];
  return result;
}
function query(name, filter, single = false) {
  let selected, offset = 0, limit = Infinity, lean = false, populations = [];
  const chain = {
    select(fields) { selected = fields; return this; }, sort() { return this; }, skip(value) { offset = value; return this; }, limit(value) { limit = value; return this; },
    populate(config, fields) { populations.push(...(Array.isArray(config) ? config : [typeof config === 'string' ? { path: config, select: fields } : config])); return this; },
    lean() { lean = true; return this; },
    async exec() {
      const found = (database[name] || []).filter(record => matches(record, filter)).slice(offset, offset + limit).map(record => {
        const result = projection(record, selected, name);
        for (const pop of populations) {
          const ref = models[name].schema.path(pop.path)?.options.ref;
          if (!ref || !record[pop.path]) continue;
          const related = (database[ref] || []).find(row => condition(row._id, record[pop.path]) && matches(row, pop.match || {}));
          result[pop.path] = related ? projection(related, pop.select, ref) : null;
        }
        return lean ? result : models[name].hydrate(result, name === 'User' && !String(selected).includes('+password') ? { password: 0 } : undefined);
      });
      return single ? found[0] || null : found;
    },
    then(resolve, reject) { return this.exec().then(resolve, reject); },
  };
  return chain;
}

before(async () => {
  process.env.JWT_SECRET = 'authorization-audit-tests-only-secret';
  mongoose = (await import('mongoose')).default;
  const names = Object.keys(seed);
  models = Object.fromEntries(await Promise.all(names.map(async name => [name, (await import(`../dist/models/${name}.js`)).default])));
  for (const [name, model] of Object.entries(models)) {
    model.find = filter => query(name, filter || {});
    model.findOne = filter => query(name, filter || {}, true);
    model.findById = value => query(name, { _id: value }, true);
    model.exists = async filter => (database[name] || []).some(row => matches(row, filter)) ? { _id: id(9999) } : null;
    model.countDocuments = async filter => (database[name] || []).filter(row => matches(row, filter)).length;
    model.create = async body => { const add = value => { const row = { _id: id(9000), ...clone(value) }; (database[name] ||= []).push(row); return row; }; return Array.isArray(body) ? body.map(add) : add(body); };
    model.findOneAndUpdate = async (filter, body) => {
      const row = (database[name] || []).find(row => matches(row, filter));
      if (!row) return null;
      Object.assign(row, clone(body.$set || body)); return clone(row);
    };
    model.updateOne = async (filter, body) => {
      const row = (database[name] || []).find(row => matches(row, filter));
      if (!row) return { matchedCount: 0 };
      Object.assign(row, clone(body.$set || {}));
      for (const [key, value] of Object.entries(body.$inc || {})) row[key] = (row[key] || 0) + value;
      for (const key of Object.keys(body.$unset || {})) delete row[key];
      return { matchedCount: 1, modifiedCount: 1 };
    };
    model.deleteOne = async filter => { database[name] = (database[name] || []).filter(row => !matches(row, filter)); return { deletedCount: 1 }; };
    model.prototype.save = async function () { const row = clone(this.toObject()); const index = (database[name] ||= []).findIndex(item => item._id === row._id); if (index < 0) database[name].push(row); else database[name][index] = row; return this; };
  }
  mongoose.startSession = async () => ({ withTransaction: async fn => fn(), inTransaction: () => true, endSession: async () => {} });
  const auth = await import('../dist/utils/auth.js');
  token = (role, userId = uid[role]) => auth.generateToken({ id: userId, role, universityId: role === 'super_admin' ? null : A });
  const { createApp } = await import('../dist/app.js');
  server = createApp(() => true).listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = `http://127.0.0.1:${server.address().port}/api`;
});
beforeEach(() => { database = clone(seed); });
after(() => new Promise(resolve => server.close(resolve)));
async function request(role, path, method = 'GET', body, userId) {
  const response = await fetch(`${url}${path}`, { method, headers: { ...(role ? { Authorization: `Bearer ${token(role, userId)}` } : {}), 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, body: await response.json() };
}
const ids = response => response.body.data.map(row => row._id).sort();

test('401 for missing, malformed, expired, and 2FA-only tokens on protected endpoints', async () => {
  for (const path of ['/data/grades', '/data/options', '/people/students', '/admin/system-config', '/auth/me', '/auth/2fa/status']) assert.equal((await request(null, path)).status, 401, path);
  for (const credential of ['Bearer nonsense', `Bearer ${(await import('../dist/utils/auth.js')).generate2FATempToken(uid.super_admin)}`]) {
    const response = await fetch(`${url}/data/universities`, { headers: { Authorization: credential } }); assert.equal(response.status, 401);
  }
  const jwt = (await import('jsonwebtoken')).default;
  const expired = jwt.sign({ id: uid.student, role: 'student' }, process.env.JWT_SECRET, { expiresIn: -1 });
  assert.equal((await fetch(`${url}/auth/me`, { headers: { Authorization: `Bearer ${expired}` } })).status, 401);
});

test('every role/resource/method combination is checked by explicit backend policy', async () => {
  const { resourcePermissions } = await import('../dist/middleware/accessControl.js');
  for (const role of Object.keys(uid)) for (const [resource, policy] of Object.entries(resourcePermissions)) for (const [action, method] of [['read', 'GET'], ['create', 'POST'], ['update', 'PATCH'], ['delete', 'DELETE']]) {
    if (policy[action].includes(role)) continue;
    const response = await request(role, `/data/${resource}${['PATCH', 'DELETE'].includes(method) ? `/${id(601)}` : ''}`, method, method === 'GET' ? undefined : {});
    assert.equal(response.status, 403, `${role} ${method} ${resource}`);
  }
});

test('all permitted collection reads remain functional for every role', async () => {
  const { resourcePermissions } = await import('../dist/middleware/accessControl.js');
  for (const role of Object.keys(uid)) for (const [resource, policy] of Object.entries(resourcePermissions)) {
    if (!policy.read.includes(role)) continue;
    const response = await request(role, `/data/${resource}`);
    assert.equal(response.status, 200, `${role} reads ${resource}`);
    assert.ok(Array.isArray(response.body.data));
  }
});

test('database identity overrides a tampered token role; inactive accounts and suspended tenants lose access', async () => {
  assert.equal((await request('super_admin', '/data/universities', 'GET', undefined, uid.student)).status, 403);
  database.User.find(user => user._id === uid.student).status = 'inactive';
  assert.equal((await request('student', '/auth/me')).status, 401);
  database.User.find(user => user._id === uid.student).status = 'active';
  database.University.find(university => university._id === A).status = 'suspended';
  for (const role of ['student', 'lecturer', 'university_admin']) assert.equal((await request(role, '/auth/me')).status, 403);
  assert.equal((await request('super_admin', '/data/universities')).status, 200);
});

test('university admins cannot read, edit, delete or reactivate administrator accounts', async () => {
  for (const type of ['super-admins', 'university-admins']) for (const [method, suffix] of [['GET', ''], ['GET', `/${uid.super_admin}`], ['POST', ''], ['PATCH', `/${uid.super_admin}`], ['DELETE', `/${uid.super_admin}`], ['PATCH', `/${uid.super_admin}/reactivate`]]) assert.equal((await request('university_admin', `/people/${type}${suffix}`, method, method === 'GET' ? undefined : {})).status, 403);
  for (const role of ['lecturer', 'student', 'super_admin']) for (const type of ['students', 'lecturers']) assert.equal((await request(role, `/people/${type}`)).status, 403);
  assert.equal((await request('super_admin', '/people/university-admins')).status, 200);
});

test('tenant admin lists and arbitrary IDs remain within their university, including all write methods', async () => {
  assert.equal((await request('university_admin', '/data/faculties?universityId=' + B)).status, 400);
  assert.deepEqual(ids(await request('university_admin', '/data/faculties')), [id(1101)]);
  assert.deepEqual(ids(await request('university_admin', '/data/universities')), [A]);
  for (const method of ['GET', 'PATCH', 'DELETE']) assert.equal((await request('university_admin', `/data/faculties/${id(1102)}`, method, method === 'GET' ? undefined : { name: 'Hijacked' })).status, 403);
  for (const method of ['GET', 'PATCH', 'DELETE']) assert.equal((await request('university_admin', `/people/students/${STB}`, method, method === 'GET' ? undefined : {})).status, 403);
  assert.equal((await request('university_admin', `/people/students/${STB}/reactivate`, 'PATCH', {})).status, 403);
  assert.equal(database.Faculty.find(row => row._id === id(1102)).name, 'Foreign faculty');
});

test('students see only their own attendance, published grades, submissions, reports and notifications', async () => {
  assert.deepEqual(ids(await request('student', '/data/grades')), [id(701), id(704)]);
  assert.deepEqual(ids(await request('student', '/data/attendance')), [id(711)]);
  assert.deepEqual(ids(await request('student', '/data/notifications')), [id(901)]);
  for (const [resource, record] of [['grades', id(702)], ['grades', id(703)], ['grades', id(705)], ['attendance', id(712)], ['notifications', id(902)], ['assignment-submissions', id(622)], ['harassment-reports', id(802)]]) assert.equal((await request('student', `/data/${resource}/${record}`)).status, 403, resource);
  const report = await request('student', `/data/harassment-reports/${id(801)}`);
  assert.equal(report.status, 200); assert.equal(report.body.data.adminNotes, undefined);
  assert.equal((await request('university_admin', `/data/harassment-reports/${id(801)}`)).body.data.adminNotes, 'Internal');
});

test('student class and subject ID swaps cannot overwrite the scope; drafts and unpublished resources stay hidden', async () => {
  assert.deepEqual(ids(await request('student', '/data/classes')), [C1]);
  assert.deepEqual(ids(await request('student', '/data/subjects')), [S1]);
  for (const [resource, record] of [['classes', C2], ['subjects', S2], ['assignments', id(602)], ['assignments', id(603)], ['resources', id(722)], ['resources', id(723)]]) assert.equal((await request('student', `/data/${resource}/${record}`)).status, 403, resource);
  assert.deepEqual(ids(await request('student', '/data/resources')), [id(721)]);
});

test('lecturers are restricted to assigned class/subject pairs, including stale owned tasks and submissions', async () => {
  const grades = ids(await request('lecturer', '/data/grades'));
  assert.ok(grades.includes(id(701))); assert.ok(!grades.includes(id(704))); assert.ok(!grades.includes(id(705)));
  for (const [resource, record] of [['classes', CB], ['subjects', SB], ['assignments', id(603)], ['assignments', id(605)], ['assignment-submissions', id(622)], ['assignment-submissions', id(624)], ['feedback', id(732)]]) assert.equal((await request('lecturer', `/data/${resource}/${record}`)).status, 403, resource);
  assert.equal((await request('lecturer', `/data/grades/${id(704)}`, 'PATCH', { marks: 100 })).status, 403);
  assert.equal((await request('lecturer', '/data/grades', 'POST', { studentId: ST1, subjectId: S2, marks: 100 })).status, 403);
  assert.equal((await request('lecturer', '/data/grades', 'POST', { studentId: ST1, subjectId: S1, marks: 85, status: 'draft' })).status, 201);
});

test('removing an assignment revokes lecturer task and assessment access immediately', async () => {
  database.Timetable = database.Timetable.filter(row => row.lecturerId !== L1);
  assert.deepEqual(ids(await request('lecturer', '/data/grades')), []);
  for (const resource of ['assignments', 'assignment-submissions', 'resources', 'feedback']) assert.deepEqual(ids(await request('lecturer', `/data/${resource}`)), []);
  assert.equal((await request('lecturer', `/data/assignment-submissions/${id(621)}`, 'PATCH', { marks: 100, status: 'graded' })).status, 403);
});

test('missing learner profiles fail closed and dropdowns disclose only assigned names and IDs', async () => {
  const studentOptions = await request('student', '/data/options');
  assert.equal(studentOptions.status, 200); assert.deepEqual(studentOptions.body.data.students, []); assert.deepEqual(studentOptions.body.data.users, []);
  const lecturerOptions = await request('lecturer', '/data/options');
  assert.equal(lecturerOptions.status, 200); assert.ok(!JSON.stringify(lecturerOptions.body).includes('private-guardian')); assert.ok(!JSON.stringify(lecturerOptions.body).includes('private-contact'));
  database.Student = database.Student.filter(row => row.userId !== uid.student);
  assert.equal((await request('student', '/data/grades')).status, 403); assert.equal((await request('student', '/data/options')).status, 403);
});

test('foreign tenant references are rejected and forged tenant/actor fields cannot move new records', async () => {
  assert.equal((await request('university_admin', '/data/departments', 'POST', { name: 'Forged', code: 'F', facultyId: id(1102) })).status, 403);
  const response = await request('university_admin', '/data/faculties', 'POST', { name: 'New', code: 'NEW', universityId: B, _id: id(7777) });
  assert.equal(response.status, 201); assert.equal(response.body.data.universityId, A); assert.notEqual(response.body.data._id, id(7777));
  database.PracticalSubmission = [];
  const work = await request('student', '/data/practical-submissions', 'POST', { practicalExerciseId: id(611), submissionText: 'Meaningful synthetic response', universityId: B, studentId: STB, marks: 100, status: 'graded' });
  assert.equal(work.status, 201); assert.equal(work.body.data.studentId, ST1); assert.equal(work.body.data.universityId, A); assert.equal(work.body.data.marks, undefined); assert.equal(work.body.data.status, 'submitted');
});

test('operator injection and platform-only university fields cannot bypass admin permissions', async () => {
  assert.equal((await request('university_admin', `/data/universities/${A}`, 'PATCH', { $set: { status: 'active', subscriptionPlan: 'enterprise' } })).status, 403);
  const result = await request('university_admin', `/data/universities/${A}`, 'PATCH', { name: 'Contact update', status: 'suspended', maxStudents: 999999, subscriptionPlan: 'enterprise', code: 'FORGED' });
  assert.equal(result.status, 200); assert.equal(result.body.data.name, 'Contact update'); assert.equal(result.body.data.status, 'active'); assert.equal(result.body.data.code, 'A'); assert.notEqual(result.body.data.subscriptionPlan, 'enterprise');
});

test('notification mutations only mark the authenticated recipient read; review notes and assessments remain protected', async () => {
  const notification = await request('student', `/data/notifications/${id(901)}`, 'PATCH', { isRead: true, title: 'Forged', userId: id(5), readAt: past });
  assert.equal(notification.status, 200); assert.equal(notification.body.data.isRead, true); assert.equal(notification.body.data.title, 'Student'); assert.equal(notification.body.data.userId, uid.student); assert.notEqual(notification.body.data.readAt, past);
  assert.equal((await request('student', `/data/notifications/${id(902)}`, 'PATCH', { isRead: true })).status, 403);
  const report = await request('student', `/data/harassment-reports/${id(801)}`, 'PATCH', { description: 'Updated concern', status: 'resolved', adminNotes: 'Forged', expectedVersion: 0 });
  assert.equal(report.status, 200); assert.equal(database.HarassmentReport[0].status, 'submitted'); assert.equal(database.HarassmentReport[0].adminNotes, 'Internal');
  assert.equal(report.body.data.adminNotes, undefined);
  database.HarassmentReport[0].status = 'under_review';
  assert.equal((await request('student', `/data/harassment-reports/${id(801)}`, 'PATCH', { description: 'Rewritten' })).status, 403);
});

test('submission edits re-check tenant, ownership, task class and open status; graded work stays locked', async () => {
  assert.equal((await request('student', `/data/assignment-submissions/${id(621)}`, 'PATCH', { marks: 100, expectedVersion: 0 })).status, 400);
  database.Assignment.find(row => row._id === id(601)).classId = C2;
  assert.equal((await request('student', `/data/assignment-submissions/${id(621)}`, 'PATCH', {})).status, 403);
  database.Assignment.find(row => row._id === id(601)).classId = C1;
  database.AssignmentSubmission[0].status = 'graded';
  assert.equal((await request('student', `/data/assignment-submissions/${id(621)}`, 'PATCH', {})).status, 409);
  assert.equal((await request('student', '/data/assignment-submissions', 'POST', { assignmentId: id(603) })).status, 403);
});

test('notices enforce platform vs tenant ownership, publication, recipient roles and lecturer class targeting', async () => {
  const studentNotices = ids(await request('student', '/data/announcements'));
  assert.ok(studentNotices.includes(id(1001))); for (const hidden of [1002, 1004, 1007, 1008]) assert.ok(!studentNotices.includes(id(hidden)));
  assert.ok((await request('super_admin', '/data/announcements')).body.data.every(row => row.universityId === null));
  assert.equal((await request('super_admin', `/data/announcements/${id(1003)}`, 'PATCH', { title: 'Hijacked' })).status, 403);
  assert.equal((await request('super_admin', '/data/announcements', 'POST', { universityId: A, title: 'Tenant intrusion' })).status, 403);
  assert.equal((await request('lecturer', '/data/announcements', 'POST', { title: 'Broadcast', message: 'x', targetRoles: ['all'], targetClassId: C1 })).status, 403);
  assert.equal((await request('lecturer', '/data/announcements', 'POST', { title: 'Class note', message: 'x', targetRoles: ['student'], targetClassId: CB })).status, 403);
  assert.equal((await request('lecturer', '/data/announcements', 'POST', { title: 'Class note', message: 'x', targetRoles: ['student'], targetClassId: C1 })).status, 201);
  for (const method of ['PATCH', 'DELETE']) assert.equal((await request('lecturer', `/data/announcements/${id(1006)}`, method, { title: 'Hijacked' })).status, 403);
});

test('populated references are tenant-scoped and cannot disclose contact details or guardian data', async () => {
  const own = await request('student', `/data/grades/${id(701)}`);
  assert.equal(own.status, 200); assert.ok(!JSON.stringify(own.body).includes('private-guardian'));
  database.Grade[0].subjectId = SB;
  const legacy = await request('student', `/data/grades/${id(701)}`);
  assert.equal(legacy.status, 200); assert.equal(legacy.body.data.subjectId, null);
  const notices = await request('student', '/data/announcements');
  assert.ok(!JSON.stringify(notices.body).includes('private-contact')); assert.ok(!JSON.stringify(notices.body).includes('super@test.example'));
});

test('student responses hide draft assessments and lecturers cannot retrieve anonymous feedback', async () => {
  database.AssignmentSubmission[0].marks = 90; database.AssignmentSubmission[0].feedback = 'Unfinished assessment';
  const submission = await request('student', `/data/assignment-submissions/${id(621)}`);
  assert.equal(submission.status, 200); assert.equal(submission.body.data.marks, undefined); assert.equal(submission.body.data.feedback, undefined);
  database.AssignmentSubmission[0].status = 'graded';
  assert.equal((await request('student', `/data/assignment-submissions/${id(621)}`)).body.data.marks, 90);
  database.Feedback[2].submittedByUserId = uid.student;
  const feedback = await request('lecturer', `/data/feedback/${id(733)}`);
  assert.equal(feedback.status, 403); assert.equal(feedback.body.data, undefined);
});

test('people updates cannot change identity, tenant, role, recovery tokens or 2FA configuration', async () => {
  const response = await request('university_admin', `/people/students/${ST1}`, 'PATCH', { role: 'super_admin', universityId: B, userId: uid.super_admin, _id: STB, resetToken: 'FORGED', twoFactorSecret: 'FORGED', firstName: 'Updated' });
  assert.equal(response.status, 200);
  const user = database.User.find(user => user._id === uid.student);
  assert.equal(user.firstName, 'Updated'); assert.equal(user.role, 'student'); assert.equal(user.universityId, A); assert.equal(user.resetToken, undefined); assert.equal(user.twoFactorSecret, undefined);
  const profile = database.Student.find(student => student._id === ST1);
  assert.equal(profile.userId, uid.student); assert.equal(profile.universityId, A);
});

test('lecturer mutations cannot transfer owned records or affect another lecturer’s work', async () => {
  for (const method of ['PATCH', 'DELETE']) for (const record of [id(603), id(604), id(605)]) assert.equal((await request('lecturer', `/data/assignments/${record}`, method, { title: 'Hijacked' })).status, 403);
  const response = await request('lecturer', `/data/assignments/${id(601)}`, 'PATCH', { title: 'Updated task', classId: CB, lecturerId: LB, subjectId: SB, universityId: B, expectedVersion: 0 });
  assert.equal(response.status, 200); assert.equal(response.body.data.title, 'Updated task'); assert.equal(response.body.data.classId, C1); assert.equal(response.body.data.lecturerId, L1); assert.equal(response.body.data.universityId, A);
  assert.equal((await request('super_admin', `/data/announcements/${id(1001)}`, 'PATCH', { targetClassId: C1 })).status, 403);
});

test('maintenance authenticates first, returns 401 to guests and permits platform recovery', async () => {
  database.SystemConfig[0].isMaintenanceMode = true;
  assert.equal((await request(null, '/data/grades')).status, 401);
  assert.equal((await request('student', '/data/grades')).status, 503);
  assert.equal((await request('super_admin', '/data/universities')).status, 200);
  assert.equal((await request('super_admin', '/admin/system-config')).status, 200);
  assert.equal((await request('student', '/admin/system-config')).status, 403);
});

test('newly created user JSON excludes password hashes, reset tokens and 2FA secrets', async () => {
  const user = new models.User({ firstName: 'Test', lastName: 'Admin', email: 'test@test.example', role: 'super_admin', password: 'SecretPassword123!', resetToken: 'RESET', twoFactorSecret: 'TOTP', twoFactorRecoveryCodes: ['RECOVERY'] });
  const json = user.toJSON();
  for (const field of ['password', 'resetToken', 'twoFactorSecret', 'twoFactorRecoveryCodes']) assert.equal(json[field], undefined, field);
  const response = await request('super_admin', '/people/super-admins', 'POST', { firstName: 'New', lastName: 'Admin', email: 'new@test.example', password: 'SecretPassword123!', twoFactorSecret: 'INJECTED' });
  assert.equal(response.status, 201); assert.equal(response.body.data.password, undefined); assert.equal(response.body.data.twoFactorSecret, undefined);
});

test('password recovery fails closed without SMTP and never exposes a code', async () => {
  delete process.env.SMTP_HOST;
  process.env.EXPOSE_RESET_OTP = 'true';
  const response = await request(null, '/auth/forgot-password', 'POST', { email: seed.User[0].email });
  assert.equal(response.status, 503); assert.equal(response.body.devOtp, undefined);
});

test('public OTP guesses are rate limited and cannot bypass authentication', async () => {
  for (let attempt = 0; attempt < 10; attempt++) assert.equal((await request(null, '/auth/verify-otp', 'POST', { email: 'absent@test.example', otpCode: '000000' })).status, 400);
  assert.equal((await request(null, '/auth/verify-otp', 'POST', { email: 'absent@test.example', otpCode: '000000' })).status, 429);
});
