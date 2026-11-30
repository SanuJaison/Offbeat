import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../../theme';

/**
 * Screen chrome: safe area, background and horizontal padding in one place.
 * Set `scroll` for content that can exceed the viewport.
 */
export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top'],
  style,
  contentStyle,
  footer,
}) {
  const { colors, layout } = useTheme();
  const padding = padded ? { paddingHorizontal: layout.screenPadding } : null;

  return (
    <SafeAreaView edges={edges} style={[{ flex: 1, backgroundColor: colors.background }, style]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[padding, { paddingBottom: 40 }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, padding, contentStyle]}>{children}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}
