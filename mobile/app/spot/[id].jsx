import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Avatar, Button, EmptyState, Header, Icon, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import SpotMap from '../../src/components/spots/SpotMap';
import PostCard from '../../src/components/posts/PostCard';
import PhotoCredit from '../../src/components/PhotoCredit';
import { api, getCatalog } from '../../src/lib/api';
import { categoryIcons, categoryLabel, getSpot, getSpots, mapUrl, openSpotMap, priceLabel } from '../../src/lib/spots';
import SpotCard from '../../src/components/spots/SpotCard';
import AddToCollectionSheet from '../../src/components/collections/AddToCollectionSheet';
import { getPosts } from '../../src/lib/posts';
import { useSession } from '../../src/session/SessionProvider';
import { useTheme, useThemedStyles } from '../../src/theme';

export default function SpotDetail() {
  const { id } = useLocalSearchParams();
  const spotId = Array.isArray(id) ? id[0] : id;
  const { user } = useSession();
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const [spot, setSpot] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [gallery, setGallery] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [shared, setShared] = useState(false);
  const [posts, setPosts] = useState([]);
  const [postsCursor, setPostsCursor] = useState(null);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState('');
  const [moreLoading, setMoreLoading] = useState(false);
  const [related, setRelated] = useState([]);
  const [visitSummary, setVisitSummary] = useState(null);
  const [organizing, setOrganizing] = useState(false);
  const generation = useRef(0);
  const requests = useRef(new Set());
  const postsBusy = useRef(false);
  const deleteBusy = useRef(false);
  const previousSpot = useRef(null);
  const currentSpot = useRef(spotId); currentSpot.current = spotId;
  useFocusEffect(useCallback(() => {
    const current = ++generation.current; const controller = new AbortController(); requests.current.add(controller);
    const active = () => current === generation.current && !controller.signal.aborted;
    setLoading(true); setError(''); setMoreLoading(false);
    if (previousSpot.current !== spotId) { setSpot(null); setPosts([]); setPostsCursor(null); setGallery(false); setOrganizing(false); setConfirmDelete(false); setShared(false); setDeleting(false); previousSpot.current = spotId; }
    if (!spotId) { setLoading(false); setPostsLoading(false); setError('This place could not be found.'); requests.current.delete(controller); return; }
    setRelated([]); setVisitSummary(null);
    getSpot(spotId, { signal: controller.signal }).then(async (data) => {
      if (!active()) return;
      setSpot(data.spot); setSelectedPhoto(0);
      const { latitude, longitude } = data.spot.coordinates;
      try { const nearby = await getSpots({ category: data.spot.category, lat: latitude, lng: longitude, radiusKm: 30, limit: 5 }, { signal: controller.signal }); if (active()) setRelated(nearby.spots.filter((place) => place.id !== spotId).slice(0, 4)); } catch { /* Related places are supplementary. */ }
    }).catch((err) => { if (active()) { setError(err.message); if ([403, 404].includes(err.status)) setSpot(null); } }).finally(() => { if (active()) setLoading(false); });
    api(`/spots/${spotId}/visits`, { signal: controller.signal }).then((data) => { if (active()) setVisitSummary(data.summary); }).catch(() => {});
    getCatalog().then((data) => { if (active()) setCatalog(data); }).catch(() => {});
    postsBusy.current = true; setPostsLoading(true); setPostsError('');
    getPosts({ spotId, limit: 8 }, { signal: controller.signal }).then((data) => { if (active()) { setPosts(data.posts); setPostsCursor(data.nextCursor); } }).catch((err) => { if (active()) setPostsError(err.message); }).finally(() => { if (active()) { postsBusy.current = false; setPostsLoading(false); } });
    return () => { generation.current += 1; requests.current.forEach((request) => request.abort()); requests.current.clear(); postsBusy.current = false; };
  }, [spotId, attempt]));
  const back = () => router.canGoBack() ? router.back() : router.replace('/explore');
  const owner = spot?.createdBy?.id === user?.id;
  async function remove() {
    if (deleteBusy.current || !spot) return; deleteBusy.current = true; setDeleting(true); setError('');
    const current = generation.current; const target = spot.id;
    try { await api(`/spots/${target}`, { method: 'DELETE' }); if (current === generation.current && currentSpot.current === target) router.replace('/explore'); }
    catch (err) { if (current === generation.current && currentSpot.current === target) setError(err.message); }
    finally { deleteBusy.current = false; if (current === generation.current) setDeleting(false); }
  }
  async function directions() { try { await openSpotMap(spot, true); } catch { setError('Directions could not be opened. Please try again.'); } }
  async function share() {
    setShared(false);
    try {
      if (Platform.OS === 'web' && !globalThis.navigator?.share) { await globalThis.navigator.clipboard.writeText(mapUrl(spot)); setShared(true); }
      else await Share.share({ title: spot.name, message: `${spot.name}\n${spot.address}\n${mapUrl(spot)}` });
    } catch (err) { if (err?.name !== 'AbortError') setError('Sharing could not be opened. Use “Take me there” to open its map link.'); }
  }
  const image = spot?.photos?.[selectedPhoto];
  async function morePosts() {
    if (!postsCursor || postsBusy.current) return;
    const current = generation.current; const target = spotId; const controller = new AbortController(); requests.current.add(controller);
    postsBusy.current = true; setMoreLoading(true); setPostsError('');
    try { const data = await getPosts({ spotId: target, limit: 8, cursor: postsCursor }, { signal: controller.signal }); if (current === generation.current && currentSpot.current === target && !controller.signal.aborted) { setPosts((items) => [...items, ...data.posts.filter((item) => !items.some((post) => post.id === item.id))]); setPostsCursor(data.nextCursor); } }
    catch (err) { if (current === generation.current && !controller.signal.aborted) setPostsError(err.message); }
    finally { requests.current.delete(controller); if (current === generation.current) { postsBusy.current = false; setMoreLoading(false); } }
  }
  return <Screen edges={['top', 'bottom']} contentStyle={{ gap: 24 }}>
    <Header title="A place worth knowing" onBack={back} action={spot ? <IconButton name="share" label="Share this place" onPress={share} /> : undefined} />
    <Notice message={error} onRetry={!spot ? () => setAttempt((value) => value + 1) : undefined} />
    {shared && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>The place’s map link is copied.</Text>}
    {loading && !spot && <View style={{ padding: 70 }}><ActivityIndicator color={c.green} /></View>}
    {spot && <>
      <View style={{ gap: 11 }}><Pressable accessibilityRole="button" accessibilityLabel={`Open photos of ${spot.name}`} disabled={!image} onPress={() => setGallery(true)} style={s.cover}>{image ? <Image source={{ uri: image.url }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={spot.name} /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="image" size={44} color={c.green} /></View>}<View style={s.photoCount}><Icon name="image" size={14} color={c.photoText} /><Text variant="caption" style={{ color: c.photoText }}>{spot.photos?.length || 0} photos</Text></View></Pressable>{spot.photos?.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>{spot.photos.map((photo, index) => <Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={`Show photo ${index + 1}`} accessibilityState={{ selected: selectedPhoto === index }} onPress={() => setSelectedPhoto(index)} style={[s.thumbnail, selectedPhoto === index && { borderColor: c.green }]}><Image source={{ uri: photo.url }} style={{ flex: 1, borderRadius: 10 }} contentFit="cover" /></Pressable>)}</ScrollView>}</View>
      <PhotoCredit credit={image?.credit} onError={setError} />
      <View style={{ gap: 12 }}><View style={layout.row}><View style={s.category}><Icon name={categoryIcons[spot.category] || 'compass'} size={13} color={c.green} /><Text variant="caption" style={{ color: c.green }}>{catalog?.categories.find((item) => item.id === spot.category)?.label || categoryLabel(spot.category)}</Text></View><Text variant="caption">{catalog?.priceRanges?.find((item) => item.id === spot.priceRange)?.label || priceLabel(spot.priceRange)}</Text></View><Text variant="title" style={{ fontSize: 35, lineHeight: 41 }}>{spot.name}</Text><View style={[layout.row, { alignItems: 'flex-start', gap: 7 }]}><Icon name="map-pin" size={15} color={c.muted} /><Text style={{ color: c.muted, fontSize: 14, lineHeight: 21, flex: 1 }}>{spot.address}</Text></View></View>
      <Button title="Take me there" icon="navigation" onPress={directions} />
      <Button title="Send to an explorer" icon="send" variant="secondary" onPress={() => router.push({ pathname: '/conversation/new', params: { sharedSpotId: spot.id } })} />
      <Button title="Add to a collection" icon="layers" variant="quiet" onPress={() => setOrganizing(true)} />
      {spot.community && <View style={[layout.wrap, { padding: 17, borderWidth: 1, borderColor: c.line, borderRadius: 20 }]}><Text variant="caption">{spot.community.experiences} experiences</Text><Text variant="caption">· {spot.community.saves} post saves</Text><Text variant="caption">· {spot.community.helpful} helpful votes</Text>{visitSummary && <Text variant="caption">· {visitSummary.uniqueVisitors} visitors</Text>}</View>}
      <Button title="I’ve been here" icon="check-circle" variant="secondary" onPress={() => router.push({ pathname: '/visit', params: { spotId: spot.id, ...(posts.find((post) => post.type === 'spot') ? { originalPostId: posts.find((post) => post.type === 'spot').id } : {}) } })} />
      {spot.createdBy && <Pressable accessibilityRole="button" accessibilityLabel={`View ${spot.createdBy.displayName}’s profile`} onPress={() => router.push(`/user/${encodeURIComponent(spot.createdBy.username)}`)} style={s.contributor}><Avatar user={spot.createdBy} size={42} /><View style={{ gap: 2, flex: 1 }}><Text variant="caption">FOUND & SHARED BY</Text><Text variant="label">{spot.createdBy.displayName}</Text></View><Icon name="arrow-up-right" size={17} color={c.green} /></Pressable>}
      <View style={{ gap: 13 }}><Text variant="heading">A little about this place.</Text><Text style={{ lineHeight: 26 }}>{spot.description}</Text></View>
      {spot.moods?.length > 0 && <View style={layout.wrap}>{spot.moods.map((mood) => <View key={mood} style={s.tag}><Text variant="caption" style={{ color: c.green }}>{catalog?.moods.find((item) => item.id === mood)?.label || mood}</Text></View>)}</View>}
      <View style={s.detailCard}><Text variant="heading">Good to know.</Text><Detail icon="sun" label="The setting" value={catalog?.settings?.find((item) => item.id === spot.setting)?.label || ({ indoor: 'Indoors', outdoor: 'Outdoors', both: 'Indoors & outdoors' }[spot.setting])} />{spot.bestTime ? <Detail icon="clock" label="Best time to go" value={spot.bestTime} /> : null}{spot.activities?.length ? <Detail icon="compass" label="Perfect for" value={spot.activities.join(' · ')} /> : null}{spot.amenities?.length ? <Detail icon="check-circle" label="The little comforts" value={spot.amenities.join(' · ')} /> : null}</View>
      {spot.tips ? <View style={s.tip}><Icon name="sun" size={25} color={c.green} /><Text variant="eyebrow" style={{ color: c.green }}>A TIP FROM THE EXPLORER</Text><Text style={{ fontSize: 17, lineHeight: 27 }}>{spot.tips}</Text></View> : null}
      <View style={{ gap: 14 }}><Text variant="heading">Find your way.</Text><SpotMap spots={[spot]} height={260} /><Text variant="caption">{spot.address}</Text></View>
      <View style={{ gap: 17 }}><View style={layout.between}><Text variant="heading" style={{ flex: 1 }}>Every place has more stories.</Text><Icon name="message-circle" color={c.green} /></View><Button title="Share your experience" icon="camera" variant="secondary" onPress={() => router.push({ pathname: '/post/compose', params: { spotId: spot.id, type: 'experience', ...(posts.find((post) => post.type === 'spot') ? { originalPostId: posts.find((post) => post.type === 'spot').id } : {}) } })} /><Notice message={postsError} onRetry={() => setAttempt((value) => value + 1)} />{postsLoading && !posts.length ? <ActivityIndicator color={c.green} /> : !posts.length && !postsError ? <EmptyState compact icon="message-circle" title="Add a new perspective." description="Been here? Share a photograph, a useful tip, and what the place felt like to you." /> : posts.map((post) => <PostCard key={post.id} post={post} onChange={(next) => setPosts((current) => current.map((item) => item.id === next.id ? next : item))} />)}{postsCursor && <Button title="More community stories" variant="quiet" icon="arrow-down" loading={moreLoading} onPress={morePosts} />}</View>
      {owner && <View style={{ gap: 10 }}><Text variant="eyebrow">YOUR CONTRIBUTION</Text><Button title="Edit place details" icon="edit-2" variant="secondary" onPress={() => router.push({ pathname: '/spot/edit', params: { id: spot.id } })} /><Button title="Remove this place" icon="trash-2" variant="quiet" onPress={() => setConfirmDelete(true)} /></View>}
      {related.length > 0 && <View style={{ gap: 16 }}><Text variant="heading">Another little detour?</Text><Text variant="caption">More places like this, within 30 km.</Text>{related.map((place) => <SpotCard key={place.id} spot={place} compact />)}</View>}
      {confirmDelete && <View style={s.detailCard}><Text variant="heading">Remove this discovery?</Text><Text style={{ color: c.muted }}>It will no longer appear in place discovery. This action removes your published place.</Text><Button title="Keep this place" variant="secondary" disabled={deleting} onPress={() => setConfirmDelete(false)} /><Button title="Remove place" icon="trash-2" loading={deleting} onPress={remove} /></View>}
    </>}
    <Modal visible={gallery} animationType="fade" onRequestClose={() => setGallery(false)}><SafeAreaView style={{ flex: 1, backgroundColor: c.background }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20 }}><Text variant="label">{selectedPhoto + 1} / {spot?.photos?.length}</Text><IconButton name="x" label="Close photo gallery" onPress={() => setGallery(false)} /></View>{image && <Image source={{ uri: image.url }} contentFit="contain" style={{ flex: 1 }} accessibilityLabel={`${spot.name}, photo ${selectedPhoto + 1}`} />}<View style={{ paddingHorizontal: 20 }}><PhotoCredit credit={image?.credit} onError={setError} /><Notice message={error} /></View><View style={{ padding: 20, flexDirection: 'row', gap: 12 }}><Button title="Previous" icon="arrow-left" variant="secondary" style={{ flex: 1 }} disabled={selectedPhoto === 0} onPress={() => setSelectedPhoto((index) => index - 1)} /><Button title="Next" icon="arrow-right" variant="secondary" style={{ flex: 1 }} disabled={selectedPhoto >= (spot?.photos?.length || 1) - 1} onPress={() => setSelectedPhoto((index) => index + 1)} /></View></SafeAreaView></Modal>
    <AddToCollectionSheet visible={organizing} spotId={spotId} onClose={() => setOrganizing(false)} />
  </Screen>;
}
function Detail({ icon, label, value }) { const { colors: c } = useTheme(); if (!value) return null; return <View style={[layout.row, { alignItems: 'flex-start', gap: 13 }]}><Icon name={icon} color={c.green} size={19} /><View style={{ flex: 1, gap: 4 }}><Text variant="caption">{label}</Text><Text variant="label">{value}</Text></View></View>; }
const styles = (c) => StyleSheet.create({ cover: { width: '100%', aspectRatio: 1.05, borderRadius: 25, overflow: 'hidden', backgroundColor: c.softGreen }, photoCount: { position: 'absolute', bottom: 15, right: 15, flexDirection: 'row', gap: 7, alignItems: 'center', backgroundColor: c.photoScrim, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20 }, thumbnail: { width: 70, height: 70, borderRadius: 13, borderWidth: 2, borderColor: 'transparent', padding: 2 }, category: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 20, backgroundColor: c.softGreen, paddingHorizontal: 11, paddingVertical: 6 }, contributor: { paddingVertical: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line, flexDirection: 'row', alignItems: 'center', gap: 12 }, tag: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: c.softGreen }, detailCard: { padding: 22, gap: 22, borderRadius: 23, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }, tip: { padding: 23, borderRadius: 23, backgroundColor: c.softGreen, gap: 11 } });
