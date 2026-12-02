# Starter content sources

The starter community contains fictional profiles and fictional social activity for the Offbeat preview. These are not real visitor accounts or verified visits. Places and their coordinates are real; photographs retain their actual creators' credits. Fictional post authors must not be presented as the photographers of reused images.

## Place photographs and coordinates

`server/scripts/prepare-starter-media.mjs` resolves candidate titles through Wikipedia's coordinates and page-image APIs, then checks the corresponding Wikimedia Commons image record. Only JPEG/PNG photographs with CC BY, CC BY-SA, CC0 or public-domain reuse metadata and attribution are accepted. Both official Wikimedia image hosts (`upload.wikimedia.org` and `thumb.wikimedia.org`) are supported.

The generated provenance manifest is `artifacts/starter/places.json`: each record retains the Wikipedia source, canonical title, coordinates, Commons photo title and description, original image URL, author, source page, license and license URL. `artifacts/starter/places-skipped.json` records rejected candidates. These generated artifacts are ignored by Git; the seeded media's `credit` object preserves the attribution for display in the app. Resizing or delivering a photo through Cloudinary does not replace its license; retain the original credit and applicable share-alike terms.

The prepared set contains 77 places: 58 in India and 19 in other countries. The Silent Valley lead image was replaced with a documented photograph of its bridge because the lead image's Commons description located it elsewhere. Keibul Lamjao was omitted because its lead image depicted a museum specimen. Monte Alban uses the archaeological site's own coordinates rather than Oaxaca city coordinates.

## Synthetic portraits

The [SFHQ-T2I dataset](https://www.kaggle.com/datasets/selfishgene/sfhq-t2i-synthetic-faces-from-text-2-image-models), created by David Beniaguev, contains generated face images and their generation prompts. The [source repository](https://github.com/SelfishGene/SFHQ-T2I-dataset) and Kaggle metadata identify the dataset as MIT licensed. These portraits depict synthetic people, not photographs borrowed from real user profiles.

`server/scripts/prepare-starter-portraits.py` downloads only bounded individual JPEGs and the compressed prompt metadata, never the full image archive. It selects 150 generated adults from the FLUX1 dev/pro subset using documented generation prompts (ages 21–75; minor terms and explicitly illustrated styles excluded), with stable sampling across the generator's man/woman wording. Age and gender metadata in the manifest come from synthetic prompts, not inference about real people. Profile names, locations and interests remain fictional casting choices.

The generated `artifacts/starter/portraits/manifest.json` records each local path, dataset filename, source URL, original prompt/model, MIT license URL, SHA-256 and byte count. Each JPEG is capped at 5 MB. The MIT notice below must accompany distributions of these portrait assets; it is also saved beside the source files as `MIT-LICENSE.txt`.

## SFHQ-T2I MIT notice

MIT License

Copyright (c) 2024 David Beniaguev

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
