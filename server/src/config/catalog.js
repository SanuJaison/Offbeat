export const categories = [
  { id: 'food-drinks', label: 'Food & drinks', icon: 'cafe-outline' },
  { id: 'work-study', label: 'Work & study', icon: 'book-outline' },
  { id: 'nature', label: 'Nature', icon: 'leaf-outline' },
  { id: 'hangouts', label: 'Hangouts', icon: 'people-outline' },
  { id: 'adventure', label: 'Adventure', icon: 'trail-sign-outline' },
  { id: 'relaxation', label: 'Relaxation', icon: 'sunny-outline' },
  { id: 'shopping', label: 'Shopping', icon: 'bag-handle-outline' },
  { id: 'activities', label: 'Activities', icon: 'bicycle-outline' },
  { id: 'other', label: 'Other', icon: 'compass-outline' },
];

export const moods = [
  { id: 'peaceful', label: 'Peaceful', icon: 'leaf-outline' },
  { id: 'adventurous', label: 'Adventurous', icon: 'trail-sign-outline' },
  { id: 'romantic', label: 'Romantic', icon: 'heart-outline' },
  { id: 'social', label: 'Social', icon: 'people-outline' },
  { id: 'solo', label: 'Solo time', icon: 'headset-outline' },
  { id: 'food', label: 'Food craving', icon: 'restaurant-outline' },
  { id: 'productive', label: 'Productive', icon: 'laptop-outline' },
  { id: 'spontaneous', label: 'Spontaneous', icon: 'sparkles-outline' },
];

export const interests = [
  { id: 'coffee', label: 'Coffee spots' }, { id: 'food', label: 'Good food' },
  { id: 'nature', label: 'Into nature' }, { id: 'beaches', label: 'Beach days' },
  { id: 'art', label: 'Art & culture' }, { id: 'books', label: 'Books & quiet' },
  { id: 'adventure', label: 'Little adventures' }, { id: 'photography', label: 'Photography' },
  { id: 'work', label: 'Work-friendly' }, { id: 'music', label: 'Live music' },
  { id: 'markets', label: 'Local markets' }, { id: 'heritage', label: 'Hidden history' },
];

export const interestIds = new Set(interests.map(({ id }) => id));

export const priceRanges = [
  { id: 'free', label: 'Free' }, { id: 'budget', label: 'Budget-friendly' },
  { id: 'moderate', label: 'Moderate' }, { id: 'premium', label: 'A little extra' },
];

export const settings = [
  { id: 'indoor', label: 'Indoor' }, { id: 'outdoor', label: 'Outdoor' }, { id: 'both', label: 'Both' },
];
