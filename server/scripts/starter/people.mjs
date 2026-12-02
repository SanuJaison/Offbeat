// Fictional starter identities, not registrations or identities of real people.
// The supplied portraits are licensed synthetic images, separately attributed.
const india = {
  country: 'India',
  male: 'Aarav Aditya Arjun Dev Ishaan Kabir Karthik Krish Manav Nikhil Pranav Rahul Rishi Rohan Rohit Samar Shreyas Siddharth Varun Ved Vihaan Yash Zain Ayaan'.split(' '),
  female: 'Aditi Ananya Anika Avani Diya Isha Kavya Lakshmi Meera Naina Nandita Neha Nila Priya Rhea Riya Sana Shreya Sneha Tara Vaidehi Zoya Aarya Anjali'.split(' '),
  last: 'Menon Nair Pillai Rao Iyer Sharma Mehta Desai Kapoor Das Sen Bose Gupta Banerjee Joshi Shah Patel Khanna Varma Singh Qureshi Reddy Bhat Shetty Naik Roy Jain Thomas Fernandes'.split(' '),
  cities: ['Kochi', 'Bengaluru', 'Pune', 'Chennai', 'Mumbai', 'Delhi', 'Kolkata', 'Jaipur', 'Hyderabad', 'Kozhikode', 'Thiruvananthapuram', 'Ahmedabad', 'Mysuru', 'Guwahati', 'Dehradun', 'Chandigarh', 'Bhopal', 'Shillong'],
};
const countries = [
  { country: 'Japan', male: ['Haruto', 'Ren', 'Sota', 'Kaito'], female: ['Aoi', 'Yui', 'Hana', 'Rin'], last: ['Tanaka', 'Sato', 'Nakamura', 'Kobayashi'], cities: ['Kyoto', 'Tokyo', 'Osaka'] },
  { country: 'France', male: ['Louis', 'Hugo', 'Noé', 'Gabriel'], female: ['Camille', 'Léa', 'Manon', 'Élise'], last: ['Laurent', 'Moreau', 'Dubois', 'Roux'], cities: ['Lyon', 'Bordeaux', 'Paris'] },
  { country: 'Brazil', male: ['Lucas', 'Rafael', 'Gabriel', 'Thiago'], female: ['Mariana', 'Beatriz', 'Luana', 'Camila'], last: ['Costa', 'Almeida', 'Santos', 'Oliveira'], cities: ['Recife', 'São Paulo', 'Rio de Janeiro'] },
  { country: 'Spain', male: ['Mateo', 'Álvaro', 'Diego', 'Pablo'], female: ['Lucía', 'Alba', 'Clara', 'Marta'], last: ['García', 'Romero', 'Navarro', 'Vega'], cities: ['Valencia', 'Seville', 'Barcelona'] },
  { country: 'South Africa', male: ['Thabo', 'Sipho', 'Lebo', 'Lwazi'], female: ['Naledi', 'Zola', 'Ayanda', 'Lerato'], last: ['Mokoena', 'Dlamini', 'Nkosi', 'Mabena'], cities: ['Cape Town', 'Durban', 'Johannesburg'] },
  { country: 'United Kingdom', male: ['Oliver', 'Theo', 'Elliot', 'Jamie'], female: ['Amelia', 'Isla', 'Florence', 'Freya'], last: ['Bennett', 'Clarke', 'Morgan', 'Ellis'], cities: ['Bristol', 'Edinburgh', 'Manchester'] },
  { country: 'Indonesia', male: ['Arif', 'Dimas', 'Rizky', 'Bima'], female: ['Ayu', 'Sari', 'Dewi', 'Putri'], last: ['Pratama', 'Santoso', 'Wijaya', 'Nugraha'], cities: ['Bandung', 'Yogyakarta', 'Denpasar'] },
];
const interests = [
  ['nature', 'photography', 'beaches'], ['coffee', 'books', 'heritage'], ['food', 'markets', 'art'],
  ['adventure', 'nature', 'photography'], ['work', 'coffee', 'books'], ['art', 'music', 'heritage'],
];
const bios = [
  'Photo walks, slow mornings and a notebook full of places.',
  'Usually looking for a quiet corner and a good cup of coffee.',
  'Old streets, local food and the occasional long detour.',
  'Small adventures. Big camera roll. Always curious.',
  'Books in my bag, comfortable shoes and no fixed itinerary.',
  'Architecture, markets and places with a story to tell.',
  'Collecting little reasons to get outside.',
  'Sunset walks and weekend journeys, one place at a time.',
  'Drawn to water, trees and streets I have not walked yet.',
  'Finding art in ordinary corners. Sharing what catches my eye.',
];
export function starterPeople(portraits) {
  if (portraits.length < 150) throw new Error('150 distinct licensed portraits are required.');
  const used = new Set();
  return Array.from({ length: 150 }, (_, index) => {
    const localIndex = index < 108 ? index : index - 108;
    const group = index < 108 ? india : countries[Math.floor(localIndex / 6)];
    const portrait = portraits[index];
    const declared = portrait.genderFromPrompt || portrait.gender;
    const gender = ['male', 'man'].includes(declared) ? 'male' : ['female', 'woman'].includes(declared) ? 'female' : index % 2 ? 'male' : 'female';
    const first = group[gender][Math.floor(localIndex / 2) % group[gender].length];
    const last = group.last[(Math.floor(localIndex / group[gender].length) + localIndex) % group.last.length];
    const displayName = `${first} ${last}`;
    let username = `${first}.${last}`.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 22);
    if (used.has(username)) username = `${username.slice(0, 19)}.${index + 1}`;
    used.add(username);
    const city = group.cities[localIndex % group.cities.length];
    return { index, displayName, username, country: group.country, city, bio: `${city} · ${bios[index % bios.length]}`, interests: interests[index % interests.length], portrait };
  });
}
