import { useState } from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { Brand, Button, Header, Icon, Notice, Screen, Text, useLayout } from '../src/components/ui';
import { useSession } from '../src/session/SessionProvider';
import { useTheme } from '../src/theme';

export default function About() {
  const { colors: c } = useTheme();
  const { status } = useSession();
  const layout = useLayout();
  const [error, setError] = useState('');
  return <Screen edges={['top', 'bottom']}><Header title="The Offbeat way" onBack={() => router.canGoBack() ? router.back() : router.replace('/')} /><Brand /><Text variant="title">Good places.{ '\n' }Meaningful connections.</Text><Text style={{ color: c.muted }}>Discover places. Share experiences. Find your somewhere.</Text><View style={[layout.card, { gap: 20 }]}><Principle icon="compass" title="Places bring us together" text="Offbeat is built around real places and the people who make them worth discovering." /><View style={layout.divider} /><Principle icon="award" title="Contributions over popularity" text="Reputation records contribution history. Likes and follower counts don’t award points. Points and ranks are not a guarantee of accuracy, safety or expertise." /><View style={layout.divider} /><Principle icon="eye" title="Clear rules. Honest context." text="Your contribution history explains the current points rules and records changes to your score. Publishing a contribution does not mean it has been independently reviewed." /><View style={layout.divider} /><Principle icon="shield" title="Your location, your choice" text="Exploring shouldn’t mean being tracked. Location confirmation is optional, and sharing an experience never needs GPS proof." /></View>{status === 'authenticated' && <Button title="Your contribution history" variant="secondary" icon="arrow-up-right" onPress={() => router.push('/reputation')} />}<Button title="Image credits" variant="quiet" icon="external-link" onPress={() => Linking.openURL('https://github.com/SanuJaison/Offbeat/blob/main/docs/starter-content-sources.md').catch(() => setError('Image credits could not be opened. Please try again.'))} /><Notice message={error} /><Text variant="caption" style={{ textAlign: 'center' }}>OFFBEAT · FIND YOUR SOMEWHERE</Text></Screen>;
}
function Principle({ icon, title, text }) {
  const { colors: c } = useTheme();
  return <View style={{ gap: 8 }}><Icon name={icon} color={c.green} /><Text variant="label">{title}</Text><Text style={{ color: c.muted, fontSize: 14 }}>{text}</Text></View>;
}
