import { apiClient } from './apiClient';

interface PopulatedRef { _id: string; name?: string; code?: string }
interface UserRef { _id: string; firstName: string; lastName: string; name: string; email: string; phone?: string; address?: string; status: 'active' | 'inactive' }
interface StudentApiRecord {
  _id: string; userId: UserRef; studentId: string; registrationNo?: string;
  departmentId: PopulatedRef; courseId: string | PopulatedRef; batchId: string | PopulatedRef; classId: string | PopulatedRef;
  status: 'active' | 'inactive' | 'graduated'; enrollmentDate?: string; createdAt: string;
}

export interface Student {
  id: string; studentId: string; registrationNo: string; firstName: string; lastName: string; name: string;
  email: string; phone?: string; address?: string; departmentId: string; department: string; courseId: string;
  batchId: string; classId: string; semester: string; year?: string; status: 'Active' | 'Inactive' | 'Graduated'; createdAt: string;
  gpa?: number;
}

function idOf(ref: string | PopulatedRef): string { return typeof ref === 'string' ? ref : ref._id; }
function mapStudent(record: StudentApiRecord): Student {
  // userId may arrive as a raw ObjectId string when the populate chain is incomplete
  const user = typeof record.userId === 'object' && record.userId !== null ? record.userId : null;
  const firstName = user?.firstName ?? '';
  const lastName  = user?.lastName  ?? '';
  const fullName  = user?.name      ?? (`${firstName} ${lastName}`.trim() || 'Unknown Student');
  return {
    id: record._id, studentId: record.studentId, registrationNo: record.registrationNo || '',
    firstName, lastName, name: fullName,
    email: user?.email ?? '', phone: user?.phone, address: user?.address,
    departmentId: typeof record.departmentId === 'object' ? record.departmentId._id : String(record.departmentId),
    department: typeof record.departmentId === 'object' ? (record.departmentId.name || '') : '',
    courseId: idOf(record.courseId), batchId: idOf(record.batchId), classId: idOf(record.classId), semester: '',
    status: record.status === 'graduated' ? 'Graduated' : record.status === 'inactive' ? 'Inactive' : 'Active', createdAt: record.createdAt,
  };
}

export const studentService = {
  async getStudents(): Promise<Student[]> { return (await apiClient.get<{ data: StudentApiRecord[] }>('/people/students')).data.data.map(mapStudent); },
  async getStudentById(id: string): Promise<Student> { return mapStudent((await apiClient.get<{ data: StudentApiRecord }>(`/people/students/${id}`)).data.data); },
  async addStudent(data: Record<string, unknown>): Promise<void> { await apiClient.post('/people/students', data); },
  async updateStudent(id: string, data: Record<string, unknown>): Promise<void> { await apiClient.patch(`/people/students/${id}`, data); },
  async deleteStudent(id: string): Promise<void> { await apiClient.delete(`/people/students/${id}`); },
};
