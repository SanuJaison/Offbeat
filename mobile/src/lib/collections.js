import { useCallback, useRef, useState } from 'react';
import { Platform, Share } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Linking from 'expo-linking';
import { api, ApiError } from './api';

const queryString = (values = {}) => { const query = new URLSearchParams(); Object.entries(values).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') query.set(key, String(value)); }); return query.toString(); };
export function getCollections({ userId, discover, ...query } = {}, options) {
  const path = discover ? '/collections' : userId ? `/users/${encodeURIComponent(userId)}/collections` : '/users/me/collections';
  return api(`${path}?${queryString(query)}`, options);
}
export const getCollection = (id, options) => api(`/collections/${encodeURIComponent(id)}`, options);
export const createCollection = (body) => api('/collections', { method: 'POST', body });
export const updateCollection = (id, body) => api(`/collections/${encodeURIComponent(id)}`, { method: 'PATCH', body });
export const deleteCollection = (id) => api(`/collections/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const getCollectionItems = (id, kind, query, options) => api(`/collections/${encodeURIComponent(id)}/${kind}?${queryString(query)}`, options);
export const setCollectionItem = (id, kind, itemId, enabled) => api(`/collections/${encodeURIComponent(id)}/${kind}${enabled ? '' : `/${encodeURIComponent(itemId)}`}`, { method: enabled ? 'POST' : 'DELETE', ...(enabled ? { body: { [kind === 'spots' ? 'spotId' : 'postId']: itemId } } : {}) });

export async function shareCollection(collection) {
  if (collection.visibility !== 'public') throw new ApiError('Make this collection public before sharing its link.');
  const url = Platform.OS === 'web' && typeof window !== 'undefined' ? `${window.location.origin}/collection/${collection.id}` : Linking.createURL(`/collection/${collection.id}`);
  const message = `${collection.title} — a collection by @${collection.owner.username}\n${url}`;
  try {
    if (Platform.OS === 'web') {
      if (globalThis.navigator?.share) { await globalThis.navigator.share({ title: collection.title, text: message }); return 'shared'; }
      if (!globalThis.navigator?.clipboard?.writeText) throw new ApiError('Sharing is unavailable in this browser. Try opening Offbeat in a secure browser window.');
      await globalThis.navigator.clipboard.writeText(message); return 'copied';
    }
    const result = await Share.share({ title: collection.title, message });
    return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
  } catch (error) { if (error?.name === 'AbortError') return 'cancelled'; throw error; }
}

// One request generation per library/filter, including modal selectors. Late
// responses cannot expose the previous account's private collection state.
export function useCollectionPages({ cacheKey, field, load, enabled = true }) {
  const key = `${cacheKey}:${field}`;
  const [result, setResult] = useState({ key: null, data: null, items: [], cursor: null });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const revision = useRef(0);
  const requests = useRef(new Set());
  const busy = useRef(false);
  const loadRef = useRef(load); loadRef.current = load;
  const currentKey = useRef(key); currentKey.current = key;
  useFocusEffect(useCallback(() => {
    const generation = ++revision.current;
    setError(''); setLoadingMore(false);
    setResult((previous) => previous.key === key ? previous : { key, data: null, items: [], cursor: null });
    if (!enabled) { setLoading(false); setResult({ key, data: null, items: [], cursor: null }); return; }
    const controller = new AbortController(); requests.current.add(controller); busy.current = true; setLoading(true);
    loadRef.current(null, { signal: controller.signal }).then((data) => {
      if (generation === revision.current && !controller.signal.aborted) setResult({ key, data, items: data[field], cursor: data.nextCursor });
    }).catch((failure) => { if (generation === revision.current && !controller.signal.aborted) { setError(failure.message); if ([401, 403, 404].includes(failure.status)) setResult({ key, data: null, items: [], cursor: null }); } })
      .finally(() => { requests.current.delete(controller); if (generation === revision.current && !controller.signal.aborted) { busy.current = false; setLoading(false); } });
    return () => { revision.current += 1; requests.current.forEach((request) => request.abort()); requests.current.clear(); busy.current = false; };
  }, [key, field, enabled, version]));
  const more = async () => {
    if (!enabled || busy.current || result.key !== key || !result.cursor) return;
    const generation = revision.current;
    const controller = new AbortController(); requests.current.add(controller); busy.current = true; setLoadingMore(true); setError('');
    try {
      const data = await loadRef.current(result.cursor, { signal: controller.signal });
      if (generation !== revision.current || controller.signal.aborted) return;
      setResult((previous) => { const ids = new Set(previous.items.map((item) => item.id)); return { key, data: { ...previous.data, ...data }, items: [...previous.items, ...data[field].filter((item) => !ids.has(item.id))], cursor: data.nextCursor }; });
    } catch (failure) { if (generation === revision.current && !controller.signal.aborted) setError(failure.message); }
    finally { requests.current.delete(controller); if (generation === revision.current) { busy.current = false; setLoadingMore(false); } }
  };
  const update = (item) => { if (currentKey.current === key) setResult((previous) => previous.key === key ? { ...previous, items: previous.items.map((old) => old.id === item.id ? item : old) } : previous); };
  const remove = (id) => { if (currentKey.current === key) setResult((previous) => previous.key === key ? { ...previous, items: previous.items.filter((item) => item.id !== id) } : previous); };
  const updateData = (fn) => { if (currentKey.current === key) setResult((previous) => previous.key === key ? { ...previous, data: fn(previous.data) } : previous); };
  const prepend = (item) => { if (currentKey.current === key) setResult((previous) => ({ key, data: previous.key === key ? previous.data : null, items: [item, ...(previous.key === key ? previous.items.filter((old) => old.id !== item.id) : [])], cursor: previous.key === key ? previous.cursor : null })); };
  const matches = enabled && result.key === key;
  return { items: matches ? result.items : [], data: matches ? result.data : null, cursor: matches ? result.cursor : null, loading: enabled && (loading || result.key !== key || (!result.data && !error)), loadingMore, error, more, refresh: () => setVersion((value) => value + 1), update, remove, updateData, prepend };
}
