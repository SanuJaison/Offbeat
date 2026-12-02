# GeoNames geographic data

This directory includes a modified GeoNames city dataset, provided by [GeoNames](https://www.geonames.org/) under the [Creative Commons Attribution 4.0 International license](https://creativecommons.org/licenses/by/4.0/).

The snapshot is derived from `cities15000.zip`, `countryInfo.txt` and `admin1CodesASCII.txt`, downloaded from the official [GeoNames export directory](https://download.geonames.org/export/dump/). Offbeat selects names, alternate names, WGS84 coordinates, population and country/region labels, sorts by GeoNames ID, and stores compact JSON compressed with gzip. Changes are described in `geonames-provenance.json`; no city coordinates or names were invented.

GeoNames provides its data without a guarantee of accuracy, timeliness or completeness. Credit GeoNames and link the license when showing search results. This attribution applies to city search data; OpenFreeMap/OpenStreetMap map attribution remains separate.
