import type { LibraryEntryDto, ShelfDetailDto, Visibility } from '@folio/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FormBanner } from '@/components/auth/FormBanner';
import { useTheme } from '@/components/theme/ThemeProvider';
import {
  AppText,
  BookCover,
  Button,
  EmptyState,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  TextField,
} from '@/components/ui';
import { useLibrary } from '@/features/library/api';
import {
  useDeleteShelf,
  useReorderShelf,
  useSetOnShelf,
  useShelf,
  useUpdateShelf,
} from '@/features/shelves/api';

const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'private', label: 'Private' },
  { value: 'unlisted', label: 'Unlisted' },
  { value: 'public', label: 'Public' },
];

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'That did not work. Try again.';

function BookRow({ entry, children }: { entry: LibraryEntryDto; children: React.ReactNode }) {
  const { theme } = useTheme();
  const router = useRouter();

  return (
    <View style={[styles.row, { borderBottomColor: theme.colors.line }]}>
      <Pressable
        style={styles.book}
        accessibilityRole="button"
        accessibilityLabel={`Open ${entry.work.title}`}
        onPress={() => router.push({ pathname: '/book/[id]', params: { id: entry.id } })}
      >
        <BookCover
          uri={entry.edition?.coverUrl ?? entry.work.coverUrl}
          title={entry.work.title}
          width={44}
        />
        <View style={styles.text}>
          <AppText variant="label" numberOfLines={2}>
            {entry.work.title}
          </AppText>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {entry.work.authors.map((author) => author.name).join(', ')}
          </AppText>
        </View>
      </Pressable>
      <View style={styles.actions}>{children}</View>
    </View>
  );
}

/** The reader's other books, each one tap from this shelf. */
function AddBooks({ shelfId, onError }: { shelfId: string; onError: (message: string) => void }) {
  const library = useLibrary({ sort: 'title' });
  const setOnShelf = useSetOnShelf();
  const loaded = library.data?.pages.flatMap((page) => page.items) ?? [];
  const available = loaded.filter((entry) => !entry.shelfIds.includes(shelfId));

  if (library.isPending) return <Skeleton height={80} />;
  if (library.isError) return <FormBanner message={library.error.message} />;

  return (
    <View>
      {available.map((entry) => (
        <BookRow key={entry.id} entry={entry}>
          <Button
            label="Add"
            size="sm"
            disabled={setOnShelf.isPending}
            onPress={() =>
              setOnShelf.mutate(
                { shelfId, entryId: entry.id, on: true },
                { onError: (error) => onError(messageOf(error)) },
              )
            }
          />
        </BookRow>
      ))}
      {library.hasNextPage ? (
        <Button label="Load more" variant="ghost" onPress={() => void library.fetchNextPage()} />
      ) : available.length === 0 ? (
        <AppText variant="bodySmall" tone="muted">
          {loaded.length === 0
            ? 'Your library is empty. Add a book from the Library tab first.'
            : 'Every book in your library is on this shelf.'}
        </AppText>
      ) : null}
    </View>
  );
}

function EditShelf({ shelf, onDone }: { shelf: ShelfDetailDto; onDone: () => void }) {
  const router = useRouter();
  const update = useUpdateShelf();
  const remove = useDeleteShelf();
  const [name, setName] = useState(shelf.name);
  const [description, setDescription] = useState(shelf.description ?? '');
  const [visibility, setVisibility] = useState<Visibility>(shelf.visibility);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!name.trim()) {
      setError('Give your shelf a name.');
      return;
    }
    update.mutate(
      {
        id: shelf.id,
        patch: { name: name.trim(), description: description.trim() || null, visibility },
      },
      { onSuccess: onDone, onError: (cause) => setError(messageOf(cause)) },
    );
  }

  return (
    <View style={styles.form}>
      {error ? <FormBanner message={error} /> : null}
      <TextField label="Name" value={name} onChangeText={setName} maxLength={60} />
      <TextField
        label="Description"
        value={description}
        onChangeText={setDescription}
        maxLength={280}
        multiline
      />
      <SegmentedControl
        label="Shelf visibility"
        options={VISIBILITY_OPTIONS}
        value={visibility}
        onChange={setVisibility}
      />
      <Button label="Save" onPress={save} loading={update.isPending} />
      <Button label="Cancel" variant="ghost" onPress={onDone} />
      {confirming ? (
        <>
          <AppText variant="bodySmall" tone="muted">
            Delete this shelf? Its books stay in your library.
          </AppText>
          <Button
            label="Delete shelf"
            variant="danger"
            loading={remove.isPending}
            onPress={() =>
              remove.mutate(shelf.id, {
                onSuccess: () => router.replace('/shelves'),
                onError: (cause) => setError(messageOf(cause)),
              })
            }
          />
          <Button label="Keep it" variant="ghost" onPress={() => setConfirming(false)} />
        </>
      ) : (
        <Button label="Delete shelf…" variant="secondary" onPress={() => setConfirming(true)} />
      )}
    </View>
  );
}

export default function ShelfScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const shelf = useShelf(id);
  const books = useLibrary({ shelfId: id, limit: 50 });
  const setOnShelf = useSetOnShelf();
  const reorder = useReorderShelf();
  const [mode, setMode] = useState<'view' | 'add' | 'edit'>('view');
  const [error, setError] = useState<string | null>(null);

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = books;
  // Reordering sends the whole order, so the whole shelf has to be loaded.
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const entries = books.data?.pages.flatMap((page) => page.items) ?? [];
  const busy = setOnShelf.isPending || reorder.isPending || books.isFetching || hasNextPage;

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/shelves');
  }

  function move(index: number, step: -1 | 1) {
    const ids = entries.map((entry) => entry.id);
    [ids[index], ids[index + step]] = [ids[index + step]!, ids[index]!];
    setError(null);
    reorder.mutate(
      { shelfId: id, orderedEntryIds: ids },
      { onError: (cause) => setError(messageOf(cause)) },
    );
  }

  if (shelf.isPending || shelf.isError) {
    return (
      <Screen scroll bottomInset>
        {shelf.isError ? (
          <EmptyState
            title="That shelf could not load"
            message={shelf.error.message}
            action={<Button label="Back" variant="secondary" onPress={back} />}
          />
        ) : (
          <Skeleton height={200} />
        )}
      </Screen>
    );
  }

  return (
    <Screen scroll bottomInset>
      <ScreenHeader
        title={shelf.data.name}
        subtitle={shelf.data.description ?? undefined}
        action={<Button label="Back" variant="ghost" size="sm" onPress={back} />}
      />

      {error ? <FormBanner message={error} /> : null}

      {mode === 'edit' ? (
        <EditShelf shelf={shelf.data} onDone={() => setMode('view')} />
      ) : (
        <View style={styles.form}>
          <View style={styles.toolbar}>
            <Button
              label={mode === 'add' ? 'Done adding' : 'Add books'}
              size="sm"
              onPress={() => setMode(mode === 'add' ? 'view' : 'add')}
            />
            <Button label="Edit shelf" size="sm" variant="secondary" onPress={() => setMode('edit')} />
          </View>

          {mode === 'add' ? (
            <AddBooks shelfId={id} onError={setError} />
          ) : books.isPending ? (
            <Skeleton height={80} />
          ) : books.isError ? (
            <EmptyState
              title="The books could not load"
              message={books.error.message}
              action={<Button label="Try again" onPress={() => void books.refetch()} />}
            />
          ) : entries.length === 0 ? (
            <EmptyState title="This shelf is empty" message="Tap Add books to fill it." />
          ) : (
            <View>
              {entries.map((entry, index) => (
                <BookRow key={entry.id} entry={entry}>
                  <Button
                    label="↑"
                    size="sm"
                    variant="ghost"
                    accessibilityHint={`Move ${entry.work.title} up`}
                    disabled={busy || index === 0}
                    onPress={() => move(index, -1)}
                  />
                  <Button
                    label="↓"
                    size="sm"
                    variant="ghost"
                    accessibilityHint={`Move ${entry.work.title} down`}
                    disabled={busy || index === entries.length - 1}
                    onPress={() => move(index, 1)}
                  />
                  <Button
                    label="Remove"
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onPress={() =>
                      setOnShelf.mutate(
                        { shelfId: id, entryId: entry.id, on: false },
                        { onError: (cause) => setError(messageOf(cause)) },
                      )
                    }
                  />
                </BookRow>
              ))}
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  toolbar: { flexDirection: 'row', gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  book: { flexDirection: 'row', alignItems: 'center', gap: 12, flexGrow: 1, flexBasis: 200 },
  text: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row' },
});
