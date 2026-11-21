import { describe, expect, it } from 'vitest';

import { normalizeIsbn } from './isbn';

describe('normalizeIsbn', () => {
  it('converts a valid ISBN-10 to its ISBN-13 pair', () => {
    expect(normalizeIsbn('0306406152')).toEqual({
      isbn13: '9780306406157',
      isbn10: '0306406152',
      source: 'isbn10',
    });
  });

  it('derives the ISBN-10 when an ISBN-13 is in the 978 range', () => {
    expect(normalizeIsbn('9780306406157')).toEqual({
      isbn13: '9780306406157',
      isbn10: '0306406152',
      source: 'isbn13',
    });
  });

  it('accepts hyphens and spaces', () => {
    expect(normalizeIsbn(' 978-0-306-40615-7 ')?.isbn13).toBe('9780306406157');
    expect(normalizeIsbn('0-306-40615-2')?.isbn13).toBe('9780306406157');
  });

  it('rejects a bad checksum', () => {
    expect(normalizeIsbn('9780306406158')).toBeNull();
    expect(normalizeIsbn('0306406153')).toBeNull();
  });

  it('rejects wrong lengths and non-numeric input', () => {
    expect(normalizeIsbn('978030640615')).toBeNull();
    expect(normalizeIsbn('not-an-isbn')).toBeNull();
    expect(normalizeIsbn('')).toBeNull();
  });

  it('has no ISBN-10 form for 979-prefixed ISBN-13 values', () => {
    const result = normalizeIsbn('9791234567896');
    expect(result?.isbn13).toBe('9791234567896');
    expect(result?.isbn10).toBeNull();
  });
});
