import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';

import { getErrorMessage, getFieldErrors } from '../../src/api/errors';
import { useAuth } from '../../src/auth/AuthContext';
import { AuthHero } from '../../src/components/auth/AuthHero';
import { FormScreen } from '../../src/components/FormScreen';
import { LoadingScreen } from '../../src/components/LoadingScreen';
import { Banner } from '../../src/components/ui/Banner';
import { Button } from '../../src/components/ui/Button';
import { Text } from '../../src/components/ui/Text';
import { TextField } from '../../src/components/ui/TextField';
import { useTheme } from '../../src/theme';
import { validateSignUp } from '../../src/utils/validation';

const EMPTY_FORM = { displayName: '', username: '', email: '', password: '' };

export default function SignUpScreen() {
  const { status, signUp } = useAuth();
  const router = useRouter();
  const { colors, spacing, fonts } = useTheme();

  const [values, setValues] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const usernameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  if (status === 'loading') return <LoadingScreen />;
  if (status === 'signedIn') return <Redirect href="/discover" />;

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit() {
    const nextErrors = validateSignUp(values);
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await signUp({
        displayName: values.displayName.trim(),
        username: values.username.trim().toLowerCase(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FormScreen>
      <AuthHero
        title="Join the explorers."
        subtitle="Share the places you find. Discover the ones you haven't yet."
      />

      <View style={{ gap: spacing.lg }}>
        <Banner message={formError} />

        <TextField
          label="Display name"
          value={values.displayName}
          onChangeText={(value) => update('displayName', value)}
          placeholder="How people will see you"
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          maxLength={40}
          onSubmitEditing={() => usernameRef.current?.focus()}
          error={errors.displayName}
        />

        <TextField
          ref={usernameRef}
          label="Username"
          value={values.username}
          onChangeText={(value) => update('username', value.toLowerCase())}
          placeholder="your.handle"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          maxLength={24}
          hint="Letters, numbers, dots and underscores."
          onSubmitEditing={() => emailRef.current?.focus()}
          error={errors.username}
        />

        <TextField
          ref={emailRef}
          label="Email"
          value={values.email}
          onChangeText={(value) => update('email', value)}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={errors.email}
        />

        <TextField
          ref={passwordRef}
          label="Password"
          value={values.password}
          onChangeText={(value) => update('password', value)}
          placeholder="At least 8 characters"
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={handleSubmit}
          error={errors.password}
        />
      </View>

      <Button
        label="Create account"
        onPress={handleSubmit}
        loading={submitting}
        style={{ marginTop: spacing.xxl }}
      />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.xs,
          marginTop: spacing.xl,
        }}
      >
        <Text variant="caption" tone="inkMuted">
          Already have an account?
        </Text>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.replace('/sign-in')}>
          <Text variant="caption" style={{ color: colors.ink, fontFamily: fonts.semibold }}>
            Sign in
          </Text>
        </Pressable>
      </View>
    </FormScreen>
  );
}
