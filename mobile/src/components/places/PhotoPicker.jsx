import { Image } from 'expo-image';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../theme';
import { Text } from '../ui/Text';

/** Selected photos with a remove control, plus the dashed add tile. */
export function PhotoPicker({ photos, onAdd, onRemove, max = 4, error, disabled = false }) {
  const { colors, radius, spacing } = useTheme();
  const canAdd = photos.length < max && !disabled;

  return (
    <View style={{ gap: spacing.sm }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm, paddingRight: spacing.sm }}
      >
        {photos.map((photo, index) => (
          <View
            key={`${photo.uri}-${index}`}
            style={{
              width: 96,
              height: 96,
              borderRadius: radius.md,
              overflow: 'hidden',
              backgroundColor: colors.surfaceMuted,
            }}
          >
            <Image
              source={{ uri: photo.uri }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              transition={120}
            />

            <Pressable
              onPress={() => onRemove(index)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Remove photo ${index + 1}`}
              style={{
                position: 'absolute',
                top: 4,
                right: 4,
                width: 26,
                height: 26,
                borderRadius: 13,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.scrim,
              }}
            >
              <Ionicons name="close" size={16} color={colors.onOverlay} />
            </Pressable>
          </View>
        ))}

        {canAdd ? (
          <Pressable
            onPress={onAdd}
            accessibilityRole="button"
            accessibilityLabel="Add photos"
            style={{
              width: 96,
              height: 96,
              borderRadius: radius.md,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: colors.borderStrong,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              backgroundColor: colors.surface,
            }}
          >
            <Ionicons name="add" size={24} color={colors.inkMuted} />
            <Text variant="caption" tone="inkMuted">
              Add
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {error ? (
        <Text variant="caption" style={{ color: colors.danger }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
