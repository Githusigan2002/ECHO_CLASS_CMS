import { apiClient } from './apiClient';
import type { UserRole } from './authService';

export interface AssistantChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantChatResponse {
  success: boolean;
  data: {
    reply: string;
    role: UserRole;
  };
}

export const assistantService = {
  async sendMessage(message: string, history: AssistantChatTurn[]): Promise<{ reply: string; role: UserRole }> {
    const { data } = await apiClient.post<AssistantChatResponse>(
      '/assistant/chat',
      { message, history },
      { timeout: 30000 },
    );
    return data.data;
  },
};
