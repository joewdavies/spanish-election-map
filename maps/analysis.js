// Further cartographic views: change since the previous election, swing arrows, seat and tile cartograms, a
// contiguous cartogram, a three-party blend and winners faded by their number of votes. Each view takes the context
// prepared by app.js and returns { mapType, layers, setup(map) }, with an optional tooltip.

/** Stacked lines of a name, centred on x, the block's middle at y. */
const nameLabels = (id, x, y, lineHeight) =>
    provinceName(id).map((text, i, lines) => ({ text, x, y: y + (i - (lines.length - 1) / 2) * lineHeight, class: 'cell', dy: 3.5 }))

const signed = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + formatNumber(Math.abs(v), 1)

/** The share of valid votes of a set of parties, in percent. */
const shareOf = (record, ids) => (100 * d3.sum(ids, (id) => record.votes[id] || 0)) / record.valid
const turnoutOf = (record) => (record.census ? (100 * record.voters) / record.census : undefined)

/** What can be compared between two elections: turnout, groups of parties, and the parties outside any group. */
function changeMeasures({ parties, comparison, results, previous }) {
    const groups = comparison.groups.map((g) => ({ ...g, label: t(g.label, g.labelEs || g.label) }))
    const grouped = new Set(groups.flatMap((g) => g.parties))
    const hasVotes = (ids, records) => [...records.values()].some((r) => ids.some((id) => r.votes[id] > 0))
    const both = [
        ...parties.filter((p) => p.id !== 'other' && !grouped.has(p.id)).map((p) => ({ ...p, parties: [p.id] })),
        ...groups,
    ].filter((m) => hasVotes(m.parties, results) || hasVotes(m.parties, previous.results))
    return [...both, { id: 'turnout', label: t('Turnout', 'Participación'), color: '#5e3c99' }]
}

/** The measure's change in percentage points in one region, or ':' without figures for both elections. */
function changeIn(measure, now, before) {
    if (!now || !before) return ':'
    if (measure.id === 'turnout') {
        const a = turnoutOf(now)
        const b = turnoutOf(before)
        return a === undefined || b === undefined ? ':' : a - b
    }
    return shareOf(now, measure.parties) - shareOf(before, measure.parties)
}

/** Two-sided (Butler) swing in points, positive towards the right-hand side. */
function swingIn(swing, now, before) {
    if (!now || !before) return ':'
    const move = (ids) => shareOf(now, ids) - shareOf(before, ids)
    return (move(swing.right) - move(swing.left)) / 2
}

function swingMeasures(context) {
    const swings = context.comparison.swings.map((s) => ({
        ...s,
        label: t(s.label, s.labelEs || s.label),
        leftLabel: t(s.leftLabel, s.leftLabelEs || s.leftLabel),
        rightLabel: t(s.rightLabel, s.rightLabelEs || s.rightLabel),
    }))
    return [...swings, ...changeMeasures(context).map((m) => ({ ...m, label: `${m.label}: ${t('gain or loss', 'subida o bajada')}` }))]
}

const points = (v) => `${signed(v)} ${t('points', 'puntos')}`

const comparisonTooltip = (context, label, value, describe = points) => (region) => {
    const id = region.properties.id
    const name = context.results.get(id)?.name || region.properties.na
    const v = value(id)
    return `<div class="em-tooltip-bar">${escapeHtml(name)}</div><div class="em-tooltip-text">${escapeHtml(label)}<br>
        <b>${v === ':' ? t('No data', 'Sin datos') : describe(v)}</b> ${t('since', 'desde')} ${context.previous.election}
        ${context.results.has(id) ? context.resultsOf(context.results.get(id)) : ''}</div>`
}

function changeView(context) {
    const { measure, values, results, previous, legend, backgroundLayers } = context
    const value = (id) => changeIn(measure, results.get(id), previous.results.get(id))
    const thresholds = [-10, -5, -2, -0.5, 0.5, 2, 5, 10]
    const gain = d3.rgb(measure.color).darker(1.2).formatHex()
    const ramp = d3.piecewise(d3.interpolateLab, ['#5c3a1e', '#b9936c', '#f4f4f4', measure.color, gain])
    return {
        mapType: 'choropleth',
        layers: backgroundLayers(),
        subtitle: `${measure.label}: ${t('change since', 'cambio desde')} ${previous.election} (${t('percentage points', 'puntos porcentuales')})`,
        setup(map) {
            map.classificationMethod('threshold')
                .thresholds(thresholds)
                .colors(d3.range(thresholds.length + 1).map((i) => ramp(i / thresholds.length)))
            map.statData().setData(values((r) => value(r.code)))
            map.legend({ ...legend, title: t('Change (points)', 'Cambio (puntos)'), decimals: 1, ...(LANG === 'es' ? { labelFormatter: (v) => formatNumber(v, 1) } : {}) })
        },
        tooltip: comparisonTooltip(context, measure.label, value),
    }
}

function swingView(context) {
    const { measure, values, results, previous, legend, level, symbolLayers } = context
    const twoSided = !!measure.left
    const value = (id) => (twoSided ? swingIn : changeIn)(measure, results.get(id), previous.results.get(id))
    const colorOf = (ids) => context.parties.find((p) => p.id === ids[0])?.color
    const size = { municipalities: 16, provinces: 52, ccaa: 70 }[level] * Math.max(0.6, context.scale)
    const all = [...results.keys()].map(value).filter((v) => v !== ':')
    const largest = Math.max(1, d3.max(all, Math.abs) || 1)
    const legendValues = [...new Set([Math.ceil(largest), Math.ceil(largest / 2), Math.ceil(largest / 5)])]
    return {
        mapType: 'ps',
        layers: symbolLayers(),
        subtitle: twoSided
            ? `${t('Swing', 'Trasvase')} ${measure.label.charAt(0).toLowerCase()}${measure.label.slice(1)} ${t('since', 'desde')} ${previous.election}`
            : `${measure.label} ${t('since', 'desde')} ${previous.election}`,
        setup(map) {
            map.statData('size').setData(values((r) => value(r.code)))
            map.psSettings({
                shape: 'arrow',
                minSize: 0,
                maxSize: size,
                positiveFill: twoSided ? colorOf(measure.right) : measure.color,
                negativeFill: twoSided ? colorOf(measure.left) : '#6b4a2f',
                stroke: '#ffffff',
                strokeWidth: level === 'municipalities' ? 0.1 : 0.5,
            })
            // leaning right or left for a swing between two sides; up or down for a gain or loss
            const width = { municipalities: 1, provinces: 4, ccaa: 6 }[level]
            map.psArrowSettings({
                positiveAngle: twoSided ? 50 : 0,
                negativeAngle: twoSided ? -50 : 180,
                width,
                headWidth: width * 3,
                headLength: width * 2.5,
            })
            map.psSettings({ hoverRing: true })
            map.legend({
                ...legend,
                sizeLegend: {
                    title: twoSided ? t('Swing (points)', 'Trasvase (puntos)') : t('Change (points)', 'Cambio (puntos)'),
                    values: legendValues,
                    labelFormatter: (v) => `${v}`,
                    positiveText: twoSided ? `${t('Towards', 'Hacia')} ${measure.rightLabel.split(' (')[0]}` : t('Gain', 'Subida'),
                    negativeText: twoSided ? `${t('Towards', 'Hacia')} ${measure.leftLabel.split(' (')[0]}` : t('Loss', 'Bajada'),
                    noData: false,
                },
                colorLegend: false,
            })
        },
        tooltip: comparisonTooltip(
            context,
            measure.label,
            value,
            twoSided
                ? (v) =>
                      `${formatNumber(Math.abs(v), 1)} ${t('point swing to', 'puntos de trasvase hacia')} ${(v < 0 ? measure.leftLabel : measure.rightLabel).split(' (')[0]}`
                : points
        ),
    }
}

/** The largest polygon of a region: its name belongs there, not between its islands. */
function largestPart(feature) {
    const { geometry } = feature
    if (geometry.type !== 'MultiPolygon') return geometry
    const path = d3.geoPath()
    return geometry.coordinates.map((c) => ({ type: 'Polygon', coordinates: c })).sort((a, b) => path.area(b) - path.area(a))[0]
}

/** Where cell cartograms start from: the middle of each province, with the room each part of the map has. */
function cellLayout(context, count, size, shape, gap) {
    const { geometry, width, height } = context
    const path = d3.geoPath()
    const regions = geometry.regions.map((f) => {
        const [x, y] = path.centroid(largestPart(f))
        return { id: f.id, x, y, count: count(f.id) }
    })
    const half = size / 2
    const groups = [-1, ...INSETS.keys()].map((index) => {
        const members = regions.filter((r) => insetOf(r.id, 'provinces') === index)
        let extent = [[context.left + half, 70 + half], [width - half - 4, height - half - 4]]
        if (index >= 0) {
            const [[x0, y0], [x1, y1]] = path.bounds(geometry.frame[index])
            // a city has one region: its cells are made apart and put in the middle of its box, under the title
            if (index > 0) {
                const made = eurostatmap.cellCartogram(members.map((r) => ({ ...r, x: 0, y: 0 })), { size, shape, gap })
                return moveCells(made, (x0 + x1) / 2, (y0 + 26 + y1) / 2)
            }
            extent = [[x0 + half + 3, y0 + half + 3], [x1 - half - 3, y1 - half - 3]]
        }
        return eurostatmap.cellCartogram(members, { size, shape, gap, extent })
    })
    return {
        cells: groups.flatMap((g) => g.cells),
        outlines: groups.map((g) => g.outlines),
        centers: new Map(groups.flatMap((g) => [...g.centers])),
    }
}

/** A cell cartogram made around the origin, moved so that the middle of its cells is at (x, y). */
function moveCells({ cells, outlines, centers }, x, y) {
    const [[cx, cy]] = [...centers.values()]
    const move = (c) => (typeof c[0] === 'number' ? [c[0] + x - cx, c[1] + y - cy] : c.map(move))
    const moved = (f) => ({ ...f, geometry: { type: f.geometry.type, coordinates: move(f.geometry.coordinates) } })
    return { cells: cells.map(moved), outlines: moved(outlines), centers: new Map([...centers].map(([id, c]) => [id, move(c)])) }
}

function seatView(context) {
    const { results, parties, legend, geometry, names } = context
    const total = (id) => d3.sum(Object.values(results.get(id)?.seats || {}))
    // a gap between the provinces, so that neighbouring groups of the same colour stay apart
    const { cells, outlines, centers } = cellLayout(context, total, 26 * context.scale, 'hexagon', 5 * context.scale)

    // within a province the seats run from left to right in the order of the parties
    const winnerOfCell = {}
    for (const [id, group] of d3.group(cells, (c) => c.properties.region)) {
        const seats = parties.flatMap((p) => Array(results.get(id).seats[p.id] || 0).fill(p.id))
        group
            .map((c) => ({ id: c.properties.id, at: d3.geoPath().centroid(c) }))
            .sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1])
            .forEach((c, i) => (winnerOfCell[c.id] = seats[i]))
    }
    cells.forEach((c) => (c.properties.na = names.get(c.properties.region)))
    const seatsOf = Object.fromEntries(parties.map((p) => [p.id, d3.sum([...results.values()], (r) => r.seats?.[p.id] || 0)]))
    const present = parties.filter((p) => seatsOf[p.id] > 0)

    return {
        mapType: 'categorical',
        layers: [
            { id: 'inset-box', class: 'inset-box', features: geometry.frame },
            { id: 'seats', class: 'regions seats', statisticalRegions: true, features: cells },
            { id: 'province-outlines', class: 'borders seat-outlines', features: outlines },
        ],
        subtitle: `${t('One hexagon per seat', 'Un hexágono por escaño')} (${d3.sum(Object.values(seatsOf))} ${t('seats', 'escaños')}), ${t('grouped by province', 'agrupados por provincia')}`,
        setup(map) {
            map.classToFillStyle(Object.fromEntries(present.map((p) => [p.id, p.color])))
            map.classToText(Object.fromEntries(present.map((p) => [p.id, `${p.label} ${seatsOf[p.id]}`])))
            map.statData().setData(winnerOfCell)
            context.mapLabels.push(...[...centers].filter(([id]) => insetOf(id, 'provinces') < 1).flatMap(([id, [x, y]]) => nameLabels(id, x, y, 11)))
            map.legend({ ...legend, title: t('Seats', 'Escaños'), order: [...present].sort((a, b) => seatsOf[b.id] - seatsOf[a.id]).map((p) => p.id), noData: false })
        },
        tooltip: (cell) => {
            const r = results.get(cell.properties.region)
            return `<div class="em-tooltip-bar">${escapeHtml(r.name)}</div><div class="em-tooltip-text">
                ${context.resultsOf(r)}<div class="summary">${total(r.code)} ${t('seats', 'escaños')}</div></div>`
        },
    }
}

function tileView(context) {
    const { results, parties, legend, geometry, names, values } = context
    const size = Math.round(70 * context.scale)
    const { cells, centers } = cellLayout(context, () => 1, size, 'square')
    const codes = parties.map((p) => p.id)
    // each name sits right above its circle, and the two are centred in the tile together. So the circles' radii are
    // needed here: eurostat-map sizes them by area between the smallest and the largest total
    // without names (a phone) the circles can take more of their tiles
    const range = context.scale < 1 ? [3, size * 0.45] : [6, 23]
    const lineHeight = 10
    const total = (id) => d3.sum(codes, (code) => results.get(id)?.votes[code] || 0)
    const radius = d3.scaleSqrt().domain(d3.extent(cells, (c) => total(c.properties.region))).range(range)
    const nameAt = []
    // how far each circle moves up to the middle of its tile when the names are switched off
    const symbolShifts = new Map()
    // the circles are drawn on small squares, whose middles are where the circles go
    const tiles = cells.map((c) => {
        const id = c.properties.region
        const [x, y] = centers.get(id)
        const nameHeight = provinceName(id).length * lineHeight
        const r = radius(total(id))
        const top = insetOf(id, 'provinces') < 1 ? y - (nameHeight + 2 + 2 * r) / 2 : y - nameHeight - 2 - r
        // Ceuta and Melilla are named by their boxes
        if (insetOf(id, 'provinces') < 1) {
            nameAt.push([id, x, top + nameHeight / 2])
            symbolShifts.set(id, (nameHeight + 2) / 2)
        }
        const middle = top + nameHeight + 2 + r
        const half = 6
        const ring = [
            [x - half, middle - half],
            [x + half, middle - half],
            [x + half, middle + half],
            [x - half, middle + half],
            [x - half, middle - half],
        ]
        return { type: 'Feature', id, properties: { id, na: names.get(id) }, geometry: { type: 'Polygon', coordinates: [ring] } }
    })
    return {
        symbolShifts,
        mapType: 'pie',
        layers: [
            { id: 'inset-box', class: 'inset-box', features: geometry.frame },
            { id: 'tiles', class: 'tiles', features: cells },
            { id: 'anchors', class: 'regions anchors', statisticalRegions: true, features: tiles },
        ],
        subtitle: t(
            'One tile per province; circle area shows votes, stripes show party shares',
            'Una tesela por provincia: la superficie del círculo indica los votos y las franjas, su reparto'
        ),
        setup(map) {
            for (const code of codes) map.statData(code).setData(Object.fromEntries(tiles.map((t) => [t.id, results.get(t.id)?.votes[code] ?? ':'])))
            map.statCodes(codes)
                .catColors(Object.fromEntries(parties.map((p) => [p.id, p.color])))
                .catLabels(Object.fromEntries(parties.map((p) => [p.id, p.label])))
            map.compositionSettings({ type: 'stripedCircle', order: codes, minSize: range[0], maxSize: range[1], strokeFill: '#333333', strokeWidth: 0.5, hoverOutline: false, hoverRing: true })
            context.mapLabels.push(...nameAt.flatMap(([id, x, y]) => nameLabels(id, x, y, lineHeight)))
            map.legend({
                ...legend,
                colorLegend: { title: t('Party', 'Partido'), noData: false },
                sizeLegend: { ...context.sizeLegend, title: t('Votes for candidacies', 'Votos a candidaturas'), noDataText: t('No data', 'Sin datos') },
            })
        },
    }
}

function contiguousView(context) {
    const { results, parties, legend, geometry, values } = context
    const value = (f) => results.get(f.id)?.valid || 0
    const path = d3.geoPath()
    const mainland = geometry.regions.filter((f) => insetOf(f.id, context.level) < 0)

    // stretch the mainland, then give the new shape all the room around the legend and the Canary Islands
    const stretched = eurostatmap.contiguousCartogram(mainland, value, { iterations: 8 })
    const { k, tx, ty } = context.obstacles
        ? fitAround(outlinePoints(stretched, (p) => p), { x0: 10, y0: 62, x1: context.width - 10, y1: context.height - 10 }, context.obstacles)
        : { k: 1, tx: 0, ty: 0 }
    const fit = ([x, y]) => [k * x + tx, k * y + ty]
    const transform = (features, fn) => {
        const walk = (coords) => (typeof coords[0] === 'number' ? fn(coords) : coords.map(walk))
        return features.map((f) => ({ ...f, geometry: { type: f.geometry.type, coordinates: walk(f.geometry.coordinates) } }))
    }
    const fitted = transform(stretched, fit)

    // the territories apart from the rest are resized to the same area per vote as the mainland, and set side by side
    // in their boxes. Where they would not fit, those of one box are reduced alike
    const areaPerVote = d3.sum(fitted, (f) => path.area(f)) / d3.sum(fitted, value)
    const resized = geometry.frame.flatMap((frame, index) => {
        const members = geometry.regions.filter((f) => insetOf(f.id, context.level) === index)
        const [[fx0, fy0], [fx1, fy1]] = path.bounds(frame)
        const top0 = fy0 + (index ? 26 : 0)
        const slot = (fx1 - fx0) / (members.length || 1)
        const wanted = members.map((f) => {
            const factor = Math.sqrt((areaPerVote * value(f)) / path.area(f)) || 1
            const [[left, top], [right, bottom]] = path.bounds(f)
            return { f, factor, left, top, right, bottom }
        })
        const reduction = Math.min(1, ...wanted.map((w) => Math.min((slot - 10) / (w.factor * (w.right - w.left)), (fy1 - top0 - 10) / (w.factor * (w.bottom - w.top)))))
        // west to east, as on the map
        return wanted
            .sort((p, q) => p.left - q.left)
            .flatMap(({ f, factor, left, top, right, bottom }, i) => {
                const k = factor * reduction
                return transform([f], ([x, y]) => [fx0 + slot * (i + 0.5) + k * (x - (left + right) / 2), (top0 + fy1) / 2 + k * (y - (top + bottom) / 2)])
            })
    })
    const categories = [...parties.map((p) => p.id), 'tie'].filter((id) => [...results.values()].some((r) => r.winner === id))
    // names go where the regions have moved to
    const nameAt = [...fitted, ...resized].map((f) => [f.id, path.centroid(largestPart(f))])
    return {
        mapType: 'categorical',
        layers: [
            { id: 'inset-box', class: 'inset-box', features: geometry.frame },
            { id: 'regions', class: 'regions cartogram', statisticalRegions: true, features: [...fitted, ...resized] },
        ],
        subtitle: t(
            'Contiguous cartogram: areas follow the number of valid votes; colour shows the winner',
            'Cartograma contiguo: la superficie sigue el número de votos válidos y el color indica el ganador'
        ),
        setup(map) {
            map.classToFillStyle({ ...Object.fromEntries(parties.map((p) => [p.id, p.color])), tie: '#444444' })
            map.classToText({ ...Object.fromEntries(parties.map((p) => [p.id, p.label])), tie: t('Tie', 'Empate') })
            map.statData().setData(values((r) => r.winner))
            if (context.level === 'provinces') {
                context.mapLabels.push(...nameAt.filter(([id]) => insetOf(id, context.level) < 1).flatMap(([id, [x, y]]) => nameLabels(id, x, y, 11)))
            } else {
                context.mapLabels.push(...nameAt.filter(([id]) => insetOf(id, context.level) < 0).map(([id, [x, y]]) => ({ text: shortName(context.names.get(id)), x, y, class: 'cell', dy: 3.5 })))
            }
            map.legend({ ...legend, title: t('Winner', 'Ganador'), order: categories, noData: false })
        },
    }
}

/** What a colour of the three-party triangle means: how the places of that colour differ from the average. */
function blendColourTooltip(level, labels) {
    const [one, many] = {
        municipalities: [t('municipality', 'municipio'), t('municipalities', 'municipios')],
        provinces: [t('province', 'provincia'), t('provinces', 'provincias')],
        ccaa: [t('community', 'comunidad'), t('communities', 'comunidades')],
    }[level]
    const list = (names) => names.join(t(' and ', ' y '))
    // party names, rather than the axis titles of the triangle
    return ({ color, count, shares, average }) => {
        const title = `<div class="em-tooltip-bar"><span class="swatch" style="background:${color};border:1px solid #ffffff"></span>${
            count ? `${formatNumber(count)} ${count === 1 ? one : many}` : t('No place', 'Ningún lugar')
        } ${t('in this colour', 'con este color')}</div>`
        if (!shares) return title + `<div class="em-tooltip-text">${t('No place has this mix of votes.', 'Ningún lugar tiene esta combinación de voto.')}</div>`
        // parties at least three points above or below their average among the three
        const apart = (sign) => labels.filter((_, i) => sign * (shares[i] - average[i]) >= 0.03)
        const more = apart(1)
        const less = apart(-1)
        const meaning = [
            more.length ? `${t('more', 'más')} ${list(more)}` : '',
            less.length ? `${t('less', 'menos')} ${list(less)}` : '',
        ].filter(Boolean)
        const sentence = meaning.length
            ? `${t('Here there is', 'Aquí hay')} <b>${meaning.join(t(', and ', ' y '))}</b> ${t('than average.', 'que la media.')}`
            : t('Close to the average balance of the three.', 'Cerca del equilibrio medio entre los tres.')
        const percent = (v) => formatNumber(100 * v, 0) + '%'
        const rows = labels.map((label, i) => `<tr><td>${escapeHtml(label)}</td><td>${percent(shares[i])}</td><td>${percent(average[i])}</td></tr>`).join('')
        return `${title}<div class="em-tooltip-text">${sentence}
            <table class="results"><thead><tr><th></th><th>${t('Here', 'Aquí')}</th><th>${t('Average', 'Media')}</th></tr></thead><tbody>${rows}</tbody></table>
            <div class="summary">${t('Votes for these three parties = 100%', 'Votos a estos tres partidos = 100%')}</div></div>`
    }
}

function blendView(context) {
    const { values, legend, backgroundLayers, parties, level } = context
    const trio = ['psoe', 'vox', 'pp'].map((id) => parties.find((p) => p.id === id)).filter(Boolean)
    return {
        mapType: 'trivariateChoropleth',
        layers: backgroundLayers(),
        subtitle: `${t('Blend of', 'Mezcla de')} ${trio.map((p) => p.label).join(', ')}: ${t('colour shows their balance compared with the average area', 'el color indica su equilibrio frente al área media')}`,
        setup(map) {
            for (const p of trio) map.statData(p.id).setData(values((r) => (100 * r.votes[p.id]) / r.valid))
            map.ternaryCodes(trio.map((p) => p.id))
            // each corner of the triangle is the party's own colour, as on the other maps
            map.ternarySettings({ colors: trio.map((p) => p.color), neutralColor: '#e2e2e2', spread: 1.4, breaks: 5 })
            const lines = [
                ...trio.map((p) => `<tspan fill="${p.color}" font-weight="bold">■</tspan> ${t(`more ${p.label} than average`, `más ${p.label} que la media`)}`),
                t('Greyer: closer to the average', 'Más gris: más cerca de la media'),
                `<tspan fill="#000000">●</tspan> ${t('The black dot: the average', 'El punto negro: la media')}`,
                t('Hover a small triangle to see', 'Pase el ratón por un triángulo'),
                t('what its colour means, and where', 'para ver qué significa su color'),
            ]
            map.legend({
                ...legend,
                title: t('Which party stands out?', '¿Qué partido destaca?'),
                subtitle: lines.map((line, i) => `<tspan x="10" dy="${i ? '1.35em' : '0.4em'}">${line}</tspan>`).join(''),
                width: 272,
                height: 330,
                padding: { top: 120, right: 44, bottom: 40, left: 44 },
                labels: trio.map((p, i) => (i ? `${t(`${p.label} share`, `% ${p.label}`)} →` : `← ${t(`${p.label} share`, `% ${p.label}`)}`)),
                labelPosition: 'edge',
                showLines: true,
                showCenter: true,
                // the dot is explained above: a label and its line would cross the percentages
                centerLabel: false,
                showData: false,
                colorTarget: 'triangles',
                triangleTooltipFunction: blendColourTooltip(level, trio.map((p) => p.label)),
            })
        },
    }
}

function fadedView(context) {
    const { values, results, parties, legend, level, backgroundLayers } = context
    const thresholds = {
        municipalities: [250, 1000, 5000, 25000],
        provinces: [150000, 300000, 600000, 1200000],
        ccaa: [500000, 1000000, 2000000, 3000000],
    }[level]
    const categories = [...parties.map((p) => p.id), 'tie'].filter((id) => [...results.values()].some((r) => r.winner === id))
    return {
        mapType: 'categorical',
        layers: backgroundLayers(),
        subtitle: t('Winning party, faded where few votes were cast', 'Partido ganador, atenuado donde hubo pocos votos'),
        setup(map) {
            map.classToFillStyle({ ...Object.fromEntries(parties.map((p) => [p.id, p.color])), tie: '#444444' })
            map.classToText({ ...Object.fromEntries(parties.map((p) => [p.id, p.label])), tie: t('Tie', 'Empate') })
            map.categoryShading({
                thresholds,
                title: t('Valid votes', 'Votos válidos'),
                labelFormatter: d3.format('~s'),
                swatchWidth: 26,
                // "value by alpha": the party colour, increasingly opaque over white
                shades: (color, count) => d3.range(count).map((i) => d3.interpolateRgb('#ffffff', color)(0.15 + (0.85 * i) / (count - 1))),
            })
            map.statData().setData(values((r) => r.winner))
            map.statData('shade').setData(values((r) => r.valid))
            map.legend({ ...legend, title: t('Winner', 'Ganador'), order: categories })
        },
    }
}

const ANALYSIS = {
    change: changeView,
    swing: swingView,
    seats: seatView,
    tiles: tileView,
    contiguous: contiguousView,
    blend: blendView,
    faded: fadedView,
}
