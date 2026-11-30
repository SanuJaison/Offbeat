import { View } from 'react-native';

import { useTheme } from '../../theme';
import { Text } from '../ui/Text';

export function AuthHero({ title, subtitle }) {
  const { colors, spacing } = useTheme();

  return (
    <View style={{ marginTop: spacing.sm, marginBottom: spacing.xxl }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <Text variant="title">Offbeat</Text>
        <View
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            marginLeft: 2,
            marginBottom: 6,
            backgroundColor: colors.accent,
          }}
        />
      </View>

      <Text variant="display" style={{ marginTop: spacing.xxl }}>
        {title}
      </Text>

      <Text tone="inkMuted" style={{ marginTop: spacing.sm }}>
        {subtitle}
      </Text>
    </View>
  );
}
