import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Button, Field, Header, Icon, Notice, Screen, Text, layout } from '../src/components/ui';
import { useSession } from '../src/session/SessionProvider';
import { useTheme, useThemedStyles } from '../src/theme';

const consequences = [
  { icon: 'user-x', title: 'Your account and private data are removed.', description: 'Your profile, sign-in details, stories, photos, private visits, saved posts, collections, and notifications are permanently deleted.' },
  { icon: 'map-pin', title: 'Shared places remain part of Offbeat.', description: 'Place names and details stay without your ownership or profile attribution, so other explorers’ experiences can remain connected to them.' },
  { icon: 'message-circle', title: 'Other people’s conversations stay intact.', description: 'On other explorers’ posts, your comments become empty deleted placeholders. Your sent messages become “Message removed”; other people’s messages remain.' },
  { icon: 'lock', title: 'Every session is signed out.', description: 'Access to your account is revoked on all devices. Your saved copy on this device is cleared.' },
];

export default function Account() {
  const { user, deleteAccount } = useSession(); const { colors: c } = useTheme(); const s = useThemedStyles(styles);
  const [confirming, setConfirming] = useState(false); const [password, setPassword] = useState(''); const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [passwordError, setPasswordError] = useState('');
  const lock = useRef(false); const scroll = useRef(null);
  if (!user) return null;
  function changeStep(value) { if (lock.current) return; setConfirming(value); setPassword(''); setUnderstood(false); setError(''); setPasswordError(''); scroll.current?.scrollTo({ y: 0, animated: true }); }
  async function remove() {
    if (lock.current) return;
    if (!password) { setPasswordError('Enter your current password.'); return; }
    if (!understood) { setError('Confirm that you understand what will be deleted.'); return; }
    lock.current = true; setBusy(true); setError(''); setPasswordError('');
    try { await deleteAccount(password); }
    catch (failure) {
      if (failure.code === 'invalid_credentials') setPasswordError('That password doesn’t match. Please try again.');
      else if (failure.code === 'account_busy') setError('A change to your account is still finishing. Nothing has been deleted. Wait a moment, then try again.');
      else setError(failure.message || 'We couldn’t confirm deletion. Please reconnect and try again.');
    } finally { lock.current = false; setBusy(false); }
  }
  const back = () => { if (busy) return; if (confirming) changeStep(false); else if (router.canGoBack()) router.back(); else router.replace('/profile'); };
  return <Screen keyboard scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}><ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32, gap: 24 }}>
    <Header title={confirming ? 'Delete account' : 'Your account'} onBack={busy ? undefined : back} />
    {confirming ? <>
      <View style={{ gap: 11 }}><View style={s.dangerIcon}><Icon name="trash-2" color={c.error} size={26} /></View><Text variant="title">Delete your{ '\n' }Offbeat account.</Text><Text style={{ color: c.muted }}>This is permanent. Review what happens, then confirm with your current password.</Text></View>
      <View style={s.identity}><Avatar user={user} size={46} /><View style={{ flex: 1 }}><Text variant="label">{user.displayName}</Text><Text variant="caption">@{user.username}</Text></View></View>
      <View style={s.details}>{consequences.map((item, index) => <View key={item.title} style={[s.detail, index > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}><Icon name={item.icon} color={c.muted} size={18} /><View style={{ flex: 1, gap: 6 }}><Text variant="label">{item.title}</Text><Text variant="caption" style={{ lineHeight: 20 }}>{item.description}</Text></View></View>)}</View>
      <Text variant="caption">Photos are removed from online content immediately. Storage cleanup may finish shortly afterward.</Text>
      <Notice message={error} />
      <Field label="Current password" password autoComplete="current-password" textContentType="password" autoCapitalize="none" autoCorrect={false} value={password} onChangeText={(value) => { setPassword(value); setPasswordError(''); }} editable={!busy} error={passwordError} maxLength={128} />
      <Pressable accessibilityRole="checkbox" accessibilityLabel="I understand that deleting my account is permanent" accessibilityState={{ checked: understood, disabled: busy }} aria-checked={understood} disabled={busy} onPress={() => setUnderstood(!understood)} style={s.confirmation}><View style={[s.checkbox, understood && { backgroundColor: c.primary, borderColor: c.primary }]}>{understood && <Icon name="check" color={c.onPrimary} size={15} />}</View><Text style={{ flex: 1, fontSize: 13, lineHeight: 21 }}>I understand that deleting my account is permanent and I won’t be able to recover it.</Text></Pressable>
      <Button title="Permanently delete account" icon="trash-2" loading={busy} disabled={!understood || !password} onPress={remove} style={{ backgroundColor: c.error }} />
      <Button title="Keep my account" variant="secondary" disabled={busy} onPress={() => changeStep(false)} />
    </> : <>
      <View style={{ gap: 11 }}><Text variant="eyebrow" style={{ color: c.green }}>YOUR SPACE. YOUR CHOICE.</Text><Text variant="title">Your Offbeat{ '\n' }account.</Text><Text style={{ color: c.muted }}>Manage your profile and account.</Text></View>
      <View style={[s.identity, { padding: 20 }]}><Avatar user={user} size={56} /><View style={{ flex: 1, gap: 3 }}><Text variant="label">{user.displayName}</Text><Text variant="caption">@{user.username}</Text>{user.email && <Text variant="caption">{user.email}</Text>}</View></View>
      <Button title="Edit profile" variant="secondary" icon="edit-2" onPress={() => router.push('/edit-profile')} />
      <View style={s.deleteCard}><View style={layout.row}><Icon name="trash-2" color={c.error} size={21} /><Text variant="heading" style={{ flex: 1 }}>Delete your account</Text></View><Text style={{ color: c.muted }}>Permanently remove your account, stories, and private data. Shared place details and placeholders for your conversations remain so other people’s contributions stay intact.</Text><Text variant="caption">You’ll review the details and confirm with your password before anything is deleted.</Text><Button title="Review account deletion" variant="secondary" icon="arrow-right" onPress={() => changeStep(true)} /></View>
    </>}
  </ScrollView></Screen>;
}
const styles = (c) => ({ identity: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 21, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }, deleteCard: { padding: 22, gap: 17, borderRadius: 24, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }, dangerIcon: { width: 61, height: 61, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: c.errorBg, marginBottom: 5 }, details: { borderWidth: 1, borderColor: c.line, borderRadius: 22, backgroundColor: c.surface, overflow: 'hidden' }, detail: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 18 }, confirmation: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 60, paddingVertical: 9 }, checkbox: { width: 23, height: 23, borderWidth: 1.5, borderColor: c.muted, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginTop: 2 } });
