// Animated GIFs of the winners by municipality: the map of areas turns into the Dorling cartogram, where each circle's
// area shows the votes cast, and back again ("land doesn't vote").
//
//     node scripts/make_gif.mjs [election] [--lang en,es]
//
// The latest election in data/results/index.json is taken unless one is named. The viewer is opened in a headless
// browser, so shapes, circle positions and colours are exactly those of its maps; assemble_gif.py joins the frames.
// Needs Playwright (see the README) and Python with Pillow.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const WIDTH = 1130
const HEIGHT = 840
// widths of the GIFs: full size, and a lighter one for places which limit the size of uploads
const SIZES = [
    ['', WIDTH],
    ['-small', 800],
]
const STEP = 50 // milliseconds per frame while moving
const MOVE = { forward: 44, back: 30 } // frames
const PAUSE = { land: 2200, votes: 3500 }

const args = process.argv.slice(2)
const langAt = args.indexOf('--lang')
const languages = langAt >= 0 ? args.splice(langAt, 2)[1].split(',') : ['en', 'es']
const elections = JSON.parse(fs.readFileSync(path.join(root, 'data/results/index.json'), 'utf8'))
const election = args[0] || elections[elections.length - 1]
if (!elections.includes(election)) throw new Error(`No results for ${election}. Available: ${elections.join(', ')}`)

/** Playwright from this repository, or else from a sibling checkout of eurostat-map. */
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

/**
 * Runs in the page showing the municipal Dorling cartogram. Reads each municipality's shape and circle and defines
 * window.drawFrame(t), which returns a PNG of the animation at t (0: the map of areas, 1: the circles).
 */
async function prepare({ election, lang, width, height }) {
    const meta = await (await fetch(`../data/results/${election}/meta.json`, { cache: 'no-cache' })).json()
    const rows = await d3.csv(`../data/results/${election}/municipalities.csv?v=${encodeURIComponent(meta.generated)}`)
    const winner = new Map(rows.map((r) => [r.code, r.winner]))
    const es = lang === 'es'
    const parties = [...meta.parties, { id: 'other', label: es ? 'Otros' : 'Others', color: meta.otherColor }, { id: 'tie', label: es ? 'Empate' : 'Tie', color: '#444444' }]
    const colors = Object.fromEntries(parties.map((q) => [q.id, q.color]))
    const NO_DATA = '#adadad'
    const origin = document.querySelector('#map').getBoundingClientRect()
    const scale = origin.width / width

    const circles = new Map()
    for (const anchor of document.querySelectorAll('#map g.em-centroid[id^="ps"]')) {
        const r = anchor.firstElementChild?.getBoundingClientRect()
        if (!r?.width) continue
        circles.set(anchor.id.slice(2), {
            x: (r.left + r.width / 2 - origin.left) / scale,
            y: (r.top + r.height / 2 - origin.top) / scale,
            r: r.width / 2 / scale,
        })
    }
    if (!circles.size) throw new Error('no circles found on the Dorling cartogram')

    const ringArea = (ring) => ring.reduce((s, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return s + (x * v - u * y) / 2 }, 0)
    /** n points spread evenly along a closed ring */
    const resample = (ring, n) => {
        const closed = [...ring, ring[0]]
        const at = [0]
        for (let i = 1; i < closed.length; i++) at.push(at[i - 1] + Math.hypot(closed[i][0] - closed[i - 1][0], closed[i][1] - closed[i - 1][1]))
        const total = at[at.length - 1]
        let j = 1
        return Array.from({ length: n }, (_, k) => {
            const d = (k / n) * total
            while (at[j] < d) j++
            const share = (d - at[j - 1]) / (at[j] - at[j - 1] || 1)
            return [closed[j - 1][0] + share * (closed[j][0] - closed[j - 1][0]), closed[j - 1][1] + share * (closed[j][1] - closed[j - 1][1])]
        })
    }

    const shapes = []
    const seen = new Set()
    for (const element of document.querySelectorAll('#em-user-regions path')) {
        const feature = element.__data__
        const id = feature?.properties?.id
        if (!id || seen.has(id)) continue
        seen.add(id)
        const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates
        // the largest part becomes the circle
        const main = polygons.map((q) => q[0]).sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[0]
        const open = main.slice(0, -1)
        const perimeter = open.reduce((s, [x, y], i) => { const [u, v] = open[(i + 1) % open.length]; return s + Math.hypot(u - x, v - y) }, 0)
        const points = resample(open, Math.max(20, Math.min(90, Math.round(perimeter / 1.2))))
        const cx = d3.mean(points, (q) => q[0])
        const cy = d3.mean(points, (q) => q[1])
        // each point goes to the place on the circle which twists the outline least
        const step = ((Math.sign(ringArea(points)) || 1) * 2 * Math.PI) / points.length
        let sin = 0
        let cos = 0
        points.forEach(([x, y], i) => {
            const a = Math.atan2(y - cy, x - cx) - i * step
            sin += Math.sin(a)
            cos += Math.cos(a)
        })
        const start = Math.atan2(sin, cos)
        const circle = circles.get(id)
        const target = points.map((_, i) => (circle ? [circle.x + circle.r * Math.cos(start + i * step), circle.y + circle.r * Math.sin(start + i * step)] : [cx, cy]))
        const others = polygons.map((q) => q[0]).filter((r) => r !== main)
        shapes.push({ full: new Path2D(element.getAttribute('d')), points, target, others, cx, cy, circle, color: colors[winner.get(id)] || NO_DATA, area: Math.abs(ringArea(open)) })
    }
    // the largest first, so that small places are not hidden on the way
    shapes.sort((a, b) => b.area - a.area)
    const borders = [...document.querySelectorAll('#map .borders path')].map((element) => {
        const css = getComputedStyle(element)
        return { path: new Path2D(element.getAttribute('d')), stroke: css.stroke, width: parseFloat(css.strokeWidth), coast: !!element.closest('.coast') }
    })
    const frames = insetFrames(height)
    const won = new Set(winner.values())
    const present = parties.filter((q) => won.has(q.id))

    const status = meta.status === 'provisional' ? `${es ? 'Resultados provisionales' : 'Provisional results'} (${new Date(meta.asOf || meta.generated).toLocaleString(es ? 'es-ES' : 'en-GB', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid' })}). ` : ''
    const text = {
        title: (es && meta.titleEs) || meta.title,
        land: es ? 'Partido ganador en cada municipio: la superficie muestra el territorio' : 'Winning party in each municipality: area shows land',
        votes: es ? 'Partido ganador en cada municipio: el círculo muestra los votos' : 'Winning party in each municipality: circle area shows votes',
        legend: es ? 'Ganador' : 'Winner',
        size: es ? 'Votos válidos' : 'Valid votes',
        insets: INSETS.map((inset) => inset.name[es ? 1 : 0]),
        source: `${status}${es ? 'Fuente' : 'Source'}: ${meta.source}, IGN CC BY 4.0. ${es ? 'Mapa' : 'Map'}: @joewdavies.`,
    }

    // drawn at twice the size and reduced afterwards, for smooth edges
    const SCALE = 2
    const canvas = document.createElement('canvas')
    canvas.width = width * SCALE
    canvas.height = height * SCALE
    const g = canvas.getContext('2d')
    const font = (size, bold) => (g.font = `${bold ? 'bold ' : ''}${size}px Arial, Helvetica, sans-serif`)
    // like the legend and inset boxes of eurostat-map
    const box = (x, y, w, h) => {
        g.save()
        g.shadowColor = 'rgba(0,0,0,0.25)'
        g.shadowBlur = 3 * SCALE
        g.shadowOffsetY = SCALE
        g.fillStyle = '#ffffff'
        g.beginPath()
        g.roundRect(x, y, w, h, 5)
        g.fill()
        g.restore()
    }
    const outline = (points) => {
        g.beginPath()
        points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
        g.closePath()
    }
    const mix = (a, b, t) => a + (b - a) * t

    // circles of round numbers of votes, nested on a common base: radius grows with the square root of the votes, as
    // on the cartogram
    const valid = rows.map((r) => +r.valid_votes || 0)
    const most = d3.max(valid)
    const largest = d3.max(circles.values(), (c) => c.r)
    const round = (v) => {
        const magnitude = 10 ** Math.floor(Math.log10(v))
        return Math.max(1, Math.floor(v / magnitude) * magnitude)
    }
    const sizes = [...new Set([round(most), round(most / 4), round(most / 16)])]
    const number = new Intl.NumberFormat(es ? 'es-ES' : 'en-GB')
    const sizeLegend = (top, width) => {
        const radius = (v) => largest * Math.sqrt(v / most)
        const height = 36 + 2 * radius(sizes[0]) + 10
        box(10, top, width, height)
        g.fillStyle = '#333333'
        font(14, true)
        g.fillText(text.size, 18, top + 20)
        const x = 18 + radius(sizes[0])
        const base = top + height - 10
        g.strokeStyle = '#333333'
        g.lineWidth = 0.8
        font(12)
        for (const v of sizes) {
            const r = radius(v)
            g.beginPath()
            g.arc(x, base - r, r, 0, 2 * Math.PI)
            g.stroke()
            g.beginPath()
            g.moveTo(x, base - 2 * r)
            g.lineTo(x + radius(sizes[0]) + 8, base - 2 * r)
            g.stroke()
            g.fillStyle = '#4c4c4c'
            g.fillText(number.format(v), x + radius(sizes[0]) + 12, base - 2 * r + 4)
        }
    }

    window.drawFrame = (t) => {
        g.setTransform(SCALE, 0, 0, SCALE, 0, 0)
        // the colour of the page
        g.fillStyle = '#f6f3ec'
        g.fillRect(0, 0, width, height)
        for (const frame of frames) box(frame.x, frame.y, frame.width, frame.height)
        // the land stays behind the circles, in white
        if (t > 0) {
            g.globalAlpha = t
            g.fillStyle = '#ffffff'
            for (const s of shapes) g.fill(s.full)
        }
        // internal borders fade away; the coast stays, to show the shape of the country
        const bordersLeft = Math.max(0, 1 - t * 2.5)
        for (const line of borders) {
            if (!line.coast && !bordersLeft) continue
            g.globalAlpha = line.coast ? 1 : bordersLeft
            g.strokeStyle = line.stroke
            g.lineWidth = line.width
            g.stroke(line.path)
        }
        g.globalAlpha = 1
        g.lineJoin = 'round'
        for (const s of shapes) {
            g.fillStyle = s.color
            g.strokeStyle = '#ffffff'
            if (t === 0) {
                g.fill(s.full)
                g.lineWidth = 0.08
                g.stroke(s.full)
                continue
            }
            // places without a result fade away
            if (t === 1 && !s.circle) continue
            g.globalAlpha = s.circle ? 1 : 1 - t
            if (t < 1) {
                // other parts, such as islands and exclaves, shrink into the main one as it travels
                const dx = s.circle ? (s.circle.x - s.cx) * t : 0
                const dy = s.circle ? (s.circle.y - s.cy) * t : 0
                for (const ring of s.others) {
                    outline(ring.map(([x, y]) => [mix(x, s.cx, t) + dx, mix(y, s.cy, t) + dy]))
                    g.fill()
                }
                outline(s.points.map(([x, y], i) => [mix(x, s.target[i][0], t), mix(y, s.target[i][1], t)]))
            } else {
                g.beginPath()
                g.arc(s.circle.x, s.circle.y, s.circle.r, 0, 2 * Math.PI)
            }
            g.fill()
            g.lineWidth = mix(0.08, 0.15, t)
            g.stroke()
            g.globalAlpha = 1
        }
        g.globalAlpha = 1

        g.fillStyle = '#4c4c4c'
        font(21, true)
        g.fillText(text.title, 10, 24)
        font(17)
        g.fillStyle = '#5a5a5a'
        // one subtitle replaces the other half way
        g.globalAlpha = Math.max(0, 1 - t * 2)
        g.fillText(text.land, 10, 50)
        g.globalAlpha = Math.max(0, t * 2 - 1)
        g.fillText(text.votes, 10, 50)
        g.globalAlpha = 1
        font(13)
        const legendWidth = Math.max(160, ...present.map((q) => 45 + g.measureText(q.label).width))
        box(10, 70, legendWidth, 40 + present.length * 22)
        g.fillStyle = '#333333'
        font(14, true)
        g.fillText(text.legend, 18, 90)
        font(13)
        present.forEach((q, i) => {
            g.fillStyle = q.color
            g.fillRect(18, 102 + i * 22, 20, 17)
            g.fillStyle = '#4c4c4c'
            g.fillText(q.label, 45, 115 + i * 22)
        })
        // the sizes of the circles, below the colours, appear with the circles
        const appear = Math.max(0, t * 2 - 1)
        if (appear > 0) {
            g.globalAlpha = appear
            sizeLegend(70 + 40 + present.length * 22 + 10, legendWidth)
            g.globalAlpha = 1
        }
        g.fillStyle = '#4c4b4b'
        font(15, true)
        frames.forEach((frame, i) => {
            if (i) font(11, true)
            g.fillText(text.insets[i], frame.x + (i ? 6 : 7), frame.y + (i ? 14 : 20))
        })
        // the source, in the bottom-left corner
        font(11)
        g.fillStyle = '#4c4c4c'
        g.fillText(text.source, 10, height - 10)
        return canvas.toDataURL('image/png')
    }
    // the colours of the picture, for the palette of the GIF
    return { circles: circles.size, colors: [...present.map((q) => q.color), NO_DATA] }
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
// [position between the two maps, milliseconds on screen]
const timeline = [
    [0, PAUSE.land],
    ...Array.from({ length: MOVE.forward - 1 }, (_, i) => [ease((i + 1) / MOVE.forward), STEP]),
    [1, PAUSE.votes],
    ...Array.from({ length: MOVE.back - 1 }, (_, i) => [ease(1 - (i + 1) / MOVE.back), STEP]),
]

const { chromium } = playwright()
const browser = await chromium.launch()
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'election-gif-'))
try {
    for (const lang of languages) {
        const page = await browser.newPage({ viewport: { width: 1180, height: 960 } })
        const types = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.csv': 'text/csv' }
        // the repository, served without a web server
        await page.route('http://maps.local/**', (route) => {
            const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname))
            if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404 })
            route.fulfill({ body: fs.readFileSync(file), contentType: types[path.extname(file)] || 'application/json' })
        })
        await page.goto(`http://maps.local/maps/index.html?election=${election}&map=dorling&level=municipalities&lang=${lang}`)
        // the export button is enabled once the circles have been arranged
        await page.waitForFunction(() => document.querySelector('#export') && !document.querySelector('#export').disabled, null, { timeout: 120000 })
        await page.waitForTimeout(2000)
        const { circles, colors } = await page.evaluate(prepare, { election, lang, width: WIDTH, height: HEIGHT })
        console.log(`${election} (${lang}): ${circles} municipalities`)

        const folder = path.join(work, lang)
        fs.mkdirSync(folder)
        const frames = []
        for (const [i, [t, ms]] of timeline.entries()) {
            const data = await page.evaluate((t) => window.drawFrame(t), t)
            const file = `f${String(i).padStart(3, '0')}.png`
            fs.writeFileSync(path.join(folder, file), Buffer.from(data.split(',')[1], 'base64'))
            frames.push({ file, ms })
        }
        fs.writeFileSync(path.join(folder, 'frames.json'), JSON.stringify({ frames, colors }))
        await page.close()

        for (const [suffix, width] of SIZES) {
            const out = path.join(root, 'exports', `spain-${election}-land-to-votes-${lang}${suffix}.gif`)
            const python = spawnSync(process.env.PYTHON || 'python', [path.join(root, 'scripts/assemble_gif.py'), folder, out, String(width)], { stdio: 'inherit' })
            if (python.status !== 0) throw new Error('assemble_gif.py failed (it needs Python with Pillow: pip install Pillow)')
        }
    }
} finally {
    await browser.close()
    fs.rmSync(work, { recursive: true, force: true })
}
