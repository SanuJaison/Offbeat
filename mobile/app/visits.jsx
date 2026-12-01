import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { Button, EmptyState, Header, Icon, Notice, Screen, Text, layout } from '../src/components/ui';
import { getVisitHistory, visitStatusLabel } from '../src/lib/visits';
import { useTheme, useThemedStyles } from '../src/theme';

export default function VisitHistory() {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const [visits, setVisits] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const revision = useRef(0);
  const requests = useRef(new Set());
  const busy = useRef(false);
  useFocusEffect(useCallback(() => {
    const current = ++revision.current; const controller = new AbortController(); requests.current.add(controller); busy.current = true; setLoading(true); setLoadingMore(false); setError(''); setCursor(null);
    getVisitHistory({}, { signal: controller.signal }).then((data) => { if (current === revision.current) { setVisits(data.visits); setCursor(data.nextCursor); } }).catch((err) => { if (current === revision.current && !controller.signal.aborted) setError(err.message); }).finally(() => { requests.current.delete(controller); if (current === revision.current) { busy.current = false; setLoading(false); } });
    return () => { revision.current += 1; requests.current.forEach((request) => request.abort()); requests.current.clear(); busy.current = false; };
  }, [attempt]));
  async function more() { if (!cursor || busy.current) return; const current = revision.current; const controller = new AbortController(); requests.current.add(controller); busy.current = true; setLoadingMore(true); setError(''); try { const data = await getVisitHistory({ cursor }, { signal: controller.signal }); if (current === revision.current) { setVisits((previous) => [...previous, ...data.visits.filter((visit) => !previous.some((item) => item.id === visit.id))]); setCursor(data.nextCursor); } } catch (err) { if (current === revision.current && !controller.signal.aborted) setError(err.message); } finally { requests.current.delete(controller); if (current === revision.current) { busy.current = false; setLoadingMore(false); } } }
  const header = <View style={{ gap: 22, paddingBottom: 24 }}><Header title="Your visits" onBack={() => router.canGoBack() ? router.back() : router.replace('/profile')} /><View style={{ gap: 10 }}><Text variant="eyebrow" style={{ color: c.green }}>A LITTLE COLLECTION OF DAYS OUT</Text><Text variant="title">Places you’ve been.{ '\n' }Moments you keep.</Text><Text style={{ color: c.muted }}>Your private visit history. A place to remember the detours, the discoveries, and the days that felt different.</Text></View><View style={s.privacy}><Icon name="lock" color={c.green} size={16} /><Text variant="caption" style={{ flex: 1 }}>Only you can see this history. Exact check-in coordinates aren’t stored here.</Text></View><Notice message={error} onRetry={() => setAttempt((value) => value + 1)} /></View>;
  return <Screen scroll={false} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><FlatList data={visits} keyExtractor={(visit) => visit.id} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 }} ListHeaderComponent={header} renderItem={({ item: visit }) => <VisitRow visit={visit} />} ItemSeparatorComponent={() => <View style={{ height: 14 }} />} initialNumToRender={8} windowSize={7} refreshing={loading && visits.length > 0} onRefresh={() => setAttempt((value) => value + 1)} ListEmptyComponent={loading ? <View style={{ padding: 45 }}><ActivityIndicator color={c.green} /></View> : !error ? <EmptyState icon="map-pin" title="Your next somewhere is waiting." description="Open a place and choose “I’ve been here” to keep a visit in your private history." action={<Button title="Find a place" icon="compass" onPress={() => router.push('/explore')} />} /> : null} ListFooterComponent={cursor ? <Button title="A few more memories" icon="arrow-down" variant="secondary" loading={loadingMore} onPress={more} style={{ marginTop: 20 }} /> : null} /></Screen>;
}
function VisitRow({ visit }) {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const visitDay = visit.visitDay || visit.visitedAt?.slice(0, 10);
  // A recorded calendar day must not shift when the viewer changes time zones.
  const date = new Date(`${visitDay}T12:00:00`);
  const confirmed = visit.verificationStatus === 'location-confirmed';
  const spot = visit.spot;
  return <Pressable accessibilityRole={spot ? 'button' : undefined} accessibilityLabel={spot ? `Open ${spot.name}` : undefined} disabled={!spot} onPress={() => router.push(`/spot/${spot.id}`)} style={s.card}><View style={layout.row}>{spot?.photos?.[0]?.url ? <Image source={{ uri: spot.photos[0].url }} contentFit="cover" style={s.photo} /> : <View style={[s.photo, { alignItems: 'center', justifyContent: 'center' }]}><Icon name="map-pin" color={c.green} size={25} /></View>}<View style={{ flex: 1, gap: 5 }}><Text variant="label">{spot?.name || 'A place no longer available'}</Text><Text variant="caption">{Number.isFinite(date.getTime()) ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : 'Visit recorded'}</Text>{spot?.address && <Text variant="caption" numberOfLines={1}>{spot.address}</Text>}</View>{spot && <Icon name="chevron-right" color={c.muted} size={18} />}</View><View style={[layout.row, { gap: 6 }]}><Icon name={confirmed ? 'map-pin' : 'bookmark'} color={confirmed ? c.green : c.muted} size={13} /><Text variant="caption" style={{ color: confirmed ? c.green : c.muted }}>{visitStatusLabel(visit.verificationStatus)}</Text></View></Pressable>;
}
const styles = (c) => StyleSheet.create({ card: { padding: 17, gap: 15, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }, photo: { width: 67, height: 74, borderRadius: 13, backgroundColor: c.softGreen }, privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 15, borderRadius: 17, backgroundColor: c.softGreen } });
