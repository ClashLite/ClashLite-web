"""Synchronize the eight approved home images from published stable tags only."""
from io import BytesIO
from itertools import product

from explore import offers
from public_source import sha
import release_checks

NAMES = tuple("-".join(x) + ".webp" for x in product(("home", "android"), ("zh", "en"), ("light", "dark")))
PATHS = {"assets/" + name for name in NAMES}
INDEX = "data/previews.json"


def validate(files):
    from PIL import Image
    if set(files) != set(NAMES):
        raise ValueError("Incomplete preview set")
    pairs, hashes = {}, {}
    for name in NAMES:
        raw = files[name]
        if (not 12 < len(raw) <= 5_000_000 or raw[:4] != b"RIFF" or raw[8:12] != b"WEBP"
                or int.from_bytes(raw[4:8], "little") + 8 != len(raw)):
            raise ValueError("Invalid WebP container")
        with Image.open(BytesIO(raw), formats=["WEBP"]) as image:
            w, h = image.size
            low, high = (0.35, 0.76) if name.startswith("android-") else (1.0, 2.0)
            if (not 480 <= min(w, h) or max(w, h) > 5000 or w*h > 12_000_000
                    or not low <= w/h <= high or image.is_animated or image.getexif()
                    or image.info.get("xmp")):
                raise ValueError("Unexpected dimensions or metadata")
            pair = name.rsplit("-", 1)[0]
            if pairs.setdefault(pair, image.size) != image.size:
                raise ValueError("Mismatched light and dark dimensions")
            image.load()
            lo, hi = image.convert("L").getextrema()
            if lo == hi:
                raise ValueError("Empty screenshot")
        hashes[name] = sha(raw)
    if len(set(hashes.values())) != len(NAMES):
        raise ValueError("Duplicate screenshot or missing theme/language")
    return hashes


def targets(releases, manifest):
    """Require a stable asset listed in both the public catalog and the update channel."""
    sources = {}
    published = {(r["platform"], "v" + r["version"]) for r in manifest if "stable" in r["version_channel"]}
    for kind, tag, _, files in offers(releases):
        if kind != "stable":
            continue
        for target in files:
            system = target.split("-", 1)[0]
            if (system, tag) not in published:
                continue
            family = "android" if system == "android" else "home"
            if family not in sources or version(tag) > version(sources[family]):
                sources[family] = tag
    for family in ("home", "android"):
        expected = [tag for system, tag in published if (system == "android") == (family == "android")]
        if not expected or sources.get(family) != max(expected, key=version):
            raise ValueError("Missing matching public stable releases")
    return sources


def version(tag):
    return release_checks.key({"tag_name": tag, "draft": False})


def collect(client, releases, manifest):
    refs = {family: client.stable(tag) for family, tag in targets(releases, manifest).items()}
    files = {name: client.read(refs[name.split("-")[0]], "docs/preview/" + name, 5_000_000) for name in NAMES}
    return files, validate(files)
