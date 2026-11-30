import { useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet } from 'react-native';

import { useTheme } from '../../theme';
import { Text } from './Text';

/**
 * Primary actions use ink fill (better contrast than the accent), secondary actions
 * use a bordered surface. Press feedback is a small scale, no ripple or bounce.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon = null,
  style,
}) {
  const { colors, radius, spacing, fonts } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const isDisabled = disabled || loading;

  const palette = {
    primary: { background: colors.ink, text: colors.onInk, border: colors.ink },
    secondary: { background: colors.surface, text: colors.ink, border: colors.border },
    ghost: { background: 'transparent', text: colors.ink, border: 'transparent' },
    danger: { background: colors.danger, text: colors.onAccent, border: colors.danger },
  }[variant];

  function animate(toValue) {
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      speed: 40,
      bounciness: 0,
    }).start();
  }

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPress={onPress}
        onPressIn={() => animate(0.97)}
        onPressOut={() => animate(1)}
        style={{
          minHeight: 52,
          minWidth: 44,
          height: size === 'sm' ? 44 : 52,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: spacing.sm,
          paddingHorizontal: spacing.xl,
          borderRadius: radius.pill,
          backgroundColor: palette.background,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: palette.border,
          opacity: isDisabled ? 0.55 : 1,
        }}
      >
        {loading ? (
          <ActivityIndicator color={palette.text} />
        ) : (
          <>
            {icon}
            <Text variant="bodyStrong" style={{ color: palette.text, fontFamily: fonts.semibold }}>
              {label}
            </Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}
