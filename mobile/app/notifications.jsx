import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Button, EmptyState, Header, Icon, IconButton, Notice, Screen, Text, layout } from '../src/components/ui';
import { activityTime } from '../src/lib/messages';
import { getNotifications, markAllNotificationsRead, markNotificationRead, notificationIcon, notificationRoute } from '../src/lib/notifications';
import { useCommunityList } from '../src/lib/useCommunityList';
import { useTheme, useThemedStyles } from '../src/theme';

const loadPage = (cursor, signal) => getNotifications({ cursor }, { signal });
export default function Notifications() {
  const { colors: c } = useTheme(); const s = useThemedStyles(styles);
  const list = useCommunityList(loadPage, 'notifications', 'notification:new');
  const [busy, setBusy] = useState(''); const [actionError, setActionError] = useState(''); const [success, setSuccess] = useState(''); const lock = useRef(false);
  async function open(item) {
    if (lock.current) return; lock.current = true; setBusy(item.id); setActionError(''); setSuccess('');
    try { if (!item.isRead) { const { notification } = await markNotificationRead(item.id); list.setItems((current) => current.map((existing) => existing.id === item.id ? notification : existing)); } const destination = notificationRoute(item); if (destination) router.push(destination); }
    catch (failure) { setActionError(failure.message); } finally { lock.current = false; setBusy(''); }
  }
  async function readAll() {
    if (lock.current) return; lock.current = true; setBusy('all'); setActionError(''); setSuccess('');
    try { await markAllNotificationsRead(); setSuccess('Your activity is marked as read.'); list.refresh(); }
    catch (failure) { setActionError(failure.message); } finally { lock.current = false; setBusy(''); }
  }
  const header = <View style={{ gap: 22, paddingBottom: 23 }}><Header title="Your activity" onBack={() => router.canGoBack() ? router.back() : router.replace('/discover')} action={<IconButton name="sliders" label="Notification preferences" onPress={() => router.push('/notification-settings')} />} /><View style={{ gap: 10 }}><Text variant="eyebrow" style={{ color: c.green }}>THE GOOD THINGS FIND THEIR WAY BACK</Text><Text variant="title">Little moments.{ '\n' }Real connections.</Text><Text style={{ color: c.muted }}>The conversations, appreciation, and discoveries you’re part of.</Text></View><View style={layout.between}><Text variant="heading">Latest activity</Text><Button title="Mark all read" variant="quiet" loading={busy === 'all'} disabled={!!busy || list.loading || !list.items.length} onPress={readAll} style={{ minHeight: 44, paddingVertical: 8, paddingHorizontal: 0 }} /></View><Notice message={list.error} onRetry={list.refresh} /><Notice message={actionError} />{!!success && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>{success}</Text>}</View>;
  return <Screen scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><FlatList data={list.items} keyExtractor={(item) => item.id} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 }} ListHeaderComponent={header} renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`${item.isRead ? '' : 'Unread. '}${item.title}. ${item.body}`} disabled={!!busy} onPress={() => open(item)} style={({ pressed }) => [s.card, !item.isRead && s.unread, pressed && { opacity: 0.7 }]}><View><Avatar user={item.sender} size={47} /><View style={s.icon}><Icon name={notificationIcon(item.type)} color={c.onAccent} size={12} /></View></View><View style={{ flex: 1, gap: 5 }}><View style={layout.between}><Text variant="label" style={{ flex: 1 }}>{item.title}</Text>{busy === item.id ? <ActivityIndicator size="small" color={c.green} /> : !item.isRead && <View style={s.dot} />}</View>{!!item.body && <Text style={{ color: c.muted, fontSize: 13, lineHeight: 20 }}>{item.body}</Text>}<Text variant="caption" style={{ fontSize: 10 }}>{activityTime(item.createdAt)}</Text></View></Pressable>} ItemSeparatorComponent={() => <View style={{ height: 12 }} />} refreshing={list.loading && list.items.length > 0} onRefresh={list.refresh} initialNumToRender={12} windowSize={7} ListEmptyComponent={list.loading ? <ActivityIndicator color={c.green} style={{ padding: 44 }} /> : !list.error ? <EmptyState icon="bell" title="A quiet moment." description="New follows, conversations, and appreciation will appear here as your world of discoveries grows." action={<Button title="Find a little inspiration" icon="compass" onPress={() => router.push('/discover')} />} /> : null} ListFooterComponent={list.cursor ? <Button title="Earlier activity" variant="secondary" icon="arrow-down" loading={list.moreBusy} onPress={list.more} style={{ marginTop: 20 }} /> : null} /></Screen>;
}
const styles = (c) => ({ card: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, padding: 17, borderWidth: 1, borderColor: c.line, borderRadius: 22, backgroundColor: c.surface }, unread: { backgroundColor: c.softGreen }, icon: { position: 'absolute', right: -3, bottom: -2, width: 23, height: 23, borderRadius: 12, backgroundColor: c.lime, borderWidth: 2, borderColor: c.surface, alignItems: 'center', justifyContent: 'center' }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.green } });
