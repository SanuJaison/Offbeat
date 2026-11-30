import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Place } from '../src/models/Place.js';
import { nameKeyFor } from '../src/utils/strings.js';

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed places into a production environment.');
  process.exit(1);
}

/**
 * Real, well-known places around Kozhikode (Calicut), with approximate coordinates.
 * They are upserted by slug, so running this again is safe and never touches
 * community-created places. Photos are left empty on purpose: the app shows a
 * category cover until someone who has been there adds one.
 */
const PLACES = [
  {
    slug: 'kozhikode-beach',
    name: 'Kozhikode Beach',
    category: 'beach',
    moods: ['peaceful', 'romantic', 'food', 'social'],
    budget: 'free',
    environment: 'outdoor',
    area: 'Beach Road',
    city: 'Kozhikode',
    address: 'Beach Road, Kozhikode',
    coordinates: [75.7786, 11.2583],
    description:
      'The city’s evening living room: a long promenade, a pier for the sunset, and bajji stalls that start smoking around five.',
  },
  {
    slug: 'kappad-beach',
    name: 'Kappad Beach',
    category: 'beach',
    moods: ['peaceful', 'romantic', 'adventurous'],
    budget: 'free',
    environment: 'outdoor',
    area: 'Kappad',
    city: 'Koyilandy',
    address: 'Kappad, Koyilandy',
    coordinates: [75.7167, 11.3833],
    description:
      'A quieter, rockier beach north of the city, with a small monument marking where Vasco da Gama landed in 1498.',
  },
  {
    slug: 'mananchira-square',
    name: 'Mananchira Square',
    category: 'park',
    moods: ['peaceful', 'solo', 'social'],
    budget: 'free',
    environment: 'outdoor',
    area: 'Mananchira',
    city: 'Kozhikode',
    address: 'Mananchira, Kozhikode',
    coordinates: [75.7804, 11.2508],
    description:
      'A green square around the old royal bathing tank, right in the middle of town. Good for a slow loop and a book.',
  },
  {
    slug: 'sm-street',
    name: 'SM Street',
    category: 'market',
    moods: ['social', 'food', 'spontaneous'],
    budget: 'budget',
    environment: 'outdoor',
    area: 'Mittai Theruvu',
    city: 'Kozhikode',
    address: 'Mittai Theruvu, Valiyangadi',
    coordinates: [75.7792, 11.252],
    description:
      'Mittai Theruvu, the sweet street. Halwa, banana chips, fabric shops and a crowd that never quite thins out.',
  },
  {
    slug: 'mishkal-mosque',
    name: 'Mishkal Mosque',
    category: 'heritage',
    moods: ['peaceful', 'solo'],
    budget: 'free',
    environment: 'both',
    area: 'Kuttichira',
    city: 'Kozhikode',
    address: 'Kuttichira, Kozhikode',
    coordinates: [75.776, 11.246],
    description:
      'A 14th-century mosque in Kuttichira, built by a Yemeni merchant and known for its carved wooden ceiling and quiet courtyard.',
  },
  {
    slug: 'tali-temple',
    name: 'Tali Temple',
    category: 'temple',
    moods: ['peaceful', 'solo'],
    budget: 'free',
    environment: 'both',
    area: 'Palayam',
    city: 'Kozhikode',
    address: 'Palayam, Kozhikode',
    coordinates: [75.786, 11.2494],
    description:
      'One of the oldest temples in the city, with a deep stone tank and a morning that feels far from the traffic outside.',
  },
  {
    slug: 'pazhassi-raja-museum',
    name: 'Pazhassi Raja Museum',
    category: 'museum',
    moods: ['solo', 'productive'],
    budget: 'free',
    environment: 'indoor',
    area: 'East Hill',
    city: 'Kozhikode',
    address: 'East Hill, Kozhikode',
    coordinates: [75.7834, 11.2679],
    description:
      'Murals, coins, bronzes and memorabilia from Kerala’s history, sharing a campus with the Krishna Menon Museum.',
  },
  {
    slug: 'sarovaram-biopark',
    name: 'Sarovaram Biopark',
    category: 'park',
    moods: ['peaceful', 'romantic', 'solo'],
    budget: 'budget',
    environment: 'outdoor',
    area: 'Eranhipalam',
    city: 'Kozhikode',
    address: 'Kannur Road, Eranhipalam',
    coordinates: [75.802, 11.2833],
    description:
      'Wetland walkways, mangroves and a lot of birds, surprisingly close to the Kannur Road traffic. Best in the early morning.',
  },
  {
    slug: 'beypore-pulimuttu',
    name: 'Beypore Pulimuttu',
    category: 'viewpoint',
    moods: ['adventurous', 'romantic', 'peaceful'],
    budget: 'free',
    environment: 'outdoor',
    area: 'Beypore',
    city: 'Kozhikode',
    address: 'Beypore Harbour, Kozhikode',
    coordinates: [75.808, 11.1764],
    description:
      'A long stone pier stretching into the sea at Beypore, beside the boatyard where wooden urus are still built by hand.',
  },
  {
    slug: 'kadalundi-bird-sanctuary',
    name: 'Kadalundi Bird Sanctuary',
    category: 'nature',
    moods: ['peaceful', 'adventurous', 'solo'],
    budget: 'budget',
    environment: 'outdoor',
    area: 'Kadalundi',
    city: 'Kozhikode',
    address: 'Kadalundi, Kozhikode',
    coordinates: [75.8333, 11.1167],
    description:
      'Estuary mudflats and mangrove islets where migratory birds stop between November and April. Bring binoculars, not a speaker.',
  },
];

await connectDatabase();

try {
  const operations = PLACES.map((place) => ({
    updateOne: {
      filter: { slug: place.slug },
      update: {
        $set: {
          name: place.name,
          nameKey: nameKeyFor(place.name),
          slug: place.slug,
          description: place.description,
          category: place.category,
          moods: place.moods,
          budget: place.budget,
          environment: place.environment,
          address: place.address,
          area: place.area,
          city: place.city,
          location: { type: 'Point', coordinates: place.coordinates },
        },
        $setOnInsert: { createdBy: null, source: 'seed' },
      },
      upsert: true,
    },
  }));

  const result = await Place.bulkWrite(operations);
  const total = await Place.countDocuments({ source: 'seed' });

  console.log(
    `[seed] ${result.upsertedCount} added, ${result.modifiedCount} updated, ${total} seeded places total.`,
  );
} finally {
  await disconnectDatabase();
}
