// Names written on the maps: main cities on geographic maps, provinces on cartograms.

// main cities with the position of their centres [name, longitude, latitude], most important first: where two names
// collide, the first one stays
const CITIES = [
    ['Madrid', -3.704, 40.417], ['Barcelona', 2.173, 41.385], ['Valencia', -0.376, 39.47], ['Sevilla', -5.985, 37.389],
    ['Zaragoza', -0.877, 41.649], ['Málaga', -4.421, 36.721], ['Bilbao', -2.935, 43.263], ['A Coruña', -8.406, 43.362],
    ['Murcia', -1.131, 37.992], ['Palma', 2.65, 39.57], ['Las Palmas', -15.43, 28.124], ['Santa Cruz', -16.252, 28.464],
    ['Valladolid', -4.725, 41.652], ['Granada', -3.599, 37.177], ['Alicante', -0.491, 38.346], ['Córdoba', -4.779, 37.888],
    ['Oviedo', -5.845, 43.361], ['Santander', -3.81, 43.462], ['Pamplona', -1.644, 42.813], ['San Sebastián', -1.981, 43.318],
    ['Vitoria', -2.673, 42.847], ['Vigo', -8.721, 42.237], ['Badajoz', -6.971, 38.879], ['Salamanca', -5.664, 40.97],
    ['Burgos', -3.697, 42.344], ['León', -5.567, 42.599], ['Albacete', -1.859, 38.994], ['Almería', -2.464, 36.839],
    ['Cádiz', -6.289, 36.527], ['Huelva', -6.945, 37.261], ['Toledo', -4.027, 39.863], ['Logroño', -2.445, 42.463],
    ['Lleida', 0.62, 41.618], ['Girona', 2.821, 41.979], ['Tarragona', 1.245, 41.119], ['Lugo', -7.556, 43.01],
    ['Ourense', -7.864, 42.336], ['Cáceres', -6.372, 39.475], ['Jaén', -3.785, 37.78], ['Castellón', -0.038, 39.986],
    ['Huesca', -0.409, 42.14], ['Cuenca', -2.137, 40.07], ['Guadalajara', -3.167, 40.633], ['Segovia', -4.109, 40.948],
    ['Soria', -2.464, 41.764], ['Teruel', -1.107, 40.344], ['Zamora', -5.745, 41.504], ['Palencia', -4.524, 42.01],
    ['Ávila', -4.698, 40.657], ['Ciudad Real', -3.929, 38.985], ['Ceuta', -5.316, 35.889], ['Melilla', -2.938, 35.292],
    ['Pontevedra', -8.645, 42.431],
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

/** The usual short form of a province or community name. */
const shortName = (name = '') =>
    name.replace(/^(Comunidad Foral de|Comunidad de|Comunitat|Principado de|Región de|Ciudad Autónoma de) /, '').split('/')[0]

/** Map labels of the main cities: a dot on each, its name to the top right. */
function cityLabels(project) {
    return CITIES.map(([text, lon, lat]) => {
        const [x, y] = project([lon, lat])
        return { text, x, y, class: 'city', marker: true, anchor: 'start', dx: 4, dy: -3 }
    })
}
