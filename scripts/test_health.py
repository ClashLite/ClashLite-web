"""Offline contracts for the static health report. No tokens or network required."""
import hashlib
import json
import unittest
from datetime import datetime, timedelta, timezone

import health
from health import Probe, collect, problems, record
from release_checks import (
    BREW, HANDOFF, MANIFEST, SCOOP, base_url, checksum_map,
    check_platform, expected, key, package_manager, select,
)


def text(value):
    content = value if isinstance(value, str) else json.dumps(value)
    return Probe(200, 10, len(content), content, hashlib.sha256(content.encode()).hexdigest())


def fixture(platform="windows", tag="v1.2.3"):
    """Build just the requested platform, for a release with a unified checksum list."""
    files, rows, probes = [], [], {}
    for arch, ext, name in expected(tag, platform):
        url = base_url(tag) + name
        digest = hashlib.sha256(name.encode()).hexdigest()
        size = 8200000
        files.append({"name": name, "browser_download_url": url, "digest": "sha256:"+digest,
                      "size": size, "state": "uploaded"})
        probes[url] = Probe(206, 100, size)
        if ext != "tar.gz":
            rows.append({"platform": platform, "url": url, "size": size, "sha256": digest,
                         "version": tag[1:], "version_channel": ["stable", "beta"],
                         "abis": {"arm64": ["arm64", "aarch64"], "x64": ["x86_64", "x64"]}.get(arch, [arch]),
                         "channels": [ext.lower() if ext in ("zip", "deb", "rpm", "AppImage") else "*"]})
    checksum = text("".join(f"{f['digest'][7:]}  {f['name']}\n" for f in files))
    url = base_url(tag) + "SHA256SUMS.txt"
    files.append({"name": "SHA256SUMS.txt", "state": "uploaded", "digest": "sha256:"+checksum.sha256,
                  "browser_download_url": url})
    probes[url] = checksum
    return {"tag_name": tag, "prerelease": False, "draft": False, "assets": files}, rows, probes


class Releases(unittest.TestCase):
    def test_platforms_and_channel_order(self):
        for name, amount in [("windows", 4), ("macos", 2), ("linux", 10), ("android", 1)]:
            release, rows, probes = fixture(name)
            checked = check_platform(name, [release], rows, probes)
            self.assertEqual((len(checked["files"]), checked["issues"]), (amount, []))
        tags = [{"tag_name": t, "draft": False} for t in
                ("v0.9.8", "v0.9.9", "v0.9.9-fix", "v0.9.10-alpha.2", "v0.9.10-rc.1", "../")]
        self.assertFalse(key(tags[-1]))
        self.assertEqual(select(tags, False)[0][0]["tag_name"], "v0.9.9-fix")
        self.assertEqual(select(tags, True)[0][0]["tag_name"], "v0.9.10-rc.1")

    def test_android_is_independent(self):
        desktop, _, _ = fixture()
        mobile, _, _ = fixture("android", "v1.2.2")
        self.assertEqual(select([mobile, desktop], False)[1], [mobile])
        self.assertEqual(len(list(expected("v1.2.3", "android", {"SHA256SUMS-android.txt"}))), 1)

    def test_arm64_only_with_shared_or_separate_checksums_and_legacy_splits(self):
        tag = "v1.2.3-fix"
        for names in (set(), {"SHA256SUMS.txt"}, {"SHA256SUMS-android.txt"}):
            self.assertEqual([a for a, _, _ in expected(tag, "android", names)], ["arm64-v8a"])
        names = {"ClashLite-1.2.3-fix-android-x86_64.apk"}
        self.assertEqual([a for a, _, _ in expected(tag, "android", names)], ["arm64-v8a", "x86_64"])
        release, rows, probes = fixture("android", tag)
        self.assertEqual(check_platform("android", [release], rows, probes)["status"], "ok")
        release["assets"].pop(0)
        self.assertIn("asset", check_platform("android", [release], rows, probes)["issues"])

    def test_missing_wrong_size_and_bad_hash(self):
        release, rows, probes = fixture()
        release["assets"].pop(0)
        probes[rows[1]["url"]].size += 1
        rows[2]["sha256"] = "f"*64
        probes[rows[3]["url"]].sha256 = "1"*64
        issues = check_platform("windows", [release], rows, probes)["issues"]
        self.assertEqual(set(issues), {"asset", "download", "manifest", "hash"})

    def test_bad_checksum_list_and_abi(self):
        release, rows, probes = fixture()
        rows[0]["abis"] = ["arm64"]
        item = "a"*64+"  file.exe\n"
        self.assertFalse(checksum_map(item*2))
        probes[base_url("v1.2.3")+"SHA256SUMS.txt"] = text(item*2)
        self.assertEqual(set(check_platform("windows", [release], rows, probes)["issues"]),
                         {"hash", "manifest", "sums"})

    def test_growth_review(self):
        release, rows, probes = fixture()
        old, _, _ = fixture(tag="v1.2.2")
        old["assets"][0]["size"] = 4000000
        result = check_platform("windows", [release, old], rows, probes)
        self.assertEqual((result["status"], result["issues"]), ("warn", ["growth"]))

    def test_scoop_architectures_and_version(self):
        release, rows, _ = fixture()
        recipe = {"version": "1.2.3", "architecture": {arch: {"hash": row["sha256"], "url": row["url"]}
                  for arch, row in zip(("64bit", "arm64"), rows[1::2])}}
        self.assertEqual(package_manager("scoop", text(recipe), release)["status"], "ok")
        recipe["architecture"]["arm64"]["hash"] = rows[1]["sha256"]
        self.assertIn("hash", package_manager("scoop", text(recipe), release)["issues"])
        recipe["version"] = "1.2.2"
        self.assertEqual(package_manager("scoop", text(recipe), release)["status"], "warn")

    def test_homebrew_links(self):
        release, rows, _ = fixture("macos")
        recipe = ('version "1.2.3"\narch arm: "arm64", intel: "x64"\n'
                  f'sha256 arm: "{rows[1]["sha256"]}", intel: "{rows[0]["sha256"]}"\n'
                  'url "https://github.com/ClashLite/Clash-Lite/releases/download/v#{version}/'
                  'ClashLite-#{version}-macos-#{arch}.dmg"')
        self.assertEqual(package_manager("homebrew", text(recipe), release)["status"], "ok")
        broken = recipe.replace("macos", "linux")
        self.assertIn("recipe", package_manager("homebrew", text(broken), release)["issues"])

    def test_handoff_must_not_replace_main_apk(self):
        release, rows, _ = fixture("android", "v0.6.2")
        row = dict(rows[0], url=HANDOFF)
        release["assets"][0]["browser_download_url"] = HANDOFF
        probes = {health.HANDOFF_API: text(release), HANDOFF: Probe(206, size=row["size"])}
        self.assertTrue(health.handoff_matches([row], probes))
        self.assertFalse(health.handoff_matches([row, row], probes))
        self.assertFalse(health.handoff_matches([dict(row, sha256="a"*64)], probes))

    def test_network_failure_never_reports_success(self):
        failed = collect(fetcher=lambda *args: Probe(error="network"))
        self.assertEqual(failed["channels"], {})
        self.assertEqual(failed["services"]["desktop"]["status"], "unknown")
        self.assertTrue(list(problems(failed)))

    def test_bad_docs_or_manifest(self):
        release, rows, probes = fixture()
        probes.update({health.INDEX: text([release]), health.LATEST: text(release),
                       MANIFEST: text([dict(rows[0], url={})]), SCOOP: text("invalid"), BREW: text("")})
        report = collect(fetcher=lambda url, mode="text": probes.get(url, Probe(code=404)))
        checks = report["channels"]["stable"]["checks"]
        self.assertFalse(checks["readme"])
        self.assertFalse(checks["manifest"])
        self.assertFalse(checks["web"])


class History(unittest.TestCase):
    def test_no_backfill_partial_day_unknown_recovery_and_expiration(self):
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)

        def sample(state, previous, days=0):
            snap = {"version": 1, "source": "local", "services": {"web": {"status": state, "issues": [], "http": []}}}
            return record(snap, previous, start+timedelta(days=days))

        first = sample("ok", {})
        self.assertEqual(list(first["history"]), ["2026-01-01"])
        partial = sample("fail", first)
        self.assertEqual(partial["history"]["2026-01-01"]["web"], [1, 2])
        unknown = sample("unknown", partial, 1)
        self.assertNotIn("end", unknown["events"][0])
        recovered = sample("ok", unknown, 2)
        self.assertEqual(recovered["events"][0]["end"], "2026-01-03T00:00:00Z")
        old = sample("ok", recovered, 95)
        self.assertEqual(len(old["history"]), 1)
        self.assertFalse(old["events"])


if __name__ == "__main__":
    unittest.main()
