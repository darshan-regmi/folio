import { Stack, useRouter } from 'expo-router';

import { AppText, Button, Screen } from '@/components/ui';

export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <Screen scroll contentContainerStyle={{ justifyContent: 'center' }}>
        <AppText variant="display" align="center">
          This page is off the shelf.
        </AppText>
        <AppText variant="body" tone="muted" align="center" style={{ marginTop: 10 }}>
          The link may be old, or the shelf may have been made private.
        </AppText>
        <Button
          label="Back to your library"
          onPress={() => router.replace('/')}
          style={{ alignSelf: 'center', marginTop: 24 }}
        />
      </Screen>
    </>
  );
}
