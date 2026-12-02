import { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text as NativeText, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { fonts, useTheme, useThemedStyles } from '../theme';
import { BrandIdentity } from './BrandMark';
import BrandedLoading from './BrandedLoading';

export { useThemedStyles };

function useUI() {
  const { colors: c } = useTheme();
  const s = useThemedStyles(makeStyles);
  return { c, s };
}

export function Text({ variant = 'body', style, ...props }) {
  const type = useThemedStyles(makeType);
  return <NativeText {...props} style={[type.body, type[variant], style]} />;
}
const makeType = (c) => ({
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23, color: c.text },
  display: { fontFamily: fonts.display, fontSize: 46, lineHeight: 50, letterSpacing: -2.2, color: c.ink },
  title: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 39, letterSpacing: -1.25, color: c.ink },
  heading: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 28, letterSpacing: -0.6, color: c.ink },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 21 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: c.muted },
  eyebrow: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 16, letterSpacing: 1.8, color: c.muted },
});

export function Icon({ name, size = 20, color, ...props }) {
  const { colors: c } = useTheme();
  return <Feather name={name} size={size} color={color ?? c.ink} {...props} />;
}

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style, ...props }) {
  const { c, s } = useUI();
  const foreground = variant === 'primary' ? c.onPrimary : variant === 'lime' ? c.onAccent : c.ink;
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }} onPress={onPress} disabled={disabled || loading} {...props} style={({ pressed }) => [s.button, variant === 'secondary' && s.secondary, variant === 'quiet' && s.quiet, variant === 'lime' && { backgroundColor: c.lime }, (disabled || loading) && { opacity: 0.6 }, pressed && { opacity: 0.8, transform: [{ scale: 0.985 }] }, style]}>
    {loading ? <ActivityIndicator color={foreground} /> : <><Text variant="label" style={{ color: foreground, flexShrink: 1 }}>{title}</Text>{icon && <Icon name={icon} size={18} color={foreground} />}</>}
  </Pressable>;
}

export function IconButton({ name, label, onPress, style, ...props }) {
  const { s } = useUI();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} {...props} style={({ pressed }) => [s.iconButton, pressed && { opacity: 0.5 }, style]}><Icon name={name} /></Pressable>;
}

export function Brand({ small = false, light = false }) {
  return <BrandIdentity small={small} light={light} />;
}

export function Screen({ children, style, contentStyle, scroll = true, keyboard = false, edges = ['top'], ...props }) {
  const { s } = useUI();
  const body = scroll ? <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[s.content, contentStyle]} {...props}>{children}</ScrollView> : <View style={[s.content, { flex: 1 }, contentStyle]}>{children}</View>;
  return <SafeAreaView edges={edges} style={[s.screen, style]}>{keyboard ? <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{body}</KeyboardAvoidingView> : body}</SafeAreaView>;
}

export function Field({ label, error, password = false, style, onFocus, onBlur, ...props }) {
  const { c, s } = useUI();
  const { scheme } = useTheme();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return <View style={[{ gap: 7 }, style]}><Text variant="label">{label}</Text><View style={[s.field, focused && { borderColor: c.green }, error && { borderColor: c.error }, props.multiline && { alignItems: 'flex-start', minHeight: 116 }]}>
    <TextInput accessibilityLabel={label} placeholderTextColor={c.muted} selectionColor={c.green} keyboardAppearance={scheme} {...props} secureTextEntry={password && !visible} onFocus={(event) => { setFocused(true); onFocus?.(event); }} onBlur={(event) => { setFocused(false); onBlur?.(event); }} style={[s.input, props.multiline && { height: 94, textAlignVertical: 'top' }]} />
    {password && <IconButton name={visible ? 'eye-off' : 'eye'} label={visible ? 'Hide password' : 'Show password'} onPress={() => setVisible(!visible)} style={{ width: 42, height: 48, backgroundColor: 'transparent' }} />}
  </View>{!!error && <Text accessibilityRole="alert" variant="caption" style={{ color: c.error }}>{error}</Text>}</View>;
}

export function Notice({ message, onRetry }) {
  const { c, s } = useUI();
  if (!message) return null;
  return <View accessibilityRole="alert" style={s.notice}><Icon name="alert-circle" color={c.error} size={18} /><View style={{ flex: 1, gap: 8 }}><Text style={{ color: c.error, fontSize: 13 }}>{message}</Text>{onRetry && <Pressable accessibilityRole="button" onPress={onRetry} style={{ minHeight: 44, justifyContent: 'center' }}><Text variant="label" style={{ color: c.error }}>Try again</Text></Pressable>}</View></View>;
}

export function Chip({ label, icon, selected, onPress, disabled = false, style }) {
  const { c, s } = useUI();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!selected, disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.chip, selected && { backgroundColor: c.selected, borderColor: c.selected }, disabled && { opacity: 0.6 }, pressed && { opacity: 0.75 }, style]}>{icon && <Icon name={icon} size={15} color={selected ? c.onSelected : c.muted} />}<Text variant="caption" style={{ color: selected ? c.onSelected : c.text }}>{label}</Text></Pressable>;
}

export function Avatar({ user, size = 56 }) {
  const { colors: c } = useTheme();
  if (user?.avatar?.url) return <Image accessibilityLabel="Profile photo" source={{ uri: user.avatar.url }} contentFit="cover" style={{ width: size, height: size, borderRadius: size / 2 }} />;
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.lime, justifyContent: 'center', alignItems: 'center' }}><Text style={{ fontFamily: fonts.bold, fontSize: size * 0.34, color: c.onAccent }}>{(user?.displayName || 'O').slice(0, 2).toUpperCase()}</Text></View>;
}

export function Header({ title, onBack, action }) {
  const { s } = useUI();
  return <View style={s.header}>{onBack ? <IconButton name="arrow-left" label="Go back" onPress={onBack} /> : <Brand small />}<Text variant="label" style={{ flex: 1, textAlign: 'center' }}>{title}</Text>{action || <View style={{ width: 44 }} />}</View>;
}

export function EmptyState({ icon = 'compass', title, description, action, compact = false }) {
  const { c, s } = useUI();
  return <View style={[s.empty, compact && { paddingVertical: 26 }]}><View style={s.emptyIcon}><Icon name={icon} size={26} color={c.green} /></View><Text variant="heading" style={{ textAlign: 'center' }}>{title}</Text><Text style={{ color: c.muted, textAlign: 'center', maxWidth: 290 }}>{description}</Text>{action}</View>;
}

export function Loading(props) {
  return <BrandedLoading {...props} />;
}

// Geometry-only helpers are safe to share. Surfaces must be read from useLayout.
export const layout = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, section: { gap: 16 },
});
const makeLayout = (c) => ({
  card: { borderRadius: 24, padding: 24, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line },
  divider: { height: 1, backgroundColor: c.line },
});
export function useLayout() {
  const themed = useThemedStyles(makeLayout);
  return useMemo(() => ({ ...layout, ...themed }), [themed]);
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.background }, content: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32, gap: 24 }, row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  brandIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: c.brandSurface, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-7deg' }] },
  button: { minHeight: 56, paddingVertical: 15, paddingHorizontal: 22, borderRadius: 17, backgroundColor: c.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  secondary: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }, quiet: { backgroundColor: 'transparent' }, iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.subtle },
  field: { minHeight: 56, borderRadius: 15, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8 }, input: { flex: 1, minWidth: 0, minHeight: 54, paddingVertical: 14, fontFamily: fonts.regular, fontSize: 15, color: c.ink, ...Platform.select({ web: { outlineStyle: 'none' } }) },
  notice: { padding: 16, borderRadius: 16, backgroundColor: c.errorBg, flexDirection: 'row', gap: 10 }, chip: { minHeight: 44, borderRadius: 24, borderWidth: 1, borderColor: c.line, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: c.surface },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }, empty: { paddingVertical: 40, paddingHorizontal: 20, alignItems: 'center', gap: 12 }, emptyIcon: { width: 62, height: 62, borderRadius: 22, backgroundColor: c.softGreen, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }, loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background, gap: 14 },
});
