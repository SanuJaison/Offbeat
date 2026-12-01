import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Brand, Button, Icon, Screen, Text, layout } from '../../src/components/ui';
import SpotForm from '../../src/components/spots/SpotForm';
import { photos, useTheme, useThemedStyles } from '../../src/theme';

export default function CreateScreen() {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [revision, setRevision] = useState(0);
  const scroll = useRef(null);
  function reset() { setCreating(false); setRevision((value) => value + 1); scroll.current?.scrollTo({ y: 0, animated: false }); }
  return <Screen keyboard scroll={false} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 }}><ScrollView ref={scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingTop: 12, paddingBottom: 36, gap: 27 }}>
    <Brand small />
    {creating ? <SpotForm key={revision} onStepChange={() => scroll.current?.scrollTo({ y: 0, animated: true })} onCancel={reset} onSaved={(spot) => { reset(); router.push(`/spot/${spot.id}`); }} /> : <>
      <View style={{ gap: 11 }}><Text variant="eyebrow" style={{ color: c.green }}>GOOD FINDS ARE BETTER SHARED</Text><Text variant="display" style={s.title}>Found somewhere{ '\n' }special?</Text><Text style={{ color: c.muted }}>That little café. The view you took a detour for. Your discovery could be someone’s next favourite place.</Text></View>
      <View style={s.hero}><Image source={photos.mountain} contentFit="cover" accessibilityLabel="Mountains, an invitation to explore" style={s.heroImage} /><View style={s.caption}><Icon name="aperture" color={c.lime} size={25} /><Text variant="label" style={{ color: c.onBrand, flex: 1 }}>Real places. Your perspective.</Text></View></View>
      <View style={{ gap: 18 }}><View style={layout.row}><View style={s.number}><Text variant="label" style={{ color: c.green }}>01</Text></View><View style={{ flex: 1 }}><Text variant="label">A photo and a good story</Text><Text variant="caption">Show what makes the place worth knowing.</Text></View></View><View style={layout.row}><View style={s.number}><Text variant="label" style={{ color: c.green }}>02</Text></View><View style={{ flex: 1 }}><Text variant="label">A pin on the map</Text><Text variant="caption">Help someone find their way there.</Text></View></View><View style={layout.row}><View style={s.number}><Text variant="label" style={{ color: c.green }}>03</Text></View><View style={{ flex: 1 }}><Text variant="label">Your little insider tips</Text><Text variant="caption">The mood, the budget, the best time to go.</Text></View></View></View>
      <Button title="Introduce a spot" icon="plus" onPress={() => { setCreating(true); scroll.current?.scrollTo({ y: 0, animated: false }); }} />
      <View style={s.experience}><Icon name="message-circle" color={c.green} size={22} /><View style={{ flex: 1, gap: 11 }}><Text variant="label">Already on the map?</Text><Text variant="caption">Your photos, honest thoughts, and little tips belong in its story.</Text><Button title="Share an experience" variant="secondary" icon="camera" onPress={() => router.push({ pathname: '/post/compose', params: { type: 'experience' } })} /><Button title="Recommend a place" variant="quiet" icon="compass" onPress={() => router.push({ pathname: '/post/compose', params: { type: 'recommendation' } })} style={{ minHeight: 44, paddingHorizontal: 0 }} /></View></View>
    </>}
  </ScrollView></Screen>;
}
const styles = (c) => StyleSheet.create({ title: { fontSize: 38, lineHeight: 45, letterSpacing: -1.8 }, hero: { borderRadius: 26, overflow: 'hidden', backgroundColor: c.brandSurface }, heroImage: { width: '100%', aspectRatio: 1.8 }, caption: { paddingHorizontal: 22, paddingVertical: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }, number: { width: 42, height: 42, backgroundColor: c.softGreen, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, experience: { padding: 20, gap: 14, flexDirection: 'row', alignItems: 'flex-start', backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 22 } });
