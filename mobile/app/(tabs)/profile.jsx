import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { resolveMediaUrl } from '../../src/api/media';
import { useAuth } from '../../src/auth/AuthContext';
import { Avatar } from '../../src/components/ui/Avatar';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Chip } from '../../src/components/ui/Chip';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { ImageViewer } from '../../src/components/ui/ImageViewer';
import { Screen } from '../../src/components/ui/Screen';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { Section } from '../../src/components/ui/Section';
import { SegmentedControl } from '../../src/components/ui/SegmentedControl';
import { Text } from '../../src/components/ui/Text';
import { APP_VERSION, RANK_LABELS } from '../../src/constants';
import { labelForInterest, useInterests } from '../../src/hooks/useInterests';
import { useTheme } from '../../src/theme';

const THEME_OPTIONS = [
  { label: 'System', value: 'system' },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
];

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const { colors, spacing, radius, mode, scheme, setThemeMode } = useTheme();
  const { data: interests } = useInterests();
  const [signingOut, setSigningOut] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);

  if (!user) return null;

  const avatarUri = resolveMediaUrl(user.avatar?.url);

  const stats = [
    { label: 'Reputation', value: user.reputationScore ?? 0 },
    { label: 'Followers', value: user.followerCount ?? 0 },
    { label: 'Following', value: user.followingCount ?? 0 },
  ];

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Screen scroll>
      <ScreenHeader eyebrow="Profile" title="Your corner." />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.lg,
          marginTop: spacing.xxl,
        }}
      >
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={avatarUri ? 'View profile photo' : 'Profile photo'}
          disabled={!avatarUri}
          onPress={() => setPhotoOpen(true)}
        >
          <Avatar uri={avatarUri} name={user.displayName} size={76} />
        </Pressable>

        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="title" numberOfLines={1}>
            {user.displayName}
          </Text>
          <Text variant="caption" tone="inkMuted">
            @{user.username}
          </Text>
          <View style={{ marginTop: 2 }}>
            <Badge label={RANK_LABELS[user.rank] ?? user.rank} />
          </View>
        </View>
      </View>

      <Text tone={user.bio ? 'ink' : 'inkMuted'} style={{ marginTop: spacing.lg }}>
        {user.bio || 'No bio yet. Tell people what you look for in a place.'}
      </Text>

      {user.interests?.length > 0 ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: spacing.sm,
            marginTop: spacing.md,
          }}
        >
          {user.interests.map((key) => (
            <Chip key={key} label={labelForInterest(key, interests)} readOnly />
          ))}
        </View>
      ) : null}

      <Button
        label="Edit profile"
        variant="secondary"
        size="sm"
        onPress={() => router.push('/edit-profile')}
        style={{ alignSelf: 'flex-start', marginTop: spacing.lg }}
      />

      <View
        style={{
          flexDirection: 'row',
          marginTop: spacing.xl,
          paddingVertical: spacing.lg,
          borderRadius: radius.lg,
          backgroundColor: colors.surface,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
        }}
      >
        {stats.map((stat, index) => (
          <View
            key={stat.label}
            style={{
              flex: 1,
              alignItems: 'center',
              borderLeftWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
              borderLeftColor: colors.border,
            }}
          >
            <Text variant="number">{stat.value}</Text>
            <Text variant="caption" tone="inkMuted">
              {stat.label}
            </Text>
          </View>
        ))}
      </View>

      <Section title="Appearance">
        <SegmentedControl options={THEME_OPTIONS} value={mode} onChange={setThemeMode} />
        <Text variant="caption" tone="inkMuted" style={{ marginTop: spacing.sm }}>
          {mode === 'system'
            ? `Following your device, currently ${scheme}.`
            : `Always ${scheme}, even if your device changes.`}
        </Text>
      </Section>

      <Section title="Achievements">
        <EmptyState
          compact
          icon="ribbon-outline"
          title="No badges yet"
          message="Badges arrive as you contribute spots and honest experiences."
        />
      </Section>

      <Section title="Your contributions">
        <EmptyState
          compact
          icon="images-outline"
          title="Nothing shared yet"
          message="Spots and experiences you publish will live here."
        />
      </Section>

      <Button
        label="Sign out"
        variant="secondary"
        onPress={handleSignOut}
        loading={signingOut}
        style={{ marginTop: spacing.xxxl }}
      />

      <Text variant="caption" tone="inkFaint" align="center" style={{ marginTop: spacing.lg }}>
        Offbeat {APP_VERSION}
      </Text>

      <ImageViewer
        visible={photoOpen}
        uri={avatarUri}
        onClose={() => setPhotoOpen(false)}
        accessibilityLabel="Profile photo"
      />
    </Screen>
  );
}
