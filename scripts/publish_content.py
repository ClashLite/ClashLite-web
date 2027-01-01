"""Publish a verified data-only diff to main, then prove the Pages build is live."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.request import Request, urlopen

from release_checks import SITE
from sync_content import ALLOWED, ROOT, validate, write

REPO = "ClashLite/ClashLite-web"
MESSAGE = "chore(web): 同步公开数据与已审核的产品截图"


def candidates(folder):
    if not folder.is_dir() or folder.is_symlink():
        raise ValueError("Missing isolated candidate directory")
    data = {}
    for path in folder.rglob("*"):
        relative = path.relative_to(folder).as_posix()
        if path.is_symlink():
            raise ValueError("Links are not allowed")
        if path.is_dir() and relative in ("data", "assets"):
            continue
        if relative not in ALLOWED or not path.is_file() or not 0 < path.stat().st_size < 8_000_000:
            raise ValueError("Unexpected artifact file")
        data[relative] = path.read_bytes()
    if not data:
        raise ValueError("Empty artifact")
    return data


def git(*args, root=ROOT):
    return subprocess.check_output(["git", *args], cwd=root, timeout=90).decode().strip()


def ensure_base(expected, git=git):
    if (not re.fullmatch("[0-9a-f]{40}", expected) or git("rev-parse", "HEAD") != expected
            or git("branch", "--show-current") != "main"):
        raise RuntimeError("The source checkout changed. Run a fresh sync.")
    git("pull", "--ff-only", "--no-recurse-submodules", "--no-tags", "origin", "main")
    if git("rev-parse", "HEAD") != expected or git("rev-parse", "FETCH_HEAD") != expected:
        raise RuntimeError("New upstream changes. Refusing to publish a stale snapshot.")


def prepare(folder, expected):
    ensure_base(expected)
    if git("status", "--porcelain"):
        raise RuntimeError("Expected a clean checkout")
    data = candidates(folder)
    validate(ROOT, data)
    write(ROOT, data)


def publish(folder, expected):
    ensure_base(expected)
    data = candidates(folder)
    validate(ROOT, data)
    if git("diff", "--cached", "--name-only") or any((ROOT / name).read_bytes() != raw for name, raw in data.items()):
        raise RuntimeError("Candidate changed after verification")
    git("add", "--", *sorted(data))
    staged = set(git("diff", "--cached", "--name-only").splitlines())
    if not staged:
        print("No changed files")
        return
    if staged != data.keys() or git("diff", "--name-only") or git("ls-files", "--others", "--exclude-standard"):
        raise RuntimeError("Unapproved or unexpected working tree diff")
    git("diff", "--cached", "--check")
    git("-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
        "commit", "-m", MESSAGE, "--", *sorted(data))
    # Only the push and the Pages API receive GITHUB_TOKEN. Never force an update.
    git("-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential",
        "push", "origin", "HEAD:refs/heads/main")
    latest = git("rev-parse", "HEAD")
    print("Published", latest, ", ".join(sorted(data)), flush=True)
    deploy(latest, data)


def api(method, path):
    return json.loads(subprocess.check_output(
        ["gh", "api", "--method", method, "repos/" + REPO + "/pages/builds" + path], timeout=45))


def live(name, data, commit):
    url = SITE + name + "?rev=" + commit
    req = Request(url, headers={"User-Agent": "ClashLite-Website-Verify", "Cache-Control": "no-cache"})
    with urlopen(req, timeout=15) as f:
        return f.status == 200 and f.read(len(data) + 1) == data


def deploy(commit, data, api=api, verify=live, pause=time.sleep, attempts=32, *, retry=False):
    # Branch Pages can be queued immediately on push. Give it a short window
    # before asking for a build, otherwise two deployments cancel one another.
    def latest():
        try:
            build = api("GET", "/latest")
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            return {}
        return build if build.get("commit") == commit else {}

    for attempt in range(4):
        if attempt:
            pause(4)
        current = latest().get("status")
        if current in ("queued", "pending", "waiting", "building") or (current == "built" and not retry):
            print("Reusing Pages build", commit, flush=True)
            break
    else:
        try:
            api("POST", "")
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            # A build can be queued between the last status check and the POST.
            print("Checking for an existing Pages build", flush=True)
    pending = dict(data)
    for attempt in range(attempts):
        if attempt:
            pause(10)
        build = latest()
        if build.get("status") == "errored" and attempt > 1:
            raise RuntimeError("Pages build failed")
        if build.get("status") != "built":
            continue
        for name in list(pending):
            try:
                if verify(name, pending[name], commit):
                    del pending[name]
            except OSError:
                continue
        if not pending:
            print("Pages build and all live files verified", commit, len(data), flush=True)
            return
    raise RuntimeError("Could not confirm the Pages commit and live files")


def recover(expected):
    # A retry after a failed Pages build must not require a new content change.
    ensure_base(expected)
    if git("log", "-1", "--format=%s") != MESSAGE:
        print("No content deployment pending")
        return
    paths = set(git("diff", "--name-only", "HEAD^", "HEAD").splitlines())
    if not paths or not paths <= ALLOWED:
        raise ValueError("Unexpected files in previous sync")
    data = {path: (ROOT / path).read_bytes() for path in paths}
    build = api("GET", "/latest")
    if build.get("commit") == expected and build.get("status") == "built" and all(
            live(name, raw, expected) for name, raw in data.items()):
        print("Live files already match. No rebuild needed.")
        return
    deploy(expected, data, retry=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("step", choices=("prepare", "publish", "recover"))
    p.add_argument("--folder", type=Path)
    args = p.parse_args()
    if (os.environ.get("GITHUB_REPOSITORY") != REPO or os.environ.get("GITHUB_REF") != "refs/heads/main"
            or os.environ.get("GITHUB_ACTIONS") != "true"):
        raise SystemExit("Only available to the main-branch website workflow")
    expected = os.environ["GITHUB_SHA"]
    if args.step == "recover":
        recover(expected)
    elif args.folder:
        (prepare if args.step == "prepare" else publish)(args.folder, expected)
    else:
        p.error("Missing --folder")


if __name__ == "__main__":
    main()
