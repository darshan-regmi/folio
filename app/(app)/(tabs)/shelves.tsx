import type { Visibility } from '@folio/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View, Pressable } from 'react-native';

import { FormBanner } from '@/components/auth/FormBanner';
import { ShelfCard } from '@/components/shelves/ShelfCard';
import { useTheme } from '@/components/theme/ThemeProvider';
import {
  AppText,
  Button,
  EmptyState,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  TextField,
} from '@/components/ui';
import { useProfile } from '@/features/profile/api';
import { useCreateShelf, useShelves } from '@/features/shelves/api';

const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'private', label: 'Private' },
  { value: 'unlisted', label: 'Unlisted' },
  { value: 'public', label: 'Public' },
];

export default function ShelvesScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const shelves = useShelves();
  const profile = useProfile();
  const createShelf = useCreateShelf();

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  // Null means "follow the profile default"; a choice pins the value.
  const [visibilityChoice, setVisibilityChoice] = useState<Visibility | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const visibility = visibilityChoice ?? profile.data?.defaultShelfVisibility ?? 'private';

  function openForm() {
    setFormError(null);
    setCreating(true);
  }

  async function submit() {
    setFormError(null);

    if (!name.trim()) {
      setFormError('Give your shelf a name.');
      return;
    }

    try {
      await createShelf.mutateAsync({ name: name.trim(), visibility });
      setName('');
      setVisibilityChoice(null);
      setCreating(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not create that shelf.');
    }
  }

  const items = shelves.data ?? [];

  return (
    <Screen scroll bottomInset>
      <ScreenHeader
        title="Shelves"
        subtitle="Collections are not folders: the same book can sit on as many shelves as you like."
        action={
          !creating && items.length > 0 ? (
            <Button label="New shelf" size="sm" variant="secondary" onPress={openForm} />
          ) : null
        }
      />

      {creating ? (
        <View
          style={[
            styles.form,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.line,
              borderRadius: theme.radii.lg,
              padding: theme.spacing.lg,
              marginBottom: theme.spacing.xl,
            },
          ]}
        >
          <AppText variant="heading">New shelf</AppText>

          {formError ? <FormBanner message={formError} /> : null}

          <TextField
            label="Name"
            value={name}
            onChangeText={setName}
            placeholder="Winter reads"
            autoFocus
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={submit}
            editable={!createShelf.isPending}
          />

          <View style={{ gap: 6 }}>
            <AppText variant="label" tone="muted">
              Who can see it
            </AppText>
            <SegmentedControl
              label="Shelf visibility"
              options={VISIBILITY_OPTIONS}
              value={visibility}
              onChange={(next) => {
                setVisibilityChoice(next);
              }}
              disabled={createShelf.isPending}
            />
            <AppText variant="caption" tone="subtle">
              {visibility === 'private'
                ? 'Only you can see this shelf.'
                : visibility === 'unlisted'
                  ? 'Hidden from your profile, but reachable by anyone with its private link.'
                  : 'Shown on your public profile, if your profile is public.'}
            </AppText>
          </View>

          <View style={styles.actions}>
            <Button
              label="Create shelf"
              onPress={submit}
              loading={createShelf.isPending}
            />
            <Button
              label="Cancel"
              variant="ghost"
              onPress={() => setCreating(false)}
              disabled={createShelf.isPending}
            />
          </View>
        </View>
      ) : null}

      {shelves.isPending ? (
        <View style={{ gap: theme.spacing.md }}>
          <Skeleton height={104} radius={theme.radii.lg} />
          <Skeleton height={104} radius={theme.radii.lg} />
        </View>
      ) : shelves.isError ? (
        <EmptyState
          title="Your shelves could not load"
          message={shelves.error.message}
          action={
            <Button
              label="Try again"
              variant="secondary"
              onPress={() => void shelves.refetch()}
            />
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No shelves yet"
          message="A shelf is a collection you name yourself: a season, a mood, a project, a reading challenge."
          action={!creating ? <Button label="Create your first shelf" onPress={openForm} /> : null}
        />
      ) : (
        <View style={styles.list}>
          {items.map((shelf) => (
            <Pressable
              key={shelf.id}
              style={styles.item}
              accessibilityRole="button"
              accessibilityLabel={`Open shelf ${shelf.name}`}
              onPress={() => router.push({ pathname: '/shelf/[id]', params: { id: shelf.id } })}
            >
              <ShelfCard shelf={shelf} />
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    borderWidth: StyleSheet.hairlineWidth,
    gap: 16,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  item: { flexGrow: 1, flexBasis: 300 },
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
});
