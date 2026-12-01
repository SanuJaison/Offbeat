import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Text, View } from 'react-native';
import { BRAND_ACCENT, BrandMark, BrandWordmark } from './BrandMark';
import { fonts, useTheme, useThemedStyles } from '../theme';

const nativeDriver = Platform.OS !== 'web';

function useReducedMotion() {
  const [reduced, setReduced] = useState(null);
  useEffect(() => {
    let active = true;
    let changed = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      changed = true;
      if (active) setReduced(value);
    });
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active && !changed) setReduced(value);
    }).catch(() => { if (active) setReduced(true); });
    return () => { active = false; subscription.remove(); };
  }, []);
  return reduced;
}

export default function BrandedLoading({ label = 'Finding your somewhere…', fontsReady = true, onLayout }) {
  const { colors: c } = useTheme();
  const s = useThemedStyles(createStyles);
  const reducedMotion = useReducedMotion();
  const entrance = useRef(new Animated.Value(1)).current;
  const orbit = useRef(new Animated.Value(0)).current;
  const trail = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (reducedMotion !== false) {
      entrance.setValue(1);
      orbit.setValue(0);
      trail.setValue(0.5);
      return;
    }
    entrance.setValue(0);
    const reveal = Animated.spring(entrance, { toValue: 1, damping: 15, stiffness: 105, mass: 0.8, useNativeDriver: nativeDriver, isInteraction: false });
    const journey = Animated.loop(Animated.timing(orbit, { toValue: 1, duration: 8500, easing: Easing.linear, useNativeDriver: nativeDriver, isInteraction: false }));
    trail.setValue(0);
    const progress = Animated.loop(Animated.timing(trail, { toValue: 1, duration: 2100, easing: Easing.inOut(Easing.cubic), useNativeDriver: nativeDriver, isInteraction: false }));
    reveal.start();
    journey.start();
    progress.start();
    return () => { reveal.stop(); journey.stop(); progress.stop(); };
  }, [reducedMotion, entrance, orbit, trail]);

  const bodyFont = fontsReady ? { fontFamily: fonts.medium } : { fontWeight: '500' };
  return <View onLayout={onLayout} style={s.screen} accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} aria-busy={true} aria-valuetext={label}>
    <View style={s.center} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={s.stage}>
        <View style={s.outerRing} />
        <View style={s.innerRing} />
        <View style={s.smallLandmark} />
        <Animated.View style={[s.orbit, { transform: [{ rotate: orbit.interpolate({ inputRange: [0, 1], outputRange: ['-40deg', '320deg'] }) }] }]}>
          <View style={s.travelerHalo}><View style={s.traveler} /></View>
        </Animated.View>
        <Animated.View style={{ transform: [{ scale: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.84, 1] }) }, { rotate: entrance.interpolate({ inputRange: [0, 1], outputRange: ['-9deg', '0deg'] }) }] }}>
          <BrandMark size={104} style={s.mark} />
        </Animated.View>
      </View>
      <Animated.View style={[s.identity, { transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [9, 0] }) }] }]}>
        <BrandWordmark width={212} />
        <Text style={[s.tagline, bodyFont]}>Discover places. Share experiences.</Text>
      </Animated.View>
      <View style={s.progressBlock}>
        <View style={s.track}><Animated.View style={[s.trail, { transform: [{ translateX: trail.interpolate({ inputRange: [0, 1], outputRange: [-42, 156] }) }] }]} /></View>
        <Text style={[s.label, bodyFont]}>{label}</Text>
      </View>
    </View>
  </View>;
}

const createStyles = (c) => ({
  screen: { flex: 1, minHeight: 320, backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32 },
  center: { width: '100%', maxWidth: 360, alignItems: 'center' },
  stage: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  outerRing: { position: 'absolute', width: 196, height: 196, borderRadius: 98, borderWidth: 1, borderColor: c.line },
  innerRing: { position: 'absolute', width: 155, height: 155, borderRadius: 78, borderWidth: 1, borderColor: c.line, borderStyle: 'dashed', opacity: 0.5 },
  smallLandmark: { position: 'absolute', left: 22, bottom: 50, width: 7, height: 7, borderRadius: 4, backgroundColor: BRAND_ACCENT, borderWidth: 2, borderColor: c.background },
  orbit: { position: 'absolute', width: 196, height: 196, borderRadius: 98, alignItems: 'center' },
  travelerHalo: { marginTop: -7, width: 15, height: 15, borderRadius: 8, backgroundColor: c.softOrange, alignItems: 'center', justifyContent: 'center' },
  traveler: { width: 7, height: 7, borderRadius: 4, backgroundColor: BRAND_ACCENT },
  mark: { borderRadius: 0 },
  identity: { alignItems: 'center', gap: 9 },
  tagline: { fontSize: 13, lineHeight: 20, color: c.muted, textAlign: 'center', letterSpacing: 0.1 },
  progressBlock: { marginTop: 42, gap: 15, alignItems: 'center' },
  track: { width: 156, height: 3, borderRadius: 2, backgroundColor: c.subtle, overflow: 'hidden' },
  trail: { width: 42, height: 3, borderRadius: 2, backgroundColor: BRAND_ACCENT },
  label: { fontSize: 11, lineHeight: 18, color: c.muted, textAlign: 'center', letterSpacing: 0.4 },
});
