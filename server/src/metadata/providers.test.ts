import { normalizeIsbn } from '@folio/shared';
import { describe, expect, it } from 'vitest';

import googleFixture from './__fixtures__/google-books.json';
import openLibraryFixture from './__fixtures__/open-library.json';
import type { MetadataCache } from './cache';
import { createGoogleBooksProvider, parseGoogleBooksResponse } from './googleBooks';
import { createOpenLibraryProvider, parseOpenLibraryResponse } from './openLibrary';
import { lookupIsbn } from './service';
import type { MetadataProvider, MetadataResult } from './types';

const isbn = normalizeIsbn('9780061120084');
if (!isbn) throw new Error('fixture ISBN is invalid');

function memoryCache(): MetadataCache {
  const store = new Map<string, MetadataResult | null>();

  return {
    async read(_userId, provider, queryHash) {
      const key = `${provider}:${queryHash}`;
      return store.has(key) ? store.get(key) : undefined;
    },
    async write(_userId, provider, queryHash, result) {
      store.set(`${provider}:${queryHash}`, result);
    },
  };
}

describe('Google Books adapter', () => {
  it('parses a real volume into work and edition metadata', () => {
    const result = parseGoogleBooksResponse(googleFixture, isbn);
    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.provider).toBe('google_books');
    expect(result.externalId).toBe('ncuX8p2xLIUC');
    expect(result.workExternalId).toBeNull();

    expect(result.work.title).toBe('To Kill a Mockingbird');
    expect(result.work.authors).toEqual(['Harper Lee']);
    expect(result.work.subjects).toEqual(['Fiction']);
    // A volume is an edition, so its date must not become a work date.
    expect(result.work.firstPublishedYear).toBeNull();

    expect(result.edition.publisher).toBe('Harper Perennial Modern Classics');
    expect(result.edition.publishedYear).toBe(2006);
    expect(result.edition.pageCount).toBe(346);
    expect(result.edition.language).toBe('en');
    expect(result.edition.isbn13).toBe('9780061120084');
    expect(result.edition.isbn10).toBe('0061120081');
    expect(result.edition.coverUrl).toMatch(/^https:\/\/books\.google\.com\//);
  });

  it('returns null when Google has no volume', () => {
    expect(parseGoogleBooksResponse({ items: [] }, isbn)).toBeNull();
    expect(parseGoogleBooksResponse({}, isbn)).toBeNull();
  });

  it('sends the ISBN and optional API key to Google Books', async () => {
    let requested = '';
    const provider = createGoogleBooksProvider({
      apiKey: 'test-key',
      fetchImpl: async (input) => {
        requested = String(input);
        return new Response(JSON.stringify(googleFixture), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });

    const result = await provider.lookup(isbn);
    expect(requested).toContain('q=isbn%3A9780061120084');
    expect(requested).toContain('key=test-key');
    expect(result?.work.title).toBe('To Kill a Mockingbird');
  });

  it('turns an upstream failure into a provider error', async () => {
    const provider = createGoogleBooksProvider({
      fetchImpl: async () => new Response('quota', { status: 429 }),
    });

    await expect(provider.lookup(isbn)).rejects.toMatchObject({
      name: 'MetadataProviderError',
      status: 429,
    });
  });
});

describe('Open Library adapter', () => {
  it('parses an edition with its work identifier', () => {
    const result = parseOpenLibraryResponse(openLibraryFixture, isbn);
    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.provider).toBe('open_library');
    expect(result.externalId).toBe('OL9242848M');
    expect(result.workExternalId).toBe('OL3140822W');

    expect(result.work.title).toBe('To Kill a Mockingbird');
    expect(result.work.authors).toEqual(['Harper Lee']);
    expect(result.work.description).toContain('Mockingbird');
    expect(result.work.firstPublishedYear).toBeNull();

    expect(result.edition.publisher).toBe('Harper Perennial Modern Classics');
    expect(result.edition.publishedYear).toBe(2006);
    expect(result.edition.pageCount).toBe(323);
    expect(result.edition.format).toBe('paperback');
    expect(result.edition.language).toBe('eng');
    expect(result.edition.isbn13).toBe('9780061120084');
    expect(result.edition.isbn10).toBe('0061120081');
    expect(result.edition.coverUrl).toMatch(/^https:\/\/covers\.openlibrary\.org\//);
  });

  it('returns null for an unknown ISBN', () => {
    expect(parseOpenLibraryResponse({}, isbn)).toBeNull();
  });

  it('treats a 404 as no match', async () => {
    const provider = createOpenLibraryProvider({
      fetchImpl: async () => new Response('', { status: 404 }),
    });

    await expect(provider.lookup(isbn)).resolves.toBeNull();
  });
});

describe('metadata fallback chain', () => {
  const openLibraryResult = parseOpenLibraryResponse(openLibraryFixture, isbn);
  if (!openLibraryResult) throw new Error('fixture did not parse');

  it('falls back to Open Library when Google fails', async () => {
    const providers: MetadataProvider[] = [
      {
        name: 'google_books',
        async lookup() {
          throw new Error('Google is down');
        },
      },
      {
        name: 'open_library',
        async lookup() {
          return openLibraryResult;
        },
      },
    ];

    const result = await lookupIsbn('user-1', isbn, {
      providers,
      cache: memoryCache(),
    });

    expect(result?.provider).toBe('open_library');
    expect(result?.work.title).toBe('To Kill a Mockingbird');
  });

  it('returns null when every provider has no match', async () => {
    const providers: MetadataProvider[] = [
      { name: 'google_books', async lookup() { return null; } },
      { name: 'open_library', async lookup() { return null; } },
    ];

    await expect(
      lookupIsbn('user-1', isbn, { providers, cache: memoryCache() }),
    ).resolves.toBeNull();
  });

  it('caches a miss so a second lookup does not re-query upstream', async () => {
    let calls = 0;
    const providers: MetadataProvider[] = [
      {
        name: 'google_books',
        async lookup() {
          calls += 1;
          return null;
        },
      },
      {
        name: 'open_library',
        async lookup() {
          calls += 1;
          return null;
        },
      },
    ];
    const cache = memoryCache();

    expect(await lookupIsbn('user-1', isbn, { providers, cache })).toBeNull();
    expect(await lookupIsbn('user-1', isbn, { providers, cache })).toBeNull();
    expect(calls).toBe(2);
  });

  it('surfaces an upstream error when no provider can answer', async () => {
    const providers: MetadataProvider[] = [
      {
        name: 'google_books',
        async lookup() {
          throw new Error('Google is down');
        },
      },
      {
        name: 'open_library',
        async lookup() {
          throw new Error('Open Library is down');
        },
      },
    ];

    await expect(
      lookupIsbn('user-1', isbn, { providers, cache: memoryCache() }),
    ).rejects.toMatchObject({ status: 502, code: 'upstream_error' });
  });
});
