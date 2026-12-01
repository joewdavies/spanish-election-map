// A small multiple of the maps of each party's support by municipality, saved in exports/<election>/<language>/graphics/. Each map is in
// its party's own colours and all have the same classes, as on the site: the legend shows every party's colours for
// them. A party with votes in one or two communities only is shown on a map of those alone.
//
//     node scripts/make_party_multiples.mjs [election] [--lang en,es]
//
// The shapes are those of the viewer, opened in a headless browser. Needs Playwright, as make_gif.mjs does.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const langAt = args.indexOf('--lang')
const languages = langAt >= 0 ? args.splice(langAt, 2)[1].split(',') : ['en', 'es']
const elections = JSON.parse(fs.readFileSync(path.join(root, 'data/results/index.json'), 'utf8'))
const election = args[0] || elections[elections.length - 1]
if (!elections.includes(election)) throw new Error(`No results for ${election}. Available: ${elections.join(', ')}`)

function playwright() {
    for (const from of [path.join(root, 'package.json'), path.join(root, '../eurostat-map/package.json')]) {
        try {
            return createRequire(from)('playwright')
        } catch (error) {
            if (error.code !== 'MODULE_NOT_FOUND') throw error
        }
    }
    throw new Error('Playwright is not installed: npm install --no-save playwright && npx playwright install chromium')
}

/** Runs in the page showing a municipal map: draws the picture and returns it as a PNG. */
async function draw({ election, lang }) {
    const meta = await (await fetch(`../data/results/${election}/meta.json`, { cache: 'no-cache' })).json()
    const rows = await d3.csv(`../data/results/${election}/municipalities.csv?v=${encodeURIComponent(meta.generated)}`)
    const es = lang === 'es'
    const number = (v, decimals = 0) => v.toLocaleString(es ? 'es-ES' : 'en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    const percent = (v, decimals) => `${number(v, decimals)}${es ? ' %' : '%'}`
    const valid = d3.sum(rows, (r) => +r.valid_votes || 0)
    // every party, the most voted first
    const parties = meta.parties
        .map((p) => ({ ...p, votes: d3.sum(rows, (r) => +r[p.id] || 0) }))
        .filter((p) => p.votes > 0)
        .sort((a, b) => b.votes - a.votes)
    const counted = rows.filter((r) => +r.valid_votes > 0)
    const shares = new Map(counted.map((r) => [r.code, Object.fromEntries(parties.map((p) => [p.id, (100 * (+r[p.id] || 0)) / +r.valid_votes]))]))
    // the classes and colours of the site's map of one party
    const colourOf = new Map(parties.map((p) => [p.id, d3.scaleThreshold(SUPPORT_THRESHOLDS, supportColours(p.color))]))
    const NO_DATA = '#adadad'
    // the communities in which a party has votes, and its provinces: a municipality's code starts with its province's
    const communityRows = await d3.csv(`../data/results/${election}/ccaa.csv?v=${encodeURIComponent(meta.generated)}`)
    const COMMUNITIES = {
        '01': ['Andalusia', 'Andalucía'],
        '05': ['Canary Islands', 'Canarias'],
        '09': ['Catalonia', 'Cataluña'],
        10: ['Valencian Community', 'Comunidad Valenciana'],
        12: ['Galicia', 'Galicia'],
        15: ['Navarre', 'Navarra'],
        16: ['Basque Country', 'País Vasco'],
    }
    const territoryOf = (party) => {
        const communities = communityRows.filter((r) => +r[party.id] > 0).map((r) => r.code)
        if (communities.length > 2 || communities.some((code) => !COMMUNITIES[code])) return null
        return {
            name: new Intl.ListFormat(es ? 'es-ES' : 'en-GB', { type: 'conjunction' }).format(communities.map((code) => COMMUNITIES[code][es ? 1 : 0])),
            provinces: new Set(rows.filter((r) => +r[party.id] > 0).map((r) => r.code.slice(0, 2))),
        }
    }

    // the shapes of the map on the page, in its own coordinates
    const regions = [...document.querySelectorAll('#em-user-regions path')].map((e) => ({ id: e.__data__?.properties?.id, path: new Path2D(e.getAttribute('d')), box: e.getBBox() }))
    const borders = [...document.querySelectorAll('#map .borders:not(.thin):not(.coast) path')].map((e) => new Path2D(e.getAttribute('d')))
    const coast = [...document.querySelectorAll('#map .borders.coast path')].map((e) => new Path2D(e.getAttribute('d')))
    const provinceBorders = [...document.querySelectorAll('#map .borders.thin path')].map((e) => new Path2D(e.getAttribute('d')))
    const frames = insetFrames(window.electionMap.height())
    const boxes = [...frames, ...[...document.querySelectorAll('#em-user-regions')].map((g) => g.getBBox())]
    const x0 = d3.min(boxes, (b) => b.x) - 4
    const y0 = d3.min(boxes, (b) => b.y) - 4
    const x1 = d3.max(boxes, (b) => b.x + b.width) + 4
    const y1 = d3.max(boxes, (b) => b.y + b.height) + 4

    const WIDTH = 2400
    const MARGIN = 30
    const GAP = 14
    const COLUMNS = 5
    const panel = (WIDTH - 2 * MARGIN - (COLUMNS - 1) * GAP) / COLUMNS
    const scale = panel / (x1 - x0)
    const NAME = 44
    // room for a map: its shape takes the width of the panel, with a little to spare in height, which the maps of one
    // territory use, and which the legend beside the last row needs
    const MAP = 330
    const rowHeight = NAME + MAP + GAP
    // (with a free place or more at the end for the legend)
    const lines = Math.ceil((parties.length + 1) / COLUMNS)
    const HEADER = 170
    // the picture ends just under the last row
    const HEIGHT = Math.round(HEADER + lines * rowHeight - GAP + 28)

    const canvas = document.createElement('canvas')
    canvas.width = WIDTH
    canvas.height = HEIGHT
    const g = canvas.getContext('2d')
    await Promise.all([400, 700].map((weight) => document.fonts.load(`${weight} 20px "Source Sans 3"`)))
    const write = (text, x, y, size, { bold, colour = '#4c4b4b', align = 'left' } = {}) => {
        g.font = `${bold ? 'bold ' : ''}${size}px "Source Sans 3", Arial, sans-serif`
        g.fillStyle = colour
        g.textAlign = align
        g.fillText(text, x, y)
        return g.measureText(text).width
    }
    g.fillStyle = '#f6f3ec'
    g.fillRect(0, 0, WIDTH, HEIGHT)

    // the title says what stands out: the parties with at least 5% of the vote in most municipalities
    const wide = parties.filter((p) => counted.filter((r) => shares.get(r.code)[p.id] >= 5).length > counted.length / 2).map((p) => p.label)
    const list = new Intl.ListFormat(es ? 'es-ES' : 'en-GB', { type: 'conjunction' }).format(wide)
    write(es ? `Solo ${list} tienen apoyo en casi toda España` : `Only ${list} draw support almost everywhere`, MARGIN, 72, 56, { bold: true })
    write(
        es
            ? `Porcentaje de votos válidos de cada partido, por municipios · ${meta.titleEs || meta.title}`
            : `Each party’s share of valid votes, by municipality · ${meta.title}`,
        MARGIN,
        122,
        32
    )

    const place = (i) => [MARGIN + (i % COLUMNS) * (panel + GAP), HEADER + Math.floor(i / COLUMNS) * rowHeight]
    parties.forEach((party, i) => {
        const [left, upper] = place(i)
        const named = write(party.label, left, upper + 30, 30, { bold: true, colour: '#333333' })
        // (a party of one region may have too little of the whole country to show with one decimal)
        const national = (100 * party.votes) / valid
        write(national < 0.05 ? `<${percent(0.1, 1)}` : percent(national, 1), left + named + 12, upper + 30, 24, { colour: '#666666' })
        const territory = territoryOf(party)
        const shown = territory ? regions.filter((r) => territory.provinces.has(r.id.slice(0, 2))) : regions
        // the map fills its place: the whole country, or the territory alone, larger, with its name under it
        const room = { width: panel, height: MAP - (territory ? 34 : 0) }
        const [a, b, c, d] = territory
            ? [d3.min(shown, (r) => r.box.x), d3.min(shown, (r) => r.box.y), d3.max(shown, (r) => r.box.x + r.box.width), d3.max(shown, (r) => r.box.y + r.box.height)]
            : [x0, y0, x1, y1]
        const k = territory ? 0.94 * Math.min(room.width / (c - a), room.height / (d - b)) : scale
        if (territory) write(territory.name, left + panel / 2, upper + NAME + room.height + 24, 22, { align: 'center', colour: '#666666' })
        g.save()
        if (territory) g.translate(left + panel / 2 - ((a + c) / 2) * k, upper + NAME + room.height / 2 - ((b + d) / 2) * k)
        else g.translate(left - a * k, upper + NAME + (MAP - (d - b) * k) / 2 - b * k)
        g.scale(k, k)
        g.lineJoin = 'round'
        // the boxes of the islands and cities are only outlined: filled with the page, as white would look like no votes
        g.strokeStyle = '#d6d0c4'
        g.lineWidth = 1 / k
        for (const f of territory ? [] : frames) {
            g.beginPath()
            g.roundRect(f.x, f.y, f.width, f.height, 5)
            g.stroke()
        }
        // an outline round a territory alone: wide strokes, of which the areas then cover the inner half
        if (territory) {
            g.strokeStyle = '#8c8578'
            g.lineWidth = 2.4 / k
            for (const region of shown) g.stroke(region.path)
        }
        for (const region of shown) {
            const share = shares.get(region.id)?.[party.id]
            g.fillStyle = g.strokeStyle = share === undefined ? NO_DATA : colourOf.get(party.id)(share)
            g.fill(region.path)
            // (a hair of the same colour, so that no background shows between neighbours)
            g.lineWidth = 0.3 / k
            g.stroke(region.path)
        }
        // borders as on the site: white for the large parties, dark grey for the rest
        g.strokeStyle = WHITE_BORDERS.includes(party.id) ? '#ffffff' : '#555555'
        if (territory) {
            // within the territory only, with its provinces
            const within = new Path2D()
            for (const region of shown) within.addPath(region.path)
            g.clip(within)
            g.lineWidth = 0.7 / k
            for (const border of provinceBorders) g.stroke(border)
            g.lineWidth = 1.2 / k
            for (const border of borders) g.stroke(border)
        } else {
            // (white needs more width than dark grey to be seen as well)
            g.lineWidth = (WHITE_BORDERS.includes(party.id) ? 1.6 : 0.8) / k
            // (a white coast would only fray the outline against the page)
            for (const border of [...borders, ...(WHITE_BORDERS.includes(party.id) ? [] : coast)]) g.stroke(border)
        }
        g.restore()
    })

    // one legend for all, filling the places left free in the last row: the parties in two columns, each with a row of
    // boxes of its colours under the ranges they stand for
    const [left, upper] = place(parties.length)
    const free = COLUMNS - (parties.length % COLUMNS)
    const width = free * panel + (free - 1) * GAP
    const bottom = upper + NAME + MAP
    const BETWEEN = 30
    const columns = width > 900 ? 2 : 1
    const column = (width - (columns - 1) * BETWEEN) / columns
    const NAMES = 180
    const labels = supportLabels(true)
    const box = (column - NAMES) / labels.length
    const perColumn = Math.ceil(parties.length / columns)
    // from under the ranges to above the lines at the foot
    const first = upper + 76
    const step = Math.min(30, (bottom - 80 - first) / perColumn)
    // (the title over the boxes it describes, with one left edge down to what grey means)
    write(es ? 'Porcentaje de votos válidos' : 'Share of valid votes', left + NAMES, upper + 30, 30, { bold: true, colour: '#333333' })
    // beside the title, why a map may be white where a party's voters are: it ran there under another name. The
    // alliances are those of the candidacy lists of 2026
    const notes = [es ? 'Blanco: ningún voto, p. ej. donde un partido no se presentó o fue en coalición.' : 'White: no votes, for example where a party did not stand or ran within an alliance.']
    if (election === '2026')
        notes.push(es ? 'El PP incluye su lista en Navarra, UPN–PP. Compromís incluye a Podemos; UPC, a Podemos y Sumar.' : 'PP includes UPN–PP, its list in Navarre. Compromís includes Podemos; UPC, Podemos and Sumar.')
    notes.forEach((line, i) => write(line, WIDTH - MARGIN, upper + 12 + i * 25, 20, { align: 'right' }))
    parties.forEach((party, i) => {
        const x = left + Math.floor(i / perColumn) * (column + BETWEEN)
        const y = first + (i % perColumn) * step
        if (i % perColumn === 0) labels.forEach((label, k) => write(label, x + NAMES + (k + 0.5) * box, first - 10, 19, { align: 'center' }))
        write(party.label, x + NAMES - 12, y + step / 2 + 6, 20, { align: 'right' })
        supportColours(party.color).forEach((colour, k) => {
            g.fillStyle = colour
            g.fillRect(x + NAMES + k * box + 1, y + 1, box - 2, step - 2)
        })
    })

    // at the foot, level with the bottom of the maps: what grey means, then who made the picture and its source
    g.fillStyle = NO_DATA
    g.fillRect(left + NAMES, bottom - 58, 32, 22)
    write(es ? 'Sin datos' : 'No data', left + NAMES + 42, bottom - 40, 22)
    const status =
        meta.status === 'provisional'
            ? `${es ? 'Resultados provisionales' : 'Provisional results'} (${new Date(meta.asOf || meta.generated).toLocaleString(es ? 'es-ES' : 'en-GB', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid' })}). `
            : ''
    write('@joewdavies', WIDTH - MARGIN, bottom - 34, 38, { bold: true, colour: '#333333', align: 'right' })
    write(`${status}${es ? 'Fuente' : 'Source'}: ${meta.source}, IGN CC BY 4.0.`, WIDTH - MARGIN, bottom - 2, 22, { align: 'right' })
    return canvas.toDataURL('image/png')
}

const { chromium } = playwright()
const browser = await chromium.launch()
try {
    const types = { '.woff2': 'font/woff2', '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.csv': 'text/csv' }
    for (const lang of languages) {
        const page = await browser.newPage({ viewport: { width: 1300, height: 950 } })
        await page.route('http://maps.local/**', (route) => {
            const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname))
            if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404 })
            route.fulfill({ body: fs.readFileSync(file), contentType: types[path.extname(file)] || 'application/json' })
        })
        await page.goto(`http://maps.local/maps/index.html?election=${election}&map=share&level=municipalities&lang=${lang}`)
        await page.waitForFunction(() => document.querySelector('#export') && !document.querySelector('#export').disabled, null, { timeout: 120000 })
        await page.waitForTimeout(1000)
        const data = await page.evaluate(draw, { election, lang })
        const out = path.join(root, 'exports', election, lang, 'graphics', `spain-${election}-${lang}-party-support.png`)
        fs.mkdirSync(path.dirname(out), { recursive: true })
        fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'))
        console.log(out, `${Math.round(fs.statSync(out).size / 1000)} kB`)
        await page.close()
    }
} finally {
    await browser.close()
}
