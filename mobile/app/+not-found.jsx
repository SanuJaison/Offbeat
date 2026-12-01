import { View } from 'react-native';
import { router } from 'expo-router';
import { Brand, Button, Header, Icon, Screen, Text } from '../src/components/ui';
import { useSession } from '../src/session/SessionProvider';
import { useTheme } from '../src/theme';

export default function NotFound() {
  const { status } = useSession(); const { colors: c } = useTheme();
  return <Screen edges={['top', 'bottom']} contentStyle={{ flexGrow: 1, gap: 28 }}><Header title="A little off the path" onBack={router.canGoBack() ? () => router.back() : undefined} /><View style={{ flex: 1, justifyContent: 'center', gap: 24, paddingVertical: 35 }}><View style={{ width: 76, height: 76, borderRadius: 25, backgroundColor: c.softGreen, justifyContent: 'center', alignItems: 'center' }}><Icon name="compass" size={34} color={c.green} /></View><Text variant="title">This path ends here.{'\n'}Your next one awaits.</Text><Text style={{ color: c.muted }}>This page may have moved, or the link may be incomplete.</Text><Button title={status === 'authenticated' ? 'Back to exploring' : 'Find your somewhere'} icon="arrow-right" onPress={() => router.replace(status === 'authenticated' ? '/explore' : '/')} /></View><Brand small /></Screen>;
}
