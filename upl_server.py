import http.server, socketserver, os, sys

OUT = r"C:\Work\VoiceSoccer\pbshare"
os.makedirs(OUT, exist_ok=True)
counter = [0]

class H(http.server.BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()
    def do_GET(self):
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b'up')
    def do_POST(self):
        n = int(self.headers.get('Content-Length', 0))
        data = self.rfile.read(n)
        counter[0] += 1
        name = self.headers.get('X-Name', 'up%d.bin' % counter[0])
        name = os.path.basename(name)
        with open(os.path.join(OUT, name), 'wb') as f:
            f.write(data)
        sys.stderr.write('saved %s %d bytes\n' % (name, n))
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b'ok')
    def log_message(self, *a): pass

socketserver.ThreadingTCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(('127.0.0.1', 8922), H) as s:
    s.serve_forever()
