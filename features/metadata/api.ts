import type { MetadataLookupDto } from '@folio/shared';
import { useMutation } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api/client';

/** Looks up one ISBN on demand. The result is previewed before anything is imported. */
export function useIsbnLookup() {
  return useMutation({
    mutationFn: (isbn13: string) =>
      apiRequest<MetadataLookupDto>(`/v1/metadata/isbn/${encodeURIComponent(isbn13)}`),
  });
}
