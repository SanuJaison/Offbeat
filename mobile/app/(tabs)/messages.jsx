import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Brand, Button, EmptyState, Icon, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import { activityTime, getConversations, messagePreview, otherParticipant } from '../../src/lib/messages';
import { useCommunityList } from '../../src/lib/useCommunityList';
import { useSession } from '../../src/session/SessionProvider';
import { useRealtime } from '../../src/session/RealtimeProvider';
import { useTheme, useThemedStyles } from '../../src/theme';

const loadPage = (cursor, signal) => getConversations({ cursor }, { signal });
export default function MessagesScreen() {
  const { user } = useSession();
  const { connected } = useRealtime();
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const list = useCommunityList(loadPage, 'conversations', 'message:new,conversations:read');
  const header = <View style={{ gap: 24, paddingBottom: 24 }}>
    <View style={layout.between}><Brand small /><View style={layout.row}><IconButton name="bell" label="Notifications" onPress={() => router.push('/notifications')} /><IconButton name="edit" label="Start a conversation" onPress={() => router.push('/conversation/new')} /></View></View>
    <View style={{ gap: 10 }}><Text variant="eyebrow" style={{ color: c.green }}>GOOD COMPANY. GREAT FINDS.</Text><Text variant="title">A little hello.{ '\n' }A new somewhere.</Text><Text style={{ color: c.muted }}>Swap a tip, share a discovery, make a plan.</Text></View>
    <View style={layout.between}><Text variant="heading">Your conversations</Text><View style={[layout.row, { gap: 6 }]}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: connected ? c.green : c.muted }} /><Text variant="caption">{connected ? 'Live updates' : 'Pull to refresh'}</Text></View></View>
    <Notice message={list.error} onRetry={list.refresh} />
  </View>;
  return <Screen scroll={false} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><FlatList data={list.items} keyExtractor={(item) => item.id} renderItem={({ item }) => {
    const person = otherParticipant(item, user?.id); const unread = item.unreadCount || 0;
    return <Pressable accessibilityRole="button" accessibilityLabel={`Conversation with ${person?.displayName || 'Explorer'}${unread ? `, ${unread} unread messages` : ''}`} onPress={() => router.push(`/conversation/${item.id}`)} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}><Avatar user={person} size={58} /><View style={{ flex: 1, gap: 6 }}><View style={layout.between}><Text variant="label" numberOfLines={1} style={{ flex: 1 }}>{person?.displayName || 'Explorer'}</Text><Text variant="caption" style={{ color: unread ? c.green : c.muted, fontSize: 10 }}>{activityTime(item.lastMessage?.createdAt || item.updatedAt)}</Text></View><View style={layout.between}><Text numberOfLines={2} variant="caption" style={{ flex: 1, color: unread ? c.ink : c.muted }}>{item.lastMessage?.sender?.id === user?.id ? 'You: ' : ''}{messagePreview(item.lastMessage)}</Text>{unread > 0 && <View style={s.badge}><Text variant="caption" style={{ color: c.onAccent, fontSize: 10 }}>{unread > 99 ? '99+' : unread}</Text></View>}</View></View></Pressable>;
  }} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 }} ListHeaderComponent={header} ItemSeparatorComponent={() => <View style={{ height: 10 }} />} initialNumToRender={12} windowSize={7} refreshing={list.loading && list.items.length > 0} onRefresh={list.refresh} ListEmptyComponent={list.loading ? <View style={{ padding: 44 }}><ActivityIndicator color={c.green} /></View> : !list.error ? <EmptyState icon="message-circle" title="Good places bring people together." description="Start with a hello. Your private conversations will find a home here." action={<Button title="Find an explorer" icon="arrow-up-right" onPress={() => router.push('/conversation/new')} />} /> : null} ListFooterComponent={list.cursor ? <Button title="More conversations" variant="secondary" loading={list.moreBusy} onPress={list.more} style={{ marginTop: 20 }} /> : null} /></Screen>;
}
const styles = (c) => ({ row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, minHeight: 100, borderRadius: 22, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }, badge: { minWidth: 23, height: 23, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lime } });
