import type { ProfileDto, ProfileUpdate } from '@folio/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/keys';

export function useProfile(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.profile,
    queryFn: () => apiRequest<ProfileDto>('/v1/me'),
    enabled: options.enabled ?? true,
    staleTime: 60_000,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (patch: ProfileUpdate) =>
      apiRequest<ProfileDto>('/v1/me', { method: 'PATCH', body: patch }),
    onSuccess: async (profile) => {
      // An older in-flight fetch must not overwrite what was just saved.
      await queryClient.cancelQueries({ queryKey: queryKeys.profile });
      queryClient.setQueryData(queryKeys.profile, profile);
    },
  });
}
