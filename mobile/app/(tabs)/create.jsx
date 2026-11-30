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
        phase="Arriving in Phase 2 and 3"
        icon="camera-outline"
        title="Posting opens with places"
        message="A spot needs a name, a location, a category and at least one photo. An experience needs a place to attach to."
        points={[
          'Spot post — introduce a place the community has not documented.',
          'Experience post — your visit, your photos, your recommendation.',
          'Duplicate checks so the same place does not become ten places.',
        ]}
      />
    </Screen>
  );
}
