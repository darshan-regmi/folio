import type { Appearance, ProfileDto, ThemeId, Visibility } from '@folio/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormBanner } from '@/components/auth/FormBanner';
import { ThemePicker } from '@/components/profile/ThemePicker';
import { useTheme } from '@/components/theme/ThemeProvider';
import {
  AppText,
  Button,
  EmptyState,
  LoadingScreen,
  Screen,
  ScreenHeader,
  Section,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { useProfile, useUpdateProfile } from '@/features/profile/api';
import { useAuth } from '@/providers/AuthProvider';

const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

const PROFILE_VISIBILITY: { value: Visibility; label: string }[] = [
  { value: 'private', label: 'Private' },
  { value: 'public', label: 'Public' },
];

const SHELF_VISIBILITY: { value: Visibility; label: string }[] = [
  { value: 'private', label: 'Private' },
  { value: 'unlisted', label: 'Unlisted' },
  { value: 'public', label: 'Public' },
];

const APPEARANCE_OPTIONS: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function initials(profile: ProfileDto): string {
  const source = profile.displayName?.trim() || profile.username;
  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function Card({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.line,
          borderRadius: theme.radii.lg,
          padding: theme.spacing.lg,
        },
      ]}
    >
      {children}
    </View>
  );
}

export default function ProfileScreen() {
  const profile = useProfile();
  const { theme } = useTheme();
  const { user, signOut } = useAuth();

  if (profile.isPending) {
    return <LoadingScreen label="Opening your profile" />;
  }

  if (profile.isError) {
    return (
      <Screen>
        <EmptyState
          title="Your profile could not load"
          message={profile.error.message}
          action={
            <Button label="Try again" variant="secondary" onPress={() => void profile.refetch()} />
          }
        />
      </Screen>
    );
  }

  const data = profile.data;

  return (
    <Screen scroll bottomInset>
      <ScreenHeader
        title="Profile"
        subtitle="How your library appears to you, and how much of it others can see."
      />

      <View style={[styles.identity, { marginBottom: theme.spacing.xl }]}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: theme.colors.accentSoft, borderRadius: theme.radii.pill },
          ]}
        >
          <AppText variant="heading" tone="accent">
            {initials(data)}
          </AppText>
        </View>
        <View style={styles.identityText}>
          <AppText variant="title" numberOfLines={1}>
            {data.displayName ?? data.username}
          </AppText>
          <AppText variant="bodySmall" tone="muted">
            @{data.username}
            {user?.email ? `  ·  ${user.email}` : ''}
          </AppText>
        </View>
      </View>

      <View style={{ gap: theme.spacing.lg }}>
        <DetailsCard profile={data} />
        <AppearanceCard />
        <Card>
          <Section title="Account" description="Your sign-in is handled by Firebase.">
            <View style={styles.accountRow}>
              <View style={styles.identityText}>
                <AppText variant="bodySmall">Signed in as</AppText>
                <AppText variant="bodySmall" tone="muted">
                  {user?.email ?? 'Unknown email'}
                </AppText>
              </View>
              <Button label="Sign out" variant="secondary" size="sm" onPress={() => void signOut()} />
            </View>
          </Section>
        </Card>
      </View>
    </Screen>
  );
}

function DetailsCard({ profile }: { profile: ProfileDto }) {
  const update = useUpdateProfile();

  const [displayName, setDisplayName] = useState(profile.displayName ?? '');
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [visibility, setVisibility] = useState<Visibility>(profile.visibility);
  const [defaultShelfVisibility, setDefaultShelfVisibility] = useState<Visibility>(
    profile.defaultShelfVisibility,
  );
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  async function save() {
    setMessage(null);

    const nextUsername = username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(nextUsername)) {
      setMessage({
        tone: 'error',
        text: 'Usernames use 3-30 lowercase letters, numbers, or underscores.',
      });
      return;
    }

    try {
      await update.mutateAsync({
        username: nextUsername,
        displayName: displayName.trim() || null,
        bio: bio.trim() || null,
        visibility,
        defaultShelfVisibility,
      });
      setMessage({ tone: 'success', text: 'Your profile is up to date.' });
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not save your profile.',
      });
    }
  }

  return (
    <Card>
      <Section
        title="Details"
        description="A display name and a short bio appear on your public profile."
      >
        {message ? <FormBanner tone={message.tone} message={message.text} /> : null}

        <TextField
          label="Display name"
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="How your name appears"
          maxLength={80}
          editable={!update.isPending}
        />

        <TextField
          label="Username"
          value={username}
          onChangeText={setUsername}
          placeholder="your_handle"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={30}
          helper="3-30 lowercase letters, numbers, or underscores. Used in profile links."
          editable={!update.isPending}
        />

        <TextField
          label="Bio"
          value={bio}
          onChangeText={setBio}
          placeholder="A sentence about what you read"
          multiline
          numberOfLines={4}
          maxLength={500}
          inputStyle={{ minHeight: 88, textAlignVertical: 'top' }}
          editable={!update.isPending}
        />

        <View style={{ gap: 6 }}>
          <AppText variant="label" tone="muted">
            Profile visibility
          </AppText>
          <SegmentedControl
            label="Profile visibility"
            options={PROFILE_VISIBILITY}
            value={visibility}
            onChange={setVisibility}
            disabled={update.isPending}
          />
          <AppText variant="caption" tone="subtle">
            {visibility === 'public'
              ? 'Your username, bio, and public shelves are readable by anyone with the link.'
              : 'Only you can see your profile. Nothing is shared.'}
          </AppText>
        </View>

        <View style={{ gap: 6 }}>
          <AppText variant="label" tone="muted">
            New shelves default to
          </AppText>
          <SegmentedControl
            label="Default shelf visibility"
            options={SHELF_VISIBILITY}
            value={defaultShelfVisibility}
            onChange={setDefaultShelfVisibility}
            disabled={update.isPending}
          />
        </View>

        <Button label="Save changes" onPress={save} loading={update.isPending} />
      </Section>
    </Card>
  );
}

function AppearanceCard() {
  const { appearance, setAppearance, setThemeId } = useTheme();
  const update = useUpdateProfile();
  const [syncError, setSyncError] = useState(false);

  function changeTheme(next: ThemeId) {
    setThemeId(next);
    setSyncError(false);
    update.mutate({ themeId: next }, { onError: () => setSyncError(true) });
  }

  function changeAppearance(next: Appearance) {
    setAppearance(next);
    setSyncError(false);
    update.mutate(
      { appearance: next },
      { onError: () => setSyncError(true) },
    );
  }

  return (
    <Card>
      <Section
        title="Appearance"
        description="Each design has its own light and dark palette, typography, and corner radius."
      >
        <ThemePicker onSelect={changeTheme} />
        <View style={{ gap: 6 }}>
          <AppText variant="label" tone="muted">
            Colour mode
          </AppText>
          <SegmentedControl
            label="Colour mode"
            options={APPEARANCE_OPTIONS}
            value={appearance}
            onChange={changeAppearance}
          />
        </View>
        {syncError ? (
          <FormBanner
            tone="info"
            message="Applied on this device. We could not save it to your account, so it will not follow you to other devices yet."
          />
        ) : null}
      </Section>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatar: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityText: {
    flex: 1,
    gap: 3,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
});
