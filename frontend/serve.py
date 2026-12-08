"""Development file server for the CareSphere frontend.

`python -m http.server` sends no Cache-Control header, so Chrome applies its
own heuristic and happily serves a stale .js or .css for minutes after you
have changed it. During development that looks exactly like broken code: the
HTML updates, the modules do not, and half the page is left speaking the
previous version.

This is the same server with two things added.

1.  Caching is disabled.

2.  /api is proxied to the Flask backend, so the whole application is served
    from ONE origin during development. Without this the page sits on :5500
    and calls :5000, which is a cross-origin request: it needs CORS on the
    backend, it makes session cookies awkward, and some browsers and embedded
    webviews refuse it outright. Proxying removes the second origin instead
    of negotiating with it. A small script is injected into each HTML page to
    point config.js at this origin; no page in the repository is changed.

    python serve.py                  # http://127.0.0.1:5500, API at :5000
    python serve.py 5501             # another frontend port
    python serve.py 5500 5001        # another backend port
"""

import http.client
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

BACKEND_HOST = "127.0.0.1"
BACKEND_PORT = 5000

# Injected just before </head> so it runs before any module import, which is
# what config.js needs: it reads this on first evaluation.
INJECT = b"<script>window.__CARESPHERE_API__ = window.location.origin;</script>\n</head>"

# Hop-by-hop headers must not be forwarded; they describe this connection, not
# the message being relayed.
HOP_BY_HOP = {
    "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
    "te", "trailers", "transfer-encoding", "upgrade",
}


class DevHandler(SimpleHTTPRequestHandler):
    # ---------------------------------------------------------------- proxy
    def _proxy(self) -> None:
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else None

        conn = http.client.HTTPConnection(BACKEND_HOST, BACKEND_PORT, timeout=30)
        try:
            headers = {
                k: v for k, v in self.headers.items()
                if k.lower() not in HOP_BY_HOP and k.lower() != "host"
            }
            headers["Host"] = f"{BACKEND_HOST}:{BACKEND_PORT}"
            conn.request(self.command, self.path, body=body, headers=headers)
            upstream = conn.getresponse()
            payload = upstream.read()

            self.send_response(upstream.status)
            for key, value in upstream.getheaders():
                if key.lower() in HOP_BY_HOP or key.lower() == "content-length":
                    continue
                self.send_header(key, value)
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        except ConnectionRefusedError:
            self.send_error(502, "Backend not reachable on %s:%s" % (BACKEND_HOST, BACKEND_PORT))
        finally:
            conn.close()

    def _is_api(self) -> bool:
        return self.path.split("?")[0].startswith("/api")

    # ------------------------------------------------------------- methods
    def do_GET(self) -> None:
        if self._is_api():
            return self._proxy()
        if self.path.split("?")[0].rstrip("/").endswith(".html") or self.path in ("/", ""):
            return self._serve_html()
        super().do_GET()

    def do_HEAD(self) -> None:
        self._proxy() if self._is_api() else super().do_HEAD()

    def do_POST(self) -> None:
        self._proxy() if self._is_api() else self.send_error(405)

    do_PUT = do_PATCH = do_DELETE = do_OPTIONS = do_POST

    # --------------------------------------------------------------- static
    def _serve_html(self) -> None:
        """Serve an HTML page with the API origin pinned to this server."""
        path = self.translate_path(self.path)
        if path.endswith("/"):
            path += "index.html"
        try:
            with open(path, "rb") as handle:
                page = handle.read()
        except OSError:
            return super().do_GET()

        if b"</head>" in page:
            page = page.replace(b"</head>", INJECT, 1)

        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(page)))
        self.end_headers()
        self.wfile.write(page)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.command, self.path))


def main() -> None:
    global BACKEND_PORT
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5500
    if len(sys.argv) > 2:
        BACKEND_PORT = int(sys.argv[2])
    handler = partial(DevHandler, directory=".")
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"CareSphere frontend on http://127.0.0.1:{port}  (caching disabled)")
        print(f"  /api proxied to http://{BACKEND_HOST}:{BACKEND_PORT}  (single origin)")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nstopped")


if __name__ == "__main__":
    main()
