import { Image } from 'expo-image';
import { View } from 'react-native';

import { useTheme } from '../../theme';
import { Text } from './Text';

function initialsFor(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return '?';
  return parts.map((part) => part[0]).join('').toUpperCase();
}

export function Avatar({ uri, name, size = 44, style }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceMuted,
          borderWidth: 1,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <Text
          style={{
            fontSize: Math.round(size * 0.34),
            lineHeight: Math.round(size * 0.42),
            color: colors.inkMuted,
            fontFamily: 'Inter_600SemiBold',
          }}
        >
          {initialsFor(name)}
        </Text>
      )}
    </View>
  );
}
