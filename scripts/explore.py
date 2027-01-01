"""Checked snapshots for Explore. Read public releases and rule data only."""
from __future__ import annotations

from datetime import date, datetime
from ipaddress import ip_network
import json
from pathlib import Path
import re

import release_checks as release
from public_source import PublicRepo, sha

ROOT = Path(__file__).resolve().parents[1]
RULES = ROOT.parent / "ClashLite-Rules"
CLIENT = ROOT.parent / "ClashLite"
RELEASES = release.REPO + "/releases/download/"
# Use the health checker’s package matrix, including archives and split APKs.
PACKAGES = tuple(filename.removeprefix("ClashLite--") for system in release.FORMATS
                 for _, _, filename in release.expected("v", system, all_abis=True))
STABLE = re.compile(r"v\d+\.\d+\.\d+(?:-fix)?")
CPUI = re.compile(r"v\d+\.\d+\.\d+-alpha\.\d+")
MODES = {"mainland", "overseas"}
PLATFORMS = {"windows", "macos", "linux", "android"}


def asset(row, target):
    tag = row["tag_name"]
    if target not in PACKAGES or not release.TAG.fullmatch(tag):
        return None
    name = f"ClashLite-{tag[1:]}-{target}"
    matches = [f for f in row.get("assets", []) if isinstance(f, dict) and f.get("name") == name]
    if len(matches) != 1:
        return None
    f, = matches
    if (f.get("state") == "uploaded" and type(f.get("size")) is int and 0 < f["size"] < 2**31
            and f.get("browser_download_url") == release.base_url(tag) + name
            and re.fullmatch("sha256:[a-f0-9]{64}", str(f.get("digest")))):
        return [f["size"], f["digest"][7:]]
    return None


def offers(releases):
    """Separate identified desktop experiments from stable packages and other previews."""
    for row in releases:
        if not isinstance(row, dict) or not release.key(row) or not row.get("published_at"):
            continue
        tag = row["tag_name"]
        day = datetime.fromisoformat(row["published_at"].replace("Z", "+00:00")).date().isoformat()
        if row.get("prerelease") is False and STABLE.fullmatch(tag):
            kind = "stable"
        elif (row.get("prerelease") is True and CPUI.fullmatch(tag)
              and re.search(r"(?i)(?<![a-z0-9])cpui(?![a-z0-9])",
                            (row.get("name") or "") + "\n" + (row.get("body") or "").split("## 本版更新")[0][:1200])):
            kind = "cpui"
        else:
            continue
        available = {k: pair for k in PACKAGES if (kind == "stable" or not k.startswith("android-"))
                     and (pair := asset(row, k))}
        if available:
            yield kind, tag, day, available


def experiments(releases, previous=None):
    previous = previous or {}
    history = {tag: [tag, day, dict(items)] for tag, day, items in previous.get("sizes", [])}
    cpui = previous.get("cpui")
    seen = set()
    for kind, tag, day, files in offers(releases):
        if tag in seen:
            raise ValueError("Duplicate release tag")
        seen.add(tag)
        if kind == "stable":
            entry = history.setdefault(tag, [tag, day, {}])
            entry[2].update({k: pair[0] for k, pair in files.items()})
        elif not cpui or (day, release.key(dict(tag_name=tag, draft=False))) >= (
                cpui["date"], release.key(dict(tag_name=cpui["tag"], draft=False))):
            if cpui and cpui["tag"] == tag:
                files = {**cpui["files"], **files}
            cpui = {"tag": tag, "date": day, "files": files}
    if not seen or not history or not cpui:
        raise ValueError("Missing release information")
    return {"sizes": sorted(history.values(), key=lambda x: (x[1], x[0])), "cpui": cpui}


def verified_dns(text):
    import yaml
    # Only accept this repository's flat, enabled DNS policy, with live upstream lists.
    if len(text) > 64_000 or re.search(r"(?m)(?:^|\s)[!&*]", text):
        raise ValueError("Invalid DNS structure")
    try:
        config = yaml.safe_load(text)
    except yaml.YAMLError as exc:
        raise ValueError("Invalid DNS document") from exc
    if not isinstance(config, dict) or set(config) != {"dns"}:
        raise ValueError("Invalid DNS root")
    dns = config["dns"]
    if not isinstance(dns, dict) or dns.get("enable") is not True or dns.get("respect-rules") is not True:
        raise ValueError("Disabled DNS policy")
    policies = dns.get("nameserver-policy")
    if not isinstance(policies, dict) or not policies:
        raise ValueError("Missing DNS domains")
    for rows in [dns.get(k) for k in ("default-nameserver", "nameserver", "proxy-server-nameserver")] + list(policies.values()):
        if not isinstance(rows, list) or not rows or any(not isinstance(x, str) or not x.strip() for x in rows):
            raise ValueError("Empty DNS servers")
    return text


def rule_row(text):
    if not re.fullmatch(r"(?:DOMAIN(?:-SUFFIX|-KEYWORD)?|IP-CIDR6?),[^,\s]+(?:,no-resolve)?", text):
        raise ValueError("Invalid flat rule")
    kind, value, *_ = text.split(",")
    if kind.startswith("IP-") and ip_network(value, strict=False).version != (6 if kind.endswith("6") else 4):
        raise ValueError("Invalid address family")
    return text


def catalog(rev, rules=None):
    source = rules or PublicRepo(RULES)

    def read(path):
        return source.read(rev, path).decode("utf-8")

    def checked(item, path):
        if item.get("path") != path:
            raise ValueError("Unapproved rule path")
        data = source.read(rev, path)
        if sha(data) != item.get("sha256"):
            raise ValueError("Rule digest mismatch")
        return data.decode("utf-8")

    manifest = json.loads(read("manifest.json"))
    if type(manifest.get("schema")) is not int or manifest.get("schema") != 1 or set(manifest["presets"]) != MODES:
        raise ValueError("Invalid rule manifest")
    if "applications" in manifest and (not manifest["applications"] or not set(manifest["applications"]) <= PLATFORMS):
        raise ValueError("Unknown application rules")
    day = source.git("log", "-1", "--format=%cs", rev).decode().strip()
    data = {"rev": rev, "date": date.fromisoformat(day).isoformat(), "apps": {}, "dns": {}}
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
                items[-1][1].append(rule_row(line[2:]))
            elif line != "payload:" and line:
                raise ValueError(line)
        if not items or any(not title or not rows for title, rows in items):
            raise ValueError("Empty rule group")
        data[area] = items
    rows = [r for a in ("private", "china", "international") for _, group in data[a] for r in group]
    if len(set(rows)) != len(rows):
        raise ValueError("Duplicate domain rules")
    for mode, item in manifest["presets"].items():
        cn, global_ = ("DIRECT", "PROXY") if mode == "mainland" else ("PROXY", "DIRECT")
        expected = []
        for area, dest in (("private", "DIRECT"), ("china", cn), ("international", global_)):
            for _, rows in data[area]:
                for row in rows:
                    kind, value, *flags = row.split(",")
                    expected.append(",".join([kind, value, dest, *flags]))
        expected.extend([f"GEOSITE,cn,{cn}", f"GEOIP,CN,{cn}", "MATCH," + global_])
        if (type(item["count"]) is not int or len(expected) != item["count"]
                or checked(item, f"presets/{mode}.yaml").splitlines() != ["rules:", *["- " + r for r in expected]]):
            raise ValueError(mode)
        data["dns"][mode] = verified_dns(checked(item["dns"], f"dns/{mode}.yaml"))
        data["count"] = len(expected)
    for platform, item in manifest.get("applications", {}).items():
        programs = data["apps"][platform] = {"china": [], "international": []}
        area = None
        sections = set()
        for line in checked(item, f"applications/{platform}.yaml").splitlines():
            line = line.strip()
            if line.endswith(":") and line[:-1] in programs:
                area = line[:-1]
                if area in sections:
                    raise ValueError("Duplicate application section")
                sections.add(area)
            elif line.startswith("- "):
                programs[area].append(line[2:])
            elif line and not line.startswith("#"):
                raise ValueError(line)
        names = programs["china"] + programs["international"]
        if (set(programs) != sections or not names or len(set(names)) != len(names)
                or type(item["count"]) is not int or len(names) != item["count"]):
            raise ValueError(platform)
    return data


def latest_rules(source, previous=()):
    # Releases are commits, not tags. Skip documentation-only revisions and broken manifests.
    history = source.git("rev-list", "--first-parent", "--max-count=120", source.head, "--",
                         "manifest.json", "rules", "presets", "applications", "dns").decode().splitlines()
    valid = []
    for revision in history:
        try:
            current = catalog(revision, source)
        except (KeyError, TypeError, ValueError, AttributeError):
            continue
        if valid and any(k not in valid[0]["apps"] for k in current["apps"]):
            # A truncated newer manifest must never remove a previously supported application set.
            valid.clear()
        valid.append(current)
        if len(valid) == 2:
            break
    if len(valid) < 2:
        raise ValueError("Two checked rule versions required")
    if previous:
        old = previous[0]
        ancestry = source.git("merge-base", "--is-ancestor", old["rev"], valid[0]["rev"], optional=True)
        if ancestry is None or not set(old["apps"]) <= set(valid[0]["apps"]):
            raise ValueError("Refuse to roll back published rules")
    return valid


if __name__ == "__main__":
    from sync_content import main
    import sys
    raise SystemExit(main(sys.argv[1:], legacy=True))
