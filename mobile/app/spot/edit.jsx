import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, EmptyState, Header, Notice, Screen } from '../../src/components/ui';
import SpotForm from '../../src/components/spots/SpotForm';
import { getSpot } from '../../src/lib/spots';
import { useSession } from '../../src/session/SessionProvider';
import { useTheme } from '../../src/theme';

export default function EditSpot() {
  const { id } = useLocalSearchParams();
  const spotId = Array.isArray(id) ? id[0] : id;
  const { colors: c } = useTheme();
  const { user } = useSession();
  const scroll = useRef(null);
  const [spot, setSpot] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { let active = true; setError(''); setSpot(null); if (!spotId) { setError('Choose a place to edit.'); return; } getSpot(spotId).then((data) => { if (active) setSpot(data.spot); }).catch((err) => { if (active) setError(err.message); }); return () => { active = false; }; }, [spotId, attempt]);
  const back = () => router.canGoBack() ? router.back() : router.replace(spotId ? `/spot/${spotId}` : '/explore');
  return <Screen keyboard scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 }}><ScrollView ref={scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingTop: 12, gap: 24 }}><Header title="Edit your discovery" onBack={back} /><Notice message={error} onRetry={() => setAttempt((value) => value + 1)} />{!spot && !error && <ActivityIndicator color={c.green} />}{spot && (spot.createdBy?.id === user?.id ? <SpotForm key={spot.id} initialSpot={spot} onCancel={back} onStepChange={() => scroll.current?.scrollTo({ y: 0, animated: true })} onSaved={() => router.dismissTo(`/spot/${spot.id}`)} /> : <EmptyState icon="lock" title="This discovery belongs to someone else." description="Only the original contributor can edit this place." action={<Button title="Back to the place" onPress={back} />} />)}</ScrollView></Screen>;
}
