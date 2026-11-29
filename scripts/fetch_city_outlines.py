#!/usr/bin/env python3
"""Detailed outlines of Ceuta and Melilla, which the maps enlarge in their own boxes.

The es-atlas topology is meant for the whole country: enlarged, each city is a handful of straight lines. These come
from IGN's features API (CC BY 4.0).

    python scripts/fetch_city_outlines.py
"""

import json
from pathlib import Path

from update_geometry import API, simplify

import urllib.request

OUTPUT = Path(__file__).resolve().parent.parent / "data" / "geometry" / "cities.json"
# province code -> national code of its only municipality (34 + community + province + municipality)
CITIES = {"51": "34185151001", "52": "34195252001"}
TOLERANCE = 0.00008  # degrees, under 10 m


def area(ring):
    return sum(x * v - u * y for (x, y), (u, v) in zip(ring, ring[1:])) / 2


def outline(national_code):
    with urllib.request.urlopen(API + national_code, timeout=120) as response:
        (feature,) = json.load(response)["features"]
    geometry = feature["geometry"]
    polygons = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
    rings = []
    for polygon in polygons:
        ring = [(p[0], p[1]) for p in polygon[0]]
        # a closed ring has no chord to measure from: simplify its two halves
        half = len(ring) // 2
        ring = simplify(ring[: half + 1], TOLERANCE)[:-1] + simplify(ring[half:], TOLERANCE)
        if len(ring) < 4:
            continue
        if area(ring) > 0:  # d3 wants outer rings clockwise
            ring.reverse()
        rings.append([[round(x, 5), round(y, 5)] for x, y in ring])
    largest = max(abs(area(r)) for r in rings)
    return {"type": "MultiPolygon", "coordinates": [[r] for r in rings if abs(area(r)) > largest / 2000]}


def main():
    outlines = {province: outline(code) for province, code in CITIES.items()}
    OUTPUT.write_text(json.dumps(outlines, separators=(",", ":")), encoding="utf-8")
    for province, geometry in outlines.items():
        print(province, len(geometry["coordinates"]), "part(s),", sum(len(p[0]) for p in geometry["coordinates"]), "points")


if __name__ == "__main__":
    main()
