const objectId = '[a-fA-F0-9]{24}';
const detailPath = new RegExp(`^/(post|spot|collection|conversation)/(${objectId})$`);
const userPath = /^\/user\/([a-zA-Z0-9_.]{3,24})$/;
const resetListeners = new Set();
export function onNavigationIntentReset(listener) { resetListeners.add(listener); return () => resetListeners.delete(listener); }
export function resetNavigationIntents() { resetListeners.forEach((listener) => listener()); }

// External links can open existing content only. They never initiate a compose,
// follow, payment, upload, or account operation, and cannot supply arbitrary URLs.
export function safeDestination(path) {
  if (typeof path !== 'string' || path.length > 180 || /[?#\\%\u0000-\u0020]/.test(path)) return null;
  const detail = path.match(detailPath);
  if (detail) return { path: `/${detail[1]}/${detail[2].toLowerCase()}`, requiresAuth: detail[1] !== 'collection' };
  const user = path.match(userPath);
  if (user) return { path: `/user/${user[1].toLowerCase()}`, requiresAuth: true };
  return null;
}

export function parseAppLink(value, { webOrigin, publicUrl, expoUrl } = {}) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash) return null;
    let path;
    if (url.protocol === 'offbeat:') path = `/${url.hostname}${url.pathname}`.replace(/^\/\//, '/');
    else if (['exp:', 'exps:'].includes(url.protocol)) {
      const base = new URL(expoUrl);
      if (url.protocol !== base.protocol || url.host !== base.host) return null;
      if (!url.pathname.startsWith('/--/')) return null;
      path = url.pathname.slice(3);
    } else if (['https:', 'http:'].includes(url.protocol)) {
      const origins = [webOrigin, publicUrl].filter(Boolean).map((origin) => new URL(origin).origin);
      if (!origins.includes(url.origin)) return null;
      path = url.pathname;
    } else return null;
    return safeDestination(path);
  } catch { return null; }
}

export function notificationIntent(data) {
  if (!data || typeof data !== 'object') return null;
  const validId = new RegExp(`^${objectId}$`);
  if (!validId.test(data.notificationId || '') || !validId.test(data.recipientId || '')) return null;
  return { kind: 'notification', id: data.notificationId.toLowerCase(), recipientId: data.recipientId.toLowerCase(), path: '/notifications', requiresAuth: true };
}

export function destinationForNotification(notification) {
  const ref = notification?.reference;
  if (!ref) return '/notifications';
  if (ref.type === 'user') return safeDestination(`/user/${notification.sender?.username || ''}`)?.path || '/notifications';
  return safeDestination(`/${ref.type}/${ref.id}`)?.path || '/notifications';
}

// A one-item queue bounds work and makes a newer link, account change, or user
// navigation win over a delayed cold-start response or notification lookup.
export function createIntentQueue() {
  let revision = 0;
  let pending = null;
  const seen = new Set();
  const rememberResponse = (key) => { if (!key || seen.has(key)) return false; seen.add(key); if (seen.size > 32) seen.delete(seen.values().next().value); return true; };
  return {
    revision: () => revision,
    peek: () => pending,
    rememberResponse,
    put(intent, { initialRevision, responseKey } = {}) {
      if (!intent || (initialRevision !== undefined && initialRevision !== revision) || (responseKey && seen.has(responseKey))) return false;
      if (responseKey) rememberResponse(responseKey);
      pending = { ...intent, revision: ++revision };
      return true;
    },
    clear(expectedRevision) {
      if (expectedRevision !== undefined && pending?.revision !== expectedRevision) return false;
      pending = null; revision++; return true;
    },
    matches(expectedRevision, userId) {
      return pending?.revision === expectedRevision && (!pending.recipientId || pending.recipientId === userId);
    },
  };
}
