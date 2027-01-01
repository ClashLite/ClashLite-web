"""Local-only preview, including GitHub Pages-style 404s and on-demand checks."""
import argparse
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
from pathlib import Path
import re
from threading import Lock
import time
from urllib.parse import unquote, urlsplit

from health import OUTPUT, collect, read_report, record

ROOT = Path(__file__).resolve().parents[1]
REPORT = "data/health.json"
PUBLIC = {"update.json", "LICENSE", "NOTICE", "data/notes.json", REPORT}
PUBLIC.update({"data/previews.json", "data/benchmarks.json", "data/experiments.json", "data/rules.json", "data/community.json"})
PUBLIC.update(p.name for p in ROOT.glob("*.html"))
TYPES = {".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp",
         ".woff2": "font/woff2", ".ttf": "font/ttf",
         ".css": "text/css", ".html": "text/html; charset=utf-8"}


class Server(ThreadingHTTPServer):
    request_queue_size = 64


class Preview(BaseHTTPRequestHandler):
    def resource(self):
        path = unquote(urlsplit(self.path).path).lstrip("/")
        if path == "ClashLite-web":
            return None
        return path.removeprefix("ClashLite-web/") or "index.html"

    def send(self, data, mime, code=200, preview=False):
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if preview:
            self.send_header("X-ClashLite-Preview", "1")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        name = self.resource()
        if name is None:
            self.send_response(301)
            self.send_header("Location", "/ClashLite-web/")
            self.end_headers()
            return
        if name == REPORT and self.server.report:
            self.send(json.dumps(self.server.report).encode(), "application/json", preview=True)
            return
        if name in PUBLIC or re.fullmatch(r"(?:assets|js|css)/(?:[\w-]+/)*[\w.-]+\.(js|css|svg|png|webp|jpg|txt|md|ttf|woff2?)", name):
            path = (ROOT / name).resolve()
            if path.is_relative_to(ROOT) and path.is_file():
                mime = TYPES.get(path.suffix, mimetypes.guess_type(name)[0] or "application/octet-stream")
                self.send(path.read_bytes(), mime)
                return
        self.send((ROOT / "404.html").read_bytes(), TYPES[".html"], 404)

    def do_POST(self):
        # A page on another origin must not be able to start network checks.
        authority = f"127.0.0.1:{self.server.server_port}"
        if (self.resource() != REPORT or self.headers.get("Host") != authority
                or self.headers.get("Origin") != "http://" + authority
                or self.headers.get("X-ClashLite-Refresh") != "1"):
            self.send_error(403)
            return
        if not self.server.lock.acquire(blocking=False):
            self.send_error(409)
            return
        try:
            if time.monotonic() >= self.server.next_check:
                self.server.next_check = time.monotonic() + 60
                snapshot = collect()
                # In-memory only. Refresh never edits files in the working tree.
                previous = json.loads(json.dumps(self.server.report))
                self.server.report = record(snapshot, previous, datetime.now(timezone.utc))
            self.do_GET()
        finally:
            self.server.lock.release()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4174)
    args = parser.parse_args()
    with Server(("127.0.0.1", args.port), Preview) as server:
        server.lock = Lock()
        server.report = read_report(OUTPUT)
        server.next_check = 0
        print(f"http://127.0.0.1:{server.server_port}/brand.html", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
