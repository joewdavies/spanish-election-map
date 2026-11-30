// A search box for places: municipalities, provinces and communities by name, matched without regard to accents. It
// works from the names in the boundary file, so nothing typed leaves the page.

// the provinces of each autonomous community, by code
const COMMUNITIES = {
    '01': '04 11 14 18 21 23 29 41', '02': '22 44 50', '03': '33', '04': '07', '05': '35 38', '06': '39',
    '07': '05 09 24 34 37 40 42 47 49', '08': '02 13 16 19 45', '09': '08 17 25 43', 10: '03 12 46', 11: '06 10',
    12: '15 27 32 36', 13: '28', 14: '30', 15: '31', 16: '01 20 48', 17: '26', 18: '51', 19: '52',
}

const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Every place which can be searched for: { name, kind, code, words }. */
function gazetteer(topology) {
    const { municipalities, provinces, autonomous_regions: communities } = topology.objects
    const province = new Map(provinces.geometries.map((g) => [g.id, g.properties.name]))
    const places = (objects, kind) => objects.geometries.filter((g) => !(kind === 'ccaa' ? g.id === '20' : g.id >= '53')).map((g) => ({ name: g.properties.name, kind, code: g.id }))
    return [...places(communities, 'ccaa'), ...places(provinces, 'provinces'), ...places(municipalities, 'municipalities')].map((place) => ({
        ...place,
        detail:
            place.kind === 'ccaa'
                ? t('Autonomous community', 'Comunidad autónoma')
                : place.kind === 'provinces'
                  ? t('Province', 'Provincia')
                  : province.get(place.code.slice(0, 2)),
        // "Alacant/Alicante" and "Coruña, A" are found by either part
        words: plain(place.name).split(/\/|, /),
    }))
}

/** The places matching what is typed: whole names first, then beginnings, then the rest. */
function findPlaces(places, query, limit = 8) {
    const q = plain(query.trim())
    if (q.length < 2) return []
    const rank = ({ words }) =>
        words.some((w) => w === q) ? 0 : words.some((w) => w.startsWith(q)) ? 1 : words.some((w) => w.includes(' ' + q)) ? 2 : words.join(' ').includes(q) ? 3 : 4
    return places
        .map((place, order) => ({ place, order, rank: rank(place) }))
        .filter((m) => m.rank < 4)
        .sort((a, b) => a.rank - b.rank || a.place.name.length - b.place.name.length || a.order - b.order)
        .slice(0, limit)
        .map((m) => m.place)
}

/**
 * The codes, at the level of a map, of the area which shows a place: the place itself, the area containing it, or for a
 * wider place than the map's areas, all those within it.
 */
function codesAt(place, level, regionIds) {
    const provincesOf = (code) => COMMUNITIES[code].split(' ')
    const communityOf = (province) => Object.keys(COMMUNITIES).find((c) => provincesOf(c).includes(province))
    const within = place.kind === 'ccaa' ? provincesOf(place.code) : [place.code.slice(0, 2)]
    if (level === 'ccaa') return [place.kind === 'ccaa' ? place.code : communityOf(within[0])]
    if (level === 'provinces') return within
    return place.kind === 'municipalities' ? [place.code] : regionIds.filter((id) => within.includes(id.slice(0, 2)))
}

/** Connects the search field: suggestions as one types, chosen with the pointer or the keyboard. */
function setupSearch(places, choose) {
    const input = document.getElementById('search')
    const list = document.getElementById('search-results')
    let found = []
    let active = -1
    const close = () => {
        list.hidden = true
        input.setAttribute('aria-expanded', 'false')
        input.removeAttribute('aria-activedescendant')
    }
    const mark = (index) => {
        active = (index + found.length) % found.length
        ;[...list.children].forEach((item, i) => item.setAttribute('aria-selected', i === active))
        input.setAttribute('aria-activedescendant', `search-result-${active}`)
        list.children[active].scrollIntoView({ block: 'nearest' })
    }
    const pick = async (place) => {
        input.value = place.name
        close()
        // on a phone, put the keyboard away: the map and the results are what is wanted now
        if (document.documentElement.classList.contains('narrow')) {
            input.blur()
            // and the options out of the way of the map
            const options = document.getElementById('options')
            if (options.getAttribute('aria-expanded') === 'true') options.click()
        }
        const there = await choose(place)
        document.getElementById('search-status').textContent = there ? '' : t('Not on this map', 'No está en este mapa')
    }
    input.oninput = () => {
        document.getElementById('search-status').textContent = ''
        found = findPlaces(places, input.value)
        list.replaceChildren(
            ...found.map((place, i) => {
                const item = document.createElement('li')
                item.id = `search-result-${i}`
                item.setAttribute('role', 'option')
                const detail = document.createElement('small')
                detail.textContent = place.detail
                item.append(place.name, ' ', detail)
                // before the field loses focus
                item.onpointerdown = (event) => {
                    event.preventDefault()
                    pick(place)
                }
                return item
            })
        )
        if (!found.length && input.value.trim().length > 1) document.getElementById('search-status').textContent = t('No place found', 'Ningún lugar encontrado')
        list.hidden = !found.length
        input.setAttribute('aria-expanded', String(!!found.length))
        if (found.length) mark(0)
    }
    input.onkeydown = (event) => {
        if (event.key === 'Escape') close()
        if (list.hidden) return
        if (event.key === 'ArrowDown') mark(active + 1)
        else if (event.key === 'ArrowUp') mark(active - 1)
        else if (event.key === 'Enter') pick(found[active])
        else return
        event.preventDefault()
    }
    input.onblur = close
    input.placeholder = t('Town or province', 'Municipio o provincia')
    input.disabled = false
    document.getElementById('search-control').hidden = false
}
