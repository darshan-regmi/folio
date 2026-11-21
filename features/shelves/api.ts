import type { ShelfCreate, ShelfSummaryDto, ShelfUpdate } from '@folio/shared';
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

export function useDeleteShelf() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/v1/shelves/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.shelves });
      void queryClient.invalidateQueries({ queryKey: queryKeys.library.all });
    },
  });
}
