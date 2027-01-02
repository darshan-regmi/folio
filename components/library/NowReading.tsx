import type { LibraryEntryDto } from '@folio/shared';
import { Pressable, StyleSheet, View } from 'react-native';

import { CoverBackdrop } from '@/components/library/CoverBackdrop';
import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText, BookCover } from '@/components/ui';

/** The book in hand, one tap from where the reader left off. */
export function NowReading({ entry, onPress }: { entry: LibraryEntryDto; onPress: () => void }) {
  const { theme } = useTheme();
  const percent = entry.progressPercent ?? 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continue reading ${entry.work.title}, ${percent}% read`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          borderRadius: theme.radii.lg,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <CoverBackdrop uri={entry.edition?.coverUrl ?? entry.work.coverUrl} />
      <BookCover
        uri={entry.edition?.coverUrl ?? entry.work.coverUrl}
        title={entry.work.title}
        width={104}
      />
      <View style={styles.text}>
        <View style={[styles.pill, { backgroundColor: theme.colors.surfaceRaised }]}>
          <AppText variant="caption">Currently reading</AppText>
        </View>
        <AppText variant="title" numberOfLines={2}>
          {entry.work.title}
        </AppText>
        <AppText variant="bodySmall" tone="muted" numberOfLines={1}>
          {entry.work.authors.map((author) => author.name).join(', ')}
        </AppText>
        <View style={[styles.track, { backgroundColor: theme.colors.surface }]}>
          <View style={[styles.fill, { width: `${percent}%`, backgroundColor: theme.colors.accent }]} />
        </View>
        <AppText variant="caption" tone="muted">
          {percent}% read
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 16, padding: 16, marginBottom: 24, overflow: 'hidden' },
  pill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  text: { flex: 1, gap: 4, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  fill: { height: 4 },
});
