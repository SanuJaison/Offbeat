import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, EmptyState, Field, Header, Notice, Screen, Text } from '../src/components/ui';
import CollectionCard from '../src/components/collections/CollectionCard';
import { getCollections, useCollectionPages } from '../src/lib/collections';
import { useSession } from '../src/session/SessionProvider';
import { useTheme } from '../src/theme';

const first = (value) => Array.isArray(value) ? value[0] : value;
export default function Collections() {
  const params = useLocalSearchParams();
  const { user } = useSession();
  const { colors: c } = useTheme();
  const requestedUser = first(params.userId);
  const name = first(params.name);
  const discover = first(params.discover) === 'true';
  const own = !discover && (!requestedUser || requestedUser === user?.id);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => { const timer = setTimeout(() => setSearch(query.trim()), 300); return () => clearTimeout(timer); }, [query]);
  const page = useCollectionPages({ cacheKey: `library:${user?.id}:${requestedUser || 'me'}:${discover}:${search}`, field: 'collections', load: (cursor, options) => getCollections({ userId: own ? undefined : requestedUser, discover, ...(discover ? { q: search } : {}), limit: 12, cursor }, options) });
  const header = <View style={{ gap: 23, paddingBottom: 24 }}><Header title={own ? 'Your collections' : discover ? 'Collections to discover' : 'Public collections'} onBack={() => router.canGoBack() ? router.back() : router.replace('/profile')} /><View style={{ gap: 11 }}><Text variant="eyebrow" style={{ color: c.green }}>{own ? 'KEEP A LITTLE POSSIBILITY' : 'GOOD TASTE. SHARED.'}</Text><Text variant="title">{own ? 'Plans worth\nkeeping.' : 'Collected with\ncuriosity.'}</Text><Text style={{ color: c.muted }}>{own ? 'Gather places and stories into collections for the days you’re dreaming about.' : discover ? 'A different point of view. Explore public collections put together by fellow explorers.' : name ? `Places and stories ${name} has chosen to share.` : 'Public collections from this explorer.'}</Text></View>{own && <Button title="Create a collection" icon="plus" onPress={() => router.push('/collection/edit')} />}{discover && <Field label="Find a collection" placeholder="Weekend plans, quiet cafes…" value={query} onChangeText={setQuery} maxLength={80} returnKeyType="search" onSubmitEditing={() => setSearch(query.trim())} />}<Notice message={page.error} onRetry={page.refresh} /></View>;
  return <Screen scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><FlatList data={page.items} keyExtractor={(collection) => collection.id} renderItem={({ item }) => <CollectionCard collection={item} />} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 }} ListHeaderComponent={header} ItemSeparatorComponent={() => <View style={{ height: 18 }} />} initialNumToRender={5} windowSize={7} refreshing={page.loading && page.items.length > 0} onRefresh={page.refresh} keyboardShouldPersistTaps="handled" ListEmptyComponent={page.loading ? <View style={{ alignItems: 'center', gap: 12, paddingVertical: 40 }}><ActivityIndicator color={c.green} /><Text variant="caption">Finding a little inspiration…</Text></View> : !page.error ? <EmptyState icon="layers" title={own ? 'Make room for your next idea.' : discover && !!search ? 'No collections found.' : 'Something good is still taking shape.'} description={own ? 'Create a collection, then open any post or place and choose “Add to a collection” to add it here.' : discover && !!search ? 'Try a different title or a simpler search.' : 'Public collections will appear here when explorers share them.'} /> : null} ListFooterComponent={!!page.cursor ? <Button title="More collections" variant="secondary" loading={page.loadingMore} onPress={page.more} style={{ marginTop: 22 }} /> : null} /></Screen>;
}
