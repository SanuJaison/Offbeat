/**
 * Catalogues shared by the API validator and the app's Explore filters.
 * Labels live here so the client never has to guess how a key should read.
 */
export const CATEGORIES = [
  { key: 'cafe', label: 'Cafe' },
  { key: 'restaurant', label: 'Restaurant' },
  { key: 'beach', label: 'Beach' },
  { key: 'park', label: 'Park' },
  { key: 'museum', label: 'Museum' },
  { key: 'gallery', label: 'Gallery' },
  { key: 'bookstore', label: 'Bookshop' },
  { key: 'market', label: 'Market' },
  { key: 'heritage', label: 'Heritage' },
  { key: 'viewpoint', label: 'Viewpoint' },
  { key: 'nature', label: 'Nature' },
  { key: 'temple', label: 'Temple' },
  { key: 'nightlife', label: 'Nightlife' },
  { key: 'other', label: 'Somewhere else' },
];

export const BUDGETS = [
  { key: 'free', label: 'Free' },
  { key: 'budget', label: 'Budget' },
  { key: 'mid', label: 'Mid-range' },
  { key: 'splurge', label: 'Splurge' },
];

export const ENVIRONMENTS = [
  { key: 'outdoor', label: 'Outdoor' },
  { key: 'indoor', label: 'Indoor' },
  { key: 'both', label: 'Indoor or outdoor' },
];

// Must stay in step with mobile/src/theme/moods.js.
export const MOODS = [
  { key: 'peaceful', label: 'Peaceful' },
  { key: 'adventurous', label: 'Adventurous' },
  { key: 'romantic', label: 'Romantic' },
  { key: 'social', label: 'Social' },
  { key: 'solo', label: 'Solo time' },
  { key: 'food', label: 'Food craving' },
  { key: 'productive', label: 'Productive' },
  { key: 'spontaneous', label: 'Spontaneous' },
];

export const CATEGORY_KEYS = CATEGORIES.map((category) => category.key);
export const BUDGET_KEYS = BUDGETS.map((budget) => budget.key);
export const ENVIRONMENT_KEYS = ENVIRONMENTS.map((environment) => environment.key);
export const MOOD_KEYS = MOODS.map((mood) => mood.key);

export const MAX_PLACE_PHOTOS = 4;
export const MAX_PLACE_MOODS = 5;
