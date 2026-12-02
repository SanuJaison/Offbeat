import { Linking, View } from 'react-native';
import { Text } from './ui';
import { useTheme } from '../theme';

export default function PhotoCredit({ credit, onError }) {
  const { colors: c } = useTheme();
  if (!credit) return null;
  async function open(url) {
    try {
      const target = new URL(url);
      if (target.protocol !== 'https:' || target.username || target.password) throw new Error('Invalid source');
      await Linking.openURL(target.href);
    } catch { onError?.('The photo credit could not be opened. Please try again.'); }
  }
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 5, rowGap: 3, paddingVertical: 4 }}>
    <Text variant="caption" accessibilityRole={credit.sourceUrl ? 'link' : undefined} onPress={credit.sourceUrl ? () => open(credit.sourceUrl) : undefined} style={{ fontSize: 10, color: c.muted }}>Photo: {credit.author || credit.title || 'Source'}{credit.sourceUrl ? ' ↗' : ''}</Text>
    {!!credit.license && <Text variant="caption" accessibilityRole={credit.licenseUrl ? 'link' : undefined} onPress={credit.licenseUrl ? () => open(credit.licenseUrl) : undefined} style={{ fontSize: 10, color: c.muted }}>· {credit.license}</Text>}
  </View>;
}
