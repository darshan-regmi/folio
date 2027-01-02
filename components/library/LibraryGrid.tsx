import type { LibraryEntryDto } from '@folio/shared';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText, BookCover, ShelfBoard } from '@/components/ui';

const MIN_COVER_WIDTH = 92;
const MAX_COVER_WIDTH = 180;
const GAP = 16;

interface LibraryGridProps {
  entries: LibraryEntryDto[];
  /** Cover width override, for previews. */
  coverWidth?: number;
  /** Makes each cover open the book. Omit for read-only grids. */
  onSelect?: (entry: LibraryEntryDto) => void;
}

export function authorLabel(entry: LibraryEntryDto): string | null {
  const names = entry.work.authors.map((author) => author.name);
  if (names.length === 0) return null;
  if (names.length <= 3) return names.join(', ');
  return `${names.slice(0, 3).join(', ')} & others`;
}

/**
 * Cover-led grid. Books are the interface: no KPI cards, no table view, just
 * covers with enough typographic structure to browse a real shelf.
 */
export function LibraryGrid({ entries, coverWidth, onSelect }: LibraryGridProps) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();

  // Less the 6px each row is inset from the ends of its board.
  const contentWidth = Math.min(width, theme.layout.maxContentWidth) - theme.layout.gridGutter * 2 - 12;
  const computed = Math.floor((contentWidth + GAP) / (MIN_COVER_WIDTH + GAP));
  const columns = Math.max(2, Math.min(5, computed));
  const itemWidth =
    coverWidth ?? Math.max(MIN_COVER_WIDTH, Math.min(MAX_COVER_WIDTH, (contentWidth - GAP * (columns - 1)) / columns));

  const rows = Array.from({ length: Math.ceil(entries.length / columns) }, (_, row) =>
    entries.slice(row * columns, (row + 1) * columns),
  );

  return (
    <View style={styles.shelves}>
      {rows.map((row) => (
        <View key={row[0]!.id}>
          <View style={styles.row}>
            {row.map((entry) => (
              <Pressable
                key={entry.id}
                accessibilityRole="button"
                accessibilityLabel={`Open ${entry.work.title}`}
                disabled={!onSelect}
                onPress={() => onSelect?.(entry)}
                style={({ pressed }) => ({ width: itemWidth, opacity: pressed ? 0.82 : 1 })}
              >
                <BookCover
                  uri={entry.edition?.coverUrl ?? entry.work.coverUrl}
                  title={entry.work.title}
                  author={authorLabel(entry)}
                  width={itemWidth}
                />
              </Pressable>
            ))}
          </View>
          <ShelfBoard />
          <View style={[styles.row, styles.captions]}>
            {row.map((entry) => (
              <View key={entry.id} style={{ width: itemWidth }}>
                <AppText variant="bodySmall" numberOfLines={2}>
                  {entry.work.title}
                </AppText>
                <AppText variant="caption" tone="muted" numberOfLines={1}>
                  {authorLabel(entry) ?? ''}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  shelves: { gap: 28 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP, paddingHorizontal: 6 },
  captions: { alignItems: 'flex-start', marginTop: 10 },
});
