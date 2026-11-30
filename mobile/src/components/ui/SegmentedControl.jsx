import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme';
import { Text } from './Text';

export function SegmentedControl({ options, value, onChange }) {
  const { colors, radius, spacing, fonts } = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        gap: spacing.xs,
        padding: 4,
        borderRadius: radius.pill,
        backgroundColor: colors.surfaceMuted,
      }}
    >
      {options.map((option) => {
        const active = option.value === value;

        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1,
              minHeight: 40,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.pill,
              backgroundColor: active ? colors.surface : 'transparent',
              borderWidth: active ? StyleSheet.hairlineWidth : 0,
              borderColor: colors.border,
            }}
          >
            <Text
              variant="caption"
              style={{
                fontFamily: active ? fonts.semibold : fonts.medium,
                color: active ? colors.ink : colors.inkMuted,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
