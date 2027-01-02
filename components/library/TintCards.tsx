import type { LibraryEntryDto } from '@folio/shared';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CoverBackdrop } from '@/components/library/CoverBackdrop';
import { authorLabel } from '@/components/library/LibraryGrid';
import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText, BookCover } from '@/components/ui';

/** A sideways row of small cards, each tinted by its own cover. */
export function TintCards({
  title,
  entries,
  onSelect,
}: {
  title: string;
  entries: LibraryEntryDto[];
  onSelect: (entry: LibraryEntryDto) => void;
}) {
  const { theme } = useTheme();
  if (entries.length === 0) return null;

  return (
    <View style={styles.section}>
      <AppText variant="heading">{title}</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {entries.map((entry) => {
          const uri = entry.edition?.coverUrl ?? entry.work.coverUrl;
          return (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${entry.work.title}`}
              onPress={() => onSelect(entry)}
              style={({ pressed }) => [
                styles.card,
                { borderRadius: theme.radii.md, opacity: pressed ? 0.82 : 1 },
              ]}
            >
              <CoverBackdrop uri={uri} />
              <BookCover uri={uri} title={entry.work.title} width={48} />
              <View style={styles.text}>
                <AppText variant="bodySmall" numberOfLines={2}>
                  {entry.work.title}
                </AppText>
                <AppText variant="caption" tone="muted" numberOfLines={1}>
                  {authorLabel(entry)}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginBottom: 24 },
  row: { gap: 10 },
  card: { width: 210, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, overflow: 'hidden' },
  text: { flex: 1, gap: 2 },
});
