import { Modal, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../../theme';

/**
 * Full-screen photo viewer. Tap anywhere (or the close button) to dismiss.
 * Deliberately simple: no gestures, so it works the same on every device.
 */
export function ImageViewer({ visible, uri, onClose, accessibilityLabel = 'Photo' }) {
  const { colors, spacing } = useTheme();
  if (!uri) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: colors.overlay }}>
        <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
          <Pressable
            style={{ flex: 1 }}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={`Close ${accessibilityLabel.toLowerCase()}`}
          >
            <Image
              source={{ uri }}
              style={{ flex: 1 }}
              contentFit="contain"
              transition={150}
              accessibilityLabel={accessibilityLabel}
            />
          </Pressable>

          <Pressable
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close photo"
            style={{
              position: 'absolute',
              top: spacing.md,
              right: spacing.md,
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.surface,
            }}
          >
            <Ionicons name="close" size={24} color={colors.ink} />
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
