export const spacing = {
  '2xs': 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
  '4xl': 64,
} as const;

export type SpacingScale = typeof spacing;

export const radiiByScale = {
  soft: { xs: 4, sm: 8, md: 12, lg: 18, xl: 26, pill: 999 },
  crisp: { xs: 2, sm: 4, md: 8, lg: 12, xl: 16, pill: 999 },
  round: { xs: 6, sm: 12, md: 18, lg: 26, xl: 34, pill: 999 },
} as const;

export const motion = {
  fast: 140,
  base: 220,
  slow: 340,
} as const;

export const fontFamilies = {
  serif: 'Newsreader_400Regular',
  serifSemibold: 'Newsreader_600SemiBold',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemibold: 'Inter_600SemiBold',
} as const;

export interface TypeStyle {
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  family: 'display' | 'displaySemibold' | 'body' | 'bodyMedium' | 'bodySemibold';
}

/**
 * One type scale for every theme. Themes change the display family, never the
 * scale, so layouts stay stable when a reader switches designs.
 */
export const typeScale = {
  hero: { fontSize: 44, lineHeight: 50, letterSpacing: -1.1, family: 'displaySemibold' },
  display: { fontSize: 34, lineHeight: 40, letterSpacing: -0.7, family: 'display' },
  title: { fontSize: 26, lineHeight: 32, letterSpacing: -0.4, family: 'display' },
  heading: { fontSize: 20, lineHeight: 26, letterSpacing: -0.2, family: 'display' },
  body: { fontSize: 16, lineHeight: 24, family: 'body' },
  bodySmall: { fontSize: 14, lineHeight: 20, family: 'body' },
  label: { fontSize: 13, lineHeight: 18, letterSpacing: 0.2, family: 'bodyMedium' },
  caption: { fontSize: 12, lineHeight: 16, letterSpacing: 0.3, family: 'body' },
  overline: { fontSize: 11, lineHeight: 14, letterSpacing: 1.1, family: 'bodyMedium' },
} as const satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof typeScale;

export const layout = {
  maxContentWidth: 1180,
  gridGutter: 20,
  coverAspectRatio: 2 / 3,
} as const;

/** For text laid over artwork, whose colour no theme can predict. */
export const onImage = { scrim: 'rgba(0, 0, 0, 0.55)', ink: '#FFFFFF' } as const;

/** Cover colours for the invented books on the welcome screen. */
export const sampleCovers = [
  { background: '#2F6B4F', ink: '#F4F1E8' },
  { background: '#2E7E93', ink: '#FFFFFF' },
  { background: '#F2C6C2', ink: '#5A1E28' },
  { background: '#C7462C', ink: '#FFF3DC' },
] as const;
