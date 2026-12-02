import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Field, Header, Icon, Notice, Screen, Text, layout } from '../src/components/ui';
import { palettes, useTheme, useThemedStyles } from '../src/theme';
import { ACCENT_PRESETS, DEFAULT_ACCENT, applyAccent, hexToHsv, hsvToHex, normalizeHexColor, readableText } from '../src/accent-colors';

const options = [
  { mode: 'system', title: 'System', icon: 'monitor', description: 'Follow your device’s appearance.' },
  { mode: 'light', title: 'White', icon: 'sun', description: 'A bright canvas. Every detail in focus.' },
  { mode: 'dark', title: 'Black', icon: 'moon', description: 'True black. A quieter kind of contrast.' },
];
const hues = Array.from({ length: 12 }, (_, index) => index * 30);
const shadeSteps = [1, 0.82, 0.64, 0.46, 0.28, 0.1];

export default function Appearance() {
  const { mode, setMode, accent, setAccent, resetAccent, retrySave, colors: c, scheme, isDark, saveError } = useTheme();
  const s = useThemedStyles(createStyles);
  const [draft, setDraft] = useState(accent);
  const [hue, setHue] = useState(() => hexToHsv(accent).hue);
  useEffect(() => { setDraft(accent); setHue(hexToHsv(accent).hue); }, [accent]);
  const custom = normalizeHexColor(draft);
  const preview = useMemo(() => applyAccent(palettes[scheme], custom || accent), [scheme, custom, accent]);
  const shades = useMemo(() => shadeSteps.flatMap((value) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((saturation) => hsvToHex(hue, saturation, value))), [hue]);
  const changeDraft = (value) => {
    setDraft(value);
    const normalized = normalizeHexColor(value);
    if (normalized && hexToHsv(normalized).saturation) setHue(hexToHsv(normalized).hue);
  };

  return (
    <Screen edges={['top', 'bottom']} contentStyle={{ gap: 28 }}>
      <Header title="Appearance" onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />
      <View style={s.introIcon}><Icon name={isDark ? 'moon' : 'sun'} size={28} color={c.onAccent} /></View>
      <View style={{ gap: 12 }}>
        <Text variant="eyebrow" style={{ color: c.green }}>YOUR WORLD. YOUR COLORS.</Text>
        <Text variant="title">Make it yours.</Text>
        <Text style={{ color: c.muted }}>Choose your light. Find your color. A little more you, everywhere.</Text>
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="Color theme" style={{ gap: 12 }}>
        {options.map((option) => {
          const selected = mode === option.mode;
          return (
            <Pressable
              key={option.mode}
              accessibilityRole="radio"
              accessibilityLabel={`${option.title} theme`}
              accessibilityHint={option.description}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={() => setMode(option.mode)}
              style={({ pressed }) => [s.option, selected && s.selectedOption, pressed && { opacity: 0.75 }]}
            >
              <View style={[s.optionIcon, selected && { backgroundColor: c.primary }]}>
                <Icon name={option.icon} size={22} color={selected ? c.onPrimary : c.muted} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text variant="label" style={{ fontSize: 16 }}>{option.title}</Text>
                <Text variant="caption">{option.description}</Text>
              </View>
              <View style={[s.radio, selected && s.selectedRadio]}>
                {selected && <Icon name="check" size={13} color={c.onPrimary} />}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={[layout.row, { alignItems: 'flex-start', paddingHorizontal: 4 }]}>
        <Icon name={mode === 'system' ? 'refresh-cw' : 'check-circle'} size={16} color={c.green} />
        <Text variant="caption" style={{ flex: 1 }}>
          {mode === 'system'
            ? `Currently using ${isDark ? 'Black' : 'White'}. Offbeat changes automatically with your device.`
            : 'Your choice is remembered on this device, even after you sign out.'}
        </Text>
      </View>

      <View style={{ gap: 16 }}>
        <View style={{ gap: 5 }}><Text variant="heading">A color for your curiosity.</Text><Text variant="caption">Pick a palette to change accents throughout Offbeat.</Text></View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Accent color palettes" style={s.colorGrid}>
          {ACCENT_PRESETS.map((preset) => <Pressable key={preset.name} accessibilityRole="radio" accessibilityLabel={`${preset.name} accent`} accessibilityState={{ checked: accent === preset.color }} aria-checked={accent === preset.color} onPress={() => setAccent(preset.color)} style={[s.preset, accent === preset.color && { borderColor: c.primary }]}>
            <View style={[s.colorSample, { backgroundColor: preset.color }]}>{accent === preset.color && <Icon name="check" size={19} color={readableText(preset.color)} />}</View>
            <Text variant="caption" style={{ color: c.text, fontSize: 10, textAlign: 'center' }}>{preset.name}</Text>
          </Pressable>)}
        </View>
      </View>

      <View style={{ gap: 16 }}>
        <View style={{ gap: 5 }}><Text variant="heading">Or make your own.</Text><Text variant="caption">Choose a hue, explore its shades, then apply your favorite.</Text></View>
        <Text variant="eyebrow">CHOOSE A HUE</Text>
        <View style={s.colorGrid} accessibilityLabel="Custom color hues">
          {hues.map((value) => {
            const color = hsvToHex(value, 0.85, 0.95);
            return <Pressable key={value} accessibilityRole="button" accessibilityLabel={`Hue ${value} degrees`} accessibilityState={{ selected: Math.abs(hue - value) < 1 }} onPress={() => { setHue(value); setDraft(color); }} style={[s.shade, { backgroundColor: color, borderColor: Math.abs(hue - value) < 1 ? c.ink : c.line }]}>{Math.abs(hue - value) < 1 && <Icon name="check" color={readableText(color)} size={18} />}</Pressable>;
          })}
        </View>
        <Text variant="eyebrow">FIND YOUR SHADE</Text>
        <View style={s.colorGrid} accessibilityLabel="Custom color shades">
          {shades.map((color, index) => <Pressable key={index} accessibilityRole="button" accessibilityLabel={`Shade ${color}`} accessibilityState={{ selected: custom === color }} onPress={() => setDraft(color)} style={[s.shade, { backgroundColor: color, borderColor: custom === color ? c.ink : c.line }]}>{custom === color && <Icon name="check" color={readableText(color)} size={18} />}</Pressable>)}
        </View>
        <Field label="Custom hex color" value={draft} onChangeText={changeDraft} placeholder="#38BDF8" autoCorrect={false} autoCapitalize="characters" maxLength={7} onSubmitEditing={() => { if (custom) setAccent(custom); }} error={!custom ? 'Enter a color with 3 or 6 hex digits, such as #38BDF8.' : undefined} />
        <View accessibilityLabel="Accent color preview" style={[s.preview, { backgroundColor: preview.brandSurface, borderColor: preview.brandBorder }]}>
          <View style={layout.between}><Icon name="compass" size={28} color={preview.onBrand} /><View style={[s.previewPill, { backgroundColor: preview.lime }]}><Text variant="caption" style={{ color: preview.onAccent }}>Live preview</Text></View></View>
          <Text variant="heading" style={{ color: preview.onBrand }}>Off the usual path.</Text>
          <Text style={{ color: preview.brandMuted }}>A little color. A whole new feeling.</Text>
          <View style={[s.previewButton, { backgroundColor: preview.primary }]}><Text variant="label" style={{ color: preview.onPrimary }}>Find your somewhere</Text><Icon name="arrow-up-right" color={preview.onPrimary} size={18} /></View>
        </View>
        <Text variant="caption">Shades adapt to keep text and buttons readable in Black and White.</Text>
        <Button title="Apply custom color" onPress={() => setAccent(custom)} disabled={!custom || custom === accent} icon="check" />
        <Button title="Restore Offbeat color" onPress={resetAccent} disabled={accent === DEFAULT_ACCENT} variant="quiet" icon="rotate-ccw" />
      </View>
      <Notice message={saveError} onRetry={saveError ? retrySave : undefined} />
    </Screen>
  );
}

const createStyles = (c) => StyleSheet.create({
  introIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' },
  option: { minHeight: 96, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center', gap: 14 },
  selectedOption: { borderColor: c.green, backgroundColor: c.softGreen },
  optionIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: c.subtle, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: c.muted, alignItems: 'center', justifyContent: 'center' },
  selectedRadio: { backgroundColor: c.primary, borderColor: c.primary },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { width: '23%', minWidth: 62, minHeight: 78, padding: 6, gap: 5, borderWidth: 2, borderColor: c.line, borderRadius: 15, backgroundColor: c.surface },
  colorSample: { height: 35, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  shade: { width: '14.3%', minWidth: 44, minHeight: 44, aspectRatio: 1, borderWidth: 2, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  preview: { padding: 22, gap: 14, borderWidth: 1, borderRadius: 23 },
  previewPill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  previewButton: { minHeight: 48, padding: 13, borderRadius: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
