import type { NormalizedIsbn } from '@folio/shared';

import { getEnv } from '../env';
import { upstreamError } from '../errors';
import {
  dbMetadataCache,
  METADATA_HIT_TTL_MS,
  METADATA_MISS_TTL_MS,
  type MetadataCache,
} from './cache';
import { createGoogleBooksProvider } from './googleBooks';
import { createOpenLibraryProvider } from './openLibrary';
import type { FetchLike, MetadataProvider, MetadataResult } from './types';

export interface LookupDeps {
  providers?: MetadataProvider[];
  cache?: MetadataCache;
  fetchImpl?: FetchLike;
}

/** Bump when the parsed shape changes so old cache rows are ignored. */
const CACHE_VERSION = 'v1';

function defaultProviders(): MetadataProvider[] {
  const env = getEnv();
  return [
    createGoogleBooksProvider({ apiKey: env.GOOGLE_BOOKS_API_KEY }),
    createOpenLibraryProvider(),
  ];
}

/**
 * Resolves an ISBN through the provider chain, cheapest and most complete
 * first. Google Books is the primary source; Open Library fills the gaps and
 * also supplies work-level identifiers. Both hits and misses are cached, so a
 * book that is absent upstream is not re-queried on every keystroke.
 */
export async function lookupIsbn(
  userId: string,
  isbn: NormalizedIsbn,
  deps: LookupDeps = {},
): Promise<MetadataResult | null> {
  const providers = deps.providers ?? defaultProviders();
  const cache = deps.cache ?? dbMetadataCache;
  const queryHash = `isbn13:${isbn.isbn13}:${CACHE_VERSION}`;

  let upstreamFailed = false;

  for (const provider of providers) {
    const cached = await cache.read(userId, provider.name, queryHash);
    if (cached !== undefined) {
      if (cached) return cached;
      continue;
    }

    try {
      const result = await provider.lookup(isbn, { fetchImpl: deps.fetchImpl });
      await cache.write(
        userId,
        provider.name,
        queryHash,
        result,
        result ? METADATA_HIT_TTL_MS : METADATA_MISS_TTL_MS,
      );

      if (result) return result;
    } catch (error) {
      upstreamFailed = true;
      console.warn(
        JSON.stringify({
          level: 'warn',
          message: 'metadata provider failed',
          provider: provider.name,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }

  if (upstreamFailed) {
    throw upstreamError('Book metadata is temporarily unavailable. Try again shortly.');
  }

  return null;
}
