"""Serve the local lab UI at http://localhost:8000/."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class PreviewHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    docs = Path(__file__).resolve().parents[1] / "docs"
    handler = partial(PreviewHandler, directory=str(docs))
    with ThreadingHTTPServer(("127.0.0.1", 8000), handler) as server:
        print("Security Explorer: http://localhost:8000/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
