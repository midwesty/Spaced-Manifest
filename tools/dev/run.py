# Quick-look harness: serves the repo, opens the game in headless Chrome, skips the intro, makes a captain, then runs your script with `pg` (the page).
# Usage: python3 tools/dev/run.py <repo root> <script.py>   (env: PHONE=1 phone size; W=<width> desktop width)
import http.server, threading, functools, sys
from playwright.sync_api import sync_playwright
ROOT=sys.argv[1]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT)); threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{srv.server_address[1]}/index.html?notitle'
with sync_playwright() as p:
    b=p.chromium.launch(); import os; pg=b.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True) if os.environ.get('PHONE') else b.new_page(viewport={'width':int(os.environ.get('W','1280')),'height':900})
    pg.on('console', lambda m: print('CONSOLE', m.type, m.text[:300]) if m.type in ('error','warning') else None)
    pg.on('pageerror', lambda e: print('PAGEERR', str(e)[:400]))
    pg.goto(URL); pg.wait_for_selector('#dnext'); pg.click('#dskip')
    pg.wait_for_selector('#cfirst'); pg.fill('#cfirst','Mara'); pg.fill('#clast','Vey'); pg.click('[data-bg="engineer"]'); pg.click('#cdone'); pg.wait_for_selector('#dnext'); pg.click('#dskip')
    pg.wait_for_selector('#top'); pg.wait_for_timeout(400); pg.evaluate('UI_DEBUG.tipsOff()')
    exec(open(sys.argv[2]).read())
    b.close()
