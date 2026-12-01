// Loads the es-atlas geometry (IGN, longitude/latitude) and projects it to screen coordinates, with the Canary
// Islands, Ceuta and Melilla moved into frames in the bottom-left corner (the two cities enlarged). Because the result is a single planar layer, every map
// type (symbols, Dorling cartograms, zoom...) treats the islands like any other region, without inset maps.

const PADDING = 10
// space kept free at the top (title and subtitle) and around the edges of the map
const MARGIN_TOP = 62
// used for the first drawing, which only measures the legend: a left column wide enough for any legend
const MARGIN_LEFT = 315

// corner radius of eurostat-map's legend and inset boxes
const INSET_CORNER_RADIUS = 5

/** A planar polygon: custom geometry layers are paths, so the rounded corners are drawn point by point. */
function roundedRectangle({ x, y, width, height }, r) {
    // centre of each corner and the angle its quarter circle starts at, clockwise from the top right
    const corners = [
        [x + width - r, y + r, -90],
        [x + width - r, y + height - r, 0],
        [x + r, y + height - r, 90],
        [x + r, y + r, 180],
    ]
    const ring = corners.flatMap(([cx, cy, start]) =>
        d3.range(0, 91, 15).map((a) => {
            const angle = ((start + a) * Math.PI) / 180
            return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)]
        })
    )
    return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] } }
}

// The territories drawn apart: their frame (left to right), the codes of their provinces and of their community,
// and where their coordinates lie
const INSETS = [
    { name: ['Canary Islands', 'Canarias'], provinces: ['35', '38'], community: '05', width: 260, holds: ([lon, lat]) => lon < -12 && lat < 30 },
    { name: ['Ceuta', 'Ceuta'], provinces: ['51'], community: '18', width: 60, height: 68, holds: ([lon, lat]) => lat < 35.95 && lon > -5.5 && lon < -5.2 },
    { name: ['Melilla', 'Melilla'], provinces: ['52'], community: '19', width: 60, height: 68, holds: ([lon, lat]) => lat < 35.4 && lon > -3.1 && lon < -2.8 },
]
const INSET_GAP = 8
// room for the title in the boxes of the cities, which are small: they have few voters
const CITY_TITLE = 20
// pictures narrower than this are laid out for phones
const NARROW = 700

/** The boxes of the territories drawn apart, side by side along the bottom, narrower where the picture is. */
const insetFrames = (height, width = 1130) => {
    // on a phone the boxes are all as low as one another, and the islands' narrower: the map needs the room
    const phone = document.documentElement.classList.contains('narrow')
    const widthOf = (inset) => (phone && inset.width > 100 ? 210 : inset.width)
    const needed = d3.sum(INSETS, widthOf) + INSET_GAP * (INSETS.length - 1)
    const scale = Math.min(1, (width - 2 * PADDING) / needed)
    const fit = Math.max(scale, 0.75)
    let x = PADDING
    return INSETS.map((inset) => {
        // all along one bottom line
        const boxHeight = Math.round((phone ? 72 : inset.height || 130) * fit)
        // below them the source: one line, or three on a phone
        // (the source is under the picture, in its footer)
        const below = 8
        const frame = { x, y: height - below - boxHeight, width: widthOf(inset) * scale, height: boxHeight }
        x += frame.width + INSET_GAP * scale
        return frame
    })
}

/** Which box a region is drawn in, or -1 for the mainland and Balearic Islands. */
const insetOf = (id, level) => INSETS.findIndex((inset) => (level === 'ccaa' ? id === inset.community : inset.provinces.includes(id.slice(0, 2))))

/**
 * The largest scale, and the translation, at which a set of points fits in an area without any of them falling on one
 * of the obstacles (rectangles { x0, y0, x1, y1 }). The shape may reach round them: Spain's west coast leaves room
 * under Portugal and beside it which a rectangular margin would waste.
 */
function fitAround(points, area, obstacles) {
    const [minX, maxX] = d3.extent(points, (p) => p[0])
    const [minY, maxY] = d3.extent(points, (p) => p[1])
    const place = (k) => {
        const slackX = area.x1 - area.x0 - k * (maxX - minX)
        const slackY = area.y1 - area.y0 - k * (maxY - minY)
        if (slackX < 0 || slackY < 0) return null
        // the obstacles are on the left: try as far right as possible first, and every height
        for (let right = 0; right <= 6; right++) {
            const tx = area.x0 + slackX * (1 - right / 12) - k * minX
            for (let step = 0; step <= 12; step++) {
                // from the middle outwards
                const share = 0.5 + ((step % 2 ? 1 : -1) * Math.ceil(step / 2)) / 12
                const ty = area.y0 + slackY * share - k * minY
                const hit = points.some(([x, y]) => {
                    const px = k * x + tx
                    const py = k * y + ty
                    return obstacles.some((o) => px > o.x0 && px < o.x1 && py > o.y0 && py < o.y1)
                })
                if (!hit) return { k, tx, ty }
            }
        }
        return null
    }
    let low = 0
    let high = Math.min((area.x1 - area.x0) / (maxX - minX), (area.y1 - area.y0) / (maxY - minY))
    let best = place(high)
    for (let i = 0; !best && i < 14; i++) {
        const middle = (low + high) / 2
        const found = place(middle)
        if (found) {
            low = middle
            if (high - low < high * 0.005) best = found
        } else high = middle
    }
    return best || place(low) || { k: low, tx: area.x0 - low * minX, ty: area.y0 - low * minY }
}

/** Every point of the outlines of some features, as drawn by a projection, thinned to a manageable number. */
function outlinePoints(features, project) {
    const points = []
    const walk = (c) => (typeof c[0] === 'number' ? points.push(project(c)) : c.forEach(walk))
    features.forEach((f) => walk(f.geometry.coordinates))
    const step = Math.ceil(points.length / 3000)
    return points.filter((_, i) => i % step === 0)
}

/**
 * A projection function [lon, lat] -> [x, y] filling a width x height map.
 *
 * @param {object[]} [obstacles] rectangles the mainland has to keep clear of; without them, a wide left column is kept
 */
function makeProjection(featureCollection, width, height, obstacles) {
    const of = (index) => featureCollection.features.filter((f) => insetOf(f.id, 'provinces') === index)

    const main = d3.geoConicConformal().rotate([3, 0]).parallels([36, 44]).scale(1000).translate([0, 0])
    // on a narrow picture the legend goes below the map, so nothing is kept free on the left
    const narrow = width < NARROW || document.documentElement.classList.contains('narrow')
    // where the titles are moved above the picture (see app.js), nothing is kept free for them
    const top = document.documentElement.classList.contains('key-above') ? PADDING : narrow ? MARGIN_TOP + 28 : MARGIN_TOP
    // on a phone the boxes take the whole width: the country is centred in what is left above them
    const bottom = narrow ? insetFrames(height, width)[0].y : height - PADDING
    const area = { x0: obstacles || narrow ? PADDING : MARGIN_LEFT, y0: top, x1: width - PADDING, y1: bottom }
    const { k, tx, ty } = fitAround(outlinePoints(of(-1), main), area, obstacles || [])
    main.scale(1000 * k).translate([tx, ty])

    // each box has its own projection, fitted under its title. The islands keep at most the scale of the main map;
    // Ceuta and Melilla, a few kilometres across, are enlarged
    const frames = insetFrames(height, width)
    const insets = frames.map((frame, i) => {
        const collection = { type: 'FeatureCollection', features: of(i) }
        const projection =
            i === 0
                ? d3.geoConicConformal().rotate([15.8, 0]).parallels([27.5, 29.5])
                : d3.geoMercator().rotate([-d3.geoCentroid(collection)[0], 0])
        projection.scale(main.scale()).translate([0, 0])
        const [[x0, y0], [x1, y1]] = d3.geoPath(projection).bounds(collection)
        // (on a phone the islands' box is as low as the others, and keeps the same room for its title)
        const titled = i > 0 || document.documentElement.classList.contains('narrow')
        const room = { width: frame.width - 14, height: frame.height - (titled ? CITY_TITLE + 8 : 16) }
        const fit = Math.min(room.width / (x1 - x0), room.height / (y1 - y0))
        projection.scale(main.scale() * (i === 0 ? Math.min(1, fit) : fit))
        const [[a, b], [c, d]] = d3.geoPath(projection).bounds(collection)
        const middle = frame.y + (titled ? (frame.height + CITY_TITLE - 2) / 2 : frame.height / 2)
        projection.translate([frame.x + frame.width / 2 - (a + c) / 2, middle - (b + d) / 2])
        return projection
    })

    const project = (point) => (insets[INSETS.findIndex((inset) => inset.holds(point))] || main)(point)
    project.frames = frames
    return project
}

function projectGeometry(geometry, project) {
    const walk = (c) => (typeof c[0] === 'number' ? project(c) : c.map(walk))
    return { type: geometry.type, coordinates: walk(geometry.coordinates) }
}

// municipalities created since the 2023 election: new code -> the code it was part of
const SPLITS = { 48916: '48036' } // Usansolo, from Galdakao

/**
 * @param {object} topology  es-atlas municipalities topology
 * @param {'municipalities'|'provinces'|'ccaa'} level
 * @param {object[]} [obstacles] see makeProjection
 * @param {string[]} [merged] new municipalities to draw as part of the one they came from
 */
function buildGeometry(topology, level, width, height, obstacles, merged = [], cities = {}) {
    const objects = topology.objects
    const object = { municipalities: objects.municipalities, provinces: objects.provinces, ccaa: objects.autonomous_regions }[level]
    // 54 / 20 are Gibraltar, which is not part of the election
    const excluded = (id) => (level === 'ccaa' ? id === '20' : id.startsWith('54'))

    // Ceuta and Melilla are enlarged, and need more detailed outlines than the topology's: province code -> geometry
    const detailed = (f) => {
        const index = insetOf(f.id, level)
        const outline = index > 0 && cities[INSETS[index].provinces[0]]
        return outline ? { ...f, geometry: outline } : f
    }
    const all = topojson.feature(topology, objects.provinces)
    all.features = all.features.map((f) => (cities[f.id] ? { ...f, geometry: cities[f.id] } : f))
    const project = makeProjection({ type: 'FeatureCollection', features: all.features.filter((f) => f.id !== '54') }, width, height, obstacles)

    const features = topojson.feature(topology, object).features.filter((f) => !excluded(f.id) && !merged.includes(f.id))
    for (const code of level === 'municipalities' ? merged : []) {
        const parts = object.geometries.filter((g) => g.id === code || g.id === SPLITS[code])
        const parent = features.find((f) => f.id === SPLITS[code])
        if (parent && parts.length === 2) parent.geometry = topojson.merge(topology, parts)
    }
    // the true area of each region, on the globe, for densities (which side of its outline is inside does not matter)
    const squareKilometres = new Map(
        features.map((f) => {
            const steradians = d3.geoArea(f)
            return [f.id, Math.min(steradians, 4 * Math.PI - steradians) * 6371 ** 2]
        })
    )
    const regions = features.map(detailed).map((f) => ({
            type: 'Feature',
            id: f.id,
            properties: { id: f.id, na: f.properties?.name || f.id, km2: squareKilometres.get(f.id) },
            geometry: projectGeometry(f.geometry, project),
        }))

    const mesh = (o, filter) => ({ type: 'Feature', properties: {}, geometry: projectGeometry(topojson.mesh(topology, o, filter), project) })
    const frames = project.frames.map((frame) => roundedRectangle(frame, INSET_CORNER_RADIUS))

    const borders = [mesh(objects.autonomous_regions, (a, b) => a !== b)]
    const thinBorders = level === 'ccaa' ? [] : [mesh(objects.provinces, (a, b) => a !== b)]
    // the cities' coasts are their detailed outlines
    const apart = Object.keys(cities).map((province) => INSETS.find((inset) => inset.provinces[0] === province).community)
    const coast = [
        mesh(objects.autonomous_regions, (a, b) => a === b && !apart.includes(a.id)),
        ...Object.values(cities).map((geometry) => ({ type: 'Feature', properties: {}, geometry: projectGeometry(geometry, project) })),
    ]

    // the shapes of the mainland and the Balearic Islands, outside the boxes: what casts a shadow on the page
    const land = topojson
        .feature(topology, objects.provinces)
        .features.filter((f) => f.id !== '54' && insetOf(f.id, 'provinces') < 0)
        .map((f) => ({ type: 'Feature', properties: {}, geometry: projectGeometry(f.geometry, project) }))

    return { regions, borders, thinBorders, coast, frame: frames, land, project }
}
