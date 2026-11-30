import { View } from 'react-native';

import { useTheme } from '../../theme';
import { Text } from './Text';

/** Inline message for form-level errors and short notices. */
export function Banner({ message, tone = 'danger' }) {
  const { colors, radius, spacing } = useTheme();
  if (!message) return null;

  const palette =
    tone === 'danger'
      ? { background: colors.dangerSoft, text: colors.danger }
      : { background: colors.accentSoft, text: colors.accent };

  return (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: palette.background,
        borderRadius: radius.md,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm + 2,
      }}
    >
      <Text variant="caption" style={{ color: palette.text }}>
        {message}
      </Text>
    </View>
  );
}
