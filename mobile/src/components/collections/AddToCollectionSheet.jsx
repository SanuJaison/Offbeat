import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, View } from 'react-native';
import { Button, EmptyState, Field, Header, Icon, Notice, Screen, Text, layout } from '../ui';
import { createCollection, getCollections, setCollectionItem, useCollectionPages } from '../../lib/collections';
import { useSession } from '../../session/SessionProvider';
import { useTheme, useThemedStyles } from '../../theme';

export default function AddToCollectionSheet({ visible, postId, spotId, onClose, onChanged }) {
  const { user } = useSession(); const { colors: c } = useTheme(); const s = useThemedStyles(styles);
  const kind = spotId ? 'spots' : 'posts'; const itemId = spotId || postId;
  const membership = spotId ? 'containsSpot' : 'containsPost';
  const scope = `${visible}:${user?.id}:${kind}:${itemId}`;
  const current = useRef(scope); current.current = scope;
  const lock = useRef(false);
  const [busy, setBusy] = useState(''); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false); const [title, setTitle] = useState('');
  const page = useCollectionPages({ cacheKey: `organize:${scope}`, field: 'collections', enabled: !!visible && !!itemId && !!user, load: (cursor, options) => getCollections({ [spotId ? 'spotId' : 'postId']: itemId, cursor, limit: 20 }, options) });
  useEffect(() => { setError(''); setMessage(''); setCreating(false); setTitle(''); setBusy(''); }, [scope]);
  async function toggle(collection) {
    if (lock.current) return; lock.current = true; setBusy(collection.id); setError(''); setMessage('');
    const started = scope; const enabled = !collection[membership];
    try { const data = await setCollectionItem(collection.id, kind, itemId, enabled); if (current.current === started) { const next = { ...data.collection, [membership]: enabled }; page.update(next); setMessage(enabled ? `Added to “${collection.title}”.` : `Removed from “${collection.title}”.`); onChanged?.(next); } }
    catch (failure) { if (current.current === started) setError(failure.message); }
    finally { lock.current = false; if (current.current === started) setBusy(''); }
  }
  async function create() {
    if (lock.current) return;
    if (title.trim().length < 2) { setError('Give your collection a name with at least 2 characters.'); return; }
    lock.current = true; setBusy('create'); setError(''); setMessage(''); const started = scope; let created;
    try {
      const result = await createCollection({ title: title.trim(), description: '', visibility: 'private' }); created = result.collection;
      if (current.current !== started) return;
      page.prepend({ ...created, [membership]: false });
      const data = await setCollectionItem(created.id, kind, itemId, true);
      if (current.current === started) { const next = { ...data.collection, [membership]: true }; page.update(next); setCreating(false); setTitle(''); setMessage(`Created “${created.title}” and added this ${spotId ? 'place' : 'post'}.`); onChanged?.(next); }
    } catch (failure) { if (current.current === started) { if (created) { setCreating(false); setTitle(''); } setError(created ? `Your collection was created, but this ${spotId ? 'place' : 'post'} could not be added. Choose the collection below to try again. ${failure.message}` : failure.message); } }
    finally { lock.current = false; if (current.current === started) setBusy(''); }
  }
  const close = () => { if (!lock.current) onClose?.(); };
  const header = <View style={{ gap: 22, paddingBottom: 22 }}><Header title="Organize your finds" onBack={busy ? undefined : close} /><View style={{ gap: 10 }}><Text variant="title">A home for{'\n'}this find.</Text><Text style={{ color: c.muted }}>Add this {spotId ? 'place' : 'post'} to the collections where it belongs. Your bookmarks stay separate.</Text></View><Notice message={error || page.error} onRetry={page.error ? page.refresh : undefined} />{!!message && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>{message}</Text>}{creating ? <View style={s.create}><Field label="New collection name" placeholder="A little weekend escape" maxLength={80} value={title} onChangeText={setTitle} editable={!busy} /><Text variant="caption">New collections start private. You can change visibility later.</Text><Button title="Create & add" icon="plus" loading={busy === 'create'} disabled={!!busy} onPress={create} /><Button title="Cancel" variant="quiet" disabled={!!busy} onPress={() => { setCreating(false); setTitle(''); setError(''); }} /></View> : <Button title="New private collection" variant="secondary" icon="plus" disabled={!!busy || page.loading} onPress={() => setCreating(true)} />}</View>;
  function row({ item: collection }) {
    const selected = !!collection[membership];
    return <Pressable accessibilityRole="checkbox" accessibilityLabel={`${collection.title}, ${collection.visibility} collection`} accessibilityState={{ checked: selected, disabled: !!busy }} aria-checked={selected} disabled={!!busy} onPress={() => toggle(collection)} style={({ pressed }) => [s.row, selected && { backgroundColor: c.softGreen, borderColor: c.green }, pressed && { opacity: 0.75 }]}><View style={s.icon}><Icon name={collection.visibility === 'public' ? 'globe' : 'lock'} color={c.green} size={21} /></View><View style={{ flex: 1, gap: 4 }}><Text variant="label">{collection.title}</Text><Text variant="caption">{collection.postCount} posts · {collection.spotCount} places · {collection.visibility === 'public' ? 'Public' : 'Private'}</Text></View>{busy === collection.id ? <ActivityIndicator color={c.green} /> : <Icon name={selected ? 'check-square' : 'square'} color={selected ? c.green : c.muted} />}</Pressable>;
  }
  return <Modal visible={!!visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}><View style={{ flex: 1, backgroundColor: c.canvas }}><Screen keyboard scroll={false} edges={['top', 'bottom']} style={{ width: '100%', maxWidth: 520, alignSelf: 'center' }} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><FlatList data={page.items} keyExtractor={(collection) => collection.id} renderItem={row} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 }} keyboardShouldPersistTaps="handled" ListHeaderComponent={header} ItemSeparatorComponent={() => <View style={{ height: 12 }} />} initialNumToRender={8} windowSize={7} ListEmptyComponent={page.loading ? <ActivityIndicator color={c.green} style={{ paddingVertical: 30 }} /> : !page.error ? <EmptyState compact icon="layers" title="Your first collection awaits." description="Give it a name above, and keep this find for a day to come." /> : null} ListFooterComponent={<View style={{ gap: 13, paddingTop: 22 }}>{!!page.cursor && <Button title="More collections" variant="secondary" loading={page.loadingMore} disabled={!!busy} onPress={page.more} />}<Button title="Done" disabled={!!busy} onPress={close} /></View>} /></Screen></View></Modal>;
}
const styles = (c) => ({ row: { flexDirection: 'row', alignItems: 'center', gap: 13, borderWidth: 1, borderColor: c.line, borderRadius: 21, padding: 17, backgroundColor: c.surface, minHeight: 85 }, icon: { width: 42, height: 42, borderRadius: 14, backgroundColor: c.softGreen, alignItems: 'center', justifyContent: 'center' }, create: { borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 22, padding: 18, gap: 13 } });
