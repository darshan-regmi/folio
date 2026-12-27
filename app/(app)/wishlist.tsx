import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { LibraryGrid } from '@/components/library/LibraryGrid';
import { LibraryGridSkeleton } from '@/components/library/LibraryGridSkeleton';
import { useTheme } from '@/components/theme/ThemeProvider';
import { Button, EmptyState, Screen, ScreenHeader } from '@/components/ui';
import { useLibrary } from '@/features/library/api';

/**
 * Wishlist is derived from ownership, not a separate table: a book is wanted
 * when its ownership status is `wanted`. Reading status stays independent.
 */
export default function WishlistScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const wishlist = useLibrary({ ownership: 'wanted', sort: 'recent' });

  const entries = wishlist.data?.pages.flatMap((page) => page.items) ?? [];
  const count = entries.length;

  return (
    <Screen scroll bottomInset>
      <ScreenHeader
        title="Wishlist"
        subtitle={
          count > 0
            ? `${count} ${count === 1 ? 'book' : 'books'} you are looking for`
            : 'Books you want, kept apart from the ones you own.'
        }
      />

      {wishlist.isPending ? (
        <LibraryGridSkeleton />
      ) : wishlist.isError ? (
        <EmptyState
          title="Your wishlist could not load"
          message={wishlist.error.message}
          action={
            <Button
              label="Try again"
              variant="secondary"
              onPress={() => void wishlist.refetch()}
            />
          }
        />
      ) : entries.length === 0 ? (
        <EmptyState
          title="Nothing on your wishlist"
          message="Books you mark as wanted will appear here, separate from what is already on your shelves."
        />
      ) : (
        <>
          <LibraryGrid
            entries={entries}
            onSelect={(entry) =>
              router.push({ pathname: '/book/[id]', params: { id: entry.id } })
            }
          />

          {wishlist.hasNextPage ? (
            <View style={{ marginTop: theme.spacing.xl, alignItems: 'center' }}>
              <Button
                label="Load more"
                variant="secondary"
                loading={wishlist.isFetchingNextPage}
                onPress={() => void wishlist.fetchNextPage()}
              />
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
