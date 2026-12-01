import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Switch, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Header, Icon, Notice, Screen, Text, layout } from '../src/components/ui';
import { getNotificationPreferences, notificationCategories, updateNotificationPreferences } from '../src/lib/notifications';
import { useTheme, useThemedStyles } from '../src/theme';
import PhoneNotifications from '../src/components/PhoneNotifications';

export default function NotificationSettings() {
  const { colors: c } = useTheme(); const s = useThemedStyles(styles);
  const [preferences, setPreferences] = useState(null); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(''); const [error, setError] = useState(''); const [saved, setSaved] = useState(false); const [attempt, setAttempt] = useState(0);
  const revision = useRef(0); const lock = useRef(false);
  useFocusEffect(useCallback(() => {
    const current = ++revision.current; const controller = new AbortController(); setLoading(true); setBusy(''); setError(''); setSaved(false);
    getNotificationPreferences({ signal: controller.signal }).then((data) => { if (current === revision.current) setPreferences(data.preferences); }).catch((failure) => { if (current === revision.current && !controller.signal.aborted) setError(failure.message); }).finally(() => { if (current === revision.current) setLoading(false); });
    return () => { revision.current++; controller.abort(); };
  }, [attempt]));
  async function toggle(key, value) {
    if (lock.current || !preferences) return; const current = revision.current; lock.current = true; setBusy(key); setError(''); setSaved(false);
    try { const data = await updateNotificationPreferences({ [key]: value }); if (current === revision.current) { setPreferences(data.preferences); setSaved(true); } }
    catch (failure) { if (current === revision.current) setError(failure.message); }
    finally { lock.current = false; if (current === revision.current) setBusy(''); }
  }
  return <Screen edges={['top', 'bottom']}><Header title="Notification preferences" onBack={() => router.canGoBack() ? router.back() : router.replace('/notifications')} /><View style={{ gap: 10 }}><Text variant="title">A little more of{ '\n' }what matters to you.</Text><Text style={{ color: c.muted }}>Choose what appears in your Offbeat activity. Changes save as you make them.</Text></View><PhoneNotifications /><Text variant="eyebrow">YOUR ACTIVITY & ALERTS</Text><Notice message={error} onRetry={() => setAttempt((value) => value + 1)} />{saved && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>Preferences saved.</Text>}{loading ? <ActivityIndicator color={c.green} style={{ padding: 35 }} /> : preferences && <View style={s.group}>{notificationCategories.map((item, index) => <View key={item.id} style={[s.row, index > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}><View style={s.icon}><Icon name={item.icon} size={18} color={c.green} /></View><View style={{ flex: 1, gap: 4 }}><Text variant="label">{item.title}</Text><Text variant="caption">{item.description}</Text></View>{busy === item.id ? <ActivityIndicator color={c.green} style={{ width: 51 }} /> : <Switch accessibilityLabel={item.title} value={preferences[item.id] === true} disabled={!!busy} onValueChange={(value) => toggle(item.id, value)} trackColor={{ false: c.line, true: c.green }} thumbColor={c.white} ios_backgroundColor={c.line} />}</View>)}</View>}<View style={[layout.row, { alignItems: 'flex-start', padding: 16, backgroundColor: c.softGreen, borderRadius: 17 }]}><Icon name="message-circle" color={c.green} size={17} /><Text variant="caption" style={{ flex: 1 }}>Turning off message notifications doesn’t block messages. Your inbox still keeps your conversations.</Text></View></Screen>;
}
const styles = (c) => ({ group: { borderWidth: 1, borderColor: c.line, borderRadius: 24, overflow: 'hidden', backgroundColor: c.surface }, row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 17, minHeight: 100 }, icon: { width: 35, height: 40, alignItems: 'center', justifyContent: 'center' } });
