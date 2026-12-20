#!/usr/bin/env python3
"""Lightweight static/SPA server for CanTax Studio dist/ bundle."""

import argparse
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

DIST_DIR = Path(__file__).resolve().parent / "dist"


class CanTaxHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST_DIR), **kwargs)

    def end_headers(self) -> None:
        path = urlsplit(self.path).path
        if path.startswith("/assets/"):
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def do_GET(self) -> None:
        req_path = urlsplit(self.path).path
        target = (DIST_DIR / req_path.lstrip("/")).resolve()
        if (
            not str(target).startswith(str(DIST_DIR))
            or not target.exists()
            or target.is_dir()
        ):
            if not req_path.startswith("/assets/"):
                self.path = "/index.html"
        super().do_GET()

    def log_message(self, format: str, *args) -> None:
        # Keep journal logs concise
        if os.environ.get("CANTAX_LOG_REQUESTS"):
            super().log_message(format, *args)


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve CanTax Studio static build")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=5002)
    args = parser.parse_args()

    if not DIST_DIR.is_dir():
        raise SystemExit(f"dist directory not found at {DIST_DIR}. Run `npm run build` first.")

    server = ThreadingHTTPServer((args.host, args.port), CanTaxHandler)
    print(f"Serving CanTax Studio ({DIST_DIR}) on http://{args.host}:{args.port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
