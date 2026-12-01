import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { getCatalog } from '../src/lib/api';
import { useSession } from '../src/session/SessionProvider';
import { Button, Chip, Header, Icon, Notice, Screen, Text, layout } from '../src/components/ui';
import { useTheme } from '../src/theme';

export default function Interests() {
  const { colors: c } = useTheme();
  const { user, updateProfile } = useSession();
  const [selected, setSelected] = useState(user?.interests || []);
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { let active = true; setError(''); getCatalog().then((data) => { if (active) setCatalog(data); }).catch((err) => { if (active) setError(err.message); }); return () => { active = false; }; }, [attempt]);
  const toggle = (id) => { if (!busy) setSelected((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : previous.length < 10 ? [...previous, id] : previous); };
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/profile');
  async function save() { if (busy) return; setBusy(true); setError(''); try { await updateProfile({ interests: selected }); goBack(); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  return <Screen edges={['top', 'bottom']} contentStyle={{ gap: 28 }}><Header title="Your interests" onBack={goBack} /><View style={{ width: 64, height: 64, backgroundColor: c.lime, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}><Icon name="compass" size={32} color={c.onAccent} /></View><View style={{ gap: 12 }}><Text variant="title">What draws{ '\n' }you outside?</Text><Text style={{ color: c.muted }}>Choose your kind of places. A little more you, a little less ordinary.</Text></View><Notice message={error} onRetry={!catalog ? () => setAttempt((n) => n + 1) : undefined} />{!catalog && !error && <ActivityIndicator color={c.green} />}{catalog && <><View style={layout.wrap}>{catalog.interests.map((item) => <Chip key={item.id} label={item.label} selected={selected.includes(item.id)} onPress={() => toggle(item.id)} />)}</View><Text variant="caption">{selected.length}/10 selected · You can change these anytime.</Text><Button title="Save my interests" icon="check" onPress={save} loading={busy} /><Text variant="caption" style={{ textAlign: 'center' }}>Your interests are saved to your profile.</Text></>}</Screen>;
}
