import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { placeCandidates } from './starter/places.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const output = path.join(root, 'artifacts/starter');
await fs.mkdir(output, { recursive: true });
const headers = { 'User-Agent': 'OffbeatStarterContent/1.0 (https://github.com/SanuJaison/Offbeat)' };
async function json(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(45000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
}
const api = (host, params) => `https://${host}/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', ...params })}`;
const plain = (value = '') => value.replace(/<[^>]*>/g, '').replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&nbsp;', ' ').trim();
const candidates = [];
const skipped = [];
// The article's current lead image is from a different location; use its
// documented on-site bridge photograph instead. The Keibul lead photo is a
// museum specimen, so omit that location until a place photograph is sourced.
const photoOverrides = new Map([
  ['Silent Valley National Park', 'File:Silentvalley bridge.JPG'],
  ['Keibul Lamjao National Park', null],
]);
for (let start = 0; start < placeCandidates.length; start += 15) {
  const batch = placeCandidates.slice(start, start + 15);
  const data = await json(api('en.wikipedia.org', { titles: batch.map((place) => place.title).join('|'), prop: 'coordinates|pageimages', piprop: 'name', redirects: '1' }));
  const redirects = new Map([...(data.query?.normalized || []), ...(data.query?.redirects || [])].map((entry) => [entry.from, entry.to]));
  const pages = Object.values(data.query?.pages || {});
  for (const candidate of batch) {
    let title = candidate.title;
    for (let step = 0; step < 6 && redirects.has(title); step++) title = redirects.get(title);
    const page = pages.find((entry) => entry.title === title);
    const coordinates = page?.coordinates?.[0];
    if (!page?.pageimage || !Number.isFinite(coordinates?.lat) || !Number.isFinite(coordinates?.lon)) { skipped.push({ title: candidate.title, reason: 'Missing verified coordinates or photograph' }); continue; }
    if (photoOverrides.has(candidate.title) && !photoOverrides.get(candidate.title)) { skipped.push({ title: candidate.title, reason: 'Lead image does not depict this place' }); continue; }
    candidates.push({ ...candidate, canonicalTitle: title, coordinates: { latitude: coordinates.lat, longitude: coordinates.lon }, photoTitle: photoOverrides.get(candidate.title) || `File:${page.pageimage}` });
  }
  console.log(`Resolved place metadata ${Math.min(start + 15, placeCandidates.length)}/${placeCandidates.length}`);
}
const places = [];
for (let start = 0; start < candidates.length; start += 15) {
  const batch = candidates.slice(start, start + 15);
  const data = await json(api('commons.wikimedia.org', { titles: batch.map((entry) => entry.photoTitle).join('|'), prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '960', redirects: '1' }));
  const pages = Object.values(data.query?.pages || {});
  const redirects = new Map([...(data.query?.normalized || []), ...(data.query?.redirects || [])].map((entry) => [entry.from, entry.to]));
  for (const place of batch) {
    let title = place.photoTitle;
    for (let step = 0; step < 6 && redirects.has(title); step++) title = redirects.get(title);
    const info = pages.find((entry) => entry.title === title)?.imageinfo?.[0];
    const metadata = info?.extmetadata || {};
    const license = plain(metadata.LicenseShortName?.value);
    const author = plain(metadata.Artist?.value);
    const rawLicenseUrl = (metadata.LicenseUrl?.value || '').replace(/^http:/, 'https:').replace(/^\/\//, 'https://');
    const licenseUrl = rawLicenseUrl || (/^(Public domain|PD)/i.test(license) ? 'https://creativecommons.org/publicdomain/mark/1.0/' : '');
    const imageUrl = info?.thumburl || info?.url;
    const imageHost = imageUrl ? new URL(imageUrl).hostname : '';
    if (!info || !['image/jpeg', 'image/png'].includes(info.mime) || !/^(CC BY|CC0|Public domain|PD)/i.test(license) || !licenseUrl.startsWith('https://') || !author || author.length > 160 || !['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(imageHost)) { skipped.push({ title: place.title, reason: 'Photo missing or unsuitable reuse metadata', license, imageHost }); continue; }
    places.push({ ...place, imageUrl, width: info.thumbwidth || info.width, height: info.thumbheight || info.height, photoDescription: plain(metadata.ImageDescription?.value).slice(0, 3000),
      credit: { author, title: title.replace(/^File:/, '').slice(0, 300), sourceUrl: info.descriptionurl.replace(/^http:/, 'https:'), license, licenseUrl } });
  }
  console.log(`Checked photo provenance ${Math.min(start + 15, candidates.length)}/${candidates.length}`);
}
await fs.writeFile(path.join(output, 'places.json'), JSON.stringify(places, null, 2));
await fs.writeFile(path.join(output, 'places-skipped.json'), JSON.stringify(skipped, null, 2));
console.log(JSON.stringify({ ready: places.length, India: places.filter((place) => place.country === 'India').length, international: places.filter((place) => place.country !== 'India').length, skipped: skipped.length }));
