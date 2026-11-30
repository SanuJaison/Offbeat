import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '../theme';
import { Text } from './ui/Text';

export function LoadingScreen({ message = 'Finding your somewhere…' }) {
  const { colors, spacing } = useTheme();

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.lg,
        backgroundColor: colors.background,
      }}
    >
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
      <ActivityIndicator color={colors.accent} />
      <Text variant="caption" tone="inkMuted">
        {message}
      </Text>
    </View>
  );
}
