# Geometry licence

Obra derivada de las unidades administrativas del [Instituto Geográfico Nacional](https://www.ign.es) 2024-2026, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ign.es ([condiciones de uso](https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf)).

`spain.topojson` is `es/municipalities.json` from [es-atlas](https://github.com/martgnz/es-atlas) 0.6.0, with one change: Usansolo (48916), created since, is divided from Galdakao (48036) along the line in IGN's [features API](https://api-features.ign.es/collections/administrativeunit), retrieved on 29 November 2026. See [scripts/update_geometry.py](../../scripts/update_geometry.py). `cities.json` holds detailed outlines of Ceuta and Melilla from the same API, simplified, retrieved on 30 November 2026 ([scripts/fetch_city_outlines.py](../../scripts/fetch_city_outlines.py)); the maps enlarge the two cities in their own boxes.

`placenames.csv` holds the Spanish places of Eurostat's [euronym](https://github.com/eurostat/euronym) (version 3, 50 m resolution), retrieved on 30 November 2026: place names © EuroGeographics, under the [EuroGeographics Open Data Licence](https://www.mapsforeurope.org/licence).

`population.json` holds the populated cells of Spain in Eurostat's [1 km grid of the 2021 census](https://ec.europa.eu/eurostat/web/gisco/geodata/population-distribution/population-grids) (source: Eurostat, Census 2021 population grid), retrieved on 30 November 2026, each given to a municipality ([scripts/build_population.py](../../scripts/build_population.py)). The dot density map places its dots by them.

es-atlas is distributed under the licence below.

```
MIT License

Copyright (c) 2016-2018 Martín González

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
```
