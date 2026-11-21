import type { Theme as NavigationTheme } from 'expo-router';

import type { ResolvedTheme } from '@/constants/theme';

/**
 * Maps the resolved Folio theme onto the navigation theme so headers, tab bars,
 * and screen backgrounds never fall back to the default blue/white palette.
 */
export function toNavigationTheme(theme: ResolvedTheme): NavigationTheme {
  const { colors, typography } = theme;

  return {
    dark: theme.mode === 'dark',
    colors: {
      primary: colors.accent,
      background: colors.canvas,
      card: colors.canvas,
      text: colors.ink,
      border: colors.line,
      notification: colors.danger,
    },
    // Expo Google Fonts are loaded as individual faces, so the family name is
    // the weight. Setting `fontWeight` as well makes Android look for a
    // variant that does not exist.
    fonts: {
      regular: { fontFamily: typography.body.fontFamily, fontWeight: 'normal' },
      medium: { fontFamily: typography.label.fontFamily, fontWeight: 'normal' },
      bold: { fontFamily: typography.heading.fontFamily, fontWeight: 'normal' },
      heavy: { fontFamily: typography.heading.fontFamily, fontWeight: 'normal' },
    },
  };
}
