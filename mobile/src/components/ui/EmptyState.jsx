import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../theme';
import { Text } from './Text';

export function EmptyState({ icon = 'compass-outline', title, message, action, compact = false }) {
  const { colors, spacing, radius } = useTheme();

  return (
    <View
      style={{
        alignItems: 'center',
        paddingVertical: compact ? spacing.xl : spacing.xxxl,
        paddingHorizontal: spacing.lg,
        borderRadius: radius.lg,
        backgroundColor: colors.surfaceMuted,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: spacing.sm,
        }}
      >
        <Ionicons name={icon} size={22} color={colors.inkMuted} />
      </View>

      <Text variant="bodyStrong" align="center">
        {title}
      </Text>

      {message ? (
        <Text
          variant="caption"
          tone="inkMuted"
          align="center"
          style={{ marginTop: 4, maxWidth: 280 }}
        >
          {message}
        </Text>
      ) : null}

      {action ? <View style={{ marginTop: spacing.md }}>{action}</View> : null}
    </View>
  );
}
