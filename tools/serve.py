#!/usr/bin/env python3
"""Tiny local preview server that maps clean URLs the way GitHub Pages does.

    python3 tools/serve.py            # http://127.0.0.1:8080
    python3 tools/serve.py 9000       # another port

/careers -> careers.html, /folder/ -> folder/index.html, unknown -> 404.html (status 404).
Standard library only. Serves the repo root (the folder above tools/).
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parent.parent


def resolve(url_path: str):
    """Return the file a clean URL maps to, or None. Shared with qa.py."""
    p = unquote(urlsplit(url_path).path)
    if not p.startswith("/"):
        p = "/" + p
    rel = p.lstrip("/")
    cand = ROOT / rel
    if p.endswith("/"):
        cand = cand / "index.html"
        return cand if cand.is_file() else None
    if cand.is_file():
        return cand
    html = ROOT / (rel + ".html")
    if html.is_file():
        return html
    idx = cand / "index.html"
    return idx if idx.is_file() else None


class Handler(SimpleHTTPRequestHandler):
    def send_head(self):
        target = resolve(self.path)
        if target is None:
            body = (ROOT / "404.html").read_bytes() if (ROOT / "404.html").is_file() else b"Not found"
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return None
        rel = "/" + target.relative_to(ROOT).as_posix()
        q = urlsplit(self.path).query
        self.path = rel + ("?" + q if q else "")
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        if "-v" in sys.argv:
            super().log_message(*args)


def main():
    port = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8080)
    srv = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT)))
    print(f"Serving {ROOT} at http://127.0.0.1:{port}/ (Ctrl+C to stop)")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
