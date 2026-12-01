// A small multiple of the maps of each party's support by municipality, all on one scale with one legend, saved in
// exports/<language>/. One scale cannot be drawn in every party's own colour, so the maps share a neutral one, from 0
// to the highest share any party reaches anywhere.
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
    const highest = d3.max(shares.values(), (s) => d3.max(Object.values(s)))
    const top = Math.ceil(highest / 20) * 20
    const colourOf = d3.scaleSequential([0, top], d3.interpolateYlGnBu).clamp(true)
    const NO_DATA = '#adadad'

    // the shapes of the map on the page, in its own coordinates
    const regions = [...document.querySelectorAll('#em-user-regions path')].map((e) => ({ id: e.__data__?.properties?.id, path: new Path2D(e.getAttribute('d')) }))
    const borders = [...document.querySelectorAll('#map .borders:not(.thin) path')].map((e) => new Path2D(e.getAttribute('d')))
    const frames = insetFrames(window.electionMap.height())
    const boxes = [...frames, ...[...document.querySelectorAll('#em-user-regions')].map((g) => g.getBBox())]
    const x0 = d3.min(boxes, (b) => b.x) - 4
    const y0 = d3.min(boxes, (b) => b.y) - 4
    const x1 = d3.max(boxes, (b) => b.x + b.width) + 4
    const y1 = d3.max(boxes, (b) => b.y + b.height) + 4

    const WIDTH = 2400
    const MARGIN = 40
    const GAP = 24
    const COLUMNS = 5
    const panel = (WIDTH - 2 * MARGIN - (COLUMNS - 1) * GAP) / COLUMNS
    const scale = panel / (x1 - x0)
    const NAME = 44
    const rowHeight = NAME + (y1 - y0) * scale + GAP
    // (with a free place or more at the end for the legend)
    const lines = Math.ceil((parties.length + 1) / COLUMNS)
    const HEADER = 170
    const HEIGHT = Math.round(HEADER + lines * rowHeight + 70)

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
        write(percent((100 * party.votes) / valid, 1), left + named + 12, upper + 30, 24, { colour: '#666666' })
        g.save()
        g.translate(left - x0 * scale, upper + NAME - y0 * scale)
        g.scale(scale, scale)
        g.fillStyle = '#ffffff'
        g.strokeStyle = '#d6d0c4'
        g.lineWidth = 1 / scale
        for (const f of frames) {
            g.beginPath()
            g.roundRect(f.x, f.y, f.width, f.height, 5)
            g.fill()
            g.stroke()
        }
        for (const region of regions) {
            const share = shares.get(region.id)?.[party.id]
            g.fillStyle = g.strokeStyle = share === undefined ? NO_DATA : colourOf(share)
            g.fill(region.path)
            // (a hair of the same colour, so that no background shows between neighbours)
            g.lineWidth = 0.3 / scale
            g.stroke(region.path)
        }
        g.strokeStyle = 'rgba(80, 70, 55, 0.55)'
        g.lineWidth = 0.8 / scale
        for (const border of borders) g.stroke(border)
        g.restore()
    })

    // one legend for all, in the places left free
    const [left, upper] = place(parties.length)
    const free = COLUMNS - (parties.length % COLUMNS)
    const width = Math.min(720, free * panel + (free - 1) * GAP - 20)
    const bar = upper + 110
    write(es ? 'Porcentaje de votos válidos' : 'Share of valid votes', left, upper + 70, 32, { bold: true, colour: '#333333' })
    for (let x = 0; x < width; x++) {
        g.fillStyle = colourOf((top * x) / width)
        g.fillRect(left + x, bar, 1.5, 36)
    }
    for (let v = 0; v <= top; v += 20) {
        const x = left + (width * v) / top
        g.fillStyle = '#4c4b4b'
        g.fillRect(Math.min(x, left + width - 1.5), bar + 36, 1.5, 9)
        write(percent(v), x, bar + 74, 24, { align: v === 0 ? 'left' : v === top ? 'right' : 'center' })
    }
    write(es ? 'La misma escala en todos los mapas' : 'The same scale on every map', left, bar + 118, 24)
    g.fillStyle = NO_DATA
    g.fillRect(left, bar + 140, 36, 24)
    write(es ? 'Sin datos' : 'No data', left + 48, bar + 160, 24)

    // the source in the bottom right corner, and who made the picture above it
    const status =
        meta.status === 'provisional'
            ? `${es ? 'Resultados provisionales' : 'Provisional results'} (${new Date(meta.asOf || meta.generated).toLocaleString(es ? 'es-ES' : 'en-GB', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid' })}). `
            : ''
    write(`${status}${es ? 'Fuente' : 'Source'}: ${meta.source}, IGN CC BY 4.0.`, WIDTH - MARGIN, HEIGHT - 24, 22, { align: 'right' })
    write('@joewdavies', WIDTH - MARGIN, HEIGHT - 62, 38, { bold: true, colour: '#333333', align: 'right' })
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
        const out = path.join(root, 'exports', lang, `spain-${election}-${lang}-party-support.png`)
        fs.mkdirSync(path.dirname(out), { recursive: true })
        fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'))
        console.log(out, `${Math.round(fs.statSync(out).size / 1000)} kB`)
        await page.close()
    }
} finally {
    await browser.close()
}
