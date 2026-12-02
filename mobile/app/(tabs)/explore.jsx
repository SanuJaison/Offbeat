import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Avatar, Button, Chip, EmptyState, Icon, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import PostTile from '../../src/components/posts/PostTile';
import SpotMap from '../../src/components/spots/SpotMap';
import { getCatalog } from '../../src/lib/api';
import { currentCoordinates, getLocationSuggestions, getMapSpots } from '../../src/lib/spots';
import { usePosts } from '../../src/lib/usePosts';
import { useTheme, useThemedStyles } from '../../src/theme';

export default function ExploreScreen() {
  const { colors: c, scheme } = useTheme();
  const s = useThemedStyles(styles);
  const router = useRouter();
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState('');
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [moods, setMoods] = useState([]);
  const [priceRange, setPriceRange] = useState('');
  const [setting, setSetting] = useState('');
  const [location, setLocation] = useState(null);
  const [locationLabel, setLocationLabel] = useState('');
  const [cityResults, setCityResults] = useState(null);
  const [cityLoading, setCityLoading] = useState(false);
  const [radiusKm, setRadiusKm] = useState(25);
  const [locating, setLocating] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useState('grid');
  const [spots, setSpots] = useState([]);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState('');
  const [error, setError] = useState('');
  const [mapAttempt, setMapAttempt] = useState(0);
  const [mapLimited, setMapLimited] = useState(false);
  const [pendingArea, setPendingArea] = useState(null);
  const [area, setArea] = useState(null);
  const [selected, setSelected] = useState(null);
  const focused = useRef(false);
  const locationGeneration = useRef(0);
  const locationBusy = useRef(false);
  const cityGeneration = useRef(0);
  const cityRequest = useRef(null);
  const filterKey = JSON.stringify({ q: query, category, moods: moods.join(','), priceRange, setting,
    ...(area ? area.bounds : location ? { lat: location.latitude, lng: location.longitude, radiusKm } : {}) });
  const filters = useMemo(() => JSON.parse(filterKey), [filterKey]);
  const feed = usePosts({ ...filters, limit: 24 }, { vary: true });
  const filterCount = moods.length + Number(!!priceRange) + Number(!!setting);
  const cityViewState = useMemo(() => locationLabel && location ? { center: [location.longitude, location.latitude], zoom: 11 - Math.log2(radiusKm / 25), bearing: 0, pitch: 0 } : undefined, [locationLabel, location?.longitude, location?.latitude, radiusKm]);

  useEffect(() => { let active = true; setCatalogError(''); getCatalog().then((data) => { if (active) setCatalog(data); }).catch((failure) => { if (active) setCatalogError(failure.message); }); return () => { active = false; }; }, [catalogAttempt]);
  useEffect(() => { const timer = setTimeout(() => setQuery(search.trim()), 350); return () => clearTimeout(timer); }, [search]);
  useFocusEffect(useCallback(() => {
    focused.current = true; setLocating(false); setCityLoading(false);
    return () => { focused.current = false; locationGeneration.current++; locationBusy.current = false; cityGeneration.current++; cityRequest.current?.abort(); };
  }, []));
  useFocusEffect(useCallback(() => {
    const controller = new AbortController(); setMapLoading(true); setMapError(''); setSelected(null);
    getMapSpots({ ...filters, limit: 50 }, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) { setSpots(data.spots); setMapLimited(!!data.truncated); } })
      .catch((failure) => { if (!controller.signal.aborted) { setMapError(failure.message); setSpots([]); } })
      .finally(() => { if (!controller.signal.aborted) setMapLoading(false); });
    return () => controller.abort();
  }, [filterKey, mapAttempt]));
  async function nearby() {
    if (locationBusy.current) return;
    cityGeneration.current++; cityRequest.current?.abort(); setCityLoading(false);
    const current = ++locationGeneration.current; locationBusy.current = true; setLocating(true); setError('');
    try { const coordinates = await currentCoordinates(); if (focused.current && current === locationGeneration.current) { setLocation(coordinates); setLocationLabel(''); setArea(null); setPendingArea(null); } }
    catch (failure) { if (focused.current && current === locationGeneration.current) setError(failure.message); }
    finally { if (current === locationGeneration.current) { locationBusy.current = false; setLocating(false); } }
  }
  function clearFilters() { locationGeneration.current++; locationBusy.current = false; setLocating(false); setSearch(''); setQuery(''); setCategory(''); setMoods([]); setPriceRange(''); setSetting(''); setLocation(null); setLocationLabel(''); setArea(null); setPendingArea(null); cityGeneration.current++; cityRequest.current?.abort(); setCityLoading(false); }
  function refresh() { feed.refresh(); setMapAttempt((value) => value + 1); }
  function changeSearch(value) { locationGeneration.current++; locationBusy.current = false; setLocating(false); setLocation(null); setLocationLabel(''); setSearch(value); setArea(null); setPendingArea(null); cityGeneration.current++; cityRequest.current?.abort(); setCityLoading(false); }
  function searchArea() { locationGeneration.current++; locationBusy.current = false; setLocating(false); setArea(pendingArea); setPendingArea(null); setLocation(null); setLocationLabel(''); }
  async function findCity() {
    const target = search.trim(); if (target.length < 2) return;
    const current = ++cityGeneration.current; cityRequest.current?.abort();
    const controller = new AbortController(); cityRequest.current = controller;
    setCityLoading(true); setError('');
    try { const data = await getLocationSuggestions(target, { signal: controller.signal }); if (focused.current && current === cityGeneration.current && !controller.signal.aborted) setCityResults(data); }
    catch (failure) { if (focused.current && current === cityGeneration.current && !controller.signal.aborted) setError(failure.message); }
    finally { if (current === cityGeneration.current) setCityLoading(false); }
  }
  function chooseCity(city) {
    const coordinates = city.coordinates;
    if (!Number.isFinite(coordinates?.latitude) || !Number.isFinite(coordinates?.longitude) || Math.abs(coordinates.latitude) > 90 || Math.abs(coordinates.longitude) > 180) { setError('This city’s location could not be opened.'); setCityResults(null); return; }
    locationGeneration.current++; locationBusy.current = false; setLocating(false);
    setLocation(coordinates); setLocationLabel(city.name); setSearch(''); setQuery(''); setArea(null); setPendingArea(null); setCityResults(null); setView('map');
  }
  function openPost(author) { setSelected(null); router.push({ pathname: '/post/feed', params: { id: author.postId } }); }
  function selectSpot(spot) { if (spot.authors?.length === 1) openPost(spot.authors[0]); else setSelected(spot); }
  const filtered = !!(query || category || moods.length || priceRange || setting || location || area);
  const header = <View style={{ gap: 12, paddingHorizontal: 12, paddingBottom: 12 }}>
    <View style={[layout.row, { gap: 8 }]}><View style={[s.search, { flex: 1 }]}><Icon name="search" size={19} color={c.muted} /><TextInput accessibilityLabel="A city, neighbourhood or place" placeholder="Search places, cities, stories" placeholderTextColor={c.muted} selectionColor={c.green} keyboardAppearance={scheme} value={search} onChangeText={changeSearch} maxLength={100} autoCorrect={false} returnKeyType="search" onSubmitEditing={() => setQuery(search.trim())} style={{ flex: 1, minWidth: 0, minHeight: 48, color: c.ink, fontSize: 14 }} />{!!search && <IconButton name="x" label="Clear search" onPress={() => changeSearch('')} style={{ width: 32, height: 40, backgroundColor: 'transparent' }} />}</View><IconButton name="layers" label="Explore community collections" onPress={() => router.push('/collections?discover=true')} /></View>
    {search.trim().length >= 2 && <Button title="Find a city on the map" variant="quiet" icon="globe" loading={cityLoading} onPress={findCity} style={{ minHeight: 44, paddingVertical: 9 }} />}
    {!!locationLabel && <Chip label={`${locationLabel} · within ${radiusKm} km ×`} icon="map-pin" selected onPress={() => { setLocation(null); setLocationLabel(''); }} />}
    <Notice message={catalogError} onRetry={() => setCatalogAttempt((value) => value + 1)} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip label="All places" icon="compass" selected={!category} onPress={() => setCategory('')} />{catalog?.categories.map((item) => <Chip key={item.id} label={item.label} selected={category === item.id} onPress={() => setCategory(item.id)} />)}</ScrollView>
    <View style={layout.between}><View style={[layout.row, { flex: 1, flexWrap: 'wrap', gap: 6 }]}><Chip label={location && !locationLabel ? `Within ${radiusKm} km ×` : locating ? 'Finding you…' : 'Near me'} icon="navigation" selected={!!location && !locationLabel} disabled={locating} onPress={location && !locationLabel ? () => setLocation(null) : nearby} /><Chip label={`Filters${filterCount ? ` · ${filterCount}` : ''}`} icon="sliders" selected={filtersOpen} onPress={() => setFiltersOpen(!filtersOpen)} /></View><View style={s.viewPicker}>{[['grid', 'grid'], ['map', 'map']].map(([value, icon]) => <Pressable key={value} accessibilityRole="button" accessibilityLabel={`${value === 'map' ? 'Map' : 'Grid'} view`} accessibilityState={{ selected: view === value }} onPress={() => setView(value)} style={[s.viewButton, view === value && { backgroundColor: c.primary }]}><Icon name={icon} size={17} color={view === value ? c.onPrimary : c.muted} /></Pressable>)}</View></View>
    {filtersOpen && <View style={s.filterPanel}><View style={layout.between}><Text variant="heading">Your kind of place.</Text><IconButton name="x" label="Close filters" onPress={() => setFiltersOpen(false)} /></View>{catalog && <><Text variant="eyebrow">THE MOOD</Text><View style={layout.wrap}>{catalog.moods.map((item) => <Chip key={item.id} label={item.label} selected={moods.includes(item.id)} onPress={() => setMoods((values) => values.includes(item.id) ? values.filter((value) => value !== item.id) : [...values, item.id])} />)}</View><Text variant="eyebrow">THE BUDGET</Text><View style={layout.wrap}><Chip label="Any budget" selected={!priceRange} onPress={() => setPriceRange('')} />{catalog.priceRanges?.map((item) => <Chip key={item.id} label={item.label} selected={priceRange === item.id} onPress={() => setPriceRange(item.id)} />)}</View><Text variant="eyebrow">THE SETTING</Text><View style={layout.wrap}><Chip label="Anywhere" selected={!setting} onPress={() => setSetting('')} />{catalog.settings?.map((item) => <Chip key={item.id} label={item.label} selected={setting === item.id} onPress={() => setSetting(item.id)} />)}</View>{location && <><Text variant="eyebrow">HOW FAR?</Text><View style={layout.wrap}>{[2, 5, 10, 25, 50].map((distance) => <Chip key={distance} label={`${distance} km`} selected={radiusKm === distance} onPress={() => setRadiusKm(distance)} />)}</View></>}<Button title="Clear all filters" variant="quiet" icon="rotate-ccw" onPress={clearFilters} /></>}</View>}
    <Notice message={error || (view === 'map' ? mapError : feed.error)} onRetry={refresh} />
    {view === 'map' && <View style={{ gap: 10 }}><SpotMap spots={spots} center={location} viewState={area?.viewState || cityViewState} postMarkers onSelect={selectSpot} onViewportChange={setPendingArea} height={400} />{pendingArea && <Button title="Search this map area" icon="search" variant="secondary" onPress={searchArea} />}{area && <Chip label="Searching this map area ×" selected onPress={() => { setArea(null); setPendingArea(null); }} />}{mapLoading && <ActivityIndicator color={c.green} />}{mapLimited && <Text variant="caption">Showing 50 places. Zoom in and search the map for more.</Text>}<Text variant="caption">Tap a photo pin to see the posts from that place.</Text></View>}
  </View>;
  return <Screen scroll={false} contentStyle={{ padding: 0, gap: 0 }}>
    <FlatList data={feed.posts} numColumns={3} columnWrapperStyle={{ gap: 3 }} keyExtractor={(post) => post.id} renderItem={({ item }) => <PostTile post={item} />} ListHeaderComponent={header} ItemSeparatorComponent={() => <View style={{ height: 3 }} />} contentContainerStyle={{ paddingHorizontal: 3, paddingTop: 12, paddingBottom: 32 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} initialNumToRender={9} maxToRenderPerBatch={6} windowSize={7} refreshing={(feed.loading || mapLoading) && feed.posts.length > 0} onRefresh={refresh} onEndReached={feed.more} onEndReachedThreshold={0.5} ListEmptyComponent={feed.loading ? <View style={{ padding: 35 }}><ActivityIndicator color={c.green} /></View> : !feed.error ? <EmptyState icon="map-pin" title={filtered ? 'A little further, perhaps?' : 'Be the first to put it on the map.'} description={filtered ? 'No posts match this area and these filters yet. Move the map or widen your search.' : 'Introduce a place and share the first story from it.'} action={<Button title={filtered ? 'Clear filters' : 'Introduce a spot'} onPress={filtered ? clearFilters : () => router.push('/create')} icon={filtered ? 'rotate-ccw' : 'plus'} />} /> : null} ListFooterComponent={feed.cursor ? <Button title="More stories from here" variant="quiet" loading={feed.loadingMore} onPress={feed.more} style={{ marginTop: 22 }} /> : null} />
    <Modal visible={!!cityResults} transparent animationType="slide" onRequestClose={() => setCityResults(null)}><SafeAreaView style={{ flex: 1, backgroundColor: c.photoScrim, justifyContent: 'flex-end' }}><View style={{ maxHeight: '80%', borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: c.background, padding: 24, gap: 16 }}><View style={layout.between}><Text variant="heading">Choose your next area.</Text><IconButton name="x" label="Close city search" onPress={() => setCityResults(null)} /></View><ScrollView contentContainerStyle={{ gap: 8 }}>{cityResults?.locations?.map((city) => <Pressable key={city.id} accessibilityRole="button" accessibilityLabel={`Explore ${city.label}`} onPress={() => chooseCity(city)} style={{ paddingVertical: 15, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon name="map-pin" color={c.green} size={20} /><View style={{ flex: 1, gap: 4 }}><Text variant="label">{city.name}</Text><Text variant="caption">{[city.region, city.country].filter(Boolean).join(', ')}</Text></View><Icon name="arrow-up-right" size={18} color={c.green} /></Pressable>)}</ScrollView>{cityResults?.locations?.length === 0 && <Text style={{ color: c.muted }}>No city matched that name. Try a nearby town, or search for a place by name above.</Text>}<Text variant="caption" accessibilityRole="link" onPress={() => Linking.openURL('https://www.geonames.org/').catch(() => { setCityResults(null); setError('The location credits could not be opened.'); })}>City locations: {cityResults?.attribution?.label || 'GeoNames'} · CC BY 4.0 ↗</Text></View></SafeAreaView></Modal>
    <Modal visible={!!selected} transparent animationType="slide" onRequestClose={() => setSelected(null)}><SafeAreaView style={{ flex: 1, backgroundColor: c.photoScrim, justifyContent: 'flex-end' }}><View style={{ maxHeight: '75%', borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: c.background, padding: 24, gap: 17 }}><View style={layout.between}><View style={{ flex: 1, gap: 4 }}><Text variant="heading">{selected?.name}</Text><Text variant="caption">{selected?.postCount || 0} posts from this place</Text></View><IconButton name="x" label="Close place stories" onPress={() => setSelected(null)} /></View><ScrollView contentContainerStyle={{ gap: 10 }}>{selected?.authors?.map((author) => <Pressable key={author.id} accessibilityRole="button" accessibilityLabel={`Read ${author.displayName}’s post at ${selected.name}`} onPress={() => openPost(author)} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 10 }}><Avatar user={author} size={49} /><View style={{ flex: 1, gap: 4 }}><Text variant="label">{author.displayName}</Text><Text variant="caption">{author.postCount} {author.postCount === 1 ? 'post' : 'posts'} · {author.rank || 'Explorer'}</Text></View><Icon name="arrow-up-right" color={c.green} size={19} /></Pressable>)}</ScrollView><Button title="All stories at this place" variant="secondary" onPress={() => { const target = selected.id; setSelected(null); router.push(`/spot/${target}`); }} /></View></SafeAreaView></Modal>
  </Screen>;
}
const styles = (c) => StyleSheet.create({ search: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 14, paddingRight: 6, borderRadius: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }, viewPicker: { flexDirection: 'row', padding: 3, borderWidth: 1, borderColor: c.line, borderRadius: 16 }, viewButton: { width: 42, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12 }, filterPanel: { gap: 15, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface } });
