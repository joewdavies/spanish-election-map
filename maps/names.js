// Names written on the maps: main cities on geographic maps, provinces on cartograms.

// main cities with their municipality code and the position of their centres [name, code, longitude, latitude], most
// important first: where two names collide, the first one stays
const CITIES = [
    ['Madrid', '28079', -3.704, 40.417], ['Barcelona', '08019', 2.173, 41.385], ['Valencia', '46250', -0.376, 39.47], ['Sevilla', '41091', -5.985, 37.389],
    ['Zaragoza', '50297', -0.877, 41.649], ['Málaga', '29067', -4.421, 36.721], ['Bilbao', '48020', -2.935, 43.263], ['A Coruña', '15030', -8.406, 43.362],
    ['Murcia', '30030', -1.131, 37.992], ['Palma', '07040', 2.65, 39.57], ['Las Palmas', '35016', -15.43, 28.124], ['Santa Cruz', '38038', -16.252, 28.464],
    ['Valladolid', '47186', -4.725, 41.652], ['Granada', '18087', -3.599, 37.177], ['Alicante', '03014', -0.491, 38.346], ['Córdoba', '14021', -4.779, 37.888],
    ['Oviedo', '33044', -5.845, 43.361], ['Santander', '39075', -3.81, 43.462], ['Pamplona', '31201', -1.644, 42.813], ['San Sebastián', '20069', -1.981, 43.318],
    ['Vitoria', '01059', -2.673, 42.847], ['Vigo', '36057', -8.721, 42.237], ['Badajoz', '06015', -6.971, 38.879], ['Salamanca', '37274', -5.664, 40.97],
    ['Burgos', '09059', -3.697, 42.344], ['León', '24089', -5.567, 42.599], ['Albacete', '02003', -1.859, 38.994], ['Almería', '04013', -2.464, 36.839],
    ['Cádiz', '11012', -6.289, 36.527], ['Huelva', '21041', -6.945, 37.261], ['Toledo', '45168', -4.027, 39.863], ['Logroño', '26089', -2.445, 42.463],
    ['Lleida', '25120', 0.62, 41.618], ['Girona', '17079', 2.821, 41.979], ['Tarragona', '43148', 1.245, 41.119], ['Lugo', '27028', -7.556, 43.01],
    ['Ourense', '32054', -7.864, 42.336], ['Cáceres', '10037', -6.372, 39.475], ['Jaén', '23050', -3.785, 37.78], ['Castellón', '12040', -0.038, 39.986],
    ['Huesca', '22125', -0.409, 42.14], ['Cuenca', '16078', -2.137, 40.07], ['Guadalajara', '19130', -3.167, 40.633], ['Segovia', '40194', -4.109, 40.948],
    ['Soria', '42173', -2.464, 41.764], ['Teruel', '44216', -1.107, 40.344], ['Zamora', '49275', -5.745, 41.504], ['Palencia', '34120', -4.524, 42.01],
    ['Ávila', '05019', -4.698, 40.657], ['Ciudad Real', '13034', -3.929, 38.985], ['Ceuta', '51001', -5.316, 35.889], ['Melilla', '52001', -2.938, 35.292],
    ['Pontevedra', '36038', -8.645, 42.431],
]

const PROVINCES = (
    'Álava,Albacete,Alicante,Almería,Ávila,Badajoz,Baleares,Barcelona,Burgos,Cáceres,Cádiz,Castellón,Ciudad Real,Córdoba,A Coruña,' +
    'Cuenca,Girona,Granada,Guada-lajara,Gipuzkoa,Huelva,Huesca,Jaén,León,Lleida,La Rioja,Lugo,Madrid,Málaga,Murcia,Navarra,Ourense,' +
    'Asturias,Palencia,Las Palmas,Ponte-vedra,Sala-manca,Tenerife,Cantabria,Segovia,Sevilla,Soria,Tarragona,Teruel,Toledo,Valencia,' +
    'Valla-dolid,Bizkaia,Zamora,Zaragoza,Ceuta,Melilla'
).split(',')

/** A province name on one or two short lines: broken between words, or at the hyphen marked above. */
function provinceName(id) {
    const name = PROVINCES[+id - 1] || id
    const space = name.indexOf(' ')
    if (name.includes('-')) {
        const [a, b] = name.split('-')
        return [a + '-', b]
    }
    return space > 1 && name.length > 8 ? [name.slice(0, space), name.slice(space + 1)] : [name]
}

// abbreviations which cutting a name short would not give
const SHORTENED = { 'A Coruña': ['Coruña', 'Coru.', 'Cor.'], 'Ciudad Real': ['C. Real', 'C. R.'], 'La Rioja': ['Rioja', 'Rio.'], 'Las Palmas': ['L. Palmas', 'L. Pal.', 'L. P.'], Cantabria: ['Cantab.', 'Cant.'] }

/**
 * A name as written in a square: in full if it fits, else cut short with a full stop ("Bizk.", "Pon."), keeping at
 * least three letters. Undefined if not even that fits.
 *
 * @param {string} name
 * @param {(text: string) => boolean} fits
 */
function fittedName(name, fits) {
    if (fits(name)) return name
    const cuts = SHORTENED[name] || Array.from({ length: Math.max(0, name.length - 4) }, (_, i) => `${name.slice(0, name.length - 2 - i).replace(/[ -]+$/, '')}.`)
    return cuts.find(fits)
}

/** The usual short form of a province or community name. */
const shortName = (name = '') =>
    name.replace(/^(Comunidad Foral de|Comunidad de|Comunitat|Principado de|Región de|Ciudad Autónoma de) /, '').split('/')[0]

/**
 * Map labels of the main cities: a dot on each, its name to the top right. On a Dorling cartogram of municipalities
 * the name goes to the top right of the municipality's circle instead, wherever that has moved to.
 */
function cityLabels(project, dorling) {
    // Ceuta and Melilla are named by their boxes
    return CITIES.filter(([, code]) => code < '51').map(([text, code, lon, lat]) => {
        const [x, y] = project([lon, lat])
        const label = { text, x, y, class: 'city', anchor: 'start' }
        return dorling ? { ...label, follow: code, dx: 1, dy: -1 } : { ...label, marker: true, dx: 4, dy: -3 }
    })
}

/** Names of provinces or communities in the middle of their circles on a Dorling cartogram. */
function regionSymbolLabels(regions, level) {
    const path = d3.geoPath()
    // a box's title already names its only community; the Canary Islands have two provinces to tell apart
    return regions.filter((f) => insetOf(f.id, level) < (level === 'ccaa' ? 0 : 1)).map((f) => {
        const [x, y] = path.centroid(largestPart(f))
        const text = level === 'provinces' ? provinceName(f.id).join(' ').replace('- ', '') : shortName(f.properties.na)
        return { text, x, y, class: 'cell', follow: f.id, dy: 3.5 }
    })
}
