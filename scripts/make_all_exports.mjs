// Every still map in exports/<election>/<language>/maps/, regenerated with make_export.mjs. Run it after any change
// to how the maps look.
//
//     node scripts/make_all_exports.mjs [election] [--lang en,es]
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const MAPS = [
    ['map=winner', '1-winner'],
    ['map=faded', '2-faded'],
    ['map=dorling', '3-dorling'],
    ['map=striped&level=provinces', '4-striped'],
    ['map=pie&level=provinces', '5-pie'],
    ['map=seats', '6-seats'],
    ['map=tileseats', '7-seat-tiles'],
    ['map=multiples', '8-strongholds'],
    ['map=swing&measure=pp-psoe&weight=0', '9-swing'],
    ['map=turnout&compare=1&level=provinces', '10-turnout-change'],
    ['map=contiguous', '11-contiguous'],
    ['map=contiguous&joined=0&shade=1', '12-non-contiguous'],
    ['map=blend', '13-blend'],
    ['map=dots', '14-dots'],
    ['map=stripes', '15-striped-areas'],
    ['map=share&party=vox&compare=1&level=provinces', '16-vox-change'],
    ['map=swingblocs&level=municipalities', 'swingblocs-municipalities'],
    ['map=swingblocs&level=provinces', 'swingblocs-provinces'],
    ['map=swingometer&level=municipalities', 'swingometer-municipalities'],
    ['map=swingometer&level=provinces', 'swingometer-provinces'],
]
const rest = process.argv.slice(2)
const langAt = rest.indexOf('--lang')
const languages = langAt >= 0 ? rest.splice(langAt, 2) : ['--lang', 'en,es']
for (const [query, name] of MAPS) {
    const run = spawnSync(process.execPath, [path.join(here, 'make_export.mjs'), query, name, ...rest, ...languages], { stdio: 'inherit' })
    if (run.status) process.exit(run.status)
}
