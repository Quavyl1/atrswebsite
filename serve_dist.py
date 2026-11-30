#!/usr/bin/env python3
"""Static server for the ATRS production build with no-cache headers,
so the live preview always shows the latest files."""
import http.server, functools

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Expires", "0")
        super().end_headers()

handler = functools.partial(NoCacheHandler, directory="/home/user/workspace/dist")
http.server.ThreadingHTTPServer(("0.0.0.0", 8080), handler).serve_forever()
