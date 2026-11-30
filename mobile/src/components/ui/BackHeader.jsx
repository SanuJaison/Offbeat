import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../theme';
import { Text } from './Text';

/** Back arrow plus a title, shared by screens that sit above the tabs. */
export function BackHeader({ title, right }) {
  const router = useRouter();
  const { colors, spacing } = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginTop: spacing.sm,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={10}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={{
          width: 44,
          height: 44,
          marginLeft: -spacing.sm,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name="chevron-back" size={26} color={colors.ink} />
      </Pressable>

      <Text variant="title" numberOfLines={1} style={{ flex: 1 }}>
        {title}
      </Text>

      {right}
    </View>
  );
}
