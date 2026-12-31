"""Rebuild public, static Explore snapshots. Never reads user profiles or runs client code."""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
RULES = ROOT.parent / "ClashLite-Rules"
CLIENT = ROOT.parent / "ClashLite"
STABLE = "0ecac2af985bf99868096e2def6d5a41ea5e22f9"
ANDROID = "a5e74e3670d1fa7e7d1b37ac7142d8adc92949b7"
RULE_REVS = ("2d512a6bbe562b72b50918e6065c0db604b0e359", "7fa87c0ebf7332f4b06bd003a3148a56a56247ec")
RELEASES = "https://github.com/ClashLite/Clash-Lite/releases/download/"
PACKAGES = ("windows-x64-setup.exe", "windows-arm64-setup.exe", "macos-arm64.dmg", "macos-x64.dmg",
            "linux-x64.deb", "linux-arm64.deb", "android-arm64-v8a.apk")


def git(folder, *args):
    return subprocess.check_output(["git", "-C", str(folder), *args]).decode("utf-8")


def asset(release, target):
    tag = release["tag_name"]
    name = f"ClashLite-{tag[1:]}-{target}"
    for a in release["assets"]:
        if (a["name"] == name and a["state"] == "uploaded" and 0 < a["size"] < 2**31
                and a["browser_download_url"] == f"{RELEASES}{tag}/{name}"
                and re.fullmatch("sha256:[a-f0-9]{64}", a.get("digest") or "")):
            return [a["size"], a["digest"][7:]]


def experiments(releases):
    # Do not offer a build from a different experiment just because it is newer.
    stable, cpui = [], None
    for r in sorted(releases, key=lambda x: x.get("published_at") or "", reverse=True):
        if r.get("draft") is not False or not r.get("published_at"):
            continue
        tag = r["tag_name"]
        day = r["published_at"][:10]
        if r["prerelease"] is False and re.fullmatch(r"v\d+\.\d+\.\d+", tag):
            sizes = {key: a[0] for key in PACKAGES if (a := asset(r, key))}
            if sizes:
                stable.append([tag, day, sizes])
        elif (not cpui and r["prerelease"] and re.fullmatch(r"v\d+\.\d+\.(?:\d+)-alpha\.\d+", tag)
              and "cpui" in (r.get("body") or "").lower()):
            targets = [*PACKAGES[:-1], "linux-x64.AppImage", "linux-arm64.AppImage",
                       "windows-x64.zip", "windows-arm64.zip"]
            files = {key: a for key in targets if (a := asset(r, key))}
            if files:
                cpui = {"tag": tag, "date": day, "files": files}
    if not stable or not cpui:
        raise ValueError("Missing release information")
    return {"sizes": stable[::-1], "cpui": cpui}


def benchmarks():
    def read(rev, suffix):
        return git(CLIENT, "show", f"{rev}:docs/benchmarks/{suffix}")

    windows = read(STABLE, "2026-12-26/samples.csv")
    mac = read(STABLE, "2026-12-23/samples.csv")
    android = read(ANDROID, "2026-12-31/samples.csv")
    report = read(STABLE, "2026-12-22-startup.md")
    startup = re.findall(r"^\| (\d+) \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \|$", report, re.M)
    for data, count in [(windows, 25), (mac, 24), (android, 55)]:
        if len(list(csv.DictReader(io.StringIO(data)))) != count:
            raise ValueError("Unexpected sample count")
    if len(startup) != 5:
        raise ValueError("Unexpected startup sample count")
    return {"windows": windows, "macos": mac, "android": android,
            "startup": "sample,main_ms,present_ms,show_ms\n" + "".join(",".join(row) + "\n" for row in startup)}


def catalog(rev):
    def read(path):
        return git(RULES, "show", f"{rev}:{path}")

    def checked(item):
        content = read(item["path"])
        if hashlib.sha256(content.encode()).hexdigest() != item["sha256"]:
            raise ValueError(item["path"])
        return content

    manifest = json.loads(read("manifest.json"))
    data = {"rev": rev, "date": git(RULES, "log", "-1", "--format=%cs", rev).strip(),
            "apps": {}, "dns": {}}
    # Parse only the pinned, flat lists in this repository. Validate the result
    # against both compiled presets before saving a single shared domain index.
    for area in ("private", "china", "international"):
        items = []
        for line in read(f"rules/{area}.yaml").splitlines():
            line = line.strip()
            if line.startswith("#"):
                items.append([line[1:].strip(), []])
            elif line.startswith("- "):
                if not items:
                    items.append(["LAN", []])
                items[-1][1].append(line[2:])
            elif line != "payload:" and line:
                raise ValueError(line)
        data[area] = items
    for mode, item in manifest["presets"].items():
        cn, global_ = ("DIRECT", "PROXY") if mode == "mainland" else ("PROXY", "DIRECT")
        expected = []
        for area, dest in (("private", "DIRECT"), ("china", cn), ("international", global_)):
            for _, rows in data[area]:
                for row in rows:
                    kind, value, *flags = row.split(",")
                    expected.append(",".join([kind, value, dest, *flags]))
        expected.extend([f"GEOSITE,cn,{cn}", f"GEOIP,CN,{cn}", "MATCH," + global_])
        if len(expected) != item["count"] or checked(item).splitlines() != ["rules:", *["- " + r for r in expected]]:
            raise ValueError(mode)
        data["dns"][mode] = checked(item["dns"])
        data["count"] = len(expected)
    for platform, item in manifest.get("applications", {}).items():
        programs = data["apps"][platform] = {"china": [], "international": []}
        area = None
        for line in checked(item).splitlines():
            line = line.strip()
            if line.endswith(":") and line[:-1] in programs:
                area = line[:-1]
            elif line.startswith("- "):
                programs[area].append(line[2:])
            elif line and not line.startswith("#"):
                raise ValueError(line)
        if sum(map(len, programs.values())) != item["count"]:
            raise ValueError(platform)
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", choices=["benchmarks", "experiments", "rules", "all"])
    parser.add_argument("--releases", type=Path, help="Use a saved GitHub Releases response")
    args = parser.parse_args()
    output = {}

    if args.dataset in ("benchmarks", "all"):
        output["benchmarks"] = benchmarks()
    if args.dataset in ("rules", "all"):
        output["rules"] = [catalog(rev) for rev in RULE_REVS]
    if args.dataset in ("experiments", "all"):
        if args.releases:
            releases = json.loads(args.releases.read_bytes())
        else:
            url = "https://api.github.com/repos/ClashLite/Clash-Lite/releases?per_page=100"
            with urlopen(Request(url, headers={"User-Agent": "ClashLite-web"}), timeout=30) as response:
                releases = json.load(response)
        output["experiments"] = experiments(releases)
    for name, snapshot in output.items():
        path = ROOT / "data" / (name + ".json")
        path.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + "\n",
                        encoding="utf-8", newline="\n")
        print(path.name, path.stat().st_size)


if __name__ == "__main__":
    main()
