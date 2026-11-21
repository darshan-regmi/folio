import type { ShelfSummaryDto } from '@folio/shared';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText, BookCover } from '@/components/ui';

const VISIBILITY_LABEL: Record<ShelfSummaryDto['visibility'], string> = {
  private: 'Private',
  unlisted: 'Unlisted',
  public: 'Public',
};

export function ShelfCard({ shelf }: { shelf: ShelfSummaryDto }) {
  const { theme } = useTheme();
  const covers = shelf.coverUrls.slice(0, 3);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.line,
          borderRadius: theme.radii.lg,
          padding: theme.spacing.lg,
          gap: theme.spacing.md,
        },
      ]}
    >
      <View style={styles.row}>
        <View style={styles.mosaic}>
          {covers.length > 0 ? (
            covers.map((uri, index) => (
              <BookCover
                key={`${shelf.id}-${index}`}
                uri={uri}
                title={shelf.name}
                width={48}
                radius={theme.radii.xs}
              />
            ))
          ) : (
            <View
              style={[
                styles.emptyMark,
                {
                  borderColor: theme.colors.line,
                  borderRadius: theme.radii.xs,
                  backgroundColor: theme.colors.coverSurface,
                },
              ]}
            >
              <AppText variant="caption" tone="subtle">
                Empty
              </AppText>
            </View>
          )}
        </View>

        <View style={styles.body}>
          <AppText variant="heading" numberOfLines={1}>
            {shelf.name}
          </AppText>
          <AppText variant="caption" tone="muted">
            {shelf.entryCount} {shelf.entryCount === 1 ? 'book' : 'books'}
            {'  ·  '}
            {VISIBILITY_LABEL[shelf.visibility]}
          </AppText>
        </View>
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
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    flexGrow: 1,
    flexBasis: 300,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  mosaic: {
    flexDirection: 'row',
    gap: 4,
  },
  emptyMark: {
    width: 48,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  body: {
    flex: 1,
    gap: 3,
  },
});
