import { useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useQueryClient } from '@tanstack/react-query';

import { getErrorMessage, getFieldErrors } from '../../src/api/errors';
import { createPlace } from '../../src/api/places.api';
import { useAuth } from '../../src/auth/AuthContext';
import { LoadingScreen } from '../../src/components/LoadingScreen';
import { PhotoPicker } from '../../src/components/places/PhotoPicker';
import { BackHeader } from '../../src/components/ui/BackHeader';
import { Badge } from '../../src/components/ui/Badge';
import { Banner } from '../../src/components/ui/Banner';
import { Button } from '../../src/components/ui/Button';
import { Chip } from '../../src/components/ui/Chip';
import { Screen } from '../../src/components/ui/Screen';
import { Text } from '../../src/components/ui/Text';
import { TextField } from '../../src/components/ui/TextField';
import { MAX_PLACE_MOODS, MAX_PLACE_PHOTOS } from '../../src/constants';
import { usePlaceOptions } from '../../src/hooks/usePlaces';
import { useTheme } from '../../src/theme';

const DESCRIPTION_LIMIT = 600;

function Section({ title, hint, children }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="heading">{title}</Text>
      {hint ? (
        <Text variant="caption" tone="inkMuted">
          {hint}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

function ChipGroup({ options, value, onChange, allowNone = false, noneLabel = 'No preference' }) {
  const { spacing } = useTheme();

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {allowNone ? (
        <Chip label={noneLabel} selected={!value} onPress={() => onChange(null)} />
      ) : null}
      {options.map((option) => (
        <Chip
          key={option.key}
          label={option.label}
          selected={value === option.key}
          onPress={() => onChange(option.key)}
        />
      ))}
    </View>
  );
}

export default function NewPlaceScreen() {
  const { status, user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing, radius } = useTheme();
  const optionsQuery = usePlaceOptions();

  const [photos, setPhotos] = useState([]);
  const [values, setValues] = useState({
    name: '',
    description: '',
    category: null,
    budget: 'free',
    environment: 'outdoor',
    area: '',
    city: '',
    address: '',
  });
  const [moods, setMoods] = useState([]);
  const [coords, setCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [existingPlace, setExistingPlace] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === 'loading') return <LoadingScreen />;
  if (status !== 'signedIn' || !user) return <Redirect href="/sign-in" />;

  const options = optionsQuery.data;

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    if (field === 'name' || field === 'category') {
      setExistingPlace(null);
      setFormError('');
    }
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function toggleMood(key) {
    setMoods((current) => {
      if (current.includes(key)) return current.filter((item) => item !== key);
      if (current.length >= MAX_PLACE_MOODS) return current;
      return [...current, key];
    });
  }

  async function pickPhotos() {
    setFormError('');
    setErrors((current) => ({ ...current, photos: undefined }));

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setFormError('Allow photo access to add pictures of the place.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PLACE_PHOTOS - photos.length,
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.length) {
      setPhotos((current) => [...current, ...result.assets].slice(0, MAX_PLACE_PHOTOS));
    }
  }

  async function fillAddress(next) {
    try {
      const [address] = await Location.reverseGeocodeAsync(next);
      if (!address) return;
      setValues((current) => ({
        ...current,
        city: current.city || address.city || address.subregion || address.region || '',
        area: current.area || address.district || address.subregion || address.name || '',
        address: current.address || [address.name, address.street].filter(Boolean).join(', '),
      }));
    } catch {
      // Coordinates are enough to publish; the person can type the area by hand.
    }
  }

  async function useCurrentLocation() {
    setLocating(true);
    setLocationError('');
    setErrors((current) => ({ ...current, location: undefined }));

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocationError('Location permission is needed to pin the place.');
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      setCoords(next);
      await fillAddress(next);
    } catch {
      setLocationError('Could not get your location. Move somewhere with a clearer signal and try again.');
    } finally {
      setLocating(false);
    }
  }

  async function findByName() {
    const query = [values.name.trim(), values.city.trim()].filter(Boolean).join(', ');

    if (query.length < 3) {
      setLocationError('Type the place name first, then find it.');
      return;
    }

    setLocating(true);
    setLocationError('');
    setErrors((current) => ({ ...current, location: undefined }));

    try {
      const results = await Location.geocodeAsync(query);
      if (!results.length) {
        setLocationError('We could not find that name. Try your current location, or add a nearby landmark to the name.');
        return;
      }

      const next = { latitude: results[0].latitude, longitude: results[0].longitude };
      setCoords(next);
      await fillAddress(next);
    } catch {
      setLocationError('Could not look that place up. Check your connection and try again.');
    } finally {
      setLocating(false);
    }
  }

  function validate() {
    const next = {};

    if (values.name.trim().length < 2) next.name = 'Give the place a name';
    if (!values.category) next.category = 'Choose a category';
    if (!coords) next.location = 'Use your current location to pin this place';
    if (!values.city.trim()) next.city = 'City is required';
    if (photos.length === 0) next.photos = 'Add at least one photo of the place';

    return next;
  }

  async function handleSubmit() {
    const next = validate();
    setErrors(next);
    setFormError('');
    setExistingPlace(null);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('name', values.name.trim());
      form.append('description', values.description.trim());
      form.append('category', values.category);
      form.append('moods', JSON.stringify(moods));
      form.append('budget', values.budget);
      form.append('environment', values.environment);
      form.append('area', values.area.trim());
      form.append('city', values.city.trim());
      form.append('address', values.address.trim());
      form.append('lat', String(coords.latitude));
      form.append('lng', String(coords.longitude));

      photos.forEach((asset, index) => {
        form.append('photos', {
          uri: asset.uri,
          name: asset.fileName || `place-${index + 1}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        });
      });

      const place = await createPlace(form);
      queryClient.invalidateQueries({ queryKey: ['places'] });
      queryClient.setQueryData(['place', place.slug], place);
      router.replace(`/place/${place.slug}`);
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      const message = fieldErrors.photos || getErrorMessage(error);
      setErrors(fieldErrors);
      setFormError(message);
      setExistingPlace(error?.response?.data?.meta?.existingPlace ?? null);

      if (error?.response?.status === 422) {
        Alert.alert(
          error?.response?.data?.code === 'category_mismatch'
            ? 'Photo and category do not match'
            : 'That photo cannot be used',
          message,
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scroll>
      <BackHeader title="Add a place" />

      <Text variant="display" style={{ marginTop: spacing.xl }}>
        Put it on the map.
      </Text>
      <Text tone="inkMuted" style={{ marginTop: spacing.sm }}>
        A name, a pin and at least one photo. Photos are checked before the place goes live.
      </Text>

      <View style={{ marginTop: spacing.lg }}>
        <Banner message={formError} />
      </View>

      {existingPlace ? (
        <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
          <Text variant="caption" tone="inkMuted">
            “{existingPlace.name}” is already on Offbeat. Open it and add your photos there
            instead.
          </Text>
          <Button
            label={`Open ${existingPlace.name}`}
            variant="secondary"
            size="sm"
            onPress={() => router.replace(`/place/${existingPlace.slug}`)}
            style={{ alignSelf: 'flex-start' }}
          />
        </View>
      ) : null}

      <View style={{ gap: spacing.xxl, marginTop: spacing.xxl }}>
        <Section
          title="Photos"
          hint="Show the place or what you did there: the entrance, the view, food, boats, birds. Rooms, selfies, screenshots and pets at home are rejected."
        >
          <PhotoPicker
            photos={photos}
            max={MAX_PLACE_PHOTOS}
            onAdd={pickPhotos}
            onRemove={(index) => setPhotos((current) => current.filter((_, i) => i !== index))}
            error={errors.photos}
            disabled={submitting}
          />
          <Text variant="caption" tone="inkFaint">
            {photos.length}/{MAX_PLACE_PHOTOS} photos
          </Text>
        </Section>

        <TextField
          label="Place name"
          value={values.name}
          onChangeText={(value) => update('name', value)}
          placeholder="Kozhikode Beach, Paragon, a viewpoint…"
          maxLength={80}
          error={errors.name}
        />

        <View style={{ gap: spacing.xs + 2 }}>
          <TextField
            label="What should people know?"
            value={values.description}
            onChangeText={(value) => update('description', value)}
            placeholder="What makes this place worth the trip?"
            multiline
            maxLength={DESCRIPTION_LIMIT}
            error={errors.description}
          />
          <Text variant="caption" tone="inkMuted" align="right">
            {values.description.length}/{DESCRIPTION_LIMIT}
          </Text>
        </View>

        <Section
          title="Category"
          hint="Pick the closest one. It must match the photos — a beach photo cannot be filed as a cafe."
        >
          {optionsQuery.isPending ? (
            <ActivityIndicator color={colors.accent} style={{ alignSelf: 'flex-start' }} />
          ) : optionsQuery.isError ? (
            <View style={{ gap: spacing.sm }}>
              <Text variant="caption" tone="inkMuted">
                Could not load categories.
              </Text>
              <Button
                label="Try again"
                variant="ghost"
                size="sm"
                onPress={() => optionsQuery.refetch()}
                style={{ alignSelf: 'flex-start' }}
              />
            </View>
          ) : (
            <ChipGroup
              options={options?.categories ?? []}
              value={values.category}
              onChange={(next) => update('category', next)}
            />
          )}
          {errors.category ? (
            <Text variant="caption" style={{ color: colors.danger }}>
              {errors.category}
            </Text>
          ) : null}
        </Section>

        <Section title="Moods" hint={`Choose up to ${MAX_PLACE_MOODS}. ${moods.length}/${MAX_PLACE_MOODS} selected.`}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {(options?.moods ?? []).map((mood) => {
              const selected = moods.includes(mood.key);
              return (
                <Chip
                  key={mood.key}
                  label={mood.label}
                  selected={selected}
                  disabled={!selected && moods.length >= MAX_PLACE_MOODS}
                  onPress={() => toggleMood(mood.key)}
                />
              );
            })}
          </View>
        </Section>

        <Section title="Budget">
          <ChipGroup
            options={options?.budgets ?? []}
            value={values.budget}
            onChange={(next) => update('budget', next ?? 'free')}
          />
        </Section>

        <Section title="Indoor or outdoor">
          <ChipGroup
            options={options?.environments ?? []}
            value={values.environment}
            onChange={(next) => update('environment', next ?? 'outdoor')}
          />
        </Section>

        <Section
          title="Location"
          hint="Standing there? Use your location. Adding somewhere from earlier? Type the city, then find it by name."
        >
          <TextField
            label="City"
            value={values.city}
            onChangeText={(value) => update('city', value)}
            placeholder="Kozhikode"
            error={errors.city}
          />

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Button
              label={coords ? 'Update my location' : 'Use my current location'}
              variant="secondary"
              size="sm"
              loading={locating}
              onPress={useCurrentLocation}
              icon={<Ionicons name="locate-outline" size={18} color={colors.ink} />}
            />
            <Button
              label="Find it by name"
              variant="ghost"
              size="sm"
              disabled={locating}
              onPress={findByName}
              icon={<Ionicons name="search-outline" size={18} color={colors.ink} />}
            />
          </View>

          {coords ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                padding: spacing.md,
                borderRadius: radius.md,
                backgroundColor: colors.trustSoft,
              }}
            >
              <Ionicons name="checkmark-circle" size={18} color={colors.trust} />
              <Text variant="caption" style={{ color: colors.trust, flex: 1 }}>
                Pinned at {coords.latitude.toFixed(4)}, {coords.longitude.toFixed(4)}
              </Text>
              <Badge label="Pinned" tone="trust" />
            </View>
          ) : null}

          {locationError ? (
            <Text variant="caption" style={{ color: colors.danger }}>
              {locationError}
            </Text>
          ) : null}
          {errors.location ? (
            <Text variant="caption" style={{ color: colors.danger }}>
              {errors.location}
            </Text>
          ) : null}

          {coords ? (
            <View style={{ gap: spacing.md }}>
              <TextField
                label="Area"
                value={values.area}
                onChangeText={(value) => update('area', value)}
                placeholder="Beach Road, Kuttichira…"
              />
              <TextField
                label="Address (optional)"
                value={values.address}
                onChangeText={(value) => update('address', value)}
                placeholder="Landmark or street"
              />
            </View>
          ) : null}
        </Section>
      </View>

      <Button
        label={submitting ? 'Checking photos…' : 'Publish place'}
        onPress={handleSubmit}
        loading={submitting}
        style={{ marginTop: spacing.xxxl }}
      />

      <Text variant="caption" tone="inkMuted" align="center" style={{ marginTop: spacing.md }}>
        Only add places you have actually been to.
      </Text>
    </Screen>
  );
}
