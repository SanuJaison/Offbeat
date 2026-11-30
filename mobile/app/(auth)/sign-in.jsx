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
import { validateSignIn } from '../../src/utils/validation';

export default function SignInScreen() {
  const { status, signIn } = useAuth();
  const router = useRouter();
  const { colors, spacing, fonts } = useTheme();

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const passwordRef = useRef(null);

  if (status === 'loading') return <LoadingScreen />;
  if (status === 'signedIn') return <Redirect href="/discover" />;

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit() {
    const nextErrors = validateSignIn(values);
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await signIn({ email: values.email.trim().toLowerCase(), password: values.password });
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
        title="Welcome back."
        subtitle="Sign in to pick up where you left off."
      />

      <View style={{ gap: spacing.lg }}>
        <Banner message={formError} />

        <TextField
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
          placeholder="Your password"
          secure
          autoCapitalize="none"
          autoComplete="password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={handleSubmit}
          error={errors.password}
        />
      </View>

      <Button label="Sign in" onPress={handleSubmit} loading={submitting} style={{ marginTop: spacing.xxl }} />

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
          New to Offbeat?
        </Text>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/sign-up')}>
          <Text
            variant="caption"
            style={{ color: colors.ink, fontFamily: fonts.semibold }}
          >
            Create an account
          </Text>
        </Pressable>
      </View>
    </FormScreen>
  );
}
