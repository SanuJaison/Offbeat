import { View } from 'react-native';

import { useTheme } from '../../theme';
import { Text } from './Text';

export function Badge({ label, tone = 'trust' }) {
  const { colors, radius, spacing, fonts } = useTheme();

  const palette = {
    trust: { background: colors.trustSoft, text: colors.trust },
    accent: { background: colors.accentSoft, text: colors.accent },
    neutral: { background: colors.surfaceMuted, text: colors.inkMuted },
  }[tone];

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.sm + 2,
        paddingVertical: 3,
        borderRadius: radius.pill,
        backgroundColor: palette.background,
      }}
    >
      <Text
        style={{
          fontFamily: fonts.bold,
          fontSize: 10,
          lineHeight: 14,
          letterSpacing: 0.7,
          textTransform: 'uppercase',
          color: palette.text,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
