import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Avatar, Brand, Button, EmptyState, Icon, IconButton, Notice, Screen, Text, layout } from '../../src/components/ui';
import PostCard from '../../src/components/posts/PostCard';
import NotificationBell from '../../src/components/NotificationBell';
import { usePosts } from '../../src/lib/usePosts';
import { useSession } from '../../src/session/SessionProvider';
import { photos, useTheme, useThemedStyles } from '../../src/theme';

const sources = [{ id: 'for-you', title: 'For you' }, { id: 'following', title: 'Following' }, { id: 'trending', title: 'Trending' }];
export default function DiscoverScreen() {
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const { user } = useSession();
  const [source, setSource] = useState('for-you');
  const feed = usePosts({ source });
  const firstName = user?.displayName?.trim().split(/\s+/)[0] || 'explorer';
  const header = <View style={{ gap: 24, paddingBottom: 24 }}>
    <View style={layout.between}><Brand /><View style={[layout.row, { gap: 8 }]}><IconButton name="users" label="Find explorers" onPress={() => router.push('/people')} /><NotificationBell /><Pressable accessibilityRole="button" accessibilityLabel="Open your profile" onPress={() => router.push('/profile')}><Avatar user={user} size={40} /></Pressable></View></View>
    <View style={{ gap: 7 }}><Text variant="caption" style={{ color: c.green }}>A little curiosity looks good on you, {firstName}.</Text><Text variant="title" style={{ fontSize: 36, lineHeight: 41 }}>A good place{ '\n' }to start.</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Explore places near and far" onPress={() => router.push('/explore')} style={s.invitation}><Image source={photos.landscape} contentFit="cover" style={s.invitationImage} /><View style={{ flex: 1, gap: 5 }}><Text variant="eyebrow" style={{ color: c.lime, fontSize: 8 }}>TAKE THE SCENIC WAY</Text><Text variant="label" style={{ color: c.onBrand }}>Find your next somewhere.</Text><Text variant="caption" style={{ color: c.brandMuted }}>Explore places, moods & little detours</Text></View><Icon name="arrow-up-right" color={c.lime} size={20} /></Pressable>
    <View accessibilityRole="tablist" style={s.segments}>{sources.map((item) => <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.title} aria-selected={source === item.id} accessibilityState={{ selected: source === item.id }} onPress={() => setSource(item.id)} style={[s.segment, source === item.id && s.active]}><Text variant="label" style={{ color: source === item.id ? c.ink : c.muted }}>{item.title}</Text></Pressable>)}</View>
    <Notice message={feed.error} onRetry={feed.refresh} />
  </View>;
  return <Screen scroll={false} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><FlatList data={feed.posts} keyExtractor={(post) => post.id} renderItem={({ item }) => <PostCard post={item} onChange={feed.update} />} contentContainerStyle={{ padding: 24, paddingTop: 12, paddingBottom: 34 }} ItemSeparatorComponent={() => <View style={{ height: 20 }} />} ListHeaderComponent={header} refreshing={feed.loading && feed.posts.length > 0} onRefresh={feed.refresh} initialNumToRender={4} maxToRenderPerBatch={5} windowSize={7} ListEmptyComponent={feed.loading ? <ActivityIndicator color={c.green} style={{ padding: 44 }} /> : !feed.error ? <EmptyState icon={source === 'following' ? 'users' : 'compass'} title={source === 'following' ? 'Good finds are better shared.' : 'The next story could be yours.'} description={source === 'following' ? 'Follow explorers whose discoveries speak to you. Their latest posts will appear here.' : 'Share a place or an experience and give someone a new reason to head out.'} action={<Button title={source === 'following' ? 'Find explorers' : 'Share a discovery'} icon="arrow-right" onPress={() => router.push(source === 'following' ? '/people' : '/create')} />} /> : null} ListFooterComponent={<View style={{ gap: 12, paddingTop: 22 }}>{feed.cursor && <Button title="A little more to discover" variant="secondary" onPress={feed.more} loading={feed.loadingMore} />}<Button title="Refine your interests" variant="quiet" icon="sliders" onPress={() => router.push('/interests')} /></View>} /></Screen>;
}
const styles = (c) => StyleSheet.create({ invitation: { backgroundColor: c.brandSurface, borderRadius: 21, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 13 }, invitationImage: { width: 60, height: 76, borderRadius: 12 }, segments: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.line }, segment: { flex: 1, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 2, borderBottomColor: 'transparent' }, active: { borderBottomColor: c.green } });
