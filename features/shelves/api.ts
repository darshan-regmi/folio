import type { ShelfCreate, ShelfDetailDto, ShelfSummaryDto, ShelfUpdate } from '@folio/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/keys';

export function useShelves() {
  return useQuery({
    queryKey: queryKeys.shelves,
    queryFn: () => apiRequest<ShelfSummaryDto[]>('/v1/shelves'),
  });
}

export function useCreateShelf() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ShelfCreate) =>
      apiRequest<ShelfSummaryDto>('/v1/shelves', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.shelves }),
  });
}

export function useUpdateShelf() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ShelfUpdate }) =>
      apiRequest<void>(`/v1/shelves/${id}`, { method: 'PATCH', body: patch }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.shelves });
      void queryClient.invalidateQueries({ queryKey: queryKeys.library.all });
    },
  });
}

export function useShelf(id: string) {
  return useQuery({
    queryKey: [...queryKeys.shelves, id],
    queryFn: () => apiRequest<ShelfDetailDto>(`/v1/shelves/${id}`),
  });
}

export function useDeleteShelf() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/v1/shelves/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => {
      // Dropped first, so the invalidation below does not refetch a deleted shelf.
      queryClient.removeQueries({ queryKey: [...queryKeys.shelves, id] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.shelves });
      void queryClient.invalidateQueries({ queryKey: queryKeys.library.all });
    },
  });
}

/** Membership and order. Both shelf counts and book lists change with either. */
function useShelfMutation<T>(mutationFn: (input: T) => Promise<void>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.shelves }),
        queryClient.invalidateQueries({ queryKey: queryKeys.library.all }),
      ]),
  });
}

export function useSetOnShelf() {
  return useShelfMutation(
    ({ shelfId, entryId, on }: { shelfId: string; entryId: string; on: boolean }) =>
      on
        ? apiRequest<void>(`/v1/shelves/${shelfId}/entries`, {
            method: 'POST',
            body: { libraryEntryId: entryId },
          })
        : apiRequest<void>(`/v1/shelves/${shelfId}/entries/${entryId}`, { method: 'DELETE' }),
  );
}

export function useReorderShelf() {
  return useShelfMutation(
    ({ shelfId, orderedEntryIds }: { shelfId: string; orderedEntryIds: string[] }) =>
      apiRequest<void>(`/v1/shelves/${shelfId}/entries/reorder`, {
        method: 'PATCH',
        body: { orderedEntryIds },
      }),
  );
}
