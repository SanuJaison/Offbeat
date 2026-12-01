import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { api, apiClient } from '../lib/api';
import { clearDeviceNotifications, notificationSDK, openNotificationSettings, permissionSummary, pushCapability, runDeviceOperation } from '../lib/push-native';
import { registerForPush, withPushTimeout } from '../lib/push-registration';
import { useSession } from './SessionProvider';

const PushContext = createContext(null);
export function PushProvider({ children }) {
  const { status, user } = useSession();
  const capability = useMemo(pushCapability, []);
  const [state, setState] = useState({ loading: false, busy: false, enabled: false, available: false, permission: null, error: '' });
  const operation = useRef(0); const lock = useRef(false); const mounted = useRef(true);
  const session = useRef({ status, id: user?.id }); session.current = { status, id: user?.id };
  const enabledRef = useRef(false);
  const nativeToken = useRef(null); const rotationRetry = useRef(null); const enableRef = useRef(null);
  const current = useCallback((revision, generation, id) => mounted.current && revision === operation.current && generation === apiClient.getGeneration() && session.current.status === 'authenticated' && session.current.id === id, []);

  const refresh = useCallback(async () => {
    if (!capability.supported || session.current.status !== 'authenticated' || lock.current) return;
    const revision = ++operation.current; const generation = apiClient.getGeneration(); const id = session.current.id;
    setState((old) => ({ ...old, loading: true, error: '' }));
    try {
      const [server, sdk] = await Promise.all([api('/users/me/push-devices'), notificationSDK()]);
      const permission = sdk ? permissionSummary(await sdk.getPermissionsAsync(), sdk) : null;
      if (!current(revision, generation, id)) return;
      enabledRef.current = server.enabled === true;
      setState((old) => ({ ...old, loading: false, available: server.available === true && server.projectId === capability.projectId, enabled: server.enabled === true, permission, error: '' }));
      if (server.enabled && permission?.granted && rotationRetry.current) enableRef.current?.({ prompt: false, registrationId: rotationRetry.current });
    } catch (failure) { if (current(revision, generation, id)) setState((old) => ({ ...old, loading: false, error: failure.message || 'Couldn’t check phone notifications. Try again.' })); }
  }, [capability, current]);

  const enable = useCallback(async ({ prompt = true, registrationId = rotationRetry.current } = {}) => {
    if (!capability.supported || session.current.status !== 'authenticated' || lock.current) return;
    lock.current = true;
    const revision = ++operation.current; const generation = apiClient.getGeneration(); const id = session.current.id;
    setState((old) => ({ ...old, busy: true, error: '' }));
    try {
      const sdk = await notificationSDK();
      const result = await registerForPush({
        isCurrent: () => current(revision, generation, id),
        getStatus: () => api('/users/me/push-devices'),
        prepare: async (server) => {
          if (server.projectId !== capability.projectId) throw new Error('Phone notifications aren’t ready in this version yet.');
          if (Platform.OS === 'android') await sdk.setNotificationChannelAsync('offbeat-activity', { name: 'Offbeat activity', importance: sdk.AndroidImportance.DEFAULT, sound: 'default' });
        },
        permission: async () => permissionSummary(await sdk.getPermissionsAsync(), sdk),
        requestPermission: async () => permissionSummary(await sdk.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } }), sdk),
        getToken: () => runDeviceOperation(async () => { if (!current(revision, generation, id)) throw new Error('Your session changed. Please try again.'); return (await withPushTimeout(() => sdk.getExpoPushTokenAsync({ projectId: capability.projectId }))).data; }),
        register: (expoPushToken) => api('/users/me/push-devices', { method: 'POST', body: { expoPushToken, platform: Platform.OS, projectId: capability.projectId, ...(registrationId ? { registrationId } : {}) } }), prompt,
      });
      if (current(revision, generation, id)) { if (rotationRetry.current === registrationId) rotationRetry.current = null; enabledRef.current = result.enabled === true; setState({ loading: false, busy: false, enabled: result.enabled === true, available: result.available === true, permission: result.permission, error: '' }); }
    } catch (failure) {
      if (current(revision, generation, id)) setState((old) => ({ ...old, busy: false, permission: failure.permission || old.permission, error: failure.code?.startsWith('ERR_NOTIFICATIONS') ? 'We couldn’t connect phone notifications. Check your connection and try again.' : failure.message || 'Phone notifications couldn’t be enabled. Try again.' }));
    } finally {
      if (revision === operation.current) {
        lock.current = false;
        if (enabledRef.current && rotationRetry.current && rotationRetry.current !== registrationId) enableRef.current?.({ prompt: false, registrationId: rotationRetry.current });
      }
    }
  }, [capability, current]);
  enableRef.current = enable;

  const disable = useCallback(async () => {
    if (lock.current || session.current.status !== 'authenticated') return;
    lock.current = true;
    const revision = ++operation.current; const generation = apiClient.getGeneration(); const id = session.current.id;
    setState((old) => ({ ...old, busy: true, error: '' }));
    try {
      const data = await api('/users/me/push-devices', { method: 'DELETE', body: {} });
      if (!current(revision, generation, id)) return;
      enabledRef.current = false; rotationRetry.current = null;
      setState((old) => ({ ...old, enabled: data.enabled === true, busy: false }));
      await clearDeviceNotifications(() => current(revision, generation, id));
    } catch (failure) { if (current(revision, generation, id)) setState((old) => ({ ...old, busy: false, error: failure.message })); }
    finally { if (revision === operation.current) lock.current = false; }
  }, [current]);

  useEffect(() => {
    mounted.current = true; operation.current++; lock.current = false; enabledRef.current = false; rotationRetry.current = null;
    setState({ loading: false, busy: false, enabled: false, available: false, permission: null, error: '' });
    if (status === 'authenticated') refresh();
    return () => { operation.current++; lock.current = false; };
  }, [status, user?.id, refresh]);
  useEffect(() => () => { mounted.current = false; operation.current++; }, []);
  useEffect(() => {
    let alive = true; let tokenSubscription;
    notificationSDK().then((sdk) => {
      if (!alive || !sdk) return;
      sdk.setNotificationHandler({ handleNotification: async (notification) => {
        const belongs = session.current.status === 'authenticated' && notification.request.content.data?.recipientId === session.current.id;
        return { shouldShowBanner: belongs, shouldShowList: belongs, shouldPlaySound: false, shouldSetBadge: false };
      } });
      tokenSubscription = sdk.addPushTokenListener((token) => {
        const signature = JSON.stringify(token);
        if (signature === nativeToken.current) return;
        nativeToken.current = signature;
        if (!enabledRef.current) return;
        // This is an idempotency generation marker, never an authentication secret.
        const registrationId = `rotation_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
        rotationRetry.current = registrationId;
        enableRef.current?.({ prompt: false, registrationId });
      });
    }).catch(() => {});
    const listener = AppState.addEventListener('change', (next) => { if (next === 'active') refresh(); });
    return () => { alive = false; tokenSubscription?.remove(); listener.remove(); };
  }, [enable, refresh]);
  const openSettings = useCallback(async () => { try { await openNotificationSettings(); } catch { setState((old) => ({ ...old, error: 'Device settings couldn’t be opened. Open your phone’s Settings app to change notification access.' })); } }, []);
  const value = useMemo(() => ({ ...state, capability, refresh, enable, disable, openSettings }), [state, capability, refresh, enable, disable, openSettings]);
  return <PushContext.Provider value={value}>{children}</PushContext.Provider>;
}
export function usePush() { const value = useContext(PushContext); if (!value) throw new Error('Push controls require their provider.'); return value; }
