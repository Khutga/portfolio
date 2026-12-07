"""Render the project covers (tools/covers/cover.html) with headless Chrome at
2x and save them for the site:

    python tools/covers/build.py            # all covers
    python tools/covers/build.py taxymaxy   # just one

Writes assets/covers/<id>.webp (2400x1500) and <id>-1200.webp (1200x750).
Needs Node 22+ and Chrome (see tools/screenshot.mjs). Run tools/screens.py
first if the screens changed.
"""
import functools
import http.server
import os
import subprocess
import sys
import tempfile
import threading

from PIL import Image

IDS = ['ramazan-modu', 'guitarscales', 'student-multitool', 'cfd-insurance',
       'taxymaxy', 'macro-dashboard', 'streaming-app']


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


handler = functools.partial(Quiet, directory=os.getcwd())
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
port = server.server_address[1]

os.makedirs('assets/covers', exist_ok=True)
tmp = tempfile.mkdtemp()
for cid in sys.argv[1:] or IDS:
    png = os.path.join(tmp, f'{cid}.png')
    url = f'http://127.0.0.1:{port}/tools/covers/cover.html?p={cid}'
    subprocess.run(['node', 'tools/screenshot.mjs', url, png, '1200', '750', '3500'],
                   check=True, env={**os.environ, 'DPR': '2'}, stdout=subprocess.DEVNULL)
    im = Image.open(png).convert('RGB')
    im.save(f'assets/covers/{cid}.webp', 'WEBP', quality=88, method=6)
    im.resize((1200, 750), Image.LANCZOS).save(f'assets/covers/{cid}-1200.webp', 'WEBP', quality=86, method=6)
    big = os.path.getsize(f'assets/covers/{cid}.webp') // 1024
    small = os.path.getsize(f'assets/covers/{cid}-1200.webp') // 1024
    print(f'{cid}: {im.size[0]}x{im.size[1]} {big} KB, 1200 {small} KB')

server.shutdown()
