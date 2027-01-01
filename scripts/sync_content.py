"""Refresh independent public website data sources. Default invocation is read-only."""
from __future__ import annotations

import argparse
from dataclasses import dataclass
from datetime import date, datetime
import json
import os
from pathlib import Path
import re
import sys
import tempfile

import benchmarks
import community
import explore
import previews
from public_source import PublicRepo

ROOT = explore.ROOT
DATA = {"data/" + name + ".json" for name in ("community", "benchmarks", "rules", "experiments", "previews")}
ALLOWED = DATA | previews.PATHS
FREQUENT = ("roadmap", "rules", "experiments")
SCOPES = {"frequent": FREQUENT, "release": ("experiments", "previews"),
          "all": (*FREQUENT, "contributors", "benchmarks", "previews")}
SCOPES.update({item: (item,) for item in SCOPES["all"]})


def require(condition):
    if not condition:
        raise ValueError("Invalid or incomplete generated file")


def check_community(data):
    keys = {"fields", "items", "contributors", "updated"}
    require(keys <= set(data) <= keys | {"roadmapUpdated", "contributorsUpdated"})
    for k in ("updated", "roadmapUpdated", "contributorsUpdated"):
        datetime.fromisoformat(data.get(k, data["updated"]).replace("Z", "+00:00"))
    require(len(set(data["fields"])) == len(community.FIELDS) == len(data["fields"]))
    require(all(type(i) is int and i > 0 for i in data["fields"]))
    require(data["items"] and data["contributors"])
    seen = set()
    for row in data["items"]:
        require(set(row) == {"title", "url", "status", "module", "platforms"})
        require(community.ISSUE.fullmatch(row["url"]) and row["url"] not in seen and row["title"].strip())
        require(isinstance(row["platforms"], list) and all(isinstance(v, str) and len(v) < 1000
                for v in [row["title"], row["status"], row["module"], *row["platforms"]]))
        seen.add(row["url"])
    ids = set()
    for user in data["contributors"]:
        require(set(user) == {"id", "login", "repos"} and community.LOGIN.fullmatch(user["login"]))
        require(type(user["id"]) is int and user["id"] > 0 and user["id"] not in ids)
        ids.add(user["id"])
        require(user["repos"] and set(user["repos"]) <= set(community.REPOS))
        require(all(type(n) is int and n > 0 for n in user["repos"].values()))


def check_rules(data):
    require(len(data) == 2 and data[0]["rev"] != data[1]["rev"])
    for row in data:
        require(set(row) == {"rev", "date", "apps", "dns", "private", "china", "international", "count"})
        require(re.fullmatch("[a-f0-9]{40}", row["rev"]) and set(row["dns"]) == explore.MODES)
        date.fromisoformat(row["date"])
        for text in row["dns"].values():
            explore.verified_dns(text)
        require(set(row["apps"]) <= explore.PLATFORMS)
        for table in row["apps"].values():
            require(set(table) == {"china", "international"})
            names = table["china"] + table["international"]
            require(names and len(set(names)) == len(names) and all(isinstance(n, str) and n.strip() for n in names))
        rules = []
        for area in ("private", "china", "international"):
            require(row[area])
            for name, items in row[area]:
                require(isinstance(name, str) and name.strip() and items)
                rules.extend(explore.rule_row(item) for item in items)
        require(len(rules) == len(set(rules)) == row["count"] - 3)


def check_experiments(data, old):
    require(set(data) == {"sizes", "cpui"} and data["sizes"])
    history = {}
    last = ""
    for tag, day, packages in data["sizes"]:
        require(explore.STABLE.fullmatch(tag) and tag not in history and day >= last)
        last = date.fromisoformat(day).isoformat()
        require(packages and set(packages) <= set(explore.PACKAGES))
        require(all(type(size) is int and 0 < size < 2**31 for size in packages.values()))
        history[tag] = packages
    for tag, _, packages in old["sizes"]:
        require(tag in history and packages.keys() <= history[tag].keys())
    cpui = data["cpui"]
    require(set(cpui) == {"tag", "date", "files"} and explore.CPUI.fullmatch(cpui["tag"]))
    require(cpui["files"] and cpui["date"] >= old["cpui"]["date"])
    date.fromisoformat(cpui["date"])
    for target, (size, digest) in cpui["files"].items():
        require(target in explore.PACKAGES and not target.startswith("android-"))
        require(type(size) is int and 0 < size < 2**31 and re.fullmatch("[0-9a-f]{64}", digest))


def check_benchmarks(data, old):
    require(set(benchmarks.LEGACY) <= set(data) <= set(benchmarks.LEGACY) | {"sources", "reports"})
    require(all(old[key] == data[key] for key in benchmarks.LEGACY))
    for key in ("reports", "sources"):
        require(all(data[key][name] == item for name, item in old.get(key, {}).items()))
    for kind, source in data.get("sources", {}).items():
        require(set(source) == {"path", "revision", "sha256"} and kind in benchmarks.LEGACY)
        require(source["path"] == benchmarks.FOLDER + benchmarks.LEGACY[kind])
        require(re.fullmatch("[0-9a-f]{40}", source["revision"]) and re.fullmatch("[0-9a-f]{64}", source["sha256"]))
    for slug, report in data.get("reports", {}).items():
        require(set(report) == {"revision", "meta", "csv"} and re.fullmatch("[0-9a-f]{40}", report["revision"]))
        benchmarks.validate(report["meta"], report["csv"].encode("utf-8"), slug)


def validate(root, files):
    """Run at generation time and again before publishing, against the exact previous checkout."""
    require(files.keys() <= ALLOWED)
    for name, raw in files.items():
        path = root / name
        require(path.resolve() == path and not path.is_symlink() and 0 < len(raw) < 8_000_000)
        if name not in DATA:
            continue
        data = json.loads(raw)
        if name == "data/community.json":
            check_community(data)
        elif name == "data/rules.json":
            check_rules(data)
        elif name == "data/experiments.json":
            check_experiments(data, json.loads(path.read_bytes()))
        elif name == "data/benchmarks.json":
            check_benchmarks(data, json.loads(path.read_bytes()))
    if previews.PATHS.intersection(files) or previews.INDEX in files:
        def read(name):
            return files[name] if name in files else (root / name).read_bytes()
        images = {name: read("assets/" + name) for name in previews.NAMES}
        require(json.loads(read(previews.INDEX)) == previews.validate(images))


def pack(data):
    return (json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8")


def write(root, files):
    """All affected files have passed validation. Restore earlier files if a local write fails."""
    prior = {}
    try:
        for name, data in files.items():
            path = root / name
            require(name in ALLOWED and path.resolve() == path and not path.is_symlink())
            path.parent.mkdir(parents=True, exist_ok=True)
            prior[path] = path.read_bytes() if path.exists() else None
            with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
                tmp = Path(f.name)
                f.write(data)
            try:
                tmp.replace(path)
            finally:
                tmp.unlink(missing_ok=True)
    except Exception:
        for path, old in prior.items():
            if old is None:
                path.unlink(missing_ok=True)
            else:
                path.write_bytes(old)
        raise


@dataclass
class Sources:
    web: Path = ROOT
    client: Path = explore.CLIENT
    rules: Path = explore.RULES
    fetch: object = community.pages
    releases: object = None

    def public_releases(self):
        if self.releases is None:
            self.releases = list(self.fetch("/repos/ClashLite/Clash-Lite/releases"))
        require(isinstance(self.releases, list) and self.releases)
        return self.releases

    def snapshot(self, name, generated):
        def previous(key):
            rel = "data/" + key + ".json"
            return json.loads(generated[rel] if rel in generated else (self.web / rel).read_bytes())

        if name == "previews":
            files, hashes = previews.collect(PublicRepo(self.client), self.public_releases(),
                                              json.loads((self.web / "update.json").read_bytes()))
            return {**{"assets/" + k: v for k, v in files.items()}, previews.INDEX: pack(hashes)}
        key = "community" if name in ("roadmap", "contributors") else name
        old = previous(key)
        if key == "community":
            data = community.refresh(old, name, self.fetch)
        elif name == "experiments":
            data = explore.experiments(self.public_releases(), old)
        elif name == "rules":
            data = explore.latest_rules(PublicRepo(self.rules), old)
        elif name == "benchmarks":
            data = benchmarks.refresh(PublicRepo(self.client), old)
        else:
            raise ValueError("Unknown category")
        if data == old:
            return {}
        return {"data/" + key + ".json": pack(data)}


def generate(sources, categories):
    updates, failed = {}, []
    for category in categories:
        try:
            batch = sources.snapshot(category, updates)
            require(batch.keys() <= ALLOWED)
            validate(sources.web, batch)
            changes = {key: data for key, data in batch.items()
                       if not (sources.web / key).exists() or (sources.web / key).read_bytes() != data}
            updates.update(changes)
            print(category, ", ".join(sorted(changes)) or "unchanged")
        except Exception as error:
            # External response text, request URLs and local paths must never enter workflow logs.
            failed.append(category)
            print(f"{category}: kept last snapshot ({type(error).__name__})", file=sys.stderr)
    validate(sources.web, updates)
    return updates, failed


def main(argv=None, *, legacy=False):
    p = argparse.ArgumentParser(description=__doc__)
    if legacy:
        p.add_argument("scope", choices=["all", "rules", "benchmarks", "experiments"])
    else:
        p.add_argument("--scope", choices=sorted(SCOPES), default="all")
    p.add_argument("--client", type=Path, default=explore.CLIENT)
    p.add_argument("--rules", type=Path, default=explore.RULES)
    p.add_argument("--releases", type=Path, help="Optional saved list of public GitHub releases")
    destination = p.add_mutually_exclusive_group()
    destination.add_argument("--dry-run", action="store_true", help="Validate without saving (default)")
    destination.add_argument("--write", action="store_true", help="Save in this checkout without committing")
    destination.add_argument("--output", type=Path, help="Prepare an isolated candidate directory for CI")
    args = p.parse_args(argv)
    sources = Sources(client=args.client, rules=args.rules)
    if args.releases:
        sources.releases = json.loads(args.releases.read_bytes())
    categories = ("rules", "experiments", "benchmarks") if legacy and args.scope == "all" else SCOPES[args.scope]
    files, failed = generate(sources, categories)
    if args.output:
        out = args.output.resolve()
        if out.is_relative_to(ROOT) or out.exists():
            p.error("--output requires a new directory outside the site")
        if files:
            write(out, files)
    elif args.write or (legacy and not args.dry_run):
        write(ROOT, files)
    print(f"{len(files)} changed files / {len(failed)} unavailable sources")
    if args.output and os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as stream:
            print("changed=" + str(bool(files)).lower(), file=stream)
            print("failed=" + ",".join(failed), file=stream)
        # The workflow publishes valid categories before reporting any failures.
        return 0
    return int(bool(failed))


if __name__ == "__main__":
    raise SystemExit(main())
