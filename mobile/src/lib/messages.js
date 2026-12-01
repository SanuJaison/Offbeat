import { api } from './api';

const query = (filters) => new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== undefined && value !== null && value !== '')).toString();
export const getConversations = (filters = {}, options = {}) => api(`/conversations?${query({ limit: 20, ...filters })}`, options);
export const startConversation = (participantId) => api('/conversations', { method: 'POST', body: { participantId } });
export const getMessages = (id, filters = {}, options = {}) => api(`/conversations/${encodeURIComponent(id)}/messages?${query({ limit: 30, ...filters })}`, options);
export const sendMessage = (id, body) => api(`/conversations/${encodeURIComponent(id)}/messages`, { method: 'POST', body });
export const markConversationRead = (id, lastReadMessageId) => api(`/conversations/${encodeURIComponent(id)}/read`, { method: 'PATCH', body: { lastReadMessageId } });
export function otherParticipant(conversation, viewerId) { return conversation?.otherParticipant || conversation?.participants?.find((person) => person.id !== viewerId); }
export function messagePreview(message) { return message?.content || (message?.sharedPost ? 'Shared a discovery' : message?.sharedSpot ? 'Shared a place' : message?.sharedUnavailable ? 'A shared discovery is no longer available' : 'Say the first hello.'); }
export function messageKey() { return `message_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`; }
export function mergeMessages(current, incoming) {
  const unique = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => unique.set(message.id, message));
  return [...unique.values()].sort((a, b) => (Number.isSafeInteger(a.sequence) && Number.isSafeInteger(b.sequence) ? b.sequence - a.sequence : 0) || new Date(b.createdAt) - new Date(a.createdAt) || b.id.localeCompare(a.id));
}
export function activityTime(value) {
  if (!value) return '';
  const date = new Date(value); if (!Number.isFinite(date.getTime())) return '';
  const age = Math.max(0, Date.now() - date.getTime());
  if (age < 60000) return 'Just now';
  if (age < 3600000) return `${Math.floor(age / 60000)}m`;
  if (age < 86400000) return `${Math.floor(age / 3600000)}h`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
