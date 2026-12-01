import { View } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '../theme';

const mark = require('../../assets/offbeat-05-mark.png');
const wordmark = require('../../assets/offbeat-05-wordmark-mask.png');
export const BRAND_ACCENT = '#F45B12';

export function BrandMark({ size = 38, style }) {
  const { colors: c } = useTheme();
  return <View accessible={false} style={[{ width: size, height: size, overflow: 'hidden' }, style]}>
    <Image source={mark} tintColor={c.ink} contentFit="contain" transition={0} style={{ position: 'absolute', width: size * 1.65, height: size * 1.65, left: -size * 0.325, top: -size * 0.325 }} accessible={false} />
  </View>;
}

export function BrandWordmark({ width = 148, light = false, style }) {
  const { colors: c } = useTheme();
  const height = width / 3;
  const dot = width * 0.052;
  return <View accessibilityLabel="Offbeat" accessible style={[{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }, style]}>
    <Image source={wordmark} tintColor={light ? c.onBrand : c.ink} contentFit="contain" transition={0} style={{ width, height }} accessible={false} />
    <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: BRAND_ACCENT, marginLeft: -width * 0.012, marginTop: height * 0.43 }} />
  </View>;
}

export function BrandIdentity({ small = false, light = false }) {
  return <BrandWordmark width={small ? 114 : 142} light={light} />;
}
