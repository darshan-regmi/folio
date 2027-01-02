import type { LibraryEntryDto } from '@folio/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { LibraryGrid } from '@/components/library/LibraryGrid';
import { LibraryGridSkeleton } from '@/components/library/LibraryGridSkeleton';
import { NowReading } from '@/components/library/NowReading';
import { TintCards } from '@/components/library/TintCards';
import { TopBar } from '@/components/library/TopBar';
import { AppText, Button, EmptyState, Screen, Spines } from '@/components/ui';
import { useLibrary } from '@/features/library/api';

export default function HomeScreen() {
  const router = useRouter();
  const recent = useLibrary({ sort: 'recent' });
  const reading = useLibrary({ status: 'reading', sort: 'recent' });
  const next = useLibrary({ status: 'want_to_read', sort: 'recent' });

  const first = (query: typeof recent) => query.data?.pages[0]?.items.slice(0, 10) ?? [];
  const current = first(reading)[0];
  const previous = first(recent).filter(
    (entry) => entry.id !== current?.id && ['reading', 'paused', 'finished'].includes(entry.readingStatus),
  );
  const open = (entry: LibraryEntryDto) =>
    router.push({ pathname: '/book/[id]', params: { id: entry.id } });

  return (
    <Screen scroll>
      <TopBar />

      {recent.isPending ? (
        <LibraryGridSkeleton />
      ) : recent.isError ? (
        <EmptyState
          title="Your books could not load"
          message={recent.error.message}
          action={<Button label="Try again" variant="secondary" onPress={() => void recent.refetch()} />}
        />
      ) : first(recent).length === 0 ? (
        <EmptyState
          icon={<Spines count={5} seed="empty" />}
          title="Start your library"
          message="Add your first book by its ISBN and it will show up here."
          action={<Button label="Add a book" onPress={() => router.push('/add')} />}
        />
      ) : (
        <>
          {current ? (
            <>
              <AppText variant="title" style={{ marginBottom: 12 }}>
                Continue reading
              </AppText>
              <NowReading entry={current} onPress={() => open(current)} />
            </>
          ) : null}
          <TintCards title="Previous" entries={previous} onSelect={open} />
          <TintCards title="Up next" entries={first(next)} onSelect={open} />
          <View style={{ gap: 12 }}>
            <AppText variant="heading">Recently added</AppText>
            <LibraryGrid entries={first(recent).slice(0, 9)} onSelect={open} />
          </View>
        </>
      )}
    </Screen>
  );
}
