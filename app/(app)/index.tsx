import type { ReadingStatus } from '@folio/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { LibraryGrid } from '@/components/library/LibraryGrid';
import { LibraryGridSkeleton } from '@/components/library/LibraryGridSkeleton';
import { useTheme } from '@/components/theme/ThemeProvider';
import {
  AppText,
  Button,
  EmptyState,
  Screen,
  ScreenHeader,
  SegmentedControl,
} from '@/components/ui';
import { useLibrary } from '@/features/library/api';

type Filter = 'all' | ReadingStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'reading', label: 'Reading' },
  { value: 'finished', label: 'Finished' },
  { value: 'want_to_read', label: 'Want to read' },
];

export default function LibraryScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');

  const library = useLibrary({
    status: filter === 'all' ? undefined : filter,
    sort: 'recent',
  });

  const entries = library.data?.pages.flatMap((page) => page.items) ?? [];
  const count = entries.length;

  const subtitle =
    filter === 'all'
      ? count > 0
        ? `${count} ${count === 1 ? 'book' : 'books'} on your shelves`
        : 'Every book you own, have read, or want to read.'
      : FILTERS.find((option) => option.value === filter)?.label ?? '';

  return (
    <Screen scroll bottomInset>
      <ScreenHeader
        title="Library"
        subtitle={subtitle}
        action={
          <Button
            label="Add book"
            size="sm"
            onPress={() => router.push('/add')}
            haptic
          />
        }
      />

      <View style={{ marginBottom: theme.spacing.xl }}>
        <SegmentedControl
          label="Filter by reading status"
          options={FILTERS}
          value={filter}
          onChange={setFilter}
        />
      </View>

      {library.isPending ? (
        <LibraryGridSkeleton />
      ) : library.isError ? (
        <EmptyState
          title="Your library could not load"
          message={library.error.message}
          action={
            <Button
              label="Try again"
              variant="secondary"
              onPress={() => void library.refetch()}
            />
          }
        />
      ) : entries.length === 0 ? (
        <EmptyState
          title={filter === 'all' ? 'Your library is empty' : 'Nothing here yet'}
          message={
            filter === 'all'
              ? 'Add a book by its ISBN and it will appear here as a cover on your shelf.'
              : 'No books match this reading status right now.'
          }
          action={
            filter === 'all' ? (
              <Button label="Add a book" onPress={() => router.push('/add')} />
            ) : undefined
          }
        />
      ) : (
        <>
          <LibraryGrid
            entries={entries}
            onSelect={(entry) =>
              router.push({ pathname: '/book/[id]', params: { id: entry.id } })
            }
          />

          {library.hasNextPage ? (
            <View style={{ marginTop: theme.spacing.xl, alignItems: 'center' }}>
              <Button
                label={library.isFetchingNextPage ? 'Loading…' : 'Load more'}
                variant="secondary"
                loading={library.isFetchingNextPage}
                onPress={() => void library.fetchNextPage()}
              />
            </View>
          ) : (
            <AppText
              variant="overline"
              tone="subtle"
              align="center"
              style={{ marginTop: theme.spacing['2xl'] }}
            >
              {count} {count === 1 ? 'BOOK' : 'BOOKS'}
            </AppText>
          )}
        </>
      )}
    </Screen>
  );
}
