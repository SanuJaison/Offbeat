import { useQuery } from '@tanstack/react-query';

import { fetchPlace, fetchPlaceOptions, fetchPlaces } from '../api/places.api';

export function usePlaceOptions() {
  return useQuery({
    queryKey: ['place-options'],
    queryFn: fetchPlaceOptions,
    staleTime: 24 * 60 * 60 * 1000,
  });
}

export function usePlaces(filters) {
  return useQuery({
    queryKey: ['places', filters],
    queryFn: () => fetchPlaces(filters),
    // Keep the previous results on screen while a new filter loads.
    placeholderData: (previous) => previous,
  });
}

export function usePlace(slug) {
  return useQuery({
    queryKey: ['place', slug],
    queryFn: () => fetchPlace(slug),
    enabled: Boolean(slug),
  });
}
