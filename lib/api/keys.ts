import type {
  LibrarySortMode,
  OwnershipStatus,
  ReadingStatus,
} from '@folio/shared';

export const queryKeys = {
  profile: ['profile'] as const,
  shelves: ['shelves'] as const,
  library: {
    all: ['library'] as const,
    list: (filters: LibraryFilters) => ['library', 'list', filters] as const,
    detail: (id: string) => ['library', 'detail', id] as const,
  },
};

export interface LibraryFilters {
  status?: ReadingStatus;
  ownership?: OwnershipStatus;
  shelfId?: string;
  sort?: LibrarySortMode;
  limit?: number;
}

export function buildLibraryPath(filters: LibraryFilters, cursor?: string | null): string {
  const params: string[] = [];

  const add = (key: string, value: string | number | undefined) => {
    if (value === undefined) return;
    params.push(`${key}=${encodeURIComponent(String(value))}`);
  };

  add('status', filters.status);
  add('ownership', filters.ownership);
  add('shelfId', filters.shelfId);
  add('sort', filters.sort);
  add('limit', filters.limit);
  if (cursor) add('cursor', cursor);

  return params.length > 0 ? `/v1/library?${params.join('&')}` : '/v1/library';
}
