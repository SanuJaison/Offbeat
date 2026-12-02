import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createThemePreferenceStore, normalizeThemeMode, normalizeThemePreference, resolveThemeScheme } from './theme-preference';
import { applyAccent, DEFAULT_ACCENT, normalizeHexColor } from './accent-colors';

import { palettes } from './theme-palettes';
export { palettes } from './theme-palettes';

const STORAGE_KEY = 'offbeat.appearance.v1';
// Keep the existing key so installed v1 mode-only preferences remain readable.
const preferenceStore = createThemePreferenceStore({
  read: () => Platform.OS === 'web'
    ? (typeof window === 'undefined' ? null : window.localStorage.getItem(STORAGE_KEY))
    : SecureStore.getItemAsync(STORAGE_KEY),
  write: (preference) => Platform.OS === 'web'
    ? window.localStorage.setItem(STORAGE_KEY, preference)
    : SecureStore.setItemAsync(STORAGE_KEY, preference),
});
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  // React Native Web's hook subscribes to prefers-color-scheme matchMedia.
  // Manual modes change our palette only, leaving the system signal unmodified.
  const systemScheme = useColorScheme();
  const [preference, updatePreference] = useState(() => normalizeThemePreference(null));
  const selectionRef = useRef(preference);
  const touched = useRef(new Set());
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const revision = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    let active = true;
    mounted.current = true;
    preferenceStore.read().then((saved) => {
      if (!active) return;
      // A late restore can fill untouched fields, but cannot replace a choice
      // made while storage was loading. Queued updates merge the same fields.
      const changes = Object.fromEntries([...touched.current].map((key) => [key, selectionRef.current[key]]));
      const restored = normalizeThemePreference({ ...saved, ...changes });
      selectionRef.current = restored;
      updatePreference(restored);
    }).catch(() => {
      // Storage can be unavailable in private browsing or on a restricted device.
      // Keep System mode usable; selections can still work for this visit.
    }).finally(() => { if (active) setReady(true); });
    return () => { active = false; mounted.current = false; };
  }, []);

  const select = useCallback(async (patch) => {
    Object.keys(patch).forEach((key) => touched.current.add(key));
    const selection = normalizeThemePreference({ ...selectionRef.current, ...patch });
    const currentRevision = ++revision.current;
    selectionRef.current = selection;
    updatePreference(selection);
    setSaveError(null);
    try {
      const saved = await preferenceStore.update(patch);
      if (mounted.current && currentRevision === revision.current) {
        selectionRef.current = saved;
        updatePreference(saved);
      }
      return true;
    } catch {
      if (mounted.current && currentRevision === revision.current) {
        setSaveError('Your appearance changed for this session, but could not be saved. Please try again.');
      }
      return false;
    }
  }, []);

  const setMode = useCallback((nextMode) => select({ mode: normalizeThemeMode(nextMode) }), [select]);
  const setAccent = useCallback((color) => {
    const accent = normalizeHexColor(color);
    return accent ? select({ accent }) : Promise.resolve(false);
  }, [select]);
  const resetAccent = useCallback(() => select({ accent: DEFAULT_ACCENT }), [select]);
  const retrySave = useCallback(() => select(selectionRef.current), [select]);
  const { mode, accent } = preference;
  const scheme = resolveThemeScheme(mode, systemScheme);
  const colors = useMemo(() => applyAccent(palettes[scheme], accent), [scheme, accent]);
  const value = useMemo(() => ({ mode, setMode, accent, setAccent, resetAccent, retrySave, colors, scheme, isDark: scheme === 'dark', ready, saveError }),
    [mode, setMode, accent, setAccent, resetAccent, retrySave, colors, scheme, ready, saveError]);
  return createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}

export function useThemedStyles(factory) {
  const { colors } = useTheme();
  return useMemo(() => StyleSheet.create(factory(colors)), [factory, colors]);
}

export const fonts = { regular: 'Inter_400Regular', medium: 'Inter_500Medium', semibold: 'Inter_600SemiBold', bold: 'Inter_700Bold', display: 'Inter_800ExtraBold' };
export const photos = {
  landscape: require('../assets/landscape.jpg'),
  cafe: require('../assets/cafe.jpg'),
  mountain: require('../assets/mountain.jpg'),
};
