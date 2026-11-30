import { View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

import { resolveMediaUrl } from '../../api/media';
import { useTheme } from '../../theme';
import { iconForCategory } from './categoryIcons';

/**
 * A real photo when one exists. Otherwise a mood-tinted panel with the category
 * icon, so a place without a cover still looks deliberate rather than broken.
 */
export function PlaceCover({ place, height = 160 }) {
  const { colors, moodByKey, isDark } = useTheme();
  const photo = resolveMediaUrl(place?.photos?.[0]?.url);

  if (photo) {
    return (
      <Image
        source={{ uri: photo }}
        style={{ width: '100%', height }}
        contentFit="cover"
        transition={150}
        accessibilityLabel={place?.name ? `${place.name} cover photo` : 'Place photo'}
      />
    );
  }

  const mood = moodByKey[place?.moods?.[0]];
  const background = mood ? (isDark ? mood.dark : mood.light) : colors.surfaceMuted;

  return (
    <View
      style={{
        width: '100%',
        height,
        backgroundColor: background,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons
        name={iconForCategory(place?.category)}
        size={Math.min(44, Math.round(height * 0.3))}
        color={colors.inkMuted}
      />
    </View>
  );
}
