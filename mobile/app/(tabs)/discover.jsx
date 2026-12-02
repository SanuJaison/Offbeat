import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Brand, Button, EmptyState, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import PostCard from '../../src/components/posts/PostCard';
import NotificationBell from '../../src/components/NotificationBell';
import { usePosts } from '../../src/lib/usePosts';
import { useSession } from '../../src/session/SessionProvider';
import { useTheme, useThemedStyles } from '../../src/theme';

const sources = [{ id: 'for-you', title: 'For you' }, { id: 'following', title: 'Following' }, { id: 'trending', title: 'Trending' }];
export default function DiscoverScreen() {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const { user } = useSession();
  const [source, setSource] = useState('for-you');
  const feed = usePosts({ source, limit: 12 }, { vary: true });
  const header = <View style={{ gap: 10, paddingHorizontal: 4, paddingBottom: 14 }}>
    <View style={layout.between}><Brand /><View style={[layout.row, { gap: 5 }]}><IconButton name="users" label="Find explorers" onPress={() => router.push('/people')} /><NotificationBell /><Pressable accessibilityRole="button" accessibilityLabel="Open your profile" onPress={() => router.push('/profile')}><Avatar user={user} size={38} /></Pressable></View></View>
    <View accessibilityRole="tablist" style={s.segments}>{sources.map((item) => <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.title} accessibilityState={{ selected: source === item.id }} onPress={() => setSource(item.id)} style={[s.segment, source === item.id && s.active]}><Text variant="label" style={{ color: source === item.id ? c.ink : c.muted }}>{item.title}</Text></Pressable>)}</View>
    <Notice message={feed.error} onRetry={feed.refresh} />
  </View>;
  return <Screen scroll={false} contentStyle={{ padding: 0, gap: 0 }}><FlatList data={feed.posts} keyExtractor={(post) => post.id} renderItem={({ item }) => <PostCard post={item} onChange={feed.update} onComments={() => router.push(`/post/${item.id}`)} />} contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 30 }} ItemSeparatorComponent={() => <View style={{ height: 18 }} />} ListHeaderComponent={header} refreshing={feed.loading && feed.posts.length > 0} onRefresh={feed.refresh} onEndReached={feed.more} onEndReachedThreshold={0.5} initialNumToRender={2} maxToRenderPerBatch={3} windowSize={7} ListEmptyComponent={feed.loading ? <ActivityIndicator color={c.green} style={{ padding: 44 }} /> : !feed.error ? <EmptyState icon={source === 'following' ? 'users' : 'compass'} title={source === 'following' ? 'Find your kind of explorers.' : 'The next story could be yours.'} description={source === 'following' ? 'Follow people whose discoveries speak to you. Their posts and reposts will appear here.' : 'Share a place or an experience and give someone a new reason to head out.'} action={<Button title={source === 'following' ? 'Find explorers' : 'Share a discovery'} icon="arrow-right" onPress={() => router.push(source === 'following' ? '/people' : '/create')} />} /> : null} ListFooterComponent={<View style={{ paddingHorizontal: 20, paddingTop: 20 }}>{feed.cursor && <Button title="More discoveries" variant="quiet" loading={feed.loadingMore} onPress={feed.more} />}</View>} /></Screen>;
}
const styles = (c) => StyleSheet.create({ segments: { flexDirection: 'row', borderBottomWidth: 1, borderColor: c.line }, segment: { flex: 1, alignItems: 'center', paddingVertical: 13, borderBottomWidth: 2, borderBottomColor: 'transparent' }, active: { borderBottomColor: c.green } });
