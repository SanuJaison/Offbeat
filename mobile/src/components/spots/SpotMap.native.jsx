import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import { useTheme } from '../../theme';
import { openSpotMap } from '../../lib/spots';
import { Button, Icon, Notice, Text } from '../ui';

export default function SpotMap({ spots = [], onSelect, height = 330 }) {
  const { colors: c, isDark } = useTheme();
  const map = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const embeddedMapAvailable = Platform.OS !== 'android' || isRunningInExpoGo() || Constants.expoConfig?.extra?.maps?.androidEnabled === true;
  const points = spots.filter((spot) => Number.isFinite(spot.coordinates?.latitude) && Number.isFinite(spot.coordinates?.longitude));
  const signature = points.map((spot) => `${spot.id}:${spot.coordinates.latitude}:${spot.coordinates.longitude}`).join('|');
  useEffect(() => {
    if (!ready || !points.length) return;
    if (points.length === 1) map.current?.animateToRegion({ ...points[0].coordinates, latitudeDelta: 0.025, longitudeDelta: 0.025 }, 250);
    else map.current?.fitToCoordinates(points.map((spot) => spot.coordinates), { edgePadding: { top: 50, right: 45, bottom: 50, left: 45 }, animated: true });
  }, [ready, signature]);
  if (!points.length) return null;
  // Google Maps can fail at the native view boundary when its Android key is
  // absent. A preview without a key never mounts MapView at all.
  if (!embeddedMapAvailable) return <View style={{ minHeight: Math.min(height, 220), padding: 23, gap: 15, borderRadius: 23, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, justifyContent: 'center' }}><Icon name="map" color={c.green} size={28} /><Text variant="heading">Find your way from here.</Text><Text style={{ color: c.muted }}>The map preview isn’t available in this version. {points.length === 1 ? 'You can still open this place in Maps.' : 'Open a place below to see its location and directions.'}</Text><Notice message={error} />{points.length === 1 && <Button title="Open in Maps" icon="arrow-up-right" variant="secondary" onPress={async () => { setError(''); try { await openSpotMap(points[0]); } catch { setError('Maps couldn’t be opened. Try again when you’re connected.'); } }} />}</View>;
  return <View style={{ height, borderRadius: 23, overflow: 'hidden', borderWidth: 1, borderColor: c.line }}><MapView ref={map} style={{ flex: 1 }} userInterfaceStyle={isDark ? 'dark' : 'light'} initialRegion={{ ...points[0].coordinates, latitudeDelta: 0.08, longitudeDelta: 0.08 }} onMapReady={() => setReady(true)} showsUserLocation={false} showsMyLocationButton={false} toolbarEnabled={false}>{points.map((spot) => <Marker key={spot.id} coordinate={spot.coordinates} title={spot.name} description={spot.address} pinColor={c.green} onCalloutPress={() => onSelect?.(spot)} />)}</MapView></View>;
}
