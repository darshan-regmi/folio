import { Redirect } from 'expo-router';
import { useState } from 'react';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { FormBanner } from '@/components/auth/FormBanner';
import { Button } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';

export default function VerifyEmailScreen() {
  const { status, user, checkVerification, resendVerification, signOut } = useAuth();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'signedIn') return <Redirect href="/" />;
  if (status !== 'unverified') return <Redirect href="/sign-in" />;

  async function act(action: () => Promise<string | null>) {
    setMessage(null);
    setBusy(true);
    try {
      setMessage(await action());
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScaffold
      title="Check your email"
      subtitle={`Open the link we sent to ${user?.email ?? 'your email'}, then come back here. Look in spam too.`}
      banner={message ? <FormBanner message={message} /> : null}
      footer={<Button label="Use a different account" variant="ghost" onPress={() => void signOut()} />}
    >
      <Button
        label="I've verified my email"
        loading={busy}
        fullWidth
        size="lg"
        onPress={() =>
          void act(async () =>
            (await checkVerification()) ? null : 'Not verified yet. Open the link in the email first.',
          )
        }
      />
      <Button
        label="Send the email again"
        variant="secondary"
        disabled={busy}
        fullWidth
        onPress={() =>
          void act(async () => {
            await resendVerification();
            return 'Sent. It can take a minute to arrive.';
          })
        }
      />
    </AuthScaffold>
  );
}
