"""Development file server for the CareSphere frontend.

`python -m http.server` sends no Cache-Control header, so Chrome applies its
own heuristic and happily serves a stale .js or .css for minutes after you
have changed it. During development that looks exactly like broken code: the
HTML updates, the modules do not, and half the page is left speaking the
previous version.

This is the same server with one header added.

    python serve.py            # http://127.0.0.1:5500
    python serve.py 5501       # another port
"""

import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):
        # One line per request, without the repeated timestamp noise.
        sys.stderr.write("%s %s\n" % (self.command, self.path))


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5500
    handler = partial(NoCacheHandler, directory=".")
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"CareSphere frontend on http://127.0.0.1:{port}  (caching disabled)")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nstopped")


if __name__ == "__main__":
    main()
