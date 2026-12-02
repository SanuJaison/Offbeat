import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Avatar, Button, Icon, IconButton, Notice, Text, layout } from '../ui';
import { postTypeLabel, sharePost, shortCalendarDate, shortDate, toggleReaction } from '../../lib/posts';
import { useTheme, useThemedStyles } from '../../theme';
import { useSession } from '../../session/SessionProvider';
import { updateSavedPost } from '../../lib/saved-cache';
import PhotoCredit from '../PhotoCredit';

export default function PostCard({ post, onChange, onComments, compact = false, detail = false }) {
  const { user } = useSession();
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const [current, setCurrent] = useState(post);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [photo, setPhoto] = useState(0);
  const [gallery, setGallery] = useState(false);
  useEffect(() => { setCurrent(post); }, [post]);
  useEffect(() => { setPhoto(0); }, [post.id]);
  const openPost = () => router.push(`/post/${current.id}`);
  const media = current.media || [];
  const image = media[Math.min(photo, Math.max(0, media.length - 1))];
  async function react(kind) {
    if (busy) return; setBusy(kind); setError('');
    try {
      const result = await toggleReaction(current, kind);
      // A mutation returns the post itself, without its Following-feed context.
      const repostedBy = Object.prototype.hasOwnProperty.call(result.post, 'repostedBy') ? result.post.repostedBy : current.repostedBy;
      const removedOwnRepost = kind === 'repost' && !result.post.viewer?.reposted && repostedBy?.id === user?.id;
      const updated = { ...result.post, ...(repostedBy && !removedOwnRepost ? { repostedBy } : {}) };
      if (removedOwnRepost) delete updated.repostedBy;
      setCurrent(updated); onChange?.(updated);
      if (kind === 'save' && user?.id) updateSavedPost(user.id, result.post).catch(() => {});
    }
    catch (err) { setError(err.message); } finally { setBusy(''); }
  }
  async function share() {
    if (busy) return; setBusy('share'); setError(''); setCopied(false);
    try { const result = await sharePost(current); setCopied(result === 'copied'); }
    catch (err) { if (err?.name !== 'AbortError') setError('Sharing did not open. Try again.'); } finally { setBusy(''); }
  }
  return <View style={s.card}>
    {!!current.repostedBy?.username && <Pressable accessibilityRole="button" accessibilityLabel={`View ${current.repostedBy.displayName}’s profile`} onPress={() => router.push(`/user/${encodeURIComponent(current.repostedBy.username)}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 17, paddingTop: 12 }}><Icon name="repeat" color={c.green} size={13} /><Text variant="caption">{current.repostedBy.displayName} reposted</Text></Pressable>}
    <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel={`View ${current.author?.displayName || 'explorer'}’s profile`} disabled={!current.author?.username} onPress={() => router.push(`/user/${encodeURIComponent(current.author.username)}`)} style={[layout.row, { flex: 1, gap: 10 }]}><Avatar user={current.author} size={39} /><View style={{ flex: 1, gap: 2 }}><Text variant="label" numberOfLines={1}>{current.author?.displayName || 'Explorer'}</Text><Text variant="caption" style={{ fontSize: 10 }}>{postTypeLabel(current.type)} · {shortDate(current.createdAt)}</Text></View></Pressable><IconButton name={detail ? 'share-2' : 'arrow-up-right'} label={detail ? 'Share this post' : 'Open this post'} onPress={detail ? share : openPost} style={{ backgroundColor: 'transparent' }} /></View>
    {image?.url && <View><Pressable accessibilityRole="button" accessibilityLabel={detail ? 'Open photo gallery' : 'View this experience'} onPress={detail ? () => setGallery(true) : openPost} style={[s.cover, compact && { aspectRatio: 1.65 }]}><Image source={{ uri: image.url }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={`A photograph of ${current.spot?.name || 'this experience'}`} />{media.length > 1 && <View style={s.photoCount}><Icon name="image" size={12} color={c.photoText} /><Text variant="caption" style={{ color: c.photoText }}>{photo + 1}/{media.length}</Text></View>}</Pressable>{detail && media.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 12 }}>{media.map((item, index) => <Pressable key={item.id || item.url} accessibilityRole="button" accessibilityLabel={`View photo ${index + 1}`} accessibilityState={{ selected: photo === index }} onPress={() => setPhoto(index)} style={{ width: 58, height: 58, padding: 2, borderWidth: 2, borderColor: photo === index ? c.green : 'transparent', borderRadius: 12 }}><Image source={{ uri: item.url }} contentFit="cover" style={{ flex: 1, borderRadius: 8 }} /></Pressable>)}</ScrollView>}</View>}
    <View style={s.body}>
      {detail && <PhotoCredit credit={image?.credit} onError={setError} />}
      {current.spot && <Pressable accessibilityRole="button" accessibilityLabel={`View ${current.spot.name}`} onPress={() => router.push(`/spot/${current.spot.id}`)} style={[layout.row, { alignItems: 'flex-start', gap: 8 }]}><Icon name="map-pin" size={16} color={c.green} /><View style={{ flex: 1, gap: 3 }}><Text variant="label" style={{ color: c.green }}>{current.spot.name}</Text>{detail && current.spot.address && <Text variant="caption">{current.spot.address}</Text>}</View><Icon name="chevron-right" size={16} color={c.muted} /></Pressable>}
      <Pressable disabled={detail} accessibilityRole={detail ? undefined : 'button'} accessibilityLabel={detail ? undefined : 'Read the full post'} onPress={openPost}><Text numberOfLines={detail ? undefined : compact ? 2 : 4} style={{ lineHeight: 24 }}>{current.caption}</Text></Pressable>
      {detail && current.type === 'experience' && Number.isInteger(current.rating) && current.rating >= 1 && current.rating <= 5 && <View accessible accessibilityLabel={`Author rated this experience ${current.rating} out of 5`} style={[layout.row, { gap: 7 }]}><Icon name="star" color={c.green} size={16} /><Text variant="caption" style={{ color: c.green }}>Author’s experience rating · {current.rating}/5</Text></View>}
      {current.originalPostId && <Pressable accessibilityRole="button" onPress={() => router.push(`/post/${typeof current.originalPostId === 'string' ? current.originalPostId : current.originalPostId.id}`)} style={s.connection}><Icon name="git-branch" color={c.green} size={14} /><Text variant="caption" style={{ color: c.green, flex: 1 }}>{current.originalPost?.author?.username ? `Inspired by @${current.originalPost.author.username}’s discovery` : 'Inspired by a community discovery'}</Text><Icon name="arrow-up-right" color={c.green} size={13} /></Pressable>}
      {(current.type === 'experience' || current.type === 'visit' || current.visitStatus === 'location-confirmed') && <View style={{ gap: 6 }}><View style={[layout.row, { gap: 6 }]}><Icon name={current.visitStatus === 'location-confirmed' ? 'map-pin' : 'bookmark'} size={13} color={current.visitStatus === 'location-confirmed' ? c.green : c.muted} /><Text variant="caption" style={{ color: current.visitStatus === 'location-confirmed' ? c.green : c.muted }}>{current.visitStatus === 'location-confirmed' ? 'Location-confirmed' : current.type === 'visit' ? 'Unverified visit' : 'Unverified experience'}</Text></View>{detail && current.visitStatus === 'location-confirmed' && <Text variant="caption">A nearby check-in supports this story. It is a useful signal, not absolute proof.</Text>}</View>}
      {detail && current.visitDate && <View style={layout.row}><Icon name="calendar" size={14} color={c.muted} /><Text variant="caption">Visited {shortCalendarDate(current.visitDate)}</Text></View>}
      {detail && current.type === 'experience' && current.counts?.helpful > 0 && <View style={{ gap: 5 }}><View style={[layout.row, { gap: 6 }]}><Icon name="thumbs-up" size={14} color={c.green} /><Text variant="caption" style={{ color: c.green, flex: 1 }}>{current.counts.helpful} {current.counts.helpful === 1 ? 'explorer found' : 'explorers found'} this useful.</Text></View><Text variant="caption">Community feedback is separate from location confirmation.</Text></View>}
      {detail && current.tags?.length > 0 && <Text variant="caption" style={{ color: c.green }}>{current.tags.map((tag) => `#${tag}`).join('  ')}</Text>}
      <View style={s.actions}><Action label="Like" icon="heart" count={current.counts?.likes || 0} selected={current.viewer?.liked} busy={busy === 'like'} disabled={!!busy} onPress={() => react('like')} /><Action label="Comments" icon="message-circle" count={current.counts?.comments || 0} onPress={onComments || openPost} /><Action label="Repost" icon="repeat" count={current.counts?.reposts || 0} selected={current.viewer?.reposted} busy={busy === 'repost'} disabled={!!busy} onPress={() => react('repost')} /><Action label={current.viewer?.saved ? 'Unsave' : 'Save'} icon="bookmark" selected={current.viewer?.saved} busy={busy === 'save'} disabled={!!busy} onPress={() => react('save')} /><Action label="Share" icon="share-2" busy={busy === 'share'} disabled={!!busy} onPress={share} /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Action label="Helpful" icon="thumbs-up" count={current.counts?.helpful || 0} selected={current.viewer?.helpful} busy={busy === 'helpful'} disabled={!!busy} onPress={() => react('helpful')} /><Text variant="caption">Useful for your next visit?</Text></View>
      <Notice message={error} />{copied && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>Post link copied with the author’s attribution.</Text>}
    </View>
    <Modal visible={gallery} animationType="fade" onRequestClose={() => setGallery(false)}><SafeAreaView style={{ flex: 1, backgroundColor: c.background }}><View style={[layout.between, { padding: 20 }]}><Text variant="label">{photo + 1} / {media.length}</Text><IconButton name="x" label="Close photo gallery" onPress={() => setGallery(false)} /></View>{image && <Image source={{ uri: image.url }} contentFit="contain" style={{ flex: 1 }} />}<View style={{ paddingHorizontal: 20 }}><PhotoCredit credit={image?.credit} onError={setError} /><Notice message={error} /></View><View style={{ flexDirection: 'row', gap: 12, padding: 20 }}><Button title="Previous" variant="secondary" icon="arrow-left" disabled={!photo} onPress={() => setPhoto((index) => index - 1)} style={{ flex: 1 }} /><Button title="Next" variant="secondary" icon="arrow-right" disabled={photo >= media.length - 1} onPress={() => setPhoto((index) => index + 1)} style={{ flex: 1 }} /></View></SafeAreaView></Modal>
  </View>;
}
function Action({ label, icon, count, selected, busy, disabled, onPress }) {
  const { colors: c } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label}${count !== undefined ? `, ${count}` : ''}`} accessibilityState={{ selected: !!selected, disabled: !!disabled, busy: !!busy }} disabled={disabled} onPress={onPress} style={{ minWidth: 42, minHeight: 44, gap: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>{busy ? <ActivityIndicator size="small" color={c.green} /> : <Icon name={icon} size={19} color={selected ? c.green : c.muted} />}{count !== undefined && <Text variant="caption" style={{ color: selected ? c.green : c.muted }}>{count}</Text>}</Pressable>;
}
const styles = (c) => StyleSheet.create({ card: { borderWidth: 1, borderColor: c.line, borderRadius: 24, backgroundColor: c.surface, overflow: 'hidden' }, header: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', gap: 8, alignItems: 'center' }, cover: { width: '100%', aspectRatio: 1.08, backgroundColor: c.softGreen }, photoCount: { position: 'absolute', right: 13, top: 13, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.photoScrim }, body: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 8, gap: 14 }, actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: c.line, paddingTop: 5 }, connection: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 11, borderRadius: 12, backgroundColor: c.softGreen } });
