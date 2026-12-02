# Geographic search data

Offbeat can find a city before anyone has shared a place there. `GET /api/locations/search?q=Kochi&limit=8` searches a bundled GeoNames city snapshot; it does not read community posts or contact a geocoding provider. No map/geocoding API key, billing account or device-location permission is needed for typed city searches.

## Source and attribution

The source is [GeoNames](https://www.geonames.org/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [official export README](https://download.geonames.org/export/dump/readme.txt) documents the license, UTF-8 format, WGS84 coordinates and `cities15000.zip` coverage: cities over 15,000 population and capitals. Country and first-level administrative labels come from the same export's `countryInfo.txt` and `admin1CodesASCII.txt`.

The checked-in snapshot contains **34,256 records**, occupies **3,134,638 bytes compressed** and **7,964,108 bytes as JSON**, and was retrieved on **2 December 2026**. Exact source URLs, download timestamps, source hashes, output hash, sizes and transformations are recorded in `server/data/geonames-provenance.json`. Attribution is also retained in `server/data/GEONAMES-LICENSE.md`.

The response includes `attribution: { label: "GeoNames", url: "https://www.geonames.org/", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" }`. The app must display this credit alongside geographic search results. Base-map credits to OpenFreeMap, OpenMapTiles and OpenStreetMap are separate and remain required.

## Behavior and limits

Results are city centers, not property addresses, precise neighbourhood boundaries, live business listings, routing results, or an exhaustive list of every settlement. Region and country searches return matching cities within those areas; they do not invent region/country centroids. Community place/address search remains separate. The dataset contains multilingual aliases, including historical names; names and population estimates may be imperfect or dated.

Queries are trimmed and limited to 2–100 characters and at most 12 normalized terms. The optional result limit is 1–8, defaulting to 8. Case, Latin diacritics and punctuation are normalized; non-Latin script marks are retained. Exact city/ASCII/alias matches rank first, followed by primary-name prefixes, exact region/country matches, word-prefix matches with geographic qualifiers, alias prefixes, broader region/country prefixes, and remaining alias substrings. Population descending and stable name/ID ordering break ties. User input is never interpreted as a regular expression.

The server reads the gzip file once on first use and keeps a bounded in-memory index. Compressed input is capped at 5 MiB, inflated JSON at 24 MiB, records at 50,000, and returned candidates at eight. Search requests make no external network calls, create no database records and never request phone location. The API's existing global rate limit applies. Public responses may be cached for five minutes.

## Refreshing the snapshot

Run `python server/data/update-geonames.py` from the repository root when intentionally refreshing the bundled data. The maintenance script downloads only the three small public exports above, validates their sizes and coordinate ranges, then regenerates the gzip snapshot and provenance JSON. It is not part of server startup, the Render build, or request handling. Review dataset size, changed source hashes, coverage and license before committing an update.

Run `node --test tests/location-search.test.js` from `server/` afterward. The suite checks query bounds, predictable ranking, UTF names and aliases, valid coordinates, the artifact hash/size, local-only lookup and the public endpoint envelope.
