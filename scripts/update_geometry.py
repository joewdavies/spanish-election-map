#!/usr/bin/env python3
"""Add to the es-atlas topology a municipality which has since been split from another one.

es-atlas 0.6.0 predates Usansolo (48916), once part of Galdakao (48036). Both current boundaries are downloaded
from IGN's features API (CC BY 4.0), and the old polygon is divided along the line the two now share. Only that line
is new: the outer boundary, which neighbouring municipalities share, stays as it was.

    python scripts/update_geometry.py
"""

import json
import urllib.request
from pathlib import Path

TOPOLOGY = Path(__file__).resolve().parent.parent / "data" / "geometry" / "spain.topojson"
API = "https://api-features.ign.es/collections/administrativeunit/items?f=json&nationalcode="
# new municipality, the one it was part of, and their national codes (34 + community + province + municipality)
SPLITS = [{"new": ("48916", "34164848916"), "old": ("48036", "34164848036")}]
# degrees: about the detail of the rest of the topology
TOLERANCE = 0.0015


def download(national_code):
    with urllib.request.urlopen(API + national_code, timeout=120) as response:
        (feature,) = json.load(response)["features"]
    geometry = feature["geometry"]
    polygons = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
    ring = max((polygon[0] for polygon in polygons), key=len)
    return feature["properties"]["nameunit"], [(p[0], p[1]) for p in ring]


def shared_line(ring, other):
    """The longest run of consecutive points of a closed ring which the other ring has too."""
    points = ring[:-1]
    common = {(round(x, 6), round(y, 6)) for x, y in other}
    shared = [(round(x, 6), round(y, 6)) in common for x, y in points]
    if all(shared) or not any(shared):
        raise ValueError("the two boundaries do not share a line")
    start = shared.index(False)
    best, run = [], []
    for i in range(start, start + len(points) + 1):
        if shared[i % len(points)]:
            run.append(points[i % len(points)])
        else:
            best, run = max(best, run, key=len), []
    return best


def simplify(line, tolerance):
    """Douglas-Peucker."""
    if len(line) < 3:
        return line
    (ax, ay), (bx, by) = line[0], line[-1]
    length = ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5

    def distance(point):
        x, y = point
        if not length:
            return ((x - ax) ** 2 + (y - ay) ** 2) ** 0.5
        return abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length

    index = max(range(1, len(line) - 1), key=lambda i: distance(line[i]))
    if distance(line[index]) <= tolerance:
        return [line[0], line[-1]]
    return simplify(line[: index + 1], tolerance)[:-1] + simplify(line[index:], tolerance)


def decode(arc):
    x = y = 0
    points = []
    for dx, dy in arc:
        x, y = x + dx, y + dy
        points.append((x, y))
    return points


def encode(points):
    previous = (0, 0)
    arc = []
    for x, y in points:
        arc.append([x - previous[0], y - previous[1]])
        previous = (x, y)
    return arc


def replace_references(arcs, index, new_index):
    """Every reference to arc `index`, in either direction, becomes a reference to that arc followed by `new_index`."""
    if not arcs or isinstance(arcs[0], list):
        for part in arcs:
            replace_references(part, index, new_index)
        return
    replaced = []
    for a in arcs:
        if a == index:
            replaced += [index, new_index]
        elif a == ~index:
            replaced += [~new_index, ~index]
        else:
            replaced.append(a)
    arcs[:] = replaced


def split_at(topology, ring, target):
    """Make the point of a ring nearest to `target` the end of an arc, and return it. A point is added to the outline
    if need be: it is shared with the neighbour on the other side, which stays joined."""
    best = None
    for reference in ring:
        index = reference if reference >= 0 else ~reference
        points = decode(topology["arcs"][index])
        for i, ((ax, ay), (bx, by)) in enumerate(zip(points, points[1:])):
            dx, dy = bx - ax, by - ay
            share = max(0, min(1, ((target[0] - ax) * dx + (target[1] - ay) * dy) / (dx * dx + dy * dy or 1)))
            point = (round(ax + share * dx), round(ay + share * dy))
            distance = (point[0] - target[0]) ** 2 + (point[1] - target[1]) ** 2
            if best is None or distance < best[0]:
                best = (distance, index, i, point)
    _, index, i, point = best
    points = decode(topology["arcs"][index])
    if point not in (points[0], points[-1]):
        if point in points:
            cut = points.index(point)
        else:
            cut = i + 1
            points.insert(cut, point)
        topology["arcs"][index] = encode(points[: cut + 1])
        topology["arcs"].append(encode(points[cut:]))
        for collection in topology["objects"].values():
            for geometry in collection.get("geometries", [collection]):
                replace_references(geometry.get("arcs", []), index, len(topology["arcs"]) - 1)
    return point


def add_split(topology, split):
    municipalities = topology["objects"]["municipalities"]["geometries"]
    (new_code, new_national), (old_code, old_national) = split["new"], split["old"]
    if any(g["id"] == new_code for g in municipalities):
        print(f"{new_code} is already there")
        return False
    new_name, new_ring = download(new_national)
    _, old_ring = download(old_national)
    (scale_x, scale_y), (move_x, move_y) = topology["transform"]["scale"], topology["transform"]["translate"]
    quantize = lambda p: (round((p[0] - move_x) / scale_x), round((p[1] - move_y) / scale_y))

    line = [quantize(p) for p in simplify(shared_line(new_ring, old_ring), TOLERANCE)]
    old = next(g for g in municipalities if g["id"] == old_code)
    if old["type"] != "Polygon" or len(old["arcs"]) != 1:
        raise ValueError(f"{old_code} is expected to be a single ring")
    ring = old["arcs"][0]
    start = split_at(topology, ring, line[0])
    end = split_at(topology, ring, line[-1])
    first_points = lambda r: decode(topology["arcs"][r])[0] if r >= 0 else decode(topology["arcs"][~r])[-1]
    a = next(i for i, r in enumerate(ring) if first_points(r) == start)
    b = next(i for i, r in enumerate(ring) if first_points(r) == end)
    if a == b:
        raise ValueError("the dividing line starts and ends at the same point")

    middle = [p for p in line[1:-1] if p not in (start, end)]
    dividing = [start] + [p for i, p in enumerate(middle) if i == 0 or p != middle[i - 1]] + [end]
    topology["arcs"].append(encode(dividing))
    d = len(topology["arcs"]) - 1
    path = lambda i, j: ring[i:j] if i < j else ring[i:] + ring[:j]
    # each half runs along the old outline and returns along the dividing line
    halves = [path(a, b) + [~d], path(b, a) + [d]]

    # the new municipality is the half nearer to its official outline
    def distance_to_new(half):
        points = [p for r in half[:-1] for p in decode(topology["arcs"][r if r >= 0 else ~r])]
        outline = [quantize(p) for p in new_ring]
        return sum(min((x - u) ** 2 + (y - v) ** 2 for u, v in outline) for x, y in points) / len(points)

    halves.sort(key=distance_to_new)
    old["arcs"] = [halves[1]]
    last = max(i for i, g in enumerate(municipalities) if g["id"][:2] == new_code[:2])
    municipalities.insert(last + 1, {"type": "Polygon", "arcs": [halves[0]], "id": new_code, "properties": {"name": new_name}})
    print(f"added {new_code} {new_name}, divided from {old_code} along {len(dividing)} points")
    return True


def main():
    topology = json.loads(TOPOLOGY.read_text(encoding="utf-8"))
    changed = [add_split(topology, split) for split in SPLITS]
    if any(changed):
        TOPOLOGY.write_text(json.dumps(topology, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
