import type {
  BookProvider,
  MetadataEditionDto,
  MetadataWorkDto,
  NormalizedIsbn,
} from '@folio/shared';

export type MetadataWork = MetadataWorkDto;
export type MetadataEdition = MetadataEditionDto;

export interface MetadataResult {
  provider: BookProvider;
  /** Provider identifier for the edition. */
  externalId: string | null;
  /** Provider identifier for the work, when one is available. */
  workExternalId: string | null;
  work: MetadataWork;
  edition: MetadataEdition;
}

export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface ProviderLookupOptions {
  fetchImpl?: FetchLike;
  signal?: AbortSignal;
}

export interface MetadataProvider {
  readonly name: 'google_books' | 'open_library';
  lookup(isbn: NormalizedIsbn, options?: ProviderLookupOptions): Promise<MetadataResult | null>;
}

/** An upstream response that means "try the fallback", not "no such book". */
export class MetadataProviderError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'MetadataProviderError';
    this.status = status;
  }
}

export const METADATA_TIMEOUT_MS = 8_000;

export function requestSignal(options: ProviderLookupOptions): AbortSignal {
  return options.signal ?? AbortSignal.timeout(METADATA_TIMEOUT_MS);
}
