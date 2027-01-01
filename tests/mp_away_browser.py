"""Away fights with a fleetmate (v0.374): two real pages and the real hub script. One set up together, then raiders aboard
the first ship with the second coming to help. Both must see the same fight, and both saves must settle.
Run: python3 -u tests/mp_away_browser.py"""
import http.server, threading, functools, sys, time, os
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = f'http://127.0.0.1:{srv.server_address[1]}/'; HUB = 'https://script.google.com/macros/s/TEST/exec'; errors = []; SHOTS = os.environ.get('SHOTS', '/tmp/mpaway'); os.makedirs(SHOTS, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(); hp = b.new_page(); hp.goto(B + 'tests/blank.html'); hp.add_script_tag(url=B + 'js/fleet.js'); hp.evaluate("async () => { const t = await (await fetch('/hub/Code.gs')).text(); window.__hub = FLEET.hubFromSource(t, 'pw'); }")
    def route(r):
        if os.environ.get('HUBDELAY'): time.sleep(float(os.environ['HUBDELAY']))
        r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=hp.evaluate("s => JSON.stringify(__hub(JSON.parse(s)))", r.request.post_data))
    P = []
    for nm, ph in (('Alpha', False), ('Bravo', True)):
        c = b.new_context(viewport={'width': 390, 'height': 844} if ph else {'width': 1200, 'height': 760}, is_mobile=ph, has_touch=ph, reduced_motion='reduce'); c.route('https://script.google.com/**', route); pg = c.new_page(); pg.on('pageerror', lambda e, nm=nm: (print('  page error', nm, (e.stack or str(e))[:600], flush=True), errors.append(f'{nm}: page error {e}')))
        pg.goto(B + 'index.html?notitle'); pg.wait_for_selector('#dnext'); pg.click('#dskip'); pg.wait_for_selector('#cfirst'); pg.fill('#cfirst', nm); pg.fill('#clast', 'Vey'); pg.click('[data-bg="engineer"]'); pg.click('#cdone'); pg.wait_for_selector('#dnext'); pg.click('#dskip'); pg.wait_for_selector('#top'); pg.wait_for_timeout(300); pg.evaluate('UI_DEBUG.tipsOff()')
        pg.evaluate("([u, n]) => UI_DEBUG.fleetJoin(u, 'pw', n)", [HUB, 'The ' + nm]); P.append(pg)
    A, C = P
    prep = """() => { const h = UI_DEBUG.T.home(), S = h.S; window.NO_COMMAND = false; UI_DEBUG.paused = true; let k = 0; for (const i of S.order) { const p = S.people[i]; if (p.state === 'asleep' && k++ < 12) { p.state = 'active'; p.duty = null; } if (p.state === 'active') p.health = 95; } S.t = 30 * 1440; const K = UI_DEBUG.T.data ? UI_DEBUG.T.data() : null; const FR = h.D && h.D.boarding && h.D.boarding.friends; if (FR) { FR.foes = [3, 3]; FR.wave = 0; } for (const r of ['food', 'metals', 'parts']) S.res[r] = 500; }"""
    for x in P: x.evaluate(prep)
    idle = "() => document.querySelector('#awend') || (UI_DEBUG.awNow && !UI_DEBUG.awNow.st.busy)"
    def team(x):
        x.wait_for_selector('#awpickt', timeout=30000); x.click('#awpickt'); x.wait_for_selector('#ready #awstart', timeout=20000); x.evaluate("document.querySelector('#awstart').click()"); x.wait_for_timeout(400); x.evaluate("(document.querySelector('[data-rr=now]') || { click() {} }).click()"); x.wait_for_selector('#awlob', timeout=20000)
    def fight(name, shots=False):
        t0 = time.time(); A.wait_for_selector('#awgoall:not([aria-disabled])', timeout=60000); A.click('#awgoall')
        for x in P: x.wait_for_selector('#away #awgo', timeout=60000); x.evaluate("UI_DEBUG.awNow.st.speed = 0")
        if shots: A.wait_for_timeout(2500); A.screenshot(path=os.path.join(SHOTS, 'awf_place.png'))
        for x in P: x.evaluate("document.querySelector('#awgo').click()")
        waited = asked = False; seen = 0; moved = [time.time(), -1]   # stuck means no new move for two minutes, however long the fight is
        while time.time() - t0 < 1500 and time.time() - moved[0] < 120:
            n = max(x.evaluate("UI_DEBUG.awNow ? UI_DEBUG.awNow.B.cmds.length : 0") for x in P)
            if n != moved[1]: moved = [time.time(), n]
            if all(x.locator('#awend').count() for x in P): break
            for x in P:
                s = x.evaluate("""() => { const A = UI_DEBUG.awNow; if (!A || document.querySelector('#awend')) return 'end'; if (A.st.busy || A.st.pumping) return 'busy'; if (A.B.phase === 'place') return 'place'; const g = document.querySelector('#awgo'), a = document.querySelector('#awauto'); if (A.B.phase === 'them') return g && !g.hidden ? 'carry' : 'wait'; return a ? 'mine' : 'wait'; }""")
                if s == 'wait':
                    if not waited and shots: x.screenshot(path=os.path.join(SHOTS, 'awf_wait.png'))
                    waited = True
                    if not asked and x is C: asked = x.evaluate("""() => { const A = UI_DEBUG.awNow, u = A.B.units.find(u => u.owner === UI_DEBUG.aw.me.id && AWAY.isUp(u) && u.small > 0 && !AWAY.can(A.B, u.id, 'clip')); if (!u) return false; A.st.sel = u.id; A.give('clip', {}); const n = UI_DEBUG.aw.asks.length; A.give('clip', {}); return UI_DEBUG.aw.asks.length === n && n > 0 && A.st.sent.length === 1 && !!document.querySelector('.awb.sent'); }""")
                elif s in ('mine', 'carry'):
                    seen += 1
                    if shots and s == 'mine' and seen < 4: x.wait_for_timeout(600); x.screenshot(path=os.path.join(SHOTS, f'awf_mine{seen}.png'))
                    x.evaluate(f"(document.querySelector('{'#awauto' if s == 'mine' else '#awgo'}') || {{ click() {{}} }}).click()")
            A.wait_for_timeout(150)
        if not all(x.locator('#awend').count() for x in P): errors.append(f'{name}: never finished: ' + str([x.evaluate("(() => { const A = UI_DEBUG.awNow, X = UI_DEBUG.aw; return A && X ? [A.B.phase, A.B.turn, A.st.busy, A.st.pumping, A.B.cmds.length, (X.L || []).length, MPA.pen(X)] : 'none'; })()") for x in P])); return
        r = [x.evaluate("(() => { const B = UI_DEBUG.awNow.B; return JSON.stringify([B.over, B.rng, B.units.map(u => [u.id, u.hp, u.at, u.out])]); })()") for x in P]
        if 'sheet trips' not in A.inner_text('.awend'): errors.append(f'{name}: the last page does not say how long the sheet took')
        if r[0] != r[1]: errors.append(f'{name}: the two screens saw different fights')
        if not waited: errors.append(f'{name}: nobody ever waited')
        if not asked: errors.append(f'{name}: no small move was asked for out of turn, or it did not show as sent once')
        if shots: A.wait_for_timeout(800); A.screenshot(path=os.path.join(SHOTS, 'awf_end.png')); C.screenshot(path=os.path.join(SHOTS, 'awf_end2.png'))
        print(f'  {name}: ' + A.inner_text('#awend') + f', {round(time.time() - t0)}s, {len(r[0])} characters the same on both')
        for x in P: x.evaluate("document.querySelector('#awclose').click()"); x.wait_for_timeout(500)
        for x in P:
            if x.evaluate("(() => { const b = UI_DEBUG.T.home().boarding; return !!b.waiting() || !b.reports().length || !!UI_DEBUG.aw; })()"): errors.append(f'{name}: it did not settle')
    # one set up together
    A.evaluate("() => { UI_DEBUG.tab = 'missions'; UI_DEBUG.spaceSeg = 'missions'; UI_DEBUG.renderAll(); }"); A.wait_for_selector('[data-awfhost]', timeout=20000); A.evaluate("document.querySelector('[data-awfhost]').click()"); A.wait_for_selector('#awlob'); C.evaluate("UI_DEBUG.fleetSync()"); C.wait_for_selector('#awiy', timeout=60000); C.click('#awiy'); team(C); team(A); fight('together', True)
    # raiders aboard the first ship, and the second one comes to help
    for x in P: x.evaluate(prep)
    A.evaluate("() => { const h = UI_DEBUG.T.home(); h.S.brd.day = -99; UI_DEBUG.brdOk = h.boarding.board({ kind: 'raid', str: 2, theft: { food: 30 } }); }"); f0 = [x.evaluate("UI_DEBUG.T.home().S.res.food") for x in P]; A.wait_for_selector('#brdcall', timeout=30000); A.click('#brdcall'); C.wait_for_selector('#awiy', timeout=60000); C.click('#awiy'); team(C); team(A); fight('help')
    if C.evaluate("UI_DEBUG.T.home().S.res.food") < f0[1] - 5: errors.append('help: the friend paid for our stolen supplies')
    b.close()
print('\n'.join('FAIL ' + e for e in errors) if errors else 'FIGHTING BESIDE FRIENDS OK'); sys.exit(1 if errors else 0)
