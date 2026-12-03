// One page for every map: the controls are URL parameters (?election=2023&map=striped&level=provinces), so each
// view can be linked to, and a change simply reloads the page.

// the size of the picture. On a narrow screen it is drawn at the screen's width, with the legend below the map,
// rather than a large picture shrunk until its words cannot be read
const available = document.getElementById('map-container').clientWidth
// touch screens up to a small tablet's width get the same layout as phones: a desktop picture shrunk onto them makes
// its words too small to read and its places too small to touch
const touch = matchMedia('(pointer: coarse)').matches
const narrow = available > 0 && (available < NARROW || (touch && available < 1024))
// a phone held sideways: a map as wide as the screen would be three screens tall, so it is drawn narrower and centred
const sideways = narrow && innerHeight < 500 && innerWidth > innerHeight
const WIDTH = narrow ? Math.max(320, sideways ? Math.min(available, Math.round((innerHeight - 90) * 1.25)) : available) : 1130
document.documentElement.classList.toggle('sideways', sideways)
const BASE_HEIGHT = narrow ? Math.round(WIDTH * 0.86) + 74 : 818
let HEIGHT = BASE_HEIGHT
// cells shrink with the picture; symbols less, or the small ones would vanish
const SCALE = narrow ? Math.min(1, WIDTH / 800) : 1
const SYMBOL_SCALE = narrow ? Math.max(0.7, SCALE) : 1
document.documentElement.classList.toggle('narrow', narrow)
// turning a phone round, or resizing a window across the limit, redraws
let resized
addEventListener('resize', () => {
    clearTimeout(resized)
    resized = setTimeout(() => {
        const now = document.getElementById('map-container').clientWidth
        if ((now < NARROW || (touch && now < 1024)) !== narrow || (narrow && Math.abs(now - available) > 60)) location.reload()
    }, 400)
})

const MAPS = {
    // in the order they are offered: the most telling first, the experimental ones last
    winner: { label: t('Winning party', 'Partido ganador'), technique: t('Choropleth map', 'Mapa de coropletas'), level: 'municipalities', shadable: true },
    faded: { label: t('Winners where people live', 'Ganadores donde vive la gente'), technique: t('Value-by-alpha map', 'Mapa de valor por transparencia'), level: 'municipalities' },
    flipped: { label: t('Flipped between PP and PSOE', 'Cambios entre PP y PSOE'), technique: t('Change map', 'Mapa de cambios'), level: 'municipalities', needs: 'previous' },
    share: { label: t('Support for one party', 'Voto a un partido'), technique: t('Choropleth map', 'Mapa de coropletas'), level: 'municipalities' },
    turnout: { label: t('Turnout', 'Participación'), technique: t('Choropleth map', 'Mapa de coropletas'), level: 'municipalities' },
    nobody: { label: t('Votes for nobody', 'Votos a nadie'), technique: t('Choropleth map', 'Mapa de coropletas'), level: 'municipalities' },
    nobodysize: { label: t('Votes for nobody, sized by votes', 'Votos a nadie, según su número'), technique: t('Proportional circles', 'Círculos proporcionales'), level: 'municipalities', symbols: true },
    dorling: { label: t('Winners, sized by votes', 'Ganadores según sus votos'), technique: t('Dorling cartogram', 'Cartograma de Dorling'), level: 'municipalities', symbols: true, shadable: true },
    striped: { label: t('How the vote split', 'Cómo se repartió el voto'), technique: t('Striped circles', 'Círculos rayados'), level: 'municipalities', symbols: true },
    pie: { label: t('Vote split as pies', 'El voto en porciones'), technique: t('Pie charts', 'Gráficos circulares'), level: 'municipalities', symbols: true },
    mushroom: { label: t('PSOE against PP, in halves', 'PSOE frente a PP, en mitades'), technique: t('Mushroom map', 'Mapa de setas'), level: 'provinces', levels: ['provinces', 'ccaa'], symbols: true },
    seats: { label: t('Seats in Congress', 'Escaños en el Congreso'), technique: t('Hexagon cartogram', 'Cartograma de hexágonos'), level: 'provinces', levels: ['provinces'], needs: 'seats' },
    multiples: { label: t('Party strongholds', 'Bastiones de cada partido'), technique: t('Demers cartogram', 'Cartograma de Demers'), level: 'provinces', levels: ['provinces', 'ccaa'] },
    change: { label: t('Gains and losses', 'Subidas y bajadas'), technique: t('Change map', 'Mapa de cambios'), level: 'provinces', needs: 'previous', hidden: true },
    swing: { label: t('Which way votes moved', 'Hacia dónde se movió el voto'), technique: t('Swing arrows', 'Flechas de trasvase'), level: 'provinces', needs: 'previous', hidden: true },
    swingometer: { label: t('Swing-o-meter: PSOE and PP', 'Balanza entre PSOE y PP'), technique: t('Swing-o-meter map', 'Mapa de balanza'), level: 'provinces', levels: ['provinces', 'ccaa', 'municipalities'], needs: 'previous' },
    swingblocs: { label: t('Swing-o-meter: the left and the right', 'Balanza entre la izquierda y la derecha'), technique: t('Swing-o-meter map', 'Mapa de balanza'), level: 'provinces', levels: ['provinces', 'ccaa', 'municipalities'], needs: 'previous' },
    contiguous: { label: t('Area by votes', 'Superficie según los votos'), technique: t('Area cartogram', 'Cartograma de superficie'), level: 'provinces', levels: ['provinces', 'ccaa'], shadable: true },
    tileseats: { label: t('Seats by province', 'Escaños por provincia'), technique: t('Tile map', 'Mapa de teselas'), level: 'provinces', levels: ['provinces'], needs: 'seats' },
    tiles: { label: t('Votes by province', 'Votos por provincia'), technique: t('Tile map', 'Mapa de teselas'), level: 'provinces', levels: ['provinces'] },
    blend: { label: t('PP, PSOE and Vox compared', 'PP, PSOE y Vox comparados'), technique: t('Ternary map', 'Mapa ternario'), level: 'municipalities' },
    dots: { label: t('Where the votes are', 'Dónde están los votos'), technique: t('Dot density map', 'Mapa de densidad de puntos'), level: 'municipalities', levels: ['municipalities'] },
    stripes: { label: t('Vote split across the land', 'El reparto sobre el territorio'), technique: t('Striped areas', 'Áreas rayadas'), level: 'provinces' },
}

// maps which are ways of showing the same thing share one entry in the column of maps, and a 'Show as' choice
const GROUPS = [
    {
        maps: ['winner', 'faded', 'flipped'],
        label: t('Winning party', 'Partido ganador'),
        technique: t('Choropleth map', 'Mapa de coropletas'),
        options: [t('All areas alike', 'Todas las zonas igual'), t('Faded where few live', 'Atenuado donde vive poca gente'), t('Flipped between PP and PSOE', 'Cambios entre PP y PSOE')],
    },
    {
        maps: ['dorling', 'striped', 'pie', 'mushroom'],
        label: t('Votes as circles', 'El voto en círculos'),
        technique: t('Dorling cartogram', 'Cartograma de Dorling'),
        options: [t('Winner', 'Ganador'), t('Vote split: stripes', 'Reparto: rayas'), t('Vote split: pies', 'Reparto: porciones'), t('PSOE and PP: mushrooms', 'PSOE y PP: setas')],
    },
    {
        maps: ['swingometer', 'swingblocs'],
        label: t('Swing-o-meter', 'Balanza'),
        technique: t('Swing-o-meter map', 'Mapa de balanza'),
        options: [t('PSOE and PP', 'PSOE y PP'), t('The left and the right', 'La izquierda y la derecha')],
    },
    {
        maps: ['nobody', 'nobodysize'],
        label: t('Votes for nobody', 'Votos a nadie'),
        technique: t('Choropleth map', 'Mapa de coropletas'),
        options: [t('Share of valid votes', 'Porcentaje de votos válidos'), t('Sized by votes', 'Según el número de votos')],
    },
    {
        maps: ['tileseats', 'tiles'],
        label: t('Province tiles', 'Provincias en teselas'),
        technique: t('Tile map', 'Mapa de teselas'),
        options: [t('Seats', 'Escaños'), t('Vote split', 'Reparto del voto')],
    },
]
const groupOf = (type) => GROUPS.find((g) => g.maps.includes(type))

const LEVELS = {
    municipalities: t('Municipalities', 'Municipios'),
    provinces: t('Provinces', 'Provincias'),
    ccaa: t('Autonomous communities', 'Comunidades autónomas'),
}

// classes of the winner's share of valid votes (%), from the lightest to the darkest shade
const SHARE_THRESHOLDS = [30, 40, 50, 60]

// classes of a party's share of valid votes (%), the same for every party, level and election. Their widths are uneven:
// most of a party's shares are low, with few above half. No votes at all has a class of its own: the first limit is
// less than any share of one vote
const SUPPORT_THRESHOLDS = [1e-9, 1, 5, 10, 20, 35, 50]

/** A party's colour for each class: white for no votes, then paler to deeper, nearly its own colour the sixth. */
function supportColours(color) {
    const tint = (share) => d3.interpolateLab('#ffffff', color)(share)
    const shade = (amount) => d3.rgb(color).darker(amount).formatHex()
    // (the higher classes, where the large parties are, are set well apart)
    return ['#ffffff', tint(0.11), tint(0.23), tint(0.38), tint(0.57), tint(0.82), shade(0.9), shade(2.2)]
}

/** The words for the classes, from the lowest. `short` for narrow boxes, such as a phone's: only the ends say per cent. */
function supportLabels(short = document.documentElement.classList.contains('narrow')) {
    const unit = short ? '' : '%'
    const [, ...limits] = SUPPORT_THRESHOLDS
    const between = limits.slice(1).map((to, i) => `${formatNumber(limits[i])}–${formatNumber(to)}${unit}`)
    return ['0%', `>0–${formatNumber(limits[0])}${unit}`, ...between, `≥${formatNumber(limits[limits.length - 1])}%`]
}

// the parties whose maps have white borders between areas
const WHITE_BORDERS = ['pp', 'psoe', 'vox']

// symbol radius range in pixels (area grows with the number of votes)
const SIZES = { municipalities: [0.8, 26], provinces: [6, 34], ccaa: [9, 44] }
// a Dorling cartogram can use larger circles, since they never overlap
const DORLING_SIZES = { municipalities: [0.8, 24], provinces: [10, 62], ccaa: [14, 68] }

const params = new URLSearchParams(location.search)
const number = (v) => formatNumber(v)
const percent = (v, total) => (total ? formatNumber((100 * v) / total, 1) + '%' : '–')
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')

setupOptions()
/** A message while the data load and the map is drawn, which takes a few seconds on a phone. */
function showLoading(on) {
    const element = document.getElementById('loading')
    if (element) element.hidden = !on
}

// Choosing another map keeps the page: the address changes, and the map is drawn again from the data already fetched.
let drawing = false
let wanted = false // another map was chosen while one was being drawn
let viewing // aborted when the map is left: for listeners which belong to one map

/** Draws the map the address asks for. */
async function render() {
    if (drawing) return (wanted = true)
    drawing = true
    viewing?.abort()
    viewing = new AbortController()
    kept = lookedAt() || kept
    leaveMap()
    try {
        await main()
    } catch (error) {
        showLoading(false)
        console.error(error)
        const box = document.getElementById('message')
        box.hidden = false
        box.textContent = `${t('The map could not be drawn', 'No se pudo dibujar el mapa')}: ${error.message}`
    }
    drawing = false
    if (wanted) {
        wanted = false
        await render()
    }
}

// The part of the country looked at is kept when the map is drawn again with other options. 'current' describes the
// map shown; 'kept' is the view to give its successor
let current
let kept
// maps whose shapes are not where the places are
const NOT_GEOGRAPHIC = ['seats', 'tiles', 'tileseats', 'multiples', 'contiguous']
// two places in the mainland and in each box (in the order of the boxes), to carry a view from one picture to another
const REFERENCES = [
    [[-6, 40], [1, 40]],
    [[-17, 28.5], [-14, 28.5]],
    [[-5.35, 35.89], [-5.3, 35.89]],
    [[-2.96, 35.29], [-2.93, 35.29]],
]

/** The view of the map shown, as the places at its middle: null for a map not zoomed, or not of places. */
function lookedAt() {
    const map = window.electionMap
    if (!map || !current?.geographic) return null
    const { k, x, y } = map.zoomTransform()
    if (k < 1.01) return null
    const centre = [(map.width() / 2 - x) / k, (map.height() / 2 - y) / k]
    const box = current.project.frames.findIndex((f) => centre[0] >= f.x && centre[0] <= f.x + f.width && centre[1] >= f.y && centre[1] <= f.y + f.height)
    return { k, centre, references: REFERENCES[box + 1].map(current.project), part: box + 1, entry: current.entry }
}

/** Shows on a new map the places which were looked at on the one before, if it is a way of seeing the same. */
function lookAgain(map) {
    const view = kept
    kept = null
    if (!view || !current.geographic || view.entry !== current.entry) return
    const [a, b] = view.references
    const [c, d] = REFERENCES[view.part].map(current.project)
    const scale = Math.hypot(d[0] - c[0], d[1] - c[1]) / Math.hypot(b[0] - a[0], b[1] - a[1])
    const [cx, cy] = [c[0] + scale * (view.centre[0] - a[0]), c[1] + scale * (view.centre[1] - a[1])]
    const k = Math.max(1, Math.min(25, view.k / scale))
    map.zoomTransform({ k, x: map.width() / 2 - k * cx, y: map.height() / 2 - k * cy })
}

// set while the map shown can turn into another without being drawn again: (type) => boolean
let morph
const SWAPPABLE = ['striped', 'pie']
// the choices which change the shapes or their places: with any of them different, the map is drawn afresh
const SHAPE_CHOICES = ['election', 'level', 'dorling', 'names']
let shownChoices = ''
const choices = () => SHAPE_CHOICES.map((key) => params.get(key)).join('|')

/** Goes to the view the parameters now describe. */
/** Counts the map shown as a visit of its own: the page is not loaded again between maps (GoatCounter counts the first load). */
function countView() {
    window.goatcounter?.count?.({ path: location.pathname + location.search, title: document.title })
}

function navigate() {
    history.pushState(null, '', `?${params}`)
    countView()
    // striped circles and pie charts have the same circles in the same places: only what fills them changes
    if (!drawing && morph && SWAPPABLE.includes(params.get('map')) && choices() === shownChoices && morph(params.get('map'))) return
    render()
}

// back and forward move between the maps seen
addEventListener('popstate', () => {
    for (const key of [...params.keys()]) params.delete(key)
    for (const [key, value] of new URLSearchParams(location.search)) params.set(key, value)
    countView()
    render()
})

// links to maps (the column of maps, the cards in the information window) stay on the page too
document.addEventListener('click', (event) => {
    const link = event.target.closest('#views a, #info li a')
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const chosen = new URL(link.href).searchParams
    for (const key of [...params.keys()]) params.delete(key)
    for (const [key, value] of chosen) params.set(key, value)
    params.set('lang', LANG)
    document.getElementById('info').close()
    navigate()
})

/** Puts away what belongs to the map shown, which stays in sight until its successor is ready to be drawn. */
function leaveMap() {
    HEIGHT = BASE_HEIGHT
    reshade = symbolShifts = morph = undefined
    document.getElementById('message').hidden = true
    document.getElementById('export').disabled = true
    for (const id of ['variant-control', 'how-control', 'party-control', 'dorling-control', 'shade-control', 'weight-control', 'compare-control', 'swipe-control', 'joined-control', 'versus-control', 'seats-control']) document.getElementById(id).hidden = true
    document.getElementById('panel-close').hidden = true
    document.documentElement.style.setProperty('--panel', '0px')
}

/** A new, empty element for the map, in place of the old one with all it holds on to (its zoom, its listeners). */
function freshMap() {
    const old = document.getElementById('map')
    if (!old.childNodes.length) return
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.id = 'map'
    ;(old.closest('.em-map-wrapper') || old).replaceWith(svg)
    // (and what the old map laid over the page: its tooltip, and the ring round a symbol pointed at)
    document.querySelectorAll('.em-tooltip, #em-symbol-ring').forEach((element) => element.remove())
    window.electionMap = undefined
}

// what has been fetched, kept: going back to a map asks for nothing again
const fetched = new Map()
const once = (url, load) => {
    if (!fetched.has(url))
        fetched.set(
            url,
            load(url).catch((error) => {
                fetched.delete(url)
                throw error
            })
        )
    return fetched.get(url)
}
const fetchCsv = (url) => once(url, d3.csv)

const fetchJson = (url) =>
    once(url, async () => {
        // no-cache: results are overwritten while the count is going on
        const response = await fetch(url, { cache: 'no-cache' })
        if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
        return response.json()
    })

async function main() {
    showLoading(true)
    // the map is measured as it is drawn (legends, names which would collide): with its own font from the start
    const fontsReady = Promise.all([400, 700].map((weight) => document.fonts.load(`${weight} 14px ${FONT}`))).catch(() => {})
    const elections = await fetchJson('../data/results/index.json')
    const election = elections.includes(params.get('election')) ? params.get('election') : elections[elections.length - 1]
    const meta = await fetchJson(`../data/results/${election}/meta.json`)

    // the previous election, for the maps of change
    const previousElection = elections.filter((e) => e < election).pop()
    const previousMeta = previousElection && (await fetchJson(`../data/results/${previousElection}/meta.json`))
    const hasSeats = meta.seats
    await adoptAddress(meta, !!previousMeta)
    const available = Object.entries(MAPS).filter(([, m]) => {
        if (m.hidden) return false
        const levels = (m.levels || meta.levels).filter((l) => meta.levels.includes(l))
        if (m.needs === 'seats') return hasSeats && levels.length
        if (m.needs === 'previous') return previousMeta && meta.levels.some((l) => previousMeta.levels.includes(l))
        return levels.length
    })

    const type = available.some(([id]) => id === params.get('map')) ? params.get('map') : 'winner'
    // the maps of one party and of turnout can be compared with the election before: as gains and losses, as swing
    // arrows, or by swiping between the two. The first two are maps of their own, 'drawn' in place of the one chosen
    const comparable = ['share', 'turnout'].includes(type) && !!previousMeta
    const comparing = comparable && params.get('compare') === '1'
    const how = comparing ? (['swing', 'swipe'].includes(params.get('how')) ? params.get('how') : 'change') : null
    const drawn = how && how !== 'swipe' ? how : type
    const levels = meta.levels.filter(
        (l) => (!MAPS[drawn].levels || MAPS[drawn].levels.includes(l)) && (!comparing || previousMeta.levels.includes(l))
    )
    // striped circles and pie charts of 8,000 municipalities take half a minute to draw on a modest phone: there they
    // open by province unless a level is asked for
    const heavy = narrow && ['striped', 'pie'].includes(type)
    let level = params.get('level') || (heavy && levels.includes('provinces') ? 'provinces' : MAPS[drawn].level)
    if (!levels.includes(level)) level = levels.includes(MAPS[drawn].level) ? MAPS[drawn].level : levels[0]
    const parties = [...meta.parties, { id: 'other', label: t('Others', 'Otros'), color: meta.otherColor }]
    // the map of one party can instead be swiped between PSOE and PP, the PP on the map and the PSOE left of the divider
    const duel = ['pp', 'psoe'].every((id) => parties.some((p) => p.id === id))
    const versus = type === 'share' && !comparing && duel && params.get('versus') === '1'
    const party = parties.find((p) => p.id === (versus ? 'pp' : params.get('party'))) || parties.find((p) => p.id === 'psoe') || parties[0]
    // seats drawn over the map of winners, province by province
    const seated = type === 'winner' && !!hasSeats && meta.levels.includes('provinces') && params.get('seats') === '1'
    // symbols are set apart (Dorling) unless asked not to
    const dorling = type === 'dorling' || (!!MAPS[type].symbols && params.get('dorling') !== '0')
    const shaded = isShaded(type)
    // names: of cities on geographic maps (off unless asked for), of regions on cartograms (cell cartograms show them
    // unless turned off)
    const named = ['seats', 'tiles', 'tileseats', 'multiples'].includes(type)
    // (on a phone there is no room for names inside small cells)
    // one panel under another on a phone
    // on a phone the titles and a short key come above the map, and the map starts at the top of its picture. The
    // blend's triangle is too large for a key, and the panels of the small multiples have their own
    const keyAbove = narrow && !['blend', 'multiples'].includes(type)
    document.documentElement.classList.toggle('key-above', keyAbove)
    // (their titles stay within the picture, which needs more room under them)
    if (narrow && !keyAbove) HEIGHT += 74

    if (narrow && type === 'multiples') HEIGHT = 122 + 4 * Math.round(WIDTH * 0.92)
    // (over seats, names are off unless asked for: they would hide each other)
    const showNames = seated ? params.get('names') === '1' : params.get('names') !== '0'

    setupControls({ elections, election, available, type, level, levels, parties, party, dorling, shaded })
    // the map of winners can be swiped between this election and the one before
    const swipable = ['winner', 'nobody', 'nobodysize'].includes(type) && !!previousMeta?.levels.includes(level)
    const swiping = how === 'swipe' || (swipable && params.get('swipe') === '1')
    if (swipable) {
        document.getElementById('swipe-label').textContent = `${type === 'nobodysize' ? t('Compare with', 'Comparar con') : t('Swipe to compare with', 'Deslizar para comparar con')} ${previousElection}`
        document.getElementById('swipe').checked = swiping
        document.getElementById('swipe-control').hidden = false
        document.getElementById('swipe').onchange = ({ target }) => {
            params.set('level', level)
            params.set('swipe', target.checked ? '1' : '0')
            navigate()
        }
    }
    if (comparable) {
        document.getElementById('compare-label').textContent = `${t('Compare with', 'Comparar con')} ${previousElection}`
        document.getElementById('compare').checked = comparing
        document.getElementById('compare-control').hidden = false
        document.getElementById('compare').onchange = ({ target }) => {
            params.set('level', level)
            params.set('compare', target.checked ? '1' : '0')
            if (!target.checked) ['how', 'measure', 'weight'].forEach((p) => params.delete(p))
            navigate()
        }
    }
    if (comparing) {
        const select = document.getElementById('select-how')
        const ways = [
            ['change', t('Gains and losses', 'Subidas y bajadas')],
            ['swing', t('Swing arrows', 'Flechas de trasvase')],
            ['swipe', t('Swipe', 'Deslizar')],
        ]
        select.replaceChildren(...ways.map(([v, label]) => new Option(label, v, false, v === how)))
        document.getElementById('how-control').hidden = false
        select.onchange = () => {
            params.set('level', level)
            params.set('how', select.value)
            if (select.value !== 'swing') params.delete('measure')
            navigate()
        }
    }
    drawViewList(available, type)
    // (on a Dorling cartogram of provinces or communities, each circle is one of them)
    const regionNames = named || type === 'contiguous' || (dorling && level !== 'municipalities')
    const namesLabel = !regionNames
        ? t('Place names', 'Nombres de ciudades')
        : level === 'provinces'
          ? t('Province names', 'Nombres de provincias')
          : t('Region names', 'Nombres de comunidades')
    setupNamesControl(showNames, namesLabel)
    const toggle = (id, checked, visible) => {
        const input = document.getElementById(id)
        input.checked = checked
        document.getElementById(`${id}-control`).hidden = !visible
        input.onchange = () => {
            params.set('level', level)
            params.set(id, input.checked ? '1' : '0')
            navigate()
        }
    }
    toggle('versus', versus, type === 'share' && !comparing && duel)
    toggle('seats', seated, type === 'winner' && !!hasSeats)
    if (versus) ['party-control', 'compare-control'].forEach((id) => (document.getElementById(id).hidden = true))
    if (keyAbove && !sideways) HEIGHT = heightToFill()

    const load = (m, year) => fetchCsv(`../data/results/${year}/${level}.csv?v=${encodeURIComponent(m.generated)}`)
    const compared = MAPS[drawn].needs === 'previous'
    const [topology, outlines, rows, previousRows, comparison, population] = await Promise.all([
        fetchJson('../data/geometry/spain.topojson'),
        fetchJson('../data/geometry/cities.json'),
        load(meta, election),
        // the earlier election: for the maps of change, and beside the results in tooltips
        previousMeta?.levels.includes(level) ? load(previousMeta, previousElection) : null,
        previousMeta ? fetchJson('../config/comparison.json') : null,
        // where people live within each municipality: for the dots
        drawn === 'dots' ? fetchJson('../data/geometry/population.json') : null,
    ])
    // a new municipality is drawn within the old one unless every election on the map has figures for it
    const has = (records, code) => records.some((r) => r.code === code && +r.valid_votes)
    const merged = level === 'municipalities' ? Object.keys(SPLITS).filter((code) => !has(rows, code) || (compared && !has(previousRows, code))) : []
    const build = (atLevel, obstacles) => buildGeometry(topology, atLevel, WIDTH, HEIGHT, obstacles, merged, outlines)
    const geometry = build(level)

    // one record per region that has results
    const names = new Map(geometry.regions.map((f) => [f.id, f.properties.na]))
    const results = readResults(rows, parties, names)
    // the previous election's parties may differ from the current ones
    const previous = previousRows && {
        election: previousElection,
        results: readResults(previousRows, [...previousMeta.parties, { id: 'other' }], names),
    }

    for (const code of merged) {
        addInto(results, code, SPLITS[code])
        if (previous) addInto(previous.results, code, SPLITS[code])
    }
    // where an area has been divided since, its figures then and now are not of the same place
    for (const [code, from] of Object.entries(SPLITS)) {
        if (level === 'municipalities' && previous && results.has(code) && !previous.results.has(code)) previous.results.delete(from)
    }

    // every list of parties has the biggest on top
    orderPartyChoice(parties, results, party)
    if (drawn === 'swing' && type === 'share') offerSwings(comparison)

    const unmapped = [...results.keys()].filter((code) => !names.has(code))
    if (unmapped.length) console.warn(`${unmapped.length} result(s) have no geometry: ${unmapped.join(', ')}`)

    const places = gazetteer(topology)
    // for the title: the figures of the whole country, and of the areas a party's strongest is named from
    const provincial = async (m, year, atLevel = 'provinces') => fetchCsv(`../data/results/${year}/${atLevel}.csv?v=${encodeURIComponent(m.generated)}`)
    const areaKind = level === 'ccaa' ? 'ccaa' : 'provinces'
    const [countryRows, earlierRows, areaRows] = await Promise.all([
        provincial(meta, election),
        previousMeta?.levels.includes('provinces') ? provincial(previousMeta, previousElection) : null,
        provincial(meta, election, areaKind),
    ])
    const national = {
        now: countryOf(countryRows, parties),
        before: earlierRows && countryOf(earlierRows, [...previousMeta.parties, { id: 'other' }]),
        areas: readResults(areaRows, parties, new Map()),
        areaName: (code) => places.find((p) => p.kind === areaKind && p.code === code)?.name || code,
    }

    const view = { meta, national, versus, type: drawn, host: type, swiping, level, parties, party, dorling, shaded, showNames, geometry, results, names, previous, comparison, population, merged }
    // draw once out of sight to learn the size of the legend, then fit the map around it. The
    // shaded legend is the larger one: measuring it keeps the map in place when the shading is switched on or off
    // The legend depends on the results, not on the shapes: of 8,000 municipalities, the draft only needs those which
    // set the size of the symbols (the largest) and those without results (the no-data entry). A quarter as much to draw.
    let draftGeometry = geometry
    if (level === 'municipalities' && !ANALYSIS[drawn] && !window.fullDraft) {
        const votes = (f) => results.get(f.id)?.valid || 0
        const largest = [...geometry.regions].sort((a, b) => votes(b) - votes(a)).slice(0, 300)
        const missing = geometry.regions.filter((f) => !results.has(f.id)).slice(0, 5)
        // and one won by each party, for legends listing the winners present
        const winners = [...d3.group(geometry.regions.filter((f) => results.has(f.id)), (f) => results.get(f.id).winner).values()].map((g) => g[0])
        draftGeometry = { ...geometry, regions: [...new Set([...largest, ...missing, ...winners])] }
    }
    await fontsReady
    const obstacles = await measureObstacles({ ...view, geometry: draftGeometry, shaded: !!MAPS[type].shadable })
    view.geometry = build(level, obstacles)
    // names are drawn even when switched off, so that switching them on needs no redrawing
    // the cartograms of analysis.js write their own region names
    const cities = !regionNames
        ? cityLabels(view.geometry.project, dorling)
        : dorling
          ? regionSymbolLabels(view.geometry.regions, level)
          : null
    // the land of a map of symbols or dots over 8,000 municipalities, as a few shapes to show while the map moves
    const underlay = level === 'municipalities' && (MAPS[drawn].symbols || ['dots', 'swing'].includes(drawn)) ? build('provinces', obstacles).regions : null
    const seatDots = seated ? seatOverlay(build('provinces', obstacles).regions, countryRows, parties) : null
    // swiped, the seats of the election before are shown left of the divider, with its colours
    const seatDotsBefore = seated && swiping && earlierRows && previousMeta ? seatOverlay(build('provinces', obstacles).regions, earlierRows, previousMeta.parties) : null
    draw({ ...view, cities, obstacles, underlay, seatDots, seatDotsBefore })
    showLoading(false)

    // takes the map to a place (from the search, or the table below the map) and shows its results
    const findPlace = async (place) => {
        if (!window.electionMap) return false
        const regions = view.geometry.regions.map((f) => f.id)
        let codes = codesAt(place, level, regions)
        // a municipality drawn within the one it came from
        codes = codes.map((code) => (merged.includes(code) ? SPLITS[code] : code))
        const areas = codes.length
        // each area has a square in every panel
        if (type === 'multiples') codes = codes.flatMap((code) => meta.parties.map((p) => `${code}-${p.id}`))
        // the seat cartogram is made of cells, several to a region
        if (type === 'seats' || type === 'tileseats') codes = codes.flatMap((code) => Array.from({ length: d3.sum(Object.values(results.get(code)?.seats || {})) }, (_, i) => `${code}-${i}`))
        // on arriving, the results of the place itself: its area's, or for a wider place its own official totals
        const there = await window.electionMap.zoomToRegion(codes, { fill: codes.length > 1 ? 0.6 : level === 'municipalities' ? 0.12 : 0.4, tooltip: areas === 1 })
        if ((there && areas > 1 && place.kind !== 'municipalities') || (!there && type === 'dots')) showPlace(place, election, meta, parties)
        return there
    }
    setupSearch(places, findPlace)

    // the national result, below the map
    const totals = async (m, year) => ({ election: year, meta: m, rows: await fetchCsv(`../data/results/${year}/provinces.csv?v=${encodeURIComponent(m.generated)}`) })
    if (meta.levels.includes('provinces')) {
        const [now, before] = await Promise.all([totals(meta, election), previousMeta?.levels.includes('provinces') ? totals(previousMeta, previousElection) : null])
        drawSummary(document.getElementById('summary'), now, before, previousMeta ? (await fetchJson('../config/comparison.json')).groups : [])
        // and place by place: the communities on a map of communities, else the provinces
        const kind = level === 'ccaa' && meta.levels.includes('ccaa') ? 'ccaa' : 'provinces'
        const rows = kind === 'provinces' ? now.rows : await fetchCsv(`../data/results/${election}/ccaa.csv?v=${encodeURIComponent(meta.generated)}`)
        const nameOf = (code) => places.find((p) => p.kind === kind && p.code === code)?.name || code
        // (a new element: the table listens for clicks on it)
        const table = document.getElementById('table')
        table.replaceWith(table.cloneNode(false))
        drawTable(document.getElementById('table'), { meta, rows }, kind, (code, name) => findPlace({ kind, code, name }), nameOf)
    }
}

/**
 * The height of a phone's map which reaches the bottom of the screen, leaving the source below it: never less than the
 * usual height, nor so tall that the country is lost in the sea above and below it.
 */
function heightToFill() {
    // as with the options folded away: the map keeps its height when they are opened or closed
    const nav = document.querySelector('nav')
    const open = nav.classList.contains('open')
    nav.classList.remove('open')
    const top = document.getElementById('map-container').getBoundingClientRect().top + scrollY
    nav.classList.toggle('open', open)
    // the titles (of a line or two each) and two lines of key, which are part of the picture above the map
    const above = 150
    const room = Math.floor(innerHeight - top - above - 4)
    return Math.max(BASE_HEIGHT, Math.min(room, Math.round(WIDTH * 1.7)))
}

/**
 * A dot for every seat, in the colour of the party which won it, in a block at the middle of its province. Blocks which
 * would lie on one another are moved a little apart.
 */
function seatOverlay(provinces, rows, parties) {
    const path = d3.geoPath()
    const step = narrow ? Math.max(3.2, (7.4 * WIDTH) / 800) : 7.4
    const blocks = provinces.flatMap((province) => {
        const row = rows.find((r) => r.code === province.id)
        // (the parties in the order of their seats there)
        const seats = parties
            .map((p) => ({ color: p.color, n: +row?.[`seats_${p.id}`] || 0 }))
            .sort((a, b) => b.n - a.n)
            .flatMap((p) => Array(p.n).fill(p.color))
        if (!seats.length) return []
        const [x, y] = path.centroid(largestPart(province))
        const columns = Math.ceil(Math.sqrt(seats.length * 1.3))
        return [{ id: province.id, seats, columns, rows: Math.ceil(seats.length / columns), x, y, at: [x, y] }]
    })
    const apart = d3
        .forceSimulation(blocks)
        .force('x', d3.forceX((b) => b.at[0]).strength(0.25))
        .force('y', d3.forceY((b) => b.at[1]).strength(0.25))
        .force('collide', d3.forceCollide((b) => (step * Math.hypot(b.columns, b.rows)) / 2).iterations(3))
        .stop()
    apart.tick(120)
    // a white plate under each block: a party's dots would be lost on a province of its own colour
    const plates = blocks.map((block) => {
        const [w, h] = [(block.columns * step) / 2 + 1.5, (block.rows * step) / 2 + 1.5]
        const [x, y] = [block.x, block.y]
        return { type: 'Feature', properties: { id: `${block.id}-plate`, color: '#ffffff' }, geometry: { type: 'Polygon', coordinates: [[[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h], [x - w, y - h]]] } }
    })
    const dots = blocks.flatMap((block) =>
        block.seats.map((color, i) => {
            const row = Math.floor(i / block.columns)
            const cx = block.x + ((i % block.columns) - (block.columns - 1) / 2) * step
            const cy = block.y + (row - (block.rows - 1) / 2) * step
            const ring = d3.range(0, 361, 30).map((a) => [cx + 0.43 * step * Math.cos((a * Math.PI) / 180), cy + 0.43 * step * Math.sin((a * Math.PI) / 180)])
            return { type: 'Feature', properties: { id: `${block.id}-seat-${i}`, color }, geometry: { type: 'Polygon', coordinates: [ring] } }
        })
    )
    return [...plates, ...dots]
}

/** Where the zoom buttons go on a phone: at the right, above the boxes of the cities. */
const zoomButtonsAt = () => [WIDTH - 46, insetFrames(HEIGHT, WIDTH)[2].y - 128]

/** The rectangles of the legend and of the Canary Islands box, with some room around them. */
async function measureObstacles(view) {
    const draft = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    draft.id = 'draft'
    draft.setAttribute('style', 'position: absolute; left: -20000px; top: 0')
    document.body.appendChild(draft)
    await new Promise((resolve) => draw({ ...view, draft: resolve }))
    const origin = draft.getBoundingClientRect()
    const scale = origin.width / WIDTH || 1
    // symbols reach beyond the land they stand on
    const room = MAPS[view.type].symbols ? (view.dorling ? 28 : 18) : 8
    // (a legend which is a key above the map, as on phones, has no box on it)
    // (the legend first: the cartograms start to its right. The source is below the picture, in nobody's way)
    const boxes = [...draft.querySelectorAll('#em-legend-background')].filter((element) => element.getBoundingClientRect().width)
    const rectangles = boxes.map((element) => {
        const r = element.getBoundingClientRect()
        return {
            x0: (r.left - origin.left) / scale - room,
            y0: (r.top - origin.top) / scale - room,
            x1: (r.right - origin.left) / scale + room,
            y1: (r.bottom - origin.top) / scale + room,
        }
    })
    for (const inset of insetFrames(HEIGHT, WIDTH)) {
        rectangles.push({ x0: inset.x - room, y0: inset.y - room, x1: inset.x + inset.width + room, y1: inset.y + inset.height + room })
    }
    // on a phone the zoom buttons stand on the map too
    if (narrow) {
        const [x, y] = zoomButtonsAt()
        rectangles.push({ x0: x - 4, y0: y - 4, x1: WIDTH, y1: y + 124 })
    }
    draft.closest('.em-map-wrapper')?.remove()
    draft.remove()
    // the draft map made its own tooltip, outside the svg
    document.getElementById('em-tooltip-draft')?.remove()
    freshMap()
    return rectangles
}

function readResults(rows, parties, names) {
    const results = new Map()
    for (const row of rows) {
        const record = {
            code: row.code,
            blank: +row.blank || 0,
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
    return results
}

/** The results of a province or community found on a map of smaller areas, from its own file, shown as a tooltip. */
async function showPlace(place, election, meta, parties) {
    if (!meta.levels.includes(place.kind)) return
    const rows = await fetchCsv(`../data/results/${election}/${place.kind}.csv?v=${encodeURIComponent(meta.generated)}`)
    const record = readResults(rows, parties, new Map([[place.code, place.name]])).get(place.code)
    if (!record) return
    const box = document.getElementById('map').getBoundingClientRect()
    const at = { pageX: box.left + box.width / 2 + scrollX, pageY: Math.max(box.top, 0) + 80 + scrollY }
    window.electionMap._tooltip.mouseover(
        `<div class="em-tooltip-bar">${escapeHtml(place.name)}</div><div class="em-tooltip-text">${resultsTable(record, parties)}</div>`,
        at
    )
}

/** Counts the figures of one region as part of another's: for comparing with an election which had them as one. */
function addInto(results, from, to) {
    const part = results.get(from)
    const whole = results.get(to)
    if (!part || !whole) return
    for (const key of ['census', 'voters', 'valid', 'blank']) whole[key] += part[key]
    for (const id in part.votes) whole.votes[id] = (whole.votes[id] || 0) + part.votes[id]
    results.delete(from)
}

function setupControls({ elections, election, available, type, level, levels, parties, party, dorling, shaded }) {
    const fill = (id, entries, value) => {
        const select = document.getElementById(`select-${id}`)
        select.replaceChildren(...entries.map(([v, label]) => new Option(label, v, false, v === value)))
        select.onchange = () => {
            params.set(id, select.value)
            // each map type has its own natural level and options
            if (id === 'map') ['level', 'dorling', 'measure', 'names', 'shade', 'compare', 'how', 'swipe', 'joined', 'weight', 'versus', 'seats'].forEach((p) => params.delete(p))
            navigate()
        }
    }
    fill('election', elections.map((e) => [e, e]), election)
    fill('map', available.map(([id, m]) => [id, m.label]), type)
    // (the list of a phone keeps every map, those which share an entry elsewhere under its name)
    const mapSelect = document.getElementById('select-map')
    for (const group of GROUPS) {
        const options = [...mapSelect.querySelectorAll('option')].filter((o) => group.maps.includes(o.value))
        if (options.length < 2) continue
        const box = document.createElement('optgroup')
        box.label = group.label
        options[0].before(box)
        box.append(...options)
    }
    mapSelect.value = type
    shownMaps = available
    const group = groupOf(type)
    const variants = group ? group.maps.map((id, i) => [id, group.options[i]]).filter(([id]) => available.some(([a]) => a === id)) : []
    document.getElementById('variant-control').hidden = variants.length < 2
    const variant = document.getElementById('select-variant')
    variant.replaceChildren(...variants.map(([v, label]) => new Option(label, v, false, v === type)))
    // another way of showing the same: the level and the names stay as they are
    variant.onchange = () => {
        // (a way of showing the same may not offer the level: main() then takes its own)
        params.set('level', level)
        params.set('map', variant.value)
        ;['measure', 'shade', 'compare', 'how', 'swipe', 'joined', 'weight', 'versus', 'seats'].forEach((p) => params.delete(p))
        navigate()
    }
    fill('level', levels.map((l) => [l, LEVELS[l]]), level)
    fill('party', parties.map((p) => [p.id, p.label]), party.id)
    document.getElementById('party-control').hidden = type !== 'share'

    const checkbox = (id, checked, visible) => {
        const input = document.getElementById(id)
        input.checked = checked
        document.getElementById(`${id}-control`).hidden = !visible
        input.onchange = () => {
            params.set(id, input.checked ? '1' : '0')
            navigate()
        }
    }
    checkbox('dorling', dorling, MAPS[type].symbols && type !== 'dorling')
    checkbox('joined', params.get('joined') !== '0', type === 'contiguous')
    checkbox('shade', shaded, !!MAPS[type].shadable)
    // (the swing arrows are a way of comparing: main() has said which way is shown)
    checkbox('weight', params.get('weight') !== '0', params.get('compare') === '1' && params.get('how') === 'swing' && ['share', 'turnout'].includes(type))
    // shading only changes colours: draw() offers to apply it to the map already there
    document.getElementById('shade').onchange = ({ target }) => {
        params.set('shade', target.checked ? '1' : '0')
        if (!reshade) return navigate()
        history.replaceState(null, '', `?${params}`)
        reshade(target.checked)
    }
}

/** Whether a map is shaded now: as asked, and else only the map of winners. */
function isShaded(type) {
    return !!MAPS[type].shadable && (params.has('shade') ? params.get('shade') === '1' : type === 'winner')
}

// on a phone the bar has one way to pass the map on, sharing: downloading its picture is among the options
if (narrow) {
    const button = document.getElementById('export')
    button.className = 'below'
    button.querySelector('span').textContent = t('Download map image', 'Descargar imagen del mapa')
    document.getElementById('map-container').after(button)
} else {
    // on a wide screen it sits on the map it saves, in the corner, not among the tools of the page
    const button = document.getElementById('export')
    button.className = 'on-map'
    document.getElementById('map-container').append(button)
}

// the maps offered for the election shown
let shownMaps = []

// set once a map which can be shaded has been built: (on) => void
let reshade

function tooltipFunction(results, resultsOf) {
    return (region) => {
        const r = results.get(region.properties.id)
        const title = `<div class="em-tooltip-bar">${escapeHtml(r?.name || region.properties.na)}</div>`
        return title + `<div class="em-tooltip-text">${r ? resultsOf(r) : t('No data', 'Sin datos')}</div>`
    }
}

function draw({ underlay, seatDots, seatDotsBefore, versus, national, population, merged, meta, type, host, swiping, level, parties, party, dorling, shaded, showNames, cities, geometry, results, names, previous, comparison, obstacles, draft }) {
    const municipal = level === 'municipalities'
    const symbols = MAPS[type].symbols
    const codes = parties.map((p) => p.id)
    const colors = Object.fromEntries(parties.map((p) => [p.id, p.color]))
    const labels = Object.fromEntries(parties.map((p) => [p.id, p.label]))

    // every legend lists the major parties first: by their votes in the whole country, then the others and ties
    const votes = Object.fromEntries(codes.map((id) => [id, d3.sum([...results.values()], (r) => r.votes[id] || 0)]))
    const rank = (id) => (id === 'tie' ? 2 : id === 'other' ? 1 : 0)
    const byVotes = (ids) => [...ids].sort((a, b) => rank(a) - rank(b) || (votes[b] || 0) - (votes[a] || 0))
    const inKeyOrder = (object) => Object.fromEntries(byVotes(codes).map((id) => [id, object[id]]))
    // the parties which won somewhere
    const won = new Set([...results.values()].map((r) => r.winner))
    const winners = byVotes([...codes, 'tie'].filter((id) => won.has(id)))
    // A legend lists what can be seen on the map: one mark large enough to be told apart, or small ones which add up,
    // like the villages of a region. A party which wins only a village or two, say, has dots there too small to notice
    // (their colour is still the true one, and the tooltip and a closer look name it).
    const ENOUGH = 80 // square pixels of small marks
    const path = d3.geoPath()
    const featureOf = new Map(geometry.regions.map((f) => [f.id, f]))
    // the radius of a symbol, as eurostat-map sizes them: by area, between the smallest and the largest
    const radiusIn = (amounts, [smallest, largest]) => d3.scaleSqrt().domain(d3.extent(amounts)).range([smallest, largest])
    /** The ids of the winners with an area of at least a few pixels, or with a circle wide enough. */
    const visibleWinners = (features = featureOf, circles) => {
        const radius = circles && radiusIn([...results.values()].map((r) => r.valid), circles)
        const seen = new Set()
        const together = new Map()
        for (const r of results.values()) {
            const feature = features.get(r.code)
            const size = circles ? Math.PI * radius(r.valid) ** 2 : feature ? path.area(feature) : 0
            if (circles ? radius(r.valid) >= 2.5 : size >= 6) seen.add(r.winner)
            together.set(r.winner, (together.get(r.winner) || 0) + size)
        }
        for (const [id, size] of together) if (size >= ENOUGH) seen.add(id)
        return seen
    }
    /** The parties of which a stripe or a slice at least about a pixel wide is drawn somewhere. */
    const visibleShares = (kind, sizes, single = 0) => {
        const total = (r) => d3.sum(codes, (id) => r.votes[id] || 0)
        const radius = sizes && radiusIn([...results.values()].map(total), sizes)
        const seen = new Set()
        const together = new Map()
        for (const r of results.values()) {
            const all = total(r)
            if (!all) continue
            const size = radius?.(all)
            // a circle too small to be divided is one disc, of the largest share
            const largest = size < single ? d3.greatest(codes, (id) => r.votes[id] || 0) : null
            for (const id of codes) {
                const share = (r.votes[id] || 0) / all
                if (largest !== null) {
                    if (id === largest) together.set(id, (together.get(id) || 0) + Math.PI * size ** 2)
                    if (id === largest && size >= 2.5) seen.add(id)
                } else if (kind === 'areas' ? share >= 0.03 : kind === 'pie' ? share * 2 * Math.PI * size >= 3 && size >= 3 : share * 2 * size >= 1.5) seen.add(id)
            }
        }
        for (const [id, size] of together) if (size >= ENOUGH) seen.add(id)
        return seen
    }

    // region values: { id: value }, ':' where a region has no result
    const values = (fn) => Object.fromEntries(geometry.regions.map((f) => [f.id, results.has(f.id) ? fn(results.get(f.id)) : ':']))

    // borders are white between coloured areas, and dark where the areas are the pale backdrop of symbols
    let filled = ['winner', 'share', 'turnout', 'stripes', 'change', 'blend', 'faded', 'nobody'].includes(type) ? ' on-fill' : ''
    if (type === 'flipped') filled = ' on-pale'
    // on the map of one party, white borders for the large parties, whose colours cover the country; dark grey for the
    // rest, whose maps are mostly white
    if (type === 'share') filled = WHITE_BORDERS.includes(party.id) ? ' on-fill on-party' : ' on-pale'
    const layers = [
        // first, so that the Canary Islands are drawn on top of their box
        { id: 'inset-box', class: 'inset-box', features: geometry.frame },
        ...(underlay ? [{ id: 'land-still', class: 'land-still', features: underlay }] : []),
        {
            id: 'regions',
            // under symbols the areas are only a backdrop
            class: symbols ? 'regions backdrop' : municipal ? 'regions municipalities' : 'regions',
            statisticalRegions: true,
            features: geometry.regions,
        },
        { id: 'thin-borders', class: `borders thin${filled}`, features: geometry.thinBorders },
        { id: 'borders', class: `borders${filled}`, features: geometry.borders },
        { id: 'coast', class: 'borders coast', features: geometry.coast },
    ]
    if (seatDotsBefore) layers.push({ id: 'seat-overlay-before', class: 'seat-overlay seat-overlay-before', features: seatDotsBefore, onEach: (dots) => dots.style('fill', (d) => d.properties.color) })
    if (seatDots) layers.push({ id: 'seat-overlay', class: 'seat-overlay', features: seatDots, onEach: (dots) => dots.style('fill', (d) => d.properties.color) })
    // Dorling cartograms move the symbols away from their regions: drop the internal borders that would compete
    // maps of the country's true shape cast a soft shadow, which lifts it off the page (the boxes have their own)
    const geographic = !NOT_GEOGRAPHIC.includes(type) && !draft
    if (geographic) layers.unshift({ id: 'land-shadow', class: 'land-shadow', features: geometry.land, coastalMargin: true })
    const shown = dorling ? layers.filter((l) => l.id !== 'borders' && l.id !== 'thin-borders') : layers

    const status =
        meta.status === 'provisional'
            ? `${t('Provisional results', 'Resultados provisionales')} (${new Date(meta.asOf || meta.generated).toLocaleString(LOCALE, { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid' })}). `
            : ''
    const mapTypes = { winner: 'categorical', share: 'choropleth', turnout: 'choropleth', striped: 'pie', pie: 'pie', dorling: 'ps', stripes: 'stripe' }
    const sizes = (dorling ? DORLING_SIZES : SIZES)[level].map((size) => size * SYMBOL_SCALE)
    // legend: in the left column, high enough for a long one to end above the Canary Islands box
    // on a phone it is a key above the map, with small swatches to take little height
    const legend = { x: 10, y: 75, boxOpacity: 0.9, noDataShapeWidth: 14, noDataShapeHeight: 11, noDataPadding: 3, noData: geometry.regions.some((f) => !results.has(f.id)), ...(narrow ? { shapeWidth: 14, shapeHeight: 14, shapePadding: 3, colorLegend: { shapeWidth: 14, shapeHeight: 14 } } : {}) }

    // everything written on the map, starting with the titles of the boxes, where the legend has its title (a label
    // is raised by 7px)
    const mapLabels = insetFrames(HEIGHT, WIDTH).map((frame, i) => ({
        text: t(...INSETS[i].name),
        x: frame.x + (i ? 6 : 7),
        y: frame.y + 21,
        class: 'city-title',
    }))

    // the further views of analysis.js bring their own geometry layers and settings
    let view
    let measure
    let measureId
    if (ANALYSIS[type]) {
        // cell cartograms keep to the right of the legend (the first obstacle)
        const left = narrow ? 0 : obstacles ? obstacles[0].x1 : 315
        const context = { swiping, population, merged, shaded, joined: params.get('joined') !== '0', weighted: params.get('weight') !== '0', signal: viewing.signal, byVotes, inKeyOrder, visibleWinners, visibleShares, resultsOf: (record, options) => resultsOf(record, options), obstacles, mapLabels, parties, results, previous, comparison, geometry, names, values, legend, level, dorling, width: WIDTH, height: HEIGHT, left, scale: SCALE, sizeLegend: { titlePadding: 22, values: sizeLegendValues(results), ...(LANG !== 'en' ? { labelFormatter: compactNumber } : {}) } }
        context.backgroundLayers = () => layers
        context.symbolLayers = () => layers.map((l) => (l.id === 'regions' ? { ...l, class: 'regions backdrop' } : l))
        if (comparison && ['change', 'swing'].includes(type)) {
            const measures = (type === 'swing' ? swingMeasures : changeMeasures)(context)
            // turnout; a swing between two sides; or the party chosen, with those it is compared as
            const wanted = host === 'turnout' ? (m) => m.id === 'turnout' : (m) => m.id === params.get('measure') && !m.parties
            context.measure = measures.find(wanted) || measures.find((m) => m.parties?.includes(party.id)) || measures.find((m) => m.parties?.includes('pp'))
            measure = context.measure
            measureId = measure.id
        }
        view = ANALYSIS[type](context)
        // a view without the boxes of the islands and cities has no titles for them
        if (view.noBoxes) mapLabels.length = 0
    }

    const byLevel = `${t('by', 'por')} ${LANG === 'de' ? LEVELS[level] : LEVELS[level].toLowerCase()}`
    const subtitle = (shading) =>
        (versus
            ? `${t('PSOE (left) and PP (right): share of valid votes', 'PSOE (izquierda) y PP (derecha): porcentaje de votos válidos')}, ${byLevel}`
            : `${MAPS[type].label}${type === 'share' ? `: ${party.label}` : ''}, ${byLevel}`) +
        (shading ? t(', shaded by vote share', ', sombreado según el porcentaje de voto') : '') +
        (seatDots ? t(', with a dot for each seat', ', con un punto por escaño') : '')
    // the title gives the message; what is shown, and of which election, go under it
    const electionName = t(meta.title, meta.titleEs || meta.title)
    const dated = (text) => `${text} · ${electionName}`
    // a place's results, beside those of the earlier election
    // the rows of the table which the map shows are in bold: where the reader's eyes are
    const shownIn = (record) => {
        if (type === 'share') return [party.id]
        if (['nobody', 'nobodysize'].includes(type)) return ['blank']
        if (versus || ['mushroom', 'swingometer'].includes(type)) return ['pp', 'psoe']
        if (type === 'swingblocs') return [...BLOCS.left, ...BLOCS.right]
        if (['winner', 'faded', 'dorling'].includes(type)) return [record.winner]
        return []
    }
    const resultsOf = (record, options) =>
        resultsTable(
            record,
            parties,
            previous?.results.has(record.code) ? { election: previous.election, record: previous.results.get(record.code), groups: comparison.groups } : undefined,
            { bold: shownIn(record), boldTurnout: type === 'turnout', ...options }
        )
    // the colour a region had at the election before, for the swipe comparison
    const NO_DATA = '#adadad'
    let earlierColour
    // settings of the winner maps which depend on the shading
    let applyShading
    let visibleSharesNow = false
    /** The settings of striped circles or pie charts, and the parties their legend lists. */
    const compositionOf = (kind) => {
        const striped = kind === 'striped'
        const shown = visibleShares(striped ? 'stripes' : 'pie', sizes, striped && municipal ? (narrow ? 3.5 : 2) : 0)
        const settings = {
                type: striped ? 'stripedCircle' : 'pie',
                order: codes,
                minSize: sizes[0],
                maxSize: sizes[1],
                strokeFill: '#333333',
                strokeWidth: striped && !municipal ? 0.5 : 0,
                // stripes on a circle under 2 px wide cannot be told apart: one disc of the largest share instead, which
                // divides the number of shapes to draw by about four
                // (phones draw no circle under 3 px: there the line is a little higher)
                stripedCircleMinRadius: municipal ? (narrow ? 3.5 : 2) : 0,
                // a ring rather than an outline: restyling one of 8,000 symbols means redrawing them all
                hoverOutline: false,
                hoverRing: true,
            }
        return { settings, listed: byVotes(codes).filter((id) => shown.has(id)) }
    }
    // geographic maps, with the names of cities on them: not cartograms, whose places are moved
    const placed = !draft && !dorling && !['seats', 'tiles', 'tileseats', 'multiples', 'contiguous'].includes(type)
    const map = eurostatmap
        .map(view ? view.mapType : mapTypes[type])
        .svgId(draft ? 'draft' : 'map')
        .width(WIDTH)
        .height(HEIGHT)
        .title(headline({ ...national, type: seatDots ? 'seats' : type, versus, measure, level, parties, party, groups: comparison?.groups, results, previous, swiping }))
        .subtitle(dated(view ? view.subtitle : subtitle(shaded)))
        // (the subtitle close under the title, as one line of text)
        .subtitleGap(-2)
        .footnote(
            // IGN asks for its licence to be named: the full wording is in data/geometry/LICENSE.md
            // a line to each part on a phone, where one line would be cut off
            `${view?.footnote ? `${view.footnote}<br>` : ''}${status}${narrow && status ? '<br>' : ''}${t('Source', 'Fuente')}: ${sourceLink(meta.source)}, ${link('https://www.ign.es', 'IGN')} ` +
                `${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}.${narrow ? '<br>' : ' '}` +
                `${t('Map', 'Mapa')}: ${link('https://bsky.app/profile/joewdavies.bsky.social', '@joewdavies')}.`
        )
        // below the map, in a footer of its own, where it covers nothing
        .footer(true)
        // the footnote is complete as it is: no disclaimer on hovering it, and no second source link
        .footnoteTooltipText(false)
        .showSourceLink(false)
        .geometries(view ? view.layers : shown)
        .projectionFunction(d3.geoIdentity())
        .zoomExtent([1, 25])
        .drawCoastalMargin(geographic)
        .coastalMarginSettings({ standardDeviation: 5, strokeWidth: 4, color: '#5a4c36', opacity: 0.28 })
        // phones have no zoom buttons: this is the way back from a zoom
        .zoomButtonsReset(t('Show whole map', 'Ver todo el mapa'))
        // the touch layout whatever the width: legends below the map, a finger scrolls the page
        .layout(narrow ? 'compact' : 'desktop')
        // on a phone the legend is a key above the map
        .legendCompactPosition(document.documentElement.classList.contains('key-above') ? 'above' : 'below')
        // two lines of the key, so that the map is in sight at once: the rest on asking
        .legendCompactLines(sideways ? 1 : 2)
        .legendCompactText({ more: t('+{n} more', '+{n} más'), less: t('Show less', 'Ver menos') })
        .transitionDuration(0)
        // black is no party's colour. Behind symbols the land only needs a quiet highlight.
        .hoverColor(view?.hoverColor ?? (symbols || dorling || view?.mapType === 'ps' || view?.mapType === 'pie' ? '#cfcfcf' : '#000000'))

    map.noDataText(t('Data unavailable', 'Datos no disponibles'))
    const sizeLegend = { titlePadding: 22, values: sizeLegendValues(results) }
    if (LANG !== 'en') sizeLegend.labelFormatter = compactNumber

    if (view) {
        view.setup(map)
        if (view.earlierColour) earlierColour = view.earlierColour
        applyShading = view.shading?.(map)
    } else if (type === 'winner') {
        map.classToFillStyle({ ...colors, tie: '#6b4f2a' }).classToText({ ...labels, tie: t('Tie', 'Empate') })
        map.statData().setData(values((r) => r.winner))
        map.statData('shade').setData(values((r) => r.winnerShare))
        applyShading = (on) => map.categoryShading(on ? { thresholds: SHARE_THRESHOLDS, compact: true, title: t('% of valid votes', '% de votos válidos') } : false)
        applyShading(shaded)
        // the winner before, in the colours of today: a party which has joined another takes its colour
        earlierColour = (r) => {
            if (!r) return NO_DATA
            const group = comparison?.groups.find((g) => g.parties.includes(r.winner))
            const id = colors[r.winner] ? r.winner : group?.parties.find((p) => colors[p])
            const colour = r.winner === 'tie' ? '#6b4f2a' : colors[id] || NO_DATA
            return isShaded(type) ? eurostatmap.shadeColor({ thresholds: SHARE_THRESHOLDS }, colour, eurostatmap.shadeClass(r.winnerShare, SHARE_THRESHOLDS) ?? 0) : colour
        }
        const shownWinners = visibleWinners()
        map.legend({ ...legend, title: t('Winner', 'Ganador'), order: winners.filter((id) => shownWinners.has(id)) })
    } else if (type === 'share') {
        const value = (r) => (100 * r.votes[party.id]) / r.valid
        const colours = supportColours(party.color)
        const colourOf = d3.scaleThreshold(SUPPORT_THRESHOLDS, colours)
        // the election before, in the same classes. A party which stood in another's company is counted with it
        const group = comparison?.groups.find((g) => g.parties.includes(party.id))
        earlierColour = (r) => {
            if (!r) return NO_DATA
            // with those of its group which stand within its lists now, as UPN did with the PP
            const joined = (group?.parties || []).filter((id) => !codes.includes(id))
            const votes = r.votes[party.id] ? r.votes[party.id] + d3.sum(joined, (id) => r.votes[id] || 0) : d3.sum(group?.parties || [], (id) => r.votes[id] || 0)
            return colourOf((100 * votes) / r.valid)
        }
        map.classificationMethod('threshold').thresholds(SUPPORT_THRESHOLDS).colors(colours)
        map.statData().setData(values(value))
        // (each box with its range, the highest at the top: the classes are not equally wide)
        const other = versus && parties.find((p) => p.id === 'psoe')
        // beside its colours, those of the PSOE, which show left of the divider
        if (other) earlierColour = (r) => (r ? d3.scaleThreshold(SUPPORT_THRESHOLDS, supportColours(other.color))((100 * r.votes.psoe) / r.valid) : NO_DATA)
        map.legend({ ...legend, title: other ? t('% of votes: PSOE | PP', '% de votos: PSOE | PP') : t('% of valid votes', '% de votos válidos'), labelType: 'ranges', labels: supportLabels().reverse(), ...(other ? { compareColors: supportColours(other.color) } : {}) })
    } else if (type === 'turnout') {
        const value = (r) => (r.census ? (100 * r.voters) / r.census : ':')
        // a continuous scale with the same ends from one election to the next. Values beyond an end take its colour
        const all = [...results.values()].map(value).filter((v) => v !== ':')
        const [low, step, count] = [60, 10, 3]
        const high = low + count * step
        const ticks = d3.range(count + 1).map((i) => low + i * step)
        const tickLabels = ticks.map((v, i) => `${i === 0 && d3.min(all) < low ? '≤' : i === count && d3.max(all) > high ? '≥' : ''}${formatNumber(v)}%`)
        // the palest keeps a tint, to stand out from the page
        const ramp = d3.piecewise(d3.interpolateLab, [d3.interpolateLab('#ffffff', '#807dba')(0.07), '#807dba', '#3f007d'])
        const colourOf = d3.scaleSequential([low, high], ramp).clamp(true)
        // the election before, on the same scale
        earlierColour = (r) => (r?.census ? colourOf(value(r)) : NO_DATA)
        map.colorSchemeType('continuous').colorFunction(colourOf)
        map.statData().setData(values(value))
        map.legend({ ...legend, title: t('Turnout (% of census)', 'Participación (% del censo)'), tickValues: ticks, tickLabels, highlightTolerance: 2, ...(LANG !== 'en' ? { labelFormatter: (v) => `${formatNumber(Math.round(v * 10) / 10)}%` } : {}), width: narrow ? 250 : 150, shapeHeight: narrow ? 12 : 16 })
    } else if (type === 'dorling') {
        // one circle per region, sized by all valid votes and coloured by the winner
        // without shading, each category has a single shade: its own colour
        const shownWinners = visibleWinners(undefined, sizes)
        applyShading = (on) => {
            map.categoryShading({
                thresholds: on ? SHARE_THRESHOLDS : [],
                compact: on,
                title: on ? t('% of valid votes', '% de votos válidos') : undefined,
                shades: on ? undefined : (color) => [color],
                ...(narrow && !on ? { swatchWidth: 14, swatchHeight: 14 } : {}),
                colors: { ...colors, tie: '#6b4f2a' },
                labels: { ...labels, tie: t('Tie', 'Empate') },
                order: winners.filter((id) => shownWinners.has(id)),
            })
            // a darker outline on the shaded map, so that the lightest circles stand out from the land
            map.psSettings({ stroke: on ? '#555555' : '#ffffff', strokeWidth: municipal ? 0.1 : on ? 0.6 : 1 })
        }
        map.statData('size').setData(values((r) => r.valid))
        map.statData('color').setData(values((r) => r.winner))
        map.statData('shade').setData(values((r) => r.winnerShare))
        map.psSettings({ minSize: sizes[0], maxSize: sizes[1], hoverRing: true })
        applyShading(shaded)
        map.legend({ ...legend, colorLegend: { ...legend.colorLegend, title: t('Winner', 'Ganador') }, sizeLegend: { ...sizeLegend, title: t('Valid votes', 'Votos válidos'), noData: false } })
    } else {
        // composition maps: one dataset per party, in left-to-right order
        for (const code of codes) map.statData(code).setData(values((r) => r.votes[code]))
        map.statCodes(codes).catColors(inKeyOrder(colors)).catLabels({ ...labels })
        if (type === 'stripes') {
            // one round of all the parties' stripes, narrow enough to repeat several times across an area, and as
            // narrow on screen when zoomed in
            const round = { municipalities: 6, provinces: 16, ccaa: 24 }[level]
            // (drawn by gradients, which pan and zoom far faster than patterns)
            map.stripeSettings({ width: narrow ? Math.max(4, round * 0.65) : round, fixedWidth: true, gradient: true })
            const shownShares = visibleShares('areas')
            map.legend({ ...legend, colorLegend: { ...legend.colorLegend, order: byVotes(codes).filter((id) => shownShares.has(id)), title: t('Share of votes', 'Reparto del voto'), noData: false } })
        } else {
            visibleSharesNow = true
            const { settings, listed } = compositionOf(type)
            map.compositionSettings(settings)
            map.legend({
                ...legend,
                colorLegend: { ...legend.colorLegend, order: listed, title: t('Party', 'Partido'), noData: false },
                sizeLegend: { ...sizeLegend, title: t('Votes for candidacies', 'Votos a candidaturas'), noDataText: t('No data', 'Sin datos') },
            })
        }
    }

    // on a phone the zoom buttons are on the map, over the sea at its right, above the boxes of the islands and cities
    // (there they go with the map when the page scrolls)
    if (narrow) map.zoomButtonsPosition(zoomButtonsAt())
    map.footnotePosition([10, 4])

    if (draft) {
        // at its full size: a draft which shrinks to fit its place has no size at all in some browsers, being nowhere
        map.responsive(false)
        // measuring only: the legend does not depend on where Dorling would move the symbols
        map.onBuild(() => setTimeout(draft))
        map.build()
        return
    }

    // a Dorling cartogram is arranged in the background, after the map is built
    let arranged = Promise.resolve()
    if (dorling) {
        arranged = new Promise((resolve) => {
            const onProgress = (progress) => progress >= 1 && resolve()
            // in a worker, so that the page stays responsive and shows how far the arrangement has got
            const progressText = (percent) => `${t('Arranging symbols', 'Colocando los símbolos')}… ${percent}%`
            map.dorling(true).dorlingSettings({ animate: false, padding: municipal ? 0 : 0.5, onProgress, progressText })
        })
    }

    // on geographic maps eurostat-map adds further places as the map is zoomed, from Eurostat's names of Spain
    if (placed) {
        map.placenames(true)
            .placenamesSource('../data/geometry/placenames.csv')
            .placenamesProjection(geometry.project)
            .placenamesFilter((places) => places.filter((p) => !CITIES.some(([name]) => name === p.name)))
            .placenamesMinZoom(1.8)
            .placenamesFontSize(narrow ? 10 : 12)
            .placenamesMarker(true)
    }

    // hidden where they would collide with each other or with the legend, and shown again on zooming in
    if (cities) mapLabels.push(...cities)
    // cell cartograms keep every name; elsewhere names which would collide are hidden until the reader zooms in
    map.labels({ labels: mapLabels, halos: true, backgroundFill: 'rgba(255, 255, 255, 0.92)', backgroundBorderRadius: 2, // (on a phone the seat cartogram has no room for every name)
        hideOverlapping: !['seats', 'tiles', 'tileseats', 'multiples'].includes(type) || (narrow && (type === 'seats' || (WIDTH < 360 && type.startsWith('tile')))) })
    map.tooltip().textFunction = view?.tooltip || tooltipFunction(results, resultsOf)
    const subject = () => (type === 'share' ? (versus ? 'psoe-vs-pp' : `share-${party.id}`) : [type, measureId].filter(Boolean).join('-'))
    const nameParts = () => [meta.election, subject(), level, dorling && type !== 'dorling' ? 'dorling' : '', isShaded(type) ? 'shaded' : '', type === 'swing' && params.get('weight') !== '0' ? 'width-by-votes' : '', cities && params.get('names') !== '0' ? 'names' : '']
    // filling thousands of municipalities under the symbols is what slows such a map: while it moves, the same land
    // is shown as its provinces
    if (underlay) {
        const moving = (on) => () => document.getElementById('map').classList.toggle('moving', on)
        addEventListener('estatmap:zoomed-map', moving(true), { signal: viewing.signal })
        addEventListener('estatmap:zoomend-map', moving(false), { signal: viewing.signal })
    }
    map.onBuild(() => {
        symbolShifts = view?.symbolShifts
        showMapNames(showNames)
        view?.built?.()
        if (versus || (swiping && previous && type !== 'nobodysize')) {
            map.swipeCompare({
                fill: (code) => earlierColour((versus ? results : previous.results).get(code)),
                labels: versus ? ['PSOE', 'PP'] : [previous.election, meta.election],
                label: t('Comparison divider', 'Divisor de comparación'),
                // the seats of each election on its own side
                leftLayers: seatDotsBefore ? ['.seat-overlay-before'] : [],
                rightLayers: seatDotsBefore ? ['.seat-overlay:not(.seat-overlay-before)'] : [],
            })
        }
        if (narrow) {
            setupPanelClose(map)
        }
        setupShare(t('Spain’s election results, in maps', 'Resultados electorales de España, en mapas'))
        setDocumentTitle(meta, view ? MAPS[type].label : `${MAPS[type].label}${type === 'share' ? `: ${party.label}` : ''}`)
        reshade =
            applyShading &&
            ((on) => {
                applyShading(on)
                map.restyle()
                if (swiping) return navigate()
                const heading = document.querySelector('#map .em-subtitle')
                if (heading) heading.textContent = dated(view ? view.subtitleFor(on) : subtitle(on))
            })
        arranged.then(() => {
            // the maps which share an entry in the column of maps are ways of seeing the same
            current = { project: geometry.project, geographic: !NOT_GEOGRAPHIC.includes(type), entry: groupOf(host)?.maps[0] || host }
            lookAgain(map)
            setupExport(map, nameParts)
            if (!SWAPPABLE.includes(type) || !visibleSharesNow) return
            shownChoices = choices()
            morph = (next) => {
                if (next === type) return true
                type = next
                const { settings, listed } = compositionOf(type)
                map.compositionSettings(settings)
                map.layers_.forEach((layer) => layer.legendObj_?.colorLegend && (layer.legendObj_.colorLegend.order = listed))
                map.restyle()
                const heading = document.querySelector('#map .em-subtitle')
                if (heading) heading.textContent = dated(subtitle(false))
                document.getElementById('select-map').value = type
                document.getElementById('select-variant').value = type
                drawViewList(shownMaps, type)
                setDocumentTitle(meta, MAPS[type].label)
                return true
            }
        })
    })
    map.build()
    window.electionMap = map // handy in the console
}

const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${escapeHtml(text)}</a>`

/** The source of the figures, linked when it is the Ministry of the Interior. */
function sourceLink(source) {
    if (!source.startsWith('Ministerio del Interior')) return escapeHtml(source)
    return link('https://infoelectoral.interior.gob.es', source)
}

// on phones all but the map choice and the search are folded away; the page is reloaded on each choice, so whether
// they were open is remembered for the visit
function setupOptions() {
    const button = document.getElementById('options')
    const nav = document.querySelector('nav')
    const show = (open) => {
        nav.classList.toggle('open', open)
        button.setAttribute('aria-expanded', String(open))
    }
    let remembered = false
    try {
        remembered = sessionStorage.getItem('options') === 'open'
    } catch {}
    show(remembered)
    button.onclick = () => {
        const open = !nav.classList.contains('open')
        show(open)
        try {
            sessionStorage.setItem('options', open ? 'open' : '')
        } catch {}
    }
}

/** The tab's title and the address search engines should list say which view this is. */
function setDocumentTitle(meta, view) {
    document.title = `${view} · ${t(meta.title, meta.titleEs || meta.title)}`
    const canonical = document.querySelector('link[rel="canonical"]')
    const address = new URL(canonical.dataset.base || (canonical.dataset.base = canonical.href))
    address.searchParams.set('lang', LANG)
    if (params.has('map')) address.searchParams.set('map', params.get('map'))
    canonical.href = address.href
}

function setupNamesControl(checked, label) {
    const input = document.getElementById('names')
    input.checked = checked
    document.getElementById('names-label').textContent = label
    document.getElementById('names-control').hidden = false
    input.onchange = () => {
        // no reload: only the names change
        params.set('names', input.checked ? '1' : '0')
        history.replaceState(null, '', `?${params}`)
        showMapNames(input.checked)
    }
}

// symbols placed below a name move to the middle when it is hidden: region code -> distance
let symbolShifts

/** Shows or hides the names of cities and regions, with their dots and halos. */
function showMapNames(show) {
    document.getElementById('map').classList.toggle('no-names', !show)
    const names = '.em-label-city, .em-label-halo-city, .em-label-marker-city, .em-label-cell, .em-label-halo-cell, .em-label-square'
    for (const element of document.querySelectorAll(`#map :is(${names})`)) {
        element.style.opacity = show ? '' : '0'
        // with the rectangle behind it, where it has one
        const behind = element.previousElementSibling
        if (behind?.classList.contains('em-label-background')) behind.style.display = show ? '' : 'none'
    }
    for (const [code, shift] of symbolShifts || []) {
        const symbol = document.querySelector(`#map [id="pie_${code}"] .piechart`)
        if (symbol) symbol.style.transform = show ? '' : `translate(0px, ${-shift}px)`
    }
}

function orderPartyChoice(parties, results, party) {
    const votes = new Map(parties.map((p) => [p.id, d3.sum([...results.values()], (r) => r.votes[p.id] || 0)]))
    const rank = (id) => (id === 'other' ? -1 : votes.get(id))
    const select = document.getElementById('select-party')
    select.append(...[...select.options].sort((a, b) => rank(b.value) - rank(a.value)))
    // (moving the options about loses the choice)
    select.value = party.id
}

/** Swing arrows can also show the movement between two sides: offered in the list of parties. */
function offerSwings(comparison) {
    const select = document.getElementById('select-party')
    const group = document.createElement('optgroup')
    group.label = t('Swings between two sides', 'Trasvases entre dos bandos')
    group.append(...comparison.swings.map((s) => new Option(t(s.label, s.labelEs || s.label), s.id)))
    select.append(group)
    if (comparison.swings.some((s) => s.id === params.get('measure'))) select.value = params.get('measure')
    select.onchange = () => {
        if (comparison.swings.some((s) => s.id === select.value)) params.set('measure', select.value)
        else {
            params.delete('measure')
            params.set('party', select.value)
        }
        navigate()
    }
}

/**
 * Addresses which name the maps of change (or swipe a party's map), as shared before they became ways of comparing the
 * maps of one party and of turnout, are rewritten to say the same in today's words.
 */
async function adoptAddress(meta, compared) {
    const map = params.get('map')
    if (['share', 'turnout'].includes(map) && params.get('swipe') === '1') {
        params.delete('swipe')
        params.set('compare', '1')
        params.set('how', 'swipe')
    } else if (compared && ['change', 'swing'].includes(map)) {
        const comparison = await fetchJson('../config/comparison.json')
        const measure = params.get('measure') || (map === 'swing' ? 'pp-psoe' : 'pp')
        params.set('map', measure === 'turnout' ? 'turnout' : 'share')
        params.set('compare', '1')
        params.set('how', map)
        if (!comparison.swings.some((s) => s.id === measure)) {
            params.delete('measure')
            // a group of parties is found by any of its members standing now
            const members = comparison.groups.find((g) => g.id === measure)?.parties || [measure]
            const party = members.find((id) => meta.parties.some((p) => p.id === id))
            if (party) params.set('party', party)
        } else {
            params.set('measure', measure)
            params.set('party', 'pp')
        }
    } else return
    history.replaceState(null, '', `?${params}`)
}

// the colour of the page, also behind exported pictures
const PAGE = getComputedStyle(document.body).backgroundColor

/** The button downloads the map as it is on screen (zoom included), at twice its size, for posting elsewhere. */
function setupExport(map, nameParts) {
    const button = document.getElementById('export')
    button.disabled = false
    button.onclick = async () => {
        button.disabled = true
        const filename = ['spain', ...nameParts()].filter(Boolean).join('-')
        let undo
        try {
            const times = narrow ? 3 : 2
            const options = { background: PAGE }
            if (narrow) {
                // signed where it is, for the library to write its shortened key in full; put back afterwards
                undo = signPicture(document.getElementById('map'))
                // as tall as the picture is: on a phone the legend adds to it below the map
                const [, , width, height] = document.getElementById('map').getAttribute('viewBox')?.split(/[ ,]+/).map(Number) || [0, 0, WIDTH, HEIGHT]
                await map.exportMapToPNG(times * width, times * height, filename, options)
            } else {
                // a copy of the map, out of sight, is rearranged and saved: the library keeps the one on the page
                // in its own layout
                const original = document.getElementById('map')
                const copy = original.cloneNode(true)
                copy.style.cssText = `width: ${original.getBoundingClientRect().width}px; max-width: none`
                // (what holds it is out of sight, not the copy, whose own place would be saved with it)
                const aside = document.createElement('div')
                aside.style.cssText = 'position: absolute; left: -20000px; top: 0'
                aside.appendChild(copy)
                original.parentNode.appendChild(aside)
                undo = () => aside.remove()
                signPicture(copy)
                const height = window.electionMap.height()
                await eurostatmap.exportSvgToPNG(copy, { ...options, width: times * WIDTH, height: times * height, filename })
            }
        } catch (error) {
            console.error(error)
            alert(`${t('The map could not be exported', 'No se pudo exportar el mapa')}: ${error.message}`)
        } finally {
            undo?.()
            button.disabled = false
        }
    }
}

/**
 * Signs a picture about to be downloaded, as the animations are signed: who made it in larger letters in the bottom
 * right corner, rather than at the end of the source. A wide picture has the source under the name, both within the
 * map's own height beside the boxes of the islands, with no strip below; on a phone's, whose source takes several
 * lines, the name takes the place of the last. Returns what undoes it, for a picture signed on the page.
 */
function signPicture(svg) {
    const footnote = svg.querySelector('.em-footnote')
    const author = footnote?.querySelector('a[href*="bsky.app"]')
    if (!author) return
    const before = footnote.cloneNode(true)
    const width = Number(svg.getAttribute('viewBox')?.split(/[ ,]+/)[2]) || WIDTH
    // 'Map: @joewdavies.' goes from the source: a line of its own on a phone, else its end
    const line = author.parentNode
    const lines = [...footnote.querySelectorAll('tspan')]
    let baseline = Number(footnote.getAttribute('y')) || 0
    // lines above the source (a note of its own): the tag of the author goes above them all
    let above = 0
    if (!narrow && lines.length > 1) {
        const box = footnote.getBBox()
        baseline = box.y + box.height - 3
        // (from the first line to the last, as the lines are set)
        above = lines.at(-1).getBBox().y - lines[0].getBBox().y
    }
    if (narrow) {
        const last = footnote.getBBox()
        baseline = last.y + last.height - 3
        line.textContent = ''
    } else {
        author.previousSibling.textContent = author.previousSibling.textContent.replace(/\.[^.]*$/, '.')
        author.nextSibling?.remove()
        author.remove()
        footnote.style.textAnchor = 'end'
        for (const element of [footnote, ...lines]) element.setAttribute('x', width - 10)
        // the footer comes up into the map, whose bottom right is empty, and the picture ends where the map does
        // (the source as far from the foot of the picture as from the name above it)
        const height = window.electionMap.height()
        footnote.closest('.em-footer')?.setAttribute('transform', `translate(0, ${height - 6 - baseline})`)
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
        svg.setAttribute('height', height)
    }
    const tag = document.createElementNS('http://www.w3.org/2000/svg', 'text')
    tag.textContent = '@joewdavies'
    tag.setAttribute('x', width - 10)
    // (on a wide picture the name stands over the address of the site, which stands over the source; on a phone's they
    // share a line, the address at the left)
    tag.setAttribute('y', narrow ? baseline : baseline - 47 - above)
    tag.style.cssText = `font: bold 19px ${FONT}; fill: #333333; text-anchor: end`
    footnote.after(tag)
    const site = document.createElementNS('http://www.w3.org/2000/svg', 'text')
    site.textContent = 'joewdavies.github.io/spanish-election-map'
    // (a phone's picture gets a line more at its foot for the address)
    const [viewBox, height] = [svg.getAttribute('viewBox'), svg.getAttribute('height')]
    if (narrow) {
        const [x, y, w, h] = viewBox.split(/[ ,]+/).map(Number)
        svg.setAttribute('viewBox', `${x} ${y} ${w} ${h + 22}`)
        if (height) svg.setAttribute('height', Number(height) + 22)
    }
    site.setAttribute('x', narrow ? width - 10 : width - 10)
    site.setAttribute('y', narrow ? baseline + 22 : baseline - 27 - above)
    site.style.cssText = `font: ${narrow ? 14 : 15}px ${FONT}; fill: #444444; text-anchor: end`
    tag.after(site)
    return () => {
        tag.remove()
        site.remove()
        if (narrow) {
            svg.setAttribute('viewBox', viewBox)
            if (height) svg.setAttribute('height', height)
            else svg.removeAttribute('height')
        }
        footnote.replaceWith(before)
    }
}

// the library words large numbers in English
const compactNumbers = new Intl.NumberFormat(LOCALE, { notation: 'compact', compactDisplay: 'long' })
const compactNumber = (v) => compactNumbers.format(v)

/** Two or three round numbers spanning the range of the symbol sizes. */
function sizeLegendValues(results) {
    const max = d3.max(results.values(), (r) => r.valid)
    const round = (v) => {
        const magnitude = 10 ** Math.floor(Math.log10(v))
        return Math.max(1, Math.floor(v / magnitude) * magnitude)
    }
    return [...new Set([round(max), round(max / 4), round(max / 16)])]
}

// once everything above is defined
render()
