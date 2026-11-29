// One page for every map: the controls are URL parameters (?election=2023&map=striped&level=provinces), so each
// view can be linked to, and a change simply reloads the page.

const WIDTH = 1130
const HEIGHT = 840

const MAPS = {
    winner: { label: 'Winning party (choropleth)', level: 'municipalities', shadable: true },
    share: { label: 'Vote share of one party (choropleth)', level: 'municipalities' },
    turnout: { label: 'Turnout (choropleth)', level: 'municipalities' },
    striped: { label: 'Striped circles', level: 'provinces', symbols: true },
    pie: { label: 'Pie charts', level: 'provinces', symbols: true },
    dorling: { label: 'Dorling cartogram of winners', level: 'provinces', symbols: true, shadable: true },
    stripes: { label: 'Striped areas (composition)', level: 'provinces' },
}

const LEVELS = { municipalities: 'Municipalities', provinces: 'Provinces', ccaa: 'Autonomous communities' }

// classes of the winner's share of valid votes (%), from the lightest to the darkest shade
const SHARE_THRESHOLDS = [30, 40, 50, 60]

// symbol radius range in pixels (area grows with the number of votes)
const SIZES = { municipalities: [0.8, 26], provinces: [6, 34], ccaa: [9, 44] }
// a Dorling cartogram can use larger circles, since they never overlap
const DORLING_SIZES = { municipalities: [0.8, 24], provinces: [10, 62], ccaa: [14, 68] }

const params = new URLSearchParams(location.search)
const number = d3.format(',')
const percent = (v, total) => (total ? ((100 * v) / total).toFixed(1) + '%' : '–')
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')

main().catch((error) => {
    console.error(error)
    const box = document.getElementById('message')
    box.hidden = false
    box.textContent = `The map could not be drawn: ${error.message}`
})

async function fetchJson(url) {
    // no-cache: results are overwritten while the count is going on
    const response = await fetch(url, { cache: 'no-cache' })
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
    return response.json()
}

async function main() {
    const elections = await fetchJson('../data/results/index.json')
    const election = elections.includes(params.get('election')) ? params.get('election') : elections[elections.length - 1]
    const meta = await fetchJson(`../data/results/${election}/meta.json`)

    const type = MAPS[params.get('map')] ? params.get('map') : 'winner'
    let level = params.get('level') || MAPS[type].level
    if (!meta.levels.includes(level)) level = meta.levels.includes(MAPS[type].level) ? MAPS[type].level : meta.levels[0]
    const parties = [...meta.parties, { id: 'other', label: 'Others', color: meta.otherColor }]
    const party = parties.find((p) => p.id === params.get('party')) || parties.find((p) => p.id === 'psoe') || parties[0]
    const dorling = type === 'dorling' || params.get('dorling') === '1'
    const shaded = !!MAPS[type].shadable && params.get('shade') === '1'

    setupControls({ elections, election, meta, type, level, parties, party, dorling, shaded })

    const [topology, rows] = await Promise.all([
        fetchJson('../data/geometry/spain.topojson'),
        d3.csv(`../data/results/${election}/${level}.csv?v=${encodeURIComponent(meta.generated)}`),
    ])
    const geometry = buildGeometry(topology, level, WIDTH, HEIGHT)

    // one record per region that has results
    const names = new Map(geometry.regions.map((f) => [f.id, f.properties.na]))
    const results = new Map()
    for (const row of rows) {
        const record = {
            code: row.code,
            name: row.name || names.get(row.code) || row.code,
            census: +row.census || 0,
            voters: +row.voters || 0,
            valid: +row.valid_votes || 0,
            winner: row.winner,
            winnerShare: row.winner_share ? +row.winner_share : ':',
            votes: Object.fromEntries(parties.map((p) => [p.id, +row[p.id] || 0])),
            seats: row['seats_other'] === undefined ? null : Object.fromEntries(parties.map((p) => [p.id, +row['seats_' + p.id] || 0])),
        }
        if (record.valid) results.set(row.code, record)
    }

    const unmapped = [...results.keys()].filter((code) => !names.has(code))
    if (unmapped.length) console.warn(`${unmapped.length} result(s) have no geometry: ${unmapped.join(', ')}`)

    draw({ meta, type, level, parties, party, dorling, shaded, geometry, results })
}

function setupControls({ elections, election, meta, type, level, parties, party, dorling, shaded }) {
    const fill = (id, entries, value) => {
        const select = document.getElementById(`select-${id}`)
        select.replaceChildren(...entries.map(([v, label]) => new Option(label, v, false, v === value)))
        select.onchange = () => {
            params.set(id, select.value)
            // each map type has its own natural level and options
            if (id === 'map') ['level', 'dorling'].forEach((p) => params.delete(p))
            location.search = params
        }
    }
    fill('election', elections.map((e) => [e, e]), election)
    fill('map', Object.entries(MAPS).map(([id, m]) => [id, m.label]), type)
    fill('level', meta.levels.map((l) => [l, LEVELS[l]]), level)
    fill('party', parties.map((p) => [p.id, p.label]), party.id)
    document.getElementById('party-control').hidden = type !== 'share'

    const checkbox = (id, checked, visible) => {
        const input = document.getElementById(id)
        input.checked = checked
        document.getElementById(`${id}-control`).hidden = !visible
        input.onchange = () => {
            params.set(id, input.checked ? '1' : '0')
            location.search = params
        }
    }
    checkbox('dorling', dorling, MAPS[type].symbols && type !== 'dorling')
    checkbox('shade', shaded, !!MAPS[type].shadable)
}

function tooltipFunction(results, parties) {
    return (region) => {
        const r = results.get(region.properties.id)
        const title = `<div class="em-tooltip-bar">${escapeHtml(r?.name || region.properties.na)}</div>`
        if (!r) return title + '<div class="em-tooltip-text">No data</div>'
        const rows = parties
            .filter((p) => r.votes[p.id] > 0)
            .sort((a, b) => (a.id === 'other') - (b.id === 'other') || r.votes[b.id] - r.votes[a.id])
            .map(
                (p) => `<tr><td><span class="swatch" style="background:${p.color}"></span>${escapeHtml(p.label)}</td>
                    <td>${percent(r.votes[p.id], r.valid)}</td><td>${number(r.votes[p.id])}</td>
                    ${r.seats ? `<td>${r.seats[p.id] || ''}</td>` : ''}</tr>`
            )
            .join('')
        const turnout = r.census ? `Turnout ${percent(r.voters, r.census)} · ` : ''
        return `${title}<div class="em-tooltip-text">
            <table class="results"><thead><tr><th></th><th>Share</th><th>Votes</th>${r.seats ? '<th>Seats</th>' : ''}</tr></thead>
            <tbody>${rows}</tbody></table>
            <div class="summary">${turnout}${number(r.valid)} valid votes</div></div>`
    }
}

function draw({ meta, type, level, parties, party, dorling, shaded, geometry, results }) {
    const municipal = level === 'municipalities'
    const symbols = MAPS[type].symbols
    const codes = parties.map((p) => p.id)
    const colors = Object.fromEntries(parties.map((p) => [p.id, p.color]))
    const labels = Object.fromEntries(parties.map((p) => [p.id, p.label]))

    // region values: { id: value }, ':' where a region has no result
    const values = (fn) => Object.fromEntries(geometry.regions.map((f) => [f.id, results.has(f.id) ? fn(results.get(f.id)) : ':']))

    const layers = [
        // first, so that the Canary Islands are drawn on top of their box
        { id: 'inset-box', class: 'inset-box', features: geometry.frame },
        {
            id: 'regions',
            // under symbols the areas are only a backdrop
            class: symbols ? 'regions backdrop' : municipal ? 'regions municipalities' : 'regions',
            statisticalRegions: true,
            features: geometry.regions,
        },
        { id: 'thin-borders', class: 'borders thin', features: geometry.thinBorders },
        { id: 'borders', class: 'borders', features: geometry.borders },
        { id: 'coast', class: 'borders coast', features: geometry.coast },
    ]
    // Dorling cartograms move the symbols away from their regions: drop the internal borders that would compete
    const shown = dorling ? layers.filter((l) => l.id !== 'borders' && l.id !== 'thin-borders') : layers

    const status = meta.status === 'provisional' ? `Provisional results (${new Date(meta.generated).toLocaleString('en-GB')}). ` : ''
    const mapTypes = { winner: 'categorical', share: 'choropleth', turnout: 'choropleth', striped: 'pie', pie: 'pie', dorling: shaded ? 'ps' : 'pie', stripes: 'stripe' }
    const sizes = (dorling ? DORLING_SIZES : SIZES)[level]

    const map = eurostatmap
        .map(mapTypes[type])
        .svgId('map')
        .width(WIDTH)
        .height(HEIGHT)
        .title(meta.title)
        .subtitle(
            `${MAPS[type].label}${type === 'share' ? `: ${party.label}` : ''}, by ${LEVELS[level].toLowerCase()}` +
                (shaded ? ', shaded by vote share' : '')
        )
        .footnote(`${status}Source: ${meta.source}. Geometry: IGN (es-atlas).`)
        .geometries(shown)
        .projectionFunction(d3.geoIdentity())
        .zoomExtent([1, 25])
        .transitionDuration(0)

    // legend: in the left column, high enough for a long one to end above the Canary Islands box
    const legend = { x: 10, y: 75, boxOpacity: 0.9 }
    const sizeLegend = { titlePadding: 22, values: sizeLegendValues(results) }

    if (type === 'winner') {
        const present = [...parties.map((p) => p.id), 'tie'].filter((id) => [...results.values()].some((r) => r.winner === id))
        map.classToFillStyle({ ...colors, tie: '#444444' }).classToText({ ...labels, tie: 'Tie' })
        map.statData().setData(values((r) => r.winner))
        if (shaded) {
            map.categoryShading({ thresholds: SHARE_THRESHOLDS, title: '% of valid votes' })
            map.statData('shade').setData(values((r) => r.winnerShare))
        }
        map.legend({ ...legend, title: 'Winner', order: present })
    } else if (type === 'share' || type === 'turnout') {
        const isShare = type === 'share'
        const thresholds = isShare ? [5, 10, 20, 30, 40, 50] : [55, 60, 65, 70, 75, 80]
        const dark = isShare ? d3.rgb(party.color).darker(1.4) : d3.rgb('#3f007d')
        const middle = isShare ? party.color : '#807dba'
        const ramp = d3.piecewise(d3.interpolateLab, ['#f7f7f7', middle, dark.formatHex()])
        map.classificationMethod('threshold')
            .thresholds(thresholds)
            .colors(d3.range(thresholds.length + 1).map((i) => ramp(i / thresholds.length)))
        map.statData().setData(values((r) => (isShare ? (100 * r.votes[party.id]) / r.valid : r.census ? (100 * r.voters) / r.census : ':')))
        map.legend({ ...legend, title: isShare ? '% of valid votes' : 'Turnout (% of census)', decimals: 0 })
    } else if (type === 'dorling' && shaded) {
        const categories = [...codes, 'tie'].filter((id) => [...results.values()].some((r) => r.winner === id))
        map.categoryShading({
            thresholds: SHARE_THRESHOLDS,
            title: '% of valid votes',
            colors: { ...colors, tie: '#444444' },
            labels: { ...labels, tie: 'Tie' },
            order: categories,
        })
        map.statData('size').setData(values((r) => r.valid))
        map.statData('color').setData(values((r) => r.winner))
        map.statData('shade').setData(values((r) => r.winnerShare))
        // a darker outline than on the unshaded map, so that the lightest circles stand out from the land
        map.psSettings({ minSize: sizes[0], maxSize: sizes[1], stroke: '#555555', strokeWidth: municipal ? 0.1 : 0.6 })
        map.legend({ ...legend, colorLegend: { title: 'Winner' }, sizeLegend: { ...sizeLegend, title: 'Valid votes', noData: false } })
    } else if (type === 'dorling') {
        // one solid circle per region: a composition made of the winner only, sized by all valid votes
        const categories = [...codes, 'tie'].filter((id) => [...results.values()].some((r) => r.winner === id))
        for (const id of categories) map.statData(id).setData(values((r) => (r.winner === id ? r.valid : 0)))
        map.statCodes(categories)
            .catColors(Object.fromEntries(categories.map((id) => [id, colors[id] || '#444444'])))
            .catLabels({ ...labels, tie: 'Tie' })
        // 'stripedCircle' with a single stripe is a plain disc (a one-slice pie would show its radius)
        map.compositionSettings({ type: 'stripedCircle', minSize: sizes[0], maxSize: sizes[1], strokeFill: '#ffffff', strokeWidth: municipal ? 0.1 : 1 })
        map.legend({ ...legend, colorLegend: { title: 'Winner', noData: false }, sizeLegend: { ...sizeLegend, title: 'Valid votes' } })
    } else {
        // composition maps: one dataset per party, in left-to-right order
        for (const code of codes) map.statData(code).setData(values((r) => r.votes[code]))
        map.statCodes(codes).catColors({ ...colors }).catLabels({ ...labels })
        if (type === 'stripes') {
            map.legend({ ...legend, colorLegend: { title: 'Share of votes', noData: false } })
        } else {
            map.compositionSettings({
                type: type === 'striped' ? 'stripedCircle' : 'pie',
                order: codes,
                minSize: sizes[0],
                maxSize: sizes[1],
                strokeFill: '#333333',
                strokeWidth: type === 'striped' && !municipal ? 0.5 : 0,
            })
            map.legend({
                ...legend,
                colorLegend: { title: 'Party', noData: false },
                sizeLegend: { ...sizeLegend, title: 'Votes for candidacies' },
            })
        }
    }

    if (dorling) map.dorling(true).dorlingSettings({ animate: false, padding: municipal ? 0 : 0.5 })

    map.tooltip().textFunction = tooltipFunction(results, parties)
    const view = [type === 'share' ? `share-${party.id}` : type, level, dorling && type !== 'dorling' ? 'dorling' : '', shaded ? 'shaded' : '']
    map.onBuild(() => setupExport(map, [meta.election, ...view]))
    map.build()
    window.electionMap = map // handy in the console
}

/** The button downloads the map as it is on screen (zoom included), at twice its size, for posting elsewhere. */
function setupExport(map, nameParts) {
    const button = document.getElementById('export')
    const filename = ['spain', ...nameParts].filter(Boolean).join('-')
    button.disabled = false
    button.onclick = async () => {
        button.disabled = true
        try {
            await map.exportMapToPNG(2 * WIDTH, 2 * HEIGHT, filename)
        } catch (error) {
            console.error(error)
            alert(`The map could not be exported: ${error.message}`)
        } finally {
            button.disabled = false
        }
    }
}

/** Up to three round numbers within the range of the symbol sizes. */
function sizeLegendValues(results) {
    const [min, max] = d3.extent(results.values(), (r) => r.valid)
    const round = (v) => {
        const magnitude = 10 ** Math.floor(Math.log10(v))
        return Math.max(1, Math.floor(v / magnitude) * magnitude)
    }
    // a value below the smallest total is outside the size scale, which would draw a meaningless circle
    return [...new Set([round(max), round(max / 4), round(max / 16)])].filter((v, i) => i === 0 || v >= min)
}
