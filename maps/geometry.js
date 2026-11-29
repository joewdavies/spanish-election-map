// Loads the es-atlas geometry (IGN, longitude/latitude) and projects it to screen coordinates, with the Canary
// Islands moved into a frame south-west of the peninsula. Because the result is a single planar layer, every map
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

const isCanary = ([lon, lat]) => lon < -12 && lat < 30

const insetFrame = (height) => ({ x: PADDING, y: height - 160, width: 260, height: 130 })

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
    const canary = featureCollection.features.filter((f) => ['35', '38'].includes(f.id.slice(0, 2)))
    const mainland = featureCollection.features.filter((f) => !['35', '38'].includes(f.id.slice(0, 2)))

    const main = d3.geoConicConformal().rotate([3, 0]).parallels([36, 44]).scale(1000).translate([0, 0])
    const area = { x0: obstacles ? PADDING : MARGIN_LEFT, y0: MARGIN_TOP, x1: width - PADDING, y1: height - PADDING }
    const { k, tx, ty } = fitAround(outlinePoints(mainland, main), area, obstacles || [])
    main.scale(1000 * k).translate([tx, ty])

    // the islands keep the scale of the main map, in the bottom-left corner
    const frame = insetFrame(height)
    const islands = d3.geoConicConformal().rotate([15.8, 0]).parallels([27.5, 29.5]).scale(main.scale()).translate([0, 0])
    const [[x0, y0], [x1, y1]] = d3.geoPath(islands).bounds({ type: 'FeatureCollection', features: canary })
    const scale = main.scale() * Math.min(1, (frame.width - 16) / (x1 - x0), (frame.height - 16) / (y1 - y0))
    islands.scale(scale)
    const [[a, b], [c, d]] = d3.geoPath(islands).bounds({ type: 'FeatureCollection', features: canary })
    islands.translate([frame.x + frame.width / 2 - (a + c) / 2, frame.y + frame.height / 2 - (b + d) / 2])

    const project = (point) => (isCanary(point) ? islands : main)(point)
    project.frame = frame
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
function buildGeometry(topology, level, width, height, obstacles, merged = []) {
    const objects = topology.objects
    const object = { municipalities: objects.municipalities, provinces: objects.provinces, ccaa: objects.autonomous_regions }[level]
    // 54 / 20 are Gibraltar, which is not part of the election
    const excluded = (id) => (level === 'ccaa' ? id === '20' : id.startsWith('54'))

    const all = topojson.feature(topology, objects.provinces)
    const project = makeProjection({ type: 'FeatureCollection', features: all.features.filter((f) => f.id !== '54') }, width, height, obstacles)

    const features = topojson.feature(topology, object).features.filter((f) => !excluded(f.id) && !merged.includes(f.id))
    for (const code of level === 'municipalities' ? merged : []) {
        const parts = object.geometries.filter((g) => g.id === code || g.id === SPLITS[code])
        const parent = features.find((f) => f.id === SPLITS[code])
        if (parent && parts.length === 2) parent.geometry = topojson.merge(topology, parts)
    }
    const regions = features.map((f) => ({
            type: 'Feature',
            id: f.id,
            properties: { id: f.id, na: f.properties?.name || f.id },
            geometry: projectGeometry(f.geometry, project),
        }))

    const mesh = (o, filter) => ({ type: 'Feature', properties: {}, geometry: projectGeometry(topojson.mesh(topology, o, filter), project) })
    const frame = roundedRectangle(project.frame, INSET_CORNER_RADIUS)

    const borders = [mesh(objects.autonomous_regions, (a, b) => a !== b)]
    const thinBorders = level === 'ccaa' ? [] : [mesh(objects.provinces, (a, b) => a !== b)]
    const coast = [mesh(objects.autonomous_regions, (a, b) => a === b)]

    return { regions, borders, thinBorders, coast, frame: [frame], project }
}
