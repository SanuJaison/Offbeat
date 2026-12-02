import { ActivityIndicator, FlatList, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, EmptyState, Header, Notice, Screen, Text } from '../../src/components/ui';
import PostCard from '../../src/components/posts/PostCard';
import { usePosts } from '../../src/lib/usePosts';
import { useTheme } from '../../src/theme';

export default function PostFeed() {
  const params = useLocalSearchParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return <RelatedPosts key={id || 'missing'} postId={id} />;
}

function RelatedPosts({ postId }) {
  const { colors: c } = useTheme();
  const valid = /^[a-f\d]{24}$/i.test(postId || '');
  const feed = usePosts({ relatedTo: valid ? postId : 'invalid', limit: 12 }, { vary: true });
  return <Screen scroll={false} contentStyle={{ padding: 0, gap: 0 }}>
    <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12 }}><Header title="Around this discovery" onBack={() => router.canGoBack() ? router.back() : router.replace('/discover')} /></View>
    <FlatList data={valid ? feed.posts : []} keyExtractor={(post) => post.id} renderItem={({ item, index }) => <View style={{ gap: 14 }}>{index === 1 && <Text variant="eyebrow" style={{ color: c.green, paddingTop: 9 }}>MORE PLACES. MORE PERSPECTIVES.</Text>}<PostCard post={item} detail onChange={feed.update} onComments={() => router.push(`/post/${item.id}`)} /></View>} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }} ItemSeparatorComponent={() => <View style={{ height: 22 }} />} ListHeaderComponent={<Notice message={!valid ? 'This discovery could not be found.' : feed.error} onRetry={valid ? feed.refresh : undefined} />} refreshing={feed.loading && feed.posts.length > 0} onRefresh={feed.refresh} onEndReached={feed.more} onEndReachedThreshold={0.5} initialNumToRender={2} maxToRenderPerBatch={3} windowSize={7} ListEmptyComponent={valid && feed.loading ? <ActivityIndicator color={c.green} style={{ padding: 50 }} /> : valid && !feed.error ? <EmptyState icon="compass" title="This story has moved on." description="It may have been removed or is no longer available to you." /> : null} ListFooterComponent={feed.cursor ? <Button title="Keep exploring" variant="quiet" loading={feed.loadingMore} onPress={feed.more} style={{ marginTop: 20 }} /> : feed.posts.length > 0 ? <Text variant="caption" style={{ textAlign: 'center', padding: 24 }}>You’re all caught up around this discovery.</Text> : null} />
  </Screen>;
}
