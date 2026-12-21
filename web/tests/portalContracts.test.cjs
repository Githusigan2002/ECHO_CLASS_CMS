const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, dependencies = {}) {
  const exports = {};
  const source = readFileSync(resolve(__dirname, '../src/pages/features', file), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  vm.runInNewContext(outputText, { exports, URL, Date, require: name => {
    if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  return exports;
}
const config = load('portalConfig.ts');
const utils = load('portalUtils.ts', { './portalConfig': config });
const modelNames = { universities: 'University', faculties: 'Faculty', departments: 'Department', programmes: 'Course', batches: 'Batch', classes: 'AcademicClass', subjects: 'Subject', timetables: 'Timetable', attendance: 'Attendance', assignments: 'Assignment', practicals: 'PracticalExercise', resources: 'LearningResource', grades: 'Grade', feedback: 'Feedback', 'harassment-reports': 'HarassmentReport', announcements: 'Announcement', notifications: 'Notification', students: 'Student', lecturers: 'Lecturer', 'assignment-submissions': 'AssignmentSubmission', 'practical-submissions': 'PracticalSubmission' };

test('every form field and selectable enum is supported by the actual backend schema', async () => {
  const User = (await import(pathToFileURL(resolve(__dirname, '../../backend/dist/models/User.js')))).default;
  for (const [resource, definition] of Object.entries(config.portalDefinitions)) {
    const model = (await import(pathToFileURL(resolve(__dirname, `../../backend/dist/models/${modelNames[resource]}.js`)))).default;
    for (const field of definition.fields) {
      const path = model.schema.path(field.key) || (definition.people && User.schema.path(field.key));
      assert.ok(path, `${resource}.${field.key} must persist in a backend schema`);
      const enums = path.enumValues?.length ? path.enumValues : path.caster?.enumValues || [];
      for (const option of field.options || []) if (enums.length) assert.ok(enums.includes(option), `${resource}.${field.key}: invalid enum ${option}`);
    }
  }
});

test('every navigation entry has a real route', () => {
  const app = readFileSync(resolve(__dirname, '../src/App.tsx'), 'utf8');
  for (const [portal, navigation] of Object.entries(config.portalNavigation)) for (const [path] of navigation) assert.ok(app.includes(`path="/${portal}/${path}"`), `Missing ${portal}/${path}`);
});

test('student forms cannot set grades, review notes or workflow status', () => {
  for (const resource of ['assignment-submissions', 'practical-submissions', 'harassment-reports']) {
    const keys = config.fieldsFor(resource, 'student', false).map(field => field.key);
    for (const forbidden of ['marks', 'feedback', 'status', 'adminNotes']) assert.ok(!keys.includes(forbidden), `${resource} exposes ${forbidden}`);
  }
});

test('lecturer assessment forms expose assessment fields only', () => {
  assert.equal(config.fieldsFor('assignment-submissions', 'lecturer', true).map(f => f.key).join(','), 'marks,feedback,status');
  assert.ok(!config.fieldsFor('assignments', 'lecturer', false).some(f => f.key === 'lecturerId'));
});

test('unrecorded optional marks remain missing while a real zero is preserved', () => {
  const field = [{ key: 'marks', label: 'Marks', type: 'number' }];
  assert.equal(utils.formBody(field, { marks: '' }).marks, null);
  assert.equal(utils.formBody(field, { marks: '0' }).marks, 0);
});

test('dependent choices restrict programmes and taught subjects', () => {
  const options = { programmes: [{ _id: 'p1', departmentId: 'd1' }, { _id: 'p2', departmentId: 'd2' }], subjects: [{ _id: 's1' }, { _id: 's2' }], sessions: [{ _id: 't1', classId: 'c1', subjectId: 's1' }] };
  assert.equal(utils.relationChoices({ key: 'courseId', relation: 'programmes' }, { departmentId: 'd1' }, options).map(r => r._id).join(','), 'p1');
  assert.equal(utils.relationChoices({ key: 'subjectId', relation: 'subjects' }, { classId: 'c1' }, options).map(r => r._id).join(','), 's1');
});

test('file and resource links permit only HTTP or HTTPS', () => {
  assert.equal(config.safeUrl('javascript:alert(1)'), null);
  assert.equal(config.safeUrl('data:text/html,test'), null);
  assert.equal(config.safeUrl('https://example.edu/material.pdf'), 'https://example.edu/material.pdf');
});

test('datetime editing round-trips the stored instant in the local timezone', () => {
  const instant = '2026-10-15T09:30:00.000Z';
  const local = utils.localDateTime(instant);
  assert.equal(utils.formBody([{ key: 'dueDate', type: 'datetime-local' }], { dueDate: local }).dueDate, instant);
});
