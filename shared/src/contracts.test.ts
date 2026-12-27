import { describe, expect, it } from 'vitest';

import { importBookSchema } from './contracts';

const base = {
  provider: 'google_books' as const,
  externalId: 'volume-1',
  work: {
    title: 'To Kill a Mockingbird',
    authors: ['Harper Lee'],
  },
  edition: {
    isbn13: '9780061120084',
    isbn10: '0061120081',
  },
  entry: {},
};

describe('importBookSchema', () => {
  it('accepts a matching ISBN pair', () => {
    expect(importBookSchema.safeParse(base).success).toBe(true);
  });

  it('rejects an ISBN-13 with a bad checksum', () => {
    const result = importBookSchema.safeParse({
      ...base,
      edition: { isbn13: '9780061120085' },
    });
    expect(result.success).toBe(false);
  });

  it('rejects an ISBN-10 with a bad checksum', () => {
    const result = importBookSchema.safeParse({
      ...base,
      edition: { isbn10: '0061120082' },
    });
    expect(result.success).toBe(false);
  });

  it('rejects an ISBN pair that describes different editions', () => {
    const result = importBookSchema.safeParse({
      ...base,
      edition: { isbn13: '9780140328721', isbn10: '0061120081' },
    });
    expect(result.success).toBe(false);
  });

  it('allows a manual import without an ISBN', () => {
    const result = importBookSchema.safeParse({
      provider: 'manual',
      externalId: null,
      work: { title: 'A book without an ISBN', authors: [] },
      edition: {},
      entry: {},
    });
    expect(result.success).toBe(true);
  });
});
