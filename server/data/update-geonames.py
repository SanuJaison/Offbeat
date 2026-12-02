"""Refresh Offbeat's bounded, attributed city-search snapshot (Python stdlib only).

This maintenance script downloads three public GeoNames exports. It is never run
by the API server or for a user's search, and requires no API credentials.
"""
import datetime
import gzip
import hashlib
import io
import json
import math
import pathlib
import urllib.request
import zipfile

DESTINATION = pathlib.Path(__file__).resolve().parent
SOURCES = {
    'cities15000.zip': 12 * 1024 * 1024,
    'countryInfo.txt': 1024 * 1024,
    'admin1CodesASCII.txt': 1024 * 1024,
}


def download(name, limit):
    url = f'https://download.geonames.org/export/dump/{name}'
    request = urllib.request.Request(url, headers={'User-Agent': 'Offbeat geographic-data refresh (CC-BY attribution in repository)'})
    with urllib.request.urlopen(request, timeout=60) as response:
        data = response.read(limit + 1)
        if len(data) > limit:
            raise ValueError(f'{name} exceeded its bounded download size')
        return data, {'url': url, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'lastModified': response.headers.get('Last-Modified')}


def main():
    raw = {}; sources = []
    for name, limit in SOURCES.items():
        raw[name], metadata = download(name, limit)
        sources.append(metadata)
    countries = {row[0]: row[4] for line in raw['countryInfo.txt'].decode('utf-8').splitlines() if line and not line.startswith('#') for row in [line.split('\t')]}
    regions = {row[0]: row[1] for line in raw['admin1CodesASCII.txt'].decode('utf-8').splitlines() if line for row in [line.split('\t')]}
    with zipfile.ZipFile(io.BytesIO(raw['cities15000.zip'])) as archive:
        info = archive.getinfo('cities15000.txt')
        if info.file_size > 24 * 1024 * 1024:
            raise ValueError('City export exceeded its bounded decompressed size')
        city_text = archive.read(info).decode('utf-8')
    cities = []
    for line in city_text.splitlines():
        row = line.split('\t')
        if len(row) != 19:
            raise ValueError('Unexpected GeoNames city record shape')
        latitude, longitude = float(row[4]), float(row[5])
        if not math.isfinite(latitude) or not math.isfinite(longitude) or abs(latitude) > 90 or abs(longitude) > 180:
            raise ValueError('Invalid city coordinates')
        cities.append([int(row[0]), row[1], row[2], row[3], latitude, longitude, countries.get(row[8], row[8]), regions.get(f'{row[8]}.{row[10]}', ''), int(row[14]), row[8]])
    if not 20000 <= len(cities) <= 50000:
        raise ValueError('Unexpected city count; inspect upstream changes before updating')
    cities.sort(key=lambda row: row[0])
    payload = json.dumps({'version': 1, 'columns': ['id', 'name', 'ascii', 'aliases', 'latitude', 'longitude', 'country', 'region', 'population', 'countryCode'], 'cities': cities}, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    if len(payload) > 24 * 1024 * 1024:
        raise ValueError('City JSON exceeded its decompression budget')
    compressed = gzip.compress(payload, compresslevel=9, mtime=0)
    if len(compressed) > 5 * 1024 * 1024:
        raise ValueError('Compressed dataset exceeded 5 MiB')
    output = DESTINATION / 'geonames-cities15000.json.gz'
    output.write_bytes(compressed)
    provenance = {
        'source': 'GeoNames', 'sourceUrl': 'https://www.geonames.org/',
        'license': 'Creative Commons Attribution 4.0', 'licenseUrl': 'https://creativecommons.org/licenses/by/4.0/',
        'formatDocumentation': 'https://download.geonames.org/export/dump/readme.txt',
        'retrievedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'sources': sources, 'records': len(cities), 'jsonBytes': len(payload), 'gzipBytes': len(compressed),
        'gzipSha256': hashlib.sha256(compressed).hexdigest(),
        'transformations': 'Selected city names, ASCII names, aliases, WGS84 centers, population, and country/region labels; sorted by GeoNames ID; encoded as compact JSON and gzip. No coordinates or names invented.',
    }
    (DESTINATION / 'geonames-provenance.json').write_text(json.dumps(provenance, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'records': len(cities), 'gzipBytes': len(compressed), 'jsonBytes': len(payload), 'output': str(output)}, indent=2))


if __name__ == '__main__':
    main()
