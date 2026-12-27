import type { NormalizedIsbn } from '@folio/shared';

import {
  cleanText,
  editionFormat,
  externalId,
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

interface OpenLibraryDescription {
  value?: string;
}

interface OpenLibraryDetails {
  title?: string;
  subtitle?: string;
  authors?: { name?: string }[];
  publish_date?: string;
  publishers?: string[];
  number_of_pages?: number;
  covers?: number[];
  languages?: { key?: string }[];
  key?: string;
  works?: { key?: string }[];
  physical_format?: string;
  format?: string;
  description?: string | OpenLibraryDescription;
  subjects?: string[];
}

interface OpenLibraryBook {
  thumbnail_url?: string;
  details?: OpenLibraryDetails;
}

function coverFrom(book: OpenLibraryBook): string | null {
  const thumbnail = book.thumbnail_url?.replace(/-S\.jpg$/i, '-L.jpg');
  if (thumbnail) {
    const secure = secureUrl(thumbnail);
    if (secure) return secure;
  }

  const coverId = book.details?.covers?.find((id) => Number.isInteger(id) && id > 0);
  return coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : null;
}

function descriptionFrom(value: string | OpenLibraryDescription | undefined): string | null {
  if (typeof value === 'string') return cleanText(value, 5000);
  return cleanText(value?.value, 5000);
}

/**
 * The Open Library `details` view exposes an edition key and its work key, so
 * both external-id tables get a value. Publication facts stay on the edition.
 */
export function parseOpenLibraryResponse(
  data: unknown,
  isbn: NormalizedIsbn,
): MetadataResult | null {
  const response = data as Record<string, OpenLibraryBook> | null;
  if (!response || typeof response !== 'object') return null;

  const book = Object.values(response)[0];
  const details = book?.details;
  const title = cleanText(details?.title, 300);
  if (!book || !details || !title) return null;

  const language = externalId(details.languages?.[0]?.key);

  return {
    provider: 'open_library',
    externalId: externalId(details.key),
    workExternalId: externalId(details.works?.[0]?.key),
    work: {
      title,
      subtitle: cleanText(details.subtitle, 300),
      description: descriptionFrom(details.description),
      firstPublishedYear: null,
      authors: uniqueStrings(
        details.authors?.map((author) => author.name),
        { maxItems: 10, maxLength: 200 },
      ),
      subjects: uniqueStrings(details.subjects, { maxItems: 20, maxLength: 100 }),
      coverUrl: null,
    },
    edition: {
      title: null,
      publisher: cleanText(details.publishers?.[0], 200),
      publishedYear: yearFromDate(details.publish_date),
      format: editionFormat(details.physical_format ?? details.format),
      pageCount: positiveInt(details.number_of_pages),
      language,
      isbn10: isbn.isbn10,
      isbn13: isbn.isbn13,
      coverUrl: coverFrom(book),
    },
  };
}

export interface OpenLibraryConfig {
  fetchImpl?: FetchLike;
}

export function createOpenLibraryProvider(config: OpenLibraryConfig = {}): MetadataProvider {
  return {
    name: 'open_library',
    async lookup(isbn, options = {}) {
      const doFetch = options.fetchImpl ?? config.fetchImpl ?? globalThis.fetch;
      const params = new URLSearchParams({
        bibkeys: `ISBN:${isbn.isbn13}`,
        format: 'json',
        jscmd: 'details',
      });

      const response = await doFetch(
        `https://openlibrary.org/api/books?${params.toString()}`,
        { signal: requestSignal(options) },
      );

      if (!response.ok) {
        if (response.status === 404) return null;
        throw new MetadataProviderError(
          `Open Library returned ${response.status}.`,
          response.status,
        );
      }

      return parseOpenLibraryResponse(await response.json(), isbn);
    },
  };
}
