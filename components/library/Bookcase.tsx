import type { LibraryEntryDto } from '@folio/shared';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { authorLabel } from '@/components/library/LibraryGrid';
import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText, ShelfBoard } from '@/components/ui';
import { onImage } from '@/constants/theme/tokens';
import { packShelves, spineSize } from '@/lib/library/spines';

const GAP = 3;
const INSET = 8;

/** Books standing spine out. We only hold front covers, so spines are drawn. */
export function Bookcase({
  entries,
  onSelect,
}: {
  entries: LibraryEntryDto[];
  onSelect: (entry: LibraryEntryDto) => void;
}) {
  const { theme } = useTheme();
  const { colors } = theme;
  const { width } = useWindowDimensions();
  const room = Math.min(width, theme.layout.maxContentWidth) - theme.layout.gridGutter * 2 - INSET * 2;
  const tones = [
    [colors.accent, colors.accentInk],
    [colors.accentSoft, colors.ink],
    [colors.ink, colors.canvas],
    [colors.surfaceRaised, colors.ink],
    [colors.inkMuted, colors.canvas],
  ] as const;
  const shelves = packShelves(entries, (entry) => spineSize(entry.id).width, room, GAP);

  return (
    <View style={styles.case}>
      {shelves.map((shelf) => {
        const used = shelf.reduce((sum, entry) => sum + spineSize(entry.id).width + GAP, 0);
        return (
          <View key={shelf[0]!.id}>
            <View style={styles.shelf}>
              {shelf.map((entry, index) => {
                const size = spineSize(entry.id);
                const [background, tone] = tones[size.tone]!;
                const uri = entry.edition?.coverUrl ?? entry.work.coverUrl;
                const color = uri ? onImage.ink : tone;
                const author = authorLabel(entry);
                // The last book leans only where there is room for it to.
                const leans = shelf.length > 1 && index === shelf.length - 1 && room - used > 48;
                return (
                  <Pressable
                    key={entry.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${entry.work.title}${author ? ` by ${author}` : ''}`}
                    onPress={() => onSelect(entry)}
                    style={({ pressed }) => [
                      styles.spine,
                      {
                        width: size.width,
                        height: size.height,
                        backgroundColor: background,
                        opacity: pressed ? 0.8 : 1,
                      },
                      leans ? styles.leaning : null,
                    ]}
                  >
                    {/* Only front covers exist, so a blurred one lends the spine its colours. */}
                    {uri ? (
                      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={14} />
                    ) : null}
                    {/* The wrapper turns: web caps a one-line label at its parent's width. */}
                    <View
                      style={[
                        styles.turned,
                        { width: size.height - 16 },
                        // Only behind the title, so the cover's colours stay bright around it.
                        uri ? { backgroundColor: onImage.scrim } : null,
                      ]}
                    >
                      <AppText variant="label" display numberOfLines={1} align="center" style={{ color }}>
                        {entry.work.title}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <ShelfBoard />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  case: { gap: 32 },
  shelf: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP, paddingHorizontal: INSET },
  spine: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  leaning: { transform: [{ rotate: '-9deg' }], marginLeft: 16 },
  turned: { borderRadius: 3, paddingHorizontal: 4, transform: [{ rotate: '90deg' }] },
});
