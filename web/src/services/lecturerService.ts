import { apiClient } from './apiClient';

interface UserRef { firstName: string; lastName: string; name: string; email: string; phone?: string; address?: string }
interface DepartmentRef { _id: string; name: string }
interface LecturerApiRecord { _id: string; userId: UserRef | string; departmentId: DepartmentRef | string; lecturerId: string; title?: string; designation?: string; qualifications?: string; office?: string; specialization?: string; joiningDate?: string; status: 'active' | 'inactive' | 'on_leave' | 'retired'; createdAt: string }
export interface Lecturer { id: string; lecturerId: string; firstName: string; lastName: string; name: string; email: string; phone?: string; departmentId: string; department: string; designation: string; qualifications: string; office: string; joiningDate: string; status: 'Active' | 'Inactive' | 'On Leave' | 'Retired'; specialization?: string; title?: string; createdAt: string }

function mapLecturer(record: LecturerApiRecord): Lecturer {
  const statuses = { active: 'Active', inactive: 'Inactive', on_leave: 'On Leave', retired: 'Retired' } as const;
  // userId may arrive as a raw ObjectId string if the populate chain was incomplete
  const user = typeof record.userId === 'object' && record.userId !== null ? record.userId : null;
  const deptObj = typeof record.departmentId === 'object' && record.departmentId !== null ? record.departmentId : null;
  return {
    id: record._id, lecturerId: record.lecturerId,
    firstName: user?.firstName ?? '', lastName: user?.lastName ?? '',
    name: user?.name ?? (`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'Unknown Lecturer'),
    email: user?.email ?? '', phone: user?.phone,
    departmentId: deptObj?._id ?? String(record.departmentId),
    department: deptObj?.name ?? '',
    designation: record.designation || '', qualifications: record.qualifications || '',
    office: record.office || '', joiningDate: record.joiningDate || '',
    status: statuses[record.status], specialization: record.specialization, title: record.title,
    createdAt: record.createdAt,
  };
}

export const lecturerService = {
  async getLecturers(): Promise<Lecturer[]> { return (await apiClient.get<{ data: LecturerApiRecord[] }>('/people/lecturers')).data.data.map(mapLecturer); },
  async getLecturerById(id: string): Promise<Lecturer> { return mapLecturer((await apiClient.get<{ data: LecturerApiRecord }>(`/people/lecturers/${id}`)).data.data); },
  async addLecturer(data: Record<string, unknown>): Promise<void> { await apiClient.post('/people/lecturers', data); },
  async updateLecturer(id: string, data: Record<string, unknown>): Promise<void> { await apiClient.patch(`/people/lecturers/${id}`, data); },
  async deleteLecturer(id: string): Promise<void> { await apiClient.delete(`/people/lecturers/${id}`); },
};
