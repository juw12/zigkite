"""Show the new Zigkite site on this computer, with the same rules the live host applies.

python serve.py            opens it in the browser
python serve.py --quiet    only serves it and prints the address
Close the window to stop it.
"""
import fnmatch
import functools
import random
import sys
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE / "site"


def read_rules(folder):
    """Read the _headers file the way Cloudflare Pages does: a path, then indented name: value lines."""
    rules = []
    pattern = None
    source = folder / "_headers"
    if not source.exists():
        return rules
    for line in source.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        if not line.startswith((" ", "\t")):
            pattern = line.strip()
            continue
        name, value = line.strip().split(":", 1)
        rules.append((pattern, name.strip(), value.strip()))
    return rules


# Python waits with only five callers in line; a page with many files needs more.
ThreadingHTTPServer.request_queue_size = 64


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".woff2": "font/woff2",
        ".webp": "image/webp",
        ".html": "text/html; charset=utf-8",
    }
    rules = read_rules(SITE)

    def log_message(self, *args):
        pass

    def end_headers(self):
        path = self.path.split("?")[0]
        for pattern, name, value in self.rules:
            if name.lower() != "cache-control" and fnmatch.fnmatchcase(path, pattern):
                self.send_header(name, value)
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_error(self, code, message=None, explain=None):
        """A wrong address shows the site's own page, as it does live."""
        lost = SITE / "404.html"
        if code != 404 or not lost.exists():
            return super().send_error(code, message, explain)
        body = lost.read_bytes()
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def open_server(handler):
    """The first fixed port keeps saved browser data between visits; others are a fallback."""
    for port in [24817, *(random.randint(20000, 48000) for _ in range(40))]:
        try:
            return ThreadingHTTPServer(("127.0.0.1", port), handler)
        except OSError:
            continue
    raise SystemExit("No free port on this computer.")


def main():
    server = open_server(functools.partial(Handler, directory=str(SITE)))
    address = f"http://127.0.0.1:{server.server_port}/"
    print("Zigkite is open at", address, flush=True)
    print("Close this window when you are done.", flush=True)
    if "--quiet" not in sys.argv:
        webbrowser.open(address)
    server.serve_forever()


main()
