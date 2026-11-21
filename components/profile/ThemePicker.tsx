import type { ThemeId } from '@folio/shared';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/components/theme/ThemeProvider';
import { AppText } from '@/components/ui';
import { THEMES, THEME_ORDER } from '@/constants/theme';

/**
 * Theme previews are drawn with each theme's light palette regardless of the
 * current mode, so the card shows the design itself rather than a dimmed copy.
 */
export function ThemePicker({ onSelect }: { onSelect?: (themeId: ThemeId) => void } = {}) {
  const { theme, themeId, setThemeId } = useTheme();
  const select = onSelect ?? setThemeId;

  return (
    <View style={styles.grid}>
      {THEME_ORDER.map((id) => {
        const definition = THEMES[id];
        const palette = definition.light;
        const selected = id === themeId;

        return (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${definition.name} theme`}
            onPress={() => select(id as ThemeId)}
            style={[
              styles.card,
              {
                borderColor: selected ? theme.colors.accent : theme.colors.line,
                borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
                borderRadius: theme.radii.md,
                backgroundColor: palette.canvas,
              },
              selected ? styles.selected : null,
            ]}
          >
            <View style={[styles.preview, { backgroundColor: palette.surface }]}>
              <AppText
                style={{
                  fontFamily:
                    definition.displayFamily === 'serif'
                      ? 'Newsreader_600SemiBold'
                      : 'Inter_600SemiBold',
                  fontSize: 22,
                  lineHeight: 26,
                  color: palette.ink,
                }}
              >
                Aa
              </AppText>
              <View style={[styles.swatch, { backgroundColor: palette.accent }]} />
            </View>
            <AppText
              variant="label"
              style={{ color: palette.ink, paddingHorizontal: 10, paddingBottom: 8 }}
            >
              {definition.name}
            </AppText>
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
    gap: 10,
  },
  card: {
    width: 132,
    overflow: 'hidden',
  },
  selected: {
    // Selection reads through border weight and colour; no extra chrome.
  },
  preview: {
    margin: 8,
    marginBottom: 6,
    borderRadius: 6,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 62,
  },
  swatch: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
});
