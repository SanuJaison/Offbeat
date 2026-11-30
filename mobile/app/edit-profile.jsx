import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

import { getErrorMessage, getFieldErrors } from '../src/api/errors';
import { resolveMediaUrl } from '../src/api/media';
import { updateProfile, uploadAvatar } from '../src/api/users.api';
import { useAuth } from '../src/auth/AuthContext';
import { LoadingScreen } from '../src/components/LoadingScreen';
import { Avatar } from '../src/components/ui/Avatar';
import { Banner } from '../src/components/ui/Banner';
import { Button } from '../src/components/ui/Button';
import { Chip } from '../src/components/ui/Chip';
import { Screen } from '../src/components/ui/Screen';
import { Text } from '../src/components/ui/Text';
import { TextField } from '../src/components/ui/TextField';
import { useInterests } from '../src/hooks/useInterests';
import { useTheme } from '../src/theme';
import { MAX_BIO_LENGTH, MAX_INTERESTS } from '../src/constants';

export default function EditProfileScreen() {
  const { user, status, updateUser } = useAuth();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const interestsQuery = useInterests();

  const [values, setValues] = useState(() => ({
    displayName: user?.displayName ?? '',
    bio: user?.bio ?? '',
  }));
  const [selected, setSelected] = useState(() => user?.interests ?? []);
  const [pendingAvatar, setPendingAvatar] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  if (status === 'loading') return <LoadingScreen />;
  if (status !== 'signedIn' || !user) return <Redirect href="/sign-in" />;

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function toggleInterest(key) {
    setSelected((current) => {
      if (current.includes(key)) return current.filter((item) => item !== key);
      if (current.length >= MAX_INTERESTS) return current;
      return [...current, key];
    });
  }

  async function pickAvatar() {
    setFormError('');
    if (errors.avatar) setErrors((current) => ({ ...current, avatar: undefined }));

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setFormError('Allow photo access to choose a profile picture.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]) {
      setPendingAvatar(result.assets[0]);
    }
  }

  async function handleSave() {
    const nextErrors = {};
    const displayName = values.displayName.trim();
    const bio = values.bio.trim();

    if (!displayName) nextErrors.displayName = 'Display name is required';
    else if (displayName.length > 40) nextErrors.displayName = 'Use at most 40 characters';

    if (bio.length > MAX_BIO_LENGTH) nextErrors.bio = `Use at most ${MAX_BIO_LENGTH} characters`;

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      if (pendingAvatar) {
        // The avatar lands first so a failed text save cannot discard the photo.
        const withAvatar = await uploadAvatar(pendingAvatar);
        updateUser(withAvatar);
        setPendingAvatar(null);
      }

      const saved = await updateProfile({ displayName, bio, interests: selected });
      updateUser(saved);
      router.back();
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      setErrors(fieldErrors);
      // Avatar errors have no field of their own in this form, so they lead the banner.
      setFormError(fieldErrors.avatar || getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const previewUri = pendingAvatar?.uri ? pendingAvatar.uri : resolveMediaUrl(user.avatar?.url);
  const catalog = interestsQuery.data ?? [];

  return (
    <Screen scroll>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          marginTop: spacing.sm,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          onPress={() => router.back()}
          style={{
            width: 44,
            height: 44,
            marginLeft: -spacing.sm,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="chevron-back" size={26} color={colors.ink} />
        </Pressable>
        <Text variant="title">Edit profile</Text>
      </View>

      <View style={{ alignItems: 'center', marginTop: spacing.xl, gap: spacing.md }}>
        <Avatar uri={previewUri} name={user.displayName} size={104} />
        <Button
          label={pendingAvatar ? 'Choose a different photo' : 'Change photo'}
          variant="secondary"
          size="sm"
          onPress={pickAvatar}
          disabled={saving}
        />
        <Text variant="caption" tone="inkMuted" align="center">
          JPEG, PNG or WebP, up to 5 MB. Photos are cropped to a square.
        </Text>
        {errors.avatar ? (
          <Text variant="caption" style={{ color: colors.danger }} align="center">
            {errors.avatar}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: spacing.lg, marginTop: spacing.xxl }}>
        <Banner message={formError} />

        <TextField
          label="Display name"
          value={values.displayName}
          onChangeText={(value) => update('displayName', value)}
          placeholder="How people will see you"
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="next"
          maxLength={40}
          error={errors.displayName}
        />

        <View style={{ gap: spacing.xs + 2 }}>
          <TextField
            label="Bio"
            value={values.bio}
            onChangeText={(value) => update('bio', value)}
            placeholder="What do you look for in a place?"
            multiline
            maxLength={MAX_BIO_LENGTH}
            error={errors.bio}
          />
          <Text
            variant="caption"
            tone={values.bio.length > MAX_BIO_LENGTH ? 'danger' : 'inkMuted'}
            align="right"
          >
            {values.bio.length}/{MAX_BIO_LENGTH}
          </Text>
        </View>
      </View>

      <View style={{ marginTop: spacing.xxl }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            marginBottom: spacing.sm,
          }}
        >
          <Text variant="heading">Interests</Text>
          <Text variant="caption" tone="inkMuted">
            {selected.length}/{MAX_INTERESTS}
          </Text>
        </View>
        <Text variant="caption" tone="inkMuted" style={{ marginBottom: spacing.md }}>
          Pick a few. They help Offbeat suggest places that fit you.
        </Text>

        {interestsQuery.isPending ? (
          <Text variant="caption" tone="inkMuted">
            Loading interests…
          </Text>
        ) : interestsQuery.isError ? (
          <View style={{ gap: spacing.sm }}>
            <Text variant="caption" tone="inkMuted">
              Could not load the interest list.
            </Text>
            <Button
              label="Try again"
              variant="ghost"
              size="sm"
              onPress={() => interestsQuery.refetch()}
              style={{ alignSelf: 'flex-start' }}
            />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {catalog.map((interest) => {
              const isSelected = selected.includes(interest.key);
              return (
                <Chip
                  key={interest.key}
                  label={interest.label}
                  selected={isSelected}
                  disabled={!isSelected && selected.length >= MAX_INTERESTS}
                  onPress={() => toggleInterest(interest.key)}
                />
              );
            })}
          </View>
        )}

        {selected.length >= MAX_INTERESTS ? (
          <Text variant="caption" tone="inkMuted" style={{ marginTop: spacing.sm }}>
            That is the maximum. Remove one to add another.
          </Text>
        ) : null}
      </View>

      <Button
        label="Save changes"
        onPress={handleSave}
        loading={saving}
        style={{ marginTop: spacing.xxxl }}
      />

      <Text variant="caption" tone="inkMuted" align="center" style={{ marginTop: spacing.md }}>
        Your username, @{user.username}, stays the same.
      </Text>
    </Screen>
  );
}
