import { PhaseNotice } from '../../src/components/PhaseNotice';
import { Screen } from '../../src/components/ui/Screen';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';

export default function CreateScreen() {
  return (
    <Screen scroll>
      <ScreenHeader
        eyebrow="Create"
        title="Put it on the map."
        subtitle="Two ways to contribute: introduce a place, or share what happened when you went."
      />

      <PhaseNotice
        phase="Arriving next"
        icon="camera-outline"
        title="Spot posting is next"
        message="The Calicut guide is live in Explore. Next, you will be able to add a place the guide is missing."
        points={[
          'Spot post — a name, a location, a category and at least one photo.',
          'Duplicate checks so the same place does not become ten places.',
          'Experience posts come with the social feed in Phase 3.',
        ]}
      />
    </Screen>
  );
}
