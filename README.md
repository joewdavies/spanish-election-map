# spanish-election-map

Thematic maps of Spanish general election (Congress) results, drawn with [eurostat-map](https://github.com/eurostat/eurostat-map).

| Map | Technique | Default level |
| --- | --- | --- |
| Winning party | categorical choropleth | municipalities |
| Vote share of one party | choropleth | municipalities |
| Turnout | choropleth | municipalities |
| Striped circles | proportional symbols: area ∝ votes, stripe areas ∝ party shares | provinces |
| Pie charts | proportional pie charts | provinces |
| Dorling cartogram | non-overlapping circles, coloured by winner | provinces |
| Striped areas | stripe composition map | provinces |

Every map is available for municipalities, provinces and autonomous communities. Striped circles and pie charts can also be drawn as Dorling cartograms.

## View the maps

```sh
python scripts/serve.py
```

then open <http://localhost:8000/maps/>. The selection is kept in the URL, e.g. `?election=2023&map=striped&level=ccaa&dorling=1`.

## Add or update results

### From the Ministry of the Interior's files

Download the zip for the election from [infoelectoral](https://infoelectoral.interior.gob.es) ("Área de descargas"; the Congress municipal file for July 2023 is `02202307_MUNI.zip`) into `data/raw/`, then:

```sh
python scripts/build_data.py 2023 --zip data/raw/02202307_MUNI.zip
```

These files are published after the election. Province totals and seats come from the official province records, which include votes cast from abroad; municipal figures do not.

### From a CSV (election night, or any other source)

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

## Contents

```
config/             parties of each election
data/geometry/      municipalities, provinces and communities (TopoJSON)
data/results/       CSV files read by the maps
data/raw/           downloaded input files (not committed)
maps/               the viewer
scripts/            data processing and local server
vendor/             eurostat-map build used by the maps
```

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

- Results: Ministerio del Interior, Spain.
- Geometry: [es-atlas](https://github.com/martgnz/es-atlas) 0.6.0 (MIT), from data of the Instituto Geográfico Nacional (CC BY 4.0). Gibraltar is left out. The Canary Islands are moved into a frame. Areas numbered 53xxx are territories shared between municipalities, with no results of their own.
