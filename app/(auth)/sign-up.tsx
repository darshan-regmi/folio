import { usernameSchema } from '@folio/shared';
import { Link } from 'expo-router';
import { useState } from 'react';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { FirebaseSetupNotice } from '@/components/auth/FirebaseSetupNotice';
import { FormBanner } from '@/components/auth/FormBanner';
import { AppText, Button, TextField } from '@/components/ui';
import { ApiError, apiRequest } from '@/lib/api/client';
import { AuthActionError, useAuth } from '@/providers/AuthProvider';

const MIN_PASSWORD_LENGTH = 8;

export default function SignUpScreen() {
  const { status, setupMessage, signUp } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError(null);

    if (!displayName.trim()) {
      setError('Enter a display name.');
      return;
    }
    const handle = usernameSchema.safeParse(username);
    if (!handle.success) {
      setError(handle.error.issues[0]?.message ?? 'Choose another username.');
      return;
    }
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
      const { available } = await apiRequest<{ available: boolean }>(
        `/v1/public/username/${handle.data}`,
        { auth: false },
      );
      if (!available) {
        setError('That username is already taken.');
        return;
      }
      await signUp(email, password, { username: handle.data, displayName: displayName.trim() });
    } catch (caught) {
      setError(
        caught instanceof AuthActionError || caught instanceof ApiError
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
        label="Display name"
        value={displayName}
        onChangeText={setDisplayName}
        autoComplete="name"
        textContentType="name"
        maxLength={80}
        editable={!submitting}
      />

      <TextField
        label="Username"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={30}
        helper="3-30 letters, numbers, or underscores. It also picks your avatar."
        editable={!submitting}
      />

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
