"""Sample public Clash Lite services and produce a static report for the website.

No private endpoints, downloaded executables or writes to upstream repositories.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import hashlib
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from release_checks import (
    API, BREW, FORMATS, HANDOFF, MANIFEST, RAW, REPO, SCOOP, SITE,
    assets, base_url, check_platform, expected, key as version_key, package_manager, select,
)

OUTPUT = Path(__file__).resolve().parents[1] / "data/health.json"
MAIN = RAW + "Clash-Lite/main/"
RULES = [RAW + f"ClashLite-Rules/main/presets/{name}.yaml" for name in ("mainland", "overseas")]
DOCS = [MAIN + f"README{lang}.md" for lang in ("", ".en")]
INDEX = API + "?per_page=30"
LATEST = API + "/latest"
HANDOFF_API = API.replace("Clash-Lite/", "ClashLite-Android/") + "/tags/v0.6.2"
DOWNLOAD = SITE + "download.html"
LOCK = MAIN + "scripts/concord.lock"
GEO = MAIN + "scripts/package.py"
RELEASES = REPO + "/releases"
REQUIRED_LINKS = (RELEASES, RELEASES + "/latest", SITE, DOWNLOAD + "#android")
MAX_TEXT = 8 * 1024 * 1024
MAX_BINARY = 512 * 1024 * 1024


@dataclass
class Probe:
    code: int = 0
    ms: int = 0
    size: int = 0
    text: str = ""
    sha256: str = ""
    error: str = ""

    @property
    def ok(self):
        return self.code in (200, 206) and not self.error

    def json(self):
        try:
            return json.loads(self.text) if self.ok else None
        except (ValueError, RecursionError):
            return None


def fetch(url, mode="text"):
    """A range check reads only one byte, including on servers ignoring Range."""
    start = time.monotonic()
    probe = Probe()
    request = Request(url, headers={"User-Agent": "ClashLite-web-status/1", "Accept-Encoding": "identity"})
    if url.startswith("https://api.github.com/") and os.getenv("GH_TOKEN"):
        request.add_unredirected_header("Authorization", "Bearer " + os.environ["GH_TOKEN"])
    if mode == "range":
        request.add_header("Range", "bytes=0-0")
    for attempt in range(2):
        try:
            with urlopen(request, timeout=45 if mode == "full" else 12) as response:
                probe.code = response.status
                probe.error = ""
                if mode == "range":
                    if probe.code == 206:
                        content = re.fullmatch(r"bytes 0-0/(\d+)", response.headers.get("Content-Range", ""))
                        if not content:
                            raise ValueError("range")
                        probe.size = int(content[1])
                    else:
                        probe.size = int(response.headers.get("Content-Length", "0"))
                    if "text/html" in response.headers.get("Content-Type", "") or not response.read(1):
                        raise ValueError("binary")
                elif mode == "full":
                    digest = hashlib.sha256()
                    probe.size = 0
                    while chunk := response.read(1024 * 1024):
                        probe.size += len(chunk)
                        if probe.size > MAX_BINARY or time.monotonic() - start > 240:
                            raise ValueError("limit")
                        digest.update(chunk)
                    probe.sha256 = digest.hexdigest()
                else:
                    data = response.read(MAX_TEXT + 1)
                    if not data or len(data) > MAX_TEXT:
                        raise ValueError("length")
                    probe.sha256 = hashlib.sha256(data).hexdigest()
                    probe.text = data.decode("utf-8-sig")
                break
        except HTTPError as exc:
            probe = Probe(code=exc.code, error="http")
            exc.close()
            if exc.code < 500:
                break
        except (URLError, OSError, ValueError, EOFError, HTTPException):
            probe = Probe(error="network")
        if not attempt:
            time.sleep(.4)
    probe.ms = round((time.monotonic() - start) * 1000)
    return probe


def resources(probes):
    """Extract fixed, versioned download paths without executing any remote code."""
    core = []
    lines = probes[LOCK].text.splitlines()
    if lines and re.fullmatch(r"v\d+\.\d+\.\d+(?:\+\d+)?", lines[0]):
        tag = lines[0].replace("+", "%2B")
        for line in lines[1:]:
            match = re.fullmatch(r"(concord-[\w.-]+)\s+[0-9a-f]{64}", line)
            if match:
                core.append(f"https://github.com/ClashLite/concord/releases/download/{tag}/{match[1]}")
    geo = []
    source = re.search(r'^GEO_SOURCE = "(https://raw\.githubusercontent\.com/(?:MetaCubeX|ClashLite)/meta-rules-dat/[0-9a-f]{40})"',
                       probes[GEO].text, re.M)
    if source:
        geo = [source[1] + "/" + name for name in ("geosite.dat", "country.mmdb")]
    return core, geo


def service(probes, urls, issues=(), state=None):
    entries = [probes[url] for url in dict.fromkeys(urls)]
    failures = [p for p in entries if not p.ok]
    if state is None:
        state = "fail" if failures or issues else "ok"
    return {"status": state, "ms": max((p.ms for p in entries), default=0),
            "passed": len(entries) - len(failures), "total": len(entries),
            "issues": sorted(set(issues)), "http": sorted({p.code for p in failures})}


def collect(full=False, fetcher=fetch):
    probes = {}
    initial = [SITE, DOWNLOAD, SITE+"js/site.js", SITE+"js/download.js", RELEASES,
               RELEASES+"/latest", INDEX, LATEST, MANIFEST, LOCK, GEO, SCOOP, BREW, *DOCS, *RULES]
    with ThreadPoolExecutor(max_workers=6) as workers:
        probes.update(zip(initial, workers.map(fetcher, initial)))
        index = probes[INDEX].json()
        releases = index if isinstance(index, list) else []
        manifest = probes[MANIFEST].json()
        if not isinstance(manifest, list) or not all(
                isinstance(r, dict) and isinstance(r.get("url"), str)
                and isinstance(r.get("version_channel"), list) for r in manifest):
            manifest = []
        stable, android = select(releases, False)
        preview, preview_android = select(releases, True)
        # Older pre-releases do not stay on the update channel after a stable release.
        if stable and preview and version_key(preview[0]) <= version_key(stable[0]):
            preview = []
        if android and preview_android and version_key(preview_android[0]) <= version_key(android[0]):
            preview_android = []
        core, geo = resources(probes)
        todo = dict.fromkeys(core + geo, "range")
        for platform in FORMATS:
            tracks = (android, preview_android) if platform == "android" else (stable, preview)
            for track in tracks:
                if not track:
                    continue
                release = track[0]
                prefix = base_url(release["tag_name"])
                checksum = "SHA256SUMS-android.txt" if platform == "android" and "SHA256SUMS-android.txt" in assets(release) else "SHA256SUMS.txt"
                todo[prefix + checksum] = "text"
                for _, _, name in expected(release["tag_name"], platform, assets(release)):
                    if name in assets(release):
                        todo[prefix + name] = "full" if full else "range"
        if any(row.get("url") == HANDOFF for row in manifest):
            todo[HANDOFF] = "range"
            todo[HANDOFF_API] = "text"
        probes.update(zip(todo, workers.map(fetcher, todo, todo.values())))
    return build_report(probes, stable, android, preview, preview_android, manifest, core, geo, full)


def handoff_matches(rows, probes):
    handoff = [r for r in rows if r["url"] == HANDOFF]
    if not handoff:
        return True
    old = probes[HANDOFF_API].json()
    if len(handoff) != 1 or not isinstance(old, dict) or old.get("tag_name") != "v0.6.2":
        return False
    file = assets(old).get(HANDOFF.rsplit("/", 1)[1], {})
    row = handoff[0]
    return (old.get("draft") is False and old.get("prerelease") is False
            and row.get("version") == "0.6.2" and row.get("platform") == "android"
            and row.get("abis") == ["arm64-v8a"] and row.get("version_channel") == ["stable", "beta"]
            and row.get("channels") == ["*"] and file.get("state") == "uploaded"
            and file.get("browser_download_url") == HANDOFF
            and file.get("digest") == "sha256:" + str(row.get("sha256"))
            and file.get("size") == row.get("size") == probes[HANDOFF].size)


def build_report(probes, stable, android, preview, preview_android, manifest, core, geo, full):
    """Keep availability, publication consistency and unmeasured data distinct."""
    latest = probes[LATEST].json()
    api_available = bool(stable) and isinstance(latest, dict)
    release_ok = api_available and latest.get("tag_name") == stable[0]["tag_name"]
    web_ok = ('href="download.html"' in probes[SITE].text
              and all(text in probes[DOWNLOAD].text for text in ('id="packages"', 'js/download.js', 'id="primary"'))
              and all(f"download.html#{anchor}" in probes[SITE].text for anchor in
                      ("windows", "windows-arm64", "mac", "mac-intel", "linux", "linux-arm64"))
              and all(f"'{name}'" in probes[SITE+"js/site.js"].text for name in FORMATS)
              and "browser_download_url" in probes[SITE+"js/download.js"].text)
    docs_ok = all(set(REQUIRED_LINKS) <= set(re.findall(r'(?:href="|\]\()([^")\s]+)', probes[doc].text))
                  for doc in DOCS)
    downloads = [SITE, DOWNLOAD, SITE+"js/site.js", SITE+"js/download.js"]
    rules_ok = all(re.search(r"^rules:\s*\n\s*-\s+DOMAIN", probes[name].text, re.M) for name in RULES)
    services = {
        "web": service(probes, downloads, [] if web_ok else ["web"]),
        "releases": service(probes, [INDEX, LATEST, RELEASES, RELEASES+"/latest"], [] if release_ok else ["channel"]),
        "rules": service(probes, RULES, [] if rules_ok else ["rules"]),
        "core": service(probes, [LOCK, *core], [] if len(set(core)) >= 6 else ["core"]),
        "geo": service(probes, [GEO, *geo], [] if geo else ["geo"]),
    }
    results = {}
    for channel, track, apks in (("stable", stable, android), ("preview", preview, preview_android)):
        is_stable = channel == "stable"
        if not track:
            continue
        rows = [check_platform(p, track, manifest, probes) for p in FORMATS if p != "android"]
        if apks:
            rows.append(check_platform("android", apks, manifest, probes))
        elif is_stable:
            rows.append({"id": "android", "tag": None, "status": "fail", "issues": ["asset"], "files": []})
        if is_stable:
            for key, url in [("scoop", SCOOP), ("homebrew", BREW)]:
                row = package_manager(key, probes[url], track[0])
                services[key] = service(probes, [url], row["issues"], row["status"])
                rows.append(row)
        tag = track[0]["tag_name"]
        # A legacy migration APK must never take the place of the current package.
        wanted = {base_url(row["tag"]) + file["name"] for row in rows if row["tag"]
                  for file in row.get("files", []) if not file["name"].endswith(".tar.gz")}
        actual = [r.get("url") for r in manifest if r.get("version") in (tag[1:], apks[0]["tag_name"][1:] if apks else "")
                  and r.get("url") != HANDOFF]
        manifest_ok = (len(actual) == len(wanted) and all(isinstance(url, str) and url in wanted for url in actual)
                       and not any("manifest" in row["issues"] for row in rows))
        if is_stable:
            # An unexpected stable version should never supersede the active channel.
            manifest_ok = manifest_ok and all(
                r.get("url") == HANDOFF or r.get("url") in wanted
                for r in manifest if "stable" in (r.get("version_channel") or []))
            manifest_ok = manifest_ok and handoff_matches(manifest, probes)
            urls = [MANIFEST] + ([HANDOFF, HANDOFF_API] if HANDOFF in probes else [])
            services["update"] = service(probes, urls, [] if manifest_ok else ["manifest"])
            manifest_ok = services["update"]["status"] == "ok"
            for name in ("desktop", "android"):
                group = [r for r in rows if r.get("files") is not None and (r["id"] == "android") == (name == "android")]
                urls = [base_url(r["tag"]) + f["name"] for r in group for f in r["files"]]
                issues = {x for r in group for x in r["issues"] if x in ("asset", "download")}
                services[name] = service(probes, [url for url in urls if url in probes], issues)
        checks = {"channel": services["releases"]["status"] == "ok" if is_stable else not any("channel" in r["issues"] for r in rows),
                  "manifest": manifest_ok, "web": services["web"]["status"] == "ok",
                  "readme": docs_ok and all(probes[url].ok for url in (RELEASES, RELEASES+"/latest", SITE, DOWNLOAD)),
                  "notes": bool(str(track[0].get("body") or "").strip())}
        results[channel] = {"tag": tag, "rows": rows, "checks": checks}
    for key in ("update", "desktop", "android", "scoop", "homebrew"):
        if key not in services:
            services[key] = service(probes, [], ["channel"], "unknown")
    return {"version": 1, "full": full, "services": services, "channels": results,
            "source": "actions" if os.getenv("GITHUB_ACTIONS") == "true" else "local"}


def record(snapshot, previous, now):
    """Roll up only actual probes. An unknown sample neither opens nor closes an incident."""
    today = now.date()
    stamp = now.isoformat(timespec="seconds").replace("+00:00", "Z")
    first = (today - timedelta(days=89)).isoformat()
    if previous.get("version") != 1 or snapshot["source"] != previous.get("source"):
        previous = {}
    history = {day: counts for day, counts in previous.get("history", {}).items()
               if first <= day <= today.isoformat()}
    events = [event for event in previous.get("events", []) if not event.get("end") or event["end"][:10] >= first]
    for key, sample in snapshot["services"].items():
        if sample["status"] == "unknown":
            continue
        counts = history.setdefault(today.isoformat(), {}).setdefault(key, [0, 0])
        counts[1] += 1
        good = sample["status"] == "ok"
        counts[0] += int(good)
        active = next((event for event in events if event["service"] == key and not event.get("end")), None)
        if good and active:
            active["end"] = stamp
        elif not good and not active:
            events.insert(0, {"service": key, "start": stamp, "status": sample["status"],
                              "issues": sample["issues"], "http": sample["http"]})
    return {**snapshot, "at": stamp, "history": history, "events": events}


def read_report(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}


def save_report(path, report):
    path.parent.mkdir(exist_ok=True, parents=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(report, separators=(",", ":"), sort_keys=True) + "\n", encoding="utf-8")
    temp.replace(path)


def problems(report):
    for key, service_row in report["services"].items():
        if service_row["status"] != "ok":
            yield f"{key}: {service_row['status']} {service_row['issues']} {service_row['http']}"
    for channel, result in report["channels"].items():
        for row in result["rows"]:
            if row["issues"]:
                yield f"{channel} {row['id']}: {row['issues']}"
        for name, ok in result["checks"].items():
            if not ok:
                yield f"{channel}: {name}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--history", type=Path, help="Optional prior report to use for history")
    parser.add_argument("--verify-files", action="store_true", help="Stream and rehash all current installers (over 1 GB)")
    parser.add_argument("--strict", action="store_true", help="Exit non-zero on a warning or failure, after saving the report")
    args = parser.parse_args()
    previous = read_report(args.history or args.output)
    report = record(collect(args.verify_files), previous, datetime.now(timezone.utc))
    save_report(args.output, report)
    failures = list(problems(report))
    print(report["at"], ", ".join(f"{key}: {value['tag']}" for key, value in report["channels"].items()))
    print(f"{len(report['services'])} services checked, {len(failures)} findings")
    for line in failures:
        print(line)
    return int(args.strict and bool(failures))


if __name__ == "__main__":
    sys.exit(main())
