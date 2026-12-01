import { useState } from 'react';
import { Image, Pressable, Text, useColorScheme, View } from 'react-native';
import { palettes } from '../theme';

// This may render outside the app's providers or before its fonts load.
export default function RouteErrorBoundary({ retry }) {
  const colors = palettes[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [busy, setBusy] = useState(false);
  return <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28, paddingVertical: 55 }}><View style={{ width: '100%', maxWidth: 420, gap: 22 }}><View style={{ width: 76, height: 76, borderRadius: 24, backgroundColor: colors.surface, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' }}><Image source={require('../../assets/offbeat-05-mark.png')} resizeMode="contain" style={{ width: 126, height: 126, tintColor: colors.ink }} accessibilityLabel="Offbeat" /></View><Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 30, lineHeight: 37, fontWeight: '700' }}>A small detour.{'\n'}Let’s try again.</Text><Text style={{ color: colors.muted, fontSize: 16, lineHeight: 24 }}>This page couldn’t open properly. Try reopening it to get back to your discoveries.</Text><Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={async () => { setBusy(true); try { await retry(); } finally { setBusy(false); } }} style={({ pressed }) => ({ minHeight: 54, paddingHorizontal: 22, paddingVertical: 16, borderRadius: 17, backgroundColor: colors.primary, opacity: pressed || busy ? 0.65 : 1, justifyContent: 'center', alignItems: 'center' })}><Text style={{ color: colors.onPrimary, fontSize: 15, fontWeight: '600' }}>{busy ? 'Reopening…' : 'Try again'}</Text></Pressable></View></View>;
}
