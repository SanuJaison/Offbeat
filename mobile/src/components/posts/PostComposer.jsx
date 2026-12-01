import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Avatar, Button, Chip, Field, Icon, IconButton, Notice, Text, layout } from '../ui';
import SpotCard from '../spots/SpotCard';
import { api, getCatalog } from '../../lib/api';
import { chooseSpotPhotos, getSpots, uploadSpotPhotos } from '../../lib/spots';
import { useSession } from '../../session/SessionProvider';
import { useTheme, useThemedStyles } from '../../theme';

const types = [{ id: 'experience', label: 'Experience', icon: 'camera' }, { id: 'recommendation', label: 'Recommendation', icon: 'compass' }, { id: 'visit', label: 'Visit update', icon: 'map-pin' }];
const cleanTags = (value) => [...new Set(value.split(/[ ,]+/).map((tag) => tag.replace(/^#/, '').trim()).filter(Boolean))];
const discardAssets = (ids) => Promise.allSettled(ids.map((id) => api(`/media/${encodeURIComponent(id)}`, { method: 'DELETE' })));

export default function PostComposer({ initialSpot, initialPost, originalPost, initialVisitId, initialVisitDate, initialType = 'experience', onSaved }) {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const { user } = useSession();
  const [spot, setSpot] = useState(initialPost?.spot || initialSpot || originalPost?.spot || null);
  const [type, setType] = useState(initialPost?.type || initialType);
  const [caption, setCaption] = useState(initialPost?.caption || '');
  const [rating, setRating] = useState(Number.isInteger(initialPost?.rating) && initialPost.rating >= 1 && initialPost.rating <= 5 ? initialPost.rating : null);
  const [media, setMedia] = useState(initialPost?.media || []);
  const [moods, setMoods] = useState(initialPost?.moods || []);
  const [tags, setTags] = useState((initialPost?.tags || []).join(', '));
  const [visitDate, setVisitDate] = useState(initialPost?.visitDate?.slice(0, 10) || initialVisitDate || '');
  const [catalog, setCatalog] = useState(null);
  const [search, setSearch] = useState('');
  const [places, setPlaces] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const mounted = useRef(true);
  const staged = useRef(new Set());
  const locked = busy || uploading;
  useEffect(() => { mounted.current = true; getCatalog().then((data) => { if (mounted.current) setCatalog(data); }).catch(() => {}); return () => { mounted.current = false; discardAssets([...staged.current]); }; }, []);
  useEffect(() => {
    if (spot) return;
    let active = true; const controller = new AbortController();
    const timer = setTimeout(() => { setSearching(true); setSearchError(''); getSpots({ q: search.trim(), limit: 8 }, { signal: controller.signal }).then((data) => { if (active) setPlaces(data.spots); }).catch((err) => { if (active) setSearchError(err.message); }).finally(() => { if (active) setSearching(false); }); }, 300);
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [search, spot]);
  async function photos() {
    if (locked || media.length >= 6) return; setUploading(true); setError('');
    try {
      const selected = await chooseSpotPhotos(6 - media.length); if (!selected.length) return;
      const data = await uploadSpotPhotos(selected);
      if (!mounted.current) { await discardAssets(data.media.map((item) => item.id)); return; }
      data.media.forEach((item) => staged.current.add(item.id)); setMedia((current) => [...current, ...data.media]); setFields((current) => ({ ...current, mediaIds: undefined }));
    } catch (err) { if (mounted.current) setError(err.message); } finally { if (mounted.current) setUploading(false); }
  }
  function removePhoto(item) { setMedia((current) => current.filter((image) => image.id !== item.id)); if (staged.current.has(item.id)) api(`/media/${item.id}`, { method: 'DELETE' }).then(() => staged.current.delete(item.id)).catch(() => {}); }
  async function save() {
    if (locked) return;
    const nextErrors = {};
    if (!spot) nextErrors.spotId = 'Choose the place your story belongs to.';
    if (caption.trim().length < 10) nextErrors.caption = 'Add at least 10 characters to tell your story.';
    if (type === 'experience' && !media.length) nextErrors.mediaIds = 'Add at least one photo from your experience.';
    const parsedTags = cleanTags(tags);
    if (parsedTags.length > 8 || parsedTags.some((tag) => !/^[\p{L}\p{N}_-]{1,30}$/u.test(tag))) nextErrors.tags = 'Use up to 8 tags, each under 30 letters, numbers, underscores or hyphens.';
    if (visitDate) { const date = new Date(`${visitDate}T00:00:00.000Z`); if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== visitDate || date.getTime() > Date.now() + 86400000) nextErrors.visitDate = 'Use a valid visit date as YYYY-MM-DD, no later than today.'; }
    setFields(nextErrors); if (Object.keys(nextErrors).length) { setError('A little more detail is needed. Check the highlighted fields.'); return; }
    setBusy(true); setError('');
    try {
      const body = { caption: caption.trim(), mediaIds: media.map((item) => item.id), moods, tags: parsedTags, ...(type === 'experience' ? { rating } : {}), ...(visitDate ? { visitDate } : initialPost?.visitDate ? { visitDate: null } : {}) };
      if (!initialPost) Object.assign(body, { spotId: spot.id, type, ...(originalPost ? { originalPostId: originalPost.id } : {}), ...(initialVisitId ? { visitId: initialVisitId } : {}) });
      const data = await api(initialPost ? `/posts/${initialPost.id}` : '/posts', { method: initialPost ? 'PATCH' : 'POST', body });
      const removed = (initialPost?.media || []).filter((item) => !media.some((image) => image.id === item.id)).map((item) => item.id);
      const unused = [...staged.current].filter((id) => !media.some((item) => item.id === id));
      staged.current.clear(); discardAssets([...removed, ...unused]); onSaved(data.post);
    } catch (err) { setError(err.message); setFields(err.fields || {}); } finally { if (mounted.current) setBusy(false); }
  }
  return <View style={{ gap: 23 }}>
    <View style={{ gap: 10 }}><Text variant="eyebrow" style={{ color: c.green }}>{initialPost ? 'A LITTLE MORE TO THE STORY' : 'YOUR PERSPECTIVE BELONGS HERE'}</Text><Text variant="title">{initialPost ? 'Refine your story.' : 'Some places stay\nwith you.'}</Text><Text style={{ color: c.muted }}>{type === 'experience' ? 'A photograph. An honest thought. A small tip that makes someone else’s visit better.' : 'Pass on a place, a moment, or a useful recommendation.'}</Text></View>
    <Notice message={error} />
    {!initialPost && <View style={layout.wrap}>{types.map((item) => <Chip key={item.id} label={item.label} icon={item.icon} selected={type === item.id} disabled={locked} onPress={() => setType(item.id)} />)}</View>}
    <View style={{ gap: 12 }}><View style={layout.between}><Text variant="label">The place in your story</Text>{spot && !initialPost && !originalPost && !initialVisitId && <Button title="Change" variant="quiet" disabled={locked} onPress={() => setSpot(null)} style={{ minHeight: 44, padding: 0 }} />}</View>{spot ? <SpotCard spot={spot} compact /> : <><Field label="Find the place" placeholder="Search a name or neighbourhood" value={search} onChangeText={setSearch} maxLength={100} editable={!locked} /><Notice message={searchError} />{searching && <ActivityIndicator color={c.green} />}{places.map((place) => <SpotCard key={place.id} spot={place} compact onPress={() => { setSpot(place); setFields((current) => ({ ...current, spotId: undefined })); }} />)}{!searching && !places.length && !searchError && <Text variant="caption">No places found. Introduce the place from Create first, then return to share your story.</Text>}</>}{fields.spotId && <Text accessibilityRole="alert" variant="caption" style={{ color: c.error }}>{fields.spotId}</Text>}</View>
    {originalPost && <View style={s.linked}><Icon name="git-branch" color={c.green} size={19} /><Text variant="caption" style={{ flex: 1, color: c.green }}>Linked to @{originalPost.author?.username}’s original discovery. Their attribution stays with the story.</Text></View>}
    {(initialVisitId || initialPost?.visitId) && <View style={s.linked}><Icon name="bookmark" color={c.green} size={19} /><Text variant="caption" style={{ flex: 1 }}>This story is linked to your recorded visit. The place and visit date stay together, and its recorded confirmation status can appear on your post.</Text></View>}
    <View style={{ gap: 12 }}><View style={layout.between}><Text variant="label">Your photographs{type !== 'experience' ? ' · optional' : ''}</Text><Text variant="caption">{media.length}/6</Text></View>{media.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>{media.map((item, index) => <View key={item.id} style={s.photo}><Image source={{ uri: item.url }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={`Your photo ${index + 1}`} /><IconButton name="x" label={`Remove photo ${index + 1}`} disabled={locked} onPress={() => removePhoto(item)} style={s.remove} /></View>)}</ScrollView>}{media.length < 6 && <Button title={uploading ? 'Uploading your perspective…' : 'Add your photos'} variant="secondary" icon="camera" loading={uploading} disabled={busy} onPress={photos} />}{fields.mediaIds && <Text accessibilityRole="alert" variant="caption" style={{ color: c.error }}>{fields.mediaIds}</Text>}</View>
    <View style={{ gap: 9 }}><View style={layout.row}><Avatar user={user} size={30} /><Text variant="caption">Sharing as {user?.displayName}</Text></View><Field label="Tell your story" placeholder="What did it feel like? What should the next person know?" multiline maxLength={3000} value={caption} onChangeText={(value) => { setCaption(value); setFields((current) => ({ ...current, caption: undefined })); }} editable={!locked} error={fields.caption} /><Text variant="caption" style={{ textAlign: 'right' }}>{caption.length}/3000</Text></View>
    {type === 'experience' && <View style={{ gap: 10 }}><View style={layout.between}><Text variant="label">Your rating · optional</Text>{rating !== null && <Button title="Clear rating" variant="quiet" disabled={locked} onPress={() => { setRating(null); setFields((current) => ({ ...current, rating: undefined })); }} style={{ minHeight: 44, paddingVertical: 7, paddingHorizontal: 0 }} />}</View><Text variant="caption">How did this experience feel to you?</Text><View accessibilityRole="radiogroup" accessibilityLabel="Your experience rating" style={[layout.row, { gap: 9 }]}>{[1, 2, 3, 4, 5].map((value) => <Pressable key={value} accessibilityRole="radio" accessibilityLabel={`Rate experience ${value} out of 5`} accessibilityState={{ checked: rating === value, disabled: locked }} aria-checked={rating === value} disabled={locked} onPress={() => { setRating(value); setFields((current) => ({ ...current, rating: undefined })); }} style={({ pressed }) => [{ flex: 1, minHeight: 58, borderRadius: 16, borderWidth: 1, borderColor: rating === value ? c.primary : c.line, backgroundColor: rating === value ? c.primary : c.surface, alignItems: 'center', justifyContent: 'center', gap: 3 }, pressed && { opacity: 0.75 }, locked && { opacity: 0.6 }]}><Icon name="star" size={17} color={rating === value ? c.onPrimary : c.muted} /><Text variant="caption" style={{ color: rating === value ? c.onPrimary : c.text }}>{value}</Text></Pressable>)}</View>{fields.rating && <Text accessibilityRole="alert" variant="caption" style={{ color: c.error }}>{fields.rating}</Text>}</View>}
    {catalog && <View style={{ gap: 12 }}><Text variant="label">The mood · optional</Text><View style={layout.wrap}>{catalog.moods.map((item) => <Chip key={item.id} label={item.label} selected={moods.includes(item.id)} disabled={locked} onPress={() => setMoods((current) => current.includes(item.id) ? current.filter((mood) => mood !== item.id) : [...current, item.id])} />)}</View></View>}
    <Field label="When did you visit? · optional" placeholder="YYYY-MM-DD" value={visitDate} onChangeText={setVisitDate} maxLength={10} keyboardType="numbers-and-punctuation" editable={!locked && !initialVisitId && !initialPost?.visitId} error={fields.visitDate} /><Field label="Tags · optional" placeholder="slowmornings, hiddenfinds, goodcoffee" maxLength={250} value={tags} onChangeText={setTags} editable={!locked} error={fields.tags} />
    <View style={s.linked}><Icon name="heart" size={18} color={c.green} /><Text variant="caption" style={{ flex: 1 }}>An honest experience is welcome. Sharing a story does not require a location check-in.</Text></View>
    <Button title={initialPost ? 'Save your changes' : 'Share your story'} icon="arrow-up-right" loading={busy} disabled={uploading} onPress={save} />
  </View>;
}
const styles = (c) => StyleSheet.create({ photo: { width: 135, height: 170, borderRadius: 17, overflow: 'hidden', backgroundColor: c.subtle }, remove: { position: 'absolute', top: 7, right: 7, width: 35, height: 35, backgroundColor: c.background }, linked: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 16, borderRadius: 17, backgroundColor: c.softGreen } });
