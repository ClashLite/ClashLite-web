"""Offline tests. These deliberately small fixtures are never published as measurements."""
from copy import deepcopy
from contextlib import redirect_stderr, redirect_stdout
from importlib.util import find_spec
import io
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import Mock, patch
from urllib.error import HTTPError

import benchmarks
import community
import explore
import previews
from public_source import PublicRepo, sha
import publish_content as publish
import sync_content as sync


def saved(kind):
    return json.loads((sync.ROOT / "data" / (kind + ".json")).read_bytes())


def release(tag="v1.2.3", targets=("windows-x64-setup.exe",), **changes):
    def asset(target):
        name = "ClashLite-" + tag[1:] + "-" + target
        return dict(name=name, size=1234, state="uploaded", digest="sha256:" + "a" * 64,
                    browser_download_url=explore.RELEASES + tag + "/" + name)

    row = dict(tag_name=tag, published_at="2027-01-01T12:34:56Z", draft=False, prerelease="-" in tag,
               assets=list(map(asset, targets)))
    return {**row, **changes}


def cpui(**changes):
    return {**release("v1.3.0-alpha.1", ("macos-x64.dmg", "android-arm64-v8a.apk"), body="CPUI 体验包"),
            **changes}


class ReleaseTests(unittest.TestCase):
    def test_all_formats_and_partial_release_history(self):
        self.assertEqual(len(explore.PACKAGES), 19)
        all_assets = release(targets=explore.PACKAGES)
        data = explore.experiments([all_assets, cpui()])
        self.assertEqual(set(data["sizes"][0][2]), set(explore.PACKAGES))
        self.assertEqual(set(data["cpui"]["files"]), {"macos-x64.dmg"})
        new = release("v1.2.4", ["android-x86_64.apk"])
        result = explore.experiments([new], data)
        self.assertEqual(len(result["sizes"]), 2)
        self.assertEqual(result["sizes"][0], data["sizes"][0])
        self.assertEqual(result["cpui"], data["cpui"])
        self.assertEqual(result, explore.experiments([new], result))
        self.assertEqual(len(explore.experiments([release()], result)["sizes"][0][2]), 19)

    def test_unrelated_release_and_draft_attachments(self):
        data = explore.experiments([release(), cpui()])
        wrong = [
            release("v2.0.0-beta.2", body="CPUI"), release("v4.2.5-alpha.2", body="Other"),
            release("v3.0.0", draft=True), release("v3.0.0", prerelease=True),
            release("v4.1.0-alpha.1", body="## 本版更新\n[Android]: 不含 CPUI"),
            release("v4.1.0-alpha.2", ["android-arm64-v8a.apk"], body="CPUI"),
            release("v1.2.3-rc.1", prerelease=False), release("v7.2.1", published_at=None),
        ]
        self.assertEqual(explore.experiments([release(), *wrong], data), data)
        for change in [dict(state="new"), dict(name="bad"), dict(browser_download_url="https://example.invalid"),
                       dict(size=True), dict(size=-1), dict(size=2**31), dict(digest="sha256:0")]:
            item = cpui()
            item["assets"][0].update(change)
            self.assertFalse(list(explore.offers([item])))
        dup = release()
        dup["assets"] *= 2
        self.assertFalse(list(explore.offers([dup])))
        for rows in ([], [cpui(draft=True)], [release(), release()]):
            with self.assertRaises(ValueError):
                explore.experiments(rows, data)

    def test_stable_screenshots_only(self):
        manifest = [dict(platform=k, version="1.2.3", version_channel=["stable", "beta"])
                    for k in ("windows", "android")]
        current = release(targets=["windows-x64.zip", "android-arm64-v8a.apk"])
        self.assertEqual(previews.targets([current, cpui()], manifest),
                         {"android": "v1.2.3", "home": "v1.2.3"})
        for group in ([cpui()], [release()], [release(draft=True)]):
            with self.assertRaises(ValueError):
                previews.targets(group, manifest)
        with self.assertRaises(ValueError):
            PublicRepo.stable(Mock(), "v1.3.0-alpha.2")
        with self.assertRaises(ValueError):
            PublicRepo.read(Mock(), "a" * 40, "../private")

    @unittest.skipUnless(find_spec("PIL"), "Image decoder installed by sync-content CI")
    def test_real_images_and_corrupt_pair(self):
        from PIL import Image
        files = {n: (sync.ROOT / "assets" / n).read_bytes() for n in previews.NAMES}
        self.assertEqual(len(previews.validate(files)), 8)
        bad = dict(files)
        name = previews.NAMES[0]
        del bad[name]
        with self.assertRaises(ValueError):
            previews.validate(bad)
        stream = io.BytesIO()
        Image.new("RGB", (700, 500)).save(stream, format="WEBP")
        for data in [b"", b"GIF89a", files[name][:-1], files[previews.NAMES[1]], stream.getvalue()]:
            with self.assertRaises(ValueError):
                previews.validate({**files, name: data})


def report(platform="android"):
    columns = benchmarks.COLUMNS[platform]
    values = {"android": "10,20,30", "macos": "1,2,3,6", "windows": "1.2,2,3.2,3,4,7"}[platform]
    data = ("phase,sample," + columns[1] + "\n" + "".join(
        f"{p},{i},{values}\n" for p in ("open", "closed") for i in (1, 2))).encode()
    phrase = dict(zh="仅用于离线单测", en="Synthetic test only")
    meta = dict(schema=1, approved=True, platform=platform, os=platform + " 1", version="1.0.0",
                device="Fixture", build="test", core="test", date="2027-01-01", metric=columns[0],
                interval_s=1, method=phrase, profile=phrase, network=phrase, sha256=sha(data),
                groups=[dict(phase=k, label=phrase, count=2) for k in ("open", "closed")])
    return meta, data


class ReportTests(unittest.TestCase):
    def test_series_have_platform_specific_meanings(self):
        for system in benchmarks.COLUMNS:
            m, raw = report(system)
            self.assertEqual(benchmarks.validate(m, raw, m["date"]), raw.decode())
            for fields in [dict(approved=False), dict(metric="rss"), dict(device=""), dict(interval_s=0),
                           dict(os="Other"), dict(build=""), dict(version="unversioned"), dict(core=None),
                           dict(profile={"zh": "缺英文"}), dict(sha256="bad"), dict(date="2027-01-02"),
                           dict(method={"zh": "<script>", "en": "test"}), dict(unknown="key")]:
                with self.subTest(system=system, fields=fields), self.assertRaises(ValueError):
                    benchmarks.validate({**m, **fields}, raw, m["date"])

    def test_csv_validation(self):
        m, raw = report()
        for row in [b"", raw.replace(b"ui_pss", b"rss"), raw.replace(b",30", b",999"),
                    raw.replace(b",10,", b",-2,"), raw.replace(b",20,", b",NaN,"),
                    raw.replace(b",20,", b",1e6,"), raw.replace(b"open,2", b"open,1"),
                    raw.replace(b"closed,1", b"closed,1,2"), raw[:-16]]:
            with self.assertRaises(ValueError):
                benchmarks.validate(dict(m, sha256=sha(row)), row, m["date"])

    def test_reports_added_once_and_old_conditions_remain(self):
        previous = saved("benchmarks")
        repo = Mock(head="b" * 40)
        m, raw = report()
        path = "docs/benchmarks/2027-01-01-unit-tests/report.json"
        repo.files.return_value = [path, "docs/benchmarks/other/report.json"]
        def read(rev, name, *args):
            if name == path:
                return sync.pack(m)
            if name == path.replace("report.json", "samples.csv"):
                return raw
            raise ValueError
        repo.read.side_effect = read
        m["approved"] = False
        self.assertEqual(benchmarks.refresh(repo, previous), previous)
        m["approved"] = True
        data = benchmarks.refresh(repo, previous)
        sync.check_benchmarks(data, previous)
        self.assertEqual(data["reports"]["2027-01-01-unit-tests"]["meta"]["device"], "Fixture")
        self.assertEqual(data["android"], previous["android"])
        repo.head = "c" * 40
        self.assertEqual(benchmarks.refresh(repo, data), data)
        with self.assertRaises(ValueError):
            sync.check_benchmarks(dict(data, android="abc"), previous)


def board_item():
    return {"content_type": "Issue", "content": {"title": "Test", "body": "unused",
            "html_url": "https://github.com/ClashLite/Clash-Lite/issues/73"},
            "fields": [{"name": name, "value": None} for name in community.FIELDS]}


def public_api(path, **params):
    if path.endswith("/repos"):
        return [{"name": k, "fork": k == ".github", "archived": k == "scoop-bucket"}
                for k in community.REPOS] + [{"name": "unused"}]
    if path.endswith("/contributors"):
        return [{"type": "User", "login": "test", "contributions": 1, "id": 42, "email": "unused"},
                {"type": "Bot", "login": "robot", "contributions": 2, "id": 24}]
    if path.endswith("/fields"):
        return [{"id": i, "name": k} for i, k in enumerate(community.FIELDS, 1)]
    if path.endswith("/items"):
        return [board_item(), board_item()]
    raise AssertionError(path)


class SyncTests(unittest.TestCase):
    def test_protected_items_and_contributors(self):
        data = saved("community")
        updated = community.refresh(data, "contributors", public_api)
        sync.check_community(updated)
        self.assertEqual(updated["items"], data["items"])
        self.assertEqual({u["id"] for u in updated["contributors"]}, {42})
        self.assertNotIn("unused", json.dumps(updated["contributors"]))
        self.assertFalse({".github", "scoop-bucket"} & updated["contributors"][0]["repos"].keys())
        changed = community.refresh(updated, "roadmap", public_api)
        self.assertEqual(len(changed["items"]), 1)
        self.assertNotIn("unused", str(changed["items"]))
        self.assertEqual(changed["contributorsUpdated"], updated["contributorsUpdated"])
        self.assertIs(community.refresh(changed, "roadmap", public_api, now="later"), changed)
        for extra in (dict(content_type="DraftIssue"), dict(is_archived=True), dict(archived_at="date")):
            self.assertIsNone(community.public_item({**board_item(), **extra}))
        for extra in (dict(private=True), dict(repository=dict(private=True)), dict(draft=True)):
            row = board_item()
            row["content"].update(extra)
            self.assertIsNone(community.public_item(row))
        with self.assertRaises(ValueError):
            community.refresh(data, "contributors", lambda *args, **kwargs: [])

    def test_rate_limits_timeouts_empty_and_malformed(self):
        for problem in (TimeoutError(), HTTPError("https://example.invalid", 429, "", {}, None), None, "bad"):
            def fetch(path, **params):
                if path.endswith("/items"):
                    if isinstance(problem, Exception):
                        raise problem
                    return [] if problem is None else [problem]
                return public_api(path, **params)
            with redirect_stderr(io.StringIO()), redirect_stdout(io.StringIO()):
                files, errors = sync.generate(sync.Sources(fetch=fetch), ["roadmap", "contributors"])
            self.assertEqual(errors, ["roadmap"])
            data = json.loads(files["data/community.json"])
            self.assertEqual(data["items"], saved("community")["items"])
            self.assertEqual(data["contributors"][0]["login"], "test")

    def test_run_twice_preserves_exact_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            fixture = sync.Sources(web=root, fetch=public_api)
            sync.write(root, {"data/community.json": sync.pack(saved("community"))})
            with redirect_stdout(io.StringIO()):
                a, errors = sync.generate(fixture, ["contributors", "roadmap"])
                self.assertTrue(a)
                self.assertFalse(errors)
                sync.write(root, a)
                b, errors = sync.generate(fixture, ["contributors", "roadmap"])
                self.assertEqual((b, errors), ({}, []))
                self.assertEqual(publish.candidates(root), a)

    def test_reject_unapproved_paths_and_roll_back_writes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            keep = root / "data/community.json"
            sync.write(root, {"data/community.json": b"original"})
            for path in ("update.json", "../test.py", "assets/icon.svg", "index.html", "data/notes.json"):
                with self.assertRaises(ValueError):
                    sync.validate(root, {path: b"no"})
                with self.assertRaises(ValueError):
                    sync.write(root, {"data/community.json": b"changed", path: b"no"})
                self.assertEqual(keep.read_bytes(), b"original")
            (root / "script.py").write_bytes(b"unexpected")
            with self.assertRaises(ValueError):
                publish.candidates(root)

    def test_concurrent_upstream_changes_are_not_committed(self):
        sha1, sha2 = "a"*40, "b"*40
        for calls in ([sha2], [sha1, "Dev"], [sha1, "main", "", sha2], [sha1, "main", "", sha1, sha2]):
            git = Mock(side_effect=calls)
            with self.assertRaises(RuntimeError):
                publish.ensure_base(sha1, git)
            self.assertNotIn("push", str(git.call_args_list))
        publish.ensure_base(sha1, Mock(side_effect=[sha1, "main", "", sha1, sha1]))

    def test_pages_requires_both_exact_commit_and_deployed_bytes(self):
        rev = "c"*40
        stale = dict(commit="b"*40, status="built")
        ok = dict(commit=rev, status="built")
        paths = {"data/community.json": b"sample"}
        api = Mock(side_effect=[stale, dict(ok, status="building"), ok, ok])
        check = Mock(side_effect=[False, True])
        with redirect_stdout(io.StringIO()):
            publish.deploy(rev, paths, api, check, lambda _: None, attempts=4)
        self.assertTrue(all(call.args == ("GET", "/latest") for call in api.call_args_list))
        self.assertEqual(check.call_count, 2)
        for state in (stale, ok, dict(ok, status="errored")):
            with self.assertRaises(RuntimeError):
                publish.deploy(rev, paths, Mock(return_value=state), Mock(return_value=False), Mock(), attempts=2)

    def test_missing_pages_build_requests_one_then_verifies(self):
        rev = "a"*40
        good = dict(commit=rev, status="built")
        paths = {"data/benchmarks.json": b"updated"}
        for state, retry in ((dict(commit="b"*40, status="built"), False), (good, True)):
            api = Mock(side_effect=[state] * 4 + [{}, good])
            verify = Mock(return_value=True)
            with redirect_stdout(io.StringIO()):
                publish.deploy(rev, paths, api, verify, Mock(), attempts=2, retry=retry)
            self.assertEqual(sum(call.args == ("POST", "") for call in api.call_args_list), 1)
            verify.assert_called_once_with("data/benchmarks.json", b"updated", rev)

    def test_dropped_http_content_and_overlapping_names(self):
        with patch.object(publish, "urlopen") as get:
            response = get.return_value.__enter__.return_value
            response.status = 200
            response.read.return_value = b"stale"
            self.assertFalse(publish.live("data/community.json", b"new", "a"*40))
        with self.assertRaises(ValueError):
            sync.check_community(dict(saved("community"), token="forbidden"))


class RulesTests(unittest.TestCase):
    def test_find_latest_valid_commits(self):
        source = Mock(head="c"*40)
        source.git.return_value = b"c\nb\na\n"
        existing = saved("rules")
        with patch.object(explore, "catalog", side_effect=[ValueError("bad"), *existing]):
            self.assertEqual(explore.latest_rules(source), existing)
        with patch.object(explore, "catalog", side_effect=[ValueError("bad"), ValueError("bad"), existing[0]]):
            with self.assertRaises(ValueError):
                explore.latest_rules(source)
        source.git.side_effect = [b"b\na\n", None]
        with patch.object(explore, "catalog", side_effect=existing):
            with self.assertRaises(ValueError):
                explore.latest_rules(source, existing)

    @unittest.skipUnless(find_spec("yaml"), "DNS parser installed by sync-content CI")
    def test_rule_manifest_digest_paths_dns_counts_and_apps(self):
        source = Mock()
        source.git.return_value = b"2027-01-01\n"
        files = {}
        def store(name, content, **props):
            files[name] = content.encode()
            return dict(path=name, sha256=sha(files[name]), **props)
        manifest = {"schema": 1, "presets": {}, "applications": {}}
        for area in ("private", "china", "international"):
            store(f"rules/{area}.yaml", f"payload:\n- DOMAIN-SUFFIX,{area}.test\n")
        for key, cn, rest in [("mainland", "DIRECT", "PROXY"), ("overseas", "PROXY", "DIRECT")]:
            dns = store(f"dns/{key}.yaml", saved("rules")[0]["dns"][key])
            manifest["presets"][key] = store(f"presets/{key}.yaml",
                "rules:\n- DOMAIN-SUFFIX,private.test,DIRECT\n"
                f"- DOMAIN-SUFFIX,china.test,{cn}\n- DOMAIN-SUFFIX,international.test,{rest}\n"
                f"- GEOSITE,cn,{cn}\n- GEOIP,CN,{cn}\n- MATCH,{rest}\n", count=6, dns=dns)
        manifest["applications"]["windows"] = store("applications/windows.yaml",
                                                      "china:\n- test.exe\ninternational:\n- test2.exe\n", count=2)
        source.read.side_effect = lambda rev, path: files[path]
        files["manifest.json"] = sync.pack(manifest)
        self.assertEqual(explore.catalog("a"*40, source)["count"], 6)
        for props in ("app", "schema", "preset", "path", "hash", "dns", "dns-state", "count", "domain"):
            broken = deepcopy(manifest)
            item = broken["presets"]["mainland"]
            if props == "app":
                broken["applications"]["windows"]["count"] += 1
            elif props == "schema":
                broken["schema"] = 0
            elif props == "preset":
                del broken["presets"]["overseas"]
            elif props == "path":
                item["path"] = "../other.yaml"
            elif props == "hash":
                item["sha256"] = "0"*64
            elif props == "dns":
                item["dns"]["sha256"] = "0"*64
            elif props == "dns-state":
                item["dns"] = store("dns/mainland.yaml", "dns:\n  enable: false\n")
            elif props == "count":
                item["count"] += 1
            elif props == "domain":
                store("rules/china.yaml", "payload:\n- MATCH,unknown\n")
            files["manifest.json"] = sync.pack(broken)
            with self.subTest(fault=props), self.assertRaises(ValueError):
                explore.catalog("a"*40, source)
            files["dns/mainland.yaml"] = saved("rules")[0]["dns"]["mainland"].encode()


if __name__ == "__main__":
    unittest.main()
