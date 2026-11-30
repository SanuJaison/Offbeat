import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';

import { getErrorMessage, getFieldErrors } from '../../src/api/errors';
import { resolveMediaUrl } from '../../src/api/media';
import { addPlacePhotos } from '../../src/api/places.api';
import { useAuth } from '../../src/auth/AuthContext';
import { PlaceCover } from '../../src/components/places/PlaceCover';
import { BackHeader } from '../../src/components/ui/BackHeader';
import { Badge } from '../../src/components/ui/Badge';
import { Banner } from '../../src/components/ui/Banner';
import { Button } from '../../src/components/ui/Button';
import { Chip } from '../../src/components/ui/Chip';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { ImageViewer } from '../../src/components/ui/ImageViewer';
import { Screen } from '../../src/components/ui/Screen';
import { Text } from '../../src/components/ui/Text';
import { MAX_PLACE_PHOTOS } from '../../src/constants';
import { usePlace, usePlaceOptions } from '../../src/hooks/usePlaces';
import { useTheme } from '../../src/theme';

function humanize(key = '') {
  const text = key.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function PlaceDetailScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status } = useAuth();
  const { colors, spacing, radius, moodByKey } = useTheme();

  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const placeQuery = usePlace(slug);
  const optionsQuery = usePlaceOptions();
  const place = placeQuery.data;
  const [viewerUri, setViewerUri] = useState(null);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [photoError, setPhotoError] = useState('');

  const photoUris = (place?.photos ?? [])
    .map((photo) => resolveMediaUrl(photo.url))
    .filter(Boolean);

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

  async function addPhotos() {
    if (!place) return;

    const remaining = MAX_PLACE_PHOTOS - (place.photos?.length ?? 0);
    if (remaining <= 0) return;

    setPhotoError('');

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setPhotoError('Allow photo access to add pictures of the place.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.length) return;

    setAddingPhotos(true);
    try {
      const updated = await addPlacePhotos(place.slug, result.assets);
      queryClient.setQueryData(['place', place.slug], updated);
      queryClient.invalidateQueries({ queryKey: ['places'] });
    } catch (error) {
      setPhotoError(getFieldErrors(error).photos || getErrorMessage(error));
    } finally {
      setAddingPhotos(false);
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

      <Pressable
        disabled={photoUris.length === 0}
        onPress={() => setViewerUri(photoUris[0])}
        accessibilityRole={photoUris.length > 0 ? 'imagebutton' : undefined}
        accessibilityLabel={photoUris.length > 0 ? 'View place photo' : undefined}
        style={{ marginTop: spacing.lg, borderRadius: radius.lg, overflow: 'hidden' }}
      >
        <PlaceCover place={place} height={230} />
      </Pressable>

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

      {photoUris.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.sm, paddingTop: spacing.md, paddingRight: spacing.sm }}
        >
          {photoUris.slice(1).map((uri, index) => (
            <Pressable
              key={uri}
              onPress={() => setViewerUri(uri)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`View photo ${index + 2}`}
            >
              <Image
                source={{ uri }}
                style={{ width: 84, height: 84, borderRadius: radius.md }}
                contentFit="cover"
                transition={120}
              />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {status === 'signedIn' && (place.photos?.length ?? 0) < MAX_PLACE_PHOTOS ? (
        <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
          <Button
            label={place.photos?.length ? 'Add a photo' : 'Add the first photo'}
            variant="secondary"
            size="sm"
            loading={addingPhotos}
            onPress={addPhotos}
            style={{ alignSelf: 'flex-start' }}
          />
          <Text variant="caption" tone="inkFaint">
            The place itself, food, boats, birds or wildlife — all welcome.
          </Text>
          {photoError ? <Banner message={photoError} /> : null}
        </View>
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

      <ImageViewer
        visible={Boolean(viewerUri)}
        uri={viewerUri}
        onClose={() => setViewerUri(null)}
        accessibilityLabel="Place photo"
      />
    </Screen>
  );
}
