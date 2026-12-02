import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import { useTheme } from '../../theme';
import { openSpotMap } from '../../lib/spots';
import { loadNativeMap, MAP_STYLES, mapCamera, mapSpots, mapViewport, supportsMapProjection } from '../../lib/native-map';
import { Avatar, Button, Icon, Notice, Text } from '../ui';

function MapFallback({ spots, onRetry, expoGo = false, polar = false, wideArea = false }) {
  const { colors: c } = useTheme(); const [error, setError] = useState('');
  return <View style={{ padding: 23, gap: 15, borderRadius: 23, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }}>
    <Icon name="map" color={c.green} size={28} /><Text variant="heading">Find your way from here.</Text>
    <Text style={{ color: c.muted }}>{expoGo ? 'The installed Offbeat app includes an interactive map. This preview opens places in Maps.' : polar ? 'These places extend beyond this map’s polar coverage. Open a place in Maps for its location.' : wideArea ? 'These places are too far apart to fit this map. Narrow your search, or open a place below for its location.' : 'The map couldn’t be loaded. You can still explore the places below and open their directions.'}</Text>
    <Notice message={error} />
    {onRetry && <Button title="Try the map again" variant="secondary" icon="refresh-cw" onPress={onRetry} />}
    {spots.length === 1 && <Button title="Open in Maps" icon="arrow-up-right" variant="secondary" onPress={() => openSpotMap(spots[0]).catch(() => setError('Maps couldn’t be opened. Please try again.'))} />}
  </View>;
}

function NativeMap({ sdk, spots, center, viewState, postMarkers, onViewportChange, onSelect, height }) {
  const { colors: c, isDark } = useTheme();
  const camera = useRef(null); const [ready, setReady] = useState(false); const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0); const [width, setWidth] = useState(320); const [error, setError] = useState('');
  const signature = spots.map((spot) => `${spot.id}:${spot.coordinates.latitude}:${spot.coordinates.longitude}`).join('|');
  const frame = useMemo(() => viewState || mapCamera(spots, width - 2, height, center) || { center: [0, 20], zoom: 0, bearing: 0, pitch: 0 }, [signature, width, height, center?.latitude, center?.longitude, viewState]);
  const style = MAP_STYLES[isDark ? 'dark' : 'light'];
  const mapKey = `${style}:${attempt}`; const activeKey = useRef(mapKey); activeKey.current = mapKey;
  useEffect(() => {
    if (!ready || !frame || !camera.current) return;
    let current = true;
    // Frame results without animated motion or a location permission request.
    try { Promise.resolve(camera.current.jumpTo(frame)).catch(() => { if (current) setFailed(true); }); }
    catch { setFailed(true); }
    return () => { current = false; };
  }, [ready, frame]);
  useEffect(() => { setReady(false); }, [style, attempt, !!frame]);
  useEffect(() => {
    if (ready || failed || !frame) return;
    const timer = setTimeout(() => setFailed(true), 20000);
    return () => clearTimeout(timer);
  }, [ready, failed, !!frame, style, attempt]);
  const openLink = (url) => Linking.openURL(url).catch(() => setError('The map credits couldn’t be opened. Please try again.'));
  if (failed) return <MapFallback spots={spots} onRetry={() => { setReady(false); setFailed(false); setAttempt((value) => value + 1); }} />;
  if (!frame) return <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}><MapFallback spots={spots} wideArea /></View>;
  const { Map, Camera, Marker } = sdk;
  return <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={{ borderRadius: 23, overflow: 'hidden', borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }}>
    <View style={{ height }}>
      <Map key={mapKey} style={{ flex: 1 }} mapStyle={style} androidView="texture" attribution attributionPosition={{ bottom: 8, right: 8 }} logo={false} compass touchPitch={false} tintColor={c.green} onRegionDidChange={(event) => { const viewport = mapViewport(event); if (viewport) onViewportChange?.(viewport); }} onDidFinishLoadingStyle={() => { if (activeKey.current === mapKey) { setReady(true); setError(''); } }} onDidFailLoadingMap={() => { if (activeKey.current === mapKey) setFailed(true); }}>
        <Camera ref={camera} initialViewState={frame} maxZoom={19} />
        {spots.map((spot) => <Marker key={spot.id} id={String(spot.id)} lngLat={[spot.coordinates.longitude, spot.coordinates.latitude]} anchor="center" accessibilityRole="button" accessibilityLabel={`Open ${spot.name}`} onPress={() => onSelect ? onSelect(spot) : openSpotMap(spot).catch(() => setError('Maps couldn’t be opened. Please try again.'))}>
          <View collapsable={false} style={{ width: postMarkers ? 54 : 44, height: postMarkers ? 62 : 44, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 3, borderColor: c.primary, backgroundColor: c.primary }}>{postMarkers ? <Avatar user={spot.authors[0]} size={38} /> : <Icon name="map-pin" color={c.onPrimary} size={21} />}</View>{postMarkers && spot.authors.length > 1 && <View style={{ position: 'absolute', right: 0, top: 0, borderRadius: 14, padding: 2, backgroundColor: c.primary }}><Avatar user={spot.authors[1]} size={22} /></View>}{postMarkers && <View style={{ position: 'absolute', bottom: 0, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, backgroundColor: c.primary }}><Text variant="caption" style={{ color: c.onPrimary, fontSize: 9 }}>{spot.postCount || spot.authors.length}</Text></View>}</View>
        </Marker>)}
      </Map>
      {!ready && <View pointerEvents="none" style={{ position: 'absolute', top: 15, left: 15, padding: 10, borderRadius: 20, backgroundColor: c.surface }}><ActivityIndicator color={c.green} accessibilityLabel="Loading map" /></View>}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, paddingHorizontal: 13 }}>
      <Text accessibilityRole="link" onPress={() => openLink('https://openfreemap.org/')} style={{ fontSize: 11, color: c.muted, paddingVertical: 14 }}>OpenFreeMap</Text>
      <Text accessibilityRole="link" onPress={() => openLink('https://openmaptiles.org/')} style={{ fontSize: 11, color: c.muted, paddingVertical: 14 }}>© OpenMapTiles</Text>
      <Text accessibilityRole="link" onPress={() => openLink('https://www.openstreetmap.org/copyright')} style={{ fontSize: 11, color: c.muted, paddingVertical: 14 }}>© OpenStreetMap</Text>
    </View>
    {!!error && <View style={{ paddingHorizontal: 13, paddingBottom: 13 }}><Notice message={error} /></View>}
  </View>;
}

export default function SpotMap({ spots = [], center, viewState, postMarkers = false, onViewportChange, onSelect, height = 330 }) {
  const expoGo = isRunningInExpoGo();
  const [sdk] = useState(() => loadNativeMap(expoGo, () => require('@maplibre/maplibre-react-native')));
  const points = mapSpots(spots).map((spot) => postMarkers ? { ...spot, authors: (spot.authors || []).filter((author) => author?.id && author?.postId) } : spot).filter((spot) => !postMarkers || spot.authors.length > 0);
  if (!supportsMapProjection(points)) return <MapFallback spots={points} polar />;
  if (!sdk) return <MapFallback spots={points} expoGo={expoGo} />;
  return <NativeMap sdk={sdk} spots={points} center={center} viewState={viewState} postMarkers={postMarkers} onViewportChange={onViewportChange} onSelect={onSelect} height={height} />;
}
