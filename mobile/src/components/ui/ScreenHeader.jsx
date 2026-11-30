import { View } from 'react-native';

import { useTheme } from '../../theme';
import { Text } from './Text';

export function ScreenHeader({ eyebrow, title, subtitle, right, style }) {
  const { spacing } = useTheme();

  return (
    <View style={[{ marginTop: spacing.sm }, style]}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: spacing.md,
        }}
      >
        <View style={{ flex: 1 }}>
          {eyebrow ? (
            <Text variant="overline" tone="inkMuted">
              {eyebrow}
            </Text>
          ) : null}
          <Text variant="display" style={{ marginTop: eyebrow ? 6 : 0 }}>
            {title}
          </Text>
        </View>
        {right}
      </View>

      {subtitle ? (
        <Text tone="inkMuted" style={{ marginTop: spacing.sm }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}
