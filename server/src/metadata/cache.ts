import { and, eq, gt } from 'drizzle-orm';

import { withUserTx } from '../db/client';
import { metadataCache } from '../db/schema';
import type { MetadataResult } from './types';

export const METADATA_HIT_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const METADATA_MISS_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * `undefined` means no usable cache entry; `null` means the provider was asked
 * recently and had no book. The distinction keeps a miss from being re-fetched
 * on every lookup while still allowing a hit to be served from storage.
 */
export type CacheRead = MetadataResult | null | undefined;

export interface MetadataCache {
  read(userId: string, provider: string, queryHash: string): Promise<CacheRead>;
  write(
    userId: string,
    provider: string,
    queryHash: string,
    result: MetadataResult | null,
    ttlMs: number,
  ): Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isMetadataResult(value: unknown): value is MetadataResult {
  if (!isRecord(value)) return false;
  if (value.provider !== 'google_books' && value.provider !== 'open_library') return false;
  if (!isRecord(value.work) || typeof value.work.title !== 'string') return false;
  if (!isRecord(value.edition) || typeof value.edition.isbn13 !== 'string') return false;
  return true;
}

function readPayload(payload: unknown): CacheRead {
  if (!isRecord(payload) || !('result' in payload)) return undefined;
  if (payload.result === null) return null;
  return isMetadataResult(payload.result) ? payload.result : undefined;
}

export const dbMetadataCache: MetadataCache = {
  async read(userId, provider, queryHash) {
    return withUserTx(userId, async (tx) => {
      const [row] = await tx
        .select({ payload: metadataCache.payload })
        .from(metadataCache)
        .where(
          and(
            eq(metadataCache.provider, provider),
            eq(metadataCache.queryHash, queryHash),
            gt(metadataCache.expiresAt, new Date()),
          ),
        )
        .limit(1);

      return row ? readPayload(row.payload) : undefined;
    });
  },

  async write(userId, provider, queryHash, result, ttlMs) {
    const payload = { result };
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMs);

    await withUserTx(userId, async (tx) => {
      await tx
        .insert(metadataCache)
        .values({ provider, queryHash, payload, fetchedAt: now, expiresAt })
        .onConflictDoUpdate({
          target: [metadataCache.provider, metadataCache.queryHash],
          set: { payload, fetchedAt: now, expiresAt },
        });
    });
  },
};
