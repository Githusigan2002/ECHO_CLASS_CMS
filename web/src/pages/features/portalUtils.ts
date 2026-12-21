import type { ApiRecord } from '../../services/resourceService';
import type { PortalOptions } from '../../services/portalService';
import { recordId, type Field } from './portalConfig';

export function normalizePerson(record: ApiRecord): ApiRecord {
  const user = record.userId && typeof record.userId === 'object' ? record.userId as Record<string, unknown> : {};
  return { ...record, accountStatus: user.status ?? record.accountStatus ?? record.status, ...Object.fromEntries(['firstName', 'lastName', 'email', 'phone', 'address', 'username'].map(k => [k, user[k] ?? record[k] ?? ''])), name: user.name || [user.firstName, user.lastName].filter(Boolean).join(' ') || record.name || 'Unnamed account' };
}
export function relationChoices(field: Field, form: Record<string, unknown>, options: PortalOptions): ApiRecord[] {
  let choices = options[field.relation || ''] || [];
  const chain: Record<string, [string, string]> = { courseId: ['departmentId', 'departmentId'], batchId: ['courseId', 'courseId'], classId: ['batchId', 'batchId'] };
  const parent = chain[field.key];
  if (parent && form[parent[0]]) choices = choices.filter(c => recordId(c[parent[1]]) === recordId(form[parent[0]]));
  if (field.key === 'subjectId' && form.classId) {
    if (options.sessions?.length) choices = choices.filter(c => options.sessions.some(s => recordId(s.classId) === recordId(form.classId) && recordId(s.subjectId) === c._id));
    else {
      const cls = options.classes?.find(c => c._id === recordId(form.classId));
      const batch = options.batches?.find(b => b._id === recordId(cls?.batchId));
      if (batch) choices = choices.filter(c => recordId(c.courseId) === recordId(batch.courseId));
    }
  }
  if (field.key === 'subjectId' && form.studentId) {
    const student = options.students?.find(s => s._id === recordId(form.studentId));
    if (student && options.sessions?.length) choices = choices.filter(c => options.sessions.some(s => recordId(s.classId) === recordId(student.classId) && recordId(s.subjectId) === c._id));
  }
  if (field.key === 'lecturerId' && form.subjectId && options.sessions?.length) choices = choices.filter(c => options.sessions.some(s => recordId(s.subjectId) === recordId(form.subjectId) && recordId(s.lecturerId) === c._id));
  return choices;
}
export function formBody(fields: Field[], form: Record<string, unknown>): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    const value = form[field.key];
    if (field.key === 'password' && !value) continue;
    if (field.key === 'targetRoles') { body[field.key] = String(value || 'all').split(','); continue; }
    if (field.type === 'number') { body[field.key] = value === '' || value == null ? null : Number(value); continue; }
    if (field.type === 'datetime-local') { body[field.key] = value ? new Date(String(value)).toISOString() : null; continue; }
    if (field.relation || field.type === 'date') { body[field.key] = value || null; continue; }
    body[field.key] = typeof value === 'string' ? value.trim() : value;
  }
  return body;
}
export function localDateTime(value: unknown): string {
  if (!value) return '';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function recordLabel(value: unknown): string {
  if (value == null || value === '') return 'Not recorded';
  if (Array.isArray(value)) return value.map(recordLabel).join(', ');
  if (typeof value === 'object') {
    const r = value as Record<string, unknown>;
    return String(r.name || r.title || r.subject || (r.userId && typeof r.userId === 'object' ? recordLabel(r.userId) : '') || [r.firstName, r.lastName].filter(Boolean).join(' ') || r.studentId || r.lecturerId || r.code || 'Not recorded');
  }
  return String(value).replaceAll('_', ' ');
}

export function optionParents(field: Field, form: Record<string, unknown>): Record<string, string> {
  const parents: Record<string, string[]> = { departments: ['facultyId'], programmes: ['departmentId'], batches: ['courseId'], classes: ['batchId'], subjects: ['courseId', 'classId', 'studentId'], students: ['classId'], lecturers: ['departmentId', 'classId', 'subjectId'] };
  return Object.fromEntries((parents[field.relation || ''] || []).filter(key => form[key]).map(key => [key, recordId(form[key])]));
}
