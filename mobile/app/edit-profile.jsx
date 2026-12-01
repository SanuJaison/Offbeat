import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSession } from '../src/session/SessionProvider';
import { pickAvatar } from '../src/lib/media';
import { Avatar, Button, Field, Header, Icon, Notice, Screen, Text, useLayout } from '../src/components/ui';
import { useTheme } from '../src/theme';

export default function EditProfile() {
  const { colors: c } = useTheme();
  const layout = useLayout();
  const { user, updateProfile, uploadAvatar } = useSession();
  const [name, setName] = useState(user?.displayName || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [photoSaved, setPhotoSaved] = useState(false);
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/profile');
  async function changePhoto() {
    setError(''); setPhotoSaved(false);
    try { const asset = await pickAvatar(); if (!asset) return; setUploading(true); await uploadAvatar(asset); setPhotoSaved(true); }
    catch (err) { setError(err.message); } finally { setUploading(false); }
  }
  async function save() {
    if (!name.trim()) { setFields({ displayName: 'Enter your name.' }); return; }
    setBusy(true); setError('');
    try { await updateProfile({ displayName: name.trim(), bio: bio.trim() }); goBack(); }
    catch (err) { setError(err.message); setFields(err.fields || {}); } finally { setBusy(false); }
  }
  return <Screen keyboard edges={['top', 'bottom']}>
    <Header title="Edit profile" onBack={goBack} />
    <View style={{ gap: 8 }}><Text variant="title">Make yourself{ '\n' }at home.</Text><Text style={{ color: c.muted }}>A familiar face. A little about you.</Text></View>
    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}><Pressable accessibilityRole="button" accessibilityLabel="Change profile photo" onPress={changePhoto} disabled={uploading || busy}><Avatar user={user} size={104} /><View style={{ position: 'absolute', bottom: 0, right: 0, width: 32, height: 32, borderRadius: 16, backgroundColor: c.brandSurface, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: c.background }}><Icon name="camera" size={14} color={c.lime} /></View></Pressable><Button title={uploading ? 'Uploading photo…' : 'Change photo'} variant="quiet" loading={uploading} onPress={changePhoto} disabled={busy} style={{ minHeight: 44, paddingVertical: 8 }} /><Text variant="caption">JPG, PNG or WebP · Up to 5 MB</Text>{photoSaved && <Text accessibilityRole="alert" variant="caption" style={{ color: c.green }}>Your new photo is saved.</Text>}</View>
    <Notice message={error} />
    <Field label="Display name" value={name} onChangeText={(v) => { setName(v); setFields({}); }} maxLength={40} autoComplete="name" error={fields.displayName} editable={!busy} />
    <View style={{ gap: 8 }}><Field label="About you" value={bio} onChangeText={setBio} maxLength={160} multiline placeholder="Coffee corners, coastal walks, and taking the long way home…" error={fields.bio} editable={!busy} /><Text variant="caption" style={{ textAlign: 'right' }}>{bio.length}/160</Text></View>
    <View style={[layout.card, { padding: 18, gap: 8 }]}><Text variant="caption">Username</Text><Text variant="label">@{user?.username}</Text><Text variant="caption">Your username is your permanent community handle.</Text></View>
    <Button title="Save changes" icon="check" loading={busy} disabled={uploading} onPress={save} />
  </Screen>;
}
