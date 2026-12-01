import { useState } from 'react';
import { View } from 'react-native';
import { Button, Icon, Notice, Text, layout } from '../ui';
import { openSpotMap } from '../../lib/spots';
import { useTheme } from '../../theme';

export default function SpotMap({ spots = [], onSelect }) {
  const { colors: c } = useTheme();
  const [error, setError] = useState('');
  return <View style={{ borderWidth: 1, borderColor: c.line, borderRadius: 23, padding: 22, backgroundColor: c.surface, gap: 17 }}><View style={layout.row}><Icon name="map" color={c.green} size={25} /><Text variant="heading">Your next coordinates.</Text></View><Text style={{ color: c.muted }}>Open any of these places in Maps. The mobile app also lets you explore them on an interactive map.</Text><Notice message={error} />{spots.slice(0, 8).map((spot) => <View key={spot.id} style={{ gap: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: c.line }}><Text variant="label">{spot.name}</Text><Text variant="caption">{spot.address}</Text><View style={{ gap: 8 }}>{onSelect && <Button title="View place" variant="secondary" icon="arrow-up-right" onPress={() => onSelect(spot)} />}<Button title="Open in Maps" variant="quiet" icon="external-link" onPress={() => openSpotMap(spot).catch(() => setError('Maps could not be opened. Please try again.'))} /></View></View>)}</View>;
}
