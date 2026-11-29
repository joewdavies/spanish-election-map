// Names written on the maps: main cities on geographic maps, provinces on cartograms.

// municipality codes of cities, most important first: where two names collide, the first one stays
const CITIES = (
    '28079 08019 46250 41091 50297 29067 48020 15030 30030 07040 35016 38038 47186 18087 03014 14021 33044 39075 31201 20069 ' +
    '01059 36057 06015 37274 09059 24089 02003 04013 11012 21041 45168 26089 25120 17079 43148 27028 32054 10037 23050 12040 ' +
    '22125 16078 19130 40194 42173 44216 49275 34120 05019 13034 51001 52001 36038'
).split(' ')

// shorter or more familiar than the official bilingual forms
const SHORT_NAMES = {
    '01': 'Álava', '03': 'Alicante', '07': 'Baleares', '12': 'Castellón', '15': 'A Coruña', '20': 'Gipuzkoa', '35': 'Las Palmas',
    '38': 'Tenerife', '46': 'Valencia', '48': 'Bizkaia',
}
const CITY_NAMES = { '07040': 'Palma', '35016': 'Las Palmas', '38038': 'Santa Cruz', '20069': 'San Sebastián', '01059': 'Vitoria', '15030': 'A Coruña',
    '03014': 'Alicante', '12040': 'Castellón', '46250': 'Valencia' }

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

/** The usual short form of a province or community name. */
const shortName = (name = '') =>
    name.replace(/^(Comunidad Foral de|Comunidad de|Comunitat|Principado de|Región de|Ciudad Autónoma de) /, '').split('/')[0]

/** Map labels of the main cities, placed on their municipalities. */
function cityLabels(municipalities) {
    const path = d3.geoPath()
    const byCode = new Map(municipalities.regions.map((f) => [f.id, f]))
    return CITIES.filter((code) => byCode.has(code)).map((code) => {
        const feature = byCode.get(code)
        const [x, y] = path.centroid(largestPart(feature))
        return { text: CITY_NAMES[code] || shortName(feature.properties.na), x, y, class: 'city' }
    })
}
