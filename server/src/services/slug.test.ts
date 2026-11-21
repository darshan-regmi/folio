import { describe, expect, it } from 'vitest';

import { slugifyShelfName, withSlugSuffix } from './slug';

const SLUG_PATTERN = /^[a-z0-9-]{1,60}$/;

describe('slugifyShelfName', () => {
  it('produces URL-safe slugs', () => {
    expect(slugifyShelfName('Winter Reads')).toBe('winter-reads');
    expect(slugifyShelfName('  Sci-Fi & Fantasy  ')).toBe('sci-fi-fantasy');
    expect(slugifyShelfName("Reader's Favourites")).toBe('readers-favourites');
  });

  it('strips accents', () => {
    expect(slugifyShelfName('Café Noir')).toBe('cafe-noir');
  });

  it('falls back for names with no usable characters', () => {
    expect(slugifyShelfName('★★★')).toBe('shelf');
  });

  it('caps length and always matches the database constraint', () => {
    const slug = slugifyShelfName('a'.repeat(200));
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug).toMatch(SLUG_PATTERN);
  });
});

describe('withSlugSuffix', () => {
  it('keeps the first attempt clean and suffixes later ones', () => {
    expect(withSlugSuffix('winter-reads', 0)).toBe('winter-reads');
    expect(withSlugSuffix('winter-reads', 1)).toBe('winter-reads-2');
    expect(withSlugSuffix('winter-reads', 9)).toBe('winter-reads-10');
  });

  it('stays within the column limit when truncating', () => {
    const suffixed = withSlugSuffix('a'.repeat(60), 11);
    expect(suffixed.length).toBeLessThanOrEqual(60);
    expect(suffixed).toMatch(SLUG_PATTERN);
  });
});
