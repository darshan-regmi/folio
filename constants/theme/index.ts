import type { Appearance, ThemeId } from '@folio/shared';

import { THEMES, THEME_ORDER, type Palette, type ThemeDefinition } from './palettes';
import {
  fontFamilies,
  layout,
  motion,
  radiiByScale,
  spacing,
  typeScale,
  type TypeVariant,
} from './tokens';

export { THEMES, THEME_ORDER };
export type { Palette, ThemeDefinition };

export type ThemeMode = 'light' | 'dark';

export interface ResolvedTypography {
  hero: { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
  display: { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
  title: { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
  heading: { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
  body: { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
  bodySmall: { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
  label: { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
  caption: { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
  overline: { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
}

export interface ResolvedTheme {
  id: ThemeId;
  name: string;
  description: string;
  mode: ThemeMode;
  colors: Palette;
  typography: ResolvedTypography;
  radii: (typeof radiiByScale)[keyof typeof radiiByScale];
  spacing: typeof spacing;
  layout: typeof layout;
  motion: typeof motion;
}

const DISPLAY_FAMILIES = {
  serif: { display: fontFamilies.serif, displaySemibold: fontFamilies.serifSemibold },
  sans: { display: fontFamilies.sansMedium, displaySemibold: fontFamilies.sansSemibold },
} as const;

const BODY_FAMILIES = {
  body: fontFamilies.sans,
  bodyMedium: fontFamilies.sansMedium,
  bodySemibold: fontFamilies.sansSemibold,
} as const;

function resolveFamily(
  family: (typeof typeScale)[TypeVariant]['family'],
  display: 'serif' | 'sans',
): string {
  switch (family) {
    case 'display':
      return DISPLAY_FAMILIES[display].display;
    case 'displaySemibold':
      return DISPLAY_FAMILIES[display].displaySemibold;
    default:
      return BODY_FAMILIES[family];
  }
}

function resolveTypography(display: 'serif' | 'sans'): ResolvedTypography {
  return {
    hero: resolveVariant('hero', display),
    display: resolveVariant('display', display),
    title: resolveVariant('title', display),
    heading: resolveVariant('heading', display),
    body: resolveVariant('body', display),
    bodySmall: resolveVariant('bodySmall', display),
    label: resolveVariant('label', display),
    caption: resolveVariant('caption', display),
    overline: resolveVariant('overline', display),
  };
}

function resolveVariant(variant: TypeVariant, display: 'serif' | 'sans') {
  const style = typeScale[variant];
  return {
    fontFamily: resolveFamily(style.family, display),
    fontSize: style.fontSize,
    lineHeight: style.lineHeight,
    letterSpacing: 'letterSpacing' in style ? style.letterSpacing : 0,
  };
}

/**
 * Resolves a theme id and colour mode into the single shape components consume.
 * Every theme shares one type scale, spacing scale, and layout; they differ in
 * palette, display family, and corner radius.
 */
export function resolveTheme(id: ThemeId, mode: ThemeMode): ResolvedTheme {
  const definition = THEMES[id] ?? THEMES.paper;

  return {
    id: definition.id,
    name: definition.name,
    description: definition.description,
    mode,
    colors: definition[mode],
    typography: resolveTypography(definition.displayFamily),
    radii: radiiByScale[definition.radiusScale],
    spacing,
    layout,
    motion,
  };
}

/**
 * Turns the stored appearance preference into a concrete mode. `system` follows
 * the OS setting, defaulting to light when the platform reports nothing.
 */
export function resolveMode(appearance: Appearance, systemMode: ThemeMode | null | undefined): ThemeMode {
  if (appearance === 'light' || appearance === 'dark') return appearance;
  return systemMode === 'dark' ? 'dark' : 'light';
}

export function isThemeId(value: string): value is ThemeId {
  return (THEME_ORDER as string[]).includes(value);
}
