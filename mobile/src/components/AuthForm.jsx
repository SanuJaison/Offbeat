import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useSession } from '../session/SessionProvider';
import { Brand, Button, Field, Header, Icon, Notice, Screen, Text, layout } from './ui';
import { useTheme, photos } from '../theme';

export default function AuthForm({ register = false }) {
  const { colors: c } = useTheme();
  const { signIn, signUp } = useSession();
  const [form, setForm] = useState({ displayName: '', username: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const change = (key) => (value) => { setForm((old) => ({ ...old, [key]: value })); setErrors((old) => ({ ...old, [key]: undefined })); setMessage(''); };
  async function submit() {
    if (submitting.current) return;
    const fields = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) fields.email = 'Enter a valid email address.';
    if (!form.password) fields.password = 'Enter your password.';
    if (register) {
      if (!form.displayName.trim()) fields.displayName = 'Enter your name.';
      if (!/^[a-zA-Z0-9_.]{3,24}$/.test(form.username.trim())) fields.username = 'Use 3–24 letters, numbers, dots or underscores.';
      if (form.password.length < 8) fields.password = 'Use at least 8 characters.';
      if (encodeURIComponent(form.password).replace(/%[A-F\d]{2}|./g, 'x').length > 72) fields.password = 'Use a shorter password (up to 72 bytes).';
    }
    setErrors(fields);
    if (Object.keys(fields).length) return;
    submitting.current = true; setBusy(true); setMessage('');
    try {
      const payload = { ...form, email: form.email.trim().toLowerCase(), displayName: form.displayName.trim(), username: form.username.trim().toLowerCase() };
      await (register ? signUp(payload) : signIn({ email: payload.email, password: payload.password }));
      // The protected root navigator takes the new session to Discover.
    } catch (error) { setErrors(error.fields || {}); setMessage(error.message); }
    finally { submitting.current = false; setBusy(false); }
  }
  return <Screen keyboard edges={['top', 'bottom']} contentStyle={{ gap: 26 }}>
    <Header onBack={() => router.canGoBack() ? router.back() : router.replace('/')} action={<Brand small />} />
    <View style={{ gap: 10 }}><Text variant="eyebrow" style={{ color: c.green }}>{register ? 'YOUR NEXT CHAPTER STARTS HERE' : 'GOOD TO HAVE YOU BACK'}</Text><Text variant="title">{register ? 'A little curiosity.\nA world to discover.' : 'More places.\nMore possibilities.'}</Text><Text style={{ color: c.muted }}>{register ? 'Make room for the places you haven’t found yet.' : 'Sign in and pick up where your curiosity left off.'}</Text></View>
    {!register && <View style={{ height: 128, borderRadius: 20, overflow: 'hidden' }}><Image source={photos.landscape} contentFit="cover" style={{ width: '100%', height: '100%' }} /><View style={{ position: 'absolute', bottom: 12, left: 12, backgroundColor: c.background, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 }}><Text variant="caption" style={{ color: c.ink }}>There’s always another way to wander.</Text></View></View>}
    <View style={{ gap: 17 }}>
      <Notice message={message} />
      {register && <><Field label="Your name" value={form.displayName} onChangeText={change('displayName')} placeholder="What should we call you?" autoComplete="name" textContentType="name" maxLength={40} error={errors.displayName} editable={!busy} /><Field label="Username" value={form.username} onChangeText={change('username')} placeholder="your_kind_of_offbeat" autoCapitalize="none" autoCorrect={false} autoComplete="username-new" textContentType="username" maxLength={24} error={errors.username} editable={!busy} /></>}
      <Field label="Email address" value={form.email} onChangeText={change('email')} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" error={errors.email} editable={!busy} />
      <Field label="Password" value={form.password} onChangeText={change('password')} placeholder={register ? 'At least 8 characters' : 'Your password'} password autoComplete={register ? 'new-password' : 'current-password'} textContentType={register ? 'newPassword' : 'password'} error={errors.password} onSubmitEditing={submit} returnKeyType="go" editable={!busy} />
      <Button title={register ? 'Create my account' : 'Let’s go exploring'} loading={busy} icon="arrow-right" onPress={submit} />
    </View>
    {register && <View style={[layout.row, { alignItems: 'flex-start' }]}><Icon name="shield" size={16} color={c.green} /><Text variant="caption" style={{ flex: 1 }}>Your email stays private. Location is always your choice.</Text></View>}
    <Pressable accessibilityRole="button" onPress={() => router.replace(register ? '/sign-in' : '/sign-up')} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text variant="caption">{register ? 'Already have an account? ' : 'New around here? '}<Text variant="label">{register ? 'Sign in' : 'Join Offbeat'}</Text></Text></Pressable>
  </Screen>;
}
