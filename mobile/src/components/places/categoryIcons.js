export const CATEGORY_ICONS = {
  cafe: 'cafe-outline',
  restaurant: 'restaurant-outline',
  beach: 'sunny-outline',
  park: 'leaf-outline',
  museum: 'business-outline',
  gallery: 'color-palette-outline',
  bookstore: 'book-outline',
  market: 'basket-outline',
  heritage: 'library-outline',
  viewpoint: 'eye-outline',
  nature: 'flower-outline',
  temple: 'sparkles-outline',
  nightlife: 'moon-outline',
  other: 'location-outline',
};

export function iconForCategory(category) {
  return CATEGORY_ICONS[category] ?? CATEGORY_ICONS.other;
}
