import { readFile, stat } from 'node:fs/promises';
import { gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { ApiError } from '../middleware/errors.js';

const unzip = promisify(gunzip);
const DATA_URL = new URL('../../data/geonames-cities15000.json.gz', import.meta.url);
const MAX_COMPRESSED_BYTES = 5 * 1024 * 1024;
const MAX_JSON_BYTES = 24 * 1024 * 1024;
export const LOCATION_ATTRIBUTION = Object.freeze({
  label: 'GeoNames', url: 'https://www.geonames.org/', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
});

// Strip Latin combining accents while preserving Indic and other scripts' marks.
// Query text is never compiled as a regular expression.
export const normalizeLocationText = (value) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim().replace(/\s+/g, ' ');

export function parseLocationQuery({ q, limit = 8 } = {}) {
  if (typeof q !== 'string' || q.trim().length < 2 || q.trim().length > 100) throw new ApiError(400, 'Enter a city, region, or country using 2–100 characters.', 'invalid_query');
  const query = normalizeLocationText(q.trim());
  if (query.length < 2 || query.split(' ').length > 12) throw new ApiError(400, 'Enter a short city, region, or country name.', 'invalid_query');
  if ((typeof limit !== 'string' && typeof limit !== 'number') || !/^[1-8]$/.test(String(limit))) throw new ApiError(400, 'Choose a result limit from 1 to 8.', 'invalid_query');
  return { query, terms: query.split(' '), limit: Number(limit) };
}

export function createLocationIndex(rows) {
  if (!Array.isArray(rows) || rows.length > 50000) throw new Error('Invalid geographic dataset size');
  return rows.map((row) => {
    if (!Array.isArray(row) || row.length !== 10) throw new Error('Invalid geographic record');
    const [id, name, ascii, aliases, latitude, longitude, country, region, population, countryCode] = row;
    if (!Number.isSafeInteger(id) || id < 1 || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || !Number.isSafeInteger(population) || population < 0 || ![name, ascii, aliases, country, region, countryCode].every((value) => typeof value === 'string') || name.length > 512 || aliases.length > 32768 || region.length > 512 || country.length > 256) throw new Error('Invalid geographic record values');
    const primary = normalizeLocationText(name);
    const asciiName = normalizeLocationText(ascii);
    const names = [...new Set([primary, asciiName, ...aliases.split(',').map(normalizeLocationText)].filter(Boolean))];
    const regionName = normalizeLocationText(region); const countryName = normalizeLocationText(country);
    const countryId = normalizeLocationText(countryCode);
    const cityWords = [...new Set(names.flatMap((value) => value.split(' ')))];
    const contextWords = [...new Set(`${regionName} ${countryName} ${countryId}`.split(' ').filter(Boolean))];
    const label = [...new Set([name, region, country].filter(Boolean))].join(', ');
    return { id, name, label, country, region, latitude, longitude, population, primary, asciiName, names, regionName, countryName, countryId, cityWords, contextWords };
  });
}

function relevance(city, { query, terms }) {
  if (city.primary === query) return 0;
  if (city.asciiName === query) return 1;
  if (city.names.includes(query)) return 2;
  if (city.primary.startsWith(query)) return 3;
  if (city.regionName === query || city.countryName === query || city.countryId === query) return 4;
  const cityTerm = (term) => city.cityWords.some((word) => word.startsWith(term));
  if (terms.some(cityTerm) && terms.every((term) => cityTerm(term) || city.contextWords.some((word) => word.startsWith(term)))) return 5;
  if (city.names.some((name) => name.startsWith(query))) return 6;
  if (city.regionName.startsWith(query)) return 7;
  if (city.countryName.startsWith(query)) return 9;
  return city.names.some((name) => name.includes(query)) ? 10 : Infinity;
}

export function queryLocationIndex(index, input) {
  const query = parseLocationQuery(input);
  // Keep only the best eight candidates while scanning the fixed city snapshot.
  const best = [];
  const compare = (a, b) => a.rank - b.rank || b.city.population - a.city.population || (a.city.primary < b.city.primary ? -1 : a.city.primary > b.city.primary ? 1 : a.city.id - b.city.id);
  for (const city of index) {
    const rank = relevance(city, query);
    if (!Number.isFinite(rank)) continue;
    const candidate = { city, rank };
    const position = best.findIndex((previous) => compare(candidate, previous) < 0);
    if (position < 0) { if (best.length < query.limit) best.push(candidate); }
    else { best.splice(position, 0, candidate); if (best.length > query.limit) best.pop(); }
  }
  return {
    locations: best.map(({ city }) => ({
      id: `geonames:${city.id}`, label: city.label, name: city.name, country: city.country, region: city.region,
      coordinates: { latitude: city.latitude, longitude: city.longitude },
    })),
    attribution: LOCATION_ATTRIBUTION,
  };
}

let loaded;
async function loadCities() {
  if (!loaded) loaded = (async () => {
    if ((await stat(DATA_URL)).size > MAX_COMPRESSED_BYTES) throw new Error('Geographic dataset exceeds compressed budget');
    const decoded = await unzip(await readFile(DATA_URL), { maxOutputLength: MAX_JSON_BYTES });
    const dataset = JSON.parse(decoded.toString('utf8'));
    if (dataset.version !== 1) throw new Error('Unsupported geographic dataset format');
    return createLocationIndex(dataset.cities);
  })().catch((error) => { loaded = undefined; throw error; });
  return loaded;
}

export async function searchLocations(input) {
  // Reject invalid requests before reading or preparing the dataset.
  parseLocationQuery(input);
  return queryLocationIndex(await loadCities(), input);
}
