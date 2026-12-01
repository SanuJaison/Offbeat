import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Avatar, Button, EmptyState, Field, Header, Icon, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import SharedReference from '../../src/components/messages/SharedReference';
import { api } from '../../src/lib/api';
import { startConversation } from '../../src/lib/messages';
import { useSession } from '../../src/session/SessionProvider';
import { useTheme, useThemedStyles } from '../../src/theme';

const first = (value) => Array.isArray(value) ? value[0] : value;
export default function NewConversation() {
  const params = useLocalSearchParams();
  const participantId = first(params.participantId); const username = first(params.username);
  const sharedPostId = first(params.sharedPostId); const sharedSpotId = sharedPostId ? undefined : first(params.sharedSpotId);
  const { user } = useSession(); const { colors: c } = useTheme(); const s = useThemedStyles(styles);
  const [query, setQuery] = useState(''); const [search, setSearch] = useState('');
  const [people, setPeople] = useState([]); const [selected, setSelected] = useState(null);
  const [attachment, setAttachment] = useState(null); const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true); const [moreBusy, setMoreBusy] = useState(false); const [sending, setSending] = useState(false);
  const [error, setError] = useState(''); const [attempt, setAttempt] = useState(0);
  const revision = useRef(0); const moreLock = useRef(false); const startLock = useRef(false); const active = useRef(false);
  useEffect(() => { const timer = setTimeout(() => setSearch(query.trim()), 300); return () => clearTimeout(timer); }, [query]);
  useEffect(() => {
    const controller = new AbortController(); setSelected(participantId && participantId !== user?.id ? { id: participantId, username, displayName: username || 'This explorer' } : null); setAttachment(null);
    if (participantId && username) api(`/users/${encodeURIComponent(username)}`, { signal: controller.signal }).then(({ user: person }) => { if (!controller.signal.aborted && person.id === participantId && person.id !== user?.id) setSelected(person); }).catch(() => {});
    if (sharedPostId || sharedSpotId) api(sharedPostId ? `/posts/${encodeURIComponent(sharedPostId)}` : `/spots/${encodeURIComponent(sharedSpotId)}`, { signal: controller.signal }).then((data) => { if (!controller.signal.aborted) setAttachment(data); }).catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [participantId, username, sharedPostId, sharedSpotId, user?.id]);
  const path = useCallback((after) => `/users/search?${new URLSearchParams({ q: search, limit: '20', ...(after ? { cursor: after } : {}) })}`, [search]);
  useFocusEffect(useCallback(() => {
    const current = ++revision.current; const controller = new AbortController(); moreLock.current = false; active.current = true;
    setLoading(true); setMoreBusy(false); setPeople([]); setCursor(null); setError('');
    api(path(), { signal: controller.signal }).then((data) => { if (current === revision.current) { setPeople(data.users.filter((person) => person.id !== user?.id)); setCursor(data.nextCursor); } }).catch((failure) => { if (current === revision.current && !controller.signal.aborted) setError(failure.message); }).finally(() => { if (current === revision.current) setLoading(false); });
    return () => { active.current = false; revision.current++; controller.abort(); };
  }, [path, attempt, user?.id]));
  async function more() {
    if (moreLock.current || !cursor) return; const current = revision.current; moreLock.current = true; setMoreBusy(true);
    try { const data = await api(path(cursor)); if (current === revision.current) { setPeople((previous) => [...previous, ...data.users.filter((person) => person.id !== user?.id && !previous.some((existing) => existing.id === person.id))]); setCursor(data.nextCursor); } }
    catch (failure) { if (current === revision.current) setError(failure.message); }
    finally { if (current === revision.current) { moreLock.current = false; setMoreBusy(false); } }
  }
  async function open() {
    if (!selected || startLock.current) return; startLock.current = true; setSending(true); setError('');
    try { const { conversation } = await startConversation(selected.id); if (active.current) router.replace({ pathname: '/conversation/[id]', params: { id: conversation.id, ...(sharedPostId ? { sharedPostId } : sharedSpotId ? { sharedSpotId } : {}) } }); }
    catch (failure) { if (active.current) setError(failure.message); } finally { startLock.current = false; setSending(false); }
  }
  const header = <View style={{ gap: 22, paddingBottom: 22 }}><Header title={sharedPostId || sharedSpotId ? 'Share in a conversation' : 'A new conversation'} onBack={() => router.canGoBack() ? router.back() : router.replace('/messages')} /><View style={{ gap: 10 }}><Text variant="title">Good discoveries{ '\n' }are better shared.</Text><Text style={{ color: c.muted }}>Choose an explorer. You’ll review your message before sending it.</Text></View>{attachment && <SharedReference post={attachment.post} spot={attachment.spot} disabled />}{selected && <View style={s.selected}><View style={layout.row}><Avatar user={selected} size={48} /><View style={{ flex: 1 }}><Text variant="label">{selected.displayName}</Text>{selected.username && <Text variant="caption">@{selected.username}</Text>}</View><IconButton name="x" label="Choose someone else" disabled={sending} onPress={() => setSelected(null)} /></View><Button title="Open conversation" icon="arrow-right" loading={sending} onPress={open} /></View>}<Notice message={error} onRetry={() => setAttempt((value) => value + 1)} /><Field label="Find an explorer" placeholder="Search a name or username" autoCapitalize="none" autoCorrect={false} value={query} onChangeText={setQuery} maxLength={80} editable={!sending} returnKeyType="search" onSubmitEditing={() => setSearch(query.trim())} /></View>;
  return <Screen keyboard scroll={false} edges={['top', 'bottom']} contentStyle={{ padding: 0, paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><FlatList data={people} keyExtractor={(person) => person.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingTop: 12 }} ListHeaderComponent={header} renderItem={({ item: person }) => <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${person.displayName}`} accessibilityState={{ selected: selected?.id === person.id, disabled: sending }} disabled={sending} onPress={() => setSelected(person)} style={[s.person, selected?.id === person.id && { borderColor: c.green, backgroundColor: c.softGreen }]}><Avatar user={person} size={48} /><View style={{ flex: 1, gap: 3 }}><Text variant="label">{person.displayName}</Text><Text variant="caption">@{person.username}</Text></View><Icon name={selected?.id === person.id ? 'check-circle' : 'plus'} size={20} color={c.green} /></Pressable>} ItemSeparatorComponent={() => <View style={{ height: 10 }} />} ListEmptyComponent={loading ? <ActivityIndicator color={c.green} style={{ padding: 35 }} /> : !error ? <EmptyState icon="users" title={search ? 'No explorers found.' : 'Your next conversation is out there.'} description={search ? 'Try another name or username.' : 'Explorers who join Offbeat will appear here.'} /> : null} ListFooterComponent={cursor ? <Button title="More explorers" variant="secondary" loading={moreBusy} onPress={more} style={{ marginTop: 18 }} /> : null} /></Screen>;
}
const styles = (c) => ({ person: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 16, borderRadius: 20, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }, selected: { gap: 17, padding: 19, borderRadius: 23, backgroundColor: c.softGreen, borderWidth: 1, borderColor: c.line } });
