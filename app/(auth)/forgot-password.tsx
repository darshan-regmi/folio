import { Link, useRouter } from 'expo-router';
import { useState } from 'react';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { FirebaseSetupNotice } from '@/components/auth/FirebaseSetupNotice';
import { FormBanner } from '@/components/auth/FormBanner';
import { AppText, Button, TextField } from '@/components/ui';
import { AuthActionError, useAuth } from '@/providers/AuthProvider';

export default function ForgotPasswordScreen() {
  const { status, setupMessage, sendPasswordReset } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError(null);

    if (!email.trim()) {
      setError('Enter the email you signed up with.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (caught) {
      setError(
        caught instanceof AuthActionError
          ? caught.message
          : 'Could not send the reset email. Try again.',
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
      title="Reset your password"
      subtitle="We will email you a secure link to choose a new password."
      banner={
        sent ? (
          <FormBanner
            tone="success"
            title="Check your inbox"
            message="If an account exists for that address, a reset link is on its way."
          />
        ) : error ? (
          <FormBanner message={error} />
        ) : null
      }
      footer={
        <Link href="/sign-in">
          <AppText variant="label" tone="accent">
            Back to sign in
          </AppText>
        </Link>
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
        returnKeyType="go"
        onSubmitEditing={submit}
        editable={!submitting && !sent}
      />

      {sent ? (
        <Button
          label="Return to sign in"
          variant="secondary"
          fullWidth
          size="lg"
          onPress={() => router.replace('/sign-in')}
        />
      ) : (
        <Button
          label="Send reset link"
          onPress={submit}
          loading={submitting}
          fullWidth
          size="lg"
        />
      )}
    </AuthScaffold>
  );
}
