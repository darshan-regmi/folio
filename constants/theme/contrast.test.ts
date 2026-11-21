import { describe, expect, it } from 'vitest';

import { contrastRatio } from './contrast';
import { THEMES, THEME_ORDER, type Palette, type ThemeMode } from './index';

const AA_BODY = 4.5;
const AA_LARGE = 3;

const MODES: ThemeMode[] = ['light', 'dark'];

function eachPalette(): { label: string; palette: Palette }[] {
  return THEME_ORDER.flatMap((id) =>
    MODES.map((mode) => ({ label: `${id}/${mode}`, palette: THEMES[id][mode] })),
  );
}

describe('theme palettes', () => {
  it.each(eachPalette())('$label keeps body text readable', ({ palette }) => {
    expect(contrastRatio(palette.ink, palette.canvas)).toBeGreaterThanOrEqual(AA_BODY);
    expect(contrastRatio(palette.ink, palette.surface)).toBeGreaterThanOrEqual(AA_BODY);
    expect(contrastRatio(palette.ink, palette.surfaceRaised)).toBeGreaterThanOrEqual(AA_BODY);
  });

  it.each(eachPalette())('$label keeps secondary text readable', ({ palette }) => {
    expect(contrastRatio(palette.inkMuted, palette.canvas)).toBeGreaterThanOrEqual(AA_BODY);
    expect(contrastRatio(palette.inkMuted, palette.surface)).toBeGreaterThanOrEqual(AA_BODY);
  });

  it.each(eachPalette())('$label keeps accent text on canvas readable', ({ palette }) => {
    // Accent is used for links and active labels at body size.
    expect(contrastRatio(palette.accent, palette.canvas)).toBeGreaterThanOrEqual(AA_BODY);
  });

  it.each(eachPalette())('$label keeps label text on accent buttons readable', ({ palette }) => {
    expect(contrastRatio(palette.accentInk, palette.accent)).toBeGreaterThanOrEqual(AA_BODY);
  });

  it.each(eachPalette())('$label keeps accent text on soft accent readable', ({ palette }) => {
    expect(contrastRatio(palette.accent, palette.accentSoft)).toBeGreaterThanOrEqual(AA_BODY);
  });

  it.each(eachPalette())('$label keeps danger text readable', ({ palette }) => {
    expect(contrastRatio(palette.danger, palette.canvas)).toBeGreaterThanOrEqual(AA_BODY);
  });

  it.each(eachPalette())('$label keeps inactive tab items identifiable', ({ palette }) => {
    expect(contrastRatio(palette.tabInactive, palette.canvas)).toBeGreaterThanOrEqual(AA_LARGE);
  });

  it.each(eachPalette())('$label keeps dividers visible against the canvas', ({ palette }) => {
    expect(contrastRatio(palette.line, palette.canvas)).toBeGreaterThanOrEqual(1.1);
  });

  it.each(eachPalette())('$label gives covers a surface distinct from the page', ({ palette }) => {
    expect(contrastRatio(palette.coverSurface, palette.canvas)).toBeGreaterThanOrEqual(1.02);
  });
});
