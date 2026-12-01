import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, apiClient, ApiError } from '../lib/api';
import { avatarFormData } from '../lib/media';
import { readSession, removeSession, writeSession } from './storage';
import { activateSaved, clearSaved, syncSavedPosts } from '../lib/saved-cache';
import { clearDeviceNotifications } from '../lib/push-native';
import { resetNavigationIntents } from '../lib/navigation-intents';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [offlineOwnerId, setOfflineOwnerId] = useState(null);
  const tokensRef = useRef(null);
  const mounted = useRef(true);
  const bootstrapId = useRef(0);
  const profileRevision = useRef(0);
  const profileReadId = useRef(0);

  const current = useCallback((generation) => mounted.current && generation === apiClient.getGeneration(), []);

  const clear = useCallback(async () => {
    const generation = apiClient.invalidateSession();
    clearDeviceNotifications(() => generation === apiClient.getGeneration() && !apiClient.getAccessToken()).catch(() => {});
    bootstrapId.current += 1;
    tokensRef.current = null;
    const clearReadingCopy = clearSaved();
    if (mounted.current) {
      setUser(null);
      setStatus('guest');
      setError(null);
      setOfflineOwnerId(null);
    }
    await Promise.allSettled([removeSession(), clearReadingCopy]);
  }, []);

  const apply = useCallback(async (data, generation) => {
    if (!current(generation)) throw new ApiError('Your session changed. Please try again.', { code: 'session_changed' });
    await writeSession({ ...data.tokens, userId: data.user.id });
    if (!current(generation)) throw new ApiError('Your session changed. Please try again.', { code: 'session_changed' });
    tokensRef.current = { ...data.tokens, userId: data.user.id };
    activateSaved(data.user.id).catch(() => {});
    apiClient.setAccessToken(data.tokens.accessToken);
    setUser(data.user);
    setStatus('authenticated');
    setError(null);
    setOfflineOwnerId(data.user.id);
    return data.user;
  }, [current]);

  const refresh = useCallback(async () => {
    const generation = apiClient.getGeneration();
    const refreshToken = tokensRef.current?.refreshToken;
    if (!refreshToken) throw new ApiError('Please sign in to continue.', { status: 401, code: 'unauthorized' });
    try {
      const data = await api('/auth/refresh', { method: 'POST', body: { refreshToken }, auth: false });
      await apply(data, generation);
      return data.tokens.accessToken;
    } catch (failure) {
      if (current(generation) && failure.status === 401) await clear();
      throw failure;
    }
  }, [apply, clear, current]);

  const retry = useCallback(async () => {
    const id = ++bootstrapId.current;
    const generation = apiClient.getGeneration();
    setStatus('loading');
    setError(null);
    try {
      const stored = tokensRef.current || await readSession();
      if (!current(generation) || id !== bootstrapId.current) return;
      if (!stored) {
        setUser(null);
        setStatus('guest');
        return;
      }
      tokensRef.current = stored;
      setOfflineOwnerId(stored.userId || null);
      apiClient.setAccessToken(stored.accessToken);
      const data = await api('/auth/me');
      if (!current(generation) || id !== bootstrapId.current) return;
      tokensRef.current = { ...tokensRef.current, userId: data.user.id };
      writeSession(tokensRef.current).catch(() => {});
      activateSaved(data.user.id).catch(() => {});
      setOfflineOwnerId(data.user.id);
      setUser(data.user);
      setStatus('authenticated');
    } catch (failure) {
      if (!current(generation) || id !== bootstrapId.current) return;
      if (failure.status === 401) await clear();
      else {
        // Network and server outages must not destroy a valid saved session.
        setError(failure);
        setStatus('offline');
      }
    }
  }, [clear, current]);

  useEffect(() => {
    mounted.current = true;
    apiClient.setRefreshHandler(refresh);
    retry();
    return () => {
      mounted.current = false;
      bootstrapId.current += 1;
      apiClient.setRefreshHandler(null);
    };
  }, [refresh, retry]);

  const authenticate = useCallback(async (path, payload) => {
    const generation = apiClient.invalidateSession();
    bootstrapId.current += 1;
    tokensRef.current = null;
    // A failed replacement sign-in must not revive an older persisted session.
    await Promise.all([removeSession(), clearSaved().catch(() => {})]);
    setOfflineOwnerId(null);
    if (!current(generation)) throw new ApiError('Your session changed. Please try again.', { code: 'session_changed' });
    const data = await api(path, { method: 'POST', body: payload, auth: false });
    return apply(data, generation);
  }, [apply, current]);

  const signIn = useCallback((payload) => authenticate('/auth/login', payload), [authenticate]);
  const signUp = useCallback((payload) => authenticate('/auth/register', payload), [authenticate]);

  const signOut = useCallback(async () => {
    resetNavigationIntents();
    const refreshToken = tokensRef.current?.refreshToken;
    await clear();
    // Forget this device immediately; server revocation is best effort offline.
    if (refreshToken) {
      api('/auth/logout', { method: 'POST', body: { refreshToken }, auth: false }).catch(() => {});
    }
  }, [clear]);

  const deleteAccount = useCallback(async (password) => {
    const generation = apiClient.getGeneration();
    await api('/users/me', { method: 'DELETE', body: { password }, timeoutMs: 60000 });
    if (current(generation)) { resetNavigationIntents(); await clear(); }
  }, [clear, current]);

  useEffect(() => {
    if (status === 'authenticated' && user?.id) syncSavedPosts(user.id).catch(() => {});
  }, [status, user?.id]);

  const updateProfile = useCallback(async (payload) => {
    const generation = apiClient.getGeneration();
    profileRevision.current++;
    try {
      const data = await api('/users/me', { method: 'PATCH', body: payload });
      if (current(generation)) setUser(data.user);
      return data.user;
    } finally { profileRevision.current++; }
  }, [current]);

  const refreshUser = useCallback(async () => {
    const generation = apiClient.getGeneration();
    const revision = profileRevision.current;
    const readId = ++profileReadId.current;
    const data = await api('/auth/me');
    if (current(generation) && revision === profileRevision.current && readId === profileReadId.current) setUser(data.user);
    return data.user;
  }, [current]);

  const uploadAvatar = useCallback(async (asset) => {
    const generation = apiClient.getGeneration();
    profileRevision.current++;
    try {
      const body = await avatarFormData(asset);
      if (!current(generation)) throw new ApiError('Your session changed. Please try again.', { code: 'session_changed' });
      const data = await api('/users/me/avatar', { method: 'POST', body });
      if (current(generation)) setUser(data.user);
      return data.user;
    } finally { profileRevision.current++; }
  }, [current]);

  const value = useMemo(() => ({ user, status, error, offlineOwnerId, signIn, signUp, signOut, deleteAccount, retry, updateProfile, refreshUser, uploadAvatar }),
    [user, status, error, offlineOwnerId, signIn, signUp, signOut, deleteAccount, retry, updateProfile, refreshUser, uploadAvatar]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
