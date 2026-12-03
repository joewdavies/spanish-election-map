# Spanish election maps

Thematic maps of the results of Spain's general elections to the Congress of Deputies, by municipality, province and autonomous community, drawn with [eurostat-map](https://github.com/eurostat/eurostat-map).

**[Open the maps](https://joewdavies.github.io/spanish-election-map/maps/)**

<p align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&map=dorling"><img src="docs/images/land-to-stripes.gif" width="800" alt="Animation: the map of winning parties by municipality turns into circles sized by votes, which then split into stripes by each party’s share"></a></p>

<table>
<tr>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&map=winner"><img src="docs/images/winner.webp" alt="Map of Spain’s municipalities coloured by the winning party, darker where its share is higher"></a><br><b>Winning party</b></td>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&map=dorling"><img src="docs/images/dorling.webp" alt="Circles for every municipality, sized by votes and coloured by the winner"></a><br><b>Non-contiguous (Dorling) cartogram: land doesn’t vote</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&map=seats"><img src="docs/images/seats.webp" alt="The 350 seats of Congress as hexagons grouped by province"></a><br><b>One hexagon per seat</b></td>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&map=striped&amp;level=provinces"><img src="docs/images/striped.webp" alt="A circle per province, sized by votes and striped by each party’s share"></a><br><b>Striped circles</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&map=blend"><img src="docs/images/blend.webp" alt="Municipalities coloured by the balance of PP, PSOE and Vox"></a><br><b>Three-party blend</b></td>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&map=multiples"><img src="docs/images/strongholds.webp" alt="Four cartograms of squares sized by votes, shaded by each party’s share"></a><br><b>Party strongholds: Demers cartograms</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&map=contiguous"><img src="docs/images/contiguous.webp" alt="Provinces stretched until their area follows the votes cast"></a><br><b>Contiguous cartogram</b></td>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&amp;map=contiguous&amp;shade=0&amp;joined=0"><img src="docs/images/noncontiguous.webp" alt="Provinces drawn as separate shapes whose areas follow the votes cast, no longer joined to their neighbours"></a><br><b>Non-contiguous area cartogram</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&map=share&compare=1&how=swing&measure=pp-psoe"><img src="docs/images/change.webp" alt="An arrow per province showing the swing between PSOE and PP"></a><br><b>Swing arrows</b></td>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&amp;map=dots"><img src="docs/images/dots.webp" alt="Dots standing for votes, coloured by party, where people live in each municipality"></a><br><b>Dot map of votes</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&amp;map=faded"><img src="docs/images/faded.webp" alt="Municipalities coloured by the winning party, paler where few voters live in each square kilometre"></a><br><b>Winners faded by voter density</b></td>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&amp;map=swingometer"><img src="docs/images/swingometer.webp" alt="An arrow per province, turned by the swing between PSOE and PP and sized by votes, orange where the winner changed hands"></a><br><b>Swing-o-meter</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&amp;map=mushroom"><img src="docs/images/mushroom.webp" alt="A circle per province, its upper half the PP’s votes and its lower half the PSOE’s"></a><br><b>PSOE against PP, in halves</b></td>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&amp;map=flipped"><img src="docs/images/flipped.webp" alt="Municipalities where first place passed between PP and PSOE, the rest blank"></a><br><b>Flipped between PP and PSOE</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&amp;map=nobody"><img src="docs/images/nobody.webp" alt="Municipalities coloured by the share of blank votes"></a><br><b>What if ‘nobody’ was on the ballot?</b></td>
<td width="50%" align="center"><a href="https://joewdavies.github.io/spanish-election-map/maps/?lang=en&amp;map=winner"><img src="docs/images/magnified.webp" alt="The winning party by municipality, with magnifying glasses over Madrid and Barcelona"></a><br><b>Magnifying glasses over the crowded cities</b></td>
</tr>
</table>

*The maps show the provisional 2026 results. Select one to open it.*

## Maps

| Map | Technique | Levels |
| --- | --- | --- |
| [Winning party](https://joewdavies.github.io/spanish-election-map/maps/?map=winner) | categorical choropleth, shaded by the winner's share of the vote | all |
| [Support for one party](https://joewdavies.github.io/spanish-election-map/maps/?map=share) | classed choropleth in the party's colours, with the same uneven classes for every party and level: none, under 1%, 1–5, 5–10, 10–20, 20–35, 35–50 and 50% or more | all |
| [Turnout](https://joewdavies.github.io/spanish-election-map/maps/?map=turnout) | choropleth on a continuous scale, from 60% to 90% in every election; or its change since the previous one | all |
| [Winners where people live](https://joewdavies.github.io/spanish-election-map/maps/?map=faded) | categorical choropleth, paler where there are few voters per km² ("value by alpha") | all |
| [Where the votes are](https://joewdavies.github.io/spanish-election-map/maps/?map=dots) | dot density: one dot for every 1,000 votes (250 zoomed in; 2,000 and 500 on phones), placed where people live in its municipality; the parties of the regions share one colour | municipalities |
| [Flipped between PP and PSOE](https://joewdavies.github.io/spanish-election-map/maps/?map=flipped) | change map: only the areas where first place passed from the PSOE to the PP or back since the previous election | all |
| [Votes for nobody](https://joewdavies.github.io/spanish-election-map/maps/?map=nobody) | choropleth of blank votes (*en blanco*) as a share of valid votes | all |
| [PP, PSOE and Vox compared](https://joewdavies.github.io/spanish-election-map/maps/?map=blend) | ternary choropleth: the balance of PP, PSOE and Vox compared with the average place, in the parties' own colours | all |
| [Vote split across the land](https://joewdavies.github.io/spanish-election-map/maps/?map=stripes) | each area filled with stripes as wide as each party's share | all |
| [How the vote split](https://joewdavies.github.io/spanish-election-map/maps/?map=striped) | proportional symbols: circle area follows the votes cast, stripe areas the parties' shares | all |
| [Vote split as pies](https://joewdavies.github.io/spanish-election-map/maps/?map=pie) | proportional pie charts | all |
| [Winners, sized by votes](https://joewdavies.github.io/spanish-election-map/maps/?map=dorling) | non-overlapping circles sized by votes, coloured by the winner | all |
| [Area by votes](https://joewdavies.github.io/spanish-election-map/maps/?map=contiguous) | areas stretched until they follow the votes cast, neighbours staying joined (or, with “Keep areas joined” off, a non-contiguous cartogram where each keeps its own shape) | provinces, communities |
| [PSOE against PP, in halves](https://joewdavies.github.io/spanish-election-map/maps/?map=mushroom) | mushroom map: two half circles on one scale, the PP's votes above and the PSOE's below | provinces, communities |
| [Swing-o-meter: PSOE and PP](https://joewdavies.github.io/spanish-election-map/maps/?map=swingometer) | swing-o-meter map: arrows turned by the swing between PSOE and PP and sized by the votes cast, with a dial as legend; areas where the winner changed hands are in orange | provinces, communities, municipalities |
| [Swing-o-meter: the left and the right](https://joewdavies.github.io/spanish-election-map/maps/?map=swingblocs) | the same with the parties of the left against those of the right (listed under the map); orange where the lead passed from one side to the other | provinces, communities, municipalities |
| [Seats in Congress](https://joewdavies.github.io/spanish-election-map/maps/?map=seats) | one hexagon per seat, grouped by province near its place | provinces |
| [Seats by province](https://joewdavies.github.io/spanish-election-map/maps/?map=tileseats) | one tile per province, one dot per seat | provinces |
| [Votes by province](https://joewdavies.github.io/spanish-election-map/maps/?map=tiles) | one tile per province, with a striped circle of its vote | provinces |
| [Party strongholds](https://joewdavies.github.io/spanish-election-map/maps/?map=multiples) | small multiples of a Demers cartogram (a square per area, sized by votes), one for each of the four largest parties, shaded by its share | provinces, communities |
| Compare with the previous election (on the maps of one party and of turnout) | gains and losses in percentage points; [swing arrows](https://joewdavies.github.io/spanish-election-map/maps/?map=share&compare=1&how=swing&measure=pp-psoe) for a party, turnout, or between two parties or blocs, their widths following the votes cast (which can be switched off) and their legend following the zoom; or swiping between the two elections | with two elections |

Maps which show the same thing in different ways share one entry in the column of maps, with a “Show as” choice: winners as whole areas or faded where few live; votes as circles (winner, stripes or pies); and province tiles (seats or votes). The maps of one party and of turnout can be compared with the previous election: as gains and losses, as swing arrows, or by swiping.

- **PSOE against PP**: on the map of one party, drag a divider between the two parties' shares.
- **Seats on the winners**: the map of the winning party can show a dot for every seat, province by province.
- **Swipe to compare**: on the map of the winning party, and when comparing a party or turnout, drag a divider across the map to see the previous election on its left. It also moves with the arrow keys, and the maps of gains and losses give the same comparison without dragging.
- **Area by votes** can keep areas joined (a contiguous cartogram) or apart, each keeping its shape (a non-contiguous cartogram).

Striped circles and pie charts can be drawn in place or as Dorling cartograms. Every geographic map can show the main cities; the cartograms name their provinces.

### Cartographic choices

- **Land doesn't vote.** A choropleth of municipalities gives most of the picture to large, thinly populated places. The cartograms and proportional symbols give each place a size according to its votes instead; the two are best read together.
- **Party colours** are those the parties use. Others are grey, ties dark grey.
- **Joint lists:** in 2026 the votes and seats of UPN–PP, the list of Unión del Pueblo Navarro and the PP in Navarre, count as the PP's. In 2023, when UPN stood against the PP, it is shown apart; comparisons between the two elections count them together.
- **Shares** are of valid votes (votes for candidacies plus blank votes), as the Ministry reports them. Turnout is voters as a share of the census.
- **The Canary Islands, Ceuta and Melilla** are drawn in boxes along the bottom. The islands keep the scale of the peninsula as far as their box allows; the two cities are enlarged.
- **The projection** is a Lambert conformal conic with standard parallels at 36° and 44° N, centred at 3° W.
- **Comparisons** between elections group parties which ran apart or together (for example Sumar with Frente Amplio, Podemos and their allies) as set out in [config/comparison.json](config/comparison.json). Swing is two-sided (Butler) swing: half the gain of one side minus the gain of the other.
- **Seats** are those the Ministry awards; they are not recalculated.

## Data

### Results

- **Source:** Ministerio del Interior, [infoelectoral](https://infoelectoral.interior.gob.es) (definitive files), and its provisional count on election night.
- **Provisional 2026 results:** read by [scripts/read_ministry_app.py](scripts/read_ministry_app.py) from the Ministry's offline results application (count of 30 November 2026, 03:12, with 99.99% of polling stations). They do not yet include votes cast from abroad.
- **Processing:** [scripts/build_data.py](scripts/build_data.py) reads the Ministry's fixed-width files (or a simple CSV of the provisional count), matches each candidacy to a party ([config/](config/)), and writes one table per level to [data/results/](data/results/): votes per party, blank and null votes, census, voters, the winner and its share, and seats by province.
- **Party matching:** names are compared in upper case without accents or punctuation; anything unmatched counts as "others".
- **Levels:** provinces and communities are summed from municipalities where the Ministry gives only municipalities. Province totals and seats come from the official province records, which in the definitive files include votes cast from abroad; municipal figures do not.

### Boundaries

- [es-atlas](https://github.com/martgnz/es-atlas) 0.6.0, derived from the boundaries of the [Instituto Geográfico Nacional](https://www.ign.es) (CC BY 4.0).
- **Usansolo**, split from Galdakao since the 2023 election, is added from IGN's features API. Where an election has no separate figures for it, the two are drawn as one ([details](data/geometry/LICENSE.md)).
- **Ceuta and Melilla** use more detailed IGN outlines, since they are enlarged ([data/geometry/cities.json](data/geometry/cities.json)).
- **Place names** shown on zooming in are the Spanish places of Eurostat's [euronym](https://github.com/eurostat/euronym), © EuroGeographics.
- **Where people live**, for the dot density map: Eurostat's 1 km population grid of the 2021 census (source: Eurostat), given to municipalities by [scripts/build_population.py](scripts/build_population.py). Each dot goes to a grid cell in proportion to its inhabitants, with some spread when seen from afar.
- Gibraltar is left out. Areas numbered 53xxx are lands shared between municipalities, with no results of their own.

### Symbols

The striped circle follows [StripedCircle](https://github.com/jgaffuri/StripedCircle) by Julien Gaffuri: the stripes are cut so that their areas, not their widths, follow the shares.

## Licence

The code is under the [European Union Public Licence 1.2](LICENSE), the licence of eurostat-map. The results are published by the Ministerio del Interior and the boundaries are IGN's (CC BY 4.0); see [data/geometry/LICENSE.md](data/geometry/LICENSE.md). The font is [Source Sans 3](maps/fonts/LICENSE.txt) (SIL Open Font License).
