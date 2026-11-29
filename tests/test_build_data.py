import csv
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

INPUT = """code;name;party;votes;seats
8001;Abrera;PSC;60;
8001;Abrera;PP;30;
8001;Abrera;Local list;5;
8001;Abrera;BLANK;5;
8001;Abrera;NULL;2;
8001;Abrera;CENSUS;200;
08002;Aguilar;PP;10;
08002;Aguilar;PSC;10;
"""


class BuildFromCsv(unittest.TestCase):
    def setUp(self):
        # run on a copy of the project, so that real results are never touched
        self.dir = Path(tempfile.mkdtemp())
        for name in ("scripts", "config"):
            shutil.copytree(ROOT / name, self.dir / name)
        self.addCleanup(shutil.rmtree, self.dir)

    def build(self, text):
        path = self.dir / "input.csv"
        path.write_text(text, encoding="utf-8")
        command = [sys.executable, self.dir / "scripts" / "build_data.py", "2026", "--csv", path, "--status", "provisional"]
        return subprocess.run(command, capture_output=True, text=True)

    def rows(self, level):
        with open(self.dir / "data" / "results" / "2026" / f"{level}.csv", encoding="utf-8", newline="") as f:
            return {row["code"]: row for row in csv.DictReader(f)}

    def test_municipalities_are_aggregated(self):
        result = self.build(INPUT)
        self.assertEqual(result.returncode, 0, result.stderr)
        abrera = self.rows("municipalities")["08001"]  # leading zero restored
        self.assertEqual(
            (abrera["psoe"], abrera["pp"], abrera["other"], abrera["valid_votes"], abrera["voters"]),
            ("60", "30", "5", "100", "102"),
        )
        self.assertEqual((abrera["winner"], abrera["winner_share"], abrera["margin"]), ("psoe", "60.0", "30.0"))
        self.assertEqual(self.rows("municipalities")["08002"]["winner"], "tie")
        self.assertEqual(self.rows("provinces")["08"]["psoe"], "70")
        self.assertEqual(self.rows("ccaa")["09"]["valid_votes"], "120")
        meta = json.loads((self.dir / "data" / "results" / "2026" / "meta.json").read_text(encoding="utf-8"))
        self.assertEqual(meta["status"], "provisional")
        self.assertEqual([p["id"] for p in meta["parties"]], ["psoe", "pp"])

    def test_province_only_input(self):
        result = self.build("code,party,votes,seats\n28,PP,10,2\n28,VOX,5,1\n")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.rows("provinces")["28"]["seats_pp"], "2")
        self.assertFalse((self.dir / "data" / "results" / "2026" / "municipalities.csv").exists())

    def test_duplicate_row_is_rejected(self):
        result = self.build("code,party,votes\n28,PP,10\n28,PP,11\n")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("duplicate", result.stderr)


class Published2023(unittest.TestCase):
    def test_official_totals(self):
        for level in ("provinces", "ccaa"):
            with open(ROOT / "data" / "results" / "2023" / f"{level}.csv", encoding="utf-8", newline="") as f:
                rows = list(csv.DictReader(f))
            seats = {party: sum(int(r["seats_" + party]) for r in rows) for party in ("pp", "psoe", "vox", "sumar")}
            self.assertEqual(seats, {"pp": 137, "psoe": 121, "vox": 33, "sumar": 31})
            self.assertEqual(sum(int(r[k]) for r in rows for k in r if k.startswith("seats_")), 350)


if __name__ == "__main__":
    unittest.main()
