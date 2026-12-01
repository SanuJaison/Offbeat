import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Avatar, Button, EmptyState, Field, Header, Icon, Notice, Screen, Text } from '../src/components/ui';
import { api } from '../src/lib/api';
import { useSession } from '../src/session/SessionProvider';
import { useTheme, useThemedStyles } from '../src/theme';

const first = (value) => Array.isArray(value) ? value[0] : value;

export default function People() {
  const params = useLocalSearchParams();
  const userId = first(params.userId);
  const requestedKind = first(params.kind);
  const kind = requestedKind === 'blocked' ? 'blocked' : requestedKind === 'following' ? 'following' : 'followers';
  const name = first(params.name);
  const { user: viewer, refreshUser } = useSession();
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [people, setPeople] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [unblocking, setUnblocking] = useState('');
  const [success, setSuccess] = useState('');
  const revision = useRef(0);
  const requests = useRef(new Set());
  const moreLock = useRef(false);
  const unblockLock = useRef(false);
  const blockedList = kind === 'blocked';
  const searching = !userId && !blockedList;
  const title = blockedList ? 'Blocked explorers' : searching ? 'Fellow explorers' : kind === 'followers' ? 'Followers' : 'Following';

  useEffect(() => { const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300); return () => clearTimeout(timer); }, [query]);

  const endpoint = useCallback((cursor) => {
    const filters = new URLSearchParams({ limit: '20' });
    if (cursor) filters.set('cursor', cursor);
    if (searching) filters.set('q', debouncedQuery);
    return blockedList ? `/users/me/blocked?${filters}` : searching ? `/users/search?${filters}` : `/users/${encodeURIComponent(userId)}/${kind}?${filters}`;
  }, [searching, blockedList, userId, kind, debouncedQuery]);

  useFocusEffect(useCallback(() => {
    const currentRevision = ++revision.current;
    const controller = new AbortController();
    requests.current.add(controller); moreLock.current = false;
    setLoading(true); setLoadingMore(false); setError(''); setPeople([]); setNextCursor(null); setSuccess(''); setUnblocking('');
    api(endpoint(), { signal: controller.signal })
      .then((data) => { if (currentRevision === revision.current && !controller.signal.aborted) { setPeople(data.users); setNextCursor(data.nextCursor); } })
      .catch((failure) => { if (currentRevision === revision.current && !controller.signal.aborted) setError(failure.message); })
      .finally(() => { requests.current.delete(controller); if (currentRevision === revision.current && !controller.signal.aborted) setLoading(false); });
    return () => { revision.current += 1; for (const request of requests.current) request.abort(); requests.current.clear(); };
  }, [endpoint, attempt]));

  async function loadMore() {
    if (moreLock.current || !nextCursor || loading) return;
    moreLock.current = true; setLoadingMore(true); setError('');
    const currentRevision = revision.current;
    const controller = new AbortController(); requests.current.add(controller);
    try {
      const data = await api(endpoint(nextCursor), { signal: controller.signal });
      if (currentRevision === revision.current && !controller.signal.aborted) {
        setPeople((current) => { const ids = new Set(current.map((person) => person.id)); return [...current, ...data.users.filter((person) => !ids.has(person.id))]; });
        setNextCursor(data.nextCursor);
      }
    } catch (failure) { if (currentRevision === revision.current && !controller.signal.aborted) setError(failure.message); }
    finally { requests.current.delete(controller); if (currentRevision === revision.current) { moreLock.current = false; setLoadingMore(false); } }
  }

  async function unblock(personId) {
    if (unblockLock.current) return;
    unblockLock.current = true; setUnblocking(personId); setError(''); setSuccess('');
    const currentRevision = revision.current;
    try {
      await api(`/users/${encodeURIComponent(personId)}/block`, { method: 'DELETE' });
      if (currentRevision === revision.current) { setPeople((current) => current.filter((person) => person.id !== personId)); setSuccess('This explorer is unblocked.'); }
      refreshUser().catch(() => {});
    } catch (failure) { if (currentRevision === revision.current) setError(failure.message); }
    finally { unblockLock.current = false; if (currentRevision === revision.current) setUnblocking(''); }
  }

  const header = <View style={{ gap: 24, paddingBottom: 22 }}>
    <Header title={title} onBack={() => router.canGoBack() ? router.back() : router.replace('/discover')} />
    <View style={{ gap: 12 }}><Text variant="title">{blockedList ? 'Your space.\nYour choice.' : searching ? 'Good finds.\nInteresting people.' : kind === 'followers' ? 'A shared\nsense of curiosity.' : 'Discoveries worth\nkeeping up with.'}</Text><Text style={{ color: c.muted }}>{blockedList ? 'Manage the explorers you’ve blocked. Unblocking lets you see each other’s posts again; it won’t restore a follow connection.' : searching ? 'Find a familiar explorer or meet someone whose perspective takes you somewhere new.' : name ? `${name}’s ${kind === 'followers' ? 'community of followers' : 'circle of explorers'}.` : 'Real people, with their own way of seeing a place.'}</Text></View>
    {searching && <Field label="Find an explorer" value={query} onChangeText={setQuery} placeholder="Search a name or username" autoCapitalize="none" autoCorrect={false} returnKeyType="search" maxLength={80} onSubmitEditing={() => setDebouncedQuery(query.trim())} />}
    <Notice message={error} onRetry={() => setAttempt((value) => value + 1)} />
    {!!success && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>{success}</Text>}
  </View>;
  function renderPerson({ item: person }) {
    const identity = <><Avatar user={person} size={55} /><View style={{ flex: 1, gap: 3 }}><Text variant="label" numberOfLines={1}>{person.displayName}{person.id === viewer?.id ? ' · You' : ''}</Text><Text variant="caption" numberOfLines={1}>@{person.username}</Text>{person.bio ? <Text variant="caption" numberOfLines={2} style={{ lineHeight: 19 }}>{person.bio}</Text> : null}</View><Icon name="chevron-right" size={18} color={c.muted} /></>;
    const open = () => router.push(person.id === viewer?.id ? '/profile' : `/user/${encodeURIComponent(person.username)}`);
    return blockedList ? <View style={[s.person, { flexDirection: 'column', alignItems: 'stretch', gap: 15 }]}><Pressable accessibilityRole="button" accessibilityLabel={`View ${person.displayName}’s profile`} onPress={open} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>{identity}</Pressable><Button title="Unblock" variant="secondary" onPress={() => unblock(person.id)} loading={unblocking === person.id} disabled={!!unblocking} style={{ minHeight: 44, paddingVertical: 10 }} /></View> : <Pressable accessibilityRole="button" accessibilityLabel={`View ${person.displayName}’s profile`} onPress={open} style={({ pressed }) => [s.person, pressed && { opacity: 0.7 }]}>{identity}</Pressable>;
  }
  return <Screen keyboard scroll={false} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}>
    <FlatList data={people} keyExtractor={(person) => person.id} renderItem={renderPerson} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 }} initialNumToRender={10} windowSize={7} ListHeaderComponent={header} ItemSeparatorComponent={() => <View style={{ height: 12 }} />} refreshing={loading && people.length > 0} onRefresh={() => setAttempt((value) => value + 1)} ListEmptyComponent={loading ? <View style={s.loading}><ActivityIndicator color={c.green} /><Text variant="caption">{blockedList ? 'Loading your preferences…' : 'Finding fellow explorers…'}</Text></View> : !error && !nextCursor ? <EmptyState icon={blockedList ? 'shield' : 'users'} title={blockedList ? 'No blocked explorers.' : searching && debouncedQuery ? 'No explorers found.' : searching ? 'A community starts with curiosity.' : kind === 'followers' ? 'The circle is still growing.' : 'A few good finds away.'} description={blockedList ? 'Explorers you block will appear here, where you can unblock them whenever you like.' : searching && debouncedQuery ? 'Try a different name or username.' : searching ? 'Explorers who join Offbeat will appear here.' : kind === 'followers' ? 'People who follow this explorer will appear here.' : 'The explorers this person follows will appear here.'} /> : null} ListFooterComponent={nextCursor ? <Button title="More explorers" variant="secondary" loading={loadingMore} onPress={loadMore} style={{ marginTop: 20 }} /> : null} />
  </Screen>;
}

const styles = (c) => ({
  loading: { paddingVertical: 42, alignItems: 'center', gap: 13 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 17, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, minHeight: 90 },
});
