#!/usr/bin/env python3
"""Serve the project on http://localhost:8000/maps/ without browser caching."""

import functools
import http.server
from pathlib import Path


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


root = Path(__file__).resolve().parent.parent
server = http.server.ThreadingHTTPServer(("127.0.0.1", 8000), functools.partial(Handler, directory=str(root)))
print("Maps: http://localhost:8000/maps/")
server.serve_forever()
