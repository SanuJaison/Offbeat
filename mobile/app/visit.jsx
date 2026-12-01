import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Field, Header, Icon, Notice, Screen, Text, layout } from '../src/components/ui';
import SpotCard from '../src/components/spots/SpotCard';
import { getSpot } from '../src/lib/spots';
import { confirmVisit, isValidVisitDate, localDateInput, recordVisit, visitLocationFix, visitStatusLabel } from '../src/lib/visits';
import { useSession } from '../src/session/SessionProvider';
import { useTheme, useThemedStyles } from '../src/theme';

const first = (value) => Array.isArray(value) ? value[0] : value;
export default function VisitPlace() {
  const params = useLocalSearchParams();
  const spotId = first(params.spotId);
  const linkedPostId = first(params.linkedPostId);
  const originalPostId = first(params.originalPostId);
  const linkedVisitDate = first(params.visitDate)?.slice(0, 10);
  const { colors: c } = useTheme();
  const s = useThemedStyles(styles);
  const { refreshUser } = useSession();
  const scroll = useRef(null);
  const active = useRef(true);
  const revision = useRef(0);
  const lock = useRef(false);
  const [spot, setSpot] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [dateError, setDateError] = useState('');
  const [visitedAt, setVisitedAt] = useState(linkedVisitDate || localDateInput());
  const [busy, setBusy] = useState('');
  const [visit, setVisit] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [alreadyRecorded, setAlreadyRecorded] = useState(false);
  useEffect(() => { let current = true; revision.current += 1; active.current = true; setLoadError(''); setError(''); setSpot(null); setVisit(null); setVisitedAt(linkedVisitDate || localDateInput()); if (!spotId) { setLoadError('Open a place first to record a visit.'); return; } getSpot(spotId).then((data) => { if (current) setSpot(data.spot); }).catch((err) => { if (current) setLoadError(err.message); }); return () => { current = false; active.current = false; revision.current += 1; }; }, [spotId, linkedPostId, originalPostId, linkedVisitDate, attempt]);
  const back = () => router.canGoBack() ? router.back() : router.replace('/explore');
  async function save(confirmed) {
    if (lock.current || !spot) return;
    if (!confirmed && !isValidVisitDate(visitedAt)) { setDateError('Use a valid date as YYYY-MM-DD, no later than today.'); return; }
    lock.current = true; setBusy(confirmed ? 'location' : 'record'); setError(''); setDateError('');
    const requestRevision = revision.current;
    try {
      const fix = confirmed ? await visitLocationFix() : null;
      if (!active.current || requestRevision !== revision.current) return;
      const matchesCheckInDay = !linkedVisitDate || linkedVisitDate === new Date(fix?.timestamp || Date.now()).toISOString().slice(0, 10);
      const body = { spotId: spot.id, ...(linkedPostId && (!confirmed || matchesCheckInDay) ? { linkedPostId } : {}) };
      const data = confirmed ? await confirmVisit({ ...body, ...fix }) : await recordVisit({ ...body, visitedAt });
      if (!active.current || requestRevision !== revision.current) return;
      setVisit(data.visit); setAlreadyRecorded(data.alreadyRecorded); scroll.current?.scrollTo({ y: 0, animated: true }); refreshUser().catch(() => {});
    } catch (err) { if (active.current && requestRevision === revision.current) { setError(err.message); scroll.current?.scrollTo({ y: 0, animated: true }); } }
    finally { lock.current = false; if (active.current && requestRevision === revision.current) setBusy(''); }
  }
  function shareExperience() { const sourcePost = originalPostId || linkedPostId; router.push({ pathname: '/post/compose', params: { spotId, type: 'experience', ...(sourcePost ? { originalPostId: sourcePost } : {}), ...(visit && !visit.linkedPostId ? { visitId: visit.id, visitDate: visit.visitDay || visit.visitedAt.slice(0, 10) } : {}) } }); }
  const confirmed = visit?.verificationStatus === 'location-confirmed';
  const canLinkCurrent = !linkedVisitDate || linkedVisitDate === new Date().toISOString().slice(0, 10);
  return <Screen keyboard scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 }}><ScrollView ref={scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingTop: 12, gap: 24 }}><Header title={visit ? 'A little memory, kept' : 'I’ve been here'} onBack={back} /><Notice message={loadError} onRetry={() => setAttempt((value) => value + 1)} />{!spot && !loadError && <ActivityIndicator color={c.green} />}<Notice message={error} />{spot && (visit ? <>
    <View style={s.successMark}><Icon name={confirmed ? 'map-pin' : 'check'} size={37} color={c.onAccent} /></View><View style={{ gap: 10 }}><Text variant="eyebrow" style={{ color: c.green }}>{visitStatusLabel(visit.verificationStatus).toUpperCase()}</Text><Text variant="title">One more place.{ '\n' }One more story.</Text><Text style={{ color: c.muted }}>{confirmed ? 'Your visit has a location signal. It’s useful supporting evidence, not absolute proof of a visit.' : 'Your visit is saved without location confirmation. Your experience is still welcome.'}</Text>{alreadyRecorded && <Text variant="caption">This day was already part of your history. We’ve kept one record.</Text>}</View><SpotCard spot={spot} compact /><View style={s.privacy}><Icon name="lock" color={c.green} size={19} /><Text variant="caption" style={{ flex: 1 }}>Your visit history is private. A linked story can show the visit’s confirmation status.</Text></View>{visit.linkedPostId ? <Button title="Open your linked story" icon="arrow-up-right" onPress={() => router.push(`/post/${visit.linkedPostId}`)} /> : <Button title="Share your experience" icon="camera" onPress={shareExperience} />}<Button title="See my visit history" variant="secondary" icon="clock" onPress={() => router.replace('/visits')} /><Button title="Back to the place" variant="quiet" onPress={() => router.dismissTo(`/spot/${spot.id}`)} />
  </> : <>
    <View style={{ gap: 10 }}><Text variant="eyebrow" style={{ color: c.green }}>A PLACE IN YOUR STORY</Text><Text variant="title">Been there.{ '\n' }Felt something.</Text><Text style={{ color: c.muted }}>Keep a note of your visit. A location check-in is always your choice.</Text></View><SpotCard spot={spot} compact />
    <View style={s.card}><View style={layout.row}><View style={s.icon}><Icon name="bookmark" color={c.green} size={22} /></View><View style={{ flex: 1 }}><Text variant="heading">Keep the memory.</Text><Text variant="caption">No location access needed</Text></View></View><Field label="When did you visit?" placeholder="YYYY-MM-DD" value={visitedAt} onChangeText={(value) => { setVisitedAt(value); setDateError(''); }} error={dateError} maxLength={10} keyboardType="numbers-and-punctuation" editable={!busy && !linkedVisitDate} /><Text variant="caption">{linkedPostId ? 'This record links to your own story. Its visit date stays the same.' : 'Save without adding location confirmation. Your visit history is private.'}</Text><Button title="Save my visit" icon="check" loading={busy === 'record'} disabled={!!busy} onPress={() => save(false)} /></View>
    <View style={s.card}><View style={layout.row}><View style={s.icon}><Icon name="navigation" color={c.green} size={22} /></View><View style={{ flex: 1 }}><Text variant="heading">Here right now?</Text><Text variant="caption">Optional location confirmation</Text></View></View><Text style={{ color: c.muted }}>Confirm a visit for today with a one-time location reading. We check whether you’re close to the place; your exact coordinates aren’t saved to your visit history.</Text>{!canLinkCurrent && <Text variant="caption">This check-in will be kept as a separate visit. It won’t change the date or confirmation of your previously shared story.</Text>}<Button title={busy === 'location' ? 'Checking your location…' : 'Confirm I’m here now'} icon="crosshair" variant="secondary" loading={busy === 'location'} disabled={!!busy} onPress={() => save(true)} /><Text variant="caption">A location signal supports a visit. It is not a guarantee of authenticity.</Text></View>
    <View style={s.privacy}><Icon name="lock" color={c.green} size={19} /><Text variant="caption" style={{ flex: 1 }}>Foreground permission only. No continuous or background tracking.</Text></View><Button title="Just share my experience" icon="camera" variant="quiet" disabled={!!busy} onPress={shareExperience} />
  </>)}</ScrollView></Screen>;
}
const styles = (c) => StyleSheet.create({ card: { padding: 21, gap: 18, borderWidth: 1, borderColor: c.line, borderRadius: 24, backgroundColor: c.surface }, icon: { width: 45, height: 45, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.softGreen }, privacy: { flexDirection: 'row', gap: 11, alignItems: 'flex-start', backgroundColor: c.softGreen, borderRadius: 18, padding: 17 }, successMark: { width: 83, height: 83, borderRadius: 29, backgroundColor: c.lime, alignItems: 'center', justifyContent: 'center' } });
