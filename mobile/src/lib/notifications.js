import { api } from './api';

export const notificationCategories = [
  { id: 'follows', title: 'New followers', description: 'When someone joins your circle of explorers.', icon: 'user-plus' },
  { id: 'likes', title: 'Post likes', description: 'A little appreciation for your discoveries.', icon: 'heart' },
  { id: 'helpful', title: 'Helpful votes', description: 'When your contribution helps someone else.', icon: 'thumbs-up' },
  { id: 'comments', title: 'Comments', description: 'Conversations around your posts.', icon: 'message-circle' },
  { id: 'replies', title: 'Replies', description: 'Responses to your comments.', icon: 'corner-up-left' },
  { id: 'mentions', title: 'Mentions', description: 'When an explorer mentions your username.', icon: 'at-sign' },
  { id: 'experiences', title: 'Inspired experiences', description: 'Stories linked to an original discovery of yours.', icon: 'git-branch' },
  { id: 'messages', title: 'Direct messages', description: 'New messages in your private conversations.', icon: 'send' },
  { id: 'collections', title: 'Collection activity', description: 'Interactions with the discoveries you collect.', icon: 'bookmark' },
];
export const getNotifications = (filters = {}, options = {}) => api(`/notifications?${new URLSearchParams(Object.entries({ limit: 20, ...filters }).filter(([, value]) => value !== undefined && value !== null && value !== ''))}`, options);
export const markNotificationRead = (id) => api(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH', body: {} });
export const markAllNotificationsRead = () => api('/notifications/read-all', { method: 'PATCH', body: {} });
export const getNotificationPreferences = (options = {}) => api('/users/me/notification-preferences', options);
export const updateNotificationPreferences = (preferences) => api('/users/me/notification-preferences', { method: 'PATCH', body: preferences });
export function notificationRoute(notification) {
  const reference = notification.reference;
  if (reference?.type === 'post') return `/post/${encodeURIComponent(reference.id)}`;
  if (reference?.type === 'spot') return `/spot/${encodeURIComponent(reference.id)}`;
  if (reference?.type === 'conversation') return `/conversation/${encodeURIComponent(reference.id)}`;
  if (reference?.type === 'collection') return `/collection/${encodeURIComponent(reference.id)}`;
  if ((reference?.type === 'user' || notification.type === 'follow') && notification.sender?.username) return `/user/${encodeURIComponent(notification.sender.username)}`;
  return null;
}
export const notificationIcon = (type) => ({ follow: 'user-plus', like: 'heart', helpful: 'thumbs-up', comment: 'message-circle', reply: 'corner-up-left', mention: 'at-sign', experience: 'git-branch', message: 'send', collection: 'bookmark' }[type] || 'bell');
