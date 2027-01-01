"""Admit reviewed benchmark pairs, keeping published samples and their own test conditions."""
from __future__ import annotations

import csv
from datetime import date
from decimal import Decimal
import io
import json
import re

from public_source import sha

FOLDER = "docs/benchmarks/"
REPORT = re.compile(r"docs/benchmarks/(\d{4}-\d\d-\d\d(?:-[a-z0-9][a-z0-9-]{0,39})?)/report\.json")
LEGACY = {"windows": "2026-12-26/samples.csv", "macos": "2026-12-23/samples.csv",
          "android": "2026-12-31/samples.csv", "startup": "2026-12-22-startup.md"}
COLUMNS = {
    "windows": ("private_commit_mib", "app_private_mib,concord_private_mib,total_private_mib,"
                "app_commit_mib,concord_commit_mib,total_commit_mib"),
    "macos": ("footprint_bytes", "window_bytes,tray_bytes,concord_bytes,total_bytes"),
    "android": ("pss_kib", "ui_pss_kib,vpn_pss_kib,total_pss_kib"),
}


def literal(value, limit=128):
    if (not isinstance(value, str) or not 0 < len(value.strip()) <= limit
            or any(c in value for c in "\r\n<>@") or "://" in value or not value.isprintable()):
        raise ValueError("Expected public plain text")


def translated(value):
    if not isinstance(value, dict) or set(value) != {"zh", "en"}:
        raise ValueError("Bilingual report details required")
    for text in value.values():
        literal(text, 720)


def validate(meta, raw, slug):
    if set(meta) != {"schema", "approved", "platform", "date", "device", "os", "version", "build",
                     "core", "metric", "interval_s", "method", "profile", "network", "groups", "sha256"}:
        raise ValueError("Unexpected report fields")
    if type(meta["schema"]) is not int or meta["schema"] != 1 or meta["approved"] is not True:
        raise ValueError("Unapproved report")
    platform = meta["platform"]
    if platform not in COLUMNS or meta["metric"] != COLUMNS[platform][0]:
        raise ValueError("Incompatible memory metric")
    if (not REPORT.fullmatch(FOLDER + slug + "/report.json")
            or date.fromisoformat(meta["date"]).isoformat() != slug[:10]):
        raise ValueError("Report date mismatch")
    for field in ("device", "os", "core", "version", "build"):
        literal(meta[field])
    if not meta["os"].lower().startswith(platform + " "):
        raise ValueError("OS must name the measured platform and version")
    if not re.fullmatch(r"\d+\.\d+\.\d+(?:[-+][\w.+-]+)?", meta["version"]):
        raise ValueError("Invalid app version")
    if type(meta["interval_s"]) not in (float, int) or not 0 < meta["interval_s"] <= 86400:
        raise ValueError("Invalid sampling interval")
    for field in ("method", "network", "profile"):
        translated(meta[field])
    groups = {}
    if not isinstance(meta["groups"], list) or len(meta["groups"]) != 2:
        raise ValueError("Expected two comparison groups")
    for row in meta["groups"]:
        if set(row) != {"phase", "label", "count"} or not re.fullmatch("[a-z][a-z0-9_]{0,40}", row["phase"]):
            raise ValueError("Unknown phase")
        translated(row["label"])
        if type(row["count"]) is not int or not 2 <= row["count"] <= 2000:
            raise ValueError("Invalid sample count")
        groups[row["phase"]] = row["count"]
    if len(groups) != 2 or len(set(groups.values())) != 1:
        raise ValueError("Paired series must be distinct and use the same count")
    if sha(raw) != meta["sha256"]:
        raise ValueError("Sample checksum mismatch")
    text = raw.decode("utf-8")
    if '"' in text or "\x00" in text or len(raw) > 1_000_000:
        raise ValueError("Only plain numeric CSV is supported")
    rows = csv.reader(io.StringIO(text, newline=""), strict=True)
    columns = ("phase,sample," + COLUMNS[platform][1]).split(",")
    if next(rows, None) != columns:
        raise ValueError("Unexpected CSV header")
    counters = dict.fromkeys(groups, 0)
    for fields in rows:
        if len(fields) != len(columns):
            raise ValueError("Invalid column count")
        phase, ordinal, *values = fields
        if phase not in counters or ordinal != str(counters[phase] + 1):
            raise ValueError("Missing, repeated or out-of-order samples")
        counters[phase] += 1
        rule = r"\d{1,8}(?:\.\d{1,6})?" if platform == "windows" else r"\d{1,15}"
        if not all(re.fullmatch(rule, v, re.ASCII) for v in values):
            raise ValueError("Expected finite non-negative samples")
        nums = list(map(Decimal, values))
        width = 4 if platform == "macos" else 3
        for i in range(0, len(nums), width):
            *parts, total = nums[i:i + width]
            tolerance = Decimal("0.1") if platform == "windows" else 0
            if total <= 0 or sum(parts) <= 0 or abs(sum(parts) - total) > tolerance:
                raise ValueError("Process values do not add up")
    if counters != groups:
        raise ValueError("Incorrect sample count")
    return text


def history(source, previous):
    """Link the four pre-schema records only when the source reproduces them exactly."""
    saved = dict(previous.get("sources", {}))
    for name, suffix in LEGACY.items():
        if name in saved:
            continue
        path = FOLDER + suffix
        try:
            data = source.read(source.head, path)
        except ValueError:
            continue
        text = data.decode("utf-8")
        if name == "startup":
            rows = re.findall(r"^\| (\d+) \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \|$", text, re.M)
            text = "sample,main_ms,present_ms,show_ms\n" + "".join(",".join(r) + "\n" for r in rows)
        if previous.get(name) == text:
            saved[name] = {"path": path, "revision": source.head, "sha256": sha(data)}
    return saved


def refresh(source, previous):
    data = dict(previous)
    sources = history(source, previous)
    if sources:
        data["sources"] = sources
    reports = dict(previous.get("reports", {}))
    for path in sorted(source.files(FOLDER)):
        match = REPORT.fullmatch(path)
        if not match or match[1] in reports:
            continue
        meta = json.loads(source.read(source.head, path, 24_000))
        if not isinstance(meta, dict):
            raise ValueError("Invalid benchmark metadata")
        if meta.get("approved") is not True:
            continue
        slug = match[1]
        raw = source.read(source.head, FOLDER + slug + "/samples.csv", 1_000_000)
        reports[slug] = {"revision": source.head, "meta": meta, "csv": validate(meta, raw, slug)}
    if reports:
        data["reports"] = reports
    return data
