import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import { palettes } from './palette';
import { fontFamily, typeScale } from './typography';
import { layout, radius, spacing } from './spacing';
import { moods, moodByKey } from './moods';

const THEME_MODE_KEY = 'offbeat_theme_mode';
const MODES = ['system', 'light', 'dark'];

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState('system');

  useEffect(() => {
    let active = true;

    SecureStore.getItemAsync(THEME_MODE_KEY)
      .then((stored) => {
        if (active && MODES.includes(stored)) setMode(stored);
      })
      .catch(() => {
        // A missing preference is not an error; fall back to the system theme.
      });

    return () => {
      active = false;
    };
  }, []);

  const scheme = mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;

  const setThemeMode = useCallback(async (next) => {
    if (!MODES.includes(next)) return;
    setMode(next);
    try {
      await SecureStore.setItemAsync(THEME_MODE_KEY, next);
    } catch {
      // The choice still applies for this session if persistence fails.
    }
  }, []);

  const value = useMemo(
    () => ({
      mode,
      scheme,
      isDark: scheme === 'dark',
      colors: palettes[scheme],
      spacing,
      radius,
      layout,
      type: typeScale,
      fonts: fontFamily,
      moods,
      moodByKey,
      setThemeMode,
    }),
    [mode, scheme, setThemeMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}
