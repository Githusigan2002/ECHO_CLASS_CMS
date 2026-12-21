import { ApiError } from '@/api/client';

// A server rejection is confirmed; transport failures can leave a write unknown.
export const isWriteOutcomeUncertain = (error: unknown): boolean => error instanceof ApiError
  && ['NETWORK_ERROR', 'TIMEOUT', 'SERVER_ERROR', 'UNKNOWN'].includes(error.code);
