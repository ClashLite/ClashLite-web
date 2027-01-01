"""Offline checks for bundled samples and GitHub release metadata."""
import csv
import io
import json
from statistics import median
import unittest

import explore


def snapshot(name):
    return json.loads((explore.ROOT / "data" / f"{name}.json").read_bytes())


class ExploreTests(unittest.TestCase):
    def test_desktop_reports(self):
        samples = snapshot("benchmarks")
        windows = list(csv.DictReader(io.StringIO(samples["windows"])))
        mac = list(csv.DictReader(io.StringIO(samples["macos"])))
        for phase, private, commit, footprint in [("open", 40, 45, 55.2), ("tray", 18.6, 31.4, 20.2)]:
            rows = [r for r in windows if r["phase"] == phase]
            self.assertEqual(len(rows), 12)
            for key, value in [("private", private), ("commit", commit)]:
                self.assertEqual(median(float(r[f"total_{key}_mib"]) for r in rows), value)
            rows = [r for r in mac if r["phase"] == phase]
            self.assertEqual(len(rows), 12)
            self.assertEqual(round(median(int(r["total_bytes"]) for r in rows) / 2**20, 1), footprint)
        startup = list(csv.DictReader(io.StringIO(samples["startup"])))
        self.assertEqual(len(startup), 5)
        self.assertEqual(median(float(r["present_ms"]) for r in startup), 230.94)

    def test_android_results(self):
        groups = {}
        for row in csv.DictReader(io.StringIO(snapshot("benchmarks")["android"])):
            total = int(row["ui_pss_kib"]) + int(row["vpn_pss_kib"])
            self.assertEqual(total, int(row["total_pss_kib"]))
            groups.setdefault((row["build"], row["phase"]), []).append(total / 1024)
        self.assertEqual(len(groups), 11)
        for values in groups.values():
            self.assertEqual(len(values), 5)
        for phase, before, after in [("connected_grid", 152.6, 129.2), ("remove_task", 113.5, 45.9)]:
            self.assertEqual(round(median(groups["before", phase]), 1), before)
            self.assertEqual(round(median(groups["after", phase]), 1), after)

    def test_release_snapshot(self):
        data = snapshot("experiments")
        dates = [date for _, date, _ in data["sizes"]]
        self.assertEqual(dates, sorted(dates))
        formats = set()
        for tag, _, packages in data["sizes"]:
            self.assertRegex(tag, r"^v\d+\.\d+\.\d+(?:-fix)?$")
            formats.update(packages)
            self.assertTrue(all(size > 0 for size in packages.values()))
        historical = {"windows-x64-setup.exe", "windows-arm64-setup.exe", "macos-arm64.dmg",
                      "macos-x64.dmg", "linux-x64.deb", "linux-arm64.deb", "android-arm64-v8a.apk"}
        self.assertTrue(historical <= formats <= set(explore.PACKAGES))
        self.assertEqual(len(data["sizes"]), len({row[0] for row in data["sizes"]}))
        self.assertRegex(data["cpui"]["tag"], r"^v\d+\.\d+\.\d+-alpha\.\d+$")
        for size, digest in data["cpui"]["files"].values():
            self.assertGreater(size, 0)
            self.assertRegex(digest, "^[0-9a-f]{64}$")

    def test_guard_preview_assets(self):
        target = explore.PACKAGES[0]
        name = "ClashLite-1.2.3-" + target
        asset = dict(name=name, state="uploaded", size=100, digest="sha256:" + "a" * 64,
                     browser_download_url=explore.RELEASES + "v1.2.3/" + name)
        release = dict(tag_name="v1.2.3", assets=[asset])
        self.assertEqual(explore.asset(release, target), [100, "a" * 64])
        for change in [dict(digest=None), dict(size=0), dict(state="new"),
                       dict(browser_download_url="https://example.org/" + name)]:
            self.assertIsNone(explore.asset(dict(release, assets=[dict(asset, **change)]), target))

    def test_rule_catalog(self):
        snapshots = snapshot("rules")
        self.assertEqual(len(snapshots), 2)
        self.assertNotEqual(snapshots[0]["rev"], snapshots[1]["rev"])
        for record in snapshots:
            self.assertRegex(record["rev"], "^[a-f0-9]{40}$")
        for config in snapshots:
            rows = [v for area in ("private", "china", "international") for _, items in config[area]
                    for v in items]
            self.assertEqual(len(rows), len(set(rows)))
            self.assertEqual(len(rows) + 3, config["count"])
            self.assertEqual(set(config["dns"]), {"mainland", "overseas"})
        self.assertTrue({"windows", "macos", "linux"} <= set(snapshots[0]["apps"]) <= explore.PLATFORMS)
