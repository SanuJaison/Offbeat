import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { router, usePathname, useRootNavigationState } from 'expo-router';
import { api, apiClient } from '../lib/api';
import { createIntentQueue, destinationForNotification, notificationIntent, onNavigationIntentReset, parseAppLink } from '../lib/navigation-intents';
import { initialNotificationResponse, notificationSDK } from '../lib/push-native';
import { useSession } from './SessionProvider';

const IntentContext = createContext(null);
export function NavigationIntentProvider({ children }) {
  const { user, status } = useSession();
  const pathname = usePathname(); const navigation = useRootNavigationState();
  const queue = useRef(createIntentQueue());
  const [pending, setPending] = useState(null); const [ready, setReady] = useState(false);
  const pathRef = useRef(pathname); pathRef.current = pathname;
  const sessionRef = useRef({ userId: user?.id, status }); sessionRef.current = { userId: user?.id, status };
  const request = useRef(null);
  const resolving = useRef(null);
  const sync = useCallback(() => setPending(queue.current.peek()), []);
  const accept = useCallback((intent, options) => { if (queue.current.put(intent, options)) { request.current?.abort(); sync(); } }, [sync]);
  const clear = useCallback((revision) => { if (queue.current.clear(revision)) { request.current?.abort(); sync(); } }, [sync]);
  useEffect(() => onNavigationIntentReset(() => clear()), [clear]);
  const linkOptions = useMemo(() => ({ webOrigin: Platform.OS === 'web' ? globalThis.location?.origin : undefined, publicUrl: process.env.EXPO_PUBLIC_WEB_URL, expoUrl: Linking.createURL('/') }), []);
  const acceptResponse = useCallback((response, options = {}) => {
    if (response?.actionIdentifier !== 'expo.modules.notifications.actions.DEFAULT') return;
    const intent = notificationIntent(response.notification?.request?.content?.data);
    if (intent) accept(intent, { ...options, responseKey: `${response.notification.request.identifier}:${response.actionIdentifier}` });
    notificationSDK().then((sdk) => sdk?.clearLastNotificationResponse()).catch(() => {});
  }, [accept]);

  useEffect(() => {
    let alive = true; let subscription; let timeout; let initialTimedOut = false; let initialUrl = null;
    const initialRevision = queue.current.revision();
    const initial = Promise.all([Linking.getInitialURL().then((url) => { initialUrl = url; return url; }).catch(() => null), initialNotificationResponse()]);
    const attachResponses = async () => {
      const sdk = await notificationSDK();
      if (!alive || !sdk) return;
      const latest = sdk.getLastNotificationResponse();
      if (initialTimedOut && latest?.notification?.request?.identifier) {
        // Startup already yielded to the user: never replay an old native tap
        // when a slow bridge finally becomes available.
        queue.current.rememberResponse(`${latest.notification.request.identifier}:${latest.actionIdentifier}`);
        sdk.clearLastNotificationResponse();
      }
      subscription = sdk.addNotificationResponseReceivedListener(acceptResponse);
      if (!initialTimedOut && latest) acceptResponse(latest);
    };
    // Successful reads proceed immediately. A native bridge that never responds
    // must not hold the splash/first screen indefinitely or redirect much later.
    Promise.race([initial, new Promise((resolve) => { timeout = setTimeout(() => { initialTimedOut = true; resolve([initialUrl, null]); }, 3000); })]).then(([url, response]) => {
      if (!alive) return;
      const intent = parseAppLink(url, linkOptions);
      if (intent) {
        // An explicit shared link takes precedence over a cached notification
        // response left by an earlier launch (including a different account).
        if (response?.notification?.request?.identifier) queue.current.rememberResponse(`${response.notification.request.identifier}:${response.actionIdentifier}`);
        accept({ kind: 'path', ...intent }, { initialRevision });
        if (response) notificationSDK().then((sdk) => sdk?.clearLastNotificationResponse()).catch(() => {});
      } else if (response) acceptResponse(response, { initialRevision });
    }).catch(() => {}).finally(() => { clearTimeout(timeout); if (alive) { setReady(true); attachResponses().catch(() => {}); } });
    const links = Linking.addEventListener('url', ({ url }) => { const intent = parseAppLink(url, linkOptions); if (intent) accept({ kind: 'path', ...intent }); });
    return () => { alive = false; clearTimeout(timeout); links.remove(); subscription?.remove(); request.current?.abort(); };
  }, [accept, acceptResponse, linkOptions]);

  useEffect(() => {
    if (!ready || !navigation?.key || !pending || ['loading', 'offline'].includes(status)) return;
    if (pending.requiresAuth && status !== 'authenticated') return;
    if (pending.recipientId && pending.recipientId !== user?.id) { clear(pending.revision); return; }
    if (pending.kind === 'path') {
      if (pathname === pending.path) clear(pending.revision);
      else router.replace(pending.path);
      return;
    }
    // Land in the inbox first. Resolving a notification may involve the network;
    // changing screens after this point wins over its eventual response.
    if (pathname !== '/notifications') {
      if (resolving.current === pending.revision) clear(pending.revision);
      else router.replace('/notifications');
      return;
    }
    resolving.current = pending.revision;
    const controller = new AbortController(); request.current = controller;
    const generation = apiClient.getGeneration();
    const active = () => !controller.signal.aborted && sessionRef.current.status === 'authenticated' && generation === apiClient.getGeneration() && queue.current.matches(pending.revision, sessionRef.current.userId) && pathRef.current === '/notifications';
    api(`/notifications/${pending.id}/read`, { method: 'PATCH', body: {}, signal: controller.signal }).then(({ notification }) => {
      if (!active()) return;
      const path = destinationForNotification(notification);
      clear(pending.revision);
      if (path !== '/notifications') router.replace(path);
    }).catch(() => { if (active()) clear(pending.revision); });
    return () => { controller.abort(); };
  }, [pending, pathname, ready, navigation?.key, status, user?.id, clear]);

  const value = useMemo(() => ({ ready, resumePath: pending && (!pending.recipientId || !user?.id || pending.recipientId === user.id) ? pending.path : null, clear }), [ready, pending, user?.id, clear]);
  return <IntentContext.Provider value={value}>{children}</IntentContext.Provider>;
}
export function useNavigationIntent() { const value = useContext(IntentContext); if (!value) throw new Error('Navigation intents require their provider.'); return value; }
