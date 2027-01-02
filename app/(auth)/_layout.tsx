import { Redirect, Stack } from 'expo-router';

import { LoadingScreen } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';

export default function AuthLayout() {
  const { status } = useAuth();

  if (status === 'loading') {
    return <LoadingScreen label="Checking your session" />;
  }

  if (status === 'unverified') {
    return <Redirect href="/verify-email" />;
  }

  // A signed-in reader never sees the auth stack, even via a deep link.
  if (status === 'signedIn') {
    return <Redirect href="/" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
