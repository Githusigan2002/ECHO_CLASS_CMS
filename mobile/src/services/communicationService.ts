import { ApiError, apiRequest } from '@/api/client';

export interface Announcement {
  _id: string;
  title: string;
  message: string;
  createdByUserId: string | { _id: string; name?: string };
  targetClassId?: string | { _id: string; name?: string; code?: string } | null;
  targetRoles: string[];
  priority: 'low' | 'normal' | 'high' | 'urgent';
  publishedAt: string;
  expiresAt?: string | null;
  createdAt: string;
}
export interface Notification {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
  relatedResource?: string | null;
  relatedEntityId?: string | null;
}
export interface Page<T> { rows: T[]; page: number; pages: number; total: number }
type Envelope<T> = { success: boolean; data: T; pagination?: { page: number; pages: number; total: number } };
export type NoticeInput = Pick<Announcement, 'title' | 'message' | 'priority'> & {
  targetClassId: string;
  targetRoles: ['student'];
  publishedAt: string;
  expiresAt: string | null;
};

function item<T extends { _id: string }>(response: Envelope<T>, label: string): T {
  if (!response.success || !response.data?._id) throw new ApiError(`${label} was not confirmed. Refresh before trying again.`, 'SERVER_ERROR');
  return response.data;
}
function page<T>(response: Envelope<T[]>, label: string): Page<T> {
  if (!response.success || !Array.isArray(response.data) || !response.pagination || !Number.isSafeInteger(response.pagination.pages)) throw new ApiError(`Invalid ${label} response.`, 'SERVER_ERROR');
  return { rows: response.data, page: response.pagination.page, pages: response.pagination.pages, total: response.pagination.total };
}
const id = (value: string) => encodeURIComponent(value);

export const communicationService = {
  async announcements(pageNumber = 1): Promise<Page<Announcement>> {
    return page(await apiRequest<Envelope<Announcement[]>>(`/data/announcements?page=${pageNumber}&limit=20&sort=createdAt&order=desc`, { authenticated: true }), 'announcements');
  },
  async announcement(value: string): Promise<Announcement> {
    return item(await apiRequest<Envelope<Announcement>>(`/data/announcements/${id(value)}`, { authenticated: true }), 'Announcement');
  },
  async saveAnnouncement(value: string | null, input: NoticeInput): Promise<Announcement> {
    return item(await apiRequest<Envelope<Announcement>>(value ? `/data/announcements/${id(value)}` : '/data/announcements', { authenticated: true, method: value ? 'PATCH' : 'POST', body: input }), 'Announcement save');
  },
  async notifications(pageNumber = 1): Promise<Page<Notification>> {
    return page(await apiRequest<Envelope<Notification[]>>(`/data/notifications?page=${pageNumber}&limit=20&sort=createdAt&order=desc`, { authenticated: true }), 'notifications');
  },
  async notification(value: string): Promise<Notification> {
    return item(await apiRequest<Envelope<Notification>>(`/data/notifications/${id(value)}`, { authenticated: true }), 'Notification');
  },
  async setRead(value: string, isRead: boolean): Promise<Notification> {
    return item(await apiRequest<Envelope<Notification>>(`/data/notifications/${id(value)}`, { authenticated: true, method: 'PATCH', body: { isRead } }), 'Read status');
  },
  async unread(): Promise<number> {
    const response = await apiRequest<Envelope<{ unread: number }>>('/communications/notifications/unread', { authenticated: true });
    if (!response.success || !Number.isSafeInteger(response.data?.unread) || response.data.unread < 0) throw new ApiError('Invalid unread count.', 'SERVER_ERROR');
    return response.data.unread;
  },
  async destination(value: string): Promise<string> {
    const response = await apiRequest<Envelope<{ path: string }>>(`/communications/notifications/${id(value)}/destination`, { authenticated: true });
    if (!response.success || typeof response.data?.path !== 'string') throw new ApiError('Destination is unavailable.', 'SERVER_ERROR');
    return response.data.path;
  },
};
