import type {
  ImportBookInput,
  LibraryEntryDto,
  LibraryEntryUpdate,
  PageDto,
  ProgressUpdate,
} from '@folio/shared';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';

import { apiRequest } from '@/lib/api/client';
import { buildLibraryPath, queryKeys, type LibraryFilters } from '@/lib/api/keys';

export function useLibrary(filters: LibraryFilters = {}) {
  return useInfiniteQuery({
    queryKey: queryKeys.library.list(filters),
    queryFn: ({ pageParam }) =>
      apiRequest<PageDto<LibraryEntryDto>>(buildLibraryPath(filters, pageParam)),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

/** Replaces one entry in every cached library page without refetching. */
function patchCachedEntry(queryClient: QueryClient, entry: LibraryEntryDto) {
  queryClient.setQueryData(queryKeys.library.detail(entry.id), entry);
  queryClient.setQueriesData<InfiniteData<PageDto<LibraryEntryDto>>>(
    { queryKey: queryKeys.library.all },
    (data) => {
      if (!data) return data;
      return {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.map((item) => (item.id === entry.id ? entry : item)),
        })),
      };
    },
  );
}

export function useLibraryEntry(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.library.detail(id ?? ''),
    queryFn: () => apiRequest<LibraryEntryDto>(`/v1/library/${id}`),
    enabled: Boolean(id),
  });
}

export function useImportBook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ImportBookInput) =>
      apiRequest<LibraryEntryDto>('/v1/library', { method: 'POST', body: input }),
    onSuccess: (entry) => {
      queryClient.setQueryData(queryKeys.library.detail(entry.id), entry);
      void queryClient.invalidateQueries({ queryKey: queryKeys.library.all });
    },
  });
}

export function useUpdateLibraryEntry() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: LibraryEntryUpdate }) =>
      apiRequest<LibraryEntryDto>(`/v1/library/${id}`, { method: 'PATCH', body: patch }),
    onSuccess: (entry) => patchCachedEntry(queryClient, entry),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.library.all }),
  });
}

export function useUpdateProgress() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, progress }: { id: string; progress: ProgressUpdate }) =>
      apiRequest<LibraryEntryDto>(`/v1/library/${id}/progress`, {
        method: 'POST',
        body: progress,
      }),
    onSuccess: (entry) => patchCachedEntry(queryClient, entry),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.library.all }),
  });
}

export function useRemoveLibraryEntry() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/v1/library/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.library.detail(id) });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.library.all }),
  });
}
