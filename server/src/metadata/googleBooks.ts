import type { NormalizedIsbn } from '@folio/shared';

import {
  cleanText,
  positiveInt,
  secureUrl,
  uniqueStrings,
  yearFromDate,
} from './normalize';
import {
  MetadataProviderError,
  requestSignal,
  type FetchLike,
  type MetadataProvider,
  type MetadataResult,
} from './types';

interface GoogleVolumeInfo {
  title?: string;
  subtitle?: string;
  authors?: string[];
  publisher?: string;
  publishedDate?: string;
  description?: string;
  pageCount?: number;
  categories?: string[];
  language?: string;
  imageLinks?: {
    smallThumbnail?: string;
    thumbnail?: string;
    medium?: string;
    large?: string;
  };
}

interface GoogleVolume {
  id?: string;
  volumeInfo?: GoogleVolumeInfo;
}

interface GoogleBooksResponse {
  items?: GoogleVolume[];
}

/**
 * Google Books volumes are editions, not works, so the volume id is stored as
 * the edition's external id. The volume's publication date is also an edition
 * fact; `firstPublishedYear` stays null rather than guessing a work date.
 */
export function parseGoogleBooksResponse(
  data: unknown,
  isbn: NormalizedIsbn,
): MetadataResult | null {
  const response = data as GoogleBooksResponse | null;
  const volume = response?.items?.[0];
  const info = volume?.volumeInfo;

  const title = cleanText(info?.title, 300);
  if (!title) return null;

  const coverUrl = secureUrl(
    info?.imageLinks?.thumbnail ??
      info?.imageLinks?.large ??
      info?.imageLinks?.medium ??
      info?.imageLinks?.smallThumbnail,
  );

  return {
    provider: 'google_books',
    externalId: cleanText(volume?.id, 200),
    workExternalId: null,
    work: {
      title,
      subtitle: cleanText(info?.subtitle, 300),
      description: cleanText(info?.description, 5000),
      firstPublishedYear: null,
      authors: uniqueStrings(info?.authors, { maxItems: 10, maxLength: 200 }),
      subjects: uniqueStrings(info?.categories, { maxItems: 20, maxLength: 100 }),
      coverUrl: null,
    },
    edition: {
      title: null,
      publisher: cleanText(info?.publisher, 200),
      publishedYear: yearFromDate(info?.publishedDate),
      format: 'other',
      pageCount: positiveInt(info?.pageCount),
      language: cleanText(info?.language, 35),
      isbn10: isbn.isbn10,
      isbn13: isbn.isbn13,
      coverUrl,
    },
  };
}

export interface GoogleBooksConfig {
  apiKey?: string;
  fetchImpl?: FetchLike;
}

export function createGoogleBooksProvider(config: GoogleBooksConfig = {}): MetadataProvider {
  return {
    name: 'google_books',
    async lookup(isbn, options = {}) {
      const doFetch = options.fetchImpl ?? config.fetchImpl ?? globalThis.fetch;
      const params = new URLSearchParams({
        q: `isbn:${isbn.isbn13}`,
        maxResults: '1',
        printType: 'books',
      });
      if (config.apiKey) params.set('key', config.apiKey);

      const response = await doFetch(
        `https://www.googleapis.com/books/v1/volumes?${params.toString()}`,
        { signal: requestSignal(options) },
      );

      if (!response.ok) {
        if (response.status === 404) return null;
        throw new MetadataProviderError(
          `Google Books returned ${response.status}.`,
          response.status,
        );
      }

      return parseGoogleBooksResponse(await response.json(), isbn);
    },
  };
}
