"""Serve the guided lesson at localhost:8000. Use --classic for the full lab library."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
PROJECT = Path.home() / ".config" / "security-explorer" / "lesson-1.json"


class PreviewHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.directory == str(ROOT / "docs" / "learn") and urlsplit(self.path).path == "/project.json":
            # Only serve the optional private example to the local lesson itself.
            allowed = {f"{host}:{self.server.server_port}" for host in ("localhost", "127.0.0.1")}
            if (self.headers.get("Host") not in allowed
                    or self.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin"
                    or self.headers.get("X-Lesson") != "1"):
                self.send_error(403)
                return
            data = PROJECT.read_bytes() if PROJECT.is_file() else b"null"
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

    def translate_path(self, path):
        if urlsplit(path).path == "/labs/identity.js":
            return str(ROOT / "docs" / "labs" / "identity.js")
        return super().translate_path(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        super().end_headers()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--classic", action="store_true", help="Preview the original docs site")
    directory = ROOT / "docs" if parser.parse_args().classic else ROOT / "docs" / "learn"
    handler = partial(PreviewHandler, directory=str(directory))
    with ThreadingHTTPServer(("127.0.0.1", 8000), handler) as server:
        print("Security Explorer: http://localhost:8000/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
