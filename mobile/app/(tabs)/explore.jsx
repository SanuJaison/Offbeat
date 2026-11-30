import { PhaseNotice } from '../../src/components/PhaseNotice';
import { Screen } from '../../src/components/ui/Screen';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';

export default function ExploreScreen() {
  return (
    <Screen scroll>
      <ScreenHeader
        eyebrow="Explore"
        title="Somewhere new."
        subtitle="Search by place, mood, budget or how far you're willing to go."
      />

      <PhaseNotice
        phase="Arriving in Phase 2"
        icon="map-outline"
        title="Places land here next"
        message="The discovery engine is the foundation of Offbeat, so it gets built before the social layer."
        points={[
          'Canonical place pages, so one cafe stays one cafe.',
          'Filters for mood, budget, category and indoor or outdoor.',
          'Nearby search from your current location, with your permission.',
          'A map view, for when you want to see the shape of a neighbourhood.',
        ]}
      />
    </Screen>
  );
}
