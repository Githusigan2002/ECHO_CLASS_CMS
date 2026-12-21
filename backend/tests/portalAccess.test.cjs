const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function harness(fixtures = {}) {
  const calls = [];
  const models = {};
  function model(name) {
    if (models[name]) return models[name];
    const query = (method, filter, fallback) => {
      calls.push({ name, method, filter });
      const result = fixtures[`${name}.${method}`] ?? fallback;
      const chain = { lean: async () => structuredClone(result), distinct: async () => structuredClone(result), then: (resolve, reject) => Promise.resolve(structuredClone(result)).then(resolve, reject) };
      for (const key of ['select', 'populate', 'sort', 'skip', 'limit']) chain[key] = () => chain;
      return chain;
    };
    const actual = require(`../dist/models/${name}.js`).default;
    return models[name] = {
      modelName: name, schema: actual.schema,
      updateOne: async () => ({ matchedCount: 1 }),
      find: filter => query('find', filter, []),
      findOne: filter => query('findOne', filter, null),
      findById: id => query('findById', id, null),
      countDocuments: async () => 1,
      exists: async filter => { calls.push({ name, method: 'exists', filter }); return fixtures[`${name}.exists`] ?? true; },
      create: async body => { calls.push({ name, method: 'create', body }); return body; },
      findOneAndUpdate: async (filter, body) => { calls.push({ name, method: 'update', filter, body }); return body; },
    };
  }
  const loaded = {};
  function load(relative) {
    if (loaded[relative]) return loaded[relative];
    const source = readFileSync(resolve(__dirname, '../src', relative), 'utf8');
    const moduleUrl = require('node:url').pathToFileURL(resolve(__dirname, '../dist', relative.replace(/\.ts$/, '.js'))).href;
    const { outputText } = ts.transpileModule(source.replaceAll('import.meta.url', JSON.stringify(moduleUrl)), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } });
    const exports = loaded[relative] = {};
    vm.runInNewContext(outputText, { exports, Date, console, require: name => {
      if (name === 'mongoose') return { isValidObjectId: () => true, Types: require('mongoose').Types, models, startSession: async () => ({ withTransaction: async fn => fn(), endSession: async () => {}, inTransaction: () => true }) };
      if (!name.startsWith('.')) return require(name);
      if (name.endsWith('/services/audit.js') || name === './audit.js') return { recordAudit: async (_req, event) => { calls.push({ name: 'AuditEvent', method: 'append', event }); } };
      if (name.includes('/models/')) return model(name.split('/').pop().replace('.js', ''));
      const file = resolve(resolve(__dirname, '../src', relative, '..'), name).replace(/\.js$/, '.ts');
      return load(require('node:path').relative(resolve(__dirname, '../src'), file));
    } });
    return exports;
  }
  const exports = load('controllers/resourceController.ts');
  const response = () => ({ statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
  const request = (role, resource, body = {}) => ({ user: { id: 'account', universityId: 'tenant', role }, params: { resource, id: 'record' }, query: {}, body });
  const api = Object.fromEntries(Object.entries(exports).map(([key, fn]) => [key, typeof fn !== 'function' || key === 'handleApiError' ? fn : async (req, res) => { try { return await fn(req, res); } catch (error) { return exports.handleApiError(error, req, res, () => {}); } }]));
  return { api, calls, response, request };
}

test('students see their class coursework, excluding drafts', async () => {
  const h = harness({ 'Student.findOne': { _id: 'student', classId: 'own-class' } });
  await h.api.listResources(h.request('student', 'assignments'), h.response());
  const filter = h.calls.find(c => c.name === 'Assignment' && c.method === 'find').filter;
  if (filter.$and) Object.assign(filter, filter.$and[0]);
  assert.equal(filter.universityId, 'tenant');
  assert.equal(filter.classId, 'own-class');
  assert.equal(filter.status.$in.join(','), 'published,closed');
});

test('students receive only their published grades', async () => {
  const h = harness({ 'Student.findOne': { _id: 'student', classId: 'class' } });
  await h.api.listResources(h.request('student', 'grades'), h.response());
  const filter = h.calls.find(c => c.name === 'Grade' && c.method === 'find').filter;
  if (filter.$and) Object.assign(filter, filter.$and[0]);
  assert.equal(filter.studentId, 'student');
  assert.equal(filter.status, 'published');
});

test('lecturer grade reads pair each subject with students in the assigned class', async () => {
  const h = harness({ 'Lecturer.findOne': { _id: 'lecturer' }, 'Timetable.find': [{ classId: 'c1', subjectId: 's1' }, { classId: 'c2', subjectId: 's2' }], 'Student.find': [{ _id: 'student1', classId: 'c1' }, { _id: 'student2', classId: 'c2' }] });
  await h.api.listResources(h.request('lecturer', 'grades'), h.response());
  const filter = h.calls.find(c => c.name === 'Grade' && c.method === 'find').filter;
  if (filter.$and) Object.assign(filter, filter.$and[0]);
  assert.equal(filter.$or[0].subjectId, 's1');
  assert.equal(filter.$or[0].studentId.$in.join(','), 'student1');
  assert.equal(filter.$or[1].subjectId, 's2');
  assert.equal(filter.$or[1].studentId.$in.join(','), 'student2');
});

test('notification read updates cannot rewrite message content or recipient', async () => {
  const h = harness({ 'Notification.findOne': { _id: 'record', userId: 'account', universityId: 'tenant' } });
  const res = h.response();
  await h.api.updateResource(h.request('student', 'notifications', { isRead: true, title: 'forged', userId: 'another-account' }), res);
  assert.equal(res.statusCode, 200);
  const update = h.calls.find(c => c.name === 'Notification' && c.method === 'update');
  assert.equal(update.filter.$and[0].userId, 'account');
  assert.equal(Object.keys(update.body).sort().join(','), 'isRead,readAt');
  assert.equal(update.body.isRead, true);
});

test('students cannot create grades', async () => {
  const h = harness(); const res = h.response();
  await h.api.createResource(h.request('student', 'grades', { marks: 100 }), res);
  assert.equal(res.statusCode, 403);
  assert.ok(!h.calls.some(c => c.method === 'create'));
});

test('closed coursework rejects new submissions', async () => {
  const h = harness({ 'Student.findOne': { _id: 'student', classId: 'class' }, 'Assignment.findOne': { status: 'closed' } });
  const res = h.response();
  await h.api.createResource(h.request('student', 'assignment-submissions', { assignmentId: 'task' }), res);
  assert.equal(res.statusCode, 403);
  assert.ok(!h.calls.some(c => c.method === 'create'));
});

test('submission time, identity and late status are assigned by the server', async () => {
  const h = harness({ 'Student.findOne': { _id: 'student', classId: 'class' }, 'PracticalExercise.findOne': { _id: 'task', classId: 'class', subjectId: 'subject', lecturerId: 'lecturer', status: 'published', dueDate: new Date('2020-01-01') } });
  const res = h.response();
  await h.api.createResource(h.request('student', 'practical-submissions', { practicalExerciseId: 'task', submissionText: 'Meaningful synthetic work', studentId: 'someone-else', status: 'graded', marks: 100 }), res);
  assert.equal(res.statusCode, 201);
  const saved = h.calls.find(c => c.method === 'create').body[0];
  assert.equal(saved.studentId, 'student'); assert.equal(saved.status, 'late');
  assert.ok(saved.submittedAt instanceof Date); assert.equal(saved.marks, undefined);
});

test('lecturers cannot create grades outside their assigned class and subject', async () => {
  const h = harness({ 'Lecturer.findOne': { _id: 'lecturer' }, 'Student.findOne': { _id: 'student', classId: 'other-class' }, 'Timetable.exists': false });
  const res = h.response();
  await h.api.createResource(h.request('lecturer', 'grades', { studentId: 'student', subjectId: 'subject', marks: 100 }), res);
  assert.equal(res.statusCode, 403); assert.ok(!h.calls.some(c => c.method === 'create'));
});

test('student report responses omit internal administrator notes', async () => {
  const h = harness({ 'Student.findOne': { _id: 'student', classId: 'class' }, 'HarassmentReport.find': [{ _id: 'report', subject: 'Concern', adminNotes: 'Internal notes', internalNotes: [{ message: 'Private' }], caseHistory: [{ action: 'internal-note' }], assignedHandlerUserId: 'handler' }] });
  const res = h.response(); await h.api.listResources(h.request('student', 'harassment-reports'), res);
  assert.equal(res.body.data[0].adminNotes, undefined);
  for (const field of ['internalNotes', 'caseHistory', 'assignedHandlerUserId']) assert.equal(res.body.data[0][field], undefined);
  assert.ok(h.calls.some(call => call.name === 'AuditEvent' && call.event?.scope === 'sensitive' && call.event?.action === 'case.listed'));
});

test('global announcements are filtered by recipient role and publication time', async () => {
  const h = harness({ 'Student.findOne': { _id: 'student', classId: 'class' } });
  await h.api.listResources(h.request('student', 'announcements'), h.response());
  const filter = h.calls.find(c => c.name === 'Announcement' && c.method === 'find').filter;
  const scope = filter.$and[0], audience = scope.$or[1].$and;
  assert.equal(audience[0].$or[1].universityId, null);
  const publicRules = audience[1];
  assert.equal(publicRules.targetRoles.$in.join(','), 'all,student');
  assert.ok(publicRules.publishedAt.$lte instanceof Date);
});
