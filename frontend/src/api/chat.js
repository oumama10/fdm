import { apiClient } from './axios';

export async function sendChatMessage(message) {
  const res = await apiClient.post('/chat/query/', { message });
  return res.data;
}
