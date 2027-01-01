"""Clash Lite public release matrix. Only inspect data; never run downloaded packages."""

import re

REPO = "https://github.com/ClashLite/Clash-Lite"
API = "https://api.github.com/repos/ClashLite/Clash-Lite/releases"
RAW = "https://raw.githubusercontent.com/ClashLite/"
SITE = "https://clashlite.github.io/ClashLite-web/"
SCOOP = RAW + "scoop-bucket/main/bucket/clashlite.json"
BREW = RAW + "homebrew-tap/main/Casks/clashlite.rb"
MANIFEST = SITE + "update.json"
HANDOFF = "https://github.com/ClashLite/ClashLite-Android/releases/download/v0.6.2/ClashLite-0.6.2-android-arm64-v8a.apk"
FORMATS = {"windows": ("setup.exe", "zip"), "macos": ("dmg",),
           "linux": ("deb", "rpm", "AppImage", "tar.gz", "zip"), "android": ("apk",)}
ARCH = {"x64": ["x86_64", "x64"], "arm64": ["arm64", "aarch64"]}
TAG = re.compile(r"v(\d+)\.(\d+)\.(\d+)(?:-(?:(alpha|beta|rc)\.(\d+)|(fix)))?")
SHA256 = re.compile("[0-9a-f]{64}")


def key(release):
    match = TAG.fullmatch(str(release.get("tag_name")))
    if not match or release.get("draft") is not False:
        return ()
    major, minor, patch, channel, number, fix = match.groups()
    rank = ("alpha", "beta", "rc", None, "fix").index(fix or channel)
    return int(major), int(minor), int(patch), rank, int(number or 0)


def select(releases, preview):
    """Choose each track independently. Desktop-only builds need not ship an APK."""
    track = sorted((r for r in releases if isinstance(r, dict) and key(r)
                    and (key(r)[3] < 3) == preview), key=key, reverse=True)
    android = [r for r in track if any("-android-" in name for name in assets(r))]
    return track[:2], android[:2]


def assets(release):
    files = release.get("assets")
    if not isinstance(files, list):
        return {}
    return {f["name"]: f for f in files if isinstance(f, dict) and isinstance(f.get("name"), str)}


def base_url(tag):
    return f"{REPO}/releases/download/{tag}/"


def expected(tag, platform, files=(), *, all_abis=False):
    # ARM64 is required for both shared and separate checksum lists. Check historical splits if present.
    abis = ["arm64-v8a"]
    for abi in ("armeabi-v7a", "x86_64"):
        if all_abis or f"ClashLite-{tag[1:]}-android-{abi}.apk" in files:
            abis.append(abi)
    for arch in (abis if platform == "android" else ARCH):
        for ext in FORMATS[platform]:
            name = f"ClashLite-{tag[1:]}-{platform}-{arch}"
            yield arch, ext, name + ("-" if ext == "setup.exe" else ".") + ext


def checksum_map(content):
    result = {}
    for line in content.splitlines():
        columns = line.split()
        if len(columns) != 2 or not SHA256.fullmatch(columns[0]):
            return {}
        name = columns[1].removeprefix("*")
        if name in result:
            return {}
        result[name] = columns[0]
    return result


def manifest_matches(manifest, tag, platform, arch, ext, asset):
    if ext == "tar.gz":  # distributed as an archive, never installed by the updater
        return True
    url = base_url(tag) + asset["name"]
    rows = [r for r in manifest if r.get("url") == url]
    if len(rows) != 1:
        return False
    row = rows[0]
    channel = ext.lower() if ext in ("deb", "rpm", "AppImage", "zip") else "*"
    track = ["beta"] if TAG.fullmatch(tag)[4] else ["stable", "beta"]
    return (row.get("platform") == platform and row.get("version") == tag[1:]
            and row.get("abis") == ARCH.get(arch, [arch])
            and row.get("channels") == [channel] and row.get("version_channel") == track
            and row.get("size") == asset.get("size")
            and asset.get("digest") == "sha256:" + str(row.get("sha256")))


def status(issues):
    if not issues:
        return "ok"
    return "warn" if set(issues) <= {"growth", "sync"} else "fail"


def inspect_file(platform, current, previous, spec, manifest, sums, probe):
    arch, ext, name = spec
    tag = current["tag_name"]
    asset = assets(current).get(name, {})
    url = base_url(tag) + name
    size = asset.get("size")
    digest = str(asset.get("digest", "")).removeprefix("sha256:")
    issues = []
    if (asset.get("state") != "uploaded" or asset.get("browser_download_url") != url
            or not isinstance(size, int) or size <= 0):
        issues.append("asset")
    if not SHA256.fullmatch(digest) or digest != sums.get(name) or asset.get("digest") != "sha256:" + digest:
        issues.append("hash")
    if not asset or not manifest_matches(manifest, tag, platform, arch, ext, asset):
        if ext != "tar.gz":
            issues.append("manifest")
    if not probe or not probe.ok or (probe.size and probe.size != size):
        issues.append("download")
    if probe and probe.sha256 and probe.sha256 != digest:
        issues.append("hash")
    old_size = None
    if previous:
        old_name = name.replace(tag[1:], previous["tag_name"][1:], 1)
        old_size = assets(previous).get(old_name, {}).get("size")
    if (isinstance(old_size, int) and old_size > 0 and isinstance(size, int)
            and size > old_size * 1.25 and size - old_size > 1024 * 1024):
        issues.append("growth")
    return {"name": name, "size": size, "previous": old_size, "sha256": digest,
            "http": probe.code if probe else 0, "issues": sorted(set(issues))}


def check_platform(platform, track, manifest, probes):
    current = track[0]
    tag = current["tag_name"]
    previous = track[1] if len(track) > 1 else {}
    files = assets(current)
    checksum_name = "SHA256SUMS.txt"
    if platform == "android" and "SHA256SUMS-android.txt" in files:
        checksum_name = "SHA256SUMS-android.txt"
    checksum = probes.get(base_url(tag) + checksum_name)
    sums = checksum_map(checksum.text) if checksum and checksum.ok else {}
    packages = [inspect_file(platform, current, previous, spec, manifest, sums,
                             probes.get(base_url(tag) + spec[2])) for spec in expected(tag, platform, files)]
    issues = {issue for f in packages for issue in f["issues"]}
    if current.get("prerelease") != bool(TAG.fullmatch(tag)[4]):
        issues.add("channel")
    if len(files) != len(current.get("assets") or []):
        issues.add("asset")
    metadata = files.get(checksum_name, {})
    if (not sums or metadata.get("state") != "uploaded" or
            metadata.get("browser_download_url") != base_url(tag) + checksum_name or
            metadata.get("digest") != "sha256:" + checksum.sha256):
        issues.add("sums")
    return {"id": platform, "tag": tag, "previous": previous.get("tag_name"),
            "files": packages, "issues": sorted(issues), "status": status(issues)}


def package_manager(manager, source, current):
    """Compare both architectures with the stable GitHub asset, without evaluating Ruby."""
    tag = current["tag_name"]
    issue = set()
    version = ""
    values = {}
    if manager == "scoop":
        data = source.json()
        if isinstance(data, dict):
            version = str(data.get("version") or "")
            buckets = data.get("architecture")
            if isinstance(buckets, dict):
                for name, arch in (("64bit", "x64"), ("arm64", "arm64")):
                    row = buckets.get(name)
                    if isinstance(row, dict):
                        values[arch] = row.get("url"), row.get("hash")
    else:
        content = source.text
        versions = re.findall(r'^\s*version\s+"([^"]+)"', content, re.M)
        urls = re.findall(r'^\s*url\s+"([^"]+)"', content, re.M)
        mappings = re.search(r'^\s*arch\s+arm:\s*"([^"]+)",\s*intel:\s*"([^"]+)"', content, re.M)
        digests = re.search(r'^\s*sha256\s+arm:\s*"([^"]+)",\s*intel:\s*"([^"]+)"', content, re.M)
        if len(versions) == len(urls) == 1 and mappings and digests:
            version = versions[0]
            for i, arch in enumerate(("arm64", "x64"), 1):
                url = urls[0].replace("#{version}", version).replace("#{arch}", mappings[i])
                values[arch] = url, digests[i]
    if not source.ok or not TAG.fullmatch("v" + version) or len(values) != 2:
        issue.add("recipe")
    elif version != tag[1:]:
        issue.add("sync")
    else:
        platform = "windows" if manager == "scoop" else "macos"
        for arch, ext, name in expected(tag, platform):
            if ext not in ("zip", "dmg"):
                continue
            url, digest = values[arch]
            if url != base_url(tag) + name:
                issue.add("recipe")
            if (not SHA256.fullmatch(str(digest)) or
                    "sha256:" + str(digest) != assets(current).get(name, {}).get("digest")):
                issue.add("hash")
    return {"id": manager, "tag": "v" + version if TAG.fullmatch("v" + version) else None,
            "status": status(issue), "issues": sorted(issue)}
