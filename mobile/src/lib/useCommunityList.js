import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useRealtime } from '../session/RealtimeProvider';

// Inbox and activity lists share cursor pagination and refresh after missed live events.
export function useCommunityList(fetchPage, field, eventNames = '') {
  const { subscribe, connectionVersion } = useRealtime();
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [moreBusy, setMoreBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const revision = useRef(0);
  const requests = useRef(new Set());
  const lock = useRef(false);
  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  useFocusEffect(useCallback(() => {
    const current = ++revision.current;
    const controller = new AbortController(); requests.current.add(controller);
    let timer;
    lock.current = true; setLoading(true); setMoreBusy(false); setCursor(null); setError('');
    fetchPage(null, controller.signal).then((data) => { if (current === revision.current) { setItems(data[field]); setCursor(data.nextCursor); } }).catch((failure) => { if (current === revision.current && !controller.signal.aborted) setError(failure.message); }).finally(() => { requests.current.delete(controller); if (current === revision.current) { setLoading(false); lock.current = false; } });
    const queueRefresh = () => { if (AppState.currentState !== 'active') return; clearTimeout(timer); timer = setTimeout(refresh, 150); };
    const unsubscribers = eventNames.split(',').filter(Boolean).map((event) => subscribe(event, queueRefresh));
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') queueRefresh(); });
    return () => { revision.current++; clearTimeout(timer); requests.current.forEach((request) => request.abort()); requests.current.clear(); unsubscribers.forEach((unsubscribe) => unsubscribe()); appState.remove(); lock.current = false; };
  }, [fetchPage, field, eventNames, connectionVersion, attempt, subscribe, refresh]));
  async function more() {
    if (!cursor || lock.current) return;
    const current = revision.current; const controller = new AbortController(); requests.current.add(controller);
    lock.current = true; setMoreBusy(true); setError('');
    try { const data = await fetchPage(cursor, controller.signal); if (current === revision.current) { setItems((previous) => { const ids = new Set(previous.map((item) => item.id)); return [...previous, ...data[field].filter((item) => !ids.has(item.id))]; }); setCursor(data.nextCursor); } }
    catch (failure) { if (current === revision.current && !controller.signal.aborted) setError(failure.message); }
    finally { requests.current.delete(controller); if (current === revision.current) { lock.current = false; setMoreBusy(false); } }
  }
  return { items, setItems, cursor, loading, moreBusy, error, setError, refresh, more };
}
