import { useQuery } from '@tanstack/react-query';

import { fetchInterests } from '../api/users.api';

/** The catalog changes rarely, so it stays fresh for a day. */
export function useInterests() {
  return useQuery({
    queryKey: ['interests'],
    queryFn: fetchInterests,
    staleTime: 24 * 60 * 60 * 1000,
  });
}

/** Maps stored keys to readable labels, with a sensible fallback. */
export function labelForInterest(key, catalog = []) {
  return catalog.find((interest) => interest.key === key)?.label ?? key.replace(/_/g, ' ');
}
