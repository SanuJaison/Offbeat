import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '../../src/auth/AuthContext';
import { Avatar } from '../../src/components/ui/Avatar';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { Screen } from '../../src/components/ui/Screen';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { Section } from '../../src/components/ui/Section';
import { SegmentedControl } from '../../src/components/ui/SegmentedControl';
import { Text } from '../../src/components/ui/Text';
import { APP_VERSION, RANK_LABELS } from '../../src/constants';
import { useTheme } from '../../src/theme';

const THEME_OPTIONS = [
  { label: 'System', value: 'system' },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
];

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { colors, spacing, radius, mode, scheme, setThemeMode } = useTheme();
  const [signingOut, setSigningOut] = useState(false);

  if (!user) return null;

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
        <Avatar uri={user.avatar?.url} name={user.displayName} size={76} />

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
    </Screen>
  );
}
