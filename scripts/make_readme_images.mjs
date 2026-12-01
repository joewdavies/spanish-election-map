// The pictures of the README (docs/images/): maps as the viewer exports them, the one with magnifying glasses, and the
// animation ending in striped circles. Run it again after loading new results, after make_gif.mjs.
//
//     node scripts/make_readme_images.mjs [election]
//
// Needs Playwright, as make_gif.mjs does, and Python with Pillow.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const elections = JSON.parse(fs.readFileSync(path.join(root, 'data/results/index.json'), 'utf8'))
const election = process.argv[2] || elections[elections.length - 1]
const WIDTH = 1000 // pixels: sharp in half a README's column
const MAPS = {
    winner: 'map=winner&names=0',
    dorling: 'map=dorling&names=0',
    seats: 'map=seats',
    striped: 'map=striped&level=provinces',
    blend: 'map=blend&names=0',
    strongholds: 'map=multiples',
    contiguous: 'map=contiguous',
    noncontiguous: 'map=contiguous&shade=0&joined=0',
    change: 'map=swing',
    dots: 'map=dots&names=0',
    faded: 'map=faded&names=0',
    swingometer: 'map=swingometer',
    mushroom: 'map=mushroom',
    flipped: 'map=flipped&names=0',
    nobody: 'map=nobody&names=0',
}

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

const out = path.join(root, 'docs/images')
fs.mkdirSync(out, { recursive: true })
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'election-readme-'))
const { chromium } = playwright()
const browser = await chromium.launch()
try {
    const types = { '.woff2': 'font/woff2', '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.csv': 'text/csv' }
    for (const [name, view] of Object.entries(MAPS)) {
        // a page for each: large maps add up
        const page = await browser.newPage({ viewport: { width: 1300, height: 950 }, acceptDownloads: true })
        await page.route('http://maps.local/**', (route) => {
            const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname))
            if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404 })
            route.fulfill({ body: fs.readFileSync(file), contentType: types[path.extname(file)] || 'application/json' })
        })
        await page.goto(`http://maps.local/maps/index.html?election=${election}&lang=en&${view}`)
        await page.waitForFunction(() => document.querySelector('#export') && !document.querySelector('#export').disabled, null, { timeout: 120000 })
        await page.waitForTimeout(1500)
        const [download] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click('#export')])
        await download.saveAs(path.join(work, `${name}.png`))
        await page.close()
    }
} finally {
    await browser.close()
}

// the winners with magnifying glasses, made by make_magnifier.mjs
const magnifier = spawnSync(process.execPath, [path.join(root, 'scripts/make_magnifier.mjs'), election, '--lang', 'en'], { stdio: 'inherit' })
if (magnifier.status !== 0) throw new Error('make_magnifier.mjs failed')
fs.copyFileSync(path.join(root, 'exports', election, 'en', 'graphics', `spain-${election}-en-magnified.png`), path.join(work, 'magnified.png'))

const resize = `
import sys
from pathlib import Path
from PIL import Image
for source in Path(sys.argv[1]).glob('*.png'):
    image = Image.open(source).convert('RGB')
    width = int(sys.argv[3])
    image.resize((width, round(width * image.height / image.width)), Image.LANCZOS).save(Path(sys.argv[2]) / (source.stem + '.webp'), quality=86, method=6)
`
const python = spawnSync(process.env.PYTHON || 'python', ['-c', resize, work, out, String(WIDTH)], { stdio: 'inherit' })
fs.rmSync(work, { recursive: true, force: true })
if (python.status !== 0) throw new Error('Resizing failed (it needs Python with Pillow: pip install Pillow)')

const animation = path.join(root, 'exports', election, 'en', 'animations', `spain-${election}-land-to-stripes-en-small.gif`)
if (fs.existsSync(animation)) fs.copyFileSync(animation, path.join(out, 'land-to-stripes.gif'))
else console.warn(`No animation: run node scripts/make_gif.mjs ${election} first`)
for (const file of fs.readdirSync(out)) console.log(file, `${Math.round(fs.statSync(path.join(out, file)).size / 1000)} kB`)
