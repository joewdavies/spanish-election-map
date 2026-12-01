// The map of winners by municipality as the viewer downloads it, with magnifying glasses over the crowded country
// around Madrid and Barcelona, saved in exports/<election>/<language>/graphics/.
//
//     node scripts/make_magnifier.mjs [election] [--lang en,es]
//
// Needs Playwright, as make_gif.mjs does.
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

// each glass: the place under it, where it stands in the map's picture (its own coordinates), its radius, how many times
// it enlarges, and the municipalities named in it
const GLASSES = [
    {
        centre: [-3.7, 40.42],
        at: [190, 580],
        radius: 98,
        times: 4,
        names: { 28079: 'Madrid', 28092: 'Móstoles', 28065: 'Getafe', 28005: 'Alcalá', 28006: 'Alcobendas', 28127: 'Las Rozas' },
    },
    {
        centre: [2.1, 41.45],
        at: [985, 625],
        radius: 128,
        times: 6,
        names: { '08019': 'Barcelona', '08279': 'Terrassa', '08187': 'Sabadell', '08015': 'Badalona', '08101': 'L’Hospitalet', '08121': 'Mataró' },
    },
]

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

/** Runs in the page: draws the glasses over the picture the viewer downloaded, and returns it as a PNG. */
async function magnify({ picture, glasses }) {
    const image = new Image()
    image.src = picture
    await image.decode()
    const width = window.electionMap.width()
    const scale = image.width / width
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const g = canvas.getContext('2d')
    g.drawImage(image, 0, 0)
    const regions = [...document.querySelectorAll('#em-user-regions path')].map((e) => ({
        id: e.__data__.properties.id,
        feature: e.__data__,
        path: new Path2D(e.getAttribute('d')),
        fill: getComputedStyle(e).fill,
    }))
    const borders = [...document.querySelectorAll('#map .borders path')].map((e) => ({ path: new Path2D(e.getAttribute('d')), province: !!e.closest('.thin') }))
    const circle = (x, y, r) => {
        g.beginPath()
        g.arc(x, y, r, 0, 2 * Math.PI)
    }
    for (const { centre, at, radius, times, names } of glasses) {
        // the projection is the one of the map shown (see app.js)
        const [cx, cy] = current.project(centre)
        const [x, y] = at
        const small = radius / times
        g.save()
        g.scale(scale, scale)
        // from the place to the glass: the two lines which touch both circles
        const angle = Math.atan2(y - cy, x - cx)
        const open = Math.acos((small - radius) / Math.hypot(x - cx, y - cy))
        g.strokeStyle = '#4c4b4b'
        g.lineWidth = 0.9
        for (const side of [-1, 1]) {
            const a = angle + side * open
            g.beginPath()
            g.moveTo(cx + small * Math.cos(a), cy + small * Math.sin(a))
            g.lineTo(x + radius * Math.cos(a), y + radius * Math.sin(a))
            g.stroke()
        }
        circle(cx, cy, small)
        g.lineWidth = 1.2
        g.stroke()
        // the glass, lifted off the map by a shadow
        g.save()
        g.shadowColor = 'rgba(40, 30, 15, 0.45)'
        g.shadowBlur = 14 * scale
        g.shadowOffsetY = 4 * scale
        circle(x, y, radius)
        g.fillStyle = '#f6f3ec'
        g.fill()
        g.restore()
        g.save()
        circle(x, y, radius)
        g.clip()
        g.translate(x, y)
        g.scale(times, times)
        g.translate(-cx, -cy)
        g.lineJoin = 'round'
        for (const region of regions) {
            g.fillStyle = region.fill
            g.fill(region.path)
            g.strokeStyle = '#ffffff'
            g.lineWidth = 0.35 / times
            g.stroke(region.path)
        }
        g.strokeStyle = '#ffffff'
        for (const border of borders) {
            g.lineWidth = (border.province ? 1 : 2) / times
            g.stroke(border.path)
        }
        g.restore()
        // names, at the size of those on the map
        g.font = `bold 11px ${FONT}`
        g.textAlign = 'center'
        g.lineJoin = 'round'
        for (const region of regions) {
            const name = names[region.id]
            if (!name) continue
            const [px, py] = d3.geoPath().centroid(largestPart(region.feature))
            const [lx, ly] = [x + (px - cx) * times, y + (py - cy) * times]
            if (Math.hypot(lx - x, ly - y) > radius - g.measureText(name).width / 2) continue
            g.strokeStyle = 'rgba(255, 255, 255, 0.85)'
            g.lineWidth = 3.5
            g.strokeText(name, lx, ly + 4)
            g.fillStyle = '#333333'
            g.fillText(name, lx, ly + 4)
        }
        // the rim
        circle(x, y, radius)
        g.strokeStyle = '#ffffff'
        g.lineWidth = 5
        g.stroke()
        circle(x, y, radius + 2.8)
        g.strokeStyle = '#6f675a'
        g.lineWidth = 1
        g.stroke()
        g.restore()
    }
    return canvas.toDataURL('image/png')
}

const { chromium } = playwright()
const browser = await chromium.launch()
try {
    const types = { '.woff2': 'font/woff2', '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.csv': 'text/csv' }
    for (const lang of languages) {
        const page = await browser.newPage({ viewport: { width: 1300, height: 950 }, acceptDownloads: true })
        await page.route('http://maps.local/**', (route) => {
            const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname))
            if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404 })
            route.fulfill({ body: fs.readFileSync(file), contentType: types[path.extname(file)] || 'application/json' })
        })
        // with the place names of the map (the glasses are drawn over them)
        await page.goto(`http://maps.local/maps/index.html?election=${election}&map=winner&level=municipalities&lang=${lang}`)
        await page.waitForFunction(() => document.querySelector('#export') && !document.querySelector('#export').disabled, null, { timeout: 120000 })
        await page.waitForTimeout(1500)
        const [download] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click('#export')])
        const picture = `data:image/png;base64,${fs.readFileSync(await download.path()).toString('base64')}`
        const data = await page.evaluate(magnify, { picture, glasses: GLASSES })
        const out = path.join(root, 'exports', election, lang, 'graphics', `spain-${election}-${lang}-magnified.png`)
        fs.mkdirSync(path.dirname(out), { recursive: true })
        fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'))
        console.log(out, `${Math.round(fs.statSync(out).size / 1000)} kB`)
        await page.close()
    }
} finally {
    await browser.close()
}
