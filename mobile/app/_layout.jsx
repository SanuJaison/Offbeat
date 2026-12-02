import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Stack, DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { SessionProvider, useSession } from '../src/session/SessionProvider';
import { RealtimeProvider } from '../src/session/RealtimeProvider';
import { NavigationIntentProvider, useNavigationIntent } from '../src/session/NavigationIntentProvider';
import { PushProvider } from '../src/session/PushProvider';
import OfflineSaved from '../src/components/OfflineSaved';
export { default as ErrorBoundary } from '../src/components/RouteErrorBoundary';
import { Button, EmptyState, Loading, Screen } from '../src/components/ui';
import { ThemeProvider, useTheme, useThemedStyles } from '../src/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  return <SafeAreaProvider><ThemeProvider><AppShell fontsReady={loaded || !!error} /></ThemeProvider></SafeAreaProvider>;
}
function AppShell({ fontsReady }) {
  const { colors: c, isDark, scheme, ready } = useTheme();
  const s = useThemedStyles(createStyles);
  const navigationTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, primary: c.green, background: c.background, card: c.surface, text: c.text, border: c.line, notification: c.green } };
  }, [c, isDark]);
  useEffect(() => { if (fontsReady && ready) SplashScreen.hideAsync().catch(() => {}); }, [fontsReady, ready]);
  useEffect(() => {
    if (!ready) return;
    SystemUI.setBackgroundColorAsync(c.background).catch(() => {});
    if (Platform.OS === 'web') {
      document.documentElement.style.colorScheme = scheme;
      document.body.style.backgroundColor = c.canvas;
    }
  }, [c, scheme, ready]);
  if (!fontsReady || !ready) return <Loading fontsReady={fontsReady} onLayout={() => SplashScreen.hideAsync().catch(() => {})} />;
  return <NavigationThemeProvider value={navigationTheme}><View style={s.canvas}><View style={s.app}><StatusBar style={isDark ? 'light' : 'dark'} /><SessionProvider><NavigationIntentProvider><PushProvider><RealtimeProvider><Navigation /></RealtimeProvider></PushProvider></NavigationIntentProvider></SessionProvider></View></View></NavigationThemeProvider>;
}
function Navigation() {
  const { colors: c } = useTheme();
  const { status, retry, signOut, offlineOwnerId } = useSession();
  const intent = useNavigationIntent();
  const [readingSaved, setReadingSaved] = useState(false);
  useEffect(() => { if (status !== 'offline') setReadingSaved(false); }, [status]);
  if (status === 'loading' || !intent.ready) return <Loading />;
  if (status === 'offline' && readingSaved && offlineOwnerId) return <OfflineSaved ownerId={offlineOwnerId} onBack={() => setReadingSaved(false)} onReconnect={retry} />;
  if (status === 'offline') return <Screen contentStyle={{ flexGrow: 1, justifyContent: 'center' }}><EmptyState icon="wifi-off" title="A little out of reach" description="We couldn’t reconnect to Offbeat. Your session is saved—try again when you’re back online." action={<Button title="Reconnect" onPress={retry} icon="refresh-cw" />} />{offlineOwnerId && <Button title="Read saved stories" variant="secondary" icon="bookmark" onPress={() => setReadingSaved(true)} />}<Button title="Sign out on this device" variant="quiet" onPress={signOut} /></Screen>;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background }, animation: 'slide_from_right' }}>
    <Stack.Screen name="index" />
    <Stack.Protected guard={status === 'guest'}><Stack.Screen name="(auth)" /></Stack.Protected>
    <Stack.Protected guard={status === 'authenticated'}>
      <Stack.Screen name="(tabs)" /><Stack.Screen name="edit-profile" /><Stack.Screen name="interests" />
      <Stack.Screen name="spot/[id]" /><Stack.Screen name="spot/edit" />
      <Stack.Screen name="post/compose" /><Stack.Screen name="post/edit" /><Stack.Screen name="post/feed" /><Stack.Screen name="post/[id]" />
      <Stack.Screen name="user/[username]" /><Stack.Screen name="people" />
      <Stack.Screen name="visit" /><Stack.Screen name="visits" />
      <Stack.Screen name="reputation" />
      <Stack.Screen name="stories" />
      <Stack.Screen name="account" /><Stack.Screen name="saved-offline" />
      <Stack.Screen name="collections" /><Stack.Screen name="collection/edit" />
      <Stack.Screen name="conversation/new" /><Stack.Screen name="conversation/[id]" />
      <Stack.Screen name="notifications" /><Stack.Screen name="notification-settings" />
    </Stack.Protected>
    <Stack.Screen name="about" />
    <Stack.Screen name="appearance" />
    <Stack.Screen name="collection/[id]" />
  </Stack>;
}
const createStyles = (c) => StyleSheet.create({ canvas: { flex: 1, backgroundColor: c.canvas, alignItems: 'center' }, app: { flex: 1, width: '100%', maxWidth: 520, backgroundColor: c.background, ...Platform.select({ web: { boxShadow: c.screenShadow } }) } });
