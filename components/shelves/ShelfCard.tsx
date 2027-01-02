import type { ShelfSummaryDto } from '@folio/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, ShelfBoard, Spines } from '@/components/ui';

const VISIBILITY_LABEL: Record<ShelfSummaryDto['visibility'], string> = {
  private: 'Private',
  unlisted: 'Unlisted',
  public: 'Public',
};

export function ShelfCard({ shelf }: { shelf: ShelfSummaryDto }) {
  return (
    <View style={styles.shelf}>
      {shelf.entryCount > 0 ? (
        <Spines count={shelf.entryCount} seed={shelf.id} />
      ) : (
        <View style={styles.empty}>
          <AppText variant="caption" tone="muted" style={styles.emptyText}>
            Nothing on this shelf yet
          </AppText>
          <ShelfBoard />
        </View>
      )}
      <View style={styles.row}>
        <AppText variant="heading" numberOfLines={1} style={styles.name}>
          {shelf.name}
        </AppText>
        <AppText variant="caption" tone="muted">
          {shelf.entryCount} {shelf.entryCount === 1 ? 'book' : 'books'}, {VISIBILITY_LABEL[shelf.visibility].toLowerCase()}
        </AppText>
      </View>
      {shelf.description ? (
        <AppText variant="bodySmall" tone="muted" numberOfLines={2}>
          {shelf.description}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shelf: { gap: 6, paddingBottom: 8 },
  empty: { height: 75, justifyContent: 'flex-end' },
  emptyText: { paddingHorizontal: 8, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 12, marginTop: 4 },
  name: { flex: 1 },
});
