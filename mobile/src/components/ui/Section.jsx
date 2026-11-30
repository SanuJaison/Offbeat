import { View } from 'react-native';

import { useTheme } from '../../theme';
import { Text } from './Text';

export function Section({ title, action, children, style }) {
  const { spacing } = useTheme();

  return (
    <View style={[{ marginTop: spacing.xxxl }, style]}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: spacing.md,
        }}
      >
        <Text variant="heading">{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}
