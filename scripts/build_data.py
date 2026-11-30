#!/usr/bin/env python3
"""Turn Spanish Congress election results into the CSV files read by the maps.

Two kinds of input:

  * the Ministry of the Interior's fixed-width files (a zip such as 02202307_MUNI.zip, from
    https://infoelectoral.interior.gob.es -> "Área de descargas"):

        python scripts/build_data.py 2023 --zip data/raw/02202307_MUNI.zip

  * a long-format CSV with one row per area and party, for provisional data:

        python scripts/build_data.py 2026 --csv data/raw/2026.csv --status provisional

    See data/templates/results-template.csv for the columns.

Only the Python standard library is needed.
"""

import argparse
import csv
import io
import json
import re
import sys
import unicodedata
import zipfile
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# INE comunidad autónoma code -> province codes (the Ministry files use different CCAA codes)
CCAA_PROVINCES = {
    "01": "04 11 14 18 21 23 29 41", "02": "22 44 50", "03": "33", "04": "07", "05": "35 38", "06": "39",
    "07": "05 09 24 34 37 40 42 47 49", "08": "02 13 16 19 45", "09": "08 17 25 43", "10": "03 12 46",
    "11": "06 10", "12": "15 27 32 36", "13": "28", "14": "30", "15": "31", "16": "01 20 48", "17": "26",
    "18": "51", "19": "52",
}
PROVINCE_CCAA = {p: ccaa for ccaa, provinces in CCAA_PROVINCES.items() for p in provinces.split()}

# rows of the input CSV that are not parties
SPECIAL_ROWS = {"CENSUS": "census", "BLANK": "blank", "NULL": "null_votes"}


class Area:
    def __init__(self, name=""):
        self.name = name
        self.census = 0
        self.blank = 0
        self.null_votes = 0
        self.votes = Counter()  # candidacy label -> votes
        self.seats = Counter()  # candidacy label -> seats

    def add(self, other):
        self.census += other.census
        self.blank += other.blank
        self.null_votes += other.null_votes
        self.votes.update(other.votes)
        self.seats.update(other.seats)


def normalise(text):
    """Upper case, no accents, no punctuation: 'EAJ-PNV' -> 'EAJ PNV', 'B.N.G.' -> 'B N G'."""
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return " ".join(re.sub(r"[^A-Za-z0-9]+", " ", text).upper().split())


def load_parties(year):
    path = ROOT / "config" / f"parties-{year}.json"
    config = json.loads(path.read_text(encoding="utf-8"))
    for party in config["parties"]:
        party["patterns"] = [re.compile(p) for p in party["match"]]
    return config


def party_of(label, parties):
    """Party id for a candidacy label, or None. A label matching two parties is a configuration error."""
    key = normalise(label)
    found = [p["id"] for p in parties if any(r.fullmatch(key) for r in p["patterns"])]
    if len(found) > 1:
        sys.exit(f"'{label}' matches several parties in the config: {', '.join(found)}")
    return found[0] if found else None


# ---------------------------------------------------------------- Ministry fixed-width files

def read_ministry_zip(path):
    with zipfile.ZipFile(path) as archive:
        def lines(prefix):
            names = [n for n in archive.namelist() if re.fullmatch(prefix + r"\d{6}\.DAT", n)]
            if not names:
                sys.exit(f"No {prefix}*.DAT file in {path}")
            return io.TextIOWrapper(archive.open(names[0]), encoding="cp1252").read().splitlines()

        # candidacies are grouped under their national "accumulation" code (e.g. PSC under PSOE)
        siglas, national = {}, {}
        for line in lines("03"):
            siglas[line[8:14]] = line[14:64].strip()
            national[line[8:14]] = line[226:232]
        label = {code: siglas.get(national[code], siglas[code]) for code in siglas}

        municipalities = {}
        for line in lines("05"):
            if line[16:18] != "99":  # district rows duplicate the municipality total
                continue
            area = municipalities[line[11:16]] = Area(line[18:118].strip())
            area.census = int(line[149:157])
            area.blank = int(line[189:197])
            area.null_votes = int(line[197:205])
        for line in lines("06"):
            if line[14:16] == "99":
                municipalities[line[9:14]].votes[label[line[16:22]]] += int(line[22:30])

        # official province totals: they include votes cast from abroad (CERA), which no municipality has
        provinces = {}
        for line in lines("07"):
            code = line[11:13]
            if code == "99" or line[13] != "9":
                continue
            area = provinces[code] = Area(line[14:64].strip())
            area.census = int(line[85:93])
            area.blank = int(line[125:133])
            area.null_votes = int(line[133:141])
        for line in lines("08"):
            code = line[11:13]
            if code in provinces and line[13] == "9":
                provinces[code].votes[label[line[14:20]]] += int(line[20:28])
                provinces[code].seats[label[line[14:20]]] += int(line[28:33])
    return municipalities, provinces


# ---------------------------------------------------------------- long-format CSV

def read_csv(path):
    municipalities, provinces = {}, {}
    with open(path, encoding="utf-8-sig", newline="") as f:
        sample = f.read(4096)
        f.seek(0)
        reader = csv.DictReader(f, delimiter=";" if sample.count(";") > sample.count(",") else ",")
        missing = {"code", "party", "votes"} - set(reader.fieldnames or [])
        if missing:
            sys.exit(f"{path}: missing column(s) {', '.join(sorted(missing))}")
        seen = set()
        for row in reader:
            code, label = row["code"].strip(), row["party"].strip()
            if not code:
                continue
            if not code.isdigit() or len(code) > 5:
                sys.exit(f"{path} line {reader.line_num}: '{code}' is not an INE code")
            # spreadsheets drop leading zeros
            code = code.zfill(2) if len(code) <= 2 else code.zfill(5)
            if (code, label) in seen:
                sys.exit(f"{path} line {reader.line_num}: duplicate row for {code} / {label}")
            seen.add((code, label))
            target = provinces if len(code) == 2 else municipalities
            area = target.setdefault(code, Area())
            area.name = area.name or (row.get("name") or "").strip()
            votes = int(row["votes"] or 0)
            if label.upper() in SPECIAL_ROWS:
                setattr(area, SPECIAL_ROWS[label.upper()], votes)
            else:
                area.votes[label] = votes
                area.seats[label] = int(row.get("seats") or 0)
    return municipalities, provinces


# ---------------------------------------------------------------- names

SMALL_WORDS = {"de", "del", "la", "las", "el", "los", "les", "y", "i", "e", "d", "l", "da", "das", "do", "dos", "en", "a"}


def capitalised(name):
    """'SAN VICENTE DE LA SONSIERRA' -> 'San Vicente de la Sonsierra', for names with no better source."""
    words = re.split(r"([ /\-'’(]+)", name.lower())
    return "".join(w if i and w in SMALL_WORDS else w[:1].upper() + w[1:] for i, w in enumerate(words))


def write_names(election, municipalities):
    """Names written all in capitals are replaced by those of an earlier election, where it has the municipality."""
    known = {}
    for path in sorted((ROOT / "data" / "results").glob("*/municipalities.csv")):
        if path.parent.name < election:
            with open(path, encoding="utf-8", newline="") as f:
                known.update({row["code"]: row["name"] for row in csv.DictReader(f) if row["name"] != row["name"].upper()})
    for code, area in municipalities.items():
        if area.name and area.name == area.name.upper():
            area.name = known.get(code) or capitalised(area.name)


# ---------------------------------------------------------------- output

def aggregate(areas, key):
    out = defaultdict(Area)
    for code, area in areas.items():
        out[key(code)].add(area)
    return dict(out)


def write_level(path, areas, parties, with_seats):
    ids = [p["id"] for p in parties]
    columns = ["code", "name", "census", "voters", "valid_votes", "blank", "null_votes", "winner", "winner_share", "margin"]
    columns += ids + ["other"]
    if with_seats:
        columns += ["seats_" + i for i in ids + ["other"]]
    with open(path, "w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(columns)
        for code, area in sorted(areas.items()):
            votes, seats, others = Counter(), Counter(), Counter()
            for label, n in area.votes.items():
                party = party_of(label, parties)
                votes[party or "other"] += n
                seats[party or "other"] += area.seats[label]
                if not party:
                    others[label] += n
            cast = sum(area.votes.values())
            valid = cast + area.blank
            # the winner is a single candidacy: the sum of the small ones ("other") cannot win
            ranking = Counter({i: votes[i] for i in ids if votes[i]})
            ranking.update({"other:" + label: n for label, n in others.items() if n})
            top = ranking.most_common(2)
            if not top:
                winner, share, margin = "", "", ""
            else:
                second = top[1][1] if len(top) > 1 else 0
                winner = "tie" if top[0][1] == second else top[0][0].split(":")[0]
                share = round(100 * top[0][1] / valid, 2)
                margin = round(100 * (top[0][1] - second) / valid, 2)
            row = [code, area.name, area.census or "", valid + area.null_votes, valid, area.blank, area.null_votes, winner, share, margin]
            row += [votes[i] for i in ids + ["other"]]
            if with_seats:
                row += [seats[i] for i in ids + ["other"]]
            writer.writerow(row)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("election", help="year, e.g. 2023")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--zip", help="Ministry of the Interior zip with fixed-width .DAT files")
    source.add_argument("--csv", help="long-format CSV (code,party,votes[,name,seats])")
    parser.add_argument("--status", choices=["final", "provisional"], default="final")
    parser.add_argument("--source", default="Ministerio del Interior", help="credit shown under the maps")
    parser.add_argument("--as-of", help="time of a provisional count, such as 2026-11-30T03:12+01:00")
    args = parser.parse_args()

    config = load_parties(args.election)
    parties = config["parties"]
    municipalities, provinces = read_ministry_zip(args.zip) if args.zip else read_csv(args.csv)

    unknown = sorted(c for c in provinces if c not in PROVINCE_CCAA) + sorted(c for c in municipalities if c[:2] not in PROVINCE_CCAA)
    if unknown:
        sys.exit(f"Unknown province in code(s): {', '.join(unknown[:10])}")

    write_names(args.election, municipalities)

    derived_provinces = not provinces
    if derived_provinces:
        provinces = aggregate(municipalities, lambda code: code[:2])
    ccaa = aggregate(provinces, PROVINCE_CCAA.__getitem__)
    for code, area in {**provinces, **ccaa}.items():
        area.name = ""  # the geometry names provinces and comunidades

    levels = {"municipalities": municipalities, "provinces": provinces, "ccaa": ccaa}
    levels = {name: areas for name, areas in levels.items() if areas}
    if not levels:
        sys.exit("No results found in the input")

    out = ROOT / "data" / "results" / args.election
    out.mkdir(parents=True, exist_ok=True)
    for name in ["municipalities", "provinces", "ccaa"]:
        (out / f"{name}.csv").unlink(missing_ok=True)
    with_seats = any(sum(a.seats.values()) for a in provinces.values())
    for name, areas in levels.items():
        write_level(out / f"{name}.csv", areas, parties, with_seats and name != "municipalities")

    totals = Area()
    for area in provinces.values():
        totals.add(area)
    labels = Counter(totals.votes)
    matched = {party_of(label, parties) for label in labels}
    meta = {
        "election": args.election,
        "title": config["title"],
        "titleEs": config.get("titleEs", config["title"]),
        "status": args.status,
        "source": args.source,
        **({"asOf": args.as_of} if args.as_of else {}),
        "generated": datetime.now().astimezone().isoformat(timespec="minutes"),
        "levels": list(levels),
        "seats": with_seats,
        "provinceTotals": "sum of municipalities" if derived_provinces else
            "official (includes overseas votes)" if args.status == "final" else "official (before the count of votes from abroad)",
        "areas": {name: len(areas) for name, areas in levels.items()},
        "parties": [{k: p[k] for k in ("id", "label", "color")} for p in parties if p["id"] in matched],
        "otherColor": config.get("otherColor", "#bdbdbd"),
    }
    (out / "meta.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")

    # list the elections the viewer can offer
    index = sorted(p.parent.name for p in out.parent.glob("*/meta.json"))
    (out.parent / "index.json").write_text(json.dumps(index) + "\n", encoding="utf-8", newline="\n")

    # report, so that a party missing from the config is noticed
    total = sum(labels.values()) or 1
    print(f"{args.election}: " + ", ".join(f"{len(a)} {n}" for n, a in levels.items()) + f" -> {out.relative_to(ROOT)}")
    print("Largest candidacies (-> party id in config):")
    for label, n in labels.most_common(20):
        print(f"  {100 * n / total:6.2f}%  {n:>10}  {label}  -> {party_of(label, parties) or 'other'}")
    absent = [p["id"] for p in parties if p["id"] not in matched]
    if absent:
        print("Configured parties with no matching candidacy:", ", ".join(absent))


if __name__ == "__main__":
    main()
