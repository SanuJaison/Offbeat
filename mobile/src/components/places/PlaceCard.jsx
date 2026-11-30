import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme';
import { Text } from '../ui/Text';
import { PlaceCover } from './PlaceCover';

export function PlaceCard({ place, categoryLabel, budgetLabel, onPress }) {
  const { colors, radius, spacing } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${place.name}, ${categoryLabel}, ${place.area || place.city}`}
      onPress={onPress}
      style={{
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
      }}
    >
      <PlaceCover place={place} height={168} />

      <View style={{ padding: spacing.lg, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm }}>
          <Text variant="heading" numberOfLines={1} style={{ flex: 1 }}>
            {place.name}
          </Text>
          {budgetLabel ? (
            <Text variant="overline" tone="inkFaint">
              {budgetLabel}
            </Text>
          ) : null}
        </View>

        <Text variant="caption" tone="inkMuted" numberOfLines={1}>
          {[categoryLabel, place.area || place.city].filter(Boolean).join(' · ')}
        </Text>

        {place.description ? (
          <Text tone="inkMuted" numberOfLines={2} style={{ marginTop: 2 }}>
            {place.description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
