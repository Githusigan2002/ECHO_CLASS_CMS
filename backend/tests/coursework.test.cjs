const { test, before } = require('node:test');
const assert = require('node:assert/strict');
let service, reports;
before(async () => { service = await import('../dist/services/coursework.js'); reports = await import('../dist/services/academicReports.js'); });
test('a zero mark is valid while empty, non-finite and out-of-range values are not', () => {
  assert.equal(service.finiteMark(0, 40), true);
  for (const value of [null, undefined, '', '0', NaN, Infinity, -1, 41]) assert.equal(service.finiteMark(value, 40), false);
});
test('student projection hides draft and history details while retaining an existing released zero', () => {
  const req = { user: { role: 'student' }, params: { resource: 'assignment-submissions' } };
  const result = service.visibleCoursework(req, { status: 'graded', marks: 0, feedback: 'Released', draftAssessment: { marks: 10 }, assessmentHistory: [{ marks: 10 }], assessedAt: new Date(), releasedByUserId: 'teacher' });
  assert.equal(result.marks, 0); assert.equal(result.feedback, 'Released'); assert.equal(result.submissionLocked, true);
  for (const field of ['draftAssessment', 'assessmentHistory', 'assessedAt', 'releasedByUserId']) assert.equal(result[field], undefined);
});
test('missing or stale optimistic versions cannot be treated as a current save', () => {
  assert.doesNotThrow(() => service.requireVersion(0, {}));
  for (const value of [undefined, null, '0', -1, 1, NaN]) assert.throws(() => service.requireVersion(value, { version: 0 }), /version|changed/);
});
test('CSV quoting preserves text and neutralizes formula prefixes and whitespace prefixes', () => {
  for (const value of ['=1+1', '+formula', '-formula', '@SUM(A1)', ' \t=1', '\r=2']) assert.ok(reports.csvCell(value).startsWith('"\''));
  assert.equal(reports.csvCell('plain,"quoted"'), '"plain,""quoted"""'); assert.equal(reports.csvCell(0), '"0"'); assert.equal(reports.csvCell(null), '""');
});
