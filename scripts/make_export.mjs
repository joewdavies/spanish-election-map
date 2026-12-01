// A map as the viewer exports it, saved in exports/<election>/<language>/maps/.
//
//     node scripts/make_export.mjs <query> <name> [election] [--lang en,es]
//
// <query> is what follows ? in the address of the map and <name> the end of the file's name, for example
//     node scripts/make_export.mjs "map=swingometer&level=provinces" swingometer-provinces
//
// Needs Playwright, as make_gif.mjs does.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const langAt = args.indexOf('--lang')
const languages = langAt >= 0 ? args.splice(langAt, 2)[1].split(',') : ['en']
const [query, name] = args
if (!query || !name) throw new Error('Usage: node scripts/make_export.mjs "<query>" <name> [election] [--lang en,es]')
const elections = JSON.parse(fs.readFileSync(path.join(root, 'data/results/index.json'), 'utf8'))
const election = args[2] || elections[elections.length - 1]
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
        await page.goto(`http://maps.local/maps/index.html?election=${election}&lang=${lang}&${query}`)
        await page.waitForFunction(() => document.querySelector('#export') && !document.querySelector('#export').disabled, null, { timeout: 120000 })
        await page.waitForTimeout(1500)
        const [download] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click('#export')])
        const out = path.join(root, 'exports', election, lang, 'maps', `spain-${election}-${lang}-${name}.png`)
        fs.mkdirSync(path.dirname(out), { recursive: true })
        await download.saveAs(out)
        console.log(out, `${Math.round(fs.statSync(out).size / 1000)} kB`)
        await page.close()
    }
} finally {
    await browser.close()
}
