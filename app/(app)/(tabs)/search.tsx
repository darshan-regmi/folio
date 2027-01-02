import { MAX_PAGE_SIZE } from '@folio/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { authorLabel } from '@/components/library/LibraryGrid';
import { AppText, BookCover, Button, EmptyState, Screen, Skeleton, TextField } from '@/components/ui';
import { useLibrary } from '@/features/library/api';
import { searchBooks } from '@/lib/library/search';

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  // shortcut: loads the whole library and filters here; search on the server once libraries reach thousands.
  const library = useLibrary({ sort: 'title', limit: MAX_PAGE_SIZE });
  const { hasNextPage, isFetchingNextPage, fetchNextPage, isError } = library;

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && !isError) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isError, fetchNextPage]);

  const results = searchBooks(library.data?.pages.flatMap((page) => page.items) ?? [], query);

  return (
    <Screen scroll>
      <AppText variant="display" style={styles.title}>
        Search
      </AppText>
      <TextField
        label="Title or author"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
      />

      <View style={styles.results}>
        {library.isPending ? (
          <Skeleton height={72} />
        ) : isError ? (
          <EmptyState
            title="Your books could not load"
            message={library.error.message}
            action={<Button label="Try again" variant="secondary" onPress={() => void library.refetch()} />}
          />
        ) : results.length === 0 ? (
          <EmptyState
            title={query.trim() ? 'No matching books' : 'Search your library'}
            message={
              query.trim()
                ? 'Check the spelling, or try the author instead.'
                : 'Type part of a title or an author.'
            }
          />
        ) : (
          results.map((entry) => (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${entry.work.title}`}
              onPress={() => router.push({ pathname: '/book/[id]', params: { id: entry.id } })}
              style={({ pressed }) => [styles.result, { opacity: pressed ? 0.82 : 1 }]}
            >
              <BookCover
                uri={entry.edition?.coverUrl ?? entry.work.coverUrl}
                title={entry.work.title}
                width={48}
              />
              <View style={styles.text}>
                <AppText variant="body" numberOfLines={2}>
                  {entry.work.title}
                </AppText>
                <AppText variant="caption" tone="muted" numberOfLines={1}>
                  {authorLabel(entry)}
                </AppText>
              </View>
            </Pressable>
          ))
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 16 },
  results: { marginTop: 20, gap: 14 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  text: { flex: 1, gap: 2 },
});
