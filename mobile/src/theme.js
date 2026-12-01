import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createThemePreferenceStore, normalizeThemeMode, resolveThemeScheme } from './theme-preference';

const shared = {
  lime: '#D2F87A', onAccent: '#183B2C', white: '#FFFFFF',
  brandSurface: '#183B2C', onBrand: '#FFFFFF', brandMuted: '#C5D3C8',
  brandBorder: '#446750', brandOverlay: '#FFFFFF12',
  photoScrim: '#183B2CBF', photoText: '#FFFFFF',
};

export const palettes = {
  light: {
    ...shared,
    background: '#FFFFFF', surface: '#F7F8F6', ink: '#141814', text: '#242B25',
    muted: '#626B63', subtle: '#F0F2EE', line: '#E1E6DE',
    green: '#38704E', softGreen: '#EAF1E4', orange: '#AD5938', softOrange: '#F8ECE3',
    error: '#A33434', errorBg: '#FCEEEE', canvas: '#F0F3EE',
    primary: '#183B2C', onPrimary: '#FFFFFF', selected: '#183B2C', onSelected: '#FFFFFF',
    screenShadow: '0 0 70px rgba(24,59,44,0.06)',
  },
  dark: {
    ...shared,
    background: '#000000', surface: '#141614', ink: '#F4F7F1', text: '#E1E7DE',
    muted: '#ABB5A9', subtle: '#1D211C', line: '#30382D',
    green: '#9AC795', softGreen: '#1A2A1C', orange: '#E3AD8B', softOrange: '#302016',
    error: '#FFB3AE', errorBg: '#3B171A', canvas: '#0A0C0A',
    primary: '#D2F87A', onPrimary: '#183B2C', selected: '#D2F87A', onSelected: '#183B2C',
    screenShadow: '0 0 70px rgba(0,0,0,0.35)',
  },
};

const STORAGE_KEY = 'offbeat.appearance.v1';
const preferenceStore = createThemePreferenceStore({
  read: () => Platform.OS === 'web'
    ? (typeof window === 'undefined' ? null : window.localStorage.getItem(STORAGE_KEY))
    : SecureStore.getItemAsync(STORAGE_KEY),
  write: (mode) => Platform.OS === 'web'
    ? window.localStorage.setItem(STORAGE_KEY, mode)
    : SecureStore.setItemAsync(STORAGE_KEY, mode),
});
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  // React Native Web's hook subscribes to prefers-color-scheme matchMedia.
  // Manual modes change our palette only, leaving the system signal unmodified.
  const systemScheme = useColorScheme();
  const [mode, updateMode] = useState('system');
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const revision = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    let active = true;
    mounted.current = true;
    const startedRevision = revision.current;
    preferenceStore.read().then((saved) => {
      if (active && revision.current === startedRevision) updateMode(saved);
    }).catch(() => {
      // Storage can be unavailable in private browsing or on a restricted device.
      // Keep System mode usable; selections can still work for this visit.
    }).finally(() => { if (active) setReady(true); });
    return () => { active = false; mounted.current = false; };
  }, []);

  const setMode = useCallback(async (nextMode) => {
    const selection = normalizeThemeMode(nextMode);
    const currentRevision = ++revision.current;
    updateMode(selection);
    setSaveError(null);
    try {
      await preferenceStore.write(selection);
      return true;
    } catch {
      if (mounted.current && currentRevision === revision.current) {
        setSaveError('Your appearance changed for this session, but could not be saved. Please try again.');
      }
      return false;
    }
  }, []);

  const scheme = resolveThemeScheme(mode, systemScheme);
  const value = useMemo(() => ({ mode, setMode, colors: palettes[scheme], scheme, isDark: scheme === 'dark', ready, saveError }),
    [mode, setMode, scheme, ready, saveError]);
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
