# save server: receives base64 png payloads POSTed from helper page
import json,base64,os
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header('Access-Control-Allow-Origin','*')
        self.send_header('Access-Control-Allow-Methods','POST,GET,OPTIONS')
        self.send_header('Access-Control-Allow-Headers','*')
        self.send_header('Access-Control-Allow-Private-Network','true')
    def do_OPTIONS(self):
        self.send_response(204);self._cors();self.end_headers()
    def do_POST(self):
        if self.path.startswith('/save'):
            n=int(self.headers.get('Content-Length',0))
            body=self.rfile.read(n)
            name=self.headers.get('X-Name','out.png')
            data=base64.b64decode(body)
            open(name,'wb').write(data)
            self.send_response(200);self._cors();self.end_headers()
            self.wfile.write(b'OK %d bytes'%len(data))
            print('saved',name,len(data),flush=True)
        else:
            self.send_response(404);self.end_headers()
    def log_message(self,*a):pass
ThreadingHTTPServer(('127.0.0.1',8921),H).serve_forever()
