import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../theme';
import { Text } from './Text';

export const TextField = forwardRef(function TextField(
  { label, error, hint, secure = false, multiline = false, style, ...inputProps },
  ref,
) {
  const { colors, radius, spacing, fonts } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const borderColor = error ? colors.danger : focused ? colors.ink : colors.border;

  return (
    <View style={[{ gap: spacing.xs + 2 }, style]}>
      {label ? (
        <Text variant="caption" tone="inkMuted">
          {label}
        </Text>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          minHeight: multiline ? 112 : 52,
          paddingHorizontal: spacing.lg,
          borderRadius: radius.md,
          borderWidth: error ? 1 : StyleSheet.hairlineWidth,
          borderColor,
          backgroundColor: colors.surface,
        }}
      >
        <TextInput
          ref={ref}
          style={{
            flex: 1,
            color: colors.ink,
            fontFamily: fonts.regular,
            fontSize: 16,
            lineHeight: 22,
            paddingVertical: multiline ? spacing.md : 0,
            textAlignVertical: multiline ? 'top' : 'center',
          }}
          placeholderTextColor={colors.inkFaint}
          secureTextEntry={secure && !revealed}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...inputProps}
        />

        {secure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            hitSlop={10}
            onPress={() => setRevealed((value) => !value)}
            style={{ paddingLeft: spacing.sm, paddingVertical: spacing.sm }}
          >
            <Ionicons
              name={revealed ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.inkMuted}
            />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <Text variant="caption" style={{ color: colors.danger }}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="inkMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});
