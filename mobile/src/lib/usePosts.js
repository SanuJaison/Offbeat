import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getPosts } from './posts';
import { newFeedSeed } from './feed-session';

// A feed owns its request generation so a late result cannot replace a new filter.
export function usePosts(filters = {}, { vary = false } = {}) {
  const key = JSON.stringify(filters);
  const [posts, setPosts] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const generation = useRef(0);
  const request = useRef(null);
  const busy = useRef(false);
  const previousKey = useRef(key);
  const currentKey = useRef(key);
  const seed = useRef(null);
  if (!seed.current) seed.current = newFeedSeed();
  currentKey.current = key;
  useFocusEffect(useCallback(() => {
    const id = ++generation.current;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    busy.current = true;
    setLoading(true); setLoadingMore(false); setError(''); setCursor(null);
    if (previousKey.current !== key) setPosts([]);
    previousKey.current = key;
    getPosts({ limit: 12, ...(vary ? { seed: seed.current } : {}), ...JSON.parse(key) }, { signal: controller.signal })
      .then((data) => { if (id === generation.current) { setPosts(data.posts); setCursor(data.nextCursor); } })
      .catch((failure) => { if (id === generation.current) setError(failure.message); })
      .finally(() => { if (id === generation.current) { busy.current = false; setLoading(false); } });
    return () => { generation.current++; controller.abort(); request.current?.abort(); busy.current = false; };
  }, [key, version, vary]));
  const more = useCallback(async () => {
    if (!cursor || busy.current) return;
    const id = generation.current;
    const controller = new AbortController();
    request.current = controller;
    busy.current = true; setLoadingMore(true); setError('');
    try {
      const data = await getPosts({ limit: 12, ...(vary ? { seed: seed.current } : {}), ...JSON.parse(key), cursor }, { signal: controller.signal });
      if (id !== generation.current) return;
      setPosts((existing) => [...existing, ...data.posts.filter((post) => !existing.some((old) => old.id === post.id))]);
      setCursor(data.nextCursor);
    } catch (failure) { if (id === generation.current) setError(failure.message); }
    finally { if (id === generation.current) { busy.current = false; setLoadingMore(false); } }
  }, [cursor, key, vary]);
  const refresh = useCallback(() => {
    generation.current++; request.current?.abort(); busy.current = true;
    seed.current = newFeedSeed(); setCursor(null); setLoading(true); setLoadingMore(false);
    setVersion((value) => value + 1);
  }, []);
  const update = useCallback((post) => {
    if (currentKey.current === key) setPosts((values) => values.map((value) => value.id === post.id ? post : value));
  }, [key]);
  const remove = useCallback((postId) => {
    if (currentKey.current === key) setPosts((values) => values.filter((value) => value.id !== postId));
  }, [key]);
  return { posts, cursor, loading, loadingMore, error, refresh, more, update, remove };
}
