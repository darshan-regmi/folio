import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';
import { Alert } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import { LoadingScreen } from '@/components/ui';
import { useProfile, useUpdateProfile } from '@/features/profile/api';
import { ApiError } from '@/lib/api/client';
import { clearPendingProfile, readPendingProfile } from '@/lib/auth/pendingProfile';
import { useAuth } from '@/providers/AuthProvider';

/**
 * Hydrates this device from the account's saved theme once, so a reader who
 * signs in on a new phone sees their chosen design immediately.
 */
function ProfileThemeSync() {
  const { data: profile } = useProfile();
  const { applyRemotePreferences } = useTheme();

  useEffect(() => {
    if (!profile) return;
    applyRemotePreferences({ themeId: profile.themeId, appearance: profile.appearance });
  }, [profile, applyRemotePreferences]);

  return null;
}

/** Saves the name and username chosen at sign-up, once the email is verified. */
function PendingProfileSetup({ uid }: { uid: string }) {
  const { mutateAsync } = useUpdateProfile();

  useEffect(() => {
    void (async () => {
      const pending = await readPendingProfile(uid);
      if (!pending) return;
      try {
        await mutateAsync(pending);
      } catch (error) {
        // Anything but "taken" (offline, server down) is retried on the next launch.
        if (!(error instanceof ApiError && error.status === 409)) return;
        Alert.alert('Username taken', 'Someone claimed it first. Pick another in Profile.');
      }
      await clearPendingProfile(uid);
    })();
  }, [uid, mutateAsync]);

  return null;
}

export default function AppLayout() {
  const { status, user } = useAuth();

  if (status === 'loading') {
    return <LoadingScreen label="Opening your library" />;
  }

  if (status === 'unverified') {
    return <Redirect href="/verify-email" />;
  }

  if (status !== 'signedIn' || !user) {
    return <Redirect href="/welcome" />;
  }

  return (
    <>
      <ProfileThemeSync />
      <PendingProfileSetup uid={user.uid} />
      {/* Add and Book sit above the tabs: this router redirects away from hidden tabs. */}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="book/[id]" />
        <Stack.Screen name="shelf/[id]" />
      </Stack>
    </>
  );
}
