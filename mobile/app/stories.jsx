import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Chip, EmptyState, Field, Header, Notice, Screen, Text, layout } from '../src/components/ui';
import PostCard from '../src/components/posts/PostCard';
import { getCatalog } from '../src/lib/api';
import { currentCoordinates } from '../src/lib/spots';
import { usePosts } from '../src/lib/usePosts';
import { useTheme } from '../src/theme';

export default function Stories() {
  const { originalPostId } = useLocalSearchParams();
  const original = Array.isArray(originalPostId) ? originalPostId[0] : originalPostId;
  const { colors: c } = useTheme();
  const [catalog, setCatalog] = useState(null);
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  const [source, setSource] = useState('for-you');
  const [mood, setMood] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; getCatalog().then((data) => { if (active) setCatalog(data); }).catch(() => {}); return () => { active = false; }; }, []);
  useEffect(() => { const timer = setTimeout(() => setQuery(search.trim()), 350); return () => clearTimeout(timer); }, [search]);
  const feed = usePosts({ source, ...(q ? { q } : {}), ...(mood ? { mood } : {}), ...(category ? { category } : {}), ...(location ? { lat: location.latitude, lng: location.longitude, radiusKm: 25 } : {}), ...(original ? { originalPostId: original, type: 'experience' } : {}) });
  async function nearby() { setLocating(true); setError(''); try { setLocation(await currentCoordinates()); } catch (failure) { setError(failure.message); } finally { setLocating(false); } }
  const header = <View style={{ gap: 20, paddingBottom: 22 }}>
    <Header title={original ? 'Inspired experiences' : 'Community stories'} onBack={() => router.canGoBack() ? router.back() : router.replace('/explore')} />
    <View style={{ gap: 8 }}><Text variant="eyebrow" style={{ color: c.green }}>A DIFFERENT PERSPECTIVE</Text><Text variant="title">{original ? 'One discovery.\nMore stories.' : 'The places.\nThe people.\nThe feeling.'}</Text><Text style={{ color: c.muted }}>{original ? 'Experiences connected to the original explorer’s discovery.' : 'Find experiences, tips and little discoveries from the community.'}</Text></View>
    <Field label="Find a story" placeholder="A place, a feeling, or a useful tip" value={search} onChangeText={setSearch} maxLength={100} returnKeyType="search" onSubmitEditing={() => setQuery(search.trim())} />
    {!original && <View style={layout.row}><Chip label="For you" selected={source === 'for-you'} onPress={() => setSource('for-you')} /><Chip label="Trending" icon="trending-up" selected={source === 'trending'} onPress={() => setSource('trending')} /><Chip label={location ? 'Nearby ×' : 'Near me'} icon="navigation" selected={!!location} disabled={locating} onPress={location ? () => setLocation(null) : nearby} /></View>}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip label="Any mood" selected={!mood} onPress={() => setMood('')} />{catalog?.moods.map((item) => <Chip key={item.id} label={item.label} selected={mood === item.id} onPress={() => setMood(item.id)} />)}</ScrollView>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip label="Every kind of place" selected={!category} onPress={() => setCategory('')} />{catalog?.categories.map((item) => <Chip key={item.id} label={item.label} selected={category === item.id} onPress={() => setCategory(item.id)} />)}</ScrollView>
    {location && <Text variant="caption">Within 25 km. Your location is used for this search only.</Text>}
    <Notice message={error || feed.error} onRetry={feed.refresh} />
  </View>;
  return <Screen scroll={false} contentStyle={{ padding: 0, gap: 0 }}><FlatList data={feed.posts} keyExtractor={(post) => post.id} renderItem={({ item }) => <PostCard post={item} onChange={feed.update} />} ListHeaderComponent={header} contentContainerStyle={{ padding: 24, paddingTop: 12 }} ItemSeparatorComponent={() => <View style={{ height: 18 }} />} initialNumToRender={4} windowSize={7} refreshing={feed.loading && feed.posts.length > 0} onRefresh={feed.refresh} ListEmptyComponent={feed.loading ? <ActivityIndicator color={c.green} style={{ padding: 35 }} /> : !feed.error ? <EmptyState icon="message-circle" title="A new perspective is waiting." description="No stories match these choices yet. Try a different search or share your own experience." /> : null} ListFooterComponent={feed.cursor ? <Button title="More stories" variant="secondary" loading={feed.loadingMore} onPress={feed.more} style={{ marginTop: 20 }} /> : null} /></Screen>;
}
