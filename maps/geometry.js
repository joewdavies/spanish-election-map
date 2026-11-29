// Loads the es-atlas geometry (IGN, longitude/latitude) and projects it to screen coordinates, with the Canary
// Islands moved into a frame south-west of the peninsula. Because the result is a single planar layer, every map
// type (symbols, Dorling cartograms, zoom...) treats the islands like any other region, without inset maps.

const PADDING = 10
// space kept free on the left (legend, Canary Islands) and at the top (title) of the mainland
const MARGIN_LEFT = 150
const MARGIN_TOP = 70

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

/** A projection function [lon, lat] -> [x, y] filling a width x height map. */
function makeProjection(featureCollection, width, height, marginLeft) {
    const canary = featureCollection.features.filter((f) => ['35', '38'].includes(f.id.slice(0, 2)))
    const mainland = featureCollection.features.filter((f) => !['35', '38'].includes(f.id.slice(0, 2)))

    const main = d3
        .geoConicConformal()
        .rotate([3, 0])
        .parallels([36, 44])
        .fitExtent(
            [
                [marginLeft, MARGIN_TOP],
                [width - PADDING, height - 3 * PADDING],
            ],
            { type: 'FeatureCollection', features: mainland }
        )

    // the islands keep the scale of the main map, in the bottom-left corner
    const frame = { x: PADDING, y: height - 160, width: 260, height: 130 }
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

/**
 * @param {object} topology  es-atlas municipalities topology
 * @param {'municipalities'|'provinces'|'ccaa'} level
 * @param {number} [marginLeft] space kept free left of the mainland, for a wide legend
 */
function buildGeometry(topology, level, width, height, marginLeft = MARGIN_LEFT) {
    const objects = topology.objects
    const object = { municipalities: objects.municipalities, provinces: objects.provinces, ccaa: objects.autonomous_regions }[level]
    // 54 / 20 are Gibraltar, which is not part of the election
    const excluded = (id) => (level === 'ccaa' ? id === '20' : id.startsWith('54'))

    const all = topojson.feature(topology, objects.provinces)
    const project = makeProjection({ type: 'FeatureCollection', features: all.features.filter((f) => f.id !== '54') }, width, height, marginLeft)

    const regions = topojson
        .feature(topology, object)
        .features.filter((f) => !excluded(f.id))
        .map((f) => ({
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

    return { regions, borders, thinBorders, coast, frame: [frame] }
}
