import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Brand, Button, Chip, EmptyState, Field, Icon, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import SpotCard from '../../src/components/spots/SpotCard';
import SpotMap from '../../src/components/spots/SpotMap';
import { getCatalog } from '../../src/lib/api';
import { currentCoordinates, getSpots } from '../../src/lib/spots';
import { useTheme, useThemedStyles } from '../../src/theme';

export default function ExploreScreen() {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const router = useRouter();
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [moods, setMoods] = useState([]);
  const [priceRange, setPriceRange] = useState('');
  const [setting, setSetting] = useState('');
  const [location, setLocation] = useState(null);
  const [radiusKm, setRadiusKm] = useState(10);
  const [locating, setLocating] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useState('list');
  const [spots, setSpots] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const request = useRef(null);
  const pageBusy = useRef(false);
  const focused = useRef(false);
  const mounted = useRef(true);
  const catalogGeneration = useRef(0);
  const locationGeneration = useRef(0);
  const locationBusy = useRef(false);
  const previousFilters = useRef('');
  const filterKey = JSON.stringify({ q: query, category, moods, priceRange, setting, ...(location ? { lat: location.latitude, lng: location.longitude, radiusKm } : {}), limit: 20 });
  const filters = useMemo(() => JSON.parse(filterKey), [filterKey]);
  const filterCount = moods.length + Number(!!priceRange) + Number(!!setting);

  const loadCatalog = useCallback(() => { const current = ++catalogGeneration.current; setCatalogError(''); getCatalog().then((data) => { if (mounted.current && current === catalogGeneration.current) setCatalog(data); }).catch((err) => { if (mounted.current && current === catalogGeneration.current) setCatalogError(err.message); }); }, []);
  useEffect(() => { mounted.current = true; loadCatalog(); return () => { mounted.current = false; catalogGeneration.current += 1; }; }, [loadCatalog]);
  useEffect(() => { const timeout = setTimeout(() => setQuery(search.trim()), 350); return () => clearTimeout(timeout); }, [search]);
  const reload = useCallback(async () => {
    const current = ++generation.current;
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    pageBusy.current = true;
    const serialized = JSON.stringify(filters);
    if (previousFilters.current !== serialized) { setSpots([]); setNextCursor(null); previousFilters.current = serialized; }
    setLoading(true); setLoadingMore(false); setError('');
    try { const result = await getSpots(filters, { signal: controller.signal }); if (generation.current === current) { setSpots(result.spots); setNextCursor(result.nextCursor); } }
    catch (err) { if (generation.current === current && !controller.signal.aborted) setError(err.message); }
    finally { if (generation.current === current) { pageBusy.current = false; setLoading(false); } }
  }, [filters]);
  useFocusEffect(useCallback(() => { focused.current = true; setLocating(false); reload(); return () => { focused.current = false; generation.current += 1; locationGeneration.current += 1; locationBusy.current = false; pageBusy.current = false; request.current?.abort(); }; }, [reload]));
  async function more() {
    if (!nextCursor || pageBusy.current) return;
    const current = generation.current; const controller = new AbortController(); request.current = controller;
    pageBusy.current = true; setLoadingMore(true); setError('');
    try { const result = await getSpots({ ...filters, cursor: nextCursor }, { signal: controller.signal }); if (current === generation.current && !controller.signal.aborted) { setSpots((previous) => [...previous, ...result.spots.filter((spot) => !previous.some((item) => item.id === spot.id))]); setNextCursor(result.nextCursor); } }
    catch (err) { if (current === generation.current && !controller.signal.aborted) setError(err.message); }
    finally { if (current === generation.current) { pageBusy.current = false; setLoadingMore(false); } }
  }
  async function nearby() {
    if (locationBusy.current) return;
    const current = ++locationGeneration.current; locationBusy.current = true; setLocating(true); setError('');
    try { const coordinates = await currentCoordinates(); if (focused.current && current === locationGeneration.current) setLocation(coordinates); }
    catch (err) { if (focused.current && current === locationGeneration.current) setError(err.message); }
    finally { if (current === locationGeneration.current) { locationBusy.current = false; setLocating(false); } }
  }
  function clearFilters() { locationGeneration.current += 1; locationBusy.current = false; setLocating(false); setSearch(''); setQuery(''); setCategory(''); setMoods([]); setPriceRange(''); setSetting(''); setLocation(null); }
  const filtered = !!(query || category || moods.length || priceRange || setting || location);
  const header = <View style={{ gap: 23, paddingBottom: 23 }}>
    <View style={layout.between}><Brand small /><IconButton name="sliders" label={filtersOpen ? 'Close discovery filters' : 'Open discovery filters'} onPress={() => setFiltersOpen(!filtersOpen)} style={filterCount ? { backgroundColor: c.softGreen } : null} /></View>
    <View style={{ gap: 8 }}><Text variant="eyebrow" style={{ color: c.green }}>A LITTLE CURIOSITY GOES A LONG WAY</Text><Text variant="display" style={s.title}>Find a place.{ '\n' }Find your feeling.</Text><Text style={{ color: c.muted }}>Real places, shared by people who found something worth passing on.</Text></View>
    <Field label="Where does your curiosity lead?" placeholder="Search a place, neighbourhood, or idea" value={search} onChangeText={setSearch} maxLength={100} autoCorrect={false} returnKeyType="search" onSubmitEditing={() => setQuery(search.trim())} />
    <View style={layout.wrap}><Chip label="Stories & experiences" icon="message-circle" onPress={() => router.push('/stories')} /><Chip label="Community collections" icon="layers" onPress={() => router.push('/collections?discover=true')} /></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip label="All places" icon="compass" selected={!category} onPress={() => setCategory('')} />{catalog?.categories.map((item) => <Chip key={item.id} label={item.label} selected={category === item.id} onPress={() => setCategory(item.id)} />)}</ScrollView>
    <View style={layout.between}><View style={[layout.row, { flex: 1, flexWrap: 'wrap', gap: 6 }]}><Chip label={location ? `Within ${radiusKm} km ×` : locating ? 'Finding you…' : 'Near me'} icon="navigation" selected={!!location} disabled={locating} onPress={location ? () => setLocation(null) : nearby} /><Chip label={`Filters${filterCount ? ` · ${filterCount}` : ''}`} icon="sliders" selected={filtersOpen} onPress={() => setFiltersOpen(!filtersOpen)} /></View><View style={s.viewPicker}>{[['list', 'list'], ['map', 'map']].map(([value, icon]) => <Pressable key={value} accessibilityRole="button" accessibilityLabel={`${value === 'map' ? 'Map' : 'List'} view`} accessibilityState={{ selected: view === value }} onPress={() => setView(value)} style={[s.viewButton, view === value && { backgroundColor: c.primary }]}><Icon name={icon} size={17} color={view === value ? c.onPrimary : c.muted} /></Pressable>)}</View></View>
    {filtersOpen && <View style={s.filterPanel}><View style={layout.between}><Text variant="heading">Make it your kind of place.</Text><IconButton name="x" label="Close filters" onPress={() => setFiltersOpen(false)} /></View><Notice message={catalogError} onRetry={loadCatalog} />{!catalog && !catalogError && <ActivityIndicator color={c.green} />}{catalog && <><Text variant="eyebrow">THE MOOD</Text><View style={layout.wrap}>{catalog.moods.map((item) => <Chip key={item.id} label={item.label} selected={moods.includes(item.id)} onPress={() => setMoods((values) => values.includes(item.id) ? values.filter((value) => value !== item.id) : [...values, item.id])} />)}</View><Text variant="eyebrow">THE BUDGET</Text><View style={layout.wrap}><Chip label="Any budget" selected={!priceRange} onPress={() => setPriceRange('')} />{catalog.priceRanges?.map((item) => <Chip key={item.id} label={item.label} selected={priceRange === item.id} onPress={() => setPriceRange(item.id)} />)}</View><Text variant="eyebrow">THE SETTING</Text><View style={layout.wrap}><Chip label="Anywhere" selected={!setting} onPress={() => setSetting('')} />{catalog.settings?.map((item) => <Chip key={item.id} label={item.label} selected={setting === item.id} onPress={() => setSetting(item.id)} />)}</View>{location && <><Text variant="eyebrow">HOW FAR?</Text><View style={layout.wrap}>{[2, 5, 10, 25, 50].map((distance) => <Chip key={distance} label={`${distance} km`} selected={radiusKm === distance} onPress={() => setRadiusKm(distance)} />)}</View></>}<Button title="Clear all filters" variant="quiet" icon="rotate-ccw" onPress={clearFilters} /></>}</View>}
    <Notice message={error} onRetry={reload} />
    <View style={layout.between}><Text variant="heading">{location ? 'A little closer to you.' : query ? 'Your discoveries.' : 'Worth knowing about.'}</Text><Text variant="caption">{loading ? 'Finding places…' : `${spots.length}${nextCursor ? '+' : ''} places`}</Text></View>
    {view === 'map' && spots.length > 0 && <SpotMap spots={spots} onSelect={(spot) => router.push(`/spot/${spot.id}`)} />}
  </View>;
  return <Screen scroll={false} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><FlatList
    data={spots} keyExtractor={(spot) => spot.id} extraData={view}
    renderItem={({ item }) => <View style={{ opacity: loading ? 0.55 : 1 }}><SpotCard spot={item} compact={view === 'map'} /></View>}
    ListHeaderComponent={header} ItemSeparatorComponent={() => <View style={{ height: 20 }} />}
    contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
    initialNumToRender={4} maxToRenderPerBatch={5} windowSize={7}
    refreshControl={<RefreshControl refreshing={loading && spots.length > 0} onRefresh={reload} tintColor={c.green} colors={[c.green]} />}
    ListEmptyComponent={loading ? <View style={s.loading}><ActivityIndicator color={c.green} /><Text variant="caption">A new perspective is on its way…</Text></View> : !error ? <EmptyState icon="compass" title={filtered ? 'A different direction, perhaps?' : 'Be the first to put it on the map.'} description={filtered ? 'No places match these choices yet. Widen the search or try another mood.' : 'The community starts with a good find. Introduce a place you think someone else would love.'} action={<Button title={filtered ? 'Clear filters' : 'Introduce a spot'} onPress={filtered ? clearFilters : () => router.push('/create')} icon={filtered ? 'rotate-ccw' : 'plus'} />} /> : null}
    ListFooterComponent={<View style={{ gap: 20, paddingTop: 23 }}>{!!nextCursor && <Button title="A few more discoveries" icon="arrow-down" variant="secondary" loading={loadingMore} disabled={loading} onPress={more} />}{!!location && <Text variant="caption" style={{ textAlign: 'center' }}>Your location is used for this search only.</Text>}</View>}
  /></Screen>;
}
const styles = (c) => StyleSheet.create({ title: { fontSize: 38, lineHeight: 44, letterSpacing: -1.8 }, viewPicker: { flexDirection: 'row', padding: 3, borderWidth: 1, borderColor: c.line, borderRadius: 16 }, viewButton: { width: 42, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12 }, filterPanel: { gap: 15, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }, loading: { padding: 42, alignItems: 'center', gap: 12 } });
