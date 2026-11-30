import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Button } from '../../src/components/ui/Button';
import { Screen } from '../../src/components/ui/Screen';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { Section } from '../../src/components/ui/Section';
import { Text } from '../../src/components/ui/Text';
import { useTheme } from '../../src/theme';
import { PhaseNotice } from '../../src/components/PhaseNotice';

export default function CreateScreen() {
  const router = useRouter();
  const { colors, spacing, radius } = useTheme();

  return (
    <Screen scroll>
      <ScreenHeader
        eyebrow="Create"
        title="Put it on the map."
        subtitle="Two ways to contribute: introduce a place, or share what happened when you went."
      />

      <View
        style={{
          marginTop: spacing.xxl,
          padding: spacing.xl,
          gap: spacing.md,
          borderRadius: radius.lg,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.accentSoft,
          }}
        >
          <Ionicons name="add-circle-outline" size={24} color={colors.accent} />
        </View>

        <Text variant="title">Add a place</Text>
        <Text tone="inkMuted">
          Introduce a spot the Calicut guide is missing. A name, a pin and at least one photo —
          the view, the food, a boat, whatever makes it worth the trip.
        </Text>

        <Button
          label="Add a place"
          onPress={() => router.push('/place/new')}
          style={{ marginTop: spacing.sm }}
        />

        <Text variant="caption" tone="inkMuted">
          Photos are checked before publishing. Rooms, selfies, screenshots and pets at home
          are rejected; fish, birds, food and boats at the place are welcome.
        </Text>
      </View>

      <Section title="Experiences">
        <PhaseNotice
          phase="Coming with the feed"
          icon="sparkles-outline"
          title="Your visit, not just the place"
          message="Once the social feed lands, you will be able to attach photos, a rating and your honest recommendation to any place."
          points={[
            'A visit is tied to a canonical place, so reviews never split across duplicates.',
            'Photos from the visit reuse the same screening rules.',
            'Reputation grows from helpful, verified experiences.',
          ]}
        />
      </Section>
    </Screen>
  );
}
