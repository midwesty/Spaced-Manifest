"""Plays the real page in headless Chrome at phone and desktop size.
Run from the repo root: python3 tests/browser.py
Fails on any page error. Screenshots go to tests/shots/ for a person to look over."""
import http.server, threading, os, sys, functools, shutil
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'tests', 'shots'); os.makedirs(SHOTS, exist_ok=True)
Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
class Quiet(Handler.func):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/index.html'
CHROME = shutil.which('google-chrome') or shutil.which('chromium')
errors = []

def play(p, name, vp, mobile):
    ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    b = p.chromium.launch(executable_path=CHROME, args=ARGS) if CHROME else p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport=vp, is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    pg.on('console', lambda m: m.type == 'error' and errors.append(f'{name} console: {m.text}'))
    try:
        steps(pg, name)
    except Exception as e:
        pg.screenshot(path=f'{SHOTS}/{name}_FAILED.png', full_page=True)
        errors.append(f"{name}: step failed: {type(e).__name__} {str(e)[:300]}")
    b.close()

def admin(pg, key):
    """Open the menu and admin tools fresh, then press one admin button."""
    pg.click('[data-tab="menu"]')
    pg.evaluate("document.querySelector('#main details').open = true")
    btn = pg.locator(f'[data-ad="{key}"]')
    btn.scroll_into_view_if_needed()
    btn.click()

def no_overflow(pg, name, where):
    w = pg.evaluate('[document.documentElement.clientWidth, document.documentElement.scrollWidth]')
    if w[1] > w[0] + 1: errors.append(f'{name}: page wider than screen on {where} ({w[1]} > {w[0]})')

def steps(pg, name):
    pg.goto(URL); pg.wait_for_selector('#dnext')
    pg.wait_for_timeout(2500); pg.screenshot(path=f'{SHOTS}/{name}_1_intro.png')
    pg.click('#dnext'); pg.wait_for_timeout(2500); pg.screenshot(path=f'{SHOTS}/{name}_1a_approach.png')
    for _ in range(3): pg.click('#dnext')
    pg.wait_for_timeout(2500); pg.screenshot(path=f'{SHOTS}/{name}_1b_podopen.png')
    pg.click('#dnext'); pg.wait_for_timeout(1200); pg.screenshot(path=f'{SHOTS}/{name}_1c_cam.png')
    if not pg.query_selector('#stage svg.scene'): errors.append(f'{name}: cutscene scene missing')
    pg.click('#dskip')
    pg.wait_for_selector('#cfirst'); pg.fill('#cfirst', 'Mara'); pg.fill('#clast', 'Vey')
    pg.click('[data-bg="engineer"]'); pg.click('#rlooks')
    pg.screenshot(path=f'{SHOTS}/{name}_2_creator.png', full_page=True)
    pg.click('#cdone'); pg.wait_for_selector('#dnext'); pg.click('#dskip')
    pg.wait_for_selector('#top'); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{SHOTS}/{name}_3_ship.png', full_page=True)
    if 'Ship status' not in pg.inner_text('#main'): errors.append(f'{name}: ship status panel missing')
    if pg.evaluate('V3D.ok'):
        if not pg.query_selector('#deckhost canvas'): errors.append(f'{name}: 3D deck view missing')
        pg.wait_for_timeout(1200); pg.locator('#deckhost').screenshot(path=f'{SHOTS}/{name}_3b_deck.png')
        pg.click('#viewport'); pg.wait_for_selector('#vp canvas'); pg.wait_for_timeout(800)
        pg.screenshot(path=f'{SHOTS}/{name}_3c_viewport.png'); pg.click('#sheetclose')
    else: print(name, 'WebGL not available in this browser; 2D fallback used')
    # manifest: wake CAM's pick
    pg.click('[data-tab="manifest"]'); pg.click('.card.pick [data-wake]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{SHOTS}/{name}_4_manifest.png')
    # build a med bay in the first free space
    pg.click('[data-tab="ship"]'); pg.click('[data-bm="build"]'); pg.click('[data-bt="medbay"]'); pg.click('[data-bv="ward"]')
    pg.select_option('#bpx', index=17); pg.select_option('#bpy', index=11); pg.click('#bplace'); pg.wait_for_timeout(200)
    if not pg.evaluate("SIM.S.rooms.some(r => r.type === 'medbay')"): errors.append(f'{name}: building the med bay failed: ' + pg.inner_text('#bpanel')[-120:])
    pg.click('[data-bm="corridor"]'); pg.click('[data-bm="hull"]'); pg.click('[data-bm="repair"]'); pg.click('[data-rep]'); pg.click('[data-bm="look"]')
    pg.wait_for_timeout(600); pg.screenshot(path=f'{SHOTS}/{name}_3d_built.png', full_page=True)
    # a lift shaft down to the lower deck
    pg.evaluate("SIM.S.res.metals += 500")
    pg.click('[data-bm="build"]'); pg.click('[data-bt="lift"]'); pg.select_option('#bpx', index=22); pg.select_option('#bpy', index=9); pg.click('#bplace')
    pg.click('[data-dk="1"]'); pg.click('[data-bm="repair"]'); pg.click('[data-rep]:last-child')
    if not pg.evaluate("SIM.S.rooms.some(r => r.type === 'lift' && r.deck === 1)"): errors.append(f'{name}: lift stop did not appear on the lower deck')
    pg.click('[data-bm="build"]'); pg.click('[data-bt="quarters"]'); pg.click('[data-bv="block"]'); pg.select_option('#bpx', index=23); pg.select_option('#bpy', index=8); pg.click('#bplace')
    pg.evaluate("SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink()")
    pg.click('[data-bm="look"]'); pg.wait_for_timeout(800)
    if not pg.evaluate("SIM.S.rooms.filter(r => r.deck === 1).every(r => SIM.isLinked(r)) && SIM.S.rooms.some(r => r.deck === 1 && r.type === 'quarters')"):
        errors.append(f'{name}: lower deck rooms not connected through the lift shaft')
    if pg.evaluate('V3D.ok'): pg.locator('#deckhost').screenshot(path=f'{SHOTS}/{name}_3e_lowerdeck.png')
    # move the quarters, then undo
    qid = pg.evaluate("SIM.S.rooms.find(r => r.deck === 1 && r.type === 'quarters').uid")
    pg.click(f'[data-room="{qid}"]'); pg.wait_for_selector('#rmove'); pg.click('#rmove')
    pg.select_option('#bpy', index=11); pg.click('#bplace')
    if pg.evaluate(f"SIM.S.rooms.find(r => r.uid === {qid}).y") != 11: errors.append(f'{name}: moving a room failed: ' + pg.inner_text('#bpanel')[-100:])
    pg.click('#bundo')
    # windows: add one on the main deck, then look at the exterior
    pg.click('[data-dk="0"]'); pg.click('[data-bm="window"]')
    spot = pg.evaluate("(() => { for (const r of SIM.S.rooms.filter(r => r.deck === 0)) for (const [x, y] of r.cells) for (const s of ['n','e','s','w']) if (!SIM.canWindow(x, y, s, 0) && SIM.windowFacing(x, y, s, 0) === 'outside') return [x, y, s]; })()")
    pg.select_option('#bpx', index=spot[0]); pg.select_option('#bpy', index=spot[1]); pg.click(f'[data-ws="{spot[2]}"]'); pg.click('#bplace')
    if pg.evaluate("SIM.S.windows.length") != 1: errors.append(f'{name}: adding a window failed: ' + pg.inner_text('#bpanel')[:200])
    pg.click('[data-ext]'); pg.wait_for_selector('#xpanel')
    if 'Cruise speed' not in pg.inner_text('#xpanel') or '1 facing space' not in pg.inner_text('#xpanel'): errors.append(f'{name}: exterior stats missing')
    # exterior builder: mount an engine, fins, a dish, a turret; repaint
    pg.evaluate("SIM.S.res.metals = 2000; SIM.S.res.parts = 500")
    pg.click('[data-xm="parts"]')
    for part in ['engine', 'engine', 'fin', 'fin', 'sensor', 'point_defense', 'radiator', 'solar', 'fairing']:
        pg.click(f'[data-xp="{part}"]'); pg.click('#xfind'); pg.click('#xmount')
    n = pg.evaluate("SIM.S.parts.length")
    if n < 9: errors.append(f'{name}: only {n} parts mounted: ' + pg.inner_text('#xpanel')[:300])
    pg.click('[data-xm="paint"]'); pg.click('[data-pm="navy"]'); pg.click('[data-pt="hazard"]')
    if pg.evaluate("SIM.S.paint.main") != 'navy': errors.append(f'{name}: paint failed')
    pg.click('[data-xm="look"]')
    if 'Thrust' not in pg.inner_text('#xpanel'): errors.append(f'{name}: stats missing after parts')
    pg.wait_for_timeout(600)
    if pg.evaluate('V3D.ok'): pg.locator('#deckhost').screenshot(path=f'{SHOTS}/{name}_3f_exterior.png')
    pg.click('#bundo')
    if pg.evaluate("SIM.S.paint.trim") == 'hazard': errors.append(f'{name}: undo did not reverse the paint')
    # through-hull: a gunner pod, a docking bay and a drone bay from outside
    pg.click('[data-xm="parts"]')
    for room in ['gun_pod', 'docking_bay', 'drone_bay']:
        pg.click(f'[data-xr="{room}"]'); pg.click('#xfind'); pg.click('#xmount')
    got = pg.evaluate("['gun_pod','docking_bay','drone_bay'].filter(t => SIM.S.rooms.some(r => r.type === t))")
    if len(got) < 3: errors.append(f'{name}: through-hull rooms missing, got {got}: ' + pg.inner_text('#xpanel')[:200])
    if pg.evaluate("SIM.S.parts.filter(p => p.room).length") < 3: errors.append(f'{name}: outside pieces missing')
    pg.evaluate("SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink()")
    pg.click('[data-xm="look"]'); pg.wait_for_timeout(1500)
    if pg.evaluate('V3D.ok'):
        for i, k in enumerate([0, 3, 6, 9]):
            pg.click('#dhome')
            for _ in range(k): pg.click('#rotR')
            pg.click('#zin'); pg.wait_for_timeout(250)
            pg.locator('#deckhost').screenshot(path=f'{SHOTS}/{name}_3g_bays{i}.png')
    pod = pg.evaluate("SIM.S.parts.find(p => p.room && p.part === 'th_gun').room")
    pg.click('[data-dk="0"]'); pg.click(f'[data-room="{pod}"]'); pg.wait_for_selector('text=Outside')
    if 'Gun turret on the' not in pg.inner_text('.sheet') if pg.locator('.sheet').count() else False: errors.append(f'{name}: pod sheet lacks its outside piece')
    pg.keyboard.press('Escape')
    # fleet: build a courier, finish it, refit a cell, see it on a mission
    pg.click('[data-fleet]'); pg.wait_for_selector('[data-cb="courier"]')
    pg.click('[data-cb="courier"]')
    if pg.evaluate("SIM.S.fleet.length") != 1: errors.append(f'{name}: craft not started: ' + pg.inner_text('main')[:300])
    pg.evaluate("SIM.S.fleet.forEach(c => { c.built = true; c.status = 'docked'; })"); pg.click('[data-fleet]')
    cid = pg.evaluate("SIM.S.fleet[0].id")
    pg.click(f'[data-cr="{cid}"]'); pg.click('[data-rm="gun"]'); pg.click('[data-rc="4"]')
    if pg.evaluate("SIM.S.fleet[0].cells[4]") != 'gun': errors.append(f'{name}: refit failed')
    no_overflow(pg, name, 'fleet')
    pg.screenshot(path=f'{SHOTS}/{name}_3h_fleet.png', full_page=True)
    pg.click('[data-ext]'); pg.wait_for_timeout(400)
    if pg.evaluate('V3D.ok'):
        pg.click('#dhome'); pg.click('#zin'); pg.wait_for_timeout(200); pg.locator('#deckhost').screenshot(path=f'{SHOTS}/{name}_3h_docked.png')
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.click('[data-mt="salvage"]')
    if pg.locator('[data-mc]').count() < 1: errors.append(f'{name}: no craft picker on salvage')
    pg.click('[data-mt="orbital_scan"]')
    pg.click('[data-tab="ship"]'); pg.click('[data-dk="0"]')
    # overlays and an upgrade
    pg.click('[data-ov="condition"]')
    if 'Condition:' not in pg.inner_text('.list-rooms'): errors.append(f'{name}: overlay text missing from room list')
    pg.wait_for_timeout(300)
    if pg.evaluate('V3D.ok'): pg.locator('#deckhost').screenshot(path=f'{SHOTS}/{name}_3i_overlay.png')
    pg.click('[data-ov=""]')
    hy = pg.evaluate("SIM.S.rooms.find(r => r.type === 'hydroponics').uid")
    pg.click(f'[data-room="{hy}"]'); pg.wait_for_selector('#rup'); pg.click('#rup')
    if pg.evaluate(f"SIM.S.rooms.find(r => r.uid === {hy}).up") != 2: errors.append(f'{name}: upgrade did not start')
    pg.keyboard.press('Escape')
    pg.click('[data-dk="0"]')
    if pg.evaluate(f"SIM.S.rooms.find(r => r.uid === {qid}).y") != 8: errors.append(f'{name}: undo did not put the room back')
    pg.click('[data-dk="0"]')
    # captain to construction
    pg.click('[data-tab="crew"]'); pg.click('[data-person="CAPT"]'); pg.wait_for_selector('#pduty')
    pg.select_option('#pduty', 'construct'); pg.keyboard.press('Escape')
    # fast-forward with admin tools, then the crew view
    admin(pg, 'week'); admin(pg, 'week')
    pg.click('[data-tab="crew"]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{SHOTS}/{name}_5_crew.png', full_page=True); no_overflow(pg, name, 'crew')
    pg.evaluate("const c = SIM.S.people[SIM.S.captain]; SIM.dose(c, 'abyssal', 'legs', 105); SIM.dose(c, 'volcanic', 'arms', 105); SIM.dose(c, 'bioelectric', 'head', 105); SIM.dose(c, 'fungal', 'torso', 62)")
    pg.click(f'[data-person="{pg.evaluate("SIM.S.captain")}"]'); pg.wait_for_selector('text=Body changes')
    pg.locator('.bodyfig').screenshot(path=f'{SHOTS}/{name}_5c_body.png')
    pg.screenshot(path=f'{SHOTS}/{name}_5c_changes.png', full_page=True); pg.keyboard.press('Escape')
    pg.click('[data-tab="ship"]'); pg.wait_for_timeout(600)
    if pg.evaluate('V3D.ok'): pg.locator('#deckhost').screenshot(path=f'{SHOTS}/{name}_5d_figures.png')
    pg.click('[data-tab="crew"]')
    # animals: thaw chickens and dogs into a pen, adopt a dog
    pg.evaluate("SIM.S.res.metals = 3000; SIM.S.res.parts = 500; SIM.S.res.medicine = 50; let sp=null; for (let y=11;y<=12&&!sp;y++) for (let x=8;x<=24&&!sp;x++) if (!SIM.canBuild('husbandry',x,y,{})) sp=[x,y]; SIM.build('husbandry',sp[0],sp[1],{}); SIM.S.rooms.forEach(r=>{r.built=true}); SIM.relink()")
    pg.click('[data-tab="crew"]'); pg.click('[data-csub="animals"]'); pg.wait_for_selector('[data-thaw="chicken"]')
    pg.click('[data-thaw="chicken"]'); pg.click('[data-thaw="dog"]')
    if pg.evaluate("SIM.S.herds.length") != 2: errors.append(f'{name}: thawing failed')
    pg.click('[data-adopt]')
    if not pg.evaluate("SIM.S.order.some(id => SIM.S.people[id].pet)"): errors.append(f'{name}: adopting failed')
    pg.locator('details summary').first.click()
    pg.click('[data-favor]')
    no_overflow(pg, name, 'animals')
    pg.screenshot(path=f'{SHOTS}/{name}_5f_animals.png', full_page=True)
    pg.click('[data-csub="people"]')
    # captain's quarters with decor; pens on the deck show animals
    pg.evaluate("let sp=null; for (let y=11;y<=13&&!sp;y++) for (let x=6;x<=25&&!sp;x++) if (!SIM.canBuild('captains_quarters',x,y,{})) sp=[x,y]; if (sp) { SIM.build('captains_quarters',sp[0],sp[1],{}); SIM.S.rooms.forEach(r=>{r.built=true}); SIM.relink(); SIM.S.res.organics = 50; }")
    cq = pg.evaluate("(SIM.S.rooms.find(r => r.type === 'captains_quarters') || {}).uid")
    if cq:
        pg.click('[data-tab="ship"]'); pg.click('[data-dk="0"]'); pg.click(f'[data-room="{cq}"]'); pg.wait_for_selector('#rdecgo')
        pg.select_option('#rdecadd', index=0); pg.click('#rdecgo')
        if pg.evaluate(f"(SIM.S.rooms.find(r => r.uid === {cq}).decor || []).length") != 1: errors.append(f'{name}: adding decor failed')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        if pg.evaluate('V3D.ok'): pg.locator('#deckhost').screenshot(path=f'{SHOTS}/{name}_5g_pens.png')
    else: errors.append(f'{name}: no room for the captain\'s quarters in the test')
    pg.click('[data-tab="crew"]')
    # the codex: reveal the home worlds' life and look
    pg.evaluate("for (const p of SIM.S.map.systems[0].planets.slice(2)) { p.scan = 2; SIM.faunaOf(p).forEach((x, i) => { x.known = 1 + (i % 3); }); }")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="codex"]'); pg.wait_for_timeout(200)
    if pg.locator('[data-sphunt]').count() < 1: errors.append(f'{name}: codex shows no species')
    no_overflow(pg, name, 'codex')
    pg.screenshot(path=f'{SHOTS}/{name}_5e_codex.png', full_page=True)
    # peoples: pretend we can talk with the Thallin, check the consequences card, answer a Poignant hail
    pg.evaluate("const st = SIM.S.peoples.thallin; st.contact = 3; st.attitude = 20; SIM.S.encounter = { kind: 'poignant', sys: SIM.S.map.here, day: 0 }")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="peoples"]'); pg.wait_for_selector('[data-enc]')
    no_overflow(pg, name, 'peoples')
    pg.screenshot(path=f'{SHOTS}/{name}_5h_peoples.png', full_page=True)
    pg.click('[data-share="thallin"]')
    pg.wait_for_timeout(200)
    pg.click('[data-enc="talk"]')
    if pg.evaluate("!!SIM.S.encounter"): errors.append(f'{name}: answering the hail failed')
    # the star map
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="map"]'); pg.wait_for_selector('#starmap')
    no_overflow(pg, name, 'map')
    sysl = pg.eval_on_selector_all('[data-sysl]', 'els => els.map(e => e.dataset.sysl)')
    pg.click(f'[data-sysl="{sysl[1]}"]')
    if pg.locator('#setcourse').count() != 1: errors.append(f'{name}: no Set course button on another system')
    pg.screenshot(path=f'{SHOTS}/{name}_5b_map.png', full_page=True)
    pg.click(f'[data-sysl="{sysl[0]}"]')
    if pg.locator('[data-scan]').count() < 1: errors.append(f'{name}: no Scan buttons in the home system')
    # mission: orbital scan with the captain + someone else
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]')
    ids = pg.eval_on_selector_all('[data-tm]', 'els => els.map(e => e.dataset.tm)')
    for tid in ids[:1]:
        pg.locator(f'[data-tm="{tid}"]').check(); pg.wait_for_timeout(100)
    pg.screenshot(path=f'{SHOTS}/{name}_6_missions.png', full_page=True)
    pg.click('#mgo'); pg.wait_for_timeout(200)
    if 'Outbound' not in pg.inner_text('main') and 'On site' not in pg.inner_text('main') and 'Returning' not in pg.inner_text('main'): errors.append(f'{name}: operations board shows no running mission')
    pg.screenshot(path=f'{SHOTS}/{name}_6b_ops.png', full_page=True)
    admin(pg, 'day')
    pg.click('[data-tab="log"]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{SHOTS}/{name}_7_log.png'); no_overflow(pg, name, 'log')
    # speed buttons and a real-time tick
    pg.click('[data-speed="8"]'); pg.wait_for_timeout(1200)
    # reload: autosave restores the game
    pg.click('[data-speed="0"]'); before = pg.evaluate("SIM.S.people[SIM.S.captain].name.first")
    pg.click('[data-tab="menu"]'); pg.click('#msave'); pg.wait_for_timeout(300)
    pg.reload(); pg.wait_for_selector('#top')
    capt = pg.inner_text('#capt')
    if before not in capt: errors.append(f'{name}: save did not restore ({capt}, expected {before})')
    # open a room sheet via keyboard
    pg.click('[data-tab="ship"]'); pg.focus('.list-rooms button[data-room]'); pg.keyboard.press('Enter'); pg.wait_for_selector('.sheet')
    pg.screenshot(path=f'{SHOTS}/{name}_8_room.png')

def deck(p, name, vp, mobile):
    ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    b = p.chromium.launch(executable_path=CHROME, args=ARGS) if CHROME else p.chromium.launch(args=ARGS)
    pg = b.new_context(viewport=vp, is_mobile=mobile, has_touch=mobile).new_page()
    pg.on('pageerror', lambda e: errors.append(f'{name} deck: {e}'))
    pg.on('console', lambda m: m.type == 'error' and errors.append(f'{name} deck console: {m.text}'))
    try:
        pg.goto(URL.replace('index.html', 'proto/deck.html')); pg.wait_for_selector('#view canvas'); pg.wait_for_timeout(800)
        pg.click('[data-mode="build"]'); pg.click('[data-mod="quarters"]'); pg.click('[data-var="courtyard"]')
        pg.select_option('#px', index=12); pg.select_option('#py', index=7); pg.click('#place')
        pg.click('[data-mod="park"]'); pg.click('[data-var="plaza"]'); pg.select_option('#px', index=16); pg.select_option('#py', index=7); pg.click('#place')
        pg.click('[data-mod="farms"]'); pg.click('[data-var="stepped"]'); pg.select_option('#px', index=9); pg.select_option('#py', index=7); pg.click('#place')
        pg.click('[data-mod="bar"]'); pg.click('[data-var="round"]'); pg.select_option('#px', index=20); pg.select_option('#py', index=11); pg.click('#place')
        pg.click('[data-mod="medbay"]'); pg.click('[data-var="clinic"]'); pg.select_option('#px', index=19); pg.select_option('#py', index=7); pg.click('#place')
        via = pg.evaluate("(() => { const m = DECK.G().mods.find(x => x.type === 'medbay'); return m ? DECK.viaText(m.uid) : 'missing'; })()")
        if 'through the park' not in via: errors.append(f'{name} deck: med bay beside the park should connect through it, got: {via}')
        before = pg.evaluate('DECK.G().corr.reduce((a,v)=>a+v,0)')
        pg.click('[data-mod="galley"]'); pg.click('[data-var="kitchen"]'); pg.select_option('#px', index=10); pg.select_option('#py', index=10); pg.click('#place')
        if pg.evaluate('DECK.G().corr.reduce((a,v)=>a+v,0)') != before - 2: errors.append(f'{name} deck: building over corridor did not clear it')
        pg.click('[data-mode="corridor"]'); pg.click('[data-ce="1"]'); pg.click('#clearAll')
        if pg.evaluate('DECK.G().corr.reduce((a,v)=>a+v,0)') != 0: errors.append(f'{name} deck: remove all corridor failed')
        pg.click('[data-mode="hull"]'); pg.click('[data-piece="wedge"]'); pg.select_option('#px', index=12); pg.select_option('#py', index=13); pg.click('#rot'); pg.click('#place')
        pg.click('[data-mode="repair"]'); pg.click('[data-rep]')
        n = pg.evaluate('DECK.G().mods.length')
        if n < 6: errors.append(f'{name} deck: only {n} modules placed')
        st = pg.evaluate('DECK.stats()')
        if st['sealed'] >= 24 + 12: errors.append(f'{name} deck: repair did nothing')
        pg.click('[data-mode="look"]'); pg.wait_for_timeout(1500)
        pg.screenshot(path=f'{SHOTS}/{name}_deck.png', full_page=False)
        pg.locator('#view').screenshot(path=f'{SHOTS}/{name}_deck_view.png')
        no_overflow(pg, name, 'deck')
    except Exception as e:
        pg.screenshot(path=f'{SHOTS}/{name}_deck_FAILED.png', full_page=True)
        errors.append(f'{name} deck step failed: ' + str(e).splitlines()[0])
    b.close()

with sync_playwright() as p:
    deck(p, 'phone', {'width': 390, 'height': 844}, True)
    deck(p, 'desktop', {'width': 1280, 'height': 860}, False)
    play(p, 'phone', {'width': 390, 'height': 844}, True)
    play(p, 'desktop', {'width': 1280, 'height': 860}, False)
srv.shutdown()
for e in errors: print('ERROR', e)
print('BROWSER OK' if not errors else f'{len(errors)} browser errors'); sys.exit(1 if errors else 0)
