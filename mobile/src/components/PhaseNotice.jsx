import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../theme';
import { Text } from './ui/Text';

/** Honest placeholder for a tab whose backend phase has not started yet. */
export function PhaseNotice({ phase, icon, title, message, points = [] }) {
  const { colors, radius, spacing } = useTheme();

  return (
    <View
      style={{
        marginTop: spacing.xxl,
        padding: spacing.xl,
        gap: spacing.md,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: colors.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={icon} size={20} color={colors.accent} />
        </View>
        <Text variant="overline" tone="inkMuted">
          {phase}
        </Text>
      </View>

      <Text variant="title">{title}</Text>
      <Text tone="inkMuted">{message}</Text>

      {points.length > 0 ? (
        <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
          {points.map((point) => (
            <View key={point} style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  marginTop: 8,
                  backgroundColor: colors.accent,
                }}
              />
              <Text tone="inkMuted" style={{ flex: 1 }}>
                {point}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
