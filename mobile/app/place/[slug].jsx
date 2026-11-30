import { ActivityIndicator, Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { getErrorMessage } from '../../src/api/errors';
import { PlaceCover } from '../../src/components/places/PlaceCover';
import { BackHeader } from '../../src/components/ui/BackHeader';
import { Badge } from '../../src/components/ui/Badge';
import { Banner } from '../../src/components/ui/Banner';
import { Button } from '../../src/components/ui/Button';
import { Chip } from '../../src/components/ui/Chip';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { Screen } from '../../src/components/ui/Screen';
import { Text } from '../../src/components/ui/Text';
import { usePlace, usePlaceOptions } from '../../src/hooks/usePlaces';
import { useTheme } from '../../src/theme';

function humanize(key = '') {
  const text = key.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function PlaceDetailScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const { colors, spacing, radius, moodByKey } = useTheme();

  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const placeQuery = usePlace(slug);
  const optionsQuery = usePlaceOptions();
  const place = placeQuery.data;

  const categoryLabel =
    optionsQuery.data?.categories?.find((item) => item.key === place?.category)?.label ??
    humanize(place?.category);
  const budgetLabel =
    optionsQuery.data?.budgets?.find((item) => item.key === place?.budget)?.label ??
    humanize(place?.budget);
  const environmentLabel =
    optionsQuery.data?.environments?.find((item) => item.key === place?.environment)?.label ??
    humanize(place?.environment);

  const [lng, lat] = place?.location?.coordinates ?? [];
  const hasCoordinates = Number.isFinite(lat) && Number.isFinite(lng);

  async function openMaps() {
    if (!hasCoordinates) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    try {
      await Linking.openURL(url);
    } catch {
      // No maps handler on this device; the address is still on screen.
    }
  }

  if (placeQuery.isPending) {
    return (
      <Screen>
        <BackHeader title="Place" />
        <View style={{ paddingVertical: spacing.giant, alignItems: 'center' }}>
          <ActivityIndicator color={colors.accent} />
        </View>
      </Screen>
    );
  }

  if (placeQuery.isError || !place) {
    return (
      <Screen>
        <BackHeader title="Place" />
        <View style={{ marginTop: spacing.xxl, gap: spacing.md }}>
          <Banner message={getErrorMessage(placeQuery.error)} />
          <EmptyState
            icon="compass-outline"
            title="We couldn't open that place"
            message="It may have been removed, or the link is out of date."
            action={
              <Button
                label="Try again"
                variant="secondary"
                size="sm"
                onPress={() => (placeQuery.isError ? placeQuery.refetch() : router.back())}
              />
            }
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <BackHeader title={place.area || 'Place'} />

      <View style={{ marginTop: spacing.lg, borderRadius: radius.lg, overflow: 'hidden' }}>
        <PlaceCover place={place} height={230} />
      </View>

      <Text variant="overline" tone="inkMuted" style={{ marginTop: spacing.xl }}>
        {[categoryLabel, place.city].filter(Boolean).join(' · ')}
      </Text>

      <Text variant="display" style={{ marginTop: 4 }}>
        {place.name}
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md }}>
        <Badge label={budgetLabel} tone="neutral" />
        <Badge label={environmentLabel} tone="neutral" />
        {place.source === 'seed' ? <Badge label="Offbeat pick" tone="trust" /> : null}
      </View>

      {place.description ? (
        <Text style={{ marginTop: spacing.xl }}>{place.description}</Text>
      ) : null}

      {place.moods?.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xl }}>
          {place.moods.map((key) => (
            <Chip key={key} label={moodByKey[key]?.label ?? humanize(key)} readOnly />
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xxl }}>
        <Ionicons name="location-outline" size={20} color={colors.inkMuted} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="caption" tone="inkMuted">
            Where
          </Text>
          <Text>{place.address || [place.area, place.city].filter(Boolean).join(', ')}</Text>
        </View>
      </View>

      {hasCoordinates ? (
        <Button
          label="Open in Maps"
          variant="secondary"
          onPress={openMaps}
          icon={<Ionicons name="navigate-outline" size={18} color={colors.ink} />}
          style={{ marginTop: spacing.xl }}
        />
      ) : null}

      {place.createdBy?.username ? (
        <Text variant="caption" tone="inkMuted" align="center" style={{ marginTop: spacing.lg }}>
          Added by @{place.createdBy.username}
        </Text>
      ) : (
        <Text variant="caption" tone="inkFaint" align="center" style={{ marginTop: spacing.lg }}>
          Part of the Offbeat Calicut guide.
        </Text>
      )}
    </Screen>
  );
}
