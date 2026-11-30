#!/usr/bin/env python3
"""Read the Congress results out of the Ministry of the Interior's offline results application.

For the 2026 election the Ministry offered, besides its results website, a desktop copy of that website with the
provisional count inside. The data is a set of JSON files in resources/app.asar, found by unpacking the installer as an
archive: it does not need to be installed or run.

    python -I scripts/read_ministry_app.py path/to/app.asar data/raw/2026.csv
    python scripts/build_data.py 2026 --csv data/raw/2026.csv --status provisional --as-of 2026-11-30T03:12+01:00

Writes the long CSV read by build_data.py (one row per area and candidacy) and checks that the numbers add up.
Only the Python standard library is needed.
"""

import argparse
import csv
import json
import struct
import sys
from collections import Counter

DATA = "sources/package-dist/backend-difu/"
CONGRESS = 2
CALL = "11-26"
COUNTRY, PROVINCE, MUNICIPALITY, DISTRICT = 1, 30, 90, 100


class Asar:
    """The archive format of Electron applications: a JSON index followed by the files themselves."""

    def __init__(self, path):
        self.file = open(path, "rb")
        _, header_size, _, index_size = struct.unpack("<IIII", self.file.read(16))
        index = json.loads(self.file.read(index_size))
        self.start = 8 + header_size
        self.files = {}
        self._walk(index, "")

    def _walk(self, node, path):
        for name, entry in node["files"].items():
            if "files" in entry:
                self._walk(entry, path + name + "/")
            else:
                self.files[path + name] = entry

    def json(self, path):
        entry = self.files[DATA + path]
        self.file.seek(self.start + int(entry["offset"]))
        return json.loads(self.file.read(entry["size"]))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("asar", help="resources/app.asar from the unpacked application")
    parser.add_argument("csv", help="CSV file to write")
    args = parser.parse_args()
    app = Asar(args.asar)

    election = next(e for e in app.json("nomenclator/getNomenclator")["amb"] if e["elec"] == CONGRESS)
    areas = {level: [a for a in election["ambitos"] if a["l"] == level] for level in (COUNTRY, PROVINCE, MUNICIPALITY)}
    calls = next(e for e in app.json("nomenclator/getPartidosColorAgrup")["elecciones"] if e["eleccion"] == CONGRESS)
    parties = calls["convocatoria"][CALL]["partidos"]
    # candidacies which are one party nationally (PSC and PSOE) are counted under that party's name
    label = {code: parties.get(p["agrupacion"], p)["siglas"].strip() for code, p in parties.items()}

    def read(area):
        # A municipality has a file of its own. The totals of a province, or of a city divided into districts, come
        # with the ranking of the areas below it.
        path = f"scope/data/getScopeData/{area['c']}/1/{CONGRESS}/1/0"
        if area["l"] != MUNICIPALITY or DATA + path not in app.files:
            below = {COUNTRY: PROVINCE, PROVINCE: MUNICIPALITY, MUNICIPALITY: DISTRICT}[area["l"]]
            path = f"scope/data/getScopeDataTopPartidosGanadores/{area['c']}/1/{CONGRESS}/1/1/{below}"
        document = app.json(path)
        scope, count = document["scope"], document["scope"]["escrutinio"]
        if scope["codigo"] != area["co"]:
            sys.exit(f"{path}: is {scope['codigo']}, expected {area['co']}")
        votes, seats = Counter(), Counter()
        for party in count["partidos"]:
            if party["codigo"] == "00" and not party["votos"]["pro"]:  # an empty place in a ranking
                continue
            votes[label[party["codigo"]]] += party["votos"]["pro"]
            seats[label[party["codigo"]]] += party["cargos"]["pro"]
        value = lambda key: count[key]["pro"]
        if sum(votes.values()) != value("votosPartidos"):
            sys.exit(f"{path}: candidacies add to {sum(votes.values())}, not {value('votosPartidos')}")
        totals = {
            # the electorate of the polling stations counted, so that turnout is right while some are pending
            "CENSUS": value("censoNocheEscrutado"),
            "BLANK": value("votosBlancos"),
            "NULL": value("votosNulos"),
        }
        return votes, seats, totals, value("porcMesasEscrutadas"), count["fecha"]["pro"]

    rows, sums = [], {PROVINCE: Counter(), MUNICIPALITY: Counter()}
    seats_by_party, pending = Counter(), 0
    for level in (PROVINCE, MUNICIPALITY):
        for area in sorted(areas[level], key=lambda a: a["co"]):
            votes, seats, totals, counted, _ = read(area)
            pending += level == MUNICIPALITY and counted < 100
            name = area["n"] if level == MUNICIPALITY else ""
            for party, n in totals.items():
                rows.append([area["co"], name, party, n, ""])
            for party, n in votes.items():
                rows.append([area["co"], name, party, n, seats[party] if level == PROVINCE else ""])
            sums[level].update(votes)
            sums[level].update(totals)
            seats_by_party.update(seats if level == PROVINCE else {})

    national_votes, national_seats, national_totals, counted, time = read(areas[COUNTRY][0])
    expected = national_votes + Counter(national_totals)
    if sums[PROVINCE] != expected:
        sys.exit(f"Provinces do not add to the national count: {(sums[PROVINCE] - expected) + (expected - sums[PROVINCE])}")
    if +seats_by_party != +national_seats:
        sys.exit("Province seats do not add to the national seats")

    with open(args.csv, "w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["code", "name", "party", "votes", "seats"])
        writer.writerows(rows)

    print(f"{len(areas[PROVINCE])} provinces, {len(areas[MUNICIPALITY])} municipalities ({pending} not fully counted)")
    print(f"Count of {time}, {counted}% of polling stations; {sum(national_seats.values())} seats")
    for party, n in national_seats.most_common():
        if n:
            print(f"  {n:>3}  {national_votes[party]:>10}  {party}")
    gap = sum(sums[PROVINCE][p] - sums[MUNICIPALITY][p] for p in national_votes)
    print(f"Candidacy votes in provinces but in no municipality (such as votes from abroad): {gap}")


if __name__ == "__main__":
    main()
