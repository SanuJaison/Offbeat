import { PhaseNotice } from '../../src/components/PhaseNotice';
import { Screen } from '../../src/components/ui/Screen';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';

export default function DiscoverScreen() {
  return (
    <Screen scroll>
      <ScreenHeader
        eyebrow="Discover"
        title="Find your somewhere."
        subtitle="Real places, through the eyes of people who went."
      />

      <PhaseNotice
        phase="Arriving in Phase 3"
        icon="sparkles-outline"
        title="The feed is being built"
        message="Discover combines three sources so one algorithm never decides everything for you."
        points={[
          'Following — new experiences from people you follow.',
          'Recommended — spots that match your moods and interests.',
          'Trending — places the community is actually visiting this week.',
        ]}
      />
    </Screen>
  );
}
