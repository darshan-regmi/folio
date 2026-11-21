const CURSOR_PREFIX = 'o';

/**
 * Offset cursor. A personal library is small enough that offset pagination is
 * simpler and more predictable than keyset pagination across four sort orders.
 */
export function encodeCursor(offset: number): string {
  return Buffer.from(`${CURSOR_PREFIX}:${offset}`, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string | undefined): number {
  if (!cursor) return 0;

  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const [prefix, value] = raw.split(':');
    if (prefix !== CURSOR_PREFIX) return 0;

    const offset = Number(value);
    return Number.isInteger(offset) && offset >= 0 ? offset : 0;
  } catch {
    return 0;
  }
}
