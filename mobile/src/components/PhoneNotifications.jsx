import { ActivityIndicator, View } from 'react-native';
import { usePush } from '../session/PushProvider';
import { useTheme } from '../theme';
import { Button, Icon, Notice, Text, layout } from './ui';

export default function PhoneNotifications() {
  const push = usePush(); const { colors: c } = useTheme();
  const enabled = push.enabled && push.permission?.granted;
  const blocked = push.permission && !push.permission.granted && !push.permission.canAskAgain;
  let description = 'Get a quiet heads-up when something happens in your circle. You choose whether to allow phone alerts.';
  if (!push.capability.supported) description = push.capability.message;
  else if (!push.loading && !push.available && !push.error) description = 'Phone notifications aren’t ready in this version yet. Your activity is still available in Offbeat.';
  else if (enabled) description = 'Phone alerts are on for this account on this device. Your notification choices below apply to them too.';
  else if (blocked) description = 'Phone alerts are off in your device settings. You can enable access there, or keep checking activity inside Offbeat.';
  return <View style={{ padding: 21, borderRadius: 24, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, gap: 15 }}>
    <View style={layout.row}><View style={{ height: 42, width: 42, borderRadius: 14, backgroundColor: c.softGreen, alignItems: 'center', justifyContent: 'center' }}><Icon name={enabled ? 'bell' : 'bell-off'} color={c.green} /></View><View style={{ flex: 1, gap: 2 }}><Text variant="heading">Phone notifications</Text><Text variant="caption">{push.loading ? 'Checking this device…' : enabled ? 'Enabled on this device' : 'Your choice, device by device'}</Text></View>{push.loading && <ActivityIndicator color={c.green} />}</View>
    <Text style={{ color: c.muted }}>{description}</Text>
    <Notice message={push.error} onRetry={push.refresh} />
    {push.capability.supported && (push.available || push.enabled) && <>
      {push.enabled ? <Button title="Turn off on this device" variant="secondary" icon="bell-off" loading={push.busy} disabled={push.loading} onPress={push.disable} /> : !blocked ? <Button title="Enable phone notifications" icon="bell" loading={push.busy} disabled={push.loading} onPress={() => push.enable()} /> : null}
      {blocked && <Button title="Open device settings" variant="secondary" icon="settings" disabled={push.busy} onPress={push.openSettings} />}
      <Text variant="caption">Alerts keep message contents private. Turning them off here leaves your in-app activity available.</Text>
    </>}
  </View>;
}
