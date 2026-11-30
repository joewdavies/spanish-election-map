# spanish-election-map

Thematic maps of Spanish general election (Congress) results, drawn with [eurostat-map](https://github.com/eurostat/eurostat-map).

**[Open the maps](https://joewdavies.github.io/spanish-election-map/maps/)**

| Map | Technique | Default level |
| --- | --- | --- |
| [Winning party](https://joewdavies.github.io/spanish-election-map/maps/?map=winner) | categorical choropleth | municipalities |
| [Vote share of one party](https://joewdavies.github.io/spanish-election-map/maps/?map=share) | choropleth | municipalities |
| [Turnout](https://joewdavies.github.io/spanish-election-map/maps/?map=turnout) | choropleth | municipalities |
| [Striped circles](https://joewdavies.github.io/spanish-election-map/maps/?map=striped) | proportional symbols: area ∝ votes, stripe areas ∝ party shares | municipalities, Dorling |
| [Pie charts](https://joewdavies.github.io/spanish-election-map/maps/?map=pie) | proportional pie charts | municipalities, Dorling |
| [Dorling cartogram](https://joewdavies.github.io/spanish-election-map/maps/?map=dorling) | non-overlapping circles, coloured by winner | municipalities |
| [Striped areas](https://joewdavies.github.io/spanish-election-map/maps/?map=stripes) | stripe composition map | provinces |

On the two winner maps, **Shade by winner's % of vote** (`shade=1` in the URL) makes each party colour lighter where it won with a smaller share and darker where it won with a larger one: [areas](https://joewdavies.github.io/spanish-election-map/maps/?map=winner&shade=1) · [circles](https://joewdavies.github.io/spanish-election-map/maps/?map=dorling&shade=1).

Further views:

| Map | Shows | Levels |
| --- | --- | --- |
| [Winners faded by votes](https://joewdavies.github.io/spanish-election-map/maps/?map=faded) | winning party, paler where few votes were cast | all |
| [Three-party blend](https://joewdavies.github.io/spanish-election-map/maps/?map=blend) | balance of PP, PSOE and Vox as one colour | all |
| [Contiguous cartogram](https://joewdavies.github.io/spanish-election-map/maps/?map=contiguous) | areas stretched to follow votes | provinces, communities |
| [Seat cartogram](https://joewdavies.github.io/spanish-election-map/maps/?map=seats) | one hexagon per seat | provinces (needs seat figures) |
| [Party strongholds](https://joewdavies.github.io/spanish-election-map/maps/?map=multiples) | Demers cartogram (a square per area, sized by votes), once for each of the four largest parties, shaded by its share | provinces, communities |
| [Tile map](https://joewdavies.github.io/spanish-election-map/maps/?map=tiles) | one tile per province with a striped circle | provinces |
| Change | gain or loss in percentage points since the previous election | needs two elections |
| Swing arrows | swing between two parties or blocs, or one party's gain or loss | needs two elections |

**Place names** adds the main cities, each marked with a dot, to geographic maps (`names=1`); on Dorling cartograms of municipalities the names move with the circles, and those of provinces or communities are named instead. The seat and tile maps show province names, which can be turned off. On the three-party blend, hover a colour of the triangle to see what it means and where it occurs.

On every map:

- **Find** looks up a municipality, province or community by name (accents optional), zooms to it and outlines it or rings its symbol.
- Hovering a place shows each party's share as a bar. Once a later election is loaded, a thinner grey bar shows the earlier share, with the change in percentage points.
- **Share** posts the view on screen to WhatsApp, Facebook, X, Bluesky or LinkedIn, copies its link, or opens the phone’s share menu. No network’s script is loaded.
- The **ES** / **EN** button changes the language, and the choice is remembered on the device.
- Below the map, a bar shows the national result in seats (or votes), with the previous election underneath. It is part of the page, not of the exported image.

The Canary Islands, Ceuta and Melilla are drawn in boxes along the bottom, the two cities enlarged in smaller boxes. On phones the map is drawn at the width of the screen, with its legend below; the map choice and search stay on top, the other controls open under **Options**, and pinching zooms, with a button back to the whole map. A short key sits above the map, and the results of a tapped or searched place show in a panel at the foot of the screen. One finger scrolls the page until the map is zoomed in. Striped circles and pie charts open by province there.

The page is in Spanish for browsers set to Spanish, and in English otherwise; add `lang=es` or `lang=en` to a link to choose.

The two maps of change appear once a later election is loaded. [config/comparison.json](config/comparison.json) says which parties are compared together (for example Sumar with Frente Amplio, Podemos and their allies) and defines the swings.

Every map in the first table is available for municipalities, provinces and autonomous communities. Striped circles and pie charts open as Dorling cartograms, with the circles set apart so that none overlap; untick **Dorling** (`dorling=0`) to put each circle back on its place.

## Where to find things

| I want to… | Go to |
| --- | --- |
| view and export the maps | [online](https://joewdavies.github.io/spanish-election-map/maps/) · [run them locally](#view-the-maps) |
| make the animated GIF | [Animated GIF](#animated-gif-land-to-votes) · [scripts/make_gif.mjs](scripts/make_gif.mjs) |
| load new results | [Add or update results](#add-or-update-results) |
| use the 2023 figures | [municipalities](data/results/2023/municipalities.csv) · [provinces](data/results/2023/provinces.csv) · [autonomous communities](data/results/2023/ccaa.csv) · [parties and details](data/results/2023/meta.json) |
| change a party's colour, name or order | [config/parties-2023.json](config/parties-2023.json) · [config/parties-2026.json](config/parties-2026.json) |
| change a map's design | [maps/app.js](maps/app.js) (map types, legends, circle sizes) · [maps/geometry.js](maps/geometry.js) (projection and boxes) · [maps/tooltip.js](maps/tooltip.js) · [maps/search.js](maps/search.js) · [maps/summary.js](maps/summary.js) (result below the map) · [maps/index.html](maps/index.html) (controls and styles) |
| reuse the boundaries | [data/geometry/spain.topojson](data/geometry/spain.topojson) · [licence](data/geometry/LICENSE.md) · [how Usansolo was added](scripts/update_geometry.py) |
| see how results are processed | [scripts/build_data.py](scripts/build_data.py) · [CSV template](data/templates/results-template.csv) · [tests](tests/test_build_data.py) |
| learn about the mapping library | [eurostat-map](https://github.com/eurostat/eurostat-map) · [reference](https://eurostat.github.io/eurostat-map/docs/reference.html) |
| make striped circles in another project | [documentation](https://eurostat.github.io/eurostat-map/docs/reference.html#striped-circles) · [live example](https://eurostat.github.io/eurostat-map/examples/view.html?example=composition/striped-circles.html) |
| map other custom boundaries | [custom geometries](https://eurostat.github.io/eurostat-map/docs/reference.html#custom-geometries) |

## View the maps

Online: <https://joewdavies.github.io/spanish-election-map/maps/>. Changes pushed to `main` are published there by GitHub Pages after a few minutes.

To run them locally, for example to check new results before publishing:

```sh
python scripts/serve.py
```

then open <http://localhost:8000/maps/>. The selection is kept in the URL, e.g. `?election=2023&map=striped&level=ccaa&dorling=1`.

**Export PNG** downloads the current view, including any zoom, as a 2260 × 1680 image with title, legend and source, ready to post.

## Animated GIF: land to votes

An animation in which the municipal map of winners turns into the Dorling cartogram, where each circle's area shows the votes cast, and back again.

```sh
node scripts/make_gif.mjs          # latest election, in English and Spanish
node scripts/make_gif.mjs 2023 --lang es
```

It writes two sizes per language to `exports/` (not committed). It needs Node, Python with Pillow (`pip install Pillow`) and Playwright, found in a sibling eurostat-map checkout or installed here with `npm install --no-save playwright && npx playwright install chromium`. The page loads D3 and TopoJSON from a CDN, so an internet connection is needed too.

## Link preview

`node scripts/make_preview.mjs` draws [maps/preview.png](maps/preview.png), the picture shown when a link to the site is shared. Run it again after loading new results, and commit the file.

## Search engines

The page carries a description, preview image, structured data, language alternates and a list of every map. To have it found:

1. In [Google Search Console](https://search.google.com/search-console), add the URL-prefix property `https://joewdavies.github.io/spanish-election-map/`, verify it (an HTML file or meta tag), and submit [sitemap.xml](sitemap.xml). [Bing Webmaster Tools](https://www.bing.com/webmasters) can import it.
2. Link to the site from posts, your profile and the repository's "About" box.

A `robots.txt` only works at the root of the domain, so it would belong to a `joewdavies.github.io` repository, not this one. Without one, everything may be crawled.

## Add or update results

### From the Ministry of the Interior's files

Download the zip for the election from [infoelectoral](https://infoelectoral.interior.gob.es) ("Área de descargas"; the Congress municipal file for July 2023 is `02202307_MUNI.zip`) into `data/raw/`, then:

```sh
python scripts/build_data.py 2023 --zip data/raw/02202307_MUNI.zip
```

These files are published after the election. Province totals and seats come from the official province records, which include votes cast from abroad; municipal figures do not.

### From a CSV (election night, or any other source)

The Ministry of the Interior shows provisional 2026 results at [resultados.29neleccionesgenerales.es](https://resultados.29neleccionesgenerales.es).

Fill in a file like [data/templates/results-template.csv](data/templates/results-template.csv), one row per area and party:

| Column | Content |
| --- | --- |
| `code` | INE code: 5 digits for a municipality, 2 for a province |
| `party` | name or acronym of the candidacy, or `BLANK`, `NULL`, `CENSUS` |
| `votes` | number of votes (or electors, for `CENSUS`) |
| `name` | optional, used for municipality names |
| `seats` | optional, on province rows |

```sh
python scripts/build_data.py 2026 --csv data/raw/2026.csv --status provisional --source "Ministerio del Interior (provisional)"
```

- Municipalities only: provinces and communities are summed from them.
- Provinces only: the municipal level is simply not offered.
- Both: each level is used as given, and communities are summed from provinces.
- Include every candidacy, or an "others" row, and `BLANK`: shares are computed over valid votes (candidacies + blank).

Run the command again whenever the figures change, then reload the page.

### Check the party matching

The command lists the largest candidacies and the party each one was matched to. Parties, colours, left-to-right stripe order and the name patterns are in [config/](config/). Patterns are matched against the name in upper case, without accents or punctuation (`EAJ-PNV` → `EAJ PNV`). Anything unmatched is counted as "Others".

[config/parties-2026.json](config/parties-2026.json) was prepared before any 2026 results file was available: check its matching against the first real data, and its colours for the new candidacies.

## Folders

| Folder | Content |
| --- | --- |
| [config/](config/) | parties of each election |
| [data/geometry/](data/geometry/) | municipalities, provinces and communities (TopoJSON) |
| [data/results/](data/results/) | CSV files read by the maps |
| [data/templates/](data/templates/) | input template |
| `data/raw/` | downloaded input files (not committed) |
| [maps/](maps/) | the viewer |
| [scripts/](scripts/) | data processing, local server and GIF animation |
| [tests/](tests/) | tests of the data processing |
| [vendor/](vendor/) | eurostat-map build used by the maps |

## eurostat-map version

Striped circles (`compositionSettings({ type: 'stripedCircle' })`) and symbols on custom geometries need a version of eurostat-map newer than 4.16.0. A build is kept in `vendor/`; to refresh it from a sibling checkout:

```sh
cd ../eurostat-map && npm run build && cp build/eurostatmap.min.js ../spanish-election-map/vendor/
```

## Tests

```sh
python -m unittest discover -s tests
```

## Sources

- Results: Ministerio del Interior, Spain, [infoelectoral](https://infoelectoral.interior.gob.es).
- Geometry: [es-atlas](https://github.com/martgnz/es-atlas) 0.6.0 (MIT), derived from data of the [Instituto Geográfico Nacional](https://www.ign.es) (CC BY 4.0), plus Usansolo, split from Galdakao since the 2023 election and added from IGN's features API ([details](data/geometry/LICENSE.md)). On maps of an election without separate figures for Usansolo, the two are drawn as one. Gibraltar is left out. The Canary Islands, Ceuta and Melilla are moved into frames; the cities use more detailed outlines ([data/geometry/cities.json](data/geometry/cities.json)). Areas numbered 53xxx are territories shared between municipalities, with no results of their own.
- Striped circle symbol: [StripedCircle](https://github.com/jgaffuri/StripedCircle) by Julien Gaffuri.

## Licence

The code in this repository is under the [European Union Public Licence 1.2](LICENSE) (EUPL-1.2), the licence of eurostat-map. Third-party material keeps its own terms:

- the geometry: see [data/geometry/LICENSE.md](data/geometry/LICENSE.md);
- the results: published by the Ministerio del Interior, to be credited as the source;
- the library build in `vendor/`: [eurostat-map](https://github.com/eurostat/eurostat-map) (EUPL-1.2) and the open-source packages it bundles.

