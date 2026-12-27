import type { EditionFormat } from '@folio/shared';

/** Trims provider text and enforces the limits accepted by `importBookSchema`. */
export function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

/** Extracts a plausible publication year from "1988", "1988-10-01", or "October 1, 1988". */
export function yearFromDate(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = value.match(/\b(\d{4})\b/);
  if (!match?.[1]) return null;

  const year = Number(match[1]);
  return year >= 1 && year <= 3000 ? year : null;
}

/** Provider covers are sometimes http; the app must not load mixed content. */
export function secureUrl(value: unknown, maxLength = 2000): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const upgraded = trimmed.replace(/^http:\/\//i, 'https://');
  if (upgraded.length > maxLength) return null;

  try {
    const url = new URL(upgraded);
    return url.protocol === 'https:' ? upgraded : null;
  } catch {
    return null;
  }
}

export function uniqueStrings(
  values: unknown,
  options: { maxItems: number; maxLength: number },
): string[] {
  if (!Array.isArray(values)) return [];

  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const text = cleanText(value, options.maxLength);
    if (!text) continue;

    const key = text.toLowerCase();
    if (seen.has(key)) continue;

    seen.add(key);
    result.push(text);
    if (result.length >= options.maxItems) break;
  }

  return result;
}

/** Turns "/works/OL45804W" into "OL45804W"; keeps opaque ids unchanged. */
export function externalId(value: unknown): string | null {
  const text = cleanText(value, 200);
  if (!text) return null;
  const segment = text.split('/').filter(Boolean).at(-1);
  return segment ? segment.slice(0, 200) : null;
}

export function positiveInt(value: unknown): number | null {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 100_000) return null;
  return number;
}

const FORMAT_MATCHERS: { pattern: RegExp; format: EditionFormat }[] = [
  { pattern: /audio/i, format: 'audiobook' },
  { pattern: /e-?book|electronic|digital/i, format: 'ebook' },
  { pattern: /hardcover|hardback|hard-?cover/i, format: 'hardcover' },
  { pattern: /paperback|softcover|soft-?cover|mass market/i, format: 'paperback' },
];

/** Maps a provider's free-text format without inventing one when it is unknown. */
export function editionFormat(value: unknown): EditionFormat {
  if (typeof value !== 'string') return 'other';
  const match = FORMAT_MATCHERS.find((candidate) => candidate.pattern.test(value));
  return match?.format ?? 'other';
}
