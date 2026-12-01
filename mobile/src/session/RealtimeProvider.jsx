import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { API_URL, apiClient } from '../lib/api';
import { useSession } from './SessionProvider';

const RealtimeContext = createContext(null);

// Events are hints to reload authorized REST data. Messages are sent only by
// the explicit REST Send action; reconnecting never sends a queued message.
export function RealtimeProvider({ children }) {
  const { user, status, refreshUser } = useSession();
  const [connected, setConnected] = useState(false);
  const [connectionVersion, setConnectionVersion] = useState(0);
  const listeners = useRef(new Map());
  const subscribe = useCallback((event, handler) => {
    if (!listeners.current.has(event)) listeners.current.set(event, new Set());
    const group = listeners.current.get(event);
    group.add(handler);
    return () => { group.delete(handler); if (!group.size) listeners.current.delete(event); };
  }, []);

  useEffect(() => {
    setConnected(false);
    if (status !== 'authenticated' || !user?.id) return;
    const generation = apiClient.getGeneration();
    let alive = true;
    let foreground = AppState.currentState !== 'background';
    let refreshing = false;
    let retryTimer;
    const socket = io(API_URL.replace(/\/api\/?$/, ''), {
      autoConnect: false, reconnectionDelayMax: 15000, timeout: 15000,
      auth: (callback) => callback({ token: apiClient.getAccessToken() }),
    });
    const connect = () => {
      if (alive && foreground && apiClient.getAccessToken() && !socket.connected) socket.connect();
    };
    const recover = async () => {
      if (!alive || !foreground || refreshing) return;
      refreshing = true;
      try { await refreshUser(); connect(); }
      catch {
        if (alive && foreground) { clearTimeout(retryTimer); retryTimer = setTimeout(recover, 30000); }
      } finally { refreshing = false; }
    };
    socket.on('connect', () => { if (alive) { setConnected(true); setConnectionVersion((value) => value + 1); } });
    socket.on('disconnect', (reason) => {
      if (!alive) return;
      setConnected(false);
      if (reason === 'io server disconnect') recover();
    });
    socket.on('connect_error', (error) => {
      if (!alive) return;
      setConnected(false);
      if (['unauthorized', 'authentication_required', 'token_expired'].includes(error.data?.code)) recover();
    });
    socket.onAny((event, payload) => {
      if (alive && generation === apiClient.getGeneration()) listeners.current.get(event)?.forEach((handler) => handler(payload));
    });
    const unsubscribe = apiClient.subscribeToken(() => { socket.disconnect(); connect(); });
    const appState = AppState.addEventListener('change', (next) => {
      foreground = next === 'active';
      if (foreground) recover();
      else { clearTimeout(retryTimer); socket.disconnect(); }
    });
    connect();
    return () => { alive = false; clearTimeout(retryTimer); unsubscribe(); appState.remove(); socket.removeAllListeners(); socket.offAny(); socket.disconnect(); };
  }, [status, user?.id, refreshUser]);

  const value = useMemo(() => ({ connected, connectionVersion, subscribe }), [connected, connectionVersion, subscribe]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const value = useContext(RealtimeContext);
  if (!value) throw new Error('useRealtime must be used inside RealtimeProvider');
  return value;
}
