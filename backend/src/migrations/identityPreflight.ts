import type { mongo } from 'mongoose';

type Row = Record<string, any>;
type Exception = { collection: string; id: string; reason: string; relatedId?: string };
const roles = new Set(['super_admin', 'university_admin', 'lecturer', 'student']);
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const id = (value: unknown) => value == null ? '' : String(value);

/** Read-only M00/M01/M02 inventory. No model imports, inferred identities or writes. */
export async function identityPreflight(db: mongo.Db) {
  const collectionNames = (await db.listCollections({}, { nameOnly: true }).toArray()).map(row => row.name);
  const read = (collection: string, projection: Record<string, number> = {}) => collectionNames.includes(collection) ? db.collection(collection).find({}, { projection }).toArray() : Promise.resolve([]);
  const users = await read('users', { firstName: 1, lastName: 1, email: 1, username: 1, role: 1, status: 1, universityId: 1 });
  const students = await read('students', { userId: 1, universityId: 1, studentId: 1, registrationNo: 1, status: 1, departmentId: 1, courseId: 1, batchId: 1, classId: 1 });
  const lecturers = await read('lecturers', { userId: 1, universityId: 1, lecturerId: 1, status: 1, departmentId: 1 });
  const universities = await read('universities', { status: 1 });
  const departments = await read('departments', { universityId: 1 });
  const courses = await read('courses', { universityId: 1, departmentId: 1 });
  const batches = await read('batches', { universityId: 1, courseId: 1 });
  const classes = await read('academicclasses', { universityId: 1, batchId: 1 });
  const exceptions: Exception[] = [];
  const issue = (collection: string, row: Row, reason: string, relatedId?: unknown) => exceptions.push({ collection, id: id(row._id), reason, ...(relatedId == null ? {} : { relatedId: id(relatedId) }) });
  const duplicate = (collection: string, rows: Row[], key: (row: Row) => string) => {
    const seen = new Map<string, Row>();
    for (const row of rows) {
      const value = key(row);
      if (!value) continue;
      const previous = seen.get(value);
      if (previous && id(previous._id) !== id(row._id)) issue(collection, row, 'duplicate-business-key', previous._id);
      else seen.set(value, row);
    }
  };
  const userById = new Map(users.map(user => [id(user._id), user]));
  const universityIds = new Set(universities.map(row => id(row._id)));
  const loginIdentifiers = new Map<string, Row>();
  for (const user of users) {
    if (!roles.has(user.role)) issue('users', user, 'unrecognized-role');
    if (!['active', 'inactive'].includes(user.status)) issue('users', user, 'invalid-account-status');
    if (!text(user.firstName) || !text(user.lastName)) issue('users', user, 'missing-explicit-name');
    if (!text(user.email)) issue('users', user, 'missing-email');
    if (user.role === 'super_admin' ? user.universityId != null : !universityIds.has(id(user.universityId))) issue('users', user, 'invalid-university-link');
    for (const field of ['email', 'username']) {
      const normalized = text(user[field]).toLowerCase();
      if (!normalized) continue;
      if (user[field] !== normalized) issue('users', user, `noncanonical-${field}`);
      const previous = loginIdentifiers.get(normalized);
      // Login accepts email OR username, so cross-field collisions matter too.
      if (previous && id(previous._id) !== id(user._id)) issue('users', user, 'ambiguous-login-identifier', previous._id);
      else loginIdentifiers.set(normalized, user);
    }
  }
  for (const [collection, profiles, role] of [['students', students, 'student'], ['lecturers', lecturers, 'lecturer']] as const) {
    duplicate(collection, profiles, row => id(row.userId));
    duplicate(collection, profiles, row => text(row[role === 'student' ? 'studentId' : 'lecturerId']) ? `${id(row.universityId)}:${text(row[role === 'student' ? 'studentId' : 'lecturerId']).toUpperCase()}` : '');
    for (const profile of profiles) {
      const user = userById.get(id(profile.userId));
      if (!user) issue(collection, profile, 'missing-or-broken-user-link');
      else if (user.role !== role || id(user.universityId) !== id(profile.universityId)) issue(collection, profile, 'incompatible-user-role-or-tenant', user._id);
      if (!universityIds.has(id(profile.universityId))) issue(collection, profile, 'invalid-university-link');
      if (!text(profile[role === 'student' ? 'studentId' : 'lecturerId'])) issue(collection, profile, 'missing-profile-business-key');
      if (!(role === 'student' ? ['active', 'inactive', 'graduated'] : ['active', 'inactive', 'on_leave', 'retired']).includes(profile.status)) issue(collection, profile, 'invalid-profile-status');
      if (!departments.some(row => id(row._id) === id(profile.departmentId) && id(row.universityId) === id(profile.universityId))) issue(collection, profile, 'invalid-department-link');
      if (role === 'student') {
        const course = courses.find(row => id(row._id) === id(profile.courseId) && id(row.universityId) === id(profile.universityId) && id(row.departmentId) === id(profile.departmentId));
        const batch = batches.find(row => id(row._id) === id(profile.batchId) && id(row.universityId) === id(profile.universityId) && id(row.courseId) === id(profile.courseId));
        const academicClass = classes.find(row => id(row._id) === id(profile.classId) && id(row.universityId) === id(profile.universityId) && id(row.batchId) === id(profile.batchId));
        if (!course || !batch || !academicClass) issue(collection, profile, 'inconsistent-academic-placement');
      }
    }
  }
  duplicate('students', students, row => text(row.registrationNo) ? `${id(row.universityId)}:${text(row.registrationNo).toUpperCase()}` : '');
  for (const row of students) {
    if (row.registrationNo != null && (typeof row.registrationNo !== 'string' || row.registrationNo !== text(row.registrationNo).toUpperCase() || !text(row.registrationNo))) issue('students', row, 'registration-normalization-review-required');
  }
  for (const user of users.filter(row => ['student', 'lecturer'].includes(row.role))) {
    const profiles = user.role === 'student' ? students : lecturers;
    if (!profiles.some(row => id(row.userId) === id(user._id) && id(row.universityId) === id(user.universityId))) issue('users', user, 'missing-compatible-academic-profile');
  }
  const indexes: Record<string, unknown[]> = {};
  for (const name of ['users', 'students', 'lecturers']) indexes[name] = collectionNames.includes(name) ? await db.collection(name).indexes() : [];
  const tenants = universities.map(university => ({ universityId: id(university._id), users: users.filter(row => id(row.universityId) === id(university._id)).length, students: students.filter(row => id(row.universityId) === id(university._id)).length, lecturers: lecturers.filter(row => id(row.universityId) === id(university._id)).length }));
  const exceptionCounts: Record<string, number> = {};
  for (const exception of exceptions) exceptionCounts[exception.reason] = (exceptionCounts[exception.reason] || 0) + 1;
  return { mode: 'read-only-preflight', database: db.databaseName, collections: collectionNames.sort(), counts: { users: users.length, students: students.length, lecturers: lecturers.length }, tenants, indexes, exceptionCounts, exceptions, applyAllowed: false };
}
