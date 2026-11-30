"""Where people live within each municipality, for the dot density map: data/geometry/population.json.

From Eurostat's 1 km grid of the 2021 census (https://gisco-services.ec.europa.eu/grid/grid_1km.parquet, 176 MB;
download it into a folder of its own). Each populated cell goes to the municipality which holds its middle, or, for
cells on a coast or a border whose middle is just outside any, to the nearest.

    python scripts/build_population.py path/to/grid_1km.parquet

Needs pyarrow, pyproj and shapely. Output: {municipality code: [longitude, latitude, people, ...]}, the coordinates of
the middle of each cell in thousandths of a degree.
"""

import json
import sys
from pathlib import Path

try:
    import pyarrow.compute as pc
    import pyarrow.parquet as pq
    from pyproj import Transformer
    from shapely import STRtree
    from shapely.geometry import MultiPolygon, Point, Polygon
except ModuleNotFoundError:
    # (run with -I, which leaves the user's packages out)
    import site

    sys.path.append(site.getusersitepackages())
    import pyarrow.compute as pc
    import pyarrow.parquet as pq
    from pyproj import Transformer
    from shapely import STRtree
    from shapely.geometry import MultiPolygon, Point, Polygon

ROOT = Path(__file__).resolve().parent.parent
FEWEST = 10  # cells with fewer people hardly ever get a dot
NEAREST = 0.02  # degrees: how far outside every outline a cell's middle may be


def municipalities():
    """The outlines of the municipalities of spain.topojson, in longitude and latitude."""
    topology = json.loads((ROOT / "data/geometry/spain.topojson").read_text(encoding="utf-8"))
    scale = topology.get("transform", {}).get("scale")
    shift = topology.get("transform", {}).get("translate")
    arcs = []
    for arc in topology["arcs"]:
        if not scale:
            arcs.append(arc)
            continue
        x = y = 0
        points = []
        for dx, dy in arc:
            x, y = x + dx, y + dy
            points.append((x * scale[0] + shift[0], y * scale[1] + shift[1]))
        arcs.append(points)

    def ring(indices):
        points = []
        for i in indices:
            arc = arcs[i] if i >= 0 else arcs[~i][::-1]
            points.extend(arc[1:] if points else arc)
        return points

    for geometry in topology["objects"]["municipalities"]["geometries"]:
        if geometry["id"].startswith("54"):
            continue
        polygons = geometry["arcs"] if geometry["type"] == "MultiPolygon" else [geometry["arcs"]]
        # (a few rings are too small to enclose anything once rounded)
        rings = [[ring(r) for r in p] for p in polygons]
        shapes = [Polygon(p[0], [h for h in p[1:] if len(h) >= 4]) for p in rings if len(p[0]) >= 4]
        yield geometry["id"], MultiPolygon(shapes).buffer(0)


def main(grid):
    table = pq.read_table(grid, columns=["CNTR_ID", "X_LLC", "Y_LLC", "TOT_P_2021"], filters=[("TOT_P_2021", ">", 0)])
    table = table.filter(pc.match_substring(table["CNTR_ID"], "ES"))
    to_degrees = Transformer.from_crs(3035, 4326, always_xy=True)
    xs, ys = to_degrees.transform(
        [x + 500 for x in table["X_LLC"].to_pylist()], [y + 500 for y in table["Y_LLC"].to_pylist()]
    )
    codes, outlines = zip(*municipalities())
    tree = STRtree(outlines)
    cells = {}
    outside = 0
    for x, y, people in zip(xs, ys, table["TOT_P_2021"].to_pylist()):
        point = Point(x, y)
        found = tree.query(point, predicate="intersects")
        if len(found):
            index = found[0]
        else:
            index = tree.nearest(point)
            if outlines[index].distance(point) > NEAREST:
                outside += people
                continue
        cells.setdefault(codes[index], []).append((round(x * 1000), round(y * 1000), round(people)))
    result = {}
    for code in sorted(cells):
        kept = [c for c in cells[code] if c[2] >= FEWEST] or [max(cells[code], key=lambda c: c[2])]
        result[code] = [value for cell in sorted(kept) for value in cell]
    out = ROOT / "data/geometry/population.json"
    out.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    placed = sum(sum(v[2::3]) for v in result.values())
    print(f"{len(result)} of {len(codes)} municipalities, {sum(len(v) for v in result.values()) // 3} cells, "
          f"{placed:,.0f} people ({outside:,.0f} outside every outline); {out.stat().st_size / 1000:.0f} kB")


if __name__ == "__main__":
    main(sys.argv[1])
