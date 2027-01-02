import { describe, expect, it } from 'vitest';

import { packShelves, spineSize } from './spines';

describe('bookcase spines', () => {
  it('starts a new shelf when the next spine will not fit', () => {
    expect(packShelves([40, 40, 40], (w) => w, 83, 3)).toEqual([[40, 40], [40]]);
  });

  it('gives an over-wide item its own shelf and handles none', () => {
    expect(packShelves([90, 10], (w) => w, 50, 3)).toEqual([[90], [10]]);
    expect(packShelves([], () => 1, 50, 3)).toEqual([]);
  });

  it('draws the same book the same way', () => {
    expect(spineSize('abc')).toEqual(spineSize('abc'));
  });
});
