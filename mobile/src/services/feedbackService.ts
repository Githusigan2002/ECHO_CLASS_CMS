import { ApiError, apiRequest } from '@/api/client';

export interface FeedbackPeriod {
  _id: string;
  subjectName: string;
  lecturerName: string;
  label: string;
  academicYear: string;
  semester: number;
  opensAt: string;
  closesAt: string;
  state: string;
  submitted?: boolean;
}

export interface FeedbackPage {
  rows: FeedbackPeriod[];
  page: number;
  pages: number;
  total: number;
}

export interface FeedbackScores {
  rating: number;
  teachingQuality: number;
  communication: number;
  comments: string;
}

export interface FinalRatings {
  rating: number;
  teachingQuality: number;
  communication: number;
}

interface Envelope<T> { success: boolean; data: T }

export const feedbackService = {
  async periods(page = 1): Promise<FeedbackPage> {
    const response = await apiRequest<Envelope<unknown> & { pagination?: { page: number; pages: number; total: number } }>(
      `/feedback/periods?page=${page}&limit=10`, { authenticated: true },
    );
    if (!response.success || !Array.isArray(response.data) || !response.pagination || !Number.isSafeInteger(response.pagination.pages)) {
      throw new ApiError('Invalid feedback periods response.', 'SERVER_ERROR');
    }
    return { rows: response.data as FeedbackPeriod[], page: response.pagination.page, pages: response.pagination.pages, total: response.pagination.total };
  },

  async submit(periodId: string, scores: FeedbackScores): Promise<void> {
    const response = await apiRequest<Envelope<{ accepted: boolean }>>(`/feedback/periods/${encodeURIComponent(periodId)}/responses`, {
      authenticated: true, method: 'POST', body: scores,
    });
    if (!response.success || response.data?.accepted !== true) throw new ApiError('Feedback receipt was invalid. Check participation before retrying.', 'SERVER_ERROR');
  },

  async aggregate(periodId: string): Promise<FinalRatings | null> {
    const response = await apiRequest<Envelope<{ available: boolean; ratings: FinalRatings | null }>>(
      `/feedback/periods/${encodeURIComponent(periodId)}/aggregate`, { authenticated: true },
    );
    if (!response.success || !response.data || typeof response.data.available !== 'boolean') throw new ApiError('Invalid feedback summary response.', 'SERVER_ERROR');
    if (!response.data.available) return null;
    const ratings = response.data.ratings;
    if (!ratings || !['rating', 'teachingQuality', 'communication'].every(key => Number.isFinite(ratings[key as keyof FinalRatings]))) {
      throw new ApiError('Invalid feedback summary response.', 'SERVER_ERROR');
    }
    return ratings;
  },
};
