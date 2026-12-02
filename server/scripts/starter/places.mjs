// Candidate real places. Coordinates and photo provenance are fetched from the
// linked Wikimedia records before anything is inserted into the community.
export const placeCandidates = `
Vagamon|Kerala|India|nature
Munroe Island|Kerala|India|relaxation
Kumbalangi|Kerala|India|hangouts
Fort Kochi|Kerala|India|activities
Mattancherry|Kerala|India|activities
Marine Drive, Kochi|Kerala|India|hangouts
Thattekad Bird Sanctuary|Kerala|India|nature
Silent Valley National Park|Kerala|India|nature
Ponmudi|Kerala|India|adventure
Thenmala|Kerala|India|adventure
Varkala Beach|Kerala|India|relaxation
Bekal Fort|Kerala|India|activities
Kappil Beach|Kerala|India|relaxation
Athirappilly Falls|Kerala|India|nature
State Central Library, Thiruvananthapuram|Kerala|India|work-study
Hampi|Karnataka|India|activities
Agumbe|Karnataka|India|nature
Gokarna, Karnataka|Karnataka|India|relaxation
Badami|Karnataka|India|activities
Hoysaleswara Temple|Karnataka|India|activities
Chennakeshava Temple, Belur|Karnataka|India|activities
Nandi Hills, India|Karnataka|India|adventure
Devaraja Market|Karnataka|India|shopping
Lepakshi|Andhra Pradesh|India|activities
Araku Valley|Andhra Pradesh|India|nature
Borra Caves|Andhra Pradesh|India|adventure
Coringa Wildlife Sanctuary|Andhra Pradesh|India|nature
Dhanushkodi|Tamil Nadu|India|relaxation
Pichavaram|Tamil Nadu|India|nature
Valparai|Tamil Nadu|India|nature
Yercaud|Tamil Nadu|India|relaxation
Tharangambadi|Tamil Nadu|India|activities
Chettinad|Tamil Nadu|India|activities
Connemara Public Library|Tamil Nadu|India|work-study
Saraswathi Mahal Library|Tamil Nadu|India|work-study
Auroville|Puducherry|India|hangouts
Kaas Plateau|Maharashtra|India|nature
Tarkarli|Maharashtra|India|relaxation
Ganpatipule|Maharashtra|India|relaxation
Amboli, Sindhudurg|Maharashtra|India|nature
Chor Bazaar|Maharashtra|India|shopping
Rani ki Vav|Gujarat|India|activities
Adalaj Stepwell|Gujarat|India|activities
Champaner-Pavagadh Archaeological Park|Gujarat|India|activities
Chand Baori|Rajasthan|India|activities
Kumbhalgarh|Rajasthan|India|activities
Orchha|Madhya Pradesh|India|activities
Mandu, Madhya Pradesh|Madhya Pradesh|India|activities
Bhimbetka rock shelters|Madhya Pradesh|India|activities
Bhedaghat|Madhya Pradesh|India|nature
Chanderi|Madhya Pradesh|India|activities
Majuli|Assam|India|nature
Dawki|Meghalaya|India|nature
Mawlynnong|Meghalaya|India|nature
Ziro|Arunachal Pradesh|India|nature
Dzüko Valley|Nagaland|India|adventure
Khonoma|Nagaland|India|activities
Keibul Lamjao National Park|Manipur|India|nature
Unakoti|Tripura|India|activities
Kausani|Uttarakhand|India|relaxation
Chopta|Uttarakhand|India|adventure
Chitkul|Himachal Pradesh|India|adventure
Kalpa|Himachal Pradesh|India|nature
Binsar Wildlife Sanctuary|Uttarakhand|India|nature
Jibhi|Himachal Pradesh|India|nature
Paranthe Wali Gali|Delhi|India|food-drinks
Dilli Haat|Delhi|India|shopping
College Street Coffee House|West Bengal|India|food-drinks
Prinsep Ghat|West Bengal|India|hangouts
Kumartuli|West Bengal|India|activities
Edakkal Caves|Kerala|India|adventure
Kuttanad|Kerala|India|nature
Illikkal Kallu|Kerala|India|adventure
Meesapulimala|Kerala|India|adventure
Muzhappilangad Beach|Kerala|India|relaxation
Padmanabhapuram Palace|Tamil Nadu|India|activities
Cherai Beach|Kerala|India|relaxation
Coonoor|Tamil Nadu|India|nature
Kolli Hills|Tamil Nadu|India|adventure
Hogenakkal Falls|Tamil Nadu|India|nature
Chitrakote Falls|Chhattisgarh|India|nature
Kanger Valley National Park|Chhattisgarh|India|nature
Bundi|Rajasthan|India|activities
Tawang|Arunachal Pradesh|India|activities
Chail|Himachal Pradesh|India|relaxation
Rewalsar|Himachal Pradesh|India|relaxation
Yana, India|Karnataka|India|adventure
Leopold Cafe|Maharashtra|India|food-drinks
Cafe Mondegar|Maharashtra|India|food-drinks
Vidyarthi Bhavan|Karnataka|India|food-drinks
Mavalli Tiffin Rooms|Karnataka|India|food-drinks
Rampur Raza Library|Uttar Pradesh|India|work-study
David Sassoon Library|Maharashtra|India|work-study
Naoshima|Kagawa|Japan|activities
Shirakawa-go|Gifu|Japan|activities
Jiufen|New Taipei|Taiwan|hangouts
Luang Prabang|Luang Prabang|Laos|activities
Pai, Thailand|Mae Hong Son|Thailand|relaxation
Da Lat|Lam Dong|Vietnam|nature
Galle Fort|Southern Province|Sri Lanka|activities
Bandipur|Gandaki|Nepal|nature
Setenil de las Bodegas|Andalusia|Spain|activities
Frigiliana|Andalusia|Spain|hangouts
Sintra|Lisbon District|Portugal|activities
Monte Isola|Lombardy|Italy|relaxation
Lake Bled|Upper Carniola|Slovenia|nature
Giethoorn|Overijssel|Netherlands|relaxation
Colmar|Grand Est|France|hangouts
Chefchaouen|Tanger-Tetouan-Al Hoceima|Morocco|activities
Bo-Kaap|Western Cape|South Africa|activities
Valparaíso|Valparaiso Region|Chile|activities
Monte Albán|Oaxaca|Mexico|activities
Barichara|Santander|Colombia|activities
Paraty|Rio de Janeiro|Brazil|relaxation
Tofino|British Columbia|Canada|adventure
`.trim().split('\n').map((line) => {
  const [title, region, country, category] = line.split('|');
  return { title, region, country, category, sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}` };
});
