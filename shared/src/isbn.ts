const ISBN10_PATTERN = /^[0-9]{9}[0-9X]$/;
const ISBN13_PATTERN = /^[0-9]{13}$/;

export type IsbnSource = 'isbn10' | 'isbn13';

export interface NormalizedIsbn {
  /** Canonical 13 digit form. Unique per edition. */
  isbn13: string;
  /** 10 digit form when the ISBN-13 is in the 978 range, otherwise null. */
  isbn10: string | null;
  source: IsbnSource;
}

export function isValidIsbn10(value: string): boolean {
  if (!ISBN10_PATTERN.test(value)) return false;

  let sum = 0;
  for (let index = 0; index < 10; index += 1) {
    const character = value[index];
    const digit = character === 'X' ? 10 : Number(character);
    sum += (10 - index) * digit;
  }

  return sum % 11 === 0;
}

export function isValidIsbn13(value: string): boolean {
  if (!ISBN13_PATTERN.test(value)) return false;
  return isbn13CheckDigit(value.slice(0, 12)) === Number(value[12]);
}

/** Weighted modulo-10 check digit used by ISBN-13 (and EAN). */
export function isbn13CheckDigit(first12: string): number {
  let sum = 0;
  for (let index = 0; index < 12; index += 1) {
    sum += Number(first12[index]) * (index % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
}

/** Weighted modulo-11 check character used by ISBN-10. */
export function isbn10CheckCharacter(first9: string): string {
  let sum = 0;
  for (let index = 0; index < 9; index += 1) {
    sum += (10 - index) * Number(first9[index]);
  }
  const remainder = (11 - (sum % 11)) % 11;
  return remainder === 10 ? 'X' : String(remainder);
}

function toIsbn10(isbn13: string): string {
  const first9 = isbn13.slice(3, 12);
  return `${first9}${isbn10CheckCharacter(first9)}`;
}

function toIsbn13(isbn10: string): string {
  const first12 = `978${isbn10.slice(0, 9)}`;
  return `${first12}${isbn13CheckDigit(first12)}`;
}

/**
 * Cleans and validates any ISBN input, returning the canonical pair.
 * Returns null for malformed input, wrong length, or a failed checksum.
 */
export function normalizeIsbn(input: string): NormalizedIsbn | null {
  const cleaned = input.replace(/[\s-]/g, '').toUpperCase();

  if (ISBN10_PATTERN.test(cleaned)) {
    if (!isValidIsbn10(cleaned)) return null;
    return { isbn13: toIsbn13(cleaned), isbn10: cleaned, source: 'isbn10' };
  }

  if (ISBN13_PATTERN.test(cleaned)) {
    if (!isValidIsbn13(cleaned)) return null;
    const isbn10 = cleaned.startsWith('978') ? toIsbn10(cleaned) : null;
    return { isbn13: cleaned, isbn10, source: 'isbn13' };
  }

  return null;
}
