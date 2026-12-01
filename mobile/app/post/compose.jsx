import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Header, Notice, Screen } from '../../src/components/ui';
import PostComposer from '../../src/components/posts/PostComposer';
import { getSpot } from '../../src/lib/spots';
import { getPost } from '../../src/lib/posts';
import { useTheme } from '../../src/theme';

export default function ComposePost() {
  const params = useLocalSearchParams();
  const spotId = Array.isArray(params.spotId) ? params.spotId[0] : params.spotId;
  const originalId = Array.isArray(params.originalPostId) ? params.originalPostId[0] : params.originalPostId;
  const visitId = Array.isArray(params.visitId) ? params.visitId[0] : params.visitId;
  const visitDate = (Array.isArray(params.visitDate) ? params.visitDate[0] : params.visitDate)?.slice(0, 10);
  const type = ['spot', 'experience', 'recommendation', 'visit'].includes(params.type) ? params.type : 'experience';
  const { colors: c } = useTheme();
  const [context, setContext] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { let active = true; setError(''); setContext(null); Promise.all([spotId ? getSpot(spotId) : null, originalId ? getPost(originalId) : null]).then(([place, original]) => { if (active) setContext({ spot: place?.spot, original: original?.post }); }).catch((err) => { if (active) setError(err.message); }); return () => { active = false; }; }, [spotId, originalId, attempt]);
  const back = () => router.canGoBack() ? router.back() : router.replace('/create');
  return <Screen keyboard edges={['top', 'bottom']}><Header title="Share your perspective" onBack={back} /><Notice message={error} onRetry={() => setAttempt((value) => value + 1)} />{!context && !error && <ActivityIndicator color={c.green} />}{context && <PostComposer key={`${spotId || ''}-${originalId || ''}-${visitId || ''}`} initialSpot={context.spot} originalPost={context.original} initialVisitId={visitId} initialVisitDate={visitDate} initialType={type} onSaved={(post) => router.replace(`/post/${post.id}`)} />}</Screen>;
}
