import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Avatar, Button, Chip, EmptyState, Header, Icon, Notice, Screen, Text, layout } from '../../src/components/ui';
import PostCard from '../../src/components/posts/PostCard';
import SpotCard from '../../src/components/spots/SpotCard';
import { getCollection, getCollectionItems, setCollectionItem, shareCollection, useCollectionPages } from '../../src/lib/collections';
import { useSession } from '../../src/session/SessionProvider';
import { useTheme, useThemedStyles } from '../../src/theme';

const first = (value) => Array.isArray(value) ? value[0] : value;
export default function CollectionDetail() {
  const params = useLocalSearchParams();
  const id = first(params.id);
  const { user, status } = useSession();
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const [kind, setKind] = useState(first(params.kind) === 'spots' ? 'spots' : 'posts');
  const [busy, setBusy] = useState('');
  const [actionError, setActionError] = useState('');
  const [copied, setCopied] = useState(false);
  const mutation = useRef(false);
  const scope = `${id}:${user?.id || status}`;
  const scopeRef = useRef(scope); scopeRef.current = scope;
  const meta = useCollectionPages({ cacheKey: `collection:${scope}`, field: 'items', enabled: !!id, load: async (_, options) => ({ ...await getCollection(id, options), items: [], nextCursor: null }) });
  const collection = meta.data?.collection;
  const page = useCollectionPages({ cacheKey: `collection-items:${scope}`, field: kind, enabled: !!collection, load: (cursor, options) => getCollectionItems(id, kind, { cursor, limit: 12 }, options) });
  const authenticated = status === 'authenticated';
  async function remove(itemId) {
    if (mutation.current || !collection?.canEdit) return;
    mutation.current = true; setBusy(itemId); setActionError('');
    const started = scope;
    try { const data = await setCollectionItem(id, kind, itemId, false); if (scopeRef.current === started) { page.remove(itemId); meta.updateData((previous) => ({ ...previous, collection: data.collection })); } }
    catch (failure) { if (scopeRef.current === started) setActionError(failure.message); }
    finally { mutation.current = false; if (scopeRef.current === started) setBusy(''); }
  }
  async function share() {
    if (mutation.current || !collection) return;
    mutation.current = true; setBusy('share'); setActionError(''); setCopied(false);
    const started = scope;
    try { const result = await shareCollection(collection); if (scopeRef.current === started) setCopied(result === 'copied'); }
    catch (failure) { if (scopeRef.current === started) setActionError(failure.message || 'Sharing did not open. Please try again.'); }
    finally { mutation.current = false; if (scopeRef.current === started) setBusy(''); }
  }
  const refresh = () => { meta.refresh(); page.refresh(); };
  const header = <View style={{ gap: 23, paddingBottom: 22 }}>
    <Header title="A collection of possibilities" onBack={() => router.canGoBack() ? router.back() : router.replace(authenticated ? '/collections' : '/')} />
    <Notice message={meta.error} onRetry={meta.refresh} />
    {meta.loading && !collection ? <View style={s.loading}><ActivityIndicator color={c.green} /><Text variant="caption">Opening this collection…</Text></View> : null}
    {!!collection && <>
      <View style={s.cover}>{collection.coverImage?.url ? <Image source={{ uri: collection.coverImage.url }} contentFit="cover" style={{ width: '100%', height: '100%' }} /> : <><Icon name="layers" size={49} color={c.lime} /><Text variant="eyebrow" style={{ color: c.brandMuted }}>A LITTLE ROOM FOR POSSIBILITY</Text></>}<View style={s.visibility}><Icon name={collection.visibility === 'public' ? 'globe' : 'lock'} color={c.photoText} size={13} /><Text variant="caption" style={{ color: c.photoText }}>{collection.visibility === 'public' ? 'Public collection' : 'Only you'}</Text></View></View>
      <View style={{ gap: 12 }}><Text variant="title">{collection.title}</Text>{!!collection.description && <Text style={{ color: c.muted }}>{collection.description}</Text>}<Pressable disabled={!authenticated} accessibilityRole={authenticated ? 'button' : undefined} accessibilityLabel={`View ${collection.owner.displayName}'s profile`} onPress={() => router.push(collection.owner.id === user?.id ? '/profile' : `/user/${encodeURIComponent(collection.owner.username)}`)} style={layout.row}><Avatar user={collection.owner} size={36} /><Text variant="caption" style={{ flex: 1 }}>Collected by @{collection.owner.username}</Text>{authenticated && <Icon name="arrow-up-right" size={16} color={c.muted} />}</Pressable></View>
      <View style={[layout.row, { flexWrap: 'wrap' }]}>{collection.visibility === 'public' && <Button title="Share collection" variant="secondary" icon="share-2" loading={busy === 'share'} disabled={!!busy} onPress={share} style={{ flexGrow: 1 }} />}{collection.canEdit && <Button title="Edit collection" variant="secondary" icon="edit-2" disabled={!!busy} onPress={() => router.push({ pathname: '/collection/edit', params: { id } })} style={{ flexGrow: 1 }} />}</View>
      {collection.visibility === 'private' && <View style={s.privacy}><Icon name="lock" size={17} color={c.green} /><Text variant="caption" style={{ flex: 1 }}>This collection is private. You can make it public in Edit collection when you’re ready to share a link.</Text></View>}
      {!authenticated && <View style={s.privacy}><View style={{ flex: 1, gap: 11 }}><Text variant="label">Keep the good finds close.</Text><Text variant="caption">Sign in to explore these places, read full stories and make a collection of your own.</Text><Button title="Sign in to Offbeat" variant="secondary" icon="arrow-right" onPress={() => router.push('/sign-in')} /></View></View>}
      <Notice message={actionError} />{!!copied && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>Public collection link copied.</Text>}
      <View style={layout.row}><Chip label={`Posts · ${collection.postCount}`} selected={kind === 'posts'} disabled={!!busy} onPress={() => setKind('posts')} style={{ flex: 1 }} /><Chip label={`Places · ${collection.spotCount}`} selected={kind === 'spots'} disabled={!!busy} onPress={() => setKind('spots')} style={{ flex: 1 }} /></View>
      <Notice message={page.error} onRetry={page.refresh} />
    </>}
  </View>;
  const renderItem = ({ item }) => <View style={{ gap: 8 }}>{kind === 'posts' ? authenticated ? <PostCard post={item} onChange={page.update} /> : <GuestStory post={item} /> : authenticated ? <SpotCard spot={item} /> : <GuestPlace spot={item} />}{collection?.canEdit && <Button title="Remove from collection" variant="quiet" icon="minus-circle" loading={busy === item.id} disabled={!!busy} onPress={() => remove(item.id)} style={{ minHeight: 44 }} />}</View>;
  return <Screen scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><FlatList data={collection ? page.items : []} keyExtractor={(item) => item.id} renderItem={renderItem} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 }} ListHeaderComponent={header} ItemSeparatorComponent={() => <View style={{ height: 20 }} />} initialNumToRender={3} windowSize={7} refreshing={!!collection && (meta.loading || page.loading)} onRefresh={refresh} ListEmptyComponent={collection ? page.loading ? <View style={s.loading}><ActivityIndicator color={c.green} /></View> : !page.error ? <EmptyState icon={kind === 'spots' ? 'map-pin' : 'bookmark'} title={collection.canEdit ? 'Leave room for a good find.' : 'More discoveries to come.'} description={collection.canEdit ? `Open a ${kind === 'spots' ? 'place' : 'post'} and choose “Add to a collection” to add it to this collection.` : `There are no available ${kind === 'spots' ? 'places' : 'posts'} to show in this collection.`} action={collection.canEdit ? <Button title={kind === 'spots' ? 'Discover places' : 'Find a story'} variant="secondary" onPress={() => router.push(kind === 'spots' ? '/explore' : '/discover')} /> : undefined} /> : null : null} ListFooterComponent={!!collection && !!page.cursor ? <Button title={kind === 'spots' ? 'More places' : 'More stories'} variant="secondary" loading={page.loadingMore} onPress={page.more} style={{ marginTop: 22 }} /> : null} /></Screen>;
}

function GuestStory({ post }) {
  const { colors: c } = useTheme(); const s = useThemedStyles(styles);
  return <View style={s.preview}>{!!post.media?.[0]?.url && <Image source={{ uri: post.media[0].url }} contentFit="cover" style={s.previewImage} accessibilityLabel={`A photograph of ${post.spot.name}`} />}<View style={{ gap: 11, padding: 19 }}><Text variant="caption">Shared by @{post.author.username}</Text><Text variant="heading">{post.spot.name}</Text><Text style={{ color: c.muted }}>{post.caption}</Text></View></View>;
}
function GuestPlace({ spot }) {
  const { colors: c } = useTheme(); const s = useThemedStyles(styles);
  return <View style={s.preview}>{!!spot.photos?.[0]?.url && <Image source={{ uri: spot.photos[0].url }} contentFit="cover" style={s.previewImage} accessibilityLabel={spot.name} />}<View style={{ gap: 8, padding: 19 }}><Text variant="heading">{spot.name}</Text><Text style={{ color: c.muted }}>{spot.address}</Text></View></View>;
}
const styles = (c) => ({ loading: { paddingVertical: 38, alignItems: 'center', gap: 12 }, cover: { aspectRatio: 1.3, backgroundColor: c.brandSurface, borderRadius: 28, overflow: 'hidden', justifyContent: 'center', alignItems: 'center', gap: 15 }, visibility: { position: 'absolute', left: 17, top: 17, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 17, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.photoScrim }, privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 17, borderRadius: 19, backgroundColor: c.softGreen }, preview: { borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 23, overflow: 'hidden' }, previewImage: { width: '100%', aspectRatio: 1.3 } });
