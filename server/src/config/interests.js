/**
 * The interest catalog. One source of truth: the API validates against it and the
 * app fetches it for the profile editor, so the two can never drift apart.
 */
export const INTERESTS = [
  { key: 'coffee', label: 'Coffee' },
  { key: 'street_food', label: 'Street food' },
  { key: 'live_music', label: 'Live music' },
  { key: 'art', label: 'Art & design' },
  { key: 'books', label: 'Bookshops' },
  { key: 'nature', label: 'Nature' },
  { key: 'beaches', label: 'Beaches' },
  { key: 'hiking', label: 'Hiking' },
  { key: 'photography', label: 'Photography' },
  { key: 'nightlife', label: 'Nightlife' },
  { key: 'markets', label: 'Markets' },
  { key: 'heritage', label: 'Heritage' },
  { key: 'fitness', label: 'Fitness' },
  { key: 'cinema', label: 'Cinema' },
  { key: 'games', label: 'Games' },
];

export const INTEREST_KEYS = new Set(INTERESTS.map((interest) => interest.key));

export const MAX_INTERESTS = 10;
