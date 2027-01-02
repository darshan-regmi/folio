import type { LibraryEntryDto } from '@folio/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FormBanner } from '@/components/auth/FormBanner';
import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText, Button, TextField } from '@/components/ui';
import { useUpdateProgress } from '@/features/library/api';

export function ProgressCard({ entry }: { entry: LibraryEntryDto }) {
  const { theme } = useTheme();
  const pages = entry.edition?.pageCount ?? null;
  const percent = entry.progressPercent ?? 0;

  return (
    <View
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderRadius: theme.radii.md,
        padding: theme.spacing.lg,
        gap: theme.spacing.sm,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <AppText variant="label">{percent}% complete</AppText>
        {pages && entry.progressPages !== null ? (
          <AppText variant="caption" tone="muted">
            Page {entry.progressPages} of {pages}
          </AppText>
        ) : null}
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.colors.line, overflow: 'hidden' }}>
        <View style={{ height: 6, width: `${percent}%`, backgroundColor: theme.colors.accent }} />
      </View>
    </View>
  );
}

/** The page's one big action, pinned under the scrolling content. */
export function ProgressFooter({ entry }: { entry: LibraryEntryDto }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const update = useUpdateProgress();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');

  // Pages when the edition says how many there are, otherwise a percentage.
  const pages = entry.edition?.pageCount ?? null;
  const number = Number(value);
  const valid = /^\d+$/.test(value.trim()) && number <= (pages ?? 100);

  function save() {
    if (!valid) return;
    update.mutate(
      { id: entry.id, progress: pages ? { page: number } : { percent: number } },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding">
      <View
        style={{
          backgroundColor: theme.colors.canvas,
          paddingHorizontal: theme.layout.gridGutter,
          paddingTop: theme.spacing.sm,
          paddingBottom: insets.bottom + theme.spacing.md,
          gap: theme.spacing.sm,
          width: '100%',
          maxWidth: 480,
          alignSelf: 'center',
        }}
      >
        {editing ? (
          <>
            {update.isError ? <FormBanner message={update.error.message} /> : null}
            <TextField
              label={pages ? `Page you are on (of ${pages})` : 'Percent read'}
              value={value}
              onChangeText={setValue}
              keyboardType="number-pad"
              returnKeyType="done"
              onSubmitEditing={save}
              autoFocus
            />
            <Button label="Save progress" fullWidth onPress={save} disabled={!valid} loading={update.isPending} />
            <Button label="Cancel" variant="ghost" onPress={() => setEditing(false)} />
          </>
        ) : (
          <Button
            label="Update progress"
            fullWidth
            onPress={() => {
              setValue(String((pages ? entry.progressPages : entry.progressPercent) ?? ''));
              setEditing(true);
            }}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
