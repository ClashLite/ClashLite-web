"""Offline links, cache revisions and static assets used by public pages."""
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
import re
import unittest
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1]


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if tag != "base" and value and name in {"src", "href", "poster"}:
                self.refs.append(value)


class SiteAssets(unittest.TestCase):
    def test_public_refs_and_cache_parameters(self):
        versions = defaultdict(set)
        files = list(ROOT.glob("*.html"))
        self.assertGreaterEqual(len(files), 14)
        for file in files + list((ROOT / "css").glob("*.css")):
            text = file.read_text(encoding="utf-8")
            if file.suffix == ".html":
                parser = Links()
                parser.feed(text)
                refs = parser.refs
            else:
                refs = re.findall(r"""url\(["']?([^'")]+)""", text)
            for value in refs:
                link = urlsplit(value)
                if link.scheme or link.netloc or not link.path:
                    continue
                name = unquote(link.path)
                if name.startswith("/ClashLite-web/"):
                    path = ROOT / name.removeprefix("/ClashLite-web/")
                else:
                    path = file.parent / name
                if path.is_dir():
                    path = path / "index.html"
                with self.subTest(file=file.name, target=value):
                    self.assertTrue(path.resolve().is_relative_to(ROOT))
                    self.assertTrue(path.is_file(), path)
                    if path.suffix in (".css", ".js"):
                        versions[path.resolve()].add(link.query)
        for path, values in versions.items():
            self.assertEqual(len(values), 1, f"Mixed script versions for {path.name}")
        self.assertTrue(versions[ROOT / "js" / "site.js"])


if __name__ == "__main__":
    unittest.main()
