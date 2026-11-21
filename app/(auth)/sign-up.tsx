import { Link } from 'expo-router';
import { useState } from 'react';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { FirebaseSetupNotice } from '@/components/auth/FirebaseSetupNotice';
import { FormBanner } from '@/components/auth/FormBanner';
import { AppText, Button, TextField } from '@/components/ui';
import { AuthActionError, useAuth } from '@/providers/AuthProvider';

const MIN_PASSWORD_LENGTH = 8;

export default function SignUpScreen() {
  const { status, setupMessage, signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError(null);

    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`);
      return;
    }
    if (password !== confirm) {
      setError('Those passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await signUp(email, password);
    } catch (caught) {
      setError(
        caught instanceof AuthActionError
          ? caught.message
          : 'Could not create your account. Try again.',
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
      title="Start your library"
      subtitle="One account for every shelf, wishlist, and reading log."
      banner={error ? <FormBanner message={error} /> : null}
      footer={
        <AppText variant="bodySmall" tone="muted">
          Already have an account?{' '}
          <Link href="/sign-in">
            <AppText variant="label" tone="accent">
              Sign in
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
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        secure
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        helper={`Use at least ${MIN_PASSWORD_LENGTH} characters.`}
        editable={!submitting}
      />

      <TextField
        label="Confirm password"
        value={confirm}
        onChangeText={setConfirm}
        placeholder="Repeat your password"
        secure
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
        editable={!submitting}
      />

      <Button
        label="Create account"
        onPress={submit}
        loading={submitting}
        fullWidth
        size="lg"
        haptic
      />
    </AuthScaffold>
  );
}
