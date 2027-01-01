"""Read fixed public branches and release files as data. Never checkout or run upstream code."""
from __future__ import annotations

from pathlib import Path, PurePosixPath
import hashlib
import os
import re
import subprocess


def sha(data):
    return hashlib.sha256(data).hexdigest()


class PublicRepo:
    def __init__(self, path):
        self.path = Path(path).resolve()
        self.head = self.ref("refs/remotes/origin/main") or self.ref("refs/heads/main")
        if not self.head:
            raise ValueError("Missing public main branch")

    def git(self, *args, optional=False):
        env = dict(os.environ, GIT_TERMINAL_PROMPT="0", GIT_OPTIONAL_LOCKS="0")
        run = subprocess.run(["git", "-C", str(self.path), *args], capture_output=True, env=env, timeout=100)
        if run.returncode:
            if optional:
                return None
            raise ValueError("Public revision or file unavailable")
        return run.stdout

    def ref(self, name):
        raw = self.git("rev-parse", "--verify", "--quiet", "--end-of-options", name + "^{commit}", optional=True)
        if raw:
            rev = raw.decode("ascii").strip()
            if re.fullmatch("[a-f0-9]{40}", rev):
                return rev
        return None

    def stable(self, tag):
        if not re.fullmatch(r"v\d+\.\d+\.\d+(?:-fix)?", tag):
            raise ValueError("Expected a published stable version")
        rev = self.ref("refs/tags/" + tag)
        if not rev:
            raise ValueError("Stable tag missing from checkout")
        return rev

    def files(self, folder):
        data = self.git("ls-tree", "-rz", "--name-only", self.head, "--", folder)
        return [p.decode("utf-8") for p in data.split(b"\0") if p]

    def read(self, rev, name, limit=4_000_000):
        if (not re.fullmatch("[a-f0-9]{40}", rev) or not re.fullmatch("[a-zA-Z0-9./_-]+", name)
                or ".." in name or name.startswith("/") or str(PurePosixPath(name)) != name):
            raise ValueError("Unsafe public file name")
        # Reject symlinks and gitlinks, including in partial clones.
        row = self.git("ls-tree", rev, "--", name)
        if not row.startswith(b"100644 blob ") or not row.endswith(b"\t" + name.encode("ascii") + b"\n"):
            raise ValueError("Expected a regular public file")
        spec = rev + ":" + name
        size = int(self.git("cat-file", "-s", spec))
        if not 0 < size <= limit:
            raise ValueError("Empty or oversized public file")
        blob = self.git("cat-file", "blob", spec)
        if len(blob) != size:
            raise ValueError("Truncated public file")
        return blob
