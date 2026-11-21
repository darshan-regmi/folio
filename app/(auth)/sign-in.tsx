import { Link } from 'expo-router';
import { useState } from 'react';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { FirebaseSetupNotice } from '@/components/auth/FirebaseSetupNotice';
import { FormBanner } from '@/components/auth/FormBanner';
import { AppText, Button, TextField } from '@/components/ui';
import { AuthActionError, useAuth } from '@/providers/AuthProvider';

export default function SignInScreen() {
  const { status, setupMessage, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError(null);

    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email, password);
      // The auth layout redirects once Firebase reports a session.
    } catch (caught) {
      setError(
        caught instanceof AuthActionError
          ? caught.message
          : 'Sign-in failed. Try again in a moment.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (status === 'unconfigured') {
    return <FirebaseSetupNotice message={setupMessage} />;
  }

  return (
    <AuthScaffold
      title="Welcome back"
      subtitle="Sign in to open your shelves."
      banner={error ? <FormBanner message={error} /> : null}
      footer={
        <AppText variant="bodySmall" tone="muted">
          New here?{' '}
          <Link href="/sign-up">
            <AppText variant="label" tone="accent">
              Create an account
            </AppText>
          </Link>
        </AppText>
      }
    >
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        keyboardType="email-address"
        returnKeyType="next"
        editable={!submitting}
      />

      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="Your password"
        secure
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        editable={!submitting}
      />

      <Button label="Sign in" onPress={submit} loading={submitting} fullWidth size="lg" />

      <Link href="/forgot-password" style={{ alignSelf: 'center' }}>
        <AppText variant="label" tone="muted">
          Forgot your password?
        </AppText>
      </Link>
    </AuthScaffold>
  );
}
