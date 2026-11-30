import { PhaseNotice } from '../../src/components/PhaseNotice';
import { Screen } from '../../src/components/ui/Screen';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';

export default function MessagesScreen() {
  return (
    <Screen scroll>
      <ScreenHeader
        eyebrow="Messages"
        title="Plan it together."
        subtitle="Ask the person who posted the spot what it was really like."
      />

      <PhaseNotice
        phase="Arriving in Phase 5"
        icon="chatbubbles-outline"
        title="Conversations come later"
        message="Messaging arrives once the social layer is stable, with real-time delivery and shared place cards."
        points={[
          'One-to-one conversations with read state.',
          'Share a post or a place inside a conversation.',
          'Notifications you can actually control.',
        ]}
      />
    </Screen>
  );
}
