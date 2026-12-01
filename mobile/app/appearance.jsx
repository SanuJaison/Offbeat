import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Header, Icon, Notice, Screen, Text, layout } from '../src/components/ui';
import { useTheme, useThemedStyles } from '../src/theme';

const options = [
  { mode: 'system', title: 'System', icon: 'monitor', description: 'Follow your device’s appearance.' },
  { mode: 'light', title: 'White', icon: 'sun', description: 'A bright canvas. Every detail in focus.' },
  { mode: 'dark', title: 'Black', icon: 'moon', description: 'True black. A quieter kind of contrast.' },
];

export default function Appearance() {
  const { mode, setMode, colors: c, isDark, saveError } = useTheme();
  const s = useThemedStyles(createStyles);

  return (
    <Screen edges={['top', 'bottom']} contentStyle={{ gap: 28 }}>
      <Header title="Appearance" onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />
      <View style={s.introIcon}><Icon name={isDark ? 'moon' : 'sun'} size={28} color={c.onAccent} /></View>
      <View style={{ gap: 12 }}>
        <Text variant="eyebrow" style={{ color: c.green }}>SAME CURIOSITY. DIFFERENT LIGHT.</Text>
        <Text variant="title">Your kind{ '\n' }of light.</Text>
        <Text style={{ color: c.muted }}>Make Offbeat feel at home, day or night.</Text>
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

      <Notice message={saveError} onRetry={saveError ? () => setMode(mode) : undefined} />
      <View style={[layout.row, { alignItems: 'flex-start', paddingHorizontal: 4 }]}>
        <Icon name={mode === 'system' ? 'refresh-cw' : 'check-circle'} size={16} color={c.green} />
        <Text variant="caption" style={{ flex: 1 }}>
          {mode === 'system'
            ? `Currently using ${isDark ? 'Black' : 'White'}. Offbeat changes automatically with your device.`
            : 'Your choice is remembered on this device, even after you sign out.'}
        </Text>
      </View>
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
});
