import { QueryClient } from '@tanstack/react-query';

import { ApiError } from './client';

/**
 * Shared caching defaults. Library data is per-user, so the cache is cleared on
 * sign-out (see AuthProvider) rather than persisted across accounts.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          // 4xx responses are deterministic; retrying only delays the message.
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
            return false;
          }
          return failureCount < 2;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}
