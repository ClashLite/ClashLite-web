"""Refresh the website's public roadmap and contributor snapshot. No credentials needed."""

from datetime import datetime, timezone
import json
from pathlib import Path
import re
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "community.json"
BOARD = "/orgs/ClashLite/projectsV2/1"
# The five pinned projects and the shared community repository. Forks and
# superseded repositories may contain the same history as the main projects.
REPOS = ("Clash-Lite", "ClashLite-web", "ClashLite-Rules", "scoop-bucket", "homebrew-tap", ".github")
FIELDS = ("Status", "模块", "平台")
ISSUE = re.compile(r"https://github\.com/ClashLite/(?!\.{1,2}/)([A-Za-z0-9_.-]+)/(issues|pull)/([1-9]\d*)")
LOGIN = re.compile(r"[A-Za-z0-9][A-Za-z0-9-]{0,38}")


def pages(path, **params):
    for page in range(1, 101):
        query = urlencode(dict(params, per_page=100, page=page))
        req = Request("https://api.github.com" + path + "?" + query, headers={
            "Accept": "application/vnd.github+json", "User-Agent": "ClashLite-Web",
            "X-GitHub-Api-Version": "2022-11-28",
        })
        with urlopen(req, timeout=20) as response:
            data = response.read(10_000_001)
            if len(data) > 10_000_000:
                raise ValueError("GitHub page too large")
            rows = json.loads(data)
            if not isinstance(rows, list):
                raise ValueError("Unexpected GitHub response")
            yield from rows
            if 'rel="next"' not in response.headers.get("Link", ""):
                return
    raise ValueError("Too many pages, keeping the previous snapshot")


def active_repos(fetch):
    # The allowlist prevents forks and superseded clients from double-counting their history.
    repos = list(fetch("/orgs/ClashLite/repos", type="public"))
    known = {r["name"]: r for r in repos if r.get("name") in REPOS}
    if set(known) != set(REPOS):
        raise ValueError("Incomplete repository list")
    return [name for name in REPOS if not any(known[name].get(key)
            for key in ("fork", "archived", "disabled", "private"))]


def contributor_list(fetch=pages, repos=REPOS):
    users = {}
    for repo in repos:
        rows = list(fetch(f"/repos/ClashLite/{repo}/contributors"))
        if not rows:
            raise ValueError("Missing contributor response")
        seen = set()
        for row in rows:
            login = row.get("login", "")
            if row.get("type") != "User" or not LOGIN.fullmatch(login):
                continue
            uid = int(row["id"])
            count = int(row["contributions"])
            if uid <= 0 or count <= 0:
                continue
            seen.add(uid)
            user = users.setdefault(uid, {"id": uid, "login": login, "repos": {}})
            user["repos"][repo] = count
        if not seen and not all(row.get("type") == "Bot" for row in rows):
            raise ValueError("Unexpected contributor records")
    return sorted(users.values(), key=lambda x: x["login"].lower())


def options(field):
    value = field.get("value")
    if not value:
        return []
    rows = value if isinstance(value, list) else [value]
    return [v["name"]["raw"] for v in rows if isinstance(v, dict) and v.get("name")]


def public_item(row):
    content = row.get("content") or {}
    url = content.get("html_url") or ""
    title = content.get("title")
    if (row.get("archived_at") or row.get("is_archived") or content.get("draft")
            or content.get("private") or (content.get("repository") or {}).get("private")
            or str(row.get("content_type", "Issue")).lower() not in ("issue", "pullrequest", "pull_request")
            or not ISSUE.fullmatch(url)
            or not isinstance(title, str) or not title.strip()):
        return None
    values = {field["name"]: options(field) for field in row.get("fields", [])}
    if not all(name in values for name in FIELDS):
        raise ValueError("Missing project fields, keeping the previous snapshot")
    # Omit drafts, raw markdown, authors, discussion bodies and private details.
    return {"url": url, "title": title.strip(), "status": next(iter(values["Status"]), ""),
            "module": next(iter(values["模块"]), ""), "platforms": values["平台"]}


def roadmap(fetch=pages):
    fields = {f["name"]: f["id"] for f in fetch(BOARD + "/fields") if f["name"] in FIELDS}
    ids = [int(fields[key]) for key in FIELDS]
    if len(set(ids)) != len(FIELDS) or min(ids) <= 0:
        raise ValueError("Invalid project fields")
    rows = fetch(BOARD + "/items", fields=",".join(map(str, ids)))
    unique = {}
    for row in rows:
        item = public_item(row)
        if item:
            unique[item["url"]] = item
    return {"fields": ids, "items": list(unique.values())}


def snapshot(fetch=pages):
    board = roadmap(fetch)
    users = contributor_list(fetch)
    if not users:
        raise ValueError("No contributors returned, keeping the previous snapshot")
    return {"updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            **board, "contributors": users}


def refresh(previous, category, fetch=pages, *, now=None):
    """One source can change even when the other API is unavailable."""
    if category == "roadmap":
        updates = roadmap(fetch)
        if not updates["items"]:
            raise ValueError("Empty project, keeping the previous snapshot")
    elif category == "contributors":
        users = contributor_list(fetch, active_repos(fetch))
        if not users:
            raise ValueError("Empty contributor list")
        updates = {"contributors": users}
    else:
        raise ValueError("Unknown community source")
    if all(previous.get(key) == value for key, value in updates.items()):
        return previous
    when = now or datetime.now(timezone.utc).isoformat(timespec="seconds")
    out = dict(previous)
    for name in ("roadmap", "contributors"):
        out.setdefault(name + "Updated", previous.get("updated", when))
    out.update(updates)
    out[category + "Updated"] = out["updated"] = when
    return out


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("category", choices=("contributors", "roadmap", "all"), default="all", nargs="?")
    args = parser.parse_args()
    data = old = json.loads(OUTPUT.read_bytes())
    for source in (("contributors", "roadmap") if args.category == "all" else (args.category,)):
        data = refresh(data, source)
    if data == old:
        raise SystemExit(0)
    tmp = OUTPUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(OUTPUT)
    print(f"Saved {len(data['items'])} public items and {len(data['contributors'])} contributors")
