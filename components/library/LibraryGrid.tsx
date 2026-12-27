import type { LibraryEntryDto } from '@folio/shared';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText, BookCover } from '@/components/ui';

const MIN_COVER_WIDTH = 118;
const MAX_COVER_WIDTH = 180;
const GAP = 20;

interface LibraryGridProps {
  entries: LibraryEntryDto[];
  /** Cover width override, for previews. */
  coverWidth?: number;
  /** Makes each cover open the book. Omit for read-only grids. */
  onSelect?: (entry: LibraryEntryDto) => void;
}

function authorLabel(entry: LibraryEntryDto): string | null {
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

  const contentWidth = Math.min(width, theme.layout.maxContentWidth) - theme.layout.gridGutter * 2;
  const computed = Math.floor((contentWidth - GAP * 2) / MIN_COVER_WIDTH);
  const columns = Math.max(2, Math.min(5, computed));
  const itemWidth =
    coverWidth ?? Math.max(MIN_COVER_WIDTH, Math.min(MAX_COVER_WIDTH, (contentWidth - GAP * (columns - 1)) / columns));

  return (
    <View style={styles.grid}>
      {entries.map((entry) => {
        const author = authorLabel(entry);
        const progress =
          entry.readingStatus === 'reading' && entry.progressPercent !== null
            ? entry.progressPercent
            : null;

        const content = (
          <>
            <BookCover
              uri={entry.edition?.coverUrl ?? entry.work.coverUrl}
              title={entry.work.title}
              author={author}
              width={itemWidth}
            />
            <AppText variant="bodySmall" numberOfLines={2} style={styles.title}>
              {entry.work.title}
            </AppText>
            {author ? (
              <AppText variant="caption" tone="muted" numberOfLines={1}>
                {author}
              </AppText>
            ) : null}
            {progress !== null ? (
              <View style={[styles.track, { backgroundColor: theme.colors.line }]}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.min(100, Math.max(0, progress))}%`,
                      backgroundColor: theme.colors.accent,
                    },
                  ]}
                />
              </View>
            ) : null}
          </>
        );

        if (!onSelect) {
          return (
            <View key={entry.id} style={{ width: itemWidth }}>
              {content}
            </View>
          );
        }

        return (
          <Pressable
            key={entry.id}
            accessibilityRole="button"
            accessibilityLabel={`Open ${entry.work.title}`}
            onPress={() => onSelect(entry)}
            style={({ pressed }) => ({
              width: itemWidth,
              opacity: pressed ? 0.82 : 1,
            })}
          >
            {content}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  title: {
    marginTop: 10,
  },
  track: {
    height: 2,
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  },
  fill: {
    height: 2,
    borderRadius: 2,
  },
});
