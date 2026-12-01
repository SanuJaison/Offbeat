import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Image } from 'expo-image';
import { useSession } from '../src/session/SessionProvider';
import { useNavigationIntent } from '../src/session/NavigationIntentProvider';
import { Brand, Button, Icon, Screen, Text, layout } from '../src/components/ui';
import { useTheme, useThemedStyles, photos } from '../src/theme';

export default function Welcome() {
  const { colors: c, mode } = useTheme();
  const s = useThemedStyles(createStyles);
  const { status } = useSession();
  const { resumePath } = useNavigationIntent();
  const { width } = useWindowDimensions();
  if (status === 'authenticated') return <Redirect href={resumePath || '/(tabs)/discover'} />;
  return <Screen edges={['top', 'bottom']} contentStyle={{ gap: 22, paddingTop: 22 }}>
    <View style={layout.between}><Brand small={width < 360} /><View style={s.tag}><View style={s.dot} /><Text variant="eyebrow" style={{ fontSize: 9, letterSpacing: 1.1, color: c.green }}>GO SOMEWHERE NEW</Text></View></View>
    <View style={[s.collage, { height: width < 360 ? 240 : 290 }]}>
      <Image source={photos.landscape} contentFit="cover" style={s.hero} accessibilityLabel="A lake surrounded by green mountains" />
      <View style={s.photoLabel}><Icon name="compass" size={14} color={c.white} /><Text variant="caption" style={{ color: c.white }}>A different kind of discovery</Text></View>
      <View style={s.miniPhoto}><Image source={photos.cafe} contentFit="cover" style={{ flex: 1, borderRadius: 13 }} accessibilityLabel="A sunlit café waiting to be discovered" /><View style={s.miniCaption}><Icon name="coffee" size={12} /><Text variant="caption" style={{ color: c.ink, fontSize: 10 }}>take the slow road.</Text></View></View>
      <View style={s.sticker}><Icon name="arrow-up-right" size={32} color={c.onAccent} /><Text variant="eyebrow" style={{ color: c.onAccent, fontSize: 8, letterSpacing: 1 }}>GET A LITTLE LOST</Text></View>
    </View>
    <View style={{ gap: 14 }}><View style={layout.row}><View style={{ width: 25, height: 2, backgroundColor: c.green }} /><Text variant="eyebrow" style={{ color: c.green }}>LESS ORDINARY. MORE YOU.</Text></View><Text variant="display" style={width < 360 && { fontSize: 40, lineHeight: 44 }}>Find your{ '\n' }kind of <Text variant="display" style={{ color: c.green, ...(width < 360 ? { fontSize: 40, lineHeight: 44 } : {}) }}>somewhere.</Text></Text><Text style={{ color: c.muted, maxWidth: 360 }}>Little-known corners. Real people’s stories.{ '\n' }Places that feel like you.</Text></View>
    <View style={{ gap: 8 }}><Button title="Find my somewhere" icon="arrow-up-right" onPress={() => router.push('/sign-up')} /><Pressable accessibilityRole="button" onPress={() => router.push('/sign-in')} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text variant="caption">Already an explorer? <Text variant="label" style={{ color: c.ink }}>Sign in</Text></Text></Pressable></View>
    <View style={[layout.row, { alignSelf: 'center', gap: 7 }]}><Icon name="map-pin" size={12} color={c.muted} /><Text variant="caption" style={{ fontSize: 10 }}>Built around places. Brought to life by people.</Text></View>
    <Button title={`Appearance · ${{ system: 'System', light: 'White', dark: 'Black' }[mode]}`} variant="quiet" icon={mode === 'dark' ? 'moon' : mode === 'light' ? 'sun' : 'monitor'} onPress={() => router.push('/appearance')} style={{ minHeight: 44, paddingVertical: 10 }} />
  </Screen>;
}
const createStyles = (c) => StyleSheet.create({
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.softGreen, paddingHorizontal: 9, paddingVertical: 7, borderRadius: 16 }, dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: c.green }, collage: { marginTop: 4, marginBottom: 9 }, hero: { position: 'absolute', left: 0, top: 0, right: 26, bottom: 17, borderRadius: 26 }, photoLabel: { position: 'absolute', left: 16, top: 16, flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: c.photoScrim }, miniPhoto: { position: 'absolute', right: 0, bottom: 0, width: '44%', height: '63%', borderRadius: 19, borderWidth: 5, borderColor: c.background, backgroundColor: c.background, transform: [{ rotate: '7deg' }] }, miniCaption: { minHeight: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }, sticker: { position: 'absolute', left: 12, bottom: -5, width: 98, height: 75, backgroundColor: c.lime, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 2, transform: [{ rotate: '-8deg' }] },
});
