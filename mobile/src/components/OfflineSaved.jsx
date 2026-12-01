import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { Image } from 'expo-image';
import { Button, EmptyState, Header, Icon, Notice, Screen, Text, layout } from './ui';
import { getSavedSnapshot, subscribeSaved } from '../lib/saved-cache';
import { useTheme, useThemedStyles } from '../theme';

// This view has no session dependency or routes. A cold offline start can show
// only this account's public saved snapshots without opening protected screens.
export default function OfflineSaved({ ownerId, onBack, onReconnect }) {
  const { colors: c } = useTheme(); const s = useThemedStyles(styles);
  const [snapshot, setSnapshot] = useState(null); const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState(''); const [errorSource, setErrorSource] = useState('local');
  const revision = useRef(0); const mounted = useRef(false); const refreshLock = useRef(false);
  const owner = useRef(ownerId); owner.current = ownerId;
  const read = useCallback(async () => {
    const current = ++revision.current; setLoading(true); setError(''); setErrorSource('local');
    try {
      const result = ownerId ? await getSavedSnapshot(ownerId) : null;
      if (mounted.current && current === revision.current) setSnapshot(result?.ownerId === ownerId ? result : null);
    } catch { if (mounted.current && current === revision.current) setError('We couldn’t read the saved copy on this device. Please try again.'); }
    finally { if (mounted.current && current === revision.current) setLoading(false); }
  }, [ownerId]);
  useEffect(() => {
    mounted.current = true; read();
    const unsubscribe = subscribeSaved(() => read());
    return () => { mounted.current = false; revision.current++; unsubscribe(); };
  }, [read]);
  async function reconnect() {
    if (!onReconnect || refreshLock.current) return;
    const requestedOwner = ownerId; refreshLock.current = true; setRefreshing(true); setError('');
    try { await onReconnect(); if (mounted.current && owner.current === requestedOwner) await read(); }
    catch (failure) { if (mounted.current && owner.current === requestedOwner) { setErrorSource('connection'); setError(failure?.message || 'We couldn’t reconnect. Your saved copy is still here.'); } }
    finally { refreshLock.current = false; if (mounted.current) setRefreshing(false); }
  }
  const visible = snapshot?.ownerId === ownerId ? snapshot : null;
  const posts = Array.isArray(visible?.posts) ? visible.posts.slice(0, 100) : [];
  const lastSynced = visible?.lastSynced ? new Date(visible.lastSynced) : null;
  const stamp = lastSynced && Number.isFinite(lastSynced.getTime()) ? lastSynced.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : null;
  const header = <View style={{ gap: 23, paddingBottom: 24 }}>
    <Header title="Saved on this device" onBack={onBack} />
    <View style={{ gap: 11 }}><Text variant="eyebrow" style={{ color: c.green }}>A FEW GOOD FINDS, ALWAYS CLOSE</Text><Text variant="title">A little inspiration.{ '\n' }Even out of reach.</Text><Text style={{ color: c.muted }}>A read-only copy of discoveries you’ve saved. No signal needed for the stories already here.</Text></View>
    <View style={s.status}><View style={layout.row}><View style={s.statusIcon}><Icon name="download" color={c.green} size={19} /></View><View style={{ flex: 1, gap: 2 }}><Text variant="label">{posts.length ? `${posts.length} saved ${posts.length === 1 ? 'discovery' : 'discoveries'}` : 'Your collection on this device'}</Text><Text variant="caption">{stamp ? `Last synced ${stamp}` : posts.length ? 'Kept as you save discoveries.' : 'Saved copies appear after an online sync.'}</Text></View><Icon name="lock" color={c.muted} size={15} /></View><Text variant="caption">Photos appear when available on this device. Reconnect to see the latest community updates.</Text>{onReconnect && <Button title="Refresh saved content" icon="refresh-cw" variant="secondary" loading={refreshing} disabled={loading} onPress={reconnect} style={{ minHeight: 48, paddingVertical: 11 }} />}</View>
    <Notice message={error} onRetry={errorSource === 'connection' ? reconnect : read} />
  </View>;
  return <Screen scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><FlatList data={posts} keyExtractor={(post) => post.id} renderItem={({ item }) => <SavedDiscovery post={item} />} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 }} ListHeaderComponent={header} ItemSeparatorComponent={() => <View style={{ height: 19 }} />} initialNumToRender={4} windowSize={7} ListEmptyComponent={loading ? <ActivityIndicator color={c.green} style={{ padding: 40 }} /> : !error ? <EmptyState icon="bookmark" title="A little room for possibility." description="Save a story while connected, then refresh your saved content to keep a copy here for another day." /> : null} ListFooterComponent={posts.length ? <View style={{ gap: 8, alignItems: 'center', paddingHorizontal: 16, paddingTop: 28 }}><Icon name="bookmark" size={17} color={c.muted} /><Text variant="caption" style={{ textAlign: 'center' }}>This device keeps up to 100 saved discoveries. Likes, comments, and other changes are available when you reconnect.</Text></View> : null} /></Screen>;
}
function SavedDiscovery({ post }) {
  const { colors: c } = useTheme(); const s = useThemedStyles(styles);
  const photo = post.media?.[0]?.url; const [photoFailed, setPhotoFailed] = useState(false);
  useEffect(() => setPhotoFailed(false), [photo, post.cachedAt]);
  const initials = (post.author?.displayName || 'Explorer').slice(0, 2).toUpperCase();
  return <View style={s.card}>
    <View style={s.author}><View style={s.avatar}><Text variant="label" style={{ color: c.onAccent, fontSize: 12 }}>{initials}</Text></View><View style={{ flex: 1, gap: 2 }}><Text variant="label">{post.author?.displayName || 'An explorer'}</Text>{post.author?.username && <Text variant="caption">@{post.author.username}</Text>}</View><Icon name="bookmark" size={17} color={c.green} /></View>
    {photo && !photoFailed ? <Image source={{ uri: photo }} cachePolicy="disk" contentFit="cover" recyclingKey={photo} accessibilityLabel={`Saved photograph${post.spot?.name ? ` of ${post.spot.name}` : ''}`} style={s.photo} onError={() => setPhotoFailed(true)} /> : <View style={s.placeholder}><Icon name="image" size={27} color={c.green} /><Text variant="caption">{photo ? 'Photo unavailable on this device' : 'A discovery in words'}</Text></View>}
    <View style={{ gap: 14, padding: 18 }}>
      {post.spot?.name && <View style={[layout.row, { alignItems: 'flex-start', gap: 8 }]}><Icon name="map-pin" color={c.green} size={16} /><View style={{ flex: 1, gap: 3 }}><Text variant="label" style={{ color: c.green }}>{post.spot.name}</Text>{post.spot.address && <Text variant="caption">{post.spot.address}</Text>}</View></View>}
      <Text selectable style={{ lineHeight: 24 }}>{post.caption}</Text><Text variant="caption" style={{ fontSize: 10 }}>Saved copy · read-only</Text>
    </View>
  </View>;
}
const styles = (c) => ({ status: { gap: 15, padding: 19, borderRadius: 23, backgroundColor: c.softGreen }, statusIcon: { width: 41, height: 41, borderRadius: 14, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }, card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 24, overflow: 'hidden' }, author: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 15 }, avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' }, photo: { width: '100%', aspectRatio: 1.4, backgroundColor: c.softGreen }, placeholder: { minHeight: 130, backgroundColor: c.softGreen, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 } });
