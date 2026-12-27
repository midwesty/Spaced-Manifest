"""Two real pages, one hub: a host (computer) and a joiner (phone) play a Pit fight and a race together, all the way
through, and must end with exactly the same result. The hub is the real script, running in a third page.
Run: python3 -u tests/mp_browser.py"""
import http.server, threading, functools, sys, time, os
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = f'http://127.0.0.1:{srv.server_address[1]}/'; HUB = 'https://script.google.com/macros/s/TEST/exec'; errors = []
with sync_playwright() as p:
    b = p.chromium.launch(); hp = b.new_page(); hp.goto(B + 'tests/blank.html'); hp.add_script_tag(url=B + 'js/fleet.js'); hp.evaluate("async () => { const t = await (await fetch('/hub/Code.gs')).text(); window.__hub = FLEET.hubFromSource(t, 'pw'); }")
    def route(r):
        if os.environ.get('HUBDELAY'): time.sleep(float(os.environ['HUBDELAY']))
        r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=hp.evaluate("s => JSON.stringify(__hub(JSON.parse(s)))", r.request.post_data))
    P = []
    for nm, ph in (('Alpha', False), ('Bravo', True)):
        c = b.new_context(viewport={'width': 390, 'height': 844} if ph else {'width': 1200, 'height': 760}, is_mobile=ph, has_touch=ph, reduced_motion='reduce'); c.route('https://script.google.com/**', route); pg = c.new_page(); pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: page error {e}'))
        pg.goto(B + 'index.html?notitle'); pg.wait_for_selector('#dnext'); pg.click('#dskip'); pg.wait_for_selector('#cfirst'); pg.fill('#cfirst', nm); pg.fill('#clast', 'Vey'); pg.click('[data-bg="engineer"]'); pg.click('#cdone'); pg.wait_for_selector('#dnext'); pg.click('#dskip'); pg.wait_for_selector('#top'); pg.wait_for_timeout(300); pg.evaluate('UI_DEBUG.tipsOff()')
        pg.evaluate("([u, n]) => UI_DEBUG.fleetJoin(u, 'pw', n)", [HUB, 'The ' + nm]); P.append(pg)
    A, C = P; snap0 = [x.evaluate("JSON.stringify([UI_DEBUG.T.home().S.pitStats || null, UI_DEBUG.T.home().S.hr || null, UI_DEBUG.T.home().S.res.credits])") for x in P]
    for game, ns, now, key in (('pit', 'pf', 'pfNow', 'F'), ('race', 'hr', 'hrNow', 'R')):
        t0 = time.time(); go, auto, skip, cls = [f'#{ns}{k}' for k in ('go', 'auto', 'skip', 'close')]
        A.evaluate("UI_DEBUG.openFleetGames()"); A.click('#fgh' + game); C.evaluate("UI_DEBUG.fleetSync()"); C.evaluate("UI_DEBUG.openFleetGames()"); C.wait_for_selector('[data-fgjoin]', timeout=30000); C.evaluate("document.querySelector('[data-fgjoin]').click()")
        A.wait_for_selector('#fgstart:not([aria-disabled])', timeout=30000)
        if game == 'pit': A.select_option('#fgarena', 'compactor'); A.wait_for_timeout(200)
        A.click('#fgstart')
        for x in P: x.wait_for_selector('#battle', timeout=30000)
        st = lambda x: x.evaluate(f"document.querySelector('{cls}') ? 'done' : document.querySelector('#mpwho') ? 'wait' : document.querySelector('{skip}') ? 'play' : document.querySelector('{go}') ? 'plan' : '?'")
        waited = changed = False
        while time.time() - t0 < 420:
            s = [st(x) for x in P]
            if s == ['done', 'done']: break
            if s[0] == 'plan': A.evaluate(f"document.querySelector('{auto}').click()"); A.wait_for_timeout(120)
            if st(A) == 'wait' and not changed and A.locator('#mpback').count():   # change your mind while you wait
                A.evaluate("document.querySelector('#mpback').click()"); changed = True; A.wait_for_timeout(100)
                if st(A) != 'plan': errors.append(f'{game}: Change my plan did not go back to planning')
                continue
            if st(A) == 'wait': waited = True
            if st(C) == 'plan': C.evaluate(f"document.querySelector('{auto}').click()")
            for x in P: x.evaluate(f"(document.querySelector('{skip}') || {{ click() {{}} }}).click()")
            A.wait_for_timeout(200)
        if [st(x) for x in P] != ['done', 'done']: errors.append(f'{game}: never finished ({[st(x) for x in P]})'); break
        r = [x.evaluate(f"(() => {{ const G = UI_DEBUG.{now}.{key}; return JSON.stringify([G.rec, G.rng, (G.fighters || G.racers).map(f => [f.id, f.hp, f.at, f.t])]); }})()") for x in P]
        if r[0] != r[1]: errors.append(f'{game}: the two screens saw different games')
        g = [x.evaluate("(UI_DEBUG.mg || {}).played || {}") for x in P]; gap = sorted(abs(g[0][k] - g[1][k]) for k in g[0] if k in g[1]); mid = gap[len(gap) // 2] if gap else 9e9; print(f'  {game}: replays start {mid:.0f} ms apart (typical), worst {gap[-1] if gap else 0:.0f} ms')
        if mid > 1200: errors.append(f'{game}: the two replays start {mid} ms apart')
        if not waited or not changed: errors.append(f'{game}: nobody ever waited for the other')
        A.evaluate(f"document.querySelector('{cls}').click()"); C.evaluate(f"document.querySelector('{cls}').click()"); A.wait_for_selector('#fgstart', timeout=15000); C.wait_for_selector('#fgleave', timeout=15000)
        try: A.wait_for_function("(document.querySelector('#fgwho') || {}).children && document.querySelector('#fgwho').children.length === 2", timeout=30000)
        except Exception: errors.append(f'{game}: back in the lobby, the other player was gone')
        C.click('#fgleave'); A.click('#fgleave'); A.wait_for_timeout(500); print(f'  {game}: {len(r[0])} characters of moves, same on both, {round(time.time() - t0)}s')
        for x in P: x.keyboard.press('Escape')
    if [x.evaluate("JSON.stringify([UI_DEBUG.T.home().S.pitStats || null, UI_DEBUG.T.home().S.hr || null, UI_DEBUG.T.home().S.res.credits])") for x in P] != snap0: errors.append('a fleet game touched a save')
    b.close()
print('\n'.join('FAIL ' + e for e in errors) if errors else 'TWO PLAYERS OK'); sys.exit(1 if errors else 0)
