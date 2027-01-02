import type { ReadingStatus } from '@folio/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Bookcase } from '@/components/library/Bookcase';
import { LibraryGrid } from '@/components/library/LibraryGrid';
import { LibraryGridSkeleton } from '@/components/library/LibraryGridSkeleton';
import { TopBar } from '@/components/library/TopBar';
import { useTheme } from '@/components/theme/ThemeProvider';
import {
  Button,
  EmptyState,
  AppText,
  Screen,
  FilterTabs,
  Spines,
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
  const [view, setView] = useState<'spines' | 'covers'>('spines');

  const library = useLibrary({
    status: filter === 'all' ? undefined : filter,
    sort: 'recent',
  });

  const open = (entry: { id: string }) =>
    router.push({ pathname: '/book/[id]', params: { id: entry.id } });
  const entries = library.data?.pages.flatMap((page) => page.items) ?? [];
  const count = entries.length;
  return (
    <Screen scroll bottomInset>
      <TopBar />

      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <AppText variant="title">My library</AppText>
        {count > 0 ? (
          <AppText variant="body">
            {count}
            {library.hasNextPage ? '+' : ''} {count === 1 ? 'book' : 'books'}
          </AppText>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: theme.spacing.md }}>
        <Button label="Shelves" variant="secondary" size="sm" onPress={() => router.push('/shelves')} />
        <Button
          label={view === 'spines' ? 'Show covers' : 'Show spines'}
          variant="secondary"
          size="sm"
          onPress={() => setView(view === 'spines' ? 'covers' : 'spines')}
        />
      </View>

      <View style={{ marginBottom: theme.spacing.xl }}>
        <FilterTabs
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
          icon={<Spines count={5} seed="empty" />}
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
          {view === 'spines' ? (
            <Bookcase entries={entries} onSelect={open} />
          ) : (
            <LibraryGrid entries={entries} onSelect={open} />
          )}

          {library.hasNextPage ? (
            <View style={{ marginTop: theme.spacing.xl, alignItems: 'center' }}>
              <Button
                label={library.isFetchingNextPage ? 'Loading…' : 'Load more'}
                variant="secondary"
                loading={library.isFetchingNextPage}
                onPress={() => void library.fetchNextPage()}
              />
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
