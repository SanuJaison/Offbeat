import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { getErrorMessage } from '../../src/api/errors';
import { PlaceCard } from '../../src/components/places/PlaceCard';
import { Banner } from '../../src/components/ui/Banner';
import { Button } from '../../src/components/ui/Button';
import { Chip } from '../../src/components/ui/Chip';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { Screen } from '../../src/components/ui/Screen';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { SearchField } from '../../src/components/ui/SearchField';
import { Text } from '../../src/components/ui/Text';
import { useDebouncedValue } from '../../src/hooks/useDebouncedValue';
import { usePlaceOptions, usePlaces } from '../../src/hooks/usePlaces';
import { useTheme } from '../../src/theme';

function ChipRow({ children }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingRight: 8 }}
    >
      {children}
    </ScrollView>
  );
}

export default function ExploreScreen() {
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(null);
  const [mood, setMood] = useState(null);

  const debouncedQuery = useDebouncedValue(query.trim(), 300);
  const optionsQuery = usePlaceOptions();

  const filters = useMemo(() => {
    const next = { limit: 20 };
    if (debouncedQuery) next.q = debouncedQuery;
    if (category) next.category = category;
    if (mood) next.mood = mood;
    return next;
  }, [debouncedQuery, category, mood]);

  const placesQuery = usePlaces(filters);
  const options = optionsQuery.data;
  const items = placesQuery.data?.items ?? [];
  const total = placesQuery.data?.total ?? items.length;
  const hasFilters = Boolean(query.trim() || category || mood);

  // New places and newly added photos should show up when you come back here.
  useFocusEffect(
    useCallback(() => {
      placesQuery.refetch();
    }, [placesQuery.refetch]),
  );

  const categoryLabels = Object.fromEntries(
    (options?.categories ?? []).map((item) => [item.key, item.label]),
  );
  const budgetLabels = Object.fromEntries(
    (options?.budgets ?? []).map((item) => [item.key, item.label]),
  );

  function clearFilters() {
    setQuery('');
    setCategory(null);
    setMood(null);
  }

  return (
    <Screen scroll>
      <ScreenHeader
        eyebrow="Explore"
        title="Somewhere new."
        subtitle="Real places around Calicut, added by people who went."
      />

      <View style={{ gap: spacing.md, marginTop: spacing.xl }}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Search places, areas, food…"
        />

        <ChipRow>
          <Chip label="All" selected={!category} onPress={() => setCategory(null)} />
          {(options?.categories ?? []).map((item) => (
            <Chip
              key={item.key}
              label={item.label}
              selected={category === item.key}
              onPress={() => setCategory(category === item.key ? null : item.key)}
            />
          ))}
        </ChipRow>

        <ChipRow>
          <Chip label="Any mood" selected={!mood} onPress={() => setMood(null)} />
          {(options?.moods ?? []).map((item) => (
            <Chip
              key={item.key}
              label={item.label}
              selected={mood === item.key}
              onPress={() => setMood(mood === item.key ? null : item.key)}
            />
          ))}
        </ChipRow>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: spacing.xl,
        }}
      >
        <Text variant="overline" tone="inkMuted">
          {total} {total === 1 ? 'place' : 'places'}
        </Text>
        {hasFilters ? (
          <Pressable accessibilityRole="button" onPress={clearFilters} hitSlop={8}>
            <Text variant="caption" tone="inkMuted">
              Clear filters
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={{ gap: spacing.lg, marginTop: spacing.md }}>
        {placesQuery.isPending ? (
          <View style={{ paddingVertical: spacing.giant, alignItems: 'center' }}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : placesQuery.isError ? (
          <View style={{ gap: spacing.md }}>
            <Banner message={getErrorMessage(placesQuery.error)} />
            <Pressable accessibilityRole="button" onPress={() => placesQuery.refetch()}>
              <Text variant="bodyStrong" tone="inkMuted" align="center">
                Try again
              </Text>
            </Pressable>
          </View>
        ) : items.length === 0 ? (
          <EmptyState
            icon="compass-outline"
            title="Nothing matches yet"
            message={
              hasFilters
                ? 'Try a wider search, or clear the filters to see every place.'
                : 'Calicut places are being added. Check back in a moment.'
            }
            action={
              hasFilters ? (
                <Pressable accessibilityRole="button" onPress={clearFilters}>
                  <Text variant="bodyStrong" tone="inkMuted">
                    Clear filters
                  </Text>
                </Pressable>
              ) : null
            }
          />
        ) : (
          items.map((place) => (
            <PlaceCard
              key={place.id ?? place.slug}
              place={place}
              categoryLabel={categoryLabels[place.category] ?? place.category}
              budgetLabel={budgetLabels[place.budget] ?? place.budget}
              onPress={() => router.push(`/place/${place.slug}`)}
            />
          ))
        )}
      </View>

      {placesQuery.data?.hasMore ? (
        <Text variant="caption" tone="inkMuted" align="center" style={{ marginTop: spacing.lg }}>
          Showing the first {placesQuery.data.limit}. Search to narrow it down.
        </Text>
      ) : null}

      <View style={{ marginTop: spacing.xxl, alignItems: 'center', gap: spacing.sm }}>
        <Text variant="caption" tone="inkMuted">
          Know a place that is missing?
        </Text>
        <Button
          label="Add a place"
          variant="secondary"
          size="sm"
          onPress={() => router.push('/place/new')}
        />
      </View>
    </Screen>
  );
}
