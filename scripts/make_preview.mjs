// The picture shown when a link to the site is shared (maps/preview.png, 1200 x 630): the winner of every
// municipality, without words, so that it serves both languages. Run it again after loading new results.
//
//     node scripts/make_preview.mjs
//
// Needs Playwright, as make_gif.mjs does.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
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
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 })
    const types = { '.woff2': 'font/woff2', '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.csv': 'text/csv', '.svg': 'image/svg+xml' }
    await page.route('http://maps.local/**', (route) => {
        const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname))
        if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404 })
        route.fulfill({ body: fs.readFileSync(file), contentType: types[path.extname(file)] || 'application/json' })
    })
    await page.goto('http://maps.local/maps/index.html?map=winner&lang=es&names=0')
    await page.waitForFunction(() => document.querySelector('#export') && !document.querySelector('#export').disabled, null, { timeout: 60000 })
    // the map alone, framed to the picture's shape; the source is credited in a corner
    const area = await page.evaluate(() => {
        for (const e of document.querySelectorAll('#map .em-legend, #map .em-title, #map .em-subtitle, #map #em-footnote, #map .em-zoom-buttons, #map [id*=title]')) e.style.display = 'none'
        const parts = [...document.querySelectorAll('#em-user-regions path, .inset-box path')].map((e) => e.getBoundingClientRect())
        const [left, top, right, bottom] = [Math.min(...parts.map((r) => r.left)), Math.min(...parts.map((r) => r.top)), Math.max(...parts.map((r) => r.right)), Math.max(...parts.map((r) => r.bottom))]
        const width = Math.max(right - left + 40, ((bottom - top + 40) * 1200) / 630)
        const height = (width * 630) / 1200
        const box = { x: (left + right - width) / 2, y: (top + bottom - height) / 2, width, height }
        // the picture may be wider than the map: show nothing else around it
        document.body.style.background = '#f6f3ec'
        for (const e of document.querySelectorAll('nav, #views, #summary')) e.style.visibility = 'hidden'
        const credit = document.createElement('div')
        credit.textContent = 'IGN CC BY 4.0 · @joewdavies'
        credit.style.cssText = `position:absolute;z-index:99;font:14px 'Source Sans 3',Arial;color:#555;white-space:nowrap;left:${box.x + box.width - 215}px;top:${box.y + box.height - 24 + scrollY}px`
        document.body.appendChild(credit)
        return box
    })
    // the area may reach below the window
    const shot = await page.screenshot({ clip: area, fullPage: true })
    // reduced to the size which link previews ask for
    const small = await page.evaluate(async (data) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + data
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = 1200
        canvas.height = 630
        const context = canvas.getContext('2d')
        context.imageSmoothingQuality = 'high'
        context.drawImage(image, 0, 0, 1200, 630)
        return canvas.toDataURL('image/png').split(',')[1]
    }, shot.toString('base64'))
    const out = path.join(root, 'maps/preview.png')
    fs.writeFileSync(out, Buffer.from(small, 'base64'))
    console.log(`${out} (${(fs.statSync(out).size / 1e3).toFixed(0)} kB)`)
} finally {
    await browser.close()
}
