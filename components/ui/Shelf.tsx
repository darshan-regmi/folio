import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';

/** The plank books stand on. Folio's one recurring shape. */
export function ShelfBoard() {
  const { theme } = useTheme();

  return (
    <View aria-hidden>
      <View style={[styles.top, { backgroundColor: theme.colors.inkSubtle }]} />
      <View style={[styles.lip, { backgroundColor: theme.colors.line }]} />
    </View>
  );
}

const MAX_SPINES = 14;

/**
 * One spine per book, so a fuller shelf looks fuller. Sizes come from the seed,
 * which keeps a shelf looking the same every time it is drawn.
 */
export function Spines({ count, seed }: { count: number; seed: string }) {
  const { theme } = useTheme();
  const { accent, ink, inkMuted, inkSubtle, accentSoft } = theme.colors;
  const tones = [accent, ink, accentSoft, inkSubtle, inkMuted];
  const hash = [...seed].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  const shown = Math.min(count, MAX_SPINES);

  return (
    <View aria-hidden>
      <View style={styles.spines}>
        {Array.from({ length: shown }, (_, index) => {
          const mix = (hash >>> (index % 16)) + index * 7;
          return (
            <View
              key={index}
              style={[
                styles.spine,
                {
                  height: 40 + (mix % 5) * 6,
                  width: 12 + (mix % 3) * 4,
                  backgroundColor: tones[mix % tones.length],
                },
                index === shown - 1 && shown > 2 ? styles.leaning : null,
              ]}
            />
          );
        })}
      </View>
      <ShelfBoard />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { height: 5, borderRadius: 2, opacity: 0.6 },
  lip: { height: 4, marginHorizontal: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  spines: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 66, paddingHorizontal: 8 },
  spine: { borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  leaning: { transform: [{ rotate: '-12deg' }], marginLeft: 8 },
});
