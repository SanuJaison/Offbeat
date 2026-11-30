import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme';
import { Text } from './Text';

/**
 * Selectable pill used for interests and filters. Selected chips invert to ink,
 * which keeps the contrast strong in both themes without a second colour token.
 * `readOnly` renders the same shape as a non-interactive tag.
 */
export function Chip({ label, selected = false, onPress, disabled = false, readOnly = false }) {
  const { colors, radius, spacing, fonts } = useTheme();

  const style = {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: selected ? colors.ink : colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: selected ? colors.ink : colors.border,
    opacity: disabled ? 0.45 : 1,
  };

  const labelNode = (
    <Text
      variant="caption"
      style={{
        fontFamily: selected ? fonts.semibold : fonts.medium,
        color: selected ? colors.onInk : colors.inkMuted,
      }}
    >
      {label}
    </Text>
  );

  if (readOnly) {
    return (
      <View
        style={{
          ...style,
          minHeight: 32,
          backgroundColor: colors.surfaceMuted,
          borderColor: colors.border,
        }}
      >
        <Text variant="caption" style={{ color: colors.inkMuted }}>
          {label}
        </Text>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={style}
    >
      {labelNode}
    </Pressable>
  );
}
