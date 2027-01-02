"""Plays the real page in headless Chrome at phone and desktop size.
Run from the repo root: python3 tests/browser.py
Fails on any page error. Screenshots go to tests/shots/ for a person to look over."""
import gzip, re, http.server, json, threading, os, subprocess, sys, functools, shutil, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'tests', 'shots'); os.makedirs(SHOTS, exist_ok=True)
Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
class Quiet(Handler.func):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/index.html?notitle'   # (v0.242: straight aboard; the title is tested on its own)
TITLE = URL.replace('?notitle', '')
CHROME = shutil.which('google-chrome') or shutil.which('chromium')
errors = []
CHECKS = os.path.join(ROOT, 'tests', 'checkpoints')
ONLY = os.environ.get('ONLY', '')     # desktop or phone: just that pass
AREA = [a for a in os.environ.get('AREA', '').replace(',', ' ').split() if a]   # only these areas, from prepared saves
MAKE = os.environ.get('MAKE') == '1'  # refresh the prepared saves during a full desktop pass
REDRAW = int(os.environ.get('REDRAW', '100'))   # ms between screen redraws. The test machine has no graphics card, so drawing 3D flat out starves everything else. 0 = full speed.
NOCMD = 'window.NO_COMMAND = true;'   # v0.348: the Take command pop-up would cover the screen in tests that let days go by; its own check turns it back on
CALM = f"window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), {REDRAW}); window.cancelAnimationFrame = id => clearTimeout(id);"

def shot_el(pg, sel, path):   # an element screenshot that survives the view re-drawing underneath it
    for _ in range(3):
        try:
            pg.locator(sel).first.screenshot(path=path, timeout=8000); return
        except Exception:
            pg.wait_for_timeout(400)

def shot_loc(pg, loc, path):   # the same, for a locator: the pictures are for looking at, so a redraw mid-photo never fails a run
    for _ in range(4):
        try: loc.screenshot(path=path, timeout=8000); return
        except Exception: pg.wait_for_timeout(400)

def play(p, name, vp, mobile):
    ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']
    b = p.chromium.launch(executable_path=CHROME, args=ARGS) if CHROME else p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport=vp, is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page()
    pg.add_init_script(NOCMD)
    if REDRAW: pg.add_init_script(CALM)
    pg.add_init_script("try { if (!localStorage.getItem('spaced-manifest-settings')) localStorage.setItem('spaced-manifest-settings', JSON.stringify({ miniOff: true })); } catch (e) {}")   # v0.193: the live view is checked on its own; keep it out of the way elsewhere
    pg.on('pageerror', lambda e: errors.append(f'{name}: {e} | ' + str(getattr(e, 'stack', '') or '')[:600].replace(chr(10), ' ')))
    pg.on('console', lambda m: (m.type == 'error' or 'hull model' in m.text) and 'ERR_TUNNEL_CONNECTION_FAILED' not in m.text and errors.append(f'{name} console: {m.text}'))   # (the test machine has no internet: the TV's YouTube can't load)   # v0.133: a failed ship model is an error too
    try:
        steps(pg, name)
    except Exception as e:
        pg.screenshot(path=f'{SHOTS}/{name}_FAILED.png', full_page=True)
        errors.append(f"{name}: step failed: {type(e).__name__} {str(e)[:300]}")
    b.close()

def admin(pg, key):
    """Open the menu and admin tools fresh, then press one admin button."""
    pg.click('[data-tab="menu"]')
    pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
    btn = pg.locator(f'[data-ad="{key}"]')
    btn.scroll_into_view_if_needed()
    btn.click()

def no_overflow(pg, name, where):
    w = pg.evaluate('[document.documentElement.clientWidth, document.documentElement.scrollWidth]')
    if w[1] > w[0] + 1: errors.append(f'{name}: page wider than screen on {where} ({w[1]} > {w[0]})')

def seg_start(pg, name):   # a brand-new game: title, intro, the captain, the first tips
    pg.goto(TITLE); pg.wait_for_selector('.oplogo', timeout=8000); pg.wait_for_timeout(3900); pg.screenshot(path=f'{SHOTS}/{name}_0_boplogo.png')   # v0.242: the opening logos and the main menu
    pg.keyboard.press('Escape'); pg.wait_for_selector('.mmenu', timeout=6000); pg.wait_for_timeout(400); pg.screenshot(path=f'{SHOTS}/{name}_0b_menu.png')
    gone = [i for i in ('mmnew', 'mmsaves', 'mmproto', 'mmfleet', 'mmset', 'mmhelp', 'mmnews', 'mmcred') if not pg.locator('#' + i).is_visible()]   # v0.344: the new look keeps every button
    if gone or pg.locator('#mmgo').count(): errors.append(f'{name}: the main menu (no save yet) is missing {gone}, or shows Continue')
    pg.wait_for_timeout(1500)
    if pg.locator('.mmbg canvas').count() != 1 or 'Exemplar' not in pg.evaluate("document.querySelector('#mmwhere').textContent"): errors.append(f'{name}: a new player does not see the FSV Exemplar behind the menu')
    if pg.evaluate("(() => { const f = document.querySelector('#mmcred').getBoundingClientRect(); return document.documentElement.scrollWidth > innerWidth + 1 || f.right > innerWidth; })()"): errors.append(f'{name}: the main menu runs off the screen')
    pg.screenshot(path=f'{SHOTS}/{name}_0b_menu.png')
    pg.click('#mmcred'); pg.wait_for_selector('#mmcredits:not([hidden])'); pg.click('#mmcredx'); pg.click('#mmset'); pg.wait_for_selector('#mscalm'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.click('#mmnew'); pg.wait_for_selector('#dnext', timeout=8000)
    pg.goto(URL); pg.wait_for_selector('#dnext')
    pg.wait_for_timeout(2500); pg.screenshot(path=f'{SHOTS}/{name}_1_intro.png')
    pg.click('#dnext'); pg.wait_for_timeout(2500); pg.screenshot(path=f'{SHOTS}/{name}_1a_approach.png')
    for _ in range(3): pg.click('#dnext')
    pg.wait_for_timeout(2500); pg.screenshot(path=f'{SHOTS}/{name}_1b_podopen.png')
    pg.click('#dnext'); pg.wait_for_timeout(1200); pg.screenshot(path=f'{SHOTS}/{name}_1c_cam.png')
    if not pg.query_selector('#stage svg.scene, #stage .rlwake'): errors.append(f'{name}: cutscene scene missing')
    pg.click('#dskip')
    pg.wait_for_selector('#cfirst'); pg.fill('#cfirst', 'Mara'); pg.fill('#clast', 'Vey')
    pg.click('[data-bg="engineer"]'); pg.click('[data-lrand]')
    pg.screenshot(path=f'{SHOTS}/{name}_2_creator.png', full_page=True)
    pg.click('#cdone'); pg.wait_for_selector('#dnext'); pg.click('#dskip')
    pg.wait_for_selector('#top'); pg.wait_for_timeout(400)
    # v0.96: the first tip welcomes you, pauses the game, and the next one follows; then tips off for the rest of the run
    pg.wait_for_selector('#tipcard', timeout=5000)
    if 'Welcome' not in pg.inner_text('#tipcard'): errors.append(f'{name}: the first tip is not the welcome: ' + pg.inner_text('#tipcard')[:80])
    if not pg.evaluate('UI_DEBUG.paused'): errors.append(f'{name}: a tip did not pause the game')
    pg.screenshot(path=f'{SHOTS}/{name}_2b_tip.png')
    pg.click('#tipok'); pg.wait_for_timeout(150)
    if pg.locator('#tipcard').count() < 1 or 'Ship status' not in pg.inner_text('#tipcard'): errors.append(f'{name}: the ship status tip did not follow')
    if pg.locator('#walkcard').count() < 1: errors.append(f'{name}: no walkthrough card on a new game')
    pg.evaluate('UI_DEBUG.tipsOff()'); pg.wait_for_timeout(150)
    if pg.evaluate('UI_DEBUG.paused'): errors.append(f'{name}: turning tips off did not unpause')
    pg.evaluate("SIM.S.cfg.switches.monsters = false")   # v0.310: the script doses people heavily; the monsters piece turns it on for itself
    pg.evaluate("SIM.S.cfg.sickness = 'off'")   # v0.200: random illness would make later steps flaky; the Health step turns it on for itself
    pg.screenshot(path=f'{SHOTS}/{name}_3_ship.png', full_page=True)
    if pg.evaluate('V3D.ok') and pg.evaluate('!!UI_DEBUG.deck'):   # v0.186: jointed figures, and the Classic look switch
        pg.wait_for_timeout(600)
        dw = pg.evaluate('UI_DEBUG.deck.debugWalkers()')
        if dw and not any(w['rig'] for w in dw): errors.append(f'{name}: the deck figures have no joints')
        pg.wait_for_timeout(800); dw = pg.evaluate('UI_DEBUG.deck.debugWalkers()')
        if len(dw) > 3 and not any(w['held'] or w['pose'] not in ('', 'stand') for w in dw): errors.append(f'{name}: nobody on the deck is holding anything or doing anything but standing')   # v0.187
        if pg.evaluate('UI_DEBUG.deck.fxCount()') < 1: errors.append(f'{name}: no room effects on the deck')   # v0.190
        pg.evaluate("UI_DEBUG.deck.zoom(0.3); UI_DEBUG.settings.captions = true"); pg.wait_for_timeout(1500)   # v0.191: room sound up close
        if pg.evaluate("UI_DEBUG.deck.soundNear().length") and pg.evaluate("!!AUDIO.ambientInfo") and not pg.evaluate("AUDIO.ambientInfo().length"): errors.append(f'{name}: no room sound when zoomed in')
        pg.evaluate("UI_DEBUG.deck.zoom(1 / 0.3); UI_DEBUG.settings.captions = false"); pg.wait_for_timeout(600)
        # v0.193: the live view in the corner
        pg.evaluate("UI_DEBUG.settings.miniOff = false; UI_DEBUG.renderAll()")
        pg.click('[data-tab="crew"]'); pg.wait_for_timeout(800)
        if pg.locator('#miniopen').count(): pg.click('#miniopen'); pg.wait_for_timeout(800)
        if pg.locator('#minibox canvas').count() < 1: errors.append(f'{name}: no live view in the corner')
        for cam in ['ride', 'eyes', 'tv', 'follow']:
            pg.select_option('#minicam', cam); pg.wait_for_timeout(1300)
        shot_loc(pg, pg.locator('#minibox'), f'{SHOTS}/{name}_3c_liveview.png')
        pg.click('[data-mtab="outside"]'); pg.wait_for_timeout(1200)
        if pg.locator('#minibox canvas').count() < 1: errors.append(f'{name}: live view Outside shows nothing')
        pg.click('[data-mtab="inside"]'); pg.wait_for_timeout(500)
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(1200)
        if pg.locator('#miniother').count() < 1: errors.append(f'{name}: the live view should step aside on the deck page')
        pg.click('[data-tab="crew"]'); pg.wait_for_timeout(600); pg.click('#minishut'); pg.wait_for_timeout(300)
        if pg.locator('#miniopen').count() < 1: errors.append(f'{name}: the live view did not collapse')
        pg.evaluate("UI_DEBUG.settings.miniOff = true; UI_DEBUG.renderAll()")   # out of the way of the rest of the run
        pg.evaluate("UI_DEBUG.openRoom(SIM.S.rooms.find(r => r.built && r.type === 'galley' || r.built).uid)"); pg.wait_for_timeout(1200)   # v0.194: the room card's live close-up
        if pg.locator('#roomcam canvas').count() < 1: errors.append(f'{name}: the room card has no live close-up')
        else: shot_loc(pg, pg.locator('.sheet').first, f'{SHOTS}/{name}_3d_roomcam.png')
        pg.click('#sheetclose'); pg.wait_for_timeout(300)
        pg.evaluate("UI_DEBUG.openLookEditor(SIM.S.captain)"); pg.wait_for_timeout(1200)   # v0.195: Edit appearance with a turntable
        if pg.locator('#lefig canvas').count() < 1 and pg.evaluate('V3D.ok'): errors.append(f'{name}: the look editor has no 3D preview')
        pg.click('[data-ltab=hair]'); pg.click('[data-lk="hairStyle"][data-lv="twin_buns"]'); pg.click('[data-ltab=extras]'); pg.click('[data-lk="acc"][data-lv="headphones"]'); pg.wait_for_timeout(900)
        pg.click('[data-ltab=body]'); pg.locator('[data-lrange=weight]').fill('0.6'); pg.locator('[data-lrange=weight]').dispatch_event('change'); pg.click('[data-ltab=face]'); pg.click('[data-lundo]')
        if pg.evaluate("document.querySelector('[data-lreset]').disabled"): errors.append(f'{name}: the look editor lost its changes after one Undo')
        pg.click('[data-ltab=extras]')
        shot_loc(pg, pg.locator('.sheet').first, f'{SHOTS}/{name}_3e_lookedit.png'); pg.click('#lesave'); pg.wait_for_timeout(300)
        if pg.evaluate("SIM.S.people[SIM.S.captain].look.hairStyle") != 'twin_buns': errors.append(f'{name}: Edit appearance did not save')
        fits = pg.evaluate("(async () => { const big = 'x'.repeat(250000); const r1 = await STFITS(SIM, ''); const r2 = await STFITS(SIM, big); return [r1, r2]; })()")   # v0.196: station room check measures the packed size
        if fits[0] != '' or fits[1] != '': errors.append(f'{name}: the station room check measured raw size, not packed: {fits}')
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(500)
    if 'Ship status' not in pg.inner_text('#main'): errors.append(f'{name}: ship status panel missing')
    if pg.evaluate('V3D.ok'):
        if not pg.query_selector('#deckhost canvas'): errors.append(f'{name}: 3D deck view missing')
        pg.wait_for_timeout(1200); shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_3b_deck.png')
        pg.click('#viewport'); pg.wait_for_selector('#vp canvas'); pg.wait_for_timeout(800)
        pg.screenshot(path=f'{SHOTS}/{name}_3c_viewport.png'); pg.click('#sheetclose')
    else: print(name, 'WebGL not available in this browser; 2D fallback used')

def seg_build(pg, name):
    # manifest: wake CAM's pick
    # manifest finder: search narrows the list, a favorite sticks, clearing brings everyone back
    pg.click('[data-tab="manifest"]'); total = pg.locator('#plist article').count()
    pg.fill('input[data-fk="q"]', 'physician'); pg.wait_for_timeout(150)
    hits = pg.locator('#plist article').count()
    if not (0 < hits < total): errors.append(f'{name}: manifest search did not narrow ({hits} of {total})')
    pg.locator('#plist [data-fav]').first.click(); pg.fill('input[data-fk="q"]', ''); pg.click('[data-fav-only]'); pg.wait_for_timeout(150)
    if pg.locator('#plist article').count() != 1: errors.append(f'{name}: favorites filter wrong')
    pg.screenshot(path=f'{SHOTS}/{name}_2m_finder.png', full_page=False)
    pg.click('[data-fav-only]'); pg.wait_for_timeout(100)
    if pg.locator('#plist article').count() != total: errors.append(f'{name}: clearing the finder did not bring everyone back')
    pg.click('[data-tab="manifest"]'); pg.click('.card.pick [data-wake]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{SHOTS}/{name}_4_manifest.png')
    # build a med bay in the first free space
    pg.click('[data-tab="ship"]'); pg.click('[data-bm="build"]'); pg.click('[data-bt="medbay"]'); pg.click('#bvpb'); pg.wait_for_timeout(150)
    if pg.locator('#bvpl [data-shp]').count() < 2: errors.append(f'{name}: the room shape picker shows no shapes')
    pg.click('#bvpl [data-shp="ward"]'); pg.wait_for_timeout(150)
    pg.select_option('#bpx', index=18); pg.select_option('#bpy', index=11); pg.click('#bplace'); pg.wait_for_timeout(200)
    if not pg.evaluate("SIM.S.rooms.some(r => r.type === 'medbay')"): errors.append(f'{name}: building the med bay failed: ' + pg.inner_text('#bpanel')[-120:])
    pg.click('[data-bm="corridor"]'); pg.click('[data-bm="hull"]'); pg.wait_for_timeout(150)
    # v0.113: hull pieces in a picker with pictures; add and remove hull block by block
    if pg.locator('#bppb').count() < 1: errors.append(f'{name}: no hull piece picker')
    else:
        pg.click('#bppb'); pg.wait_for_timeout(150)
        if pg.locator('#bppl [data-shp]').count() < 14: errors.append(f'{name}: the hull piece list is short: ' + str(pg.locator('#bppl [data-shp]').count()))
        shot_loc(pg, pg.locator('#bpanel'), f'{SHOTS}/{name}_3c_hullpicker.png'); pg.click('#bppl [data-shp="round"]'); pg.wait_for_timeout(150)
    pg.click('[data-htool="add"]'); pg.wait_for_timeout(150)
    cell = pg.evaluate("(() => { const dk = SIM.S.decks[0], W = dk.w; for (let y = 1; y < dk.h - 1; y++) for (let x = 1; x < W - 1; x++) if (!dk.hull[y * W + x] && [[1,0],[-1,0],[0,1],[0,-1]].some(([a,b]) => dk.hull[(y+b)*W+x+a] === 1)) return [x, y]; return null; })()")
    if cell:
        m0 = pg.evaluate('SIM.S.res.metals'); pg.select_option('#hcx', index=cell[0]); pg.select_option('#hcy', index=cell[1]); pg.click('#hcgo'); pg.wait_for_timeout(200)
        if pg.evaluate(f"SIM.S.decks[0].hull[{cell[1]} * SIM.S.decks[0].w + {cell[0]}]") != 1: errors.append(f'{name}: adding a hull block did not work')
        pg.click('[data-htool="remove"]'); pg.wait_for_timeout(150); pg.select_option('#hcx', index=cell[0]); pg.select_option('#hcy', index=cell[1]); pg.click('#hcgo'); pg.wait_for_timeout(200)
        if pg.evaluate(f"SIM.S.decks[0].hull[{cell[1]} * SIM.S.decks[0].w + {cell[0]}]") or abs(pg.evaluate('SIM.S.res.metals') - m0) > 0.01: errors.append(f'{name}: removing the block did not give the metal back')
    pg.click('[data-htool="piece"]'); pg.click('[data-bm="repair"]'); pg.click('[data-rep]'); pg.click('[data-bm="look"]')
    pg.wait_for_timeout(600); pg.screenshot(path=f'{SHOTS}/{name}_3d_built.png', full_page=True)
    pg.evaluate("UI_DEBUG.paused = true")   # undo lasts for the game day: a slow machine must not run past midnight here
    # a lift shaft down to the lower deck
    pg.evaluate("SIM.S.res.metals += 500")
    pg.click('[data-bm="build"]'); pg.click('[data-bt="lift"]'); pg.select_option('#bpx', index=22); pg.select_option('#bpy', index=9); pg.click('#bplace')
    pg.click('[data-dk="1"]'); pg.click('[data-bm="repair"]'); pg.click('.optlist > div:last-child [data-rep]')
    if not pg.evaluate("SIM.S.rooms.some(r => r.type === 'lift' && r.deck === 1)"): errors.append(f'{name}: lift stop did not appear on the lower deck')
    pg.click('[data-bm="build"]'); pg.click('[data-bt="quarters"]'); pg.click('#bvpb'); pg.click('#bvpl [data-shp="block"]'); pg.select_option('#bpx', index=23); pg.select_option('#bpy', index=8); pg.click('#bplace')
    pg.evaluate("SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink()")
    pg.click('[data-bm="look"]'); pg.wait_for_timeout(800)
    if not pg.evaluate("SIM.S.rooms.filter(r => r.deck === 1).every(r => SIM.isLinked(r)) && SIM.S.rooms.some(r => r.deck === 1 && r.type === 'quarters')"):
        errors.append(f'{name}: lower deck rooms not connected through the lift shaft')
    if pg.evaluate('V3D.ok'): shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_3e_lowerdeck.png')
    # move the quarters, then undo
    qid = pg.evaluate("SIM.S.rooms.find(r => r.deck === 1 && r.type === 'quarters').uid")
    pg.click(f'[data-room="{qid}"]'); pg.wait_for_selector('#rmove'); pg.click('#rmove')
    pg.select_option('#bpy', index=11); pg.click('#bplace')
    if pg.evaluate(f"SIM.S.rooms.find(r => r.uid === {qid}).y") != 11: errors.append(f'{name}: moving a room failed: ' + pg.inner_text('#bpanel')[-100:])
    pg.click('#bundo')
    # v0.54: copy a room
    pg.click(f'[data-room="{qid}"]'); pg.wait_for_selector('#rcopy');
    if pg.locator('.sheet details.about').count() != 1: errors.append(f'{name}: no About this room on the room sheet')
    pg.click('#rcopy'); pg.wait_for_selector('#bplace')
    n0 = pg.evaluate("SIM.S.rooms.length"); pg.click('#bplace')
    if pg.evaluate("SIM.S.rooms.length") != n0 + 1: errors.append(f'{name}: copying a room did not build a copy: ' + pg.inner_text('#bpanel')[-120:])
    else: pg.click('#bundo')
    pg.click('[data-bm="look"]')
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
    pg.click('[data-xp="armor"]'); pg.select_option('#xf', 'bottom'); pg.click('#xfind'); pg.click('#xmount')   # v0.243: the underside is buildable, and the camera turns to show it
    if not pg.evaluate("SIM.S.parts.some(p => p.face === 'bottom')"): errors.append(f'{name}: nothing mounted on the underside: ' + pg.inner_text('#xpanel')[:200])
    if pg.locator('#dunder').count() and pg.get_attribute('#dunder', 'aria-pressed') != 'true': errors.append(f'{name}: choosing the underside did not turn the camera')
    if pg.evaluate('V3D.ok'): pg.wait_for_timeout(500); shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_3e_underside.png')
    if pg.locator('#dunder').count(): pg.click('#dunder')
    pg.click('[data-xm="paint"]'); pg.click('[data-pm="navy"]'); pg.click('[data-pt="hazard"]')
    if pg.evaluate("SIM.S.paint.main") != 'navy': errors.append(f'{name}: paint failed')
    pg.click('[data-xm="look"]')
    if 'Thrust' not in pg.inner_text('#xpanel'): errors.append(f'{name}: stats missing after parts')
    pg.wait_for_timeout(600)
    if pg.evaluate('V3D.ok'): shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_3f_exterior.png')
    if name == 'phone' and pg.evaluate('V3D.ok'):   # real touch: a vertical drag must turn the ship, not scroll the page; a pinch must zoom
        cdp = pg.context.new_cdp_session(pg); bx = pg.locator('#deckhost canvas').first.bounding_box(); cx, cy = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2
        T = lambda kind, pts: cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
        y0 = pg.evaluate('scrollY'); T('touchStart', [(cx, cy)])
        for k in range(1, 8): T('touchMove', [(cx, cy - k * 12)])
        T('touchEnd', []); pg.wait_for_timeout(100)
        if pg.evaluate('scrollY') != y0: errors.append(f'{name}: dragging the exterior scrolled the page')
        if abs(pg.evaluate('UI_DEBUG.hull.camera.pitch') - 0.45) < 0.05: errors.append(f'{name}: dragging up did not tilt the ship')
        before = pg.evaluate('UI_DEBUG.hull.camera.dist'); p0 = pg.evaluate('UI_DEBUG.hull.camera.pitch')
        T('touchStart', [(cx - 30, cy), (cx + 30, cy)])
        for k in range(1, 8): T('touchMove', [(cx - 30 - k * 12, cy), (cx + 30 + k * 12, cy)])
        T('touchEnd', []); pg.wait_for_timeout(200)
        if pg.evaluate('UI_DEBUG.hull.camera.dist') >= before: errors.append(f'{name}: pinching the exterior did not zoom in')
        shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_3f2_pinched.png')
    pg.click('#bundo')
    if pg.evaluate("SIM.S.paint.trim") == 'hazard': errors.append(f'{name}: undo did not reverse the paint')
    pg.evaluate("UI_DEBUG.paused = false")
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
            shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_3g_bays{i}.png')
    pod = pg.evaluate("SIM.S.parts.find(p => p.room && p.part === 'th_gun').room")
    pg.click('[data-dk="0"]'); pg.click(f'[data-room="{pod}"]'); pg.wait_for_selector('text=Outside')
    if 'Gun turret on the' not in pg.inner_text('.sheet') if pg.locator('.sheet').count() else False: errors.append(f'{name}: pod sheet lacks its outside piece')
    pg.keyboard.press('Escape')
    # fleet: build a courier, finish it, refit a cell, see it on a mission
    pg.click('[data-fleet]'); pg.wait_for_selector('[data-cb="courier"]')
    pg.click('[data-cb="courier"]'); pg.wait_for_selector('.rfview')   # v0.353: the refit screen first
    if pg.evaluate("SIM.S.fleet.length") != 0: errors.append(f'{name}: looking at a build started it')
    pg.click('[data-rfs="4"]'); pg.wait_for_timeout(150); pg.locator('#rftake:visible, #rftake2:visible').first.click(); pg.click('[data-rfp="missile"]'); pg.wait_for_timeout(900); pg.screenshot(path=f'{SHOTS}/{name}_3h_refit.png')
    if pg.evaluate("!!(window.SHIPS && !SHIPS.off && V3D.ok) && !(CRAFTVIEW.now() && CRAFTVIEW.now().now().ghost === 'missile')"): errors.append(f'{name}: the part being tried is not shown on the craft')
    pg.locator('#rfadd:visible, #rfadd2:visible').first.click(); no_overflow(pg, name, 'refit'); pg.click('#rfstart')
    if pg.evaluate("SIM.S.fleet.length") != 1: errors.append(f'{name}: craft not started: ' + pg.inner_text('main')[:300])
    pg.evaluate("SIM.S.fleet.forEach(c => { c.built = true; c.status = 'docked'; })"); pg.click('[data-fleet]')
    cid = pg.evaluate("SIM.S.fleet[0].id")
    pg.click(f'[data-cr="{cid}"]'); pg.wait_for_selector('.rfview'); pg.click('[data-rfp="gun"]'); pg.click('[data-rfs="5"]'); pg.wait_for_timeout(150); pg.locator('#rfadd:visible, #rfadd2:visible').first.click()
    if not pg.evaluate("SIM.S.fleet[0].cells.includes('gun') && SIM.S.fleet[0].cells.includes('missile')"): errors.append(f'{name}: refit failed: ' + str(pg.evaluate("SIM.S.fleet[0].cells")))
    pg.click('#rfback')
    no_overflow(pg, name, 'fleet')
    if pg.locator('.ygrid .ycard').count() < 2: errors.append(f'{name}: the shipyard and craft grids are missing')   # v0.160
    pg.select_option('#flsort', 'name'); pg.wait_for_timeout(200); pg.click('[data-flf="away"]'); pg.wait_for_timeout(200)
    if 'None match' not in pg.inner_text('main') and pg.evaluate("SIM.S.fleet.every(c => c.status === 'docked')"): errors.append(f'{name}: the Away filter showed docked craft')
    pg.click('[data-flf="all"]'); pg.wait_for_timeout(150)
    pg.screenshot(path=f'{SHOTS}/{name}_3h_fleet.png', full_page=True)
    pg.click('[data-ext]'); pg.wait_for_timeout(400)
    if pg.evaluate('V3D.ok'):
        pg.click('#dhome'); pg.click('#zin'); pg.wait_for_timeout(200); shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_3h_docked.png')
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.click('[data-mt="salvage"]')
    if pg.locator('[data-mc]').count() < 1: errors.append(f'{name}: no craft picker on salvage')
    pg.click('[data-mt="orbital_scan"]')
    pg.click('#autofill'); pg.wait_for_timeout(150)
    if 'Picked' not in pg.inner_text('#main') and 'Nobody free' not in pg.inner_text('#main'): errors.append(f'{name}: auto-fill gave no result')
    pg.click('[data-tab="ship"]'); pg.click('[data-dk="0"]')
    # overlays and an upgrade
    pg.click('[data-ov="condition"]')
    if 'Condition:' not in pg.inner_text('.list-rooms'): errors.append(f'{name}: overlay text missing from room list')
    pg.wait_for_timeout(300)
    if pg.evaluate('V3D.ok'): shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_3i_overlay.png')
    pg.click('[data-ov="exposure"]'); pg.wait_for_timeout(300)
    t = pg.inner_text('.list-rooms')
    if 'outer:' not in t or 'inner (sheltered)' not in t: errors.append(f'{name}: exposure overlay text missing')
    if pg.evaluate('V3D.ok'): shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_3j_exposure.png')
    pg.click('[data-ov=""]')
    hy = pg.evaluate("SIM.S.rooms.find(r => r.type === 'hydroponics').uid")
    pg.click(f'[data-room="{hy}"]'); pg.wait_for_selector('#rup'); pg.click('#rup')
    if pg.evaluate(f"SIM.S.rooms.find(r => r.uid === {hy}).up") != 2: errors.append(f'{name}: upgrade did not start')
    pg.keyboard.press('Escape')
    pg.click('[data-dk="0"]')
    if pg.evaluate(f"SIM.S.rooms.find(r => r.uid === {qid}).y") != 8: errors.append(f'{name}: undo did not put the room back')
    pg.click('[data-dk="0"]')

def seg_crewview(pg, name):
    # captain to construction
    pg.click('[data-tab="crew"]'); pg.click('[data-csub="people"]'); pg.click('[data-person="CAPT"]'); pg.wait_for_selector('#pduty')
    pg.select_option('#pduty', 'construct'); pg.keyboard.press('Escape')
    # fast-forward with admin tools, then the crew view
    admin(pg, 'week'); admin(pg, 'week')
    pg.evaluate("SIM.build && (() => { for (let y = 11; y <= 13; y++) for (let x = 6; x < 26; x++) if (!SIM.canBuild('quarters', x, y)) { SIM.build('quarters', x, y); return; } })()")
    admin(pg, 'build')
    if pg.evaluate("SIM.S.rooms.some(r => !r.built || !Number.isFinite(r.progress))"): errors.append(f'{name}: finish-construction left rooms unbuilt or broken')
    pg.click('[data-tab="crew"]'); pg.click('[data-csub="people"]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{SHOTS}/{name}_5_crew.png', full_page=True); no_overflow(pg, name, 'crew')
    if name == 'phone':   # v0.329: a tap still lands when its button is redrawn mid-press, a drag doesn't, and nothing is redrawn under a finger
        t = pg.evaluate("""async () => { const w = ms => new Promise(r => setTimeout(r, ms)), was = UI_DEBUG.paused; UI_DEBUG.paused = true; let n = 0; const c = () => n++; document.addEventListener('click', c, true);
          const T = (k, el, x, y) => el.dispatchEvent(new TouchEvent(k, { bubbles: true, touches: k === 'touchend' ? [] : [new Touch({ identifier: 1, target: el, clientX: x, clientY: y })], changedTouches: [new Touch({ identifier: 1, target: el, clientX: x, clientY: y })] }));
          const go = async d => { n = 0; const el = [...document.querySelectorAll('#main [role=tablist] button')].find(b => b.getAttribute('aria-selected') === 'false'), r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; T('touchstart', el, x, y); UI_DEBUG.renderAll(); T('touchend', el, x + d, y); await w(400); return n; };
          const tap = await go(0), drag = await go(60); let ran = 0; document.dispatchEvent(new PointerEvent('pointerdown')); TOUCH.free('t', () => ran++); const waits = !ran; document.dispatchEvent(new PointerEvent('pointerup')); await w(300);
          document.removeEventListener('click', c, true); UI_DEBUG.paused = was; return [tap, drag, waits, ran]; }""")
        if t != [1, 0, True, 1]: errors.append(f'{name}: taps on a redrawn button {t}')
        pg.click('[data-csub="people"]'); pg.wait_for_timeout(200)
    if pg.locator('#ashgo').count():   # v0.246: shore leave from the crew view, then called back early
        pg.click('#ashgo'); pg.wait_for_selector('#slwhere'); pg.click('#slall'); pg.wait_for_timeout(150); pg.select_option('#sldays', '4'); pg.wait_for_timeout(150)
        if pg.locator('#slgo[aria-disabled]').count(): pg.locator('[data-sl]').first.check(); pg.wait_for_timeout(150)
        pg.click('#slgo'); pg.wait_for_timeout(300)
        n = pg.evaluate("SIM.ashoreInfo() ? SIM.ashoreInfo().n : 0")
        if not n: errors.append(f'{name}: nobody went ashore')
        else:
            pg.click('[data-tab="crew"]'); pg.click('[data-csub="people"]'); pg.wait_for_selector('#ashback'); pg.screenshot(path=f'{SHOTS}/{name}_5s_ashore.png', full_page=False)
            pg.click('#ashback'); pg.wait_for_timeout(300)
            if pg.evaluate("!!SIM.ashoreInfo()"): errors.append(f'{name}: calling crew back left them ashore')
    else: errors.append(f'{name}: no shore leave card on the crew view at Landfall')
    if pg.locator('#ashrules').count():   # v0.247: standing rules for requests
        pg.click('#ashrules'); pg.wait_for_selector('[data-askrule="shore"]'); pg.select_option('[data-askrule="shore"]', 'always'); pg.wait_for_timeout(150)
        if pg.evaluate("SIM.askRule('shore')") != 'always': errors.append(f'{name}: the shore-leave request rule did not save')
        pg.evaluate("SIM.setAskRule('shore', 'ask')"); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    if pg.locator('#ashpets').count():   # v0.248: the pet shelter
        pg.evaluate("SIM.S.res.credits = 100"); pg.click('#ashpets'); pg.wait_for_selector('#shelter'); pg.locator('[data-shadopt]').first.click(); pg.wait_for_timeout(300)
        if not pg.evaluate("SIM.S.order.some(id => SIM.S.people[id].pet && SIM.S.people[id].pet.from)"): errors.append(f'{name}: adopting from the shelter did nothing')
        elif pg.locator('[data-pettrain]').count() == 0 and pg.locator('[data-anf="pet"]').count(): pg.click('[data-anf="pet"]'); pg.wait_for_timeout(200)
    pg.click('[data-tab="log"]'); pg.wait_for_timeout(200); pg.click('[data-lseg="net"]'); pg.wait_for_timeout(300)   # v0.249: Gale Net
    if not pg.locator('[data-netf="all"]').count(): errors.append(f'{name}: Gale Net did not open')
    pg.screenshot(path=f'{SHOTS}/{name}_5n_galenet.png', full_page=False); no_overflow(pg, name, 'gale net')
    pg.click('[data-lseg="log"]'); pg.click('[data-tab="crew"]'); pg.click('[data-csub="people"]'); pg.wait_for_timeout(200)
    if pg.locator('[data-csub="automachs"]').count():   # v0.250: AutoMachs builder
        pg.click('[data-csub="automachs"]'); pg.wait_for_selector('#ambuild'); pg.click('[data-amframe="hauler"]'); pg.wait_for_timeout(150); pg.select_option('[data-amslot="legs"]', 'legs_treads'); pg.wait_for_timeout(150)
        if 'Hauler' not in pg.inner_text('#ambuild'): errors.append(f'{name}: the AutoMach builder did not switch frames')
        pg.screenshot(path=f'{SHOTS}/{name}_5r_automachs.png', full_page=False); no_overflow(pg, name, 'automachs')
        pg.click('[data-csub="people"]'); pg.wait_for_timeout(200)
    else: errors.append(f'{name}: no AutoMachs tab under Crew')

def ships_check(pg, name):   # v0.352: every kind of ship builds, every part finds a place on ours, and the pictures are photos
    bad = pg.evaluate("""() => { const B = [], D0 = Object.keys(SHIPS.TARGET), P = ['missile','gun','armor','shield','sensor','ecm','dronebay','tractor','harpoon','ram','booster','clamp','tank','cargo','cabin','medbed','jump'];
      for (const kind of D0) { try { const m = SHIPS.make({ kind }); if (m.children.length < 3 || m.userData.tri > 30000 || !m.userData.size.every(x => x > 0.1 && x < 9)) B.push(kind + ' ' + m.userData.tri + ' ' + m.userData.size); } catch (e) { B.push(kind + ': ' + e.message); } }
      for (const kind of ['ourShuttle', 'ourGunship', 'ourFreighter']) for (const p of P) { const m = SHIPS.make({ kind, mods: [p], only: p + '#0' }); if (m.children.length < 2) B.push(kind + ' has no ' + p); } return B; }""")
    if bad: errors.append(f'{name}: ships: {bad}')

def craft_check(pg, name):   # v0.354: a fight with only our craft: one captain, two craft, the screen follows whoever is next
    try:
        pg.evaluate("() => { const F = SIM.S.fleet, b = (SIM.berths()[0] || { room: SIM.S.rooms[0] }).room.uid, mk = (id, name, cells) => F.push({ id, name, cls: 'gunship', tpl: 'escort', cells, cond: 96, built: true, progress: 9, berth: b, status: 'docked' }); mk(7001, 'Copper Finch', ['engine', 'missile', 'gun', 'cockpit', 'engine', 'shield', 'clamp', 'booster']); mk(7002, 'Old Bramble', ['engine', 'dronebay', 'gun', 'cockpit', 'engine', 'harpoon', 'ram', null]); }")
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.click('#btgo'); pg.wait_for_selector('[data-sqw="craft"]', timeout=8000); pg.click('[data-sqw="craft"]'); pg.wait_for_selector('.sqpick.on', timeout=8000); no_overflow(pg, name, 'who goes in')
        pg.click('#bpgo'); pg.wait_for_selector('#battle', timeout=8000); pg.wait_for_function("BVIEW.now && BVIEW.now.B.waiting", timeout=60000); seen = set()
        for _ in range(6):
            w = pg.evaluate("BVIEW.now.B.waiting")
            if not w: break
            seen.add(w); pg.evaluate("() => { const B = BVIEW.now.B; BATTLE.order(B, B.waiting, { move: 'brace' }); for (let i = 0; i < 40 && !B.over; i++) { BATTLE.step(B, 1); if (B.waiting && !B.queued[B.waiting]) break; } }")
        if len(seen) < 2 and not pg.evaluate("!!BVIEW.now.B.over"): errors.append(f'{name}: only one craft was given orders: {seen}')
        pg.screenshot(path=f'{SHOTS}/{name}_60_craftfight.png'); pg.evaluate("() => BVIEW.now.view.close()"); pg.evaluate("() => { document.querySelectorAll('#battle').forEach(e => e.remove()); UI_DEBUG.inBattle = false; delete SIM.S.battleNow; SIM.S.fleet = SIM.S.fleet.filter(c => c.id < 7001 || c.id > 7002); UI_DEBUG.renderAll(); }")
    except Exception as e: errors.append(f'{name}: craft fight broke: {str(e)[:300]}')

def elsewhere_check(pg, name):   # v0.355: every place opens, everything in it does something, and you can change places and come home
    try:
        pg.evaluate("() => { const S = SIM.S; if (!S.rooms.some(r => r.type === 'training_sim')) S.rooms.push({ uid: 'tsx', type: 'training_sim', built: true, size: 1, cells: [[1, 1]], x: 1, y: 1, w: 1, h: 1, deck: 0, fixtures: [], cond: 100 }); }")
        if not pg.evaluate("!!(window.ELSEWHERE && V3D.ok)"): return
        for sc in ['street', 'beach', 'training', 'jungle']:
            pg.evaluate("s => { const b = document.createElement('button'); b.dataset.ewin = s; document.body.appendChild(b); b.click(); b.remove(); }", sc); pg.wait_for_selector('.groom', timeout=15000); pg.wait_for_timeout(700)
            mute = pg.evaluate("""async () => { const w = ms => new Promise(r => setTimeout(r, ms)), R = UI_DEBUG.room, bad = [], skip = ['arch', 'team', 'craft', 'radio', 'dj', 'tunes', 'birds', 'tv', 'pit', 'scr', 'lock']; for (const id of R.things()) { if (skip.includes(id)) continue; const cap = document.querySelector('#grcap'); cap.textContent = ''; document.querySelector('#grside').hidden = true; R.thing(id); for (let i = 0; i < 60 && !cap.textContent && document.querySelector('#grside').hidden; i++) await w(100); if (!cap.textContent && document.querySelector('#grside').hidden) bad.push(id); } return bad; }""")
            if mute: errors.append(f'{name}: {sc}: these do nothing: {mute}')
            pg.screenshot(path=f'{SHOTS}/{name}_61_{sc}.png')
            if sc == 'jungle':
                pg.evaluate("UI_DEBUG.room.thing('arch')"); pg.wait_for_selector('.ewcard', timeout=5000); pg.click('[data-ewgo="beach"]'); pg.wait_for_timeout(900)
                if pg.evaluate("SIM.S.elsewhere.scene") != 'beach': errors.append(f'{name}: the archway did not change places')
            pg.click('#grleave'); pg.wait_for_timeout(500)
            if pg.locator('.groom').count(): errors.append(f'{name}: {sc} did not close')
    except Exception as e: errors.append(f'{name}: the Elsewhere broke: {str(e)[:300]}')

def wardrobe_check(pg, name):   # v0.358: dress an alien from the wardrobe, undo, save; every piece builds on every shape
    try:
        bad = pg.evaluate("""() => { const H = { thallin: 1, cindrak: 1, lumari: 1 }, out = [], D = SIM.D.wardrobe, one = (l, k) => { try { const f = PEOPLE.person(k, {}, null, { q: 0 }); let n = 0; f.traverse(m => { if (m.isMesh && m.geometry.attributes.position) { n += m.geometry.attributes.position.count; const p = m.geometry.attributes.position.array; for (let i = 0; i < p.length; i += 97) if (!isFinite(p[i])) { n = -1e9; break; } } }); return n; } catch (e) { out.push(l + ': ' + e.message); return 0; } };
          for (const s of ['human', 'mix', ...Object.keys(H)]) { const mk = w => s === 'human' ? { style: 'street', wear: w } : s === 'mix' ? { style: 'street', wear: w, mix: { head: 'thallin', torso: 'cindrak', arms: 'human', legs: 'lumari', hue: {} } } : { alien: { head: s, torso: s, arms: s, legs: s, skin: s, hue: ['#5a7a3a', '#d8e86a'], own: s, seed: 1, wear: w } }, n0 = one(s, mk(null)); for (const i of D.items) { if (!DRESS.pieces[i.slot].includes(i.id)) { out.push('no drawing for ' + i.id); continue; } const n = one(s + ' ' + i.id, mk({ [i.slot]: [i.id, i.color] })); if (n <= n0) out.push(s + ' ' + i.id + ' shows nothing (' + n + '/' + n0 + ')'); } if (s !== 'human' && one(s + ' suit', mk({ suit: true })) <= n0 && s !== 'mix') out.push(s + ' has no space suit'); } return out.slice(0, 8); }""")
        if bad: errors.append(f'{name}: wardrobe: {bad}')
        pg.evaluate("() => { const p = SIM.awake().find(p => !p.isCaptain && !p.robot && SIM.ageOf(p) >= 18), keep = JSON.stringify([p.species || null, p.look || null]); window.__wd = { p, keep }; p.species = 'lumari'; delete p.look; const b = document.createElement('button'); b.id = 'wdopen'; b.dataset.lookedit = p.id; document.body.appendChild(b); b.click(); }")
        pg.wait_for_selector('[data-wslot="torso"]', timeout=8000); pg.click('[data-wpick="lab_coat"]'); pg.click('[data-wslot="head"]'); pg.click('[data-wpick="party_hat"]'); pg.click('[data-wcol="#6f9a44"]'); pg.wait_for_timeout(1500); pg.screenshot(path=f'{SHOTS}/{name}_83_wardrobe.png')
        pg.click('[data-lundo]'); pg.click('#lesave'); pg.wait_for_timeout(300)
        pg.evaluate("__wd.p.act = null"); got = pg.evaluate("[__wd.p.look.wear.torso, __wd.p.look.wear.head, __wd.p.look.wear.c.head || '', SIM.outfitOf(__wd.p).look.alien.wear.torso[0]].join()")
        if got != 'lab_coat,party_hat,,lab_coat': errors.append(f'{name}: the wardrobe saved {got}')
        pg.evaluate("() => { const [s, l] = JSON.parse(__wd.keep), p = __wd.p; if (s) p.species = s; else delete p.species; if (l) p.look = l; else delete p.look; document.querySelector('#wdopen').remove(); UI_DEBUG.renderAll(); }")
    except Exception as e: errors.append(f'{name}: the wardrobe broke: {str(e)[:300]}')
def title_menu(pg, name):   # v0.366: Menu works on the title screen's prototypes, where the ship isn't loaded
    try:
        pg.evaluate("(() => { const m = document.querySelector('#main'); m.id = 'main_off'; UI_DEBUG.openGameMenu(); })()"); pg.wait_for_selector('#msdone', timeout=5000)
        if 'Back to the game' not in pg.inner_text('#msdone'): errors.append(f'{name}: the Menu from the title screen has no way back')
        pg.click('#msdone'); pg.evaluate("document.querySelector('#main_off').id = 'main'")
        if pg.locator('#msdone').count(): errors.append(f'{name}: the Menu from the title screen did not close')
    except Exception as e: errors.append(f'{name}: the Menu from the title screen broke: {str(e)[:300]}'); pg.evaluate("(() => { const m = document.querySelector('#main_off'); if (m) m.id = 'main'; })()")
def ready_check(pg, name):   # v0.367: the Ready Room, before a fight
    J = "(() => { const R = UI_DEBUG.ready; return JSON.stringify([R.st.slots.map(s => s && s.id), R.st.slots.map(s => s && s.role)]); })()"; n0 = len(errors)
    if pg.locator('.rrplate').count() != 5: errors.append(f'{name}: the Ready Room does not have five places')
    if not pg.evaluate("!!UI_DEBUG.ready.V"): errors.append(f'{name}: the Ready Room has no 3D view')
    crew = pg.evaluate("SIM.S.order.filter(i => { const p = SIM.S.people[i]; return p && p.state === 'active' && !p.robot && SIM.ageOf(p) >= 18; }).length"); want = min(5, crew) if crew >= 2 else 5; a = json.loads(pg.evaluate(J)); ids = [x for x in a[0] if x]
    if len(ids) != want or len(set(ids)) != want: errors.append(f'{name}: the Ready Room did not suggest a team: {crew} aboard, {ids}')
    k = next(i for i, x in enumerate(a[0]) if x); pg.locator('.rrplate').nth(k).click(); pg.wait_for_timeout(150)
    if pg.locator('.rrmv li').count() < 1: errors.append(f'{name}: the card does not list their moves')
    if crew < 2: return pg.screenshot(path=f'{SHOTS}/{name}_79_ready.png')
    pg.click('#rrcard [data-rr="person"]'); pg.wait_for_selector('#sheetover', timeout=5000); pg.keyboard.press('Escape'); pg.wait_for_timeout(150)   # v0.379: their card opens over the Ready Room, and closing it leaves you there
    if pg.locator('#sheetover').count() or not pg.locator('#ready').count() or not pg.locator('#rrfill [data-rr="all"]').count(): errors.append(f'{name}: a card did not open and close over the Ready Room, or Pick from everyone is missing')
    pg.locator('#rrcard [data-rr="swap"]').click(); pg.wait_for_selector('.rrlist button', timeout=5000); b = pg.locator('.rrlist button[aria-pressed="false"]')
    if (b.count() > 0) != (crew > want): errors.append(f'{name}: Swap offers {b.count()} with {crew} aboard')
    if b.count():
        b.first.click(); pg.wait_for_timeout(200); c = json.loads(pg.evaluate(J)); now = [x for x in c[0] if x]
        if a[0][k] == c[0][k] or a[1][k] != c[1][k] or len(set(now)) != want: errors.append(f'{name}: swapping someone went wrong: {a} {c}')
    pg.screenshot(path=f'{SHOTS}/{name}_79_ready_swap.png'); pg.click('#rrcard [data-rr="card"]'); pg.click('[data-rr="plan:loud"]'); pg.wait_for_timeout(200)
    if pg.evaluate("UI_DEBUG.awb.stun") is not False: errors.append(f'{name}: Go in loud did not pick lethal weapons')
    pg.click('[data-rr="plan:balanced"]'); pg.wait_for_timeout(900); pg.locator('.rrplate').nth(k).click(); pg.wait_for_timeout(200); pg.screenshot(path=f'{SHOTS}/{name}_79_ready.png')
    if pg.evaluate("[...document.querySelectorAll('#ready .btn, #ready .rrplate')].some(b => b.offsetParent && b.scrollWidth > b.clientWidth + 2)"): errors.append(f'{name}: something in the Ready Room does not fit its button')
def rescue_check(pg, name):   # v0.382: somebody held in a camp: they're there in the room, the button says who, finishing early says what we'd go without, and they're cut loose at the end
    try:
        pg.evaluate("() => { window.NO_COMMAND = false; const S = SIM.S, B = SIM.boarding; S.cfg.switches.boarding = true; S.brd = null; S.t = Math.max(S.t, 30 * 1440); let n = B.fit().length; for (const i of S.order) { const p = S.people[i]; if (n >= 9) break; if (p.state === 'asleep' || p.injured) { p.state = 'active'; p.injured = false; p.health = 90; p.duty = null; n = B.fit().length; } } document.querySelectorAll('#sheetback').forEach(e => e.remove()); UI_DEBUG.sheet = null; }")
        who = pg.evaluate("() => { const S = SIM.S, L = SIM.boarding.fit().filter(p => !p.isCaptain).slice(0, 2); SIM.shipCaptives(L, { id: 'test' }); const g = S.captives.find(q => q.people.includes(L[0].id)); UI_DEBUG.brdLater = null; window.HELD0 = { here: S.map.here, trip: S.map.trip, g: g.id, L: L.map(p => p.id) }; S.map.here = g.camp; S.map.trip = null; return [SIM.campFight(g.id), L.map(p => p.name.first)]; }")
        if who[0]: errors.append(f'{name}: no fight at the camp: {who[0]}'); return
        free = 'Free ' + ' and '.join(who[1]); pg.wait_for_selector('#brdgo', timeout=8000); pg.click('#brdgo'); pg.wait_for_selector('#ready #awstart', timeout=12000)
        if not pg.evaluate("() => { const d = document.querySelector('.rrpay'); return d && d.querySelectorAll('dt').length >= 4 && !/undefined|[{}]/.test(d.textContent); }"): errors.append(f'{name}: the Ready Room does not say what the fight is worth')
        pg.evaluate("document.querySelector('.rrpay').scrollIntoView({ block: 'center' })"); pg.screenshot(path=f'{SHOTS}/{name}_84_worth.png'); pg.click('#awstart'); pg.wait_for_selector('#away #awgo', timeout=20000); pg.wait_for_timeout(1000); pg.evaluate("UI_DEBUG.awNow.st.speed = 0"); pg.click('#awgo'); pg.wait_for_function("() => UI_DEBUG.awNow && !UI_DEBUG.awNow.st.busy", timeout=30000)
        for _ in range(12):   # raiders can go first
            if pg.evaluate("UI_DEBUG.awNow.B.phase") != 'them': break
            pg.evaluate("() => { const A = UI_DEBUG.awNow; for (const u of A.B.units) if (u.side === 'us') { u.hp = u.max; } const b = document.querySelector('#awgo'); if (!A.st.busy && b) b.click(); }"); pg.wait_for_timeout(150); pg.wait_for_function("() => UI_DEBUG.awNow && !UI_DEBUG.awNow.st.busy", timeout=30000)
        n = pg.evaluate("() => { const X = UI_DEBUG.awNow, B = X.B, u = B.units.find(q => q.side === 'us' && AWAY.isUp(q) && !AWAY.openWhy(B, q)); for (const f of B.units) if (f.at === B.goal.at) f.at = AWAY.near(B, B.goal.at, 6).find(i => !AWAY.who(B, i)); u.at = B.goal.at; X.st.sel = u.id; if (X.V) { X.V.settle(true); X.V.seat(u.at, 12); } X.draw(); return X.V ? X.V.held.length : 2; }")
        if n != 2: errors.append(f'{name}: {n} of 2 captives are in the room')
        if free not in pg.inner_text('#awpanels [data-aw="goal"]'): errors.append(f'{name}: the rescue button says ' + pg.inner_text('#awpanels [data-aw="goal"]'))
        pg.evaluate("() => { delete UI_DEBUG.settings.ptv; UI_DEBUG.ptvStart({ id: 'aqz-KE-bpKQ' }); }"); pg.wait_for_selector('.ptv.mv .ptvgrip', timeout=8000); box = lambda: pg.evaluate("(() => { const r = document.querySelector('#ptv').getBoundingClientRect(); return [r.left, r.top, r.width, r.right, r.bottom, innerWidth, innerHeight]; })()"); b0 = box(); pg.click('[data-tvm="less"]'); b1 = box(); g = pg.locator('.ptvgrip').bounding_box(); pg.mouse.move(g['x'] + 20, g['y'] + 15); pg.mouse.down(); pg.mouse.move(g['x'] + 90, g['y'] + 120, steps=4); pg.mouse.up(); b2 = box(); pg.wait_for_timeout(900); b3 = box(); pg.screenshot(path=f'{SHOTS}/{name}_85_tv.png'); pg.click('[data-tvm="corner"]'); b4 = box(); pg.focus('.ptvgrip'); pg.keyboard.press('ArrowDown'); b5 = box()
        if not (b1[2] < b0[2] and b2[0] > b1[0] + 40 and b2[1] > b1[1] + 40 and abs(b3[0] - b2[0]) < 2 and abs(b3[1] - b2[1]) < 2 and b4 != b3 and all(q[0] >= 0 and q[1] >= 0 and q[3] <= q[5] and q[4] <= q[6] for q in (b0, b1, b2, b4, b5))): errors.append(f'{name}: moving the TV in a fight went wrong: {[b0, b1, b2, b3, b4, b5]}')
        pg.evaluate("UI_DEBUG.ptvStop(true)"); pg.wait_for_timeout(1500); pg.screenshot(path=f'{SHOTS}/{name}_85_held.png'); pg.evaluate("document.querySelector('#awpanels [data-aw=goal]').click()"); pg.wait_for_selector('#awwin', timeout=5000); pg.screenshot(path=f'{SHOTS}/{name}_86_early.png')
        if 'go without' not in pg.inner_text('.awearly'): errors.append(f'{name}: finishing early does not say what it costs')
        pg.click('#awfight')
        if pg.locator('#awwin').count() or pg.evaluate('!!UI_DEBUG.awNow.B.over'): errors.append(f'{name}: staying to fight did not stay')
        hgt = pg.evaluate("document.querySelector('.tray').getBoundingClientRect().height / innerHeight")   # v0.384: the tray, and what opens out of it
        if name == 'desktop' and hgt > 0.3: errors.append(f'{name}: the tray takes {round(hgt * 100)}% of the screen')
        for sel, shot in (('.awlinks [data-fold="long"]', '90_long'), ('.awlinks [data-fold="near"]', '91_near')):
            pg.click(sel); pg.wait_for_timeout(200)
            if not pg.locator('.tray .awbody').count(): errors.append(f'{name}: {shot} did not open')
            pg.screenshot(path=f'{SHOTS}/{name}_{shot}.png'); pg.click(sel)
        if name == 'desktop': pg.hover('#awpanels [data-aw="shoot"]'); pg.wait_for_timeout(200); ok = pg.locator('#awtipc.on').count(); pg.click('#awteam .awftab'); pg.click('#awgoal [data-fold2]')
        else: ok = True; pg.click('#awgoal [data-fold2]')
        pg.wait_for_timeout(1200); pg.screenshot(path=f'{SHOTS}/{name}_92_fold.png')
        if not ok: errors.append(f'{name}: pointing at a move does not say what it does')
        if name == 'desktop' and not pg.evaluate("UI_DEBUG.settings.awayFold.team && UI_DEBUG.settings.awayFold.goal"): errors.append(f'{name}: folding is not remembered')
        pg.click('#awgoal [data-fold2]'); pg.click('#awpanels [data-aw="shoot"]'); pg.wait_for_timeout(700); pg.screenshot(path=f'{SHOTS}/{name}_93_pick.png'); pg.click('.awopts [data-awx]'); pg.evaluate("delete UI_DEBUG.settings.awayFold")
        late = pg.evaluate("() => { const X = UI_DEBUG.awNow, V = X.V, B = X.B; if (!V) return true; const g = B.ground, u = X.st.sel, n = () => V.count(); V.drawProps(); const a = n(); V.late(JSON.parse(JSON.stringify({ ground: g, smoke: B.smoke, extra: B.extra, guns: B.guns || [], traps: B.traps, things: B.things, holes: {} }))); B.ground = Object.assign({}, g, { [B.goal.at]: { k: 'fire', n: 3 } }); V.drawProps(); const b = n(); V.late(null); V.drawProps(); const c = n(); B.ground = g; V.drawProps(); return a === b && c > b; }")
        if not late: errors.append(f'{name}: fire shows on the floor before the throw lands')
        pg.evaluate("UI_DEBUG.awNow.st.speed = 1; document.querySelector('#awpanels [data-aw=goal]').click()"); pg.wait_for_selector('#awwin', timeout=5000); pg.click('#awwin'); pg.wait_for_selector('#away.ending', timeout=20000); pg.wait_for_timeout(2200); pg.screenshot(path=f'{SHOTS}/{name}_87_loose.png'); pg.wait_for_timeout(2600); pg.screenshot(path=f'{SHOTS}/{name}_88_cheer.png')
        pg.wait_for_selector('#awend', timeout=40000)
        if pg.locator('.aweg.free .awwho').count() != 2: errors.append(f'{name}: the last page does not show who is free')
        pg.screenshot(path=f'{SHOTS}/{name}_89_free.png'); pg.click('#awclose'); pg.wait_for_timeout(600)
        if not pg.evaluate("HELD0.L.every(i => SIM.S.people[i].state === 'active')"): errors.append(f'{name}: the freed are not home')
        pg.evaluate("() => { document.querySelectorAll('#sheetback').forEach(e => e.remove()); UI_DEBUG.sheet = null; SIM.S.map.here = HELD0.here; SIM.S.map.trip = HELD0.trip; SIM.S.cfg.switches.boarding = false; window.NO_COMMAND = true; }")
    except Exception as ex: errors.append(f'{name}: the rescue: {str(ex)[:300]}'); pg.evaluate("() => { try { UI_DEBUG.awNow.close(); } catch (e) {} SIM.S.brd = null; UI_DEBUG.inBattle = false; document.querySelectorAll('#sheetback').forEach(e => e.remove()); UI_DEBUG.sheet = null; SIM.S.cfg.switches.boarding = false; }")
def boarding_check(pg, name):   # v0.371: raiders come aboard for real: ask, put it off, lead it, leave partway, let the team finish, and the report
    try:
        pg.evaluate("() => { window.NO_COMMAND = false; const S = SIM.S, B = SIM.boarding; S.cfg.switches.boarding = true; S.brd = null; S.t = Math.max(S.t, 30 * 1440); let n = B.fit().length; for (const i of S.order) { const p = S.people[i]; if (n >= 9) break; if (p.state === 'asleep' || p.injured) { p.state = 'active'; p.injured = false; p.health = 90; p.duty = null; n = B.fit().length; } } document.querySelectorAll('#sheetback').forEach(e => e.remove()); UI_DEBUG.sheet = null; }")
        if not pg.evaluate("SIM.boarding.board({ kind: 'raid', str: 9, theft: { food: 10 } })"): errors.append(f'{name}: raiders could not come aboard'); return
        t0 = pg.evaluate('SIM.S.t'); pg.wait_for_selector('#brdgo', timeout=8000); pg.keyboard.press('Escape'); pg.wait_for_selector('#brdback', timeout=8000); pg.click('#brdback'); pg.wait_for_selector('#brdgo', timeout=8000); pg.click('#brdgo'); pg.wait_for_selector('#ready #awstart', timeout=12000)
        if pg.locator('[data-rr="job"]').count(): errors.append(f'{name}: a real job can be changed in the Ready Room')
        pg.screenshot(path=f'{SHOTS}/{name}_82_boarded_ready.png'); pg.click('#awstart'); pg.wait_for_selector('#away #awgo', timeout=20000); pg.wait_for_timeout(1000); pg.evaluate("UI_DEBUG.awNow.st.speed = 0"); pg.click('#awgo'); idle = "() => document.querySelector('#awend') || (UI_DEBUG.awNow && !UI_DEBUG.awNow.st.busy)"; pg.wait_for_function(idle, timeout=30000)
        if not pg.locator('#awend').count():
            pg.click('[data-quit]'); pg.wait_for_selector('#awlater', timeout=5000); pg.click('#awlater'); pg.wait_for_selector('#brdback', timeout=8000); n = pg.evaluate('SIM.S.brd.now.cmds.length')
            if pg.evaluate('SIM.S.t') != t0: errors.append(f'{name}: time moved while a fight was waiting')
            pg.click('#brdback'); pg.wait_for_selector('#brdgo', timeout=8000); pg.click('#brdgo'); pg.wait_for_selector('#away', timeout=12000); pg.wait_for_function(idle, timeout=30000)
            if pg.evaluate('UI_DEBUG.awNow.B.cmds.length') < n: errors.append(f'{name}: the fight did not pick up where it was')
            pg.click('[data-quit]'); pg.wait_for_selector('#awteamdo', timeout=5000); pg.click('#awteamdo')
        pg.wait_for_selector('#awend', timeout=20000); pg.screenshot(path=f'{SHOTS}/{name}_83_boarded_end.png')
        if pg.locator('.aweg.us .awwho').count() < 2 or not pg.locator('.aweg.cost li').count() or 'undefined' in pg.inner_text('.awend'): errors.append(f'{name}: the last page of a fight is missing something: ' + pg.inner_text('.awend')[:200])
        pg.click('#awclose'); pg.wait_for_timeout(800)
        if pg.evaluate("!!SIM.boarding.waiting() || !SIM.boarding.reports().length"): errors.append(f'{name}: the fight did not settle')
        pg.evaluate("() => { document.querySelectorAll('#sheetback').forEach(e => e.remove()); UI_DEBUG.sheet = null; SIM.S.cfg.switches.boarding = false; window.NO_COMMAND = true; }")
    except Exception as ex: errors.append(f'{name}: raiders aboard: {str(ex)[:300]}')

def rift_check(pg, name):   # v0.375: the thing at Landfall: fly out, scan it, and follow the relics
    try:
        pg.evaluate("() => { const S = SIM.S; window.RIFTWAS = [S.map.here, S.map.at, JSON.stringify(S.map.trip || null), S.econ.treasury, JSON.stringify(S.rift || null), JSON.stringify(S.contracts || [])]; S.map.trip = null; S.map.hop = null; S.map.here = 'landfall'; S.map.at = 'landfall_rift'; delete S.rift; UI_DEBUG.tab = 'missions'; UI_DEBUG.spaceSeg = 'map'; UI_DEBUG.sysSel = 'landfall'; UI_DEBUG.mapBr = null; UI_DEBUG.mapMode = 'system'; UI_DEBUG.renderAll(); }"); pg.wait_for_selector('#asleep [data-rift="scan"]', timeout=8000)
        pg.wait_for_timeout(1200); pg.screenshot(path=f'{SHOTS}/{name}_84_rift.png'); pg.click('#asleep [data-rift="scan"]'); pg.wait_for_timeout(300)
        if not pg.evaluate('!!(SIM.S.rift && SIM.S.rift.scan)'): errors.append(f'{name}: the scan of the Rift did not start')
        for k, sel in (('heard', '#riftcard [role="progressbar"]'), ('r1', '#riftcard [data-rift="buy"], #riftcard [data-rift="map"]'), ('r2', '#riftcard .riftrow li.now'), ('plans', '#riftcard .riftrow li.got:nth-child(3)')):
            pg.evaluate("k => { SIM.rift.jump(k); const o = SIM.rift.spot(1); if (k === 'r1') SIM.S.map.here = o.sys; UI_DEBUG.spaceSeg = 'missions'; UI_DEBUG.renderAll(); }", k); pg.wait_for_selector(sel, timeout=8000)
            if k == 'r1':
                pg.screenshot(path=f'{SHOTS}/{name}_85_relics.png'); go = pg.locator('#riftcard [data-riftgo]')
                if go.count(): go.first.click(); pg.wait_for_selector('[data-mt^="relic_"][aria-checked="true"]', timeout=8000)
                pg.evaluate("() => { SIM.S.econ.treasury = 99999; UI_DEBUG.renderAll(); }"); pg.click('#riftcard [data-rift="buy"]'); pg.wait_for_timeout(300)
                if pg.evaluate('SIM.S.rift.at') != 'read': errors.append(f'{name}: the circuitry could not be bought')
        pg.evaluate("() => { SIM.rift.jump('built'); const S = SIM.S; S.res.fuel = Math.max(S.res.fuel, 60); S.missions = S.missions.filter(m => m.done); S.map.here = 'landfall'; S.map.at = 'landfall_rift'; UI_DEBUG.renderAll(); }"); pg.wait_for_selector('#riftcard [data-rift="wake"]', timeout=8000)
        for act, at in (('wake', 7.4),):   # v0.376: waking it, and the jump
            pg.click(f'#riftcard [data-rift="{act}"]'); pg.wait_for_selector('#riftjump canvas', timeout=12000); t0 = pg.evaluate('SIM.S.t'); pg.evaluate(f'RIFTJUMP.live.at({at})'); pg.wait_for_timeout(1200); pg.screenshot(path=f'{SHOTS}/{name}_86_{act}.png')
            if not pg.evaluate("document.querySelector('.rjt').textContent.length > 5"): errors.append(f'{name}: the {act} scene has no words')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
            if pg.locator('#riftjump').count() or pg.evaluate(f'SIM.S.t - {t0}') > 60: errors.append(f'{name}: the {act} scene did not close cleanly')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        if pg.evaluate("/undefined|NaN|\\{\\w+\\}/.test(document.querySelector('#riftcard').textContent)"): errors.append(f'{name}: a hole in the Rift card')
        run_check(pg, name); shal_check(pg, name)
        pg.evaluate("() => { const S = SIM.S, w = window.RIFTWAS; S.map.here = w[0]; S.map.at = w[1]; S.map.trip = JSON.parse(w[2]); S.econ.treasury = w[3]; S.rift = JSON.parse(w[4]); if (!S.rift) delete S.rift; S.contracts = JSON.parse(w[5]); UI_DEBUG.mission = null; UI_DEBUG.sysSel = null; UI_DEBUG.mapMode = null; UI_DEBUG.renderAll(); }")
    except Exception as ex: errors.append(f'{name}: the Rift: {str(ex)[:300]}')

def run_check(pg, name):   # v0.391: pocket 1 for real: the four places on the card, going in, the hunt with our own ship, alongside, the Ready Room, the Keepers, and home with the log
    def scene(tag, at):
        pg.wait_for_selector('#riftjump canvas', timeout=15000); pg.evaluate(f'RIFTJUMP.live.at({at})'); pg.wait_for_timeout(900); pg.screenshot(path=f'{SHOTS}/{name}_98_{tag}.png')
        if not pg.evaluate("document.querySelector('.rjt').textContent.length > 5"): errors.append(f'{name}: the {tag} film has no words')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    keep = pg.evaluate("() => { window.NO_COMMAND = false; const S = SIM.S; window.RUNWAS = JSON.stringify([S.rooms.map(r => r.cond), S.res, S.mag || null, S.order.map(i => [S.people[i].health, S.people[i].injured, S.people[i].state, S.people[i].duty]), S.battles || null, S.brd || null, S.shal || null]); SIM.riftRun.jump('p1'); SIM.boarding.setLevel('cozy'); S.cfg.switches.boarding = true; S.brd = null; let n = SIM.boarding.fit().length; for (const i of S.order) { const p = S.people[i]; if (n >= 7) break; if (p.state === 'asleep' || p.injured) { p.state = 'active'; p.injured = false; p.health = 90; p.duty = null; n = SIM.boarding.fit().length; } } UI_DEBUG.tab = 'missions'; UI_DEBUG.spaceSeg = 'missions'; UI_DEBUG.renderAll(); return SIM.riftRun.enterWhy(); }")
    if keep: errors.append(f'{name}: the first pocket will not open: {keep}'); return
    pg.wait_for_selector('#riftcard .riftrow.four li.now', timeout=8000); pg.evaluate("document.querySelector('#riftcard').scrollIntoView()"); pg.wait_for_timeout(300); pg.screenshot(path=f'{SHOTS}/{name}_98_four.png'); no_overflow(pg, name, 'the four places'); t0 = pg.evaluate('SIM.S.t'); pg.click('#riftcard [data-rift="go"]'); scene('enter', 6)
    ready = "!!UI_DEBUG.huntNow && UI_DEBUG.huntNow.B.waiting === 'gale' && !!document.querySelector('#battle [data-bo]')"; pg.wait_for_selector('#battle .bcanvas', timeout=15000); pg.evaluate("document.querySelector('#battle').dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }))"); pg.wait_for_function(ready, timeout=40000); pg.evaluate("document.querySelector('#battle [data-bspd=\"0\"]')?.click()")
    pg.evaluate("(() => { const H = UI_DEBUG.huntNow, x = H.B.x; x.hp = 1; x.last = true; const n = H.B.ships.find(s => s.id === x.need); HUNT.bot(H.B); H.pump(); })()"); pg.wait_for_selector('#battle .bsum [data-hn="on"]', timeout=40000); pg.wait_for_timeout(700); pg.screenshot(path=f'{SHOTS}/{name}_98_hunted.png'); pg.click('#battle [data-hn="on"]'); scene('dock', 5.5)
    pg.wait_for_selector('#brdgo', timeout=10000); pg.screenshot(path=f'{SHOTS}/{name}_98_ask.png'); pg.click('#brdgo'); pg.wait_for_selector('#ready #awstart', timeout=15000); pg.wait_for_timeout(900); pg.screenshot(path=f'{SHOTS}/{name}_98_ready.png'); pg.click('#awstart'); pg.wait_for_selector('#away #awgo', timeout=20000); pg.wait_for_timeout(900)
    if not pg.evaluate("UI_DEBUG.awNow.B.units.some(u => u.keeper) && !!UI_DEBUG.awNow.B.goal.lock"): errors.append(f'{name}: aboard the long wreck there are no Keepers, or the heart is open already')
    pg.evaluate("UI_DEBUG.awNow.st.speed = 0"); pg.click('#awgo'); pg.wait_for_function("document.querySelector('#awend') || !UI_DEBUG.awNow.st.busy", timeout=40000)
    pg.evaluate("(() => { const B = UI_DEBUG.awNow.B; for (const u of B.units) if (u.keeper && !u.out) { u.hp = 1; u.apart = true; u.out = 'down'; } })()"); pg.click('[data-quit]'); pg.wait_for_selector('#awteamdo', timeout=8000); pg.click('#awteamdo'); pg.wait_for_selector('#awend', timeout=60000); pg.wait_for_timeout(500); pg.screenshot(path=f'{SHOTS}/{name}_98_end.png'); won = pg.evaluate('SIM.S.rift.go.clear')
    if won != 1: errors.append(f'{name}: the pocket did not go quiet: {pg.inner_text("#awend")}')
    pg.click('#awclose'); scene('out', 8.5); pg.wait_for_selector('#rlok', timeout=10000); pg.screenshot(path=f'{SHOTS}/{name}_98_log.png'); pg.click('#rlcard'); pg.wait_for_selector('#riftcard .riftrow.four li.got', timeout=8000); pg.wait_for_timeout(300); pg.screenshot(path=f'{SHOTS}/{name}_98_after.png')
    if pg.evaluate("/undefined|NaN|\\{\\w+\\}/.test(document.querySelector('#riftcard').textContent)"): errors.append(f'{name}: a hole in the four places')
    if pg.evaluate('SIM.S.t') - t0 > 60: errors.append(f'{name}: time passed inside the Rift')
    pg.evaluate("() => { SIM.riftRun.jump('p1k'); SIM.S.rift.go.show = 'back'; UI_DEBUG.renderAll(); }"); scene('back', 3.5); pg.wait_for_timeout(300)
    pg.evaluate("() => { window.NO_COMMAND = true; const S = SIM.S, w = JSON.parse(window.RUNWAS); S.rooms.forEach((r, i) => { r.cond = w[0][i]; }); S.res = w[1]; if (w[2]) S.mag = w[2]; S.order.forEach((id, i) => { if (!w[3][i]) return; [S.people[id].health, S.people[id].injured, S.people[id].state, S.people[id].duty] = w[3][i]; }); S.battles = w[4]; S.brd = w[5]; if (w[6]) S.shal = w[6]; else delete S.shal; SIM.rift.jump('open'); UI_DEBUG.renderAll(); }")

def shal_check(pg, name):   # v0.377: over the barrier, the choice there, and the places on the far side
    pg.evaluate("() => { const S = SIM.S; S.shal = undefined; S.map.at = 'landfall_0'; for (const k in S.res) S.res[k] = Math.max(S.res[k], k === 'air' ? 100 : 700); S.fleet.forEach(c => { if (c.status === 'away') c.status = 'docked'; }); if (SIM.recallLeave) SIM.recallLeave(); UI_DEBUG.sysSel = 'out1'; UI_DEBUG.mapMode = 'cluster'; UI_DEBUG.spaceSeg = 'map'; UI_DEBUG.renderAll(); }"); pg.wait_for_selector('#setcourse', timeout=8000); pg.wait_for_timeout(900); no_overflow(pg, name, 'the far stars'); pg.screenshot(path=f'{SHOTS}/{name}_87_shallows_map.png')
    if pg.locator('[data-sysl^="out"]').count() != 5: errors.append(f'{name}: the five far stars are not in the list')
    pg.click('#setcourse'); pg.wait_for_timeout(300)
    if not pg.evaluate("!!(SIM.S.map.trip && SIM.S.map.trip.cross)"): return errors.append(f'{name}: no course over the barrier: ' + pg.evaluate("SIM.canTravel('out1')"))
    pg.evaluate("() => { SIM.shallows.jump('edge'); SIM.advance(20); UI_DEBUG.crossSeen = null; UI_DEBUG.spaceSeg = 'missions'; UI_DEBUG.renderAll(); }"); pg.wait_for_selector('#crossbody [data-shal="push"]', timeout=12000)   # the window opens a moment after the page, over the same button
    pg.screenshot(path=f'{SHOTS}/{name}_88_barrier.png')
    pg.locator('#crossbody [data-shal="push"]').first.click(); pg.wait_for_selector('#riftjump canvas', timeout=12000); pg.evaluate('RIFTJUMP.live.at(4.6)'); pg.wait_for_timeout(1200); pg.screenshot(path=f'{SHOTS}/{name}_89_crossing.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    pg.evaluate("() => { const w = SIM.S.map.trip.cross; w.done = false; w.ev = 'lost'; SIM.S.map.trip.held = 'cross'; document.querySelectorAll('#sheetback').forEach(e => e.remove()); UI_DEBUG.sheet = null; UI_DEBUG.crossSeen = null; UI_DEBUG.renderAll(); }"); pg.wait_for_selector('#crossbody [data-shal="pick:search"]', timeout=12000); pg.locator('#crossbody [data-shal="pick:search"]').first.click(); pg.wait_for_timeout(300)
    if pg.evaluate("!!SIM.shallows.waiting()"): errors.append(f'{name}: the choice at the barrier did nothing')
    pg.evaluate("() => { SIM.shallows.jump('folk'); SIM.shallows.jump('mats'); UI_DEBUG.sysSel = null; UI_DEBUG.spaceSeg = 'map'; UI_DEBUG.mapMode = 'follow'; UI_DEBUG.renderAll(); }"); pg.wait_for_selector('#shalplace [data-shal="folk"]', timeout=8000); pg.click('#shalplace [data-shal="folk"]'); pg.click('#folkgo'); pg.wait_for_selector('#folkbody [data-shal^="give:"]', timeout=8000); no_overflow(pg, name, 'Holdfast'); pg.screenshot(path=f'{SHOTS}/{name}_90_holdfast.png'); t0 = pg.evaluate('SIM.shallows.trust()'); pg.click('#folkbody [data-shal="give:food"]')
    if pg.evaluate('SIM.shallows.trust()') <= t0: errors.append(f'{name}: selling food at Holdfast did nothing')
    pg.evaluate("() => { document.querySelectorAll('#sheetback').forEach(e => e.remove()); UI_DEBUG.sheet = null; SIM.teleport('out1'); UI_DEBUG.spaceSeg = 'missions'; UI_DEBUG.renderAll(); }"); pg.wait_for_selector('#shalcard', timeout=8000); no_overflow(pg, name, 'the Shallows'); pg.screenshot(path=f'{SHOTS}/{name}_91_shallows.png')
    if pg.locator('[data-mt="ring_dive"]').count() < 1: errors.append(f'{name}: the Ship Ring has no mission')
    if pg.evaluate("/undefined|NaN|\\{\\w+\\}/.test(document.querySelector('main').textContent)"): errors.append(f'{name}: a hole in the Shallows screens')
    pg.evaluate("() => { delete SIM.S.shal; SIM.S.map.visited = SIM.S.map.visited.filter(x => !/^out/.test(x)); UI_DEBUG.mapMode = null; UI_DEBUG.sysSel = null; }")

def pocket_open(pg, name, pid, picks, steps=4):   # v0.385: open a Rift pocket from the prototypes list, set it up, start it and play some of it
    pg.evaluate("UI_DEBUG.openProtos()"); pg.click(f'[data-pocket="{pid}"]'); pg.wait_for_selector('#pkset #pkgo', timeout=8000); no_overflow(pg, name, pid + ' setup')
    for p in picks: pg.click(f'#pkset [data-pks="{p}"]')
    pg.screenshot(path=f'{SHOTS}/{name}_95_{pid}_setup.png'); pg.evaluate("UI_DEBUG.pocketSeed = 4242"); pg.click('#pkgo')
def pocket_away(pg, name, pid, picks, steps=4):
    pocket_open(pg, name, pid, picks); pg.wait_for_selector('#away .awstage canvas', timeout=15000); pg.wait_for_timeout(1500); pg.screenshot(path=f'{SHOTS}/{name}_95_{pid}_place.png'); pg.click('#awgo')
    idle = "AWAYVIEW.now.idle() && ((AWAYVIEW.now.B.phase === 'us') || !!AWAYVIEW.now.B.over)"; pg.evaluate("(() => { const s = AWAYVIEW.now.st; s.pause = false; s.speed = 0; })()"); pg.wait_for_function(idle, timeout=60000)
    for _ in range(steps):
        if pg.evaluate("!!AWAYVIEW.now.B.over"): break
        pg.evaluate("(() => { const A = AWAYVIEW.now, u = AWAY.cue(A.B); if (u) { A.st.sel = u.id; A.draw(); const b = document.querySelector('#awauto'); if (b) b.click(); } })()"); pg.wait_for_function(idle, timeout=60000)
    pg.wait_for_timeout(700); pg.screenshot(path=f'{SHOTS}/{name}_95_{pid}_play.png')
    if pg.evaluate("/undefined|NaN|\\{\\w+\\}/.test(document.querySelector('#away').textContent)"): errors.append(f'{name}: a hole in the {pid} screen')
    if pg.evaluate("document.querySelector('#away').scrollWidth > innerWidth + 1"): errors.append(f'{name}: {pid} is wider than the screen')
def pocket_end(pg, name, pid):
    pg.evaluate("(() => { const L = AWAYVIEW.now; if (!L.B.over) { if (L.B.phase === 'place') AWAY.begin(L.B); AWAY.bot(L.B); L.after(); } })()"); pg.wait_for_selector('#awend', timeout=40000); pg.wait_for_timeout(500); pg.screenshot(path=f'{SHOTS}/{name}_95_{pid}_end.png')
    if pg.evaluate("/undefined|NaN|raider/i.test(document.querySelector('#away .awend').textContent)"): errors.append(f'{name}: {pid} ends with the wrong words')
    pg.click('#awclose'); pg.wait_for_timeout(400)
    if pg.locator('#away').count(): errors.append(f'{name}: {pid} did not close')
def fold_check(pg, name):   # v0.385: the Fold: mirrored ship, doubles, three things to put back, then the Bridge. The save must not change
    try:
        before = pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res])"); pocket_away(pg, name, 'fold', ['level:standard', 'level:cozy', 'where:sample'])
        q = pg.evaluate("(() => { const B = AWAYVIEW.now.B; return { d: B.units.filter(u => u.of).length, us: B.units.filter(u => u.side === 'us').length, s: B.x.S.length, lock: !!B.goal.lock, txt: document.querySelector('#awgoal').textContent, lab: document.querySelector('#awlabels').textContent }; })()")
        if q['d'] != q['us'] or q['s'] != 3: errors.append(f'{name}: the Fold is set up wrong: {q}')
        if 'Power' not in q['txt'] + q['lab']: errors.append(f'{name}: the Fold does not say what to put back')
        pg.evaluate("(() => { const L = AWAYVIEW.now, B = L.B, d = B.units.find(u => u.of && !u.out); if (d) { const n = [...document.querySelectorAll('[data-foe]')].find(b => b.dataset.foe === d.id); L.st.card = d.id; L.draw(); } })()"); pg.wait_for_timeout(300); pg.screenshot(path=f'{SHOTS}/{name}_95_fold_card.png')
        pocket_end(pg, name, 'fold')
        own = pg.evaluate("(() => { UI_DEBUG.openProtos(); document.querySelector('[data-pocket=fold]').click(); const b = document.querySelector('#pkset [data-pks^=\"where:d\"]'); return b ? b.dataset.pks : ''; })()")
        if own: pg.click(f'#pkset [data-pks="{own}"]'); pg.click('#pkgo'); pg.wait_for_selector('#away .awstage canvas', timeout=15000); pg.wait_for_timeout(1200); pg.screenshot(path=f'{SHOTS}/{name}_95_fold_own.png'); pocket_end(pg, name, 'fold')
        if pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res])") != before: errors.append(f'{name}: the Fold changed the save')
    except Exception as e: errors.append(f'{name}: the Fold: {str(e)[:300]}')

def threshold_check(pg, name):   # v0.386: the Threshold: move, shoot, listen, tune, end a round, win and lose. The save must not change
    try:
        before = pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res])"); pocket_open(pg, name, 'threshold', ['level:standard', 'soft:on', 'soft:off']); pg.wait_for_selector('#thresh .chstage canvas', timeout=15000); pg.wait_for_timeout(1800); idle = "!THRESHOLDVIEW.live.st.busy"
        if not pg.evaluate("!!THRESHOLDVIEW.live.V"): errors.append(f'{name}: the Threshold has no 3D view')
        pg.screenshot(path=f'{SHOTS}/{name}_96_threshold.png'); pg.click('#thresh [data-th="listen"]'); pg.wait_for_function(idle); pg.locator('#thresh [data-th^="shoot:"]:not([aria-disabled])').first.click(); pg.wait_for_function(idle, timeout=8000); pg.locator('#thresh [data-th^="go:e"]:not([aria-disabled])').first.click(); pg.wait_for_function(idle, timeout=8000)
        q = pg.evaluate("(() => { const B = THRESHOLDVIEW.live.B; return [B.stats.shots, B.moves, B.known.length]; })()")
        if q[0] != 1 or q[1] != 3 or q[2] < 2: errors.append(f'{name}: moves at the Threshold did not go through: {q}')
        pg.click('#thresh [data-th="back"]'); pg.click('#thresh [data-th="sug"]'); pg.wait_for_timeout(200)
        if 'Suggestion' not in pg.inner_text('#thresh .chsay'): errors.append(f'{name}: no suggestion at the Threshold')
        pg.click('#thresh [data-th="end"]')
        if pg.locator('#thresh .chleave').count(): pg.click('#thresh [data-chq="yes"]')
        pg.wait_for_function("THRESHOLDVIEW.live.B.round === 2 && " + idle, timeout=30000); pg.wait_for_timeout(700); pg.screenshot(path=f'{SHOTS}/{name}_96_threshold_round2.png')
        if pg.evaluate("/undefined|NaN|\\{\\w+\\}/.test(document.querySelector('#thresh').textContent)"): errors.append(f'{name}: a hole in the Threshold screen')
        if pg.evaluate("document.querySelector('#thresh').scrollWidth > innerWidth + 1"): errors.append(f'{name}: the Threshold is wider than the screen')
        for how in ('won', 'lost'):
            pg.evaluate("how => { const L = THRESHOLDVIEW.live, B = L.B, W = THRESHOLD, u = B.team[0]; if (how === 'won') { B.v = B.goal.slice(); const e = B.v.findIndex(n => n > 1); B.v[e]--; B.set = {}; u.hp = 3; u.act = 1; for (const q of B.team) if (q !== u && W.dist(B, q.at, B.em[e]) <= 1) q.at = W.at(B, 7, 6); u.at = B.em[e] + B.D.w; L.st.sel = u.id; L.act({ k: 'up', u: u.id }); } else { B.anchor = 1; B.team.forEach(q => q.brace = false); L.act({ k: 'end' }); } }", how); pg.wait_for_selector('#thresh .chend [data-chq="again"]', timeout=25000); pg.screenshot(path=f'{SHOTS}/{name}_96_threshold_{how}.png')
            if pg.evaluate("THRESHOLDVIEW.live.B.done") != how: errors.append(f'{name}: the Threshold should be {how}')
            if how == 'won': pg.click('#thresh .chend [data-chq="again"]'); pg.wait_for_selector('#thresh .chstage canvas', timeout=12000); pg.wait_for_timeout(600)
        pg.locator('#thresh .chend [data-chq=""]').click(); pg.wait_for_timeout(400)
        if pg.locator('#thresh').count(): errors.append(f'{name}: the Threshold did not close')
        if pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res])") != before: errors.append(f'{name}: the Threshold changed the save')
    except Exception as e: errors.append(f'{name}: the Threshold: {str(e)[:300]}')

def pair_check(pg, name):   # v0.390: Steady aim as an on/off button beside Shoot: the chances rise, nothing is spent until the shot, and then both are
    ok = pg.evaluate("(() => { const L = AWAYVIEW.now, B = L.B, W = AWAY, u = B.units.find(x => x.side === 'us' && W.isUp(x) && !x.done && !x.turn && !x.grip && !x.carry && !W.openWhy(B, x)); if (!u) return 'nobody free'; const f = B.units.find(v => v.side === 'them' && !v.out), n = W.near(B, u.at, 5).filter(i => !W.who(B, i) && W.line(B, u.at, i) && W.dist(B, u.at, i) > 2); if (!n.length) return 'no room'; f.at = n[0]; u.small = 1; u.steady = false; if (L.V) L.V.settle(true); L.st.pick = null; L.st.sel = u.id; L.draw(); window.PAIR = { u: u.id, f: f.id }; return ''; })()")
    if ok: print('   pair:', name, ok); return
    pg.evaluate("document.querySelector('#awpanels [data-aw=shoot]').click()"); pg.wait_for_selector('button[data-awsm]', timeout=5000); num = "(() => +/(\\d+)%/.exec(document.querySelector('[data-pu=\"' + PAIR.f + '\"]').textContent)[1])()"; a = pg.evaluate(num); h0 = pg.evaluate("document.querySelector('#awpanels').offsetHeight"); pg.wait_for_timeout(500); pg.screenshot(path=f'{SHOTS}/{name}_95_pair_off.png')
    if not pg.evaluate("(() => { const b = document.querySelector('button[data-awsm]').getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!(e && e.closest('[data-awsm]')); })()"): errors.append(f'{name}: the Steady aim button is out of sight')
    pg.click('button[data-awsm]'); pg.wait_for_timeout(200); b = pg.evaluate(num); pg.screenshot(path=f'{SHOTS}/{name}_95_pair_on.png')
    if b <= a and a < 95: errors.append(f'{name}: Steady aim does not raise the chance shown: {a} to {b}')
    if pg.evaluate("document.querySelector('#awpanels').offsetHeight") > h0 + 4: errors.append(f'{name}: the panel grows when Steady aim is on')
    if pg.evaluate("AWAYVIEW.now.B.units.find(x => x.id === PAIR.u).small") != 1: errors.append(f'{name}: the small move was spent before the shot')
    if not pg.evaluate("[...document.querySelectorAll('[data-awx]')].filter(n => n.offsetParent).every(n => n.classList.contains('awcancel'))"): errors.append(f'{name}: a Cancel is not red')
    pg.evaluate("document.querySelector('[data-pu=\"' + PAIR.f + '\"]').click()"); pg.wait_for_function("!AWAYVIEW.now.st.busy", timeout=30000); q = pg.evaluate("(() => { const B = AWAYVIEW.now.B, c = B.cmds.slice(-2).map(x => x[0]), u = B.units.find(x => x.id === PAIR.u); return { c, small: u.small, over: !!B.over }; })()")
    if q['c'] != ['aim', 'shoot'] or q['small'] != 0: errors.append(f'{name}: Steady aim and the shot did not go in together: {q}')
def wreck_check(pg, name):   # v0.388: aboard the wreck: Keepers on the board, a panel broken, somebody close, the cards, the darker lights, and the ending
    try:
        before = pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res])"); pocket_away(pg, name, 'wreck', ['level:standard', 'level:cozy', 'dark:on', 'dark:off'], 5)
        q = pg.evaluate("(() => { const B = AWAYVIEW.now.B; return { k: B.units.filter(u => u.keeper).length, imgs: document.querySelectorAll('#awrow img, #awrow svg').length, t: document.querySelector('#awgoal').textContent }; })()")
        if 'eactor' not in q['t'] and not pg.evaluate('!!AWAYVIEW.now.B.x.lit'): errors.append(f'{name}: the wreck does not say the reactor comes first')
        pair_check(pg, name)
        if q['k'] < 3 or 'log' not in q['t'].lower() and 'heart' not in q['t'].lower(): errors.append(f'{name}: the wreck is set up wrong: {q}')
        pg.evaluate("(() => { const L = AWAYVIEW.now, B = L.B, d = B.units.find(u => u.keeper === 'hauler'); L.st.card = d.id; L.draw(); if (L.V) L.V.seat(d.at, 13); })()"); pg.wait_for_timeout(1500); pg.screenshot(path=f'{SHOTS}/{name}_95_wreck_keeper.png'); pocket_end(pg, name, 'wreck')
        pocket_open(pg, name, 'wreck', ['dark:on']); pg.wait_for_selector('#away .awstage canvas', timeout=15000); pg.wait_for_timeout(1500); pg.evaluate("(() => { const L = AWAYVIEW.now, d = L.B.units.find(u => u.keeper); if (L.V) L.V.seat(d.at, 15); })()"); pg.wait_for_timeout(1500); pg.screenshot(path=f'{SHOTS}/{name}_95_wreck_dark.png')
        if name == 'desktop' and not pg.evaluate("(() => { const L = AWAYVIEW.now; return L.B.units.some(u => u.keeper && L.V.hidden(u)); })()"): errors.append(f'{name}: with the lights darker the Keepers are still in plain sight')
        pocket_end(pg, name, 'wreck')
        if pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res])") != before: errors.append(f'{name}: the wreck changed the save')
    except Exception as e: errors.append(f'{name}: the wreck: {str(e)[:300]}')
def hunt_check(pg, name):   # v0.387: the Graveyard hunt: eleven wrecks, one of them awake, an order at it, one thrown, and the ending. The save must not change
    try:
        before = pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res, SIM.S.ammo || null])"); pocket_open(pg, name, 'hunt', ['level:standard', 'level:cozy']); pg.wait_for_selector('#battle .bcanvas', timeout=15000); ready = "UI_DEBUG.huntNow.B.waiting === 'gale' && !!document.querySelector('#battle [data-bo]')"
        pg.evaluate("document.querySelector('#battle').dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }))"); pg.wait_for_function(ready, timeout=30000); pg.wait_for_timeout(1500); pg.screenshot(path=f'{SHOTS}/{name}_97_hunt.png'); q = pg.evaluate("(() => { const B = UI_DEBUG.huntNow.B; return { w: B.ships.filter(s => s.hulk).length, tags: [...document.querySelectorAll('#blabels .hntag')].length, box: (document.querySelector('#bhunt') || {}).textContent || '' }; })()")
        if q['w'] != 11 or q['tags'] < 3 or 'Passenger' not in q['box']: errors.append(f'{name}: the hunt is set up wrong: {q}')
        pg.evaluate("(() => { const b = document.querySelector('#battle [data-bspd=\"0\"]'); if (b) b.click(); document.querySelector('#battle [data-bo=\"point_guns\"]').click(); })()"); pg.wait_for_timeout(200); first = pg.inner_text('#battle [data-bt] >> nth=0')
        if 'in here' not in first: errors.append(f'{name}: the first target offered is not the one it is in: {first}')
        pg.evaluate("document.querySelector('#battle [data-bt]').click()"); pg.wait_for_timeout(200); pg.evaluate("(() => { const b = document.querySelector('#battle #bconfirm'); if (b && !b.disabled) b.click(); })()"); pg.wait_for_function("UI_DEBUG.huntNow.B.round >= 1 && " + ready, timeout=30000); pg.wait_for_timeout(600); pg.screenshot(path=f'{SHOTS}/{name}_97_hunt_play.png')
        pg.evaluate("(() => { const H = UI_DEBUG.huntNow, B = H.B, x = B.x, g = B.ships.find(s => s.id === 'gale'), e = B.ships.filter(s => s.hulk && !s.down && ![x.host, x.need, x.nextAt, x.second].includes(s.id)); x.cast = { id: e[0].id, berth: g.berth }; H.redraw(); })()"); pg.wait_for_timeout(900); pg.screenshot(path=f'{SHOTS}/{name}_97_hunt_shake.png')
        if 'thrown' not in pg.inner_text('#bhunt'): errors.append(f'{name}: the hunt does not warn about a throw')
        pg.evaluate("(() => { const b = document.querySelector('#battle [data-bspd=\"1\"]'); if (b) b.click(); const H = UI_DEBUG.huntNow, B = H.B; BATTLE.X.hunt.act(B, B.ships.find(s => s.id === B.x.host)); H.pump(); })()"); pg.wait_for_timeout(1100); pg.screenshot(path=f'{SHOTS}/{name}_97_hunt_throw.png'); pg.evaluate("document.querySelector('#battle [data-bspd=\"0\"]')?.click()"); pg.wait_for_function(ready, timeout=30000)
        if pg.evaluate("/undefined|NaN|\\{\\w+\\}/.test(document.querySelector('#battle').textContent)"): errors.append(f'{name}: a hole in the hunt')
        if pg.evaluate("document.querySelector('#battle').scrollWidth > innerWidth + 1"): errors.append(f'{name}: the hunt is wider than the screen')
        pg.evaluate("(() => { const H = UI_DEBUG.huntNow; HUNT.bot(H.B); H.pump(); })()"); pg.wait_for_selector('#battle .bsum [data-hn="again"]', timeout=40000); pg.wait_for_timeout(900); pg.screenshot(path=f'{SHOTS}/{name}_97_hunt_end.png'); pg.click('#battle [data-hn=""]'); pg.wait_for_timeout(500)
        if pg.locator('#battle').count(): errors.append(f'{name}: the hunt did not close')
        if pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res, SIM.S.ammo || null])") != before: errors.append(f'{name}: the hunt changed the save')
    except Exception as e: errors.append(f'{name}: the hunt: {str(e)[:300]}')

def choir_check(pg, name):   # v0.378: the Choir prototype: pick, move, listen, win and leave; the save must not change
    try:
        before = pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res])"); pg.evaluate("UI_DEBUG.openProtos()"); pg.click('#prch'); pg.wait_for_selector('#chset [data-chl="hard"]', timeout=8000); no_overflow(pg, name, 'Choir setup'); pg.evaluate("UI_DEBUG.choirSeed = 77"); pg.click('#chgo'); pg.wait_for_selector('#choir .chstage canvas', timeout=12000); pg.wait_for_timeout(1500); pg.evaluate("CHOIRVIEW.live.skip()"); pg.wait_for_timeout(400)
        if not pg.evaluate("!!CHOIRVIEW.live.V"): errors.append(f'{name}: the Choir has no 3D view')
        n0 = pg.evaluate("CHOIRVIEW.live.B.known.length"); pg.click('#choir [data-ch="p2"]'); pg.locator('#choir [data-ch="up"]:not([aria-disabled]), #choir [data-ch="down"]:not([aria-disabled])').first.click(); pg.click('#choir [data-ch="listen"]'); pg.click('#choir [data-ch="track"]'); pg.wait_for_timeout(900)
        if pg.evaluate("CHOIRVIEW.live.B.known.length") <= n0 or pg.evaluate("CHOIRVIEW.live.B.turn") != 1: errors.append(f'{name}: a turn in the Choir did not go through')
        pg.screenshot(path=f'{SHOTS}/{name}_92_choir.png')
        if pg.evaluate("document.querySelector('#choir').scrollWidth > innerWidth + 1"): errors.append(f'{name}: the Choir is wider than the screen')
        for _ in range(3): pg.click('#choir [data-ch="end"]')
        pg.wait_for_timeout(1200); pg.screenshot(path=f'{SHOTS}/{name}_93_choir_awake.png')
        if pg.evaluate("/undefined|NaN|\\{\\w+\\}/.test(document.querySelector('#choir').textContent)"): errors.append(f'{name}: a hole in the Choir screen')
        pg.evaluate("(() => { const L = CHOIRVIEW.live, B = L.B; B.v = B.goal.slice(); const a = B.v.findIndex(n => n > 1); B.v[a]--; B.voice = 1; L.st.sel = a; L.draw(); })()"); pg.click('#choir [data-ch="up"]'); pg.wait_for_timeout(300); pg.evaluate("CHOIRVIEW.live.skip()"); pg.wait_for_selector('.chend [data-chq="again"]', timeout=9000); pg.screenshot(path=f'{SHOTS}/{name}_94_choir_won.png'); pg.locator('.chend [data-chq=""]').click(); pg.wait_for_timeout(400)
        if pg.locator('#choir').count(): errors.append(f'{name}: the Choir did not close')
        # v0.380: the picker, hearing them one by one, zoom, a note that can't be right, and both short films, each skipped partway
        pg.evaluate("UI_DEBUG.openProtos()"); pg.click('#prch'); pg.wait_for_selector('#chset [data-chl="standard"]', timeout=8000); pg.click('#chset [data-chl="standard"]')
        if pg.evaluate("(() => { const a = getComputedStyle(document.querySelector('#chset [data-chl=\"standard\"]')).backgroundColor, b = getComputedStyle(document.querySelector('#chset [data-chl=\"hard\"]')).backgroundColor; return a === b; })()"): errors.append(f'{name}: the picked level does not look picked')
        if pg.evaluate("SIM.S.order.filter(i => { const p = SIM.S.people[i]; return p.state === 'active' && !p.robot && SIM.ageOf(p) >= 18; }).length") >= 2 and not pg.locator('#chset .pktab').count(): errors.append(f'{name}: the Choir does not use the people picker')
        pg.evaluate("UI_DEBUG.settings.calm = false"); pg.click('#chgo'); pg.wait_for_selector('#choir .chstage canvas', timeout=12000); pg.evaluate("CHOIRVIEW.live.skip()"); pg.wait_for_timeout(200)
        pg.evaluate("(() => { const L = CHOIRVIEW.live; if (!L.st.track) L.st.track = true; L.B.known.push({ k: 'is', a: 0, n: L.B.v[0] === 1 ? 2 : 1 }); L.draw(); })()")
        if 'can’t be right' not in pg.inner_text('#choir .chpil button >> nth=0'): errors.append(f'{name}: a note that cannot be right is not marked')
        pg.evaluate("(() => { const L = CHOIRVIEW.live; L.B.known.pop(); L.draw(); document.querySelector('#choir [data-ch=\"hear\"]').click(); })()")
        if not pg.locator('#choir .chpil .sing').count() or '♪' not in pg.inner_text('#choir .chsay'): errors.append(f'{name}: Hear all six does not show which one is singing')
        pg.evaluate("document.querySelector('#choir [data-ch=\"zin\"]').click()")
        for how in ('won', 'lost'):
            on = pg.evaluate("how => { const L = CHOIRVIEW.live, B = L.B; if (how === 'won') { B.v = B.goal.slice(); const a = B.v.findIndex(n => n > 1); B.v[a]--; B.voice = 1; L.act({ k: 'up', a }); } else { B.strain = 9.9; B.turn = B.team.length - 1; L.act({ k: 'end', a: 0 }); } return !!L.st.film; }", how)
            if not on: errors.append(f'{name}: no ending to the Choir when it is {how}')
            pg.evaluate("CHOIRVIEW.live.skip()"); pg.wait_for_selector('.chend [data-chq="again"]', timeout=9000)
            if how == 'won': pg.locator('.chend [data-chq="again"]').click(); pg.wait_for_selector('#choir .chpil button', timeout=12000); pg.wait_for_timeout(300)
        pg.locator('.chend [data-chq=""]').click(); pg.wait_for_timeout(300); pg.evaluate("UI_DEBUG.settings.calm = true")
        if pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res])") != before: errors.append(f'{name}: the Choir changed the save')
    except Exception as ex: errors.append(f'{name}: the Choir: {str(ex)[:300]}')

def away_check(pg, name):   # v0.351, second version v0.359: the away team prototype, start to finish at skip speed; the save must not change
    idle = "() => document.querySelector('#awend') || (UI_DEBUG.awNow && !UI_DEBUG.awNow.st.busy)"
    try:
        pg.evaluate("UI_DEBUG.openProtos()"); pg.wait_for_selector('#praw', timeout=8000); before = pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res, SIM.S.order.map(i => SIM.S.people[i].health)])"); pg.click('#praw'); pg.wait_for_selector('#awstart', timeout=8000)
        ready_check(pg, name); pg.click('[data-rr="job"]'); pg.click('[data-aws="foes:4"]'); pg.wait_for_timeout(200); pg.click('[data-rr="jobdone"]'); pg.click('#awstart'); pg.wait_for_selector('#away #awgo', timeout=12000); pg.wait_for_timeout(1200)
        if not pg.evaluate("!!(UI_DEBUG.awNow && UI_DEBUG.awNow.V)"): errors.append(f'{name}: the away team board has no 3D view')
        pg.screenshot(path=f'{SHOTS}/{name}_80_away_place.png')
        if not pg.evaluate("!!(UI_DEBUG.awNow.V && UI_DEBUG.awNow.V.moves)"): errors.append(f'{name}: nobody comes and goes in away fights (js/awaymoves.js)')
        if pg.evaluate("(() => { const A = UI_DEBUG.awNow, u = A.B.units.filter(u => u.side === 'us'); let told = 0; A.caption('Critical hit', 'x'); const on = !document.querySelector('#awshot').hidden && !document.querySelector('#awnow').hidden; document.querySelector('#awnow').click(); return on && document.querySelector('#awshot').hidden && A.st.hurry; })()") is not True: errors.append(f'{name}: an action shot has no words, or Show me now does not skip it')
        pg.evaluate("UI_DEBUG.awNow.st.hurry = false; UI_DEBUG.awNow.V.moves.calmDown(); UI_DEBUG.awNow.st.speed = 0"); pg.click('#awgo'); pg.wait_for_function(idle, timeout=20000)
        for _ in range(9):   # their places first, if they go first
            if pg.evaluate("UI_DEBUG.awNow.B.phase") != 'them': break
            pg.click('#awgo'); pg.wait_for_function(idle, timeout=20000)
        if pg.locator('.awtok').count() < 6: errors.append(f'{name}: the turn order is missing')
        free = pg.evaluate("(() => { const A = UI_DEBUG.awNow, u = AWAY.canGo(A.B).find(u => AWAY.spots(A.B, u).length); if (u) { A.st.sel = u.id; A.draw(); } return !!u; })()")   # someone can be boxed in by raiders: pick one who isn't
        if free:
            at = pg.evaluate("(() => { const A = UI_DEBUG.awNow; return A.B.units.find(u => u.id === A.st.sel).at; })()"); pg.click('[data-aw="move"]'); pg.wait_for_selector('.awopts [data-pc]', timeout=8000)
            if not pg.locator('#awpick.on').count(): errors.append(f'{name}: nothing says a place still has to be picked')
            pg.locator('.awopts [data-pc]').first.click(); pg.wait_for_function(idle, timeout=20000)
            if pg.evaluate("(() => { const A = UI_DEBUG.awNow, u = A.B.units.find(u => u.id === A.st.sel); return u.at; })()") == at: errors.append(f'{name}: moving did not move anyone')
            pg.evaluate("(async () => { const A = UI_DEBUG.awNow, P = A.V.play; window.letGo = 0; A.V.play = async (e, sp, hit) => { hit(); A.caption('The room blows out', ''); }; A.st.speed = 2; await A.replay([{ t: 'guard' }]); A.V.play = P; A.st.speed = 0; window.letGo = document.querySelector('#away').classList.contains('shooting') ? 2 : 1; })()"); pg.wait_for_function('() => window.letGo', timeout=20000)
            if pg.evaluate('window.letGo') != 1: errors.append(f'{name}: an action shot at the end of a turn never lets go')   # v0.381
            if pg.locator('#awback2').count():
                pg.click('#awback2'); pg.wait_for_timeout(200)
                if pg.evaluate("(() => { const A = UI_DEBUG.awNow; return A.B.units.find(u => u.id === A.st.sel).at; })()") != at: errors.append(f'{name}: take back did not put them back')
        pg.locator('.awtok.them').first.click(); pg.wait_for_selector('#awcard', timeout=5000); pg.screenshot(path=f'{SHOTS}/{name}_81_away_turn.png'); pg.click('[data-cardx]')
        if pg.locator('#awsug').count(): pg.click('#awsug'); pg.wait_for_selector('#awdo', timeout=5000); pg.click('#awdo'); pg.wait_for_function(idle, timeout=20000)
        for _ in range(170):
            if pg.locator('#awend').count(): break
            if pg.locator('#awauto').count() and pg.locator('#awauto').is_visible(): pg.click('#awauto')
            elif pg.evaluate("UI_DEBUG.awNow.B.phase") == 'them': pg.click('#awgo')
            else: pg.evaluate("(() => { const A = UI_DEBUG.awNow, u = AWAY.cue(A.B); if (u) { A.st.sel = u.id; A.draw(); const b = document.querySelector('#awauto'); if (b) b.click(); } })()")
            pg.wait_for_function(idle, timeout=30000)
        if not pg.locator('#awend').count(): errors.append(f'{name}: the away fight never ended')
        pg.screenshot(path=f'{SHOTS}/{name}_82_away_end.png'); pg.click('#awclose'); pg.wait_for_timeout(500)
        if pg.locator('#away').count(): errors.append(f'{name}: the away team screen did not close')
        if pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.res, SIM.S.order.map(i => SIM.S.people[i].health)])") != before: errors.append(f'{name}: the away team prototype changed the save')
    except Exception as e: errors.append(f'{name}: away teams broke: {str(e)[:300]}')
def seg_arcade(pg, name):
    pg.evaluate("UI_DEBUG.openScrapPit()"); pg.wait_for_timeout(300)   # v0.257: the Scrap Pit screen opens
    if 'Scrap Pit' not in pg.inner_text('.sheet'): errors.append(f'{name}: the Scrap Pit screen did not open')
    # v0.266: the Fleet orientation reel plays on the showcase ship and can be skipped
    try:
        pg.evaluate("setTimeout(() => UI_DEBUG.playReel(), 10)"); pg.wait_for_selector('#reel #rlskip', timeout=20000); pg.wait_for_timeout(2500)
        if not pg.evaluate("(document.querySelector('#reel .rlcap')||{}).textContent || (document.querySelector('#reel .rlcard')||{}).textContent"): errors.append(f'{name}: the reel shows nothing')
        pg.click('#rlskip'); pg.wait_for_timeout(800)
        if pg.locator('#reel').count(): errors.append(f'{name}: skipping the reel did not close it')
    except Exception as ex: errors.append(f'{name}: reel: {ex}')
    # v0.264: a Scrap Pit 2 duel, start to finish, with a minor move
    try:
        pg.evaluate("""(() => { const S = SIM.S; S.res.metals = 3000; S.res.parts = 3000; S.res.crystals = 50; let ok = !!S.rooms.find(r => r.type === 'robotics_bay'); for (let y = 0; y < 30 && !ok; y++) for (let x = 0; x < 40 && !ok; x++) if (!SIM.canBuild('robotics_bay', x, y)) { SIM.build('robotics_bay', x, y); ok = true; }
          S.rooms.forEach(r => { r.built = true; r.progress = 1; r.cond = 100; }); SIM.relink(); const rb = S.rooms.find(r => r.type === 'robotics_bay'); if (rb && !SIM.isLinked(rb)) { for (let x = 0; x < 40; x++) for (let y = 0; y < 30; y++) SIM.setCorridor(x, y, true, 0); SIM.relink(); }
          SIM.buildAM({ frame: 'scout', parts: { legs: 'legs_spider', arms: 'arms_grippers' } }, 'Testbot'); SIM.advance(SIM.DAY * 6); const p = SIM.automachs().slice(-1)[0]; if (!p) return null; p.state = 'active'; p.robot.charge = 100; p.robot.wear = 0; delete p.robot.aware; S.pitRun = null; return p.id; })()""")
        if pg.locator('.sheet').count(): pg.keyboard.press('Escape')
        pg.evaluate("UI_DEBUG.openScrapPit()"); pg.wait_for_timeout(300); pg.locator('[name="pitbot"]').last.check(); pg.wait_for_timeout(200); pg.click('[data-pitmode="duel"]'); pg.wait_for_timeout(200); pg.click('#pitgo'); pg.wait_for_selector('#pfgo', timeout=10000)
        if pg.evaluate("!!(window.PITVIEW_DEBUG && PITVIEW_DEBUG().crowd === 0)"): errors.append(f'{name}: Pit: nobody in the front row')   # v0.295
        pg.evaluate("UI_DEBUG.pfNow.skipIntro()"); pg.wait_for_function("!UI_DEBUG.pfNow.debug().intro", timeout=20000)
        foe = pg.evaluate("UI_DEBUG.pfNow.tapFoe()"); pg.wait_for_timeout(200)   # v0.293: tap an opponent, pick a move beside them
        if foe and not pg.locator('#pfpop:not([hidden]) [data-ppm2]').count(): errors.append(f'{name}: Pit: tapping an opponent showed no moves')
        elif foe and pg.locator('#pfpop [data-ppm2]:not([aria-disabled])').count():
            pg.evaluate("document.querySelector('#pfpop [data-ppm2]:not([aria-disabled])').click()"); pg.wait_for_timeout(150)
            if not pg.evaluate("UI_DEBUG.pfNow.debug().plan.move"): errors.append(f'{name}: Pit: picking a move beside an opponent did nothing')
        if pg.locator('[data-pfmin="aim"]').count(): pg.click('[data-pfmin="aim"]'); pg.wait_for_timeout(150)
        if 'Minor moves: 1 left' not in pg.inner_text('#pfpanel'): errors.append(f'{name}: Pit 2: a minor move did not use the clock')
        for i in range(30):
            if pg.locator('#pfclose').count(): break
            if pg.locator('#pfgo').count(): pg.click('#pfauto')
            elif pg.locator('#pfwatch').count(): pg.click('#pfwatch')
            pg.wait_for_selector('#pfskip, #pfclose', timeout=10000)
            if pg.locator('#pfskip').count(): pg.click('#pfskip')
            pg.wait_for_selector('#pfgo, #pfclose, #pfwatch', timeout=20000)
        if not pg.locator('#pfclose').count(): errors.append(f'{name}: Pit 2: the duel did not finish')
        else:
            if pg.locator('#pfbest').count():   # v0.295: the best moment plays and comes back
                pg.evaluate("document.querySelector('#pfbest').click()"); pg.wait_for_selector('#pfskip', timeout=8000); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#pfskip') && document.querySelector('#pfskip').click()"); pg.wait_for_selector('#pfclose', timeout=20000)
            pg.click('#pfclose'); pg.wait_for_timeout(500)
        if pg.evaluate('!!SIM.S.pitRun'): errors.append(f'{name}: Pit 2: the duel did not end the run')
        if pg.locator('.sheet').count(): pg.keyboard.press('Escape')
    except Exception as ex: errors.append(f'{name}: Pit 2: {ex}')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.evaluate("UI_DEBUG.openHullRun()"); pg.wait_for_selector('#hrstart'); pg.click('#hrstart'); pg.wait_for_selector('#hrgo')   # v0.259: a Hull Running stretch
    pg.wait_for_function("!(document.querySelector('#hrcount') || {}).textContent", timeout=15000)   # v0.269: the 3-2-1-GO countdown
    if pg.evaluate("!!(window.THREE && window.V3D && V3D.ok) && !!(UI_DEBUG.hrNow && UI_DEBUG.hrNow.tapRoute)"):   # v0.292: tap a route on the hull
        pick = pg.evaluate("UI_DEBUG.hrNow.tapRoute()")
        if pick and pg.evaluate("(document.querySelector('[name=hrway]:checked') || {}).value") != pick: errors.append(f'{name}: Hull Running: tapping a route on the hull did not pick it')
    if pg.locator('[data-hrmin="charge"]').count(): pg.click('[data-hrmin="charge"]'); pg.wait_for_timeout(150)   # v0.262: a minor move on your own clock
    if 'Minor moves: 2 left' not in pg.inner_text('#hrpanel'): errors.append(f'{name}: Hull Running: a minor move did not use your clock')
    pg.click('[data-mnback="0"]'); pg.wait_for_timeout(100)   # v0.315: and can be taken back
    if 'Minor moves: 3 left' not in pg.inner_text('#hrpanel'): errors.append(f'{name}: Hull Running: a minor move could not be taken back')
    pg.click('#hrgo'); pg.wait_for_selector('#hrskip'); pg.click('#hrskip'); pg.wait_for_selector('#hrgo')
    pg.click('#hrauto'); pg.wait_for_selector('#hrskip'); pg.click('#hrskip'); pg.wait_for_selector('#hrgo')
    pg.screenshot(path=f'{SHOTS}/{name}_5q_hullrun.png', full_page=False)
    pg.once('dialog', lambda d: d.accept()); pg.click('#hrquit'); pg.wait_for_timeout(300)
    if pg.locator('#hrpanel').count(): errors.append(f'{name}: retiring from the race did not close it')
    try:   # v0.268/v0.269: a sprint on the FSV Exemplar's hull, Random conditions, all the way to the podium
        pg.evaluate("UI_DEBUG.openHullRun()"); pg.wait_for_selector('[data-hrcourse="exemplar:topside"]'); pg.click('[data-hrcourse="exemplar:topside"]'); pg.click('[data-hrcond="random"]'); pg.click('[data-hrch="crawler"]'); pg.click('[data-hrlaps="1"]')
        if 'FSV Exemplar' not in pg.inner_text('.sheet'): errors.append(f'{name}: Hull Running lobby: no FSV Exemplar course')
        pg.click('#hrstart'); pg.wait_for_selector('#hrgo'); pg.wait_for_function("!(document.querySelector('#hrcount') || {}).textContent", timeout=15000)
        if 'Topside Circuit' not in pg.inner_text('#hrpanel'): errors.append(f'{name}: Hull Running: not on the Topside Circuit')
        for _ in range(14):
            if pg.locator('#hrclose').count(): break
            pg.click('#hrauto'); pg.wait_for_timeout(100)
            for _ in range(200):
                if pg.locator('#hrgo, #hrclose').count(): break
                if pg.locator('#hrskip').count():
                    try: pg.click('#hrskip', timeout=1500)
                    except Exception: pass
                pg.wait_for_timeout(150)
        if not pg.locator('#hrclose').count(): errors.append(f'{name}: Hull Running sprint did not finish')
        elif pg.evaluate("!!(window.UI_DEBUG && UI_DEBUG.hrNow && UI_DEBUG.hrNow.debug().podium)") is False and pg.evaluate("!!(window.THREE && window.V3D && V3D.ok)"): errors.append(f'{name}: Hull Running: no podium')
        pg.wait_for_timeout(600); pg.screenshot(path=f'{SHOTS}/{name}_5q_hrpodium.png', full_page=False)
        if pg.locator('#hrclose').count(): pg.click('#hrclose'); pg.wait_for_timeout(300)
    except Exception as ex: errors.append(f'{name}: Hull Running sprint: {ex}')
    try:   # v0.270: the Prototypes list: a Scrap Pit fight outside the game, nothing saved
        before = pg.evaluate("JSON.stringify([UI_DEBUG.T.home().S.pitStats || null, UI_DEBUG.T.home().S.hr || null, UI_DEBUG.T.home().S.res.credits])")
        pg.evaluate("UI_DEBUG.openProtos()"); pg.wait_for_selector('#prpit'); pg.click('#prpit'); pg.wait_for_selector('#ppgo'); pg.click('[data-ppm="duel"]'); pg.click('#ppgo'); pg.wait_for_timeout(1500)
        if not pg.locator('#battle').count(): errors.append(f'{name}: Prototype Pit fight did not open')
        if pg.locator('#battle').count():   # v0.274: the Menu inside full-screen modes
            pg.wait_for_selector('#battle #gmbtn', timeout=3000); tab0 = pg.evaluate('UI_DEBUG.tab'); pg.click('#gmbtn'); pg.wait_for_selector('.gmenu #msave', timeout=3000)
            if not pg.locator('.gmenu #svm').count(): errors.append(f'{name}: the in-game Menu has no music volume')
            pg.click('#gmsound'); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
            if pg.locator('.gmenu-back').count(): errors.append(f'{name}: Esc did not close the in-game Menu')
            if pg.evaluate('UI_DEBUG.tab') != tab0 or not pg.evaluate("document.getElementById('main').parentNode.classList.contains('mainrow')"): errors.append(f'{name}: closing the in-game Menu did not put the page back')
            if not pg.locator('#battle #gmbtn').count(): errors.append(f'{name}: the Menu button did not come back')
            pg.click('#battle #gmtv'); pg.wait_for_timeout(350)   # v0.296: the TV panel opens over the fight, not behind it
            if not pg.evaluate("(() => { const s = document.querySelector('.sheet'); if (!s) return false; const r = s.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + 24); return !!(e && s.contains(e)); })()"): errors.append(f'{name}: the TV panel opens behind the fight')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(250)
            if pg.locator('.sheet-back').count(): errors.append(f'{name}: Esc did not close the TV panel over the fight')
        pg.evaluate("UI_DEBUG.pfNow && UI_DEBUG.pfNow.close && UI_DEBUG.pfNow.close()"); pg.wait_for_selector('#ppgo', timeout=5000)
        pg.evaluate('UI_DEBUG.settings.lowRes = true')   # v0.318: the first fight was in Full 3D; the rest run in Light, which is quicker here
        pg.click('#ppopen'); pg.wait_for_selector('.benchback [data-go]')   # v0.317: the locker room
        if pg.locator('.gstage canvas').count() != 1 and pg.evaluate('V3D.ok'): errors.append(f'{name}: the locker room has no 3D view')
        if pg.locator('[data-go]').count() < 8: errors.append(f'{name}: the locker room is missing presets')
        pg.locator('[data-go]', has=pg.locator('b:text-is("Bouncer")')).click(); pg.click('[data-gs="frame"]'); pg.locator('[data-go]', has=pg.locator('b:text-is("Worker")')).click()
        pg.click('[data-gs="arms"]'); pg.locator('[data-go]', has=pg.locator('b:text-is("Hook and winch")')).click(); pg.click('[data-gmk="2"]')
        if 'Hook' not in pg.evaluate("document.querySelector('#gmoves').textContent"): errors.append(f'{name}: locker room: the hook did not bring its move')
        pg.click('#grun'); pg.wait_for_timeout(300); pg.click('#grun')
        pg.click('[data-gs="name"]'); pg.fill('#gwho', 'Test Clank'); pg.click('#gsave'); pg.click('[data-gs="legs"]'); pg.locator('[data-go]', has=pg.locator('b:text-is("Wings and jets")')).click(); pg.screenshot(path=f'{SHOTS}/{name}_5q_locker.png')
        pg.keyboard.press('Escape'); pg.wait_for_selector('#ppgo')
        if 'Test Clank' not in pg.inner_text('#ppswap'): errors.append(f'{name}: locker room: saving a robot did not list it')
        if not pg.evaluate("UI_DEBUG.settings.amDesigns.some(x => x.name === 'Test Clank' && x.parts.arms === 'arms_hook' && x.mk.arms === 2)"): errors.append(f'{name}: locker room: the save is wrong')
        pg.click('#ppgo'); pg.wait_for_selector('#pfgo', timeout=8000); pg.evaluate("UI_DEBUG.pfNow.skipIntro()"); pg.wait_for_function("!UI_DEBUG.pfNow.debug().intro", timeout=20000)   # v0.296: take off, rematch, watch it again
        pg.wait_for_selector('[data-pfmv=takeoff]', timeout=20000, state='attached'); pg.evaluate("document.querySelector('[data-pfmv=takeoff]').click()"); pg.wait_for_timeout(150)
        if 'Take off' not in pg.inner_text('#pfgo'): errors.append(f'{name}: Pit: Take off is not in the Go button')
        for i in range(30):
            if pg.locator('#pfclose').count(): break
            pg.evaluate("(document.querySelector(document.querySelector('[data-pfmv=takeoff].primary') ? '#pfgo' : '#pfauto') || {click(){}}).click()"); pg.wait_for_selector('#pfskip, #pfclose', timeout=10000); pg.evaluate("(document.querySelector('#pfskip') || {click(){}}).click()"); pg.wait_for_selector('#pfgo, #pfclose', timeout=20000)
        pg.wait_for_selector('#pfwat', timeout=5000); pg.evaluate("document.querySelector('#pfwat').click()"); pg.wait_for_selector('#pfwn', timeout=8000); pg.evaluate("document.querySelector('#pfwn').click()"); pg.wait_for_selector('#pfskip', timeout=8000); pg.evaluate("document.querySelector('#pfskip').click()"); pg.wait_for_selector('#pfwx', timeout=20000); pg.evaluate("document.querySelector('#pfwx').click()"); pg.wait_for_selector('#pprem', timeout=8000)
        for ar, word in (('foundry', 'carries you to'), ('compactor', 'jam button')):   # v0.297: the two new arenas
            pg.evaluate(f"document.querySelector('[data-ppa={ar}]').click()"); pg.wait_for_timeout(200); pg.evaluate("document.querySelector('#ppgo').click()"); pg.wait_for_selector('#pfgo', timeout=8000); pg.evaluate("UI_DEBUG.pfNow.skipIntro()"); pg.wait_for_function("!UI_DEBUG.pfNow.debug().intro", timeout=20000)
            if pg.evaluate("UI_DEBUG.pfNow.F.arena") != ar or word not in pg.inner_text('#pfpanel'): errors.append(f'{name}: Pit arena {ar} did not open right')
            pg.evaluate("UI_DEBUG.pfNow.F.fighters.forEach(f => { f.hp = f.hpMax = 900; })")
            for i in range(8):
                if pg.locator('#pfclose').count(): break
                pg.evaluate("document.querySelector('#pfauto').click()"); pg.wait_for_selector('#pfskip, #pfclose', timeout=10000); pg.evaluate("(document.querySelector('#pfskip') || {click(){}}).click()"); pg.wait_for_selector('#pfgo, #pfclose', timeout=20000)
            if ar == 'compactor' and not pg.evaluate("UI_DEBUG.pfNow.F.sqN > 0"): errors.append(f'{name}: the compactor walls never moved')
            pg.screenshot(path=f'{SHOTS}/{name}_5q_{ar}.png'); pg.evaluate("UI_DEBUG.pfNow.close()"); pg.wait_for_selector('#ppgo', timeout=8000)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200); pg.evaluate("UI_DEBUG.openProtos()"); pg.wait_for_selector('#prhr'); pg.click('#prhr'); pg.wait_for_selector('#rbopen'); pg.click('#rbopen'); pg.wait_for_selector('.benchback [data-go]')   # v0.316: the garage, a race in what we built, and a rematch
        if pg.locator('.gstage canvas').count() != 1 and pg.evaluate('V3D.ok'): errors.append(f'{name}: the garage has no 3D view')
        if pg.locator('[data-go]').count() < 8: errors.append(f'{name}: the garage is missing presets')
        for sl, lab in (('move', 'Strider legs (2)'), ('extra', 'Boost tank')): pg.click(f'[data-gs="{sl}"]'); pg.locator('[data-go]', has=pg.locator(f'b:text-is("{lab}")')).click(); pg.wait_for_timeout(150)
        good = pg.evaluate("document.querySelector('#ggood').textContent")
        if 'gaps and deck steps' not in good.lower(): errors.append(f'{name}: garage: new legs did not open their route: {good}')
        pg.click('[data-gs="tool"]'); was = pg.evaluate("document.querySelector('#gbars').textContent"); pg.click('[data-gmk="3"]'); pg.locator('[data-go]').nth(1).click(); pg.wait_for_timeout(100)
        if pg.evaluate("document.querySelector('#gbars').textContent") == was: errors.append(f'{name}: garage: the bars did not move')
        pg.click('#gundo'); pg.click('#gundo'); pg.click('#grun'); pg.wait_for_timeout(200); pg.click('#grun')
        pg.click('[data-gs="name"]'); pg.fill('#gwho', 'Test Comet'); pg.fill('#gnum', '42'); pg.click('#gsave'); pg.wait_for_timeout(150); pg.click('[data-gs="preset"]')
        if 'Test Comet' not in pg.inner_text('#gcards'): errors.append(f'{name}: garage: saving a runner did not list it')
        pg.screenshot(path=f'{SHOTS}/{name}_5q_runnerbuild.png'); pg.keyboard.press('Escape'); pg.wait_for_selector('#hrstart')
        if pg.locator('.benchback').count() or 'Test Comet' not in pg.inner_text('.rbench'): errors.append(f'{name}: garage: Escape did not go back to the race with our runner')
        pg.evaluate("document.querySelector('[data-hrlaps=\"1\"]').click()"); pg.wait_for_timeout(150); pg.evaluate("document.querySelector('#hrstart').click()"); pg.wait_for_selector('#hrgo', timeout=10000); pg.wait_for_function("!(document.querySelector('#hrcount') || {}).textContent", timeout=20000)
        if pg.evaluate("(UI_DEBUG.hrNow.R.racers.find(r => r.you) || {}).boost") != 50: errors.append(f'{name}: the race did not use the runner we built')
        for _ in range(120):
            if pg.locator('#hrclose').count(): break
            pg.evaluate("(document.querySelector('#hrskip') || document.querySelector('#hrauto') || {click(){}}).click()"); pg.wait_for_timeout(200)
        pg.wait_for_selector('#hrwat', timeout=8000); pg.evaluate("document.querySelector('#hrwat').click()"); pg.wait_for_selector('#hrwx', timeout=10000); pg.evaluate("document.querySelector('#hrwx').click()"); pg.wait_for_selector('#hrrem1', timeout=8000)
        after = pg.evaluate("JSON.stringify([UI_DEBUG.T.home().S.pitStats || null, UI_DEBUG.T.home().S.hr || null, UI_DEBUG.T.home().S.res.credits])")
        if before != after: errors.append(f'{name}: a prototype fight touched the save')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    except Exception as ex:
        import traceback; errors.append(f'{name}: Prototypes: {ex} at ' + '|'.join(l.strip()[:160] for l in traceback.format_exc().split(chr(10)) if 'browser.py' in l))

def seg_money_cam(pg, name):
    try:   # v0.275: the money breakdown
        pg.evaluate("UI_DEBUG.openMoney('ship')"); pg.wait_for_selector('#mnyroot h2', timeout=4000)
        for pot in ['cap', 'crew', 'ship']:
            pg.click(f'[data-mnypot="{pot}"]'); pg.wait_for_timeout(150)
        pg.click('[data-mnyper="life"]'); pg.wait_for_timeout(150); pg.click('#mnytbl'); pg.wait_for_timeout(150)
        if not pg.locator('.mnytbl').count() and 'fills in week by week' not in pg.inner_text('#mnyroot'): errors.append(f'{name}: the money chart has no table version')
        if pg.locator('[data-mnysel]').count(): pg.locator('[data-mnysel]').first.click(); pg.wait_for_timeout(150)
        if pg.locator('[data-mnysel]').count() and not pg.locator('#mnydetail').count(): errors.append(f'{name}: tapping a money stream showed no details')
        pg.screenshot(path=f'{SHOTS}/{name}_5r_money.png', full_page=False)
        if pg.evaluate("document.documentElement.scrollWidth") > pg.evaluate("window.innerWidth") + 2: errors.append(f'{name}: the money breakdown is wider than the screen')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    except Exception as ex: errors.append(f'{name}: money breakdown: {ex}')
    try:   # v0.278: talking to CAM
        pg.wait_for_selector('#campill', timeout=6000); pg.click('#campill'); pg.wait_for_selector('.camwin .camin', timeout=4000); pg.wait_for_timeout(500)
        for q in ["How do I wake people?", "Tell me a joke", "who's free", "damn you"]:
            pg.fill('.camin', q); pg.press('.camin', 'Enter'); pg.wait_for_timeout(200)
        pg.wait_for_timeout(7000)   # v0.290: CAM types for a moment before each reply
        if pg.locator('.cammsg.typing').count(): errors.append(f'{name}: CAM was still typing after 7 seconds')
        n = pg.locator('.cammsg.cam').count()
        if n < 5: errors.append(f'{name}: CAM answered only {n} times')
        if 'damn you' in pg.locator('.cammsg.cam').last.inner_text().lower(): errors.append(f'{name}: CAM repeated the player\'s words')
        pg.locator('.camnext').first.click(); pg.wait_for_timeout(1500)
        pg.screenshot(path=f'{SHOTS}/{name}_5s_camchat.png', full_page=False)
        # v0.356: every question in tests/cam_asks.txt lands on the right answer; "why" answers and follow-ups read the save
        asks = [l.rsplit('|', 1) for l in open(os.path.join(ROOT, 'tests', 'cam_asks.txt'), encoding='utf8').read().splitlines() if l.strip() and l[0] != '#']
        got = pg.evaluate("Q => Q.map(q => { CAMCHAT._C.last = null; const t = CAMCHAT.think(q); return t.why ? 'why:' + ((t.why.about || {}).kind || 'any') : t.sure ? t.sure.d.id : t.maybe ? 'maybe' : 'none'; })", [q.strip() for q, _ in asks])
        # answers about this ship ("why is food low", a name that is also a word) can differ from save to save: only a handful may
        wrong = [(q.strip(), g) for (q, w), g in zip(asks, got) if g not in [x.strip() for x in w.split(',')] and not g.startswith('why:')]
        if len(wrong) > 3: errors.append(f'{name}: CAM missed {len(wrong)} of {len(asks)} questions: {wrong[:6]}')
        fl = pg.evaluate("(() => { const C = CAMCHAT._C; C.last = null; const a = CAMCHAT.think('why is food low'); C.last = a.why && a.why.about; const b = CAMCHAT.think('how do I fix that?'); return [a.why && a.why.text, b.why && b.why.text]; })()")
        if not fl[0] or not fl[1] or 'ood' not in fl[1]: errors.append(f'{name}: CAM lost the thread of a follow-up: {fl}')
        if pg.evaluate("CAMCHAT.think('purple monkey dishwasher').sure"): errors.append(f'{name}: CAM guessed at nonsense')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        if pg.locator('.camwin').count(): errors.append(f'{name}: Esc did not close the CAM chat')
    except Exception as ex: errors.append(f'{name}: CAM chat: {ex}')

def seg_rooms(pg, name):
    if pg.evaluate('V3D.ok'):   # v0.280: the Bridge
        try:
            pg.evaluate("UI_DEBUG.openBridge()"); pg.wait_for_selector('.groom canvas', timeout=8000); pg.wait_for_timeout(1200); _sc = pg.evaluate("GROOM.current().seatCheck()"); _bad = [x['id'] for x in _sc if not x['ok']]
            if _bad: errors.append(f'{name}: standing up from Bridge seats {_bad[:5]} leaves you stuck')
            if pg.evaluate("GROOM.current().seatClash()"): errors.append(f'{name}: two people share a seat in the Bridge')
            pg.screenshot(path=f'{SHOTS}/{name}_5t_bridge.png', full_page=False)
            pg.evaluate("GROOM.current().place(0, 1.4)"); pg.wait_for_timeout(400)
            if pg.evaluate("GROOM.current().debug().near") != 'captchair': errors.append(f'{name}: the captain\'s chair is not usable from in front of it')
            pg.click('#gruse'); pg.wait_for_selector('#grcmdh', timeout=4000)
            pg.click('[data-cmdgo="crew:staffing"]'); pg.wait_for_selector('.gmenu-back', timeout=3000)
            if not pg.locator('.gmenu #main').count(): errors.append(f'{name}: a Bridge console did not open its screen over the room')
            pg.click('#gmclose'); pg.wait_for_timeout(300)
            if not pg.locator('.groom').count(): errors.append(f'{name}: closing a console screen left the Bridge')
            for t, g, k, i in [('ship', '', 'dk', 1), ('ship', '', 'fleet', 0), ('crew', 'people', 'csub', 2), ('log', 'captain', 'lseg', 3), ('missions', 'map', 'msub', 2), ('manifest', '', 'f', 1)]:   # v0.287: every screen's own buttons work over a room
                pg.evaluate(f"UI_DEBUG.openGameMenu('{t}','{g}')"); pg.wait_for_selector('.gmenu-back', timeout=3000); pg.wait_for_timeout(300)
                h0 = pg.evaluate("document.querySelector('.gmenu-back #main').innerHTML")
                loc = pg.locator(f'.gmenu-back #main [data-{k}]').nth(i)
                if loc.count():
                    loc.click(); pg.wait_for_timeout(400)
                    if pg.evaluate("document.querySelector('.gmenu-back #main').innerHTML") == h0: errors.append(f'{name}: the {t} screen button [{k}] did nothing over the Bridge')
                pg.click('#gmclose'); pg.wait_for_timeout(300)
            if pg.locator('#cmdx').count(): pg.click('#cmdx')
            pg.evaluate("GROOM.current().place(0, -5)"); pg.wait_for_timeout(300); pg.click('#gruse'); pg.wait_for_timeout(400)   # v0.286: the window shows the real system
            cap = pg.inner_text('#grcap')
            if 'Out there' not in cap and 'under way' not in cap: errors.append(f'{name}: the Bridge window did not name the system we are in ({cap[:60]})')
            pg.click('#grleave'); pg.wait_for_timeout(600)
        except Exception as ex: errors.append(f'{name}: the Bridge: {ex}')
    if pg.evaluate('V3D.ok'):   # v0.284: the Captain's Quarters
        try:
            pg.evaluate("(() => { const S = SIM.S; let r = S.rooms.find(x => x.type === 'captains_quarters'); if (!r) { const q = S.rooms.find(x => x.type === 'quarters') || S.rooms[0]; r = Object.assign({}, q, { uid: 99991, type: 'captains_quarters', built: true }); S.rooms.push(r); window._qAdded = 1; } r.built = true; })()")
            pg.evaluate("UI_DEBUG.openQuarters()"); pg.wait_for_selector('.groom canvas', timeout=8000); pg.wait_for_timeout(1000); _sc = pg.evaluate("GROOM.current().seatCheck()"); _bad = [x['id'] for x in _sc if not x['ok']]
            if _bad: errors.append(f'{name}: standing up from Quarters seats {_bad[:5]} leaves you stuck')
            if pg.evaluate("GROOM.current().seatClash()"): errors.append(f'{name}: two people share a seat in the Quarters')
            pg.evaluate("GROOM.current().place(2, -1.2)"); pg.wait_for_timeout(300)
            if pg.evaluate("GROOM.current().debug().near") != 'aquarium': errors.append(f'{name}: the aquarium is not usable from in front of it')
            pg.click('#gruse'); pg.wait_for_selector('[data-aq="feed"]', timeout=4000); pg.click('[data-aq="feed"]'); pg.click('[data-aq="tap"]'); pg.click('[data-aq="light"]'); pg.wait_for_timeout(300)
            pg.screenshot(path=f'{SHOTS}/{name}_5u_quarters.png', full_page=False)
            if pg.locator('#graqx').count(): pg.click('#graqx')
            pg.evaluate("GROOM.current().place(5.6, 0.0)"); pg.wait_for_timeout(300); pg.click('#gruse'); pg.wait_for_selector('[data-grsn]', timeout=4000); pg.locator('[data-grsn]').first.click(); pg.wait_for_timeout(200)
            if not pg.evaluate("GROOM.current().debug().me.held"): errors.append(f'{name}: the fridge did not put anything in hand')
            pg.click('#grleave'); pg.wait_for_timeout(600)
            pg.evaluate("(() => { if (window._qAdded) SIM.S.rooms = SIM.S.rooms.filter(r => r.uid !== 99991); })()")
        except Exception as ex: errors.append(f'{name}: the Quarters: {ex}')
        try:   # v0.288: one TV: your video goes up on the wall alone, comes back out; in a shared room you join theirs (yours waits) or keep yours (Just me)
            st = lambda: pg.evaluate("UI_DEBUG.ptv.state()")
            pg.evaluate("UI_DEBUG.ptv.start('https://youtu.be/dQw4w9WgXcQ')"); pg.wait_for_timeout(300)
            pg.evaluate("UI_DEBUG.openBridge()"); pg.wait_for_selector('.groom canvas', timeout=8000)
            if not pg.locator('#gmtv').count(): errors.append(f'{name}: no 📺 button in the Bridge')
            pg.wait_for_timeout(2700)
            tvn = pg.evaluate("GROOM.current().debug().tv")
            if st()['on'] or not tvn or tvn['id'] != 'dQw4w9WgXcQ': errors.append(f'{name}: alone on the Bridge, your video did not go up on the wall ({st()}, {tvn})')
            pg.click('#grleave'); pg.wait_for_timeout(1000)
            if st()['id'] != 'dQw4w9WgXcQ': errors.append(f'{name}: leaving the Bridge, your video did not come back out with you')
            pg.evaluate("UI_DEBUG.openBridge()"); pg.wait_for_selector('.groom canvas', timeout=8000); pg.wait_for_timeout(200)
            pg.evaluate("UI_DEBUG.room.setOthers([{ id: 'f1', d: { cap: 'Bob Ross', ship: 'Joy', x: 1, z: 1 } }]); UI_DEBUG.room.tvStart('https://youtu.be/bbbbbbbbbbb', 'Bob Ross')"); pg.wait_for_timeout(2700)
            if not st()['paused']: errors.append(f'{name}: walking into a room where someone is playing did not pause yours')
            pg.click('#gmtv'); pg.wait_for_selector('#grtvme', timeout=3000); pg.click('#grtvme'); pg.wait_for_timeout(300)
            if st()['paused'] or st()['mode'] != 'me': errors.append(f'{name}: Just me did not bring your own video back')
            pg.evaluate("UI_DEBUG.room.tvStart('https://youtu.be/ccccccccccc', 'Bob Ross')"); pg.wait_for_timeout(300)
            if not pg.locator('#tvjoin').count(): errors.append(f'{name}: on Just me, a new room video did not show the Join note')
            else: pg.click('#tvjoin'); pg.wait_for_timeout(300)
            if st()['mode'] != 'room' or not st()['paused']: errors.append(f'{name}: Join did not switch you to the room TV')
            pg.screenshot(path=f'{SHOTS}/{name}_5t_tvroom.png', full_page=False)
            pg.click('#grleave'); pg.wait_for_timeout(1000)
            if st()['paused'] or st()['id'] != 'dQw4w9WgXcQ': errors.append(f'{name}: leaving, your saved video did not pick up again')
            pg.evaluate("UI_DEBUG.ptv.stop()")
        except Exception as ex: errors.append(f'{name}: one TV: {ex}')
        try:   # v0.289: Fleet Films: the list, a film on your own TV, every shot of every film builds, and a film on a room's wall
            pg.keyboard.press('Escape'); pg.evaluate("UI_DEBUG.openFilms()"); pg.wait_for_selector('[data-flplay]', timeout=3000)
            nf = pg.locator('[data-flplay]').count()
            if nf < 12: errors.append(f'{name}: Fleet Films lists {nf} films, not 12')
            pg.locator('[data-flplay]').first.click(); pg.wait_for_timeout(800)
            if not pg.locator('#ptv .flm').count(): errors.append(f'{name}: a Fleet film did not start on the TV')
            if pg.evaluate("!(document.querySelector('#ptv .flmcard') && document.querySelector('#ptv .flmcard').textContent.length)") and not pg.inner_text('#ptv .flmcap'): errors.append(f'{name}: the film shows no title card or caption')
            pg.screenshot(path=f'{SHOTS}/{name}_5u_film.png', full_page=False)
            bad = pg.evaluate("""(async () => { const out = []; for (const fid of UI_DEBUG.filmIds()) { const f = { id: fid }; UI_DEBUG.filmPlay(f.id); await new Promise(r => setTimeout(r, 120)); const h = UI_DEBUG.ptv.film(); if (!h) { out.push(f.id + ': no player'); continue; }
              for (let i = 0; i < h.shots(); i++) { try { h.goto(i); } catch (e) { out.push(f.id + ' shot ' + (i + 1) + ': ' + e.message); } await new Promise(r => setTimeout(r, 60)); } } UI_DEBUG.ptv.stop(); return out; })()""")
            if bad: errors.append(f'{name}: film shots that failed: {bad[:4]}')
            pg.evaluate("UI_DEBUG.openBridge()"); pg.wait_for_selector('.groom canvas', timeout=8000); pg.wait_for_timeout(2600)
            pg.evaluate("UI_DEBUG.filmPlay('germs')"); pg.wait_for_timeout(500)
            if not (pg.evaluate("UI_DEBUG.room.tvAny()") or {}).get('film'): errors.append(f'{name}: a Fleet film did not go on the Bridge wall TV')
            pg.click('#grleave'); pg.wait_for_timeout(900)
            if pg.evaluate("UI_DEBUG.ptv.state().id") != 'film:germs': errors.append(f'{name}: the film did not come back out with you')
            pg.evaluate("UI_DEBUG.ptv.stop()")
        except Exception as ex: errors.append(f'{name}: Fleet Films: {ex}')
    try:   # v0.271: TV anywhere: the pocket TV in the live view, popped out, and off
        pg.keyboard.press('Escape'); pg.evaluate("document.querySelector('#mdbtn').click()"); pg.wait_for_selector('#mdurl'); pg.fill('#mdurl', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'); pg.click('#mdgo'); pg.wait_for_timeout(600)
        if not pg.locator('#ptv iframe').count(): errors.append(f'{name}: the pocket TV did not start')
        else:
            pg.evaluate("document.querySelector('#ptvmode').click()"); pg.wait_for_timeout(300)
            if 'pop' not in (pg.get_attribute('#ptv', 'class') or ''): errors.append(f'{name}: the pocket TV did not pop out')
            if not pg.is_visible('#ptv'): errors.append(f'{name}: the popped-out pocket TV is hidden')
            pg.evaluate("document.querySelector('#ptvx').click()"); pg.wait_for_timeout(200)
            if pg.locator('#ptv').count(): errors.append(f'{name}: the pocket TV did not turn off')
    except Exception as ex: errors.append(f'{name}: Pocket TV: {ex}')
    pg.evaluate("(() => { const d = document.getElementById('ptv'); if (d) d.querySelector('#ptvx').click(); })()")
    tab0 = pg.evaluate('JSON.stringify([UI_DEBUG.tab, UI_DEBUG.csub || null])')
    try:   # v0.273: Fleet Ops: Out now and a craft's card
        pg.evaluate("(() => { const S = SIM.S, D = SIM.D, c = { id: 9903, name: 'Kite', cls: D.ctpl.escort.class || 'gunship', tpl: 'escort', cells: D.ctpl.escort.cells.slice().concat(['jump']), cond: 100, built: true, progress: 0, berth: S.rooms[0].uid, status: 'docked' }; S.fleet.push(c); UI_DEBUG.tab = 'ship'; })()")
        pg.keyboard.press('Escape'); pg.evaluate("UI_DEBUG.renderAll(); const f = document.querySelector('[data-fleet]'); if (f) f.click();"); pg.wait_for_timeout(400)
        if not pg.locator('[data-fold="fleet:out"]').count(): errors.append(f'{name}: Fleet: no Out now list')
        pg.evaluate("document.querySelector('[data-ccard=\"9903\"]').click()"); pg.wait_for_selector('.craftmap', timeout=4000)
        if 'Orders' not in pg.inner_text('.sheet'): errors.append(f'{name}: the craft card has no orders')
        pg.keyboard.press('Escape'); pg.evaluate("SIM.S.fleet = SIM.S.fleet.filter(c => c.id !== 9903)"); pg.wait_for_timeout(150)
    except Exception as ex: errors.append(f'{name}: Fleet Ops: {ex}')
    pg.keyboard.press('Escape'); pg.evaluate("(() => { const d = document.querySelector('[data-dk=\"0\"]'); if (d) d.click(); })()"); pg.wait_for_timeout(200)   # back to the main deck and the tab we were on
    pg.evaluate("(t => { UI_DEBUG.tab = t[0]; if (t[1]) UI_DEBUG.csub = t[1]; UI_DEBUG.renderAll(); })(" + tab0 + ")"); pg.wait_for_timeout(300)

def seg_people(pg, name):
    # v0.25: duty picker grid, staffing board, folding CAM
    pg.click('[data-person="CAPT"]'); pg.wait_for_selector('#pgrid'); pg.click('#pgrid'); pg.wait_for_selector('.dgrid')
    pg.screenshot(path=f'{SHOTS}/{name}_5h_picker.png', full_page=False)
    pg.locator('.dtile:not([aria-disabled])').first.click(); pg.wait_for_timeout(150)
    pg.keyboard.press('Escape'); pg.click('[data-tab="crew"]'); pg.click('[data-csub="staffing"]'); pg.wait_for_selector('.sboard, #sflist')
    pg.screenshot(path=f'{SHOTS}/{name}_5i_board.png', full_page=False); no_overflow(pg, name, 'staffing board')
    bk = pg.locator('[data-bk]').first   # v0.205: backup duties
    if bk.count():
        bid = bk.get_attribute('data-bk'); bk.select_option('construct'); pg.wait_for_timeout(200)
        if pg.evaluate(f"SIM.S.people['{bid}'].backup") != 'construct': errors.append(f'{name}: backup duty did not save')
        pg.evaluate(f"SIM.setBackup('{bid}', null)")
    pg.click('[data-sfmode="list"]'); pg.wait_for_selector('#sflist'); pg.screenshot(path=f'{SHOTS}/{name}_5j_stafflist.png', full_page=False); pg.click('[data-sfmode="board"]'); pg.wait_for_selector('.sboard')
    if pg.locator('#mgrs').count() != 1: errors.append(f'{name}: no managers card')
    if pg.locator('#cambar:not([hidden])').count(): errors.append(f'{name}: the CAM banner shows though it moved into the CAM pill')   # v0.290
    n0 = pg.evaluate("(CAMCHAT._C.unread || 0) + (CAMCHAT._C.alerts || 0)"); pg.evaluate("SIM.S.log.push({ t: SIM.S.t + 1, text: 'Test note from CAM.', kind: 'cam' }); UI_DEBUG.renderAll && UI_DEBUG.renderAll()"); pg.wait_for_timeout(400)
    if pg.evaluate("(CAMCHAT._C.unread || 0) + (CAMCHAT._C.alerts || 0)") <= n0 and not pg.locator('.camwin').count(): errors.append(f'{name}: a new CAM note did not light up the CAM pill')
    pg.click('[data-csub="people"]')
    # v0.31: authority (cases, brig, reputation) and the captain's hand on a person
    pg.evaluate("const p = SIM.working().find(q => !q.isCaptain) || SIM.sleepers()[0]; p.state = 'active'; p.reviveLeft = 0; SIM.S.cases = [{ id: 'caseT', pid: p.id, kind: 'theft', text: SIM.fullName(p) + ' stole from the stores', t: SIM.S.t }]; window.__suspect = p.id")
    pg.click('[data-tab="log"]'); pg.click('[data-tab="crew"]'); pg.wait_for_timeout(150)
    if pg.locator('[data-sent]').count() < 1: errors.append(f'{name}: the Crew "!" did not open the waiting case')
    pg.click('[data-csub="authority"]'); pg.wait_for_selector('[data-sent]')
    pg.screenshot(path=f'{SHOTS}/{name}_5l_authority.png', full_page=False); no_overflow(pg, name, 'authority')
    if pg.locator('[data-hearing="caseT"]').count() != 1: errors.append(f'{name}: no hearing button on cases')
    pg.click('[data-sent="caseT|warn"]'); pg.wait_for_timeout(100)
    if pg.evaluate("(SIM.S.cases || []).length") != 0: errors.append(f'{name}: sentencing did not close the case')
    pg.click(f'[data-person="{pg.evaluate("window.__suspect")}"]'); pg.wait_for_timeout(150)
    if "Captain's hand" not in pg.inner_text('.sheet'): errors.append(f'{name}: no captain\'s hand on the person panel')
    pg.keyboard.press('Escape'); pg.click('[data-tab="crew"]'); pg.click('[data-csub="people"]')
    # daily life: everyone shows what they're doing; a panel explains why; follow someone on the deck; crew stories
    if pg.locator('.nowline').count() < 1: errors.append(f'{name}: crew cards do not show what people are doing')
    pg.click('[data-person="CAPT"]'); pg.wait_for_selector('#pfollow')
    if 'Right now' not in pg.inner_text('.sheet'): errors.append(f'{name}: no Right now section')
    pg.screenshot(path=f'{SHOTS}/{name}_5e_life.png', full_page=True)
    pg.click('#pfollow'); pg.wait_for_timeout(900)
    if pg.evaluate('V3D.ok') and pg.locator('#followbar').count() != 1: errors.append(f'{name}: follow bar missing')
    if pg.evaluate('V3D.ok'): shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_5f_follow.png')
    if pg.locator('#fbstop').count(): pg.click('#fbstop')
    # families: a couple with a baby shows on the panels and the deck
    pg.evaluate("const ppl = SIM.working().concat(SIM.sleepers()); const a = ppl.find(p => p.gender === 'woman' && !p.isCaptain), b = ppl.find(p => p.gender === 'man' && !p.isCaptain); for (const q of [a, b]) { q.state = 'active'; q.reviveLeft = 0; } SIM.couple(a, b, 'married'); window.__kid = SIM.makeChild(a, b).id; window.__mom = a.id")
    pg.keyboard.press('Escape'); pg.click('[data-tab="crew"]'); pg.click('[data-csub="people"]'); pg.wait_for_timeout(100)
    mom = pg.evaluate('window.__mom'); pg.click(f'[data-person="{mom}"]'); pg.wait_for_selector('[data-fam]')
    if 'Married to' not in pg.inner_text('.sheet'): errors.append(f'{name}: partner row missing')
    pg.click(f'[data-fam="{pg.evaluate("window.__kid")}"]'); pg.wait_for_timeout(150)
    if 'born aboard' not in pg.inner_text('.sheet'): errors.append(f'{name}: child panel missing')
    pg.screenshot(path=f'{SHOTS}/{name}_5k_family.png', full_page=False); pg.keyboard.press('Escape')
    pg.click('[data-tab="log"]'); pg.click('[data-lseg="paper"]'); pg.wait_for_timeout(100)
    if pg.locator('.paper .papername').count() < 1: errors.append(f'{name}: no Daily Gale')
    else: pg.screenshot(path=f'{SHOTS}/{name}_5w_paper.png', full_page=False); no_overflow(pg, name, 'paper')
    pg.click('[data-tab="log"]'); pg.click('[data-lseg="stories"]'); pg.wait_for_timeout(100)
    pg.screenshot(path=f'{SHOTS}/{name}_5g_stories.png', full_page=False)
    pg.evaluate("() => { const ps = SIM.working().filter(p => !p.isCaptain); if (ps.length >= 2) { SIM.relOf(ps[0], ps[1]).a = -60; SIM.linesDay(); } }")   # v0.206: Storylines and Brewing
    pg.click('[data-lseg="stories"]'); pg.wait_for_timeout(150)
    if pg.locator('[data-stseg="brew"]').count():
        pg.click('[data-stseg="brew"]'); pg.wait_for_timeout(150)
        if pg.locator('li.brew').count() < 1: errors.append(f'{name}: Brewing is empty')
        pg.screenshot(path=f'{SHOTS}/{name}_5g2_brewing.png', full_page=False); no_overflow(pg, name, 'brewing')
        pg.click('[data-stseg="lines"]'); pg.wait_for_timeout(150)
        if pg.locator('.stcard').count() < 1: errors.append(f'{name}: no storylines')
        else:
            pg.locator('.stcard').first.click(); pg.wait_for_timeout(200)
            if not pg.locator('.lifeline li').count(): errors.append(f'{name}: storyline did not open')
            else:
                pg.screenshot(path=f'{SHOTS}/{name}_5g3_storyline.png', full_page=False)
                if pg.locator('#stlfol').count(): pg.click('#stlfol'); pg.wait_for_timeout(150)
                if not pg.evaluate("Object.values(SIM.S.people).some(p => p.fol)"): errors.append(f'{name}: follow did not stick')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        pg.click('[data-stseg="moments"]'); pg.wait_for_timeout(100)
    else: errors.append(f'{name}: no Stories sub-tabs')

def seg_gameroom(pg, name):
    if pg.evaluate('V3D.ok'):   # v0.212: the Game Room
        try:
            vid = pg.evaluate("(() => { const S = SIM.S; let v = SIM.venues()[0]; if (!v) { const r = S.rooms.find(x => x.built && !['cryo_bay', 'bridge', 'quarters'].includes(x.type)); window._grType = [r.uid, r.type]; r.type = 'lounge'; v = SIM.venues()[0]; } return v ? v.id : null; })()")
            pg.evaluate(f"UI_DEBUG.openVenue('{vid}')"); pg.wait_for_selector('.groom canvas', timeout=8000); pg.wait_for_timeout(1500); _sc = pg.evaluate("GROOM.current().seatCheck()"); _bad = [x['id'] for x in _sc if not x['ok']]
            if _bad: errors.append(f'{name}: standing up from Game Room seats {_bad[:5]} leaves you stuck')
            if pg.evaluate("GROOM.current().seatClash()"): errors.append(f'{name}: two people share a seat in the Game Room')
            pg.screenshot(path=f'{SHOTS}/{name}_5gr_room.png', full_page=False)
            if pg.evaluate("matchMedia('(pointer:coarse)').matches") and not pg.locator('#grstick').count(): errors.append(f'{name}: no thumb stick on a touch screen')   # v0.229
            pg.evaluate("GROOM.current().place(-5.2, 2.6)"); pg.wait_for_timeout(400)
            if pg.evaluate("GROOM.current().debug().near") != 'bar': errors.append(f'{name}: the bar is not usable from in front of it')
            pg.click('#gruse'); pg.wait_for_selector('[data-grbuy]', timeout=4000); pg.evaluate("SIM.wallet(SIM.S.people[SIM.S.captain]); SIM.S.people[SIM.S.captain].cr = 200"); pg.click('[data-grbuy="slurry_cola"]'); pg.wait_for_timeout(300)
            if pg.evaluate("GROOM.current().debug().me.held") != 'mug': errors.append(f'{name}: buying a drink did not put it in hand')
            if pg.locator('#grlist').count():   # v0.279: talk to someone in the room, and the Go to list
                pg.click('#grlist'); pg.wait_for_timeout(200)
                if pg.locator('[data-grtalk]').count():
                    pg.locator('[data-grtalk]').first.click(); pg.wait_for_selector('#grnpch', timeout=8000)
                    if not pg.locator('#grside .grsay').count(): errors.append(f'{name}: talking to someone in the Game Room showed no line')
                if pg.locator('#grgoto').count(): pg.click('#grgoto'); pg.wait_for_selector('#grgoh', timeout=9000); pg.click('#grgox')
                pg.evaluate("GROOM.current().place(-5.2, 2.6)"); pg.wait_for_timeout(400); pg.click('#gruse'); pg.wait_for_selector('#grbarx', timeout=4000)   # back to the bar for the steps below
            pg.click('#grbarx'); pg.click('#gremote'); pg.wait_for_selector('.grwi', timeout=9000); pg.screenshot(path=f'{SHOTS}/{name}_5gr2_emotes.png', full_page=False)
            pg.locator('.grwi').nth(0).click(); pg.wait_for_timeout(300)
            if pg.evaluate("GROOM.current().debug().me.emote") != 'wave': errors.append(f'{name}: the wave emote did not play')
            pg.evaluate("GROOM.current().place(0, 1.5)"); pg.evaluate("GROOM.current().use('tv')"); pg.wait_for_selector('#grtvurl', timeout=9000)   # v0.213: the TV and the jukebox
            pg.fill('#grtvurl', 'https://youtu.be/dQw4w9WgXcQ'); pg.click('#grtvgo'); pg.wait_for_timeout(600)
            tv = pg.evaluate("GROOM.current().debug().tv")
            if not tv or tv.get('id') != 'dQw4w9WgXcQ': errors.append(f'{name}: the TV did not take a YouTube link')
            pg.click('#grtvpop')
            try: pg.wait_for_selector('.grtv.pop', state='attached', timeout=8000)
            except Exception: pass
            if not pg.evaluate("!!document.querySelector('.grtv.pop')"): errors.append(f'{name}: the TV did not pop out')
            pg.click('#grtvoff'); pg.click('#grtvx'); pg.evaluate("GROOM.current().use('jukebox')"); pg.wait_for_selector('.jk-modal', timeout=9000)
            shot_loc(pg, pg.locator('.jk-modal'), f'{SHOTS}/{name}_5gr3_jukebox.png')
            if 'Dock Lights' not in pg.inner_text('.jk-catalogue'): errors.append(f'{name}: the house song made from notes is not on the jukebox')   # v0.228
            pg.locator('.jk-catalogue .jk-queue-btn').first.click(); pg.click('#jkCloseBtn'); pg.wait_for_timeout(200)
            pg.wait_for_function("!document.querySelector('.grpill').hidden", timeout=5000); pg.click('#grpillb'); pg.wait_for_selector('#gpskip', timeout=9000)   # v0.228: the media pill
            pg.screenshot(path=f'{SHOTS}/{name}_5gr3b_pill.png', full_page=False); pg.click('#gpskip'); pg.wait_for_timeout(500)
            if not pg.evaluate("document.querySelector('.grpill').hidden"): errors.append(f'{name}: the pill stayed up after skipping the only song')
            pg.evaluate("GROOM.current().place(-4.5, -3.4)"); pg.wait_for_timeout(200); pg.evaluate("GROOM.current().use('cards')"); pg.wait_for_selector('[data-cdgo="bj"]', timeout=9000)   # v0.214: cards
            pg.click('[data-cdgo="bj"]'); pg.wait_for_selector('#cddeal', timeout=9000); pg.click('#cddeal'); pg.wait_for_timeout(400)
            for _ in range(30):
                if pg.locator('#cdnext').count(): break
                if pg.locator('[data-cda="stand"]').count(): pg.click('[data-cda="stand"]')
                pg.wait_for_timeout(400)
            if pg.locator('#cdnext').count() < 1: errors.append(f'{name}: a blackjack hand did not finish')
            elif not pg.locator('.cdbanner').count(): errors.append(f'{name}: no result banner after a blackjack hand')   # v0.231
            if not pg.locator('.cdpanel .cdsay').count(): errors.append(f'{name}: the dealer said nothing')   # v0.241
            if not pg.locator('.cdpanel .ccard i small').count(): errors.append(f'{name}: cards are missing their suit letters')   # v0.235
            else: shot_loc(pg, pg.locator('.cdpanel'), f'{SHOTS}/{name}_5gr4_blackjack.png')
            if pg.locator('#cdleave').count(): pg.click('#cdleave'); pg.wait_for_timeout(200)
            pg.evaluate("GROOM.current().place(1.5, -0.8)"); pg.wait_for_timeout(200); pg.evaluate("GROOM.current().use('pool')"); pg.wait_for_selector('#plgo', timeout=9000)   # v0.217: pool
            pg.click('#plgo'); pg.wait_for_selector('.plview canvas', timeout=5000); pg.wait_for_timeout(800)
            if not pg.locator('.plview.plroom').count(): errors.append(f'{name}: pool is not drawn in the Game Room')   # v0.230
            pg.click('#plmoreb'); pg.wait_for_selector('#plmore:not([hidden])', timeout=2000); pg.click('#plmoreb')
            pg.screenshot(path=f'{SHOTS}/{name}_5gr5_pool.png', full_page=False)
            if pg.locator('#plshoot').count(): pg.click('#plshoot')
            pg.wait_for_function("UI_DEBUG.poolNow && !UI_DEBUG.poolNow.state().anim", timeout=60000)
            if not pg.evaluate("UI_DEBUG.poolNow.G.shots >= 1"): errors.append(f'{name}: the pool shot did not happen')
            pg.evaluate("(() => { const V = UI_DEBUG.poolNow; V.G.over = { winner: 'me', why: 'test' }; V.finishCard(); })()"); pg.wait_for_selector('.plend #plendh', timeout=9000)   # v0.228: the finish card
            pg.screenshot(path=f'{SHOTS}/{name}_5gr5c_poolend.png', full_page=False); pg.click('#plview'); pg.wait_for_timeout(200)
            pg.click('[data-plcam="top"]'); pg.wait_for_timeout(300); pg.screenshot(path=f'{SHOTS}/{name}_5gr6_pooltop.png', full_page=False)
            pg.click('#plx'); pg.wait_for_timeout(300)
            pg.evaluate("GROOM.current().use('pool')"); pg.wait_for_selector('#pltour', timeout=9000); pg.click('#pltour'); pg.wait_for_selector('#tuh', timeout=9000)   # v0.224: a tournament
            if pg.locator('#tugo:not([disabled])').count():
                pg.click('#tugo'); pg.wait_for_timeout(500)
                for _ in range(6):
                    if pg.locator('#tuend').count(): break
                    if pg.locator('#tuplay').count(): pg.click('#tuplay'); pg.wait_for_selector('.plview', timeout=5000); pg.click('#plx'); pg.wait_for_timeout(500)
                    pg.wait_for_timeout(800)
                if not pg.locator('#tuend').count(): errors.append(f'{name}: the tournament did not finish')
                else: shot_loc(pg, pg.locator('#grside'), f'{SHOTS}/{name}_5gr6t_tourney.png'); pg.click('#tuend')
            elif pg.locator('#tux').count(): pg.click('#tux')
            pg.evaluate("GROOM.current().place(-4.5, -3.4)"); pg.wait_for_timeout(200); pg.evaluate("GROOM.current().use('cards')"); pg.wait_for_selector('[data-cdgo="hd"]', timeout=9000)   # v0.219: Hot Dose
            pg.click('[data-cdgo="hd"]'); pg.wait_for_selector('#hdgo', timeout=9000); pg.click('#hdgo'); pg.wait_for_selector('.hdview canvas', timeout=6000); pg.wait_for_timeout(1200)
            pg.screenshot(path=f'{SHOTS}/{name}_5gr7_hotdose.png', full_page=False); pg.evaluate("document.body.classList.add('calm')")
            if pg.locator('#hdcards .hdpc').count() != pg.evaluate("UI_DEBUG.hdNow.G.players.length"): errors.append(f'{name}: Hot Dose player cards missing')   # v0.240
            if not pg.locator('.hdview.plroom').count(): errors.append(f'{name}: Hot Dose is not played in the room')
            for _ in range(700):   # a long game is still a good game
                if pg.evaluate("UI_DEBUG.hdNow.state().over"): break
                if pg.locator('#hddose').count(): pg.click('#hddose'); pg.locator('[data-hdcan]').first.click()
                elif pg.locator('#hdend').count(): pg.click('#hdend')
                elif pg.locator('#hdpass').count(): pg.click('#hdpass')
                pg.wait_for_timeout(350)
            if not pg.evaluate("UI_DEBUG.hdNow.state().over"): errors.append(f'{name}: a Hot Dose trial did not finish')
            pg.wait_for_timeout(600)
            if pg.locator('[data-hdpick]').count(): pg.locator('[data-hdpick]').first.click()
            pg.click('#hdx2'); pg.wait_for_timeout(300); pg.evaluate("document.body.classList.remove('calm')")
            if not pg.evaluate("!!(SIM.S.people[SIM.S.captain].linger)"): errors.append(f'{name}: Hot Dose gave the captain nothing to walk out with')
            pg.evaluate("GROOM.current().use('cards')"); pg.wait_for_selector('[data-cdgo="rl"]', timeout=9000); pg.click('[data-cdgo="rl"]'); pg.wait_for_selector('#rlspin', timeout=9000)   # v0.221: roulette
            pg.evaluate("document.querySelectorAll('.rldet').forEach(d => { d.open = true; })"); pg.click('[data-rlb="red"]'); pg.click('[data-rlb="d2"]'); pg.click('[data-rlb="n17"]'); pg.click('[data-rlchip="4"]'); pg.click('#rlspin'); pg.wait_for_function("UI_DEBUG.rlNow && !UI_DEBUG.rlNow.state().spinning", timeout=20000)
            if pg.evaluate("UI_DEBUG.rlNow.state().num") is None: errors.append(f'{name}: the roulette wheel did not land')
            shot_loc(pg, pg.locator('.rlpanel'), f'{SHOTS}/{name}_5gr8_roulette.png'); pg.click('#rlx'); pg.wait_for_timeout(200)
            pg.evaluate("GROOM.current().use('cards')"); pg.wait_for_selector('[data-cdgo="pt"]', timeout=9000); pg.click('[data-cdgo="pt"]'); pg.wait_for_selector('.ptpanel', timeout=9000); pg.evaluate("document.body.classList.add('calm')")   # v0.222: Pitch, one hand
            for _ in range(80):
                if pg.evaluate("['between', 'over'].includes(UI_DEBUG.ptNow.state().phase)"): break
                if pg.locator('[data-ptbid]').count(): pg.locator('[data-ptbid]').first.click()
                elif pg.locator('[data-ptc]:not([disabled])').count(): pg.locator('[data-ptc]:not([disabled])').first.click()
                pg.wait_for_timeout(350)
            if not pg.evaluate("['between', 'over'].includes(UI_DEBUG.ptNow.state().phase)"): errors.append(f'{name}: a hand of Pitch did not finish')
            shot_loc(pg, pg.locator('.ptpanel'), f'{SHOTS}/{name}_5gr9_pitch.png'); pg.click('#ptx'); pg.wait_for_timeout(200); pg.evaluate("document.body.classList.remove('calm')")
            pg.evaluate("SIM.S.people[SIM.S.captain].cr = Math.max(60, SIM.S.people[SIM.S.captain].cr); GROOM.current().use('arcade2')"); pg.wait_for_selector('.slpanel', timeout=9000)   # v0.223: the slot machines
            pg.click('[data-slbet="2"]')
            pg.click('#slgo'); pg.wait_for_function("UI_DEBUG.slNow && !UI_DEBUG.slNow.state().spinning && UI_DEBUG.slNow.state().last !== null", timeout=20000)
            pg.click('[data-slm="1"]'); pg.click('#slgo'); pg.wait_for_function("!UI_DEBUG.slNow.state().spinning", timeout=20000)
            shot_loc(pg, pg.locator('.slpanel'), f'{SHOTS}/{name}_5gr10_slots.png'); pg.click('#slx'); pg.wait_for_timeout(200)
            for sx in (3.0, 4.2, -1.0, 0.2):   # v0.233: sit on a sofa (whichever seat is free)
                pg.evaluate(f"GROOM.current().place({sx}, -4.1)"); pg.wait_for_timeout(500); pg.keyboard.press('e'); pg.wait_for_timeout(300)
                if pg.evaluate("GROOM.current().debug().me.sit"): break
            if not pg.evaluate("GROOM.current().debug().me.sit"): errors.append(f'{name}: could not sit on the sofa')
            pg.keyboard.press('w'); pg.wait_for_timeout(200)
            pg.click('#grlist'); pg.wait_for_selector('#grlisth', timeout=9000)
            if pg.locator('[data-grgo]').count() < 3: errors.append(f'{name}: the In the room list is missing things')
            pg.click('#grleave'); pg.wait_for_timeout(500)
            if pg.locator('.groom').count(): errors.append(f'{name}: leaving the Game Room did not close it')
            pg.evaluate("(() => { if (window._grType) { const r = SIM.S.rooms.find(x => x.uid === window._grType[0]); r.type = window._grType[1]; } })()")
        except Exception as ex: errors.append(f'{name}: Game Room: {str(ex)[:200]}')
        if pg.locator('.groom').count(): pg.evaluate("GROOM.current() && GROOM.current().close()")

def seg_records_animals(pg, name):
    pg.evaluate("SIM.advance(SIM.DAY * 3)"); pg.click('[data-lseg="records"]'); pg.wait_for_timeout(200)   # v0.197: Records
    if pg.locator('#reclist li').count() < 10: errors.append(f'{name}: Records stats list is empty')
    pg.fill('#recq', 'meals'); pg.wait_for_timeout(500)
    if pg.locator('#reclist li').count() != 1: errors.append(f'{name}: Records search did not filter ({pg.locator("#reclist li").count()})')
    pg.screenshot(path=f'{SHOTS}/{name}_5r_records.png', full_page=False)
    pg.click('[data-recseg="graphs"]'); pg.wait_for_timeout(200)
    if pg.locator('svg.recgraph').count() < 1: errors.append(f'{name}: Records graph missing')
    else: pg.screenshot(path=f'{SHOTS}/{name}_5r_graph.png', full_page=False)
    for sg in ['hall', 'chron', 'gens', 'lives']: pg.click(f'[data-recseg="{sg}"]'); pg.wait_for_timeout(150)
    pg.locator('[data-life]').first.click(); pg.wait_for_timeout(300)
    if pg.locator('.lifeline li').count() < 1: errors.append(f'{name}: life story is empty')
    else: shot_loc(pg, pg.locator('.sheet').first, f'{SHOTS}/{name}_5r_life.png')
    pg.click('#sheetclose'); pg.wait_for_timeout(200); pg.evaluate("UI_DEBUG.recSeg = 'stats'; UI_DEBUG.recQ = ''")
    dead = pg.evaluate("(() => { SIM.D.rec.memory.lastWordsChance = 1; const q = SIM.S.order.map(id => SIM.S.people[id]).find(x => x && !x.isCaptain && x.state === 'asleep'); if (!q) return null; SIM.kill(q, 'of old age'); return q.id; })()")   # v0.198: memory on the card (a sleeper, so the crew stays whole for later steps)
    if dead:
        pg.evaluate(f"UI_DEBUG.openPerson('{dead}')"); pg.wait_for_timeout(300)
        if 'Remembered and kept' not in pg.inner_text('.sheet'): errors.append(f'{name}: no memory section on a dead person’s card')
        else: shot_loc(pg, pg.locator('.sheet').first, f'{SHOTS}/{name}_5r_memory.png')
        pg.click('#sheetclose'); pg.wait_for_timeout(200)
    pg.click('[data-lseg="log"]'); pg.click('[data-tab="crew"]'); pg.wait_for_timeout(150)
    pg.evaluate("SIM.S.cfg.sickness = 'mild'")
    sk = pg.evaluate("(() => { const q = SIM.S.order.map(id => SIM.S.people[id]).find(x => x && !x.isCaptain && x.state === 'active'); if (!q || !SIM.infect(q, 'void_flu', 'test')) return null; q.ill.stage = 'sick'; q.ill.until = SIM.S.t + SIM.DAY * 3; q.ill.contacts = [SIM.S.captain]; return q.id; })()")   # v0.200: Health
    if sk:
        pg.click('[data-csub="health"]'); pg.wait_for_timeout(200)
        if pg.locator(f'[data-hlq="{sk}"]').count() < 1: errors.append(f'{name}: Health does not list the sick')
        else:
            pg.click(f'[data-hltr="{sk}"]'); pg.wait_for_timeout(150); pg.click(f'[data-hlq="{sk}"]'); pg.wait_for_timeout(200)
            if not pg.evaluate(f"SIM.S.people['{sk}'].quarantine"): errors.append(f'{name}: quarantine button did not work')
            pg.screenshot(path=f'{SHOTS}/{name}_5h_health.png', full_page=False)
        pg.evaluate(f"(() => {{ const q = SIM.S.people['{sk}']; delete q.ill; q.quarantine = false; }})()"); pg.click('[data-csub="people"]'); pg.wait_for_timeout(150)
    pg.evaluate("SIM.S.cfg.sickness = 'off'")
    pg.evaluate("const c = SIM.S.people[SIM.S.captain]; SIM.dose(c, 'abyssal', 'legs', 105); SIM.dose(c, 'volcanic', 'arms', 105); SIM.dose(c, 'bioelectric', 'head', 105); SIM.dose(c, 'fungal', 'torso', 62)")
    pg.click(f'[data-person="{pg.evaluate("SIM.S.captain")}"]'); pg.wait_for_selector('text=Body changes')
    shot_loc(pg, pg.locator('.bodyfig'), f'{SHOTS}/{name}_5c_body.png')
    pg.screenshot(path=f'{SHOTS}/{name}_5c_changes.png', full_page=True); pg.keyboard.press('Escape')
    pg.click('[data-tab="ship"]'); pg.wait_for_timeout(600)
    if pg.evaluate('V3D.ok'): shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_5d_figures.png')
    pg.click('[data-tab="crew"]')
    # animals: thaw chickens and dogs into a pen, adopt a dog
    pg.evaluate("SIM.S.res.metals = 3000; SIM.S.res.parts = 500; SIM.S.res.medicine = 50; let sp=null; for (let y=11;y<=12&&!sp;y++) for (let x=8;x<=24&&!sp;x++) if (!SIM.canBuild('husbandry',x,y,{})) sp=[x,y]; SIM.build('husbandry',sp[0],sp[1],{}); SIM.S.rooms.forEach(r=>{r.built=true}); SIM.relink()")
    pg.click('[data-tab="crew"]'); pg.click('[data-csub="animals"]'); pg.wait_for_selector('[data-thaw="chicken"]')
    if 'Labs' not in pg.inner_text('main'): errors.append(f'{name}: no lab board')
    pg.click('[data-thaw="chicken"]'); pg.click('[data-thaw="dog"]')
    if pg.evaluate("SIM.S.herds.length") != 2: errors.append(f'{name}: thawing failed')
    # v0.176: the wide-screen Animals screen: a list on the left, the chosen line on the right
    if pg.locator('.angrid [data-ansel]').count() < 2: errors.append(f'{name}: the animal list is missing')
    did = pg.evaluate("SIM.S.herds.find(h => h.sp === 'dog').id"); pg.click(f'[data-ansel="h:{did}"]'); pg.wait_for_timeout(150)
    # v0.346: the animals you've picked, live, where they live; one view, kept from redraw to redraw
    if pg.locator('#penbox canvas').count() != 1: errors.append(f'{name}: no live picture of the picked herd')
    else:
        pv = pg.evaluate("(() => { const d = UI_DEBUG.penV.debug(), h = SIM.S.herds.find(x => x.sp === 'dog'); return [d.kind, d.n, SIM.habitat.placeOf(h), h.count]; })()")
        if pv[0] != pv[2] or pv[1] < 1 or pv[1] > max(1, pv[3]): errors.append(f'{name}: the live picture shows the wrong home or number: {pv}')
        pg.evaluate("window.__pv = document.querySelector('#penbox canvas'); UI_DEBUG.renderAll()"); pg.wait_for_timeout(150)
        if not pg.evaluate("document.querySelector('#penbox canvas') === window.__pv"): errors.append(f'{name}: the live picture is rebuilt on every redraw')
    if 'Family' not in pg.inner_text('.anright') or 'seed vault' not in pg.inner_text('.anright'): errors.append(f'{name}: the family card is missing')
    pg.click('[data-anf="pet"]'); pg.wait_for_timeout(100)
    if pg.locator('.anlist [data-ansel^="h:"]').count(): errors.append(f'{name}: the Pets filter still lists herds')
    pg.click('[data-anf="all"]'); pg.click(f'[data-ansel="h:{did}"]'); pg.wait_for_timeout(100)
    pg.screenshot(path=f'{SHOTS}/{name}_5e_animals_new.png', full_page=True); no_overflow(pg, name, 'animals new')
    pg.click('[data-adopt]')
    if not pg.evaluate("SIM.S.order.some(id => SIM.S.people[id].pet)"): errors.append(f'{name}: adopting failed')
    pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
    pg.click('[data-favor]')
    hid = pg.evaluate("SIM.S.herds.find(h => h.sp === 'chicken').id"); pg.click(f'[data-ansel="h:{hid}"]'); pg.wait_for_timeout(100)
    pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
    pg.fill(f'#cap{hid}', '6'); pg.click(f'[data-hrule="{hid}"]'); pg.wait_for_timeout(100)
    if pg.evaluate(f"SIM.S.herds.find(h => h.id === {hid}).cap") != 6: errors.append(f'{name}: herd size limit not set')
    pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
    f0 = pg.evaluate("SIM.S.res.food"); pg.click(f'[data-cull="{hid}"]'); pg.wait_for_timeout(100)
    if pg.evaluate("SIM.S.res.food") <= f0: errors.append(f'{name}: slaughter did nothing')
    no_overflow(pg, name, 'animals')
    pg.screenshot(path=f'{SHOTS}/{name}_5f_animals.png', full_page=True)
    pg.click('#anlayout'); pg.wait_for_timeout(150)
    if pg.locator('.angrid').count() or pg.locator(f'[data-cull="{hid}"]').count() < 1: errors.append(f'{name}: Old layout did not switch back')
    pg.click('#anlayout'); pg.wait_for_timeout(150)
    pg.evaluate("SIM.S.labJobs = [{ id: 99901, kind: 'cross', a: 1, b: 2, label: 'Test × cross', stage: 'gestation', since: SIM.S.t - SIM.DAY, until: SIM.S.t + 3 * SIM.DAY, size: 2, fertile: true }]")   # v0.177
    pg.click('[data-csub="animals"]'); pg.wait_for_timeout(150)
    if pg.locator('#labjobs').count() < 1 or 'Gestation' not in pg.inner_text('#labjobs'): errors.append(f'{name}: the lab jobs card is missing')
    pg.evaluate("SIM.S.labJobs = []")
    pg.evaluate(f"SIM.S.loose = [{{ id: 99902, label: 'Obsidian goat', from: {hid}, since: SIM.S.t, hues: ['#1a1418','#ff6a2a','#ff9ad8'], look: {{ body: 'round', limbs: 'legs', n: 4, eyes: 2, extras: ['shards','vents'] }}, size: 2 }}]")   # v0.181
    pg.click('[data-csub="animals"]'); pg.wait_for_timeout(150)
    if pg.locator('[data-recap]').count() < 1: errors.append(f'{name}: the loose monster card is missing')
    pg.evaluate("SIM.S.loose = []")
    pg.click('[data-csub="animals"]'); pg.wait_for_timeout(150)   # v0.183/v0.184: tank and protocol book
    t = pg.inner_text('#main')
    if 'Gestation tank' not in t or 'Protocols' not in t: errors.append(f'{name}: the gestation tank or protocol book is missing')
    pg.click('[data-csub="people"]')
    # captain's quarters with decor; pens on the deck show animals
    pg.evaluate("let sp=null; for (let y=11;y<=13&&!sp;y++) for (let x=6;x<=25&&!sp;x++) if (!SIM.canBuild('captains_quarters',x,y,{})) sp=[x,y]; if (sp) { SIM.build('captains_quarters',sp[0],sp[1],{}); SIM.S.rooms.forEach(r=>{r.built=true}); SIM.relink(); SIM.S.res.organics = 50; }")
    cq = pg.evaluate("(SIM.S.rooms.find(r => r.type === 'captains_quarters') || {}).uid")
    if cq:
        pg.click('[data-tab="ship"]'); pg.click('[data-dk="0"]'); pg.click(f'[data-room="{cq}"]'); pg.wait_for_selector('#rdecgo')
        pg.select_option('#rdecadd', index=0); pg.click('#rdecgo')
        if pg.evaluate(f"(SIM.S.rooms.find(r => r.uid === {cq}).decor || []).length") != 1: errors.append(f'{name}: adding decor failed')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        if pg.evaluate('V3D.ok'): shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_5g_pens.png')
    else: errors.append(f'{name}: no room for the captain\'s quarters in the test')
    pg.click('[data-tab="crew"]')

def seg_codex_factions(pg, name):
    # the codex: reveal the home worlds' life and look
    pg.evaluate("for (const p of SIM.S.map.systems[0].planets.slice(2)) { p.scan = 2; SIM.faunaOf(p).forEach((x, i) => { x.known = 1 + (i % 3); }); }")
    pg.evaluate("const h = SIM.S.herds.find(q => q.sp === 'dog'), d = SIM.herdDef(h); SIM.S.genes['hybrid:hybrid:test'] = { kind: 'hybrid', label: 'Testbeast', hybrid: Object.assign({}, d, { family: 'hybrid:test', fertile: false, parents: ['Dog', 'Goat'], gen: 2 }) }")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="codex"]'); pg.wait_for_timeout(200)
    if pg.locator('[data-bname="hybrid:hybrid:test"]').count() != 1: errors.append(f'{name}: no Our breeds section in the Codex')
    else:
        pg.fill('[data-bname="hybrid:hybrid:test"]', 'Dogoat'); pg.click('[data-brename="hybrid:hybrid:test"]'); pg.wait_for_timeout(100)
        if pg.evaluate("SIM.S.genes['hybrid:hybrid:test'].label") != 'Dogoat': errors.append(f'{name}: naming a breed failed')
        pg.screenshot(path=f'{SHOTS}/{name}_5v_breeds.png', full_page=False)
    pg.evaluate("delete SIM.S.genes['hybrid:hybrid:test']")
    if pg.locator('[data-sphunt]').count() < 1: errors.append(f'{name}: codex shows no species')
    no_overflow(pg, name, 'codex')
    pg.screenshot(path=f'{SHOTS}/{name}_5e_codex.png', full_page=True)
    # peoples: pretend we can talk with the Thallin, check the consequences card, answer a Poignant hail
    pg.evaluate("const st = SIM.S.peoples.thallin; st.contact = 3; st.attitude = 20; SIM.S.encounter = { kind: 'poignant', sys: SIM.S.map.here, day: 0 }")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="peoples"]'); pg.wait_for_selector('[data-enc]')
    no_overflow(pg, name, 'peoples')
    pg.screenshot(path=f'{SHOTS}/{name}_5h_peoples.png', full_page=True)
    # v0.138: factions: find every place in a system, open the Factions view and a faction's card
    pg.evaluate("for (const sy of SIM.S.map.systems) for (const v of SIM.villagesIn(sy.id)) SIM.discoverVillage(v, 'scan', true)")
    pg.click('[data-msub="factions"]'); pg.wait_for_selector('#facsys')
    if pg.locator('#facland [data-faction]').count() != 3: errors.append(f'{name}: Landfall does not show its three factions')
    if pg.locator('#facsys [data-faction]').count() < 3: errors.append(f'{name}: no factions by system')
    if pg.locator('#facpowers svg.pbadge').count() < 1: errors.append(f'{name}: no Power badges')
    no_overflow(pg, name, 'factions')
    pg.screenshot(path=f'{SHOTS}/{name}_5h2_factions.png', full_page=True)
    pg.locator('#facsys [data-faction]').first.click(); pg.wait_for_timeout(250)
    if 'Your standing' not in pg.evaluate("(document.querySelector('.sheet') || document.body).textContent"): errors.append(f'{name}: the faction card did not open')
    pg.screenshot(path=f'{SHOTS}/{name}_5h3_faction.png', full_page=True)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    # v0.139: a market: go where a place makes something, buy, check the hold, send food to the galley
    here0 = pg.evaluate("SIM.S.map.here")
    vid = pg.evaluate("(() => { for (const sy of SIM.S.map.systems) for (const v of SIM.villagesIn(sy.id)) { const m = SIM.marketOf(v.id); if (m && m.rows.some(r => r.made && !r.banned && r.G.group !== 'contraband')) { SIM.S.map.here = sy.id; SIM.S.map.trip = null; SIM.S.peoples[v.pid] = Object.assign(SIM.S.peoples[v.pid] || {}, { contact: 3 }); SIM.econ().treasury += 2000; return v.id; } } return ''; })()")
    if vid:
        pg.evaluate("id => UI_DEBUG.openMarket(id)", vid); pg.wait_for_timeout(300)
        b1 = pg.locator('.sheet [data-mbuy]:not([disabled])').first
        if not b1.count(): errors.append(f'{name}: the market has nothing to buy')
        else:
            b1.click(); pg.wait_for_timeout(250)
            if pg.evaluate("SIM.cargoUsed()") < 1: errors.append(f'{name}: buying in the market did nothing')
        no_overflow(pg, name, 'market')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        pg.evaluate("id => UI_DEBUG.openBoard(id)", vid); pg.wait_for_timeout(300)   # v0.141: the job board
        tk = pg.locator('.sheet [data-jtake]:not([disabled])').first
        if tk.count():
            tk.click(); pg.wait_for_timeout(250)
            if pg.evaluate("SIM.fjobs().active.length") < 1: errors.append(f'{name}: taking a job did nothing')
        no_overflow(pg, name, 'job board')
        pg.screenshot(path=f'{SHOTS}/{name}_5h5_board.png', full_page=True)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        eid = pg.evaluate("(SIM.engineersIn('')[0] || {}).id || ''")   # v0.142: an engineer's workshop
        if not eid: errors.append(f'{name}: the galaxy has no engineers')
        else:
            pg.evaluate("id => UI_DEBUG.openEngineer(id)", eid); pg.wait_for_timeout(300)
            if 'Mk IV plans for' not in pg.evaluate("(document.querySelector('.sheet') || document.body).textContent"): errors.append(f'{name}: the engineer sheet did not open')
            no_overflow(pg, name, 'engineer')
            pg.screenshot(path=f'{SHOTS}/{name}_5h6_engineer.png', full_page=True)
        pg.screenshot(path=f'{SHOTS}/{name}_5h4_market.png', full_page=True)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)   # v0.143: trouble and wanted
    pg.evaluate("(() => { const f = SIM.factionsIn(SIM.S.map.here).map(x => x.f).find(x => !x.fixed); if (!f) return; SIM.crime('raid', f.id, { seen: true }); SIM.addThreat({ kind: 'patrol', f: f.id, fname: f.name, tier: 1, text: 'A test patrol: Space → Factions.' }); SIM.econ().treasury += 500; })()")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="factions"]'); pg.wait_for_timeout(400)
    if pg.locator('#threats [data-thr]').count():
        if not pg.locator('#wanted').count(): errors.append(f'{name}: no Wanted card with a bounty on us')
        pg.screenshot(path=f'{SHOTS}/{name}_5h7_trouble.png', full_page=True)
        pg.locator('#threats [data-thr$=":pay"]').first.click(); pg.wait_for_timeout(300)
        if pg.evaluate("SIM.threats().length"): errors.append(f'{name}: paying the patrol did not end the threat')
    pg.evaluate("SIM.S.bounties = []; SIM.S.threats = []")
    # v0.151: our trail and an investigator
    pg.evaluate("(() => { for (const sy of SIM.S.map.systems) { if (sy.id === SIM.D.cluster.home.id) continue; const f = SIM.factionsIn(sy.id).map(x => x.f).find(x => !x.fixed); if (!f) continue; for (let k = 0; k < 8; k++) SIM.trailAdd('raid', f.id, sy.id, true, 1); SIM.invDay(); return; } })()")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="factions"]'); pg.wait_for_timeout(400)
    if not pg.evaluate("SIM.invs().length"): errors.append(f'{name}: a hot trail brought no investigator')
    else:
        if pg.locator('#investigators [data-inv]').count() < 3: errors.append(f'{name}: no investigator card with choices')
        pg.screenshot(path=f'{SHOTS}/{name}_5h8_trail.png', full_page=True)
        pg.locator('#investigators [data-inv$=":scare"]').first.click(); pg.wait_for_timeout(300)
    pg.evaluate("SIM.S.inv = []; SIM.S.trail = {}; SIM.S.bounties = []; SIM.S.threats = []")
    # v0.155: pulled out of transit by a hunter; the give-up menu
    ixid = pg.evaluate("""(() => { for (const sy of SIM.S.map.systems) { if (sy.id === SIM.D.cluster.home.id) continue; const f = SIM.factionsIn(sy.id).map(x => x.f).find(x => !x.fixed); if (!f) continue;
      SIM.crime('raid', f.id, { seen: true, sys: sy.id }); SIM.S.map.trip = { from: SIM.S.map.here, to: sy.id, start: SIM.S.t, end: SIM.S.t + 4 * SIM.DAY }; const R = SIM.ixRisk(); const o = R && R.list.find(x => x.by === 'hunter'); const t = o && SIM.interdict(o); return t ? t.id : ''; } return ''; })()""")
    if not ixid: errors.append(f'{name}: could not set up an interdiction')
    else:
        pg.wait_for_timeout(800); pg.click('[data-tab="missions"]'); pg.click('[data-msub="factions"]'); pg.wait_for_timeout(400)
        if pg.locator(f'[data-thr^="{ixid}:"]').count() < 5: errors.append(f'{name}: the interdiction has too few choices')
        pg.screenshot(path=f'{SHOTS}/{name}_5h7_interdict.png', full_page=True)
        pg.locator(f'[data-thr="{ixid}:surrender"]').click(); pg.wait_for_timeout(300)
        if pg.locator('.sheet [data-sur]').count() < 4: errors.append(f'{name}: the give-up menu is short')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        pg.locator(f'[data-thr="{ixid}:pay"]').click(); pg.wait_for_timeout(300)
        if pg.evaluate("SIM.threats().some(t => t.kind === 'interdict')"): errors.append(f'{name}: paying the hunter did not end the interdiction')
    pg.evaluate("SIM.S.map.trip = null; SIM.S.bounties = []; SIM.S.threats = []; UI_DEBUG.paused = false")
    # v0.164: someone held: a breakout to plan where they're kept
    hq = pg.evaluate("(() => { const q = SIM.S.order.map(id => SIM.S.people[id]).find(p => p.state === 'asleep'); if (!q) return ''; q.state = 'departed'; q.held = { f: 'nobody_fac', fname: 'the Test Guard', fate: 'prison', at: SIM.S.t, until: SIM.S.t + 100 * SIM.DAY, ransom: 4500 }; const c = SIM.breakoutFor(q); return c ? q.id : ''; })()")
    if not hq: errors.append(f'{name}: could not set up someone held')
    else:
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="factions"]'); pg.wait_for_timeout(400)
        if pg.locator('[data-breakgo]').count() < 1: errors.append(f'{name}: no Plan a breakout for someone held: ' + (pg.inner_text('#heldcard')[:200] if pg.locator('#heldcard').count() else 'no held card'))
        else:
            pg.locator('[data-breakgo]').first.click(); pg.wait_for_timeout(500)
            if pg.locator('#tipcard').count(): pg.click('#tipok'); pg.wait_for_timeout(200)
            if pg.evaluate("(UI_DEBUG.mission || {}).type") != 'breakout' or pg.locator('#mgo').count() < 1: errors.append(f'{name}: Plan a breakout did not open the mission')
        pg.evaluate(f"(() => {{ const q = SIM.S.people['{hq}']; q.held = null; q.state = 'asleep'; SIM.S.contracts = (SIM.S.contracts || []).filter(c => c.pid !== '{hq}'); UI_DEBUG.mission = null; }})()")
    # v0.165: fronts
    home0 = pg.evaluate("(() => { const h = SIM.S.map.here, o = SIM.S.map.systems.find(q => q.id !== SIM.D.cluster.home.id && SIM.factionsIn(q.id).length); if (!o) return ''; SIM.S.map.here = o.id; SIM.econ().treasury += 20000; UI_DEBUG.renderAll(); return h; })()")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="factions"]'); pg.wait_for_timeout(400)
    if pg.locator('#frontscard').count() < 1: errors.append(f'{name}: no Fronts card')
    else:
        pg.fill('#frname', 'Blue Lantern'); pg.click('#frgo'); pg.wait_for_timeout(400)
        if pg.locator('#tipcard').count(): pg.click('#tipok'); pg.wait_for_timeout(200)
        if pg.evaluate("SIM.fronts().length") != 1: errors.append(f'{name}: setting up a front failed: ' + pg.inner_text('#frontscard')[:200])
        elif pg.locator('#frontscard [data-asfront]').count() < 1: errors.append(f'{name}: no Do it as choice')
        else:
            fid = pg.evaluate("SIM.fronts()[0].id"); pg.select_option('#frontscard [data-asfront]', fid); pg.wait_for_timeout(300)
            if pg.evaluate("SIM.S.asFront") != fid: errors.append(f'{name}: Do it as did not pick the front')
            no_overflow(pg, name, 'fronts')
            # v0.168: a headquarters ship for the front
            pg.evaluate("Object.assign(SIM.S.res, { metals: 9000, parts: 9000, silicates: 9000 }); SIM.econ().treasury += 20000; UI_DEBUG.renderAll()")
            pg.click('[data-msub="factions"]'); pg.wait_for_timeout(300)
            if pg.locator('#frontscard [data-hqset]').count() < 1: errors.append(f'{name}: no Get it a ship on the front')
            else:
                pg.locator('#frontscard [data-hqset]').first.click(); pg.wait_for_selector('#hqgo')
                if pg.locator('#tipcard').count(): pg.click('#tipok'); pg.wait_for_timeout(200)
                if pg.locator('[data-hqlay]').count() != 3: errors.append(f'{name}: the ship setup should offer three layouts')
                pg.locator('[data-hqlay="twin"]').click(); pg.wait_for_timeout(200); pg.fill('#hqnm', 'Lamplighter'); no_overflow(pg, name, 'hq setup')
                pg.screenshot(path=f'{SHOTS}/{name}_5h10_hqsetup.png', full_page=False)
                pg.click('#hqgo'); pg.wait_for_timeout(2500)
                hq = pg.evaluate("(() => { const F = SIM.fronts()[0]; return F && F.ship && SIM.S.localSt && SIM.S.localSt[F.ship] ? F.ship : ''; })()")
                if not hq: errors.append(f'{name}: setting up the headquarters ship failed')
                else:
                    pg.click('[data-msub="factions"]'); pg.wait_for_timeout(300)
                    if pg.locator('[data-hqcrew]').count() < 1: errors.append(f'{name}: no Crew button for the front ship')
                    else:
                        pg.locator('[data-hqcrew]').first.click(); pg.wait_for_timeout(500)
                        if pg.locator('#tipcard').count(): pg.click('#tipok'); pg.wait_for_timeout(200)
                        if pg.locator('[data-pk^="hqsend:"]').count() < 1: errors.append(f'{name}: the crew window has no people to send')
                        else:
                            aw = pg.evaluate("(() => { const p = SIM.S.order.map(id => SIM.S.people[id]).find(q => q.state === 'active' && !q.isCaptain && SIM.S.heir !== q.id); return p ? [p.id, SIM.fullName(p)] : null; })()")
                            if aw: pg.fill('[data-pkq="hqsend"]', aw[1]); pg.wait_for_timeout(600); pg.locator(f'[data-pk="hqsend:{aw[0]}"]').click(); pg.wait_for_timeout(300); pg.click('#hqsgo'); pg.wait_for_timeout(600)   # awake: sleepers need a cryo bay
                            if not pg.evaluate("SIM.S.order.some(id => (SIM.S.people[id].fleet || {}).status === 'hq')"): errors.append(f'{name}: nobody crossed to the front ship')
                        no_overflow(pg, name, 'hq crew'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
                    pg.click('[data-msub="factions"]'); pg.wait_for_timeout(300)
                    if pg.locator('[data-hqhelm]').count() < 1: errors.append(f'{name}: no Take the helm for the front ship')
                    else:
                        pg.locator('[data-hqhelm]').first.click(); pg.wait_for_timeout(2500)
                        if pg.locator('#helmbar').count() < 1 or pg.evaluate("SIM.S.hqShip ? SIM.S.hqShip.layout : ''") != 'twin': errors.append(f'{name}: could not take the helm of the front ship')
                        else:
                            if pg.evaluate("SIM.S.order.some(id => SIM.S.people[id].state === 'asleep')"): errors.append(f'{name}: the front ship has sleepers aboard')
                            if pg.evaluate("SIM.vesselKind() !== 'front' || /Only/.test(SIM.canBuild('safe_house', 0, 0, {}) || '')"): errors.append(f'{name}: the front ship cannot build its special rooms')
                            pg.click('#helmback'); pg.wait_for_timeout(2000)
                    # v0.173: a ground headquarters (the pilot)
                    pg.click('[data-tab="missions"]'); pg.click('[data-msub="factions"]'); pg.wait_for_timeout(300)
                    if pg.locator('#frontscard [data-gset]').count() < 1: errors.append(f'{name}: no ground headquarters option on the front')
                    else:
                        pg.locator('#frontscard [data-gset]').first.click(); pg.wait_for_selector('#ggo')
                        if pg.locator('#tipcard').count(): pg.click('#tipok'); pg.wait_for_timeout(200)
                        if pg.locator('input[name="gwhere"]').count() < 1: errors.append(f'{name}: nowhere offered for a ground headquarters: ' + pg.inner_text('.sheet')[:200])
                        else:
                            pg.locator('[data-gsize="medium"]').click(); pg.wait_for_timeout(200); pg.fill('#gnm', 'Lantern House'); no_overflow(pg, name, 'ground setup'); pg.click('#ggo'); pg.wait_for_timeout(2500)
                            gh = pg.evaluate("(() => { const F = SIM.fronts()[0]; return F && F.ground && SIM.S.localSt[F.ground] ? F.ground : ''; })()")
                            if not gh: errors.append(f'{name}: setting up the ground headquarters failed')
                            else:
                                pg.click('[data-msub="factions"]'); pg.wait_for_timeout(300); pg.locator(f'[data-hqhelm="{gh}"]').first.click(); pg.wait_for_timeout(2500)
                                if not pg.evaluate("!!(SIM.S.hqShip && SIM.S.hqShip.ground)"): errors.append(f'{name}: could not take charge of the ground headquarters')
                                else:
                                    pg.click('[data-tab="ship"]'); pg.wait_for_timeout(400)
                                    if pg.locator('[data-ext]').count(): pg.click('[data-ext]'); pg.wait_for_timeout(1500); shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_5h11_ground_hq.png')
                                    pg.click('#helmback'); pg.wait_for_timeout(2000)
                                pg.evaluate(f"(() => {{ delete SIM.S.localSt['{gh}']; }})()")
                    pg.evaluate(f"(() => {{ delete SIM.S.localSt['{hq}']; }})()")
        # v0.171: a smuggling run from the front's services
        if pg.evaluate("SIM.fronts().length"):
            pg.evaluate("(() => { const F = SIM.fronts()[0], o = SIM.S.map.systems.find(q => q.id !== F.hq && q.id !== SIM.D.cluster.home.id); F.presence = { [o.id]: { p: 50, t: SIM.S.t } }; F.dormant = false; UI_DEBUG.frSvc = F.id; UI_DEBUG.renderAll(); })()")
            pg.click('[data-tab="missions"]'); pg.click('[data-msub="factions"]'); pg.wait_for_timeout(300)
            if pg.locator('[data-frrt]').count() < 1: errors.append(f'{name}: no Start the run in the front services')
            else:
                pg.locator('[data-frrt]').first.click(); pg.wait_for_timeout(300)
                if pg.evaluate("(SIM.fronts()[0].routes || []).length") != 1: errors.append(f'{name}: starting a smuggling run failed')
                no_overflow(pg, name, 'front services')
        if pg.locator('#polcard').count() < 1: errors.append(f'{name}: no Politics card')   # v0.172
        else: no_overflow(pg, name, 'politics')
        pg.evaluate("(() => { SIM.S.fronts = []; SIM.S.asFront = null; })()")
    if home0: pg.evaluate(f"SIM.S.map.here = '{home0}'")
    if pg.locator('[data-cargochip]').count():   # v0.157: the cargo chip opens the hold
        pg.locator('[data-cargochip]').first.click(); pg.wait_for_timeout(500)
        if not pg.evaluate("!!(document.querySelector('#cargobox') && document.querySelector('#cargobox').open)"): errors.append(f'{name}: the cargo chip did not open the hold')
    else: errors.append(f'{name}: no cargo chip in the top bar')
    if vid:   # v0.147: buying in, and the galaxy market
        svid = pg.evaluate("(() => { for (const sy of SIM.S.map.systems) { if (sy.id === SIM.D.cluster.home.id) continue; for (const v of SIM.villagesIn(sy.id)) if (SIM.factionsAt(v.id).length && !SIM.isRuined(v.id)) return v.id; } return ''; })()")
        pg.evaluate("id => UI_DEBUG.openStakes(id)", svid); pg.wait_for_timeout(300)
        if pg.locator('.sheet [data-stk]').count() < 2: errors.append(f'{name}: the buy-in sheet has no stakes')
        no_overflow(pg, name, 'stakes')
        pg.screenshot(path=f'{SHOTS}/{name}_5h9_stakes.png', full_page=True)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="market"]'); pg.wait_for_selector('#mktable')
        if pg.locator('#mktable li').count() < 40: errors.append(f'{name}: the galaxy market lists too few goods')
        if not pg.locator('#exch').count(): errors.append(f'{name}: no Exchange on the market screen')   # v0.148
        no_overflow(pg, name, 'galaxy market')
        pg.screenshot(path=f'{SHOTS}/{name}_5h10_gmarket.png', full_page=True)
    if vid:   # v0.145: the shady side of a place
        pg.evaluate("id => UI_DEBUG.openShady(id)", vid); pg.wait_for_timeout(300)
        if pg.locator('.sheet [data-shady]').count() < 6: errors.append(f'{name}: the shady sheet is missing options')
        no_overflow(pg, name, 'shady')
        pg.screenshot(path=f'{SHOTS}/{name}_5h8_shady.png', full_page=True)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    pg.evaluate("h => { SIM.S.map.here = h; SIM.cargo().grains = 6; }", here0)
    pg.click('[data-tab="ship"]'); pg.wait_for_timeout(400); pg.evaluate("document.querySelectorAll('#statusbox details').forEach(d => d.open = true)")
    pg.evaluate("SIM.S.seedYard = { name: 'Sprout', start: SIM.S.t - 3 * SIM.DAY, until: SIM.S.t + 3 * SIM.DAY, ready: false }; UI_DEBUG.renderAll()"); pg.wait_for_timeout(300)   # v0.152
    if pg.locator('#seedstat').count() < 1 or '%' not in pg.inner_text('#seedstat'): errors.append(f'{name}: the seed ship under construction is not in Ship status')
    pg.evaluate("SIM.S.seedYard = null; UI_DEBUG.renderAll()")
    if not pg.locator('#cargobox [data-cgo="stores:grains"]').count(): errors.append(f'{name}: the cargo hold has no galley button')
    else:
        pg.evaluate("document.querySelector('#cargobox [data-cgo=\"stores:grains\"]').click()"); pg.wait_for_timeout(250)   # the side column can be covered on wide screens
        if pg.evaluate("SIM.cargo().grains || 0"): errors.append(f'{name}: sending grains to the galley did nothing')
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="peoples"]'); pg.wait_for_selector('[data-enc]')
    pg.click('[data-share="thallin"]')
    pg.wait_for_timeout(200)
    pg.click('[data-enc="talk"]')
    if pg.evaluate("!!SIM.S.encounter"): errors.append(f'{name}: answering the hail failed')

def seg_aliens_council(pg, name):
    # alien crew: a Poignant volunteer (no craft needed for a fleet people), plus a Thallin to check how other bodies draw
    home = pg.evaluate("SIM.S.map.here")
    pg.evaluate("UI_DEBUG.paused = true; const st = SIM.S.peoples.poignant; st.contact = 3; st.attitude = 40; st.nextOffer = 0; st.offer = null; SIM.S.map.here = st.base; SIM.advance(SIM.DAY)")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="peoples"]')
    if pg.locator('[data-recruit="poignant"]').count() != 1: errors.append(f'{name}: no Poignant volunteer offered')
    else:
        pg.screenshot(path=f'{SHOTS}/{name}_5i_volunteer.png', full_page=True)
        n0 = pg.evaluate("SIM.aliensOf('poignant').length"); pg.click('[data-recruit="poignant"]'); pg.wait_for_timeout(150)
        if pg.evaluate("SIM.aliensOf('poignant').length") != n0 + 1: errors.append(f'{name}: recruiting failed: ' + pg.evaluate("SIM.canRecruit('poignant')"))
    pg.evaluate(f"SIM.S.map.here = '{home}'; const src = SIM.S.people[SIM.S.order[1]]; SIM.S.people.xT = Object.assign(JSON.parse(JSON.stringify(src)), {{ id: 'xT', species: 'thallin', look: null, state: 'active', duty: null, name: {{ first: 'Vess', last: 'of the Veil' }}, pet: null }}); SIM.S.order.push('xT')")
    pg.click('[data-tab="crew"]'); pg.click('[data-csub="people"]'); pg.wait_for_selector('[data-person="xT"]')
    no_overflow(pg, name, 'alien crew')
    pg.click('[data-person="xT"]'); pg.wait_for_selector('#pfreeze')
    pg.screenshot(path=f'{SHOTS}/{name}_5j_alien.png', full_page=True)
    pg.click('#pfreeze'); pg.wait_for_timeout(150)
    if pg.evaluate("SIM.S.people.xT.state") != 'asleep': errors.append(f'{name}: back to cryo failed')
    # v0.36: hazards - a warning bar, auto pause, the bridge decision, standing orders
    pg.evaluate("UI_DEBUG.paused = false; SIM.S.hazard = null; SIM.spawnHazard('meteor_shower', 3)"); pg.wait_for_timeout(700)
    if pg.locator('#hazgo').count() != 1: errors.append(f'{name}: no hazard warning bar')
    elif not pg.evaluate("UI_DEBUG.paused"): errors.append(f'{name}: the game did not pause on a sensor warning')
    else:
        pg.click('#hazgo'); pg.wait_for_selector('[data-hz="approach:evade"]')
        pg.screenshot(path=f'{SHOTS}/{name}_5q_hazard.png', full_page=False); no_overflow(pg, name, 'hazard')
        pg.click('[data-hz="approach:evade"]')
        if pg.evaluate("SIM.S.hazard.picks.approach") != 'evade': errors.append(f'{name}: hazard choice did not stick')
        pg.click('#hzstand'); pg.click('#hzdone'); pg.wait_for_timeout(100)
        if pg.evaluate("SIM.standingOf('meteor_shower', 'approach')") != 'evade': errors.append(f'{name}: standing orders not saved')
        pg.evaluate("SIM.advance(SIM.S.hazard.at - SIM.S.t + 10)"); pg.wait_for_timeout(400)
        if pg.locator('#hazgo').count() != 0: errors.append(f'{name}: hazard bar stayed after the hazard passed')
        pg.click('[data-tab="menu"]'); pg.evaluate("document.querySelector('#standbox').open = true")
        if pg.locator('[data-stand="raiders:posture"]').count() != 1: errors.append(f'{name}: no standing orders in the menu')
        pg.screenshot(path=f'{SHOTS}/{name}_5r_standing.png', full_page=False)
        pg.evaluate("UI_DEBUG.paused = false")
    # v0.38: a disabled raider and a prisoner
    pg.evaluate("SIM.makePrize('poignant'); SIM.S.prisoners = [{ id: 'prT', name: { first: 'Ash', last: 'Vell' }, pid: 'poignant', mood: 'willing', taken: 0, from: 'Thorn' }]")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.wait_for_timeout(150)
    if pg.locator('[data-prize$="|cargo"]').count() != 1: errors.append(f'{name}: no prize card in Missions')
    else:
        pg.screenshot(path=f'{SHOTS}/{name}_5s_prize.png', full_page=False); no_overflow(pg, name, 'prize')
        f0 = pg.evaluate("SIM.S.res.food"); pg.click('[data-prize$="|cargo"]'); pg.wait_for_timeout(100)
        if pg.evaluate("SIM.S.res.food") <= f0: errors.append(f'{name}: taking the cargo did nothing')
        if pg.evaluate("SIM.hasRoom('eva_airlock')"):
            pg.click('[data-pboard]'); pg.wait_for_timeout(100)
            if pg.evaluate("UI_DEBUG.mission.type") != 'board': errors.append(f'{name}: Board did not pick the boarding mission')
        elif 'EVA airlock' not in pg.inner_text('#main'): errors.append(f'{name}: no word that boarding needs an airlock')
    pg.click('[data-tab="crew"]'); pg.click('[data-csub="authority"]'); pg.wait_for_timeout(150)
    if pg.locator('[data-pris="prT|join"]').count() != 1: errors.append(f'{name}: no prisoner list')
    else:
        pg.screenshot(path=f'{SHOTS}/{name}_5t_prisoners.png', full_page=True); no_overflow(pg, name, 'prisoners')
        pg.click('[data-pris="prT|release"]'); pg.wait_for_timeout(100)
        if pg.evaluate("SIM.S.prisoners.length") != 0: errors.append(f'{name}: releasing a prisoner failed')
    pg.evaluate("SIM.S.prizes = []")
    # v0.39: the council
    pg.click('[data-tab="crew"]'); pg.click('[data-csub="council"]'); pg.wait_for_selector('[data-seat="command"]')
    pid = pg.evaluate("SIM.working().find(p => !p.isCaptain).id")
    pg.select_option('[data-seat="command"]', pid); pg.wait_for_timeout(150)
    pg.click('[data-seat="command"] + [data-whofind]'); pg.wait_for_selector('.pkdlg [data-pk]', timeout=3000)   # v0.312: a dropdown of people opens the full picker, with every filter
    if not pg.locator('.pkdlg [data-fx$="|sex"]').count(): errors.append(f'{name}: the people picker has no filters')
    pg.locator('.pkdlg details.fmore').evaluate('d => { d.open = true; }'); pg.select_option('.pkdlg [data-fx$="|age"]', '60-999'); pg.wait_for_timeout(200); nold = pg.locator('.pkdlg [data-pk]').count(); pg.locator('.pkdlg [data-fxclear]').click(); pg.wait_for_timeout(200)
    if pg.locator('.pkdlg [data-pk]').count() < max(1, nold): errors.append(f'{name}: clearing the picker filters did not bring people back')
    pg.click('#pkonecan'); pg.wait_for_timeout(150)
    if pg.evaluate(f"SIM.councilSeatOf('{pid}')") != 'command': errors.append(f'{name}: appointing a councillor failed')
    pg.select_option('[data-lawsel="rationing"]', 'generous'); pg.click('[data-propose="rationing"]'); pg.wait_for_timeout(150)
    if pg.evaluate("SIM.S.council.votes.length") < 1: errors.append(f'{name}: putting a law to a vote failed')
    pg.check('[data-edict="festival"]'); pg.wait_for_timeout(100)
    if not pg.evaluate("SIM.S.council.edicts.festival"): errors.append(f'{name}: edict did not switch on')
    pg.screenshot(path=f'{SHOTS}/{name}_5u_council.png', full_page=True); no_overflow(pg, name, 'council')
    pg.uncheck('[data-edict="festival"]')

def seg_colony(pg, name):
    # v0.42: found a colony
    pg.evaluate("Object.assign(SIM.S.res, { metals: 3000, parts: 800, food: 2000, water: 2000, medicine: 100 }); SIM.S.fleet.forEach(c => { c.built = true; c.status = 'docked'; c.cond = 100; }); const pl = SIM.S.map.systems.find(x => x.id === SIM.S.map.here).planets.find(p => p.biome !== 'gas_giant'); pl.scan = 2; pl.atmosphere = 'breathable'; UI_DEBUG.paused = true")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="colonies"]'); pg.wait_for_selector('#fgo')
    pg.click('[data-ftpl="outpost"]'); pg.fill('#fwake', '10'); pg.dispatch_event('#fwake', 'change'); pg.wait_for_timeout(150)
    pg.screenshot(path=f'{SHOTS}/{name}_5x_found.png', full_page=True); no_overflow(pg, name, 'found a colony')
    need = pg.evaluate("SIM.foundingCheck({ planet: UI_DEBUG.found.planet, site: UI_DEBUG.found.site, template: UI_DEBUG.found.template, crew: UI_DEBUG.found.crew, wake: UI_DEBUG.found.wake })")
    if need: errors.append(f'{name}: founding blocked: {need}')
    else:
        pg.click('#fgo'); pg.wait_for_selector('#colhead')
        if pg.evaluate("(SIM.S.colonies || []).length") != 1: errors.append(f'{name}: colony not founded')
        if pg.evaluate('V3D.ok'):
            pg.wait_for_selector('#townhost canvas'); pg.wait_for_timeout(700); shot_loc(pg, pg.locator('#townhost'), f'{SHOTS}/{name}_5z_town3d.png')
        if not pg.evaluate('V3D.ok') and pg.locator('svg.colmap').count() != 1: errors.append(f'{name}: no colony map')
        # v0.47: build like the ship: pick, outline, nudge, rotate, Build here; move; undo
        pg.evaluate("SIM.S.colonies[0].res.metals += 300; SIM.S.colonies[0].res.parts += 60")
        pg.click('[data-cbm="build"]'); pg.click('[data-cpick="storehouse"]'); pg.wait_for_selector('#cbplace')
        if pg.locator('#cbpanel .warn').count() and pg.locator('#cbpanel .ok').count() == 0: pg.click('#cauto')
        else: pg.click('#cbrot'); pg.click('#cbrot'); pg.click('#cbplace')
        pg.wait_for_timeout(150)
        if pg.evaluate("SIM.colonyUndoCount(SIM.S.colonies[0].id)") < 1: errors.append(f'{name}: colony building did not take an undo snapshot')
        pg.screenshot(path=f'{SHOTS}/{name}_5y2_colonybuild.png', full_page=False); no_overflow(pg, name, 'colony build')
        if not pg.evaluate("SIM.S.colonies[0].buildings.some(b => b.type === 'storehouse')"): errors.append(f'{name}: placing a colony building failed')
        gid = pg.evaluate("SIM.colonistsOf(SIM.S.colonies[0])[0].id"); pg.evaluate(f"SIM.colonistsOf(SIM.S.colonies[0]).forEach(p => {{ p.state = 'colony'; }})"); pg.click('[data-cbm="look"]')
        pg.locator('[data-pkone^="cgov"]').first.click(); pg.wait_for_selector('.pkdlg')
        pg.locator(f'.pkdlg [data-pkinfo$=":{gid}"]').click(); pg.wait_for_timeout(200)   # v0.162: a full card opened from the picker shows on top of it
        if pg.locator('.pkdlg [data-pkopen]').count():
            pg.locator('.pkdlg [data-pkopen]').first.click(); pg.wait_for_timeout(400)
            top = pg.evaluate("(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!(e && e.closest('#sheetover')); })()")
            if not top: errors.append(f'{name}: a full card opened from a picker is not on top')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
            if pg.locator('#sheetover').count() or pg.locator('.pkdlg').count() < 1: errors.append(f'{name}: closing the card on top did not go back to the picker')
        else: errors.append(f'{name}: no Open their full card in the picker')
        pg.locator(f'.pkdlg [data-pk$=":{gid}"]').click(); pg.wait_for_timeout(300)
        if pg.evaluate("!!(document.querySelector('#pkonego') && document.querySelector('#pkonego').disabled)"): pg.evaluate(f"document.querySelector('.pkdlg [data-pk$=\":{gid}\"]').click()"); pg.wait_for_timeout(300)
        pg.click('#pkonego', timeout=8000); pg.wait_for_timeout(200)   # v0.158: the picker
        if pg.evaluate("SIM.S.colonies[0].governor") != gid: errors.append(f'{name}: governor not set')
        if pg.locator('[data-pkroot^="colppl:"] [data-cjob]').count() < 1: errors.append(f'{name}: the colony people table is missing')   # v0.161
        else:
            pg.locator('[data-pksort^="colppl:"][data-pksort$=":name"]').click(); pg.wait_for_timeout(200)
            if pg.locator('[data-pkroot^="colppl:"] th[aria-sort] [data-pksort$=":name"]').count() < 1: errors.append(f'{name}: sorting the colony people by name did nothing')
        pg.click('[data-cmodeg="self"]'); pg.check('[data-cdir="food"]'); pg.wait_for_timeout(100)
        if pg.evaluate("SIM.S.colonies[0].mode") != 'self' or pg.evaluate("SIM.S.colonies[0].directives.join()") != 'food': errors.append(f'{name}: control level or directive not set')
        pg.screenshot(path=f'{SHOTS}/{name}_5y_colony.png', full_page=True); no_overflow(pg, name, 'colony')
        if pg.locator('summary:has-text("Animals")').count() != 1: errors.append(f'{name}: no Animals card on the colony page')
        pg.click('#colback')
    pg.evaluate("UI_DEBUG.paused = false")

def seg_economy(pg, name):
    # v0.44.1: deck people stop when paused and only cross walls at doors
    pg.click('[data-tab="ship"]'); pg.wait_for_timeout(600)
    if pg.evaluate("!!(UI_DEBUG.deck && UI_DEBUG.deck.debugWalkers)"):
        pg.evaluate("UI_DEBUG.paused = true"); pg.wait_for_timeout(300); a = pg.evaluate("UI_DEBUG.deck.debugWalkers()"); pg.wait_for_timeout(1200); b = pg.evaluate("UI_DEBUG.deck.debugWalkers()")
        if a and b and len(a) == len(b) and any(abs(p['x'] - q['x']) + abs(p['z'] - q['z']) > 0.01 for p, q in zip(a, b)): errors.append(f'{name}: people kept walking while paused')
        pg.evaluate("UI_DEBUG.paused = false"); pg.wait_for_timeout(2500)
        if not all(w['ok'] for w in pg.evaluate("UI_DEBUG.deck.debugWalkers()")): errors.append(f'{name}: someone is routed through a wall')
    # v0.56: credits
    pg.click('[data-tab="crew"]'); pg.click('[data-csub="economy"]'); pg.wait_for_selector('#ecouncil')
    shot_loc(pg, pg.locator('#main'), f'{SHOTS}/{name}_10_credits.png')
    # v0.92: back a crew member's business for a share; a greedy share is refused
    pg.evaluate("SIM.S.econ.treasury = 5000; document.querySelectorAll('#main details').forEach(d => d.open = true)")
    if pg.locator('#bzby').count() < 1: errors.append(f'{name}: the business form has no "who pays" choice')
    else:
        free = pg.evaluate("(() => { const sel = document.querySelector('#bzwho'); if (!sel) return ''; const busy = new Set((SIM.S.econ.biz || []).filter(b => b.open !== false).map(b => String(b.owner))); if (!busy.has(String(sel.value))) return ''; const o = [...sel.options].find(x => x.value && x.value !== 'ship' && SIM.S.people[x.value] && !busy.has(String(x.value))); return o ? o.value : ''; })()")   # someone who doesn't already run a business
        if free: pg.select_option('#bzwho', free); pg.wait_for_timeout(200); pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
        pg.select_option('#bzby', 'ship'); pg.wait_for_timeout(200); pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
        if pg.locator('#bzshare').count() < 1: errors.append(f'{name}: backing by the ship shows no share')
        else:
            pg.fill('#bzshare', '90'); pg.locator('#bzshare').dispatch_event('change'); pg.wait_for_timeout(200); pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
            if pg.locator('[data-bzfair="no"]').count() < 1: errors.append(f'{name}: a 90% share is not shown as refused')
            pg.fill('#bzshare', '20'); pg.locator('#bzshare').dispatch_event('change'); pg.wait_for_timeout(200); pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
            n0 = pg.evaluate("SIM.S.econ.biz.length"); shot_loc(pg, pg.locator('#main'), f'{SHOTS}/{name}_10b_backbiz.png'); pg.click('#bzgo'); pg.wait_for_timeout(200)
            if pg.evaluate("SIM.S.econ.biz.length") != n0 + 1 or not pg.evaluate("SIM.S.econ.biz[SIM.S.econ.biz.length - 1].backer === 'ship'"): errors.append(f'{name}: backing a business did not work: ' + pg.inner_text('#main')[-300:])
    # v0.63: captain's orders on a file
    pg.evaluate("UI_DEBUG.ordOpen = true"); pid = pg.evaluate("SIM.working().find(p => !p.isCaptain && p.state === 'active').id")
    pg.evaluate(f"UI_DEBUG.openPerson && UI_DEBUG.openPerson('{pid}')")
    if pg.locator('.sheet details.traitsbox').count():   # v0.207: personality
        pg.locator('.sheet details.traitsbox summary').click(); pg.wait_for_timeout(150)
        if pg.locator('.sheet .traitlist li').count() != 20: errors.append(f'{name}: personality shows {pg.locator(".sheet .traitlist li").count()} traits, not 20')
        pg.screenshot(path=f'{SHOTS}/{name}_11t_traits.png', full_page=False)
    else: errors.append(f'{name}: no personality on the file')
    if pg.locator('.sheet #ordk').count():
        pg.select_option('.sheet #ordk', 'praise'); pg.wait_for_timeout(150); pg.click('.sheet #ordgo'); pg.wait_for_timeout(150); pg.keyboard.press('Escape')
    # v0.61: challenges
    pg.click('[data-tab="log"]'); pg.click('[data-lseg="chal"]'); pg.wait_for_timeout(200)
    if pg.locator('.crow').count() < 10: errors.append(f'{name}: challenges page is missing rows')
    pg.wait_for_timeout(300); pg.screenshot(path=f'{SHOTS}/{name}_12_challenges.png', full_page=True)
    if pg.locator('#claimall').count(): pg.click('#claimall'); pg.wait_for_timeout(200)
    # v0.55: production page
    pg.click('[data-tab="log"]'); pg.click('[data-lseg="prod"]'); pg.wait_for_timeout(150)
    if pg.locator('[data-pres]').count() == 9:
        pg.click('[data-pres="food"]'); pg.wait_for_timeout(100)
        if pg.locator('[data-psrc]').count() < 1: errors.append(f'{name}: production shows no food sources')
        else: pg.locator('[data-psrc]').first.click(); pg.wait_for_selector('.sheet:has-text("Lifetime made")'); pg.keyboard.press('Escape')
        shot_loc(pg, pg.locator('#main'), f'{SHOTS}/{name}_9_production.png')
    elif 'first day' not in pg.inner_text('#main'): errors.append(f'{name}: production page missing')
    # v0.53: gene vault, the dead keep their file, install card
    pg.evaluate("(() => { const p = SIM.S.people[SIM.sleepers()[5].id]; p.state = 'active'; SIM.kill(p, 'fell down a lift shaft'); SIM.S.genes = SIM.S.genes || {}; SIM.captureDNA(p); UI_DEBUG.deadTest = p.id; })()")
    pg.evaluate("UI_DEBUG.openVault()"); pg.wait_for_selector('[data-vgrp="dead"]'); pg.click('[data-vgrp="dead"]'); pg.wait_for_timeout(200)
    if pg.locator('[data-vclone]').count() < 1: errors.append(f'{name}: the dead are not listed in the gene vault')
    shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_8a_vault.png')
    pg.locator('.sheet .plink').first.click(); pg.wait_for_timeout(300)
    if pg.locator('.sheet:has-text("In memory")').count() < 1: errors.append(f'{name}: a dead person has no memorial on their file')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100); pg.keyboard.press('Escape')
    pg.click('[data-tab="menu"]'); pg.wait_for_selector('.installcard')
    pg.click('#minstall'); pg.wait_for_selector('.sheet:has-text("home screen")'); pg.keyboard.press('Escape')
    # v0.199: interface size, colours, keys, saved games, photo mode
    pg.click('[data-tab="menu"]'); pg.wait_for_timeout(200)
    pg.evaluate("const r = document.querySelector('#suis'); r.value = '1.25'; r.dispatchEvent(new Event('input'))")
    if abs(pg.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)") - 20) > 0.6: errors.append(f'{name}: interface size did not change the text size')
    pg.select_option('#scb', 'rg'); pg.wait_for_timeout(100)
    if not pg.evaluate("document.body.classList.contains('cb-rg')"): errors.append(f'{name}: colour mode not applied')
    pg.screenshot(path=f'{SHOTS}/{name}_9a_access.png', full_page=False)
    pg.evaluate("const r = document.querySelector('#suis'); r.value = '1'; r.dispatchEvent(new Event('input'))"); pg.select_option('#scb', '')
    pg.click('#skeys'); pg.wait_for_selector('[data-krb="liveView"]'); pg.click('[data-krb="liveView"]'); pg.keyboard.press('k'); pg.wait_for_timeout(150)
    if pg.evaluate("KEYMAP().liveView") != 'k': errors.append(f'{name}: key rebinding did not take')
    shot_loc(pg, pg.locator('.sheet').first, f'{SHOTS}/{name}_9b_keys.png'); pg.click('#kreset'); pg.wait_for_timeout(100); pg.click('#sheetclose'); pg.wait_for_timeout(150)
    pg.click('#sslots'); pg.wait_for_selector('#slsave'); pg.fill('#slname', 'Test slot'); pg.click('#slsave'); pg.wait_for_timeout(600)
    if pg.locator('#sllist [data-slload]').count() < 1: errors.append(f'{name}: saved game not listed')
    else: shot_loc(pg, pg.locator('.sheet').first, f'{SHOTS}/{name}_9c_slots.png')
    pg.click('#sheetclose'); pg.wait_for_timeout(150)
    if pg.evaluate('V3D.ok'):
        pg.click('[data-tab="ship"]'); pg.wait_for_selector('#deckhost canvas'); pg.wait_for_timeout(400)
        pg.keyboard.press('p'); pg.wait_for_timeout(500)
        if not pg.evaluate("document.body.classList.contains('photomode')") or pg.locator('#photobar').count() < 1: errors.append(f'{name}: photo mode did not open')
        else:
            pg.select_option('#pfilt', 'sepia'); pg.select_option('#pframe', 'polaroid'); pg.fill('#pcap', 'Test photo'); pg.screenshot(path=f'{SHOTS}/{name}_9d_photomode.png', full_page=False)
            pg.click('#pshot'); pg.wait_for_timeout(1500); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
            if pg.evaluate("document.body.classList.contains('photomode')"): errors.append(f'{name}: Escape did not leave photo mode')
            pg.click('[data-tab="menu"]'); pg.wait_for_timeout(200); pg.click('#sphotos'); pg.wait_for_timeout(500)
            if pg.locator('.photogrid img').count() < 1: errors.append(f'{name}: the photo was not kept')
            else: shot_loc(pg, pg.locator('.sheet').first, f'{SHOTS}/{name}_9e_photos.png')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(150)

def seg_live_views(pg, name):
    # v0.345: each section wears its own colour, and the icon font is what draws the symbols
    for tab in ('ship', 'crew', 'manifest', 'missions', 'log', 'menu'):
        pg.click(f'nav.tabs [data-tab="{tab}"]'); pg.wait_for_timeout(120)
        if pg.evaluate("document.body.dataset.sec") != tab: errors.append(f'{name}: the {tab} section does not wear its colour')
    if not pg.evaluate("(async () => { await document.fonts.load(\"16px 'Manifest Icons'\", '🚀⚙'); return [...document.fonts].some(f => /Manifest Icons/.test(f.family) && f.status === 'loaded'); })()"): errors.append(f'{name}: the icon font did not load')
    pg.click('nav.tabs [data-tab="ship"]'); pg.wait_for_timeout(300)
    # v0.51: events play live in the views
    if pg.evaluate('V3D.ok'):
        pg.click('[data-tab="ship"]'); pg.click('[data-ext]'); pg.wait_for_selector('#deckhost canvas'); pg.wait_for_timeout(500)
        pg.evaluate("UI_DEBUG.paused = true; SIM.S.hazard = null; SIM.S.hazNext = 0; SIM.spawnHazard('meteor_shower', 1); SIM.pickHazard('approach', 'hold'); SIM.advance(90)")
        pg.wait_for_timeout(2600)
        if not pg.evaluate("UI_DEBUG.hull && UI_DEBUG.hull.fxBusy"): errors.append(f'{name}: the meteor shower did not play on the exterior')
        if pg.locator('#fxcap:not([hidden])').count() != 1: errors.append(f'{name}: no event caption')
        shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_6a_meteors.png')
        pg.wait_for_timeout(1500); shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_6b_meteors.png')
        pg.evaluate("SIM.S.hazard = null; SIM.spawnHazard('raiders', 1); SIM.S.hazard.str = 0.01; SIM.pickHazard('posture', 'fight'); SIM.advance(90)")
        pg.wait_for_timeout(5500); shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_6c_raiders.png')
        pg.wait_for_timeout(4500); shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_6d_raiders.png')
        # v0.342: the corner view plays them too, cutting in on whatever was on, and going back
        pg.click('[data-tab="crew"]'); pg.evaluate("UI_DEBUG.settings.miniOff = false; UI_DEBUG.settings.miniEvents = true; Object.assign(UI_DEBUG.settings.mini = UI_DEBUG.settings.mini || {}, { open: true, tab: 'inside', cam: 'tv', full: false }); UI_DEBUG.renderAll()"); pg.wait_for_timeout(900)
        EV = "SIM.S.hazard = null; SIM.S.hazNext = 0; SIM.spawnHazard('%s', 1); SIM.pickHazard('%s', '%s'); SIM.advance(90)"
        pg.evaluate(EV % ('meteor_shower', 'approach', 'hold'))
        try:
            pg.wait_for_function("UI_DEBUG.settings.mini.tab === 'outside' && /meteor/i.test((document.querySelector('#minicap') || {}).textContent || '')", timeout=9000); pg.wait_for_timeout(1200); shot_loc(pg, pg.locator('#minibox'), f'{SHOTS}/{name}_6f_livecut.png')
            pg.wait_for_function("UI_DEBUG.settings.mini.tab === 'inside'", timeout=25000)
            pg.evaluate("UI_DEBUG.settings.mini.open = false; UI_DEBUG.renderAll()"); pg.evaluate(EV % ('meteor_shower', 'approach', 'hold')); pg.wait_for_function("/meteor/i.test((document.querySelector('#miniopen') || {}).textContent || '')", timeout=9000)
            pg.click('#miniopen'); pg.wait_for_function("UI_DEBUG.settings.mini.tab === 'outside'", timeout=5000); pg.click('[data-mtab="inside"]'); pg.wait_for_timeout(300)
            if pg.evaluate("UI_DEBUG.settings.mini.tab") != 'inside': errors.append(f'{name}: picking another view during an event did not stick')
        except Exception as ex: errors.append(f'{name}: the live view did not cut to an event and back: {str(ex)[:200]}')
        pg.evaluate("UI_DEBUG.settings.mini.open = false; UI_DEBUG.settings.miniOff = true; localStorage.setItem('spaced-manifest-settings', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('spaced-manifest-settings') || '{}'), { miniOff: true, mini: UI_DEBUG.settings.mini }))); UI_DEBUG.renderAll()"); pg.click('[data-tab="ship"]'); pg.wait_for_timeout(200)
        pg.click('[data-dk="0"]'); pg.wait_for_timeout(600)
        pg.evaluate("SIM.S.hazard = null; SIM.spawnHazard('meteor_shower', 1); SIM.S.hazard.face = 'n'; SIM.pickHazard('approach', 'hold'); SIM.advance(90)")
        pg.wait_for_timeout(2300); shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_6e_deckhit.png')
        pg.evaluate("SIM.S.prizes = []; UI_DEBUG.paused = false")
    # v0.52: first person
    if pg.evaluate('V3D.ok'):
        pg.click('[data-tab="ship"]'); pg.click('[data-dk="0"]'); pg.wait_for_selector('#fpbtn')
        pg.click('#fpbtn'); pg.click('#fpcap'); pg.wait_for_selector('#fpbar .fpwhere'); pg.wait_for_timeout(500)
        i0 = pg.evaluate("UI_DEBUG.deck.fpInfo()")
        if not i0 or i0['mode'] != 'captain': errors.append(f'{name}: captain first person did not start')
        shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_7a_fp_captain.png')
        opts = pg.locator('#fpgo option').count()
        if opts > 2:
            far = pg.evaluate("r => [...document.querySelectorAll('#fpgo option')].map(o => o.value).filter(v => v && v !== String(r))[1]", i0.get('room'))   # any room but the one we're standing in
            pg.select_option('#fpgo', value=far); pg.wait_for_timeout(1500)
            for _ in range(10):   # a busy machine can take a moment to start walking
                i1 = pg.evaluate("UI_DEBUG.deck.fpInfo()")
                if (i1['x'], i1['z']) != (i0['x'], i0['z']): break
                pg.wait_for_timeout(500)
            if (i1['x'], i1['z']) == (i0['x'], i0['z']): errors.append(f'{name}: walk-to did not move the captain')
        pg.keyboard.down('w'); pg.wait_for_timeout(600); pg.keyboard.up('w')
        pg.click('#fpbar [data-fp="tl"]'); pg.wait_for_timeout(300)
        shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_7b_fp_walked.png')
        pg.evaluate("document.querySelector('#fpbar [data-fp=\"exit\"]').click()"); pg.wait_for_timeout(300)
        if pg.evaluate("UI_DEBUG.deck.fpInfo()") is not None: errors.append(f'{name}: could not leave first person')
        pg.click('#fpbtn'); pg.click('#fpride'); pg.wait_for_selector('#fpbar .fpwhere'); pg.wait_for_timeout(1500)
        shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_7c_fp_ride.png')
        pg.evaluate("document.querySelector('#fpbar [data-fp=\"exit\"]').click()"); pg.wait_for_timeout(200)
        pg.click('#fpbtn'); pg.click('#fpfree'); pg.wait_for_selector('#fpbar .fpwhere'); pg.wait_for_timeout(600)
        shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_7d_fp_free.png')
        pg.evaluate("document.querySelector('#fpbar [data-fp=\"exit\"]').click()"); pg.wait_for_timeout(200)

def seg_starmap(pg, name):
    # the star map
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="map"]'); pg.wait_for_selector('#syspanel')
    no_overflow(pg, name, 'map')
    sysl = pg.eval_on_selector_all('[data-sysl]', 'els => els.map(e => e.dataset.sysl)')
    pg.click(f'[data-sysl="{sysl[1]}"]')
    if pg.locator('#setcourse').count() != 1: errors.append(f'{name}: no Set course button on another system')
    pg.evaluate("UI_DEBUG.settings.teleport = true"); pg.click(f'[data-sysl="{sysl[0]}"]'); pg.click(f'[data-sysl="{sysl[1]}"]')
    if pg.locator('#tport').count() != 1: errors.append(f'{name}: no teleport button with admin teleport on')
    pg.evaluate("UI_DEBUG.settings.teleport = false"); pg.click(f'[data-sysl="{sysl[0]}"]'); pg.click(f'[data-sysl="{sysl[1]}"]')
    pg.screenshot(path=f'{SHOTS}/{name}_5b_map.png', full_page=True)
    pg.click(f'[data-sysl="{sysl[0]}"]')
    if pg.locator('[data-scan]').count() < 1 and pg.evaluate("SIM.planetById(SIM.S.map.at).scan") < 1: errors.append(f'{name}: no Scan button for the world in orbit')
    if pg.evaluate('V3D.ok'):
        if name == 'phone' and not pg.locator('#sysview canvas').count(): pg.evaluate("UI_DEBUG.settings.screens3d = 'on'; UI_DEBUG.renderAll()")   # phones start with the 2D map (v0.286); check the 3D one too
        pg.wait_for_selector('#sysview canvas'); pg.wait_for_timeout(600); shot_loc(pg, pg.locator('#sysview'), f'{SHOTS}/{name}_5m_system.png')
        pg.click('[data-mapmode="cluster"]'); pg.wait_for_timeout(700); shot_el(pg, '#sysview', f'{SHOTS}/{name}_5n_cluster.png')
        pg.click('[data-mapmode="follow"]'); pg.wait_for_timeout(1500); shot_el(pg, '#sysview', f'{SHOTS}/{name}_5o_follow.png')
        pg.click('[data-mapmode="system"]')
        # a phone can take the 3D map's graphics away (iPhone Safari does this); it must come back
        pg.evaluate("(() => { const cv = document.querySelector('#sysview canvas'); const gl = cv.getContext('webgl2') || cv.getContext('webgl'); gl.getExtension('WEBGL_lose_context').loseContext(); })()")
        pg.wait_for_timeout(1200)
        if pg.evaluate("!!UI_DEBUG.sysv && !UI_DEBUG.sysv.lost && document.querySelectorAll('#sysview canvas').length === 1") is not True: errors.append(f'{name}: star map did not recover after losing its graphics')
        shot_el(pg, '#sysview', f'{SHOTS}/{name}_5p_recovered.png')
    if pg.locator('[data-fly]').count() < 1: errors.append(f'{name}: no Fly here buttons')
    else:
        pg.evaluate('SIM.recallLeave && SIM.recallLeave()')   # (v0.247: civilians may be ashore; leaving would ask first)
        pg.locator('[data-fly]:not([data-fly="landfall_rift"])').first.click(); pg.wait_for_timeout(100)
        if not pg.evaluate('!!SIM.S.map.hop'): errors.append(f'{name}: flying to another world did not start')
        else:
            pg.evaluate('SIM.advance(SIM.S.map.hop.end - SIM.S.t + 5)'); pg.click('[data-msub="missions"]'); pg.click('[data-msub="map"]')
    # mission: orbital scan with the captain + someone else
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]')
    ids = pg.eval_on_selector_all('[data-pk^="mission:"]', 'els => els.map(e => e.dataset.pk)')
    if not ids: errors.append(f'{name}: the mission team picker shows nobody')
    for tid in ids[:1]:
        pg.locator(f'[data-pk="{tid}"]').click(); pg.wait_for_timeout(200)
    if ids and not pg.evaluate("UI_DEBUG.mission.team.length"): errors.append(f'{name}: ticking someone in the team picker did nothing')
    if ids:   # v0.156: sort, search and the info card
        pg.locator('[data-pksort="mission:name"]').click(); pg.wait_for_timeout(200)
        if pg.locator('th[aria-sort] [data-pksort="mission:name"]').count() < 1: errors.append(f'{name}: sorting the team picker by name did nothing')
        pg.locator('[data-pkinfo^="mission:"]').first.click(); pg.wait_for_timeout(200)
        if pg.locator('.pkcard').count() < 1: errors.append(f'{name}: the ⓘ card did not open')
        pg.locator('[data-pkinfo^="mission:"]').first.click(); pg.wait_for_timeout(150)
    pg.screenshot(path=f'{SHOTS}/{name}_6_missions.png', full_page=True)
    if pg.locator('[data-role="lead"]').count() != 1: errors.append(f'{name}: no mission lead picker')
    pg.click('#mgo'); pg.wait_for_timeout(200)
    if 'Outbound' not in pg.inner_text('main') and 'On site' not in pg.inner_text('main') and 'Returning' not in pg.inner_text('main'): errors.append(f'{name}: operations board shows no running mission')
    pg.screenshot(path=f'{SHOTS}/{name}_6b_ops.png', full_page=True)
    admin(pg, 'day')
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.wait_for_timeout(100)
    if pg.locator('[data-feed]').count() < 1: errors.append(f'{name}: no mission reports or debrief button')
    else:
        pg.locator('[data-feed]').first.click(); pg.wait_for_selector('.feed li')
        if 'Debrief' not in pg.inner_text('.sheet') and pg.locator('.feed li').count() < 2: errors.append(f'{name}: mission feed empty')
        pg.screenshot(path=f'{SHOTS}/{name}_6c_debrief.png', full_page=False); pg.keyboard.press('Escape')
    pg.click('[data-tab="log"]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{SHOTS}/{name}_7_log.png'); no_overflow(pg, name, 'log')
    # speed buttons and a real-time tick
    pg.click('[data-speed="8"]'); pg.wait_for_timeout(1200)
    # reload: autosave restores the game
    pg.click('[data-speed="0"]'); before = pg.evaluate("SIM.S.people[SIM.S.captain].name.first")
    pg.click('[data-tab="menu"]'); pg.click('#msave'); pg.wait_for_timeout(300)
    pg.goto(TITLE); pg.wait_for_selector('#mmgo', timeout=25000)   # v0.242: the logos play once a session; Continue names the ship
    if 'Gale' not in pg.inner_text('#mmgo') and 'day' not in pg.inner_text('#mmgo'): errors.append(f'{name}: Continue does not say which ship: ' + pg.inner_text('#mmgo'))
    pg.wait_for_timeout(1500); pg.screenshot(path=f'{SHOTS}/{name}_0c_menu_own.png')
    if not re.search('Orbiting|In the|Between', pg.evaluate("document.querySelector('#mmwhere').textContent")): errors.append(f'{name}: the menu does not say where we left off')
    pg.click('#mmgo'); pg.wait_for_selector('#top'); pg.evaluate('UI_DEBUG.tipsOff()')
    if pg.locator('.mmenu').count(): errors.append(f'{name}: the main menu stayed up after Continue')
    capt = pg.inner_text('#capt')
    if before not in capt: errors.append(f'{name}: save did not restore ({capt}, expected {before})')

def seg_freight(pg, name):
    # open a room sheet via keyboard
    pg.click('[data-tab="ship"]'); pg.focus('.list-rooms button[data-room]'); pg.keyboard.press('Enter'); pg.wait_for_selector('.sheet')
    pg.screenshot(path=f'{SHOTS}/{name}_8_room.png')
    # v0.57: supply runs
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    pg.evaluate("(() => { SIM.S.res.metals = 3000; SIM.S.res.fuel = 500; SIM.S.res.food = 3000; SIM.S.res.water = 3000; if (!(SIM.S.colonies || []).length) SIM.adminColony(); const h = SIM.S.map.here, o = SIM.S.map.systems.find(q => q.id !== h); SIM.S.map.here = o.id; SIM.S.fleet.push({ id: 9999, name: 'Test Hauler', cls: 'freighter', tpl: 'longhauler', cells: SIM.D.ctpl.longhauler.cells.slice(), cond: 100, built: true, progress: 0, berth: null, status: 'docked' }); })()")
    pg.click('[data-tab="ship"]'); pg.wait_for_timeout(100)
    pg.click('[data-fleet]'); pg.wait_for_timeout(150)
    if pg.locator('#newrun').count():
        pg.click('#newrun'); pg.wait_for_selector('#rgo'); pg.fill('[data-rq="food"]', '50'); pg.locator('[data-rq="food"]').dispatch_event('change'); pg.wait_for_timeout(100)
        shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_11_supplyrun.png')
        if pg.locator('.sheet [data-threat]').count() < 1: errors.append(f'{name}: the supply run shows no raider risk')
        pg.click('#rgo'); pg.wait_for_timeout(200)
        if not pg.evaluate("(SIM.S.runs || []).length"): errors.append(f'{name}: the supply run did not launch: ' + pg.inner_text('.sheet')[-200:] if pg.locator('.sheet').count() else f'{name}: no run')
    else: errors.append(f'{name}: no supply-run button on the fleet page')
    # v0.123: the run shows under Our flights out on the map, and can be met
    if pg.evaluate("(SIM.S.runs || []).length"):
        pg.keyboard.press('Escape'); pg.wait_for_timeout(100); pg.click('[data-tab="missions"]'); pg.click('[data-msub="map"]'); pg.wait_for_timeout(500)
        if pg.locator('#ourflights [data-fmeet]').count() < 1: errors.append(f'{name}: the supply run is not listed under Our flights out')
        else:
            pg.locator('#ourflights [data-fmeet]').first.click(); pg.wait_for_timeout(400)
            if 'Meet the' not in pg.inner_text('.sheet'): errors.append(f'{name}: the meet planner did not open')
            else: shot_loc(pg, pg.locator('.sheet').last, f'{SHOTS}/{name}_11b_meet.png')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # v0.91: colony freight: base a craft at the colony, then send freight from the colony screen
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    pg.evaluate("(() => { const c = SIM.S.colonies[0]; Object.assign(c.res, { metals: 3000, food: 5000, water: 5000, fuel: 200 }); SIM.S.fleet.push({ id: 9998, name: 'Test Freighter', cls: 'freighter', tpl: 'longhauler', cells: SIM.D.ctpl.longhauler.cells.slice(), cond: 100, built: true, progress: 0, berth: null, status: 'docked' }); UI_DEBUG.colony = c.id; })()")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="colonies"]'); pg.wait_for_timeout(300)
    if pg.locator('#colfreight').count() < 1: errors.append(f'{name}: the colony screen has no freight card')
    elif pg.locator('#cfbase').count() < 1: errors.append(f'{name}: no way to base a craft at the colony: ' + pg.inner_text('#colfreight')[:200])
    else:
        pg.select_option('#cfcraft', '9998'); pg.click('#cfbase'); pg.wait_for_timeout(200)
        if pg.evaluate("(SIM.S.fleet.find(c => c.id === 9998) || {}).status") != 'based': errors.append(f'{name}: basing the craft did not start')
        pg.evaluate("(() => { const c = SIM.S.fleet.find(q => q.id === 9998); for (let i = 0; i < 40 && SIM.S.t < c.baseAt; i++) SIM.advance(SIM.DAY); })()")
        pg.click('[data-msub="colonies"]'); pg.wait_for_timeout(300)
        if pg.locator('[data-cfsend="9998"]').count() < 1: errors.append(f'{name}: the based craft has no Send freight button: ' + pg.inner_text('#colfreight')[:200])
        else:
            pg.click('[data-cfsend="9998"]'); pg.wait_for_selector('#frgo'); pg.fill('[data-fq="metals"]', '50'); pg.locator('[data-fq="metals"]').dispatch_event('change'); pg.wait_for_timeout(150)
            if pg.locator('.sheet [data-threat]').count() < 1: errors.append(f'{name}: the freight screen shows no raider risk')
            shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_11b_freight.png'); no_overflow(pg, name, 'freight')
            pg.click('#frgo'); pg.wait_for_timeout(200)
            if pg.evaluate("(SIM.S.freight || []).length") != 1: errors.append(f'{name}: the freight did not leave: ' + (pg.inner_text('.sheet')[-200:] if pg.locator('.sheet').count() else ''))
            pg.click('[data-msub="map"]'); pg.wait_for_timeout(800)
            if pg.locator('#mapflights').count() < 1: errors.append(f'{name}: the star map does not list our craft in flight')
            pg.click('[data-msub="colonies"]'); pg.wait_for_timeout(300)
    # v0.91.1: a friend's colony shows up as a trade destination (a stand-in fleet, put back afterwards)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    pg.evaluate("UI_DEBUG.fhKeep = JSON.stringify(SIM.S.fh || null); SIM.S.fh = Object.assign({}, SIM.S.fh || {}, { joined: true, id: 'shipMe', members: [{ id: 'shipF', ship: 'Lark', status: 'active', info: { cols: [{ n: 'Far Meadow', p: 'g_test', s: 'g_sys', pop: 9 }] } }] })")
    pg.click('[data-msub="colonies"]'); pg.wait_for_timeout(300)
    if pg.locator('#cftrade').count() < 1: errors.append(f'{name}: no trade-with-a-friend button on the colony freight card')
    else:
        pg.click('#cftrade'); pg.wait_for_selector('#ctgo')
        if 'Far Meadow' not in pg.inner_text('.sheet'): errors.append(f'{name}: the friend colony is not listed')
        pg.select_option('#ctwant', 'metals'); pg.wait_for_timeout(150)
        if 'trade over' not in pg.inner_text('#ctgo'): errors.append(f'{name}: picking something in return does not make it a trade')
        shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_11c_coltrade.png'); no_overflow(pg, name, 'colony trade')
        pg.click('#ctx'); pg.wait_for_timeout(100)
    pg.evaluate("SIM.S.fh = JSON.parse(UI_DEBUG.fhKeep); if (!SIM.S.fh) delete SIM.S.fh")
    # v0.92: the colony market and taxes
    pg.evaluate("(() => { const c = SIM.S.colonies[0]; c.buildings.push({ id: 'b9997', type: 'market', x: 3, y: 3, built: true, progress: 999 }); SIM.S.econ = SIM.S.econ || {}; })()")
    pg.click('[data-msub="colonies"]'); pg.wait_for_timeout(300)
    if pg.locator('#colbiz').count() < 1: errors.append(f'{name}: the colony has no market card')
    elif pg.locator('#cbtax').count():
        pg.fill('#cbtax', '15'); pg.click('#cbset'); pg.wait_for_timeout(200)
        if abs(pg.evaluate("SIM.colTax(SIM.S.colonies[0])") - 0.15) > 0.001: errors.append(f'{name}: setting the colony tax did not stick')
        pg.evaluate("document.querySelectorAll('#colbiz details').forEach(d => d.open = true)")
        if pg.locator('#colbiz #bzgo').count():
            shot_loc(pg, pg.locator('#colbiz'), f'{SHOTS}/{name}_11d_colbiz.png'); pg.click('#colbiz #bzgo'); pg.wait_for_timeout(200)
            if not pg.evaluate("(SIM.S.colonies[0].biz || []).length"): errors.append(f'{name}: opening a colony business failed: ' + pg.inner_text('#colbiz')[-200:])
    pg.evaluate("UI_DEBUG.colony = null")

def seg_fleet(pg, name):
    # v0.66: the fleet hub, with the pretend fleet (the real hub script running in memory)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_selector('#flmock', state='attached')
    pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
    pg.fill('#flurl', 'https://example.com/nope'); pg.fill('#flpass', 'x'); pg.click('#fljoin'); pg.wait_for_timeout(300)
    if 'hub link' not in pg.inner_text('#flmsg'): errors.append(f'{name}: a bad hub link was not explained: ' + pg.inner_text('#flmsg'))
    capf = pg.evaluate('SIM.S.people[SIM.S.captain].name.first')
    if capf + ' Gale' not in pg.input_value('#flname'): errors.append(f'{name}: the ship name was not offered as the captain’s Gale: ' + pg.input_value('#flname'))
    pg.click('#flmock'); pg.wait_for_selector('#flhead', timeout=8000); pg.wait_for_timeout(300)
    try: pg.wait_for_function("document.getElementById('main').innerText.includes('Wandering Lark') && document.querySelectorAll('[data-flok],[data-flview]').length >= 2", timeout=8000)   # a busy machine can take a moment for the first check-in
    except Exception: pass
    if pg.evaluate('SIM.S.shipName') != 'The ' + capf + ' Gale': errors.append(f'{name}: the ship was not renamed on joining')
    t = pg.inner_text('#main')
    if 'Wandering Lark' not in t: errors.append(f'{name}: the pretend ship is not listed')
    if pg.locator('[data-flok],[data-flview]').count() < 2: errors.append(f'{name}: expected a gift and a crew delivery, got {pg.locator("[data-flok],[data-flview]").count()}')
    pg.screenshot(path=f'{SHOTS}/{name}_13_comms.png', full_page=True); no_overflow(pg, name, 'comms')
    try:   # v0.201: the fleet sheet's Drive (the mock hub has an in-memory Drive)
        pg.wait_for_function("SIM.S.fh && SIM.S.fh.drive === true", timeout=8000)
        pg.evaluate("() => { const h = FLEET._mock.hub; h({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'phput', to: SIM.S.fh.id, data: btoa('not really a jpeg'), cap: 'Greetings', day: 2 }); }")
        if pg.locator('#sheetback').count() and pg.is_visible('#sheetback'):   # an area run starts from an older save, so What's new (or another notice) can be up
            pg.evaluate("document.querySelector('#sheetclose') && document.querySelector('#sheetclose').click()"); pg.wait_for_timeout(200)
        pg.click('#flnow'); pg.wait_for_function("SIM.S.log.some(l => /sent us a photo/.test(l.text))", timeout=8000)
        pg.click('[data-tab="menu"]'); pg.wait_for_timeout(200); pg.click('#sslots'); pg.wait_for_selector('#dvsave', timeout=8000); pg.locator('#dvsave').dispatch_event('click'); pg.wait_for_timeout(1500); pg.wait_for_selector('[data-dvload]', timeout=8000)
        shot_el(pg, '.sheet', path=f'{SHOTS}/{name}_13d_drive.png'); pg.click('#sheetclose'); pg.wait_for_timeout(150)
        pg.click('#sphotos'); pg.wait_for_selector('[data-phtab="shared"]', timeout=8000); pg.click('[data-phtab="shared"]'); pg.wait_for_selector('#phbody img[data-phid]', timeout=8000)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    except Exception as ex: errors.append(f'{name}: fleet Drive saves/photos: ' + (pg.inner_text('#sheetback')[:300] if pg.locator('#sheetback').count() else '') + f' | {str(ex)[:300]}')
    if pg.locator('#sheetclose').count(): pg.click('#sheetclose'); pg.wait_for_timeout(150)
    try:   # v0.211: voice notes and fleet music through hub v6
        pg.evaluate("() => { const h = FLEET._mock.hub; h({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'vput', to: SIM.S.fh.id, mime: 'audio/webm', dur: 3, text: 'Ahoy from the Lark', data: btoa('not really audio') }); h({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'sgput', title: 'Test Song', artist: 'Lark Band', list: 'Lounge', mime: 'audio/mpeg', dur: 60, data: btoa('not really a song') }); }")
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(200); pg.click('#flnow')
        pg.wait_for_function("SIM.S.log.some(l => /Voice note from the Wandering Lark/.test(l.text))", timeout=8000)
        pg.wait_for_timeout(400); pg.click('[data-msub="comms"]'); pg.wait_for_selector('#vcard [data-vplay]', timeout=8000)
        if 'Ahoy from the Lark' not in pg.inner_text('#vcard'): errors.append(f'{name}: the voice note transcript is not shown')
        shot_el(pg, '#vcard', path=f'{SHOTS}/{name}_13v_voice.png')
        pg.click('#vcard [data-vplay]'); pg.wait_for_timeout(800)
        heard = pg.evaluate("(() => { const h = FLEET._mock.hub, r = h({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'sync', voiceSince: Date.now() + 1 }); return (r.voice || []).some(x => x.heard.length); })()")
        if not heard: errors.append(f'{name}: playing the voice note did not send a heard receipt')
        if pg.locator('#vnew').count() < 1: errors.append(f'{name}: no record button for voice notes')
        pg.click('[data-tab="menu"]'); pg.wait_for_timeout(200); pg.click('#smusic'); pg.wait_for_selector('[data-mgplay]', timeout=8000)
        if 'Test Song' not in pg.inner_text('.sheet'): errors.append(f'{name}: fleet music does not list the song')
        shot_el(pg, '.sheet', path=f'{SHOTS}/{name}_13m_music.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        if pg.evaluate('V3D.ok'):   # v0.215: a fleetmate's bar, and a fleetmate in ours
            # Real fleetmates check in every few seconds, and the sheet drops anyone quiet for 20. The pretend Lark repeats its last check-in the same way.
            pg.evaluate("""() => { const M = FLEET._mock, h = M.hub; let last = null; M.hub = b => { if (b && b.act === 'grp' && b.ship && b.ship.id === 'mockLark01') last = b; return h(b); };
              setInterval(() => { if (last) h(last); }, 4000); }""")
            pg.evaluate("() => { const h = FLEET._mock.hub; h({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: 'mockLark01:r9', data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', vn: 'The Rusty Spoon', vk: 'bar', x: 2, z: 1, yaw: 0, look: {}, crowd: [{ pid: 'X1', name: 'Dee', act: 'drink_bar', look: {} }] }) }); }")
            pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(200); pg.click('#flnow'); pg.wait_for_function("(SIM.S.fh.rooms || []).length > 0", timeout=8000); pg.click('[data-msub="comms"]'); pg.wait_for_selector('[data-vnfr]', timeout=5000)
            pg.evaluate("() => { const h = FLEET._mock.hub; h({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'send', to: SIM.S.fh.id, kind: 'gift', mid: 'mockInv' + Date.now().toString(36), payload: JSON.stringify({ v: 1, inv: { venue: 'mockLark01:r9', name: 'The Rusty Spoon', kind: 'bar', by: 'Kim Lark' } }) }); }")   # v0.236: an invite pops up
            pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.click('#flnow')
            try:
                pg.wait_for_function("[...document.querySelectorAll('.walkin')].some(x => /invited you/.test(x.textContent))", timeout=10000); shot_el(pg, '.walkin', path=f'{SHOTS}/{name}_13q_invite.png')
                pg.locator('.walkin [data-wigo]').first.click()
            except Exception as e:
                errors.append(f'{name}: no Walk in pop-up for an invite ({str(e)[:80]})'); pg.locator('[data-vnfr]').first.click()
            pg.wait_for_selector('.groom canvas', timeout=8000); pg.wait_for_function("GROOM.current() && GROOM.current().others().length > 0", timeout=12000)
            if pg.locator('.walkin').count(): errors.append(f'{name}: the Walk in pop-up stayed up after walking in')
            pg.screenshot(path=f'{SHOTS}/{name}_13r_friendroom.png', full_page=False)
            if pg.locator('#grlive').count():   # v0.225: live voice (a stand-in microphone here)
                pg.click('#grlive'); pg.wait_for_selector('.grlivebox', timeout=5000)
                pg.dispatch_event('#grptt', 'pointerdown'); pg.wait_for_timeout(100)
                if not pg.evaluate("UI_DEBUG.rp && LIVEV && document.querySelector('#grptt').classList.contains('on')"): errors.append(f'{name}: hold to talk did not switch on')
                pg.dispatch_event('#grptt', 'pointerup'); pg.click('#grlive'); pg.wait_for_timeout(200)
                if pg.locator('.grlivebox').count(): errors.append(f'{name}: turning live voice off left its controls up')
            else: errors.append(f'{name}: no live voice button in a fleetmate’s room')
            pg.evaluate("() => { FLEET._mock.hub({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: 'mockLark01:r9', data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', vn: 'The Rusty Spoon', vk: 'bar', x: 2, z: 1, yaw: 0, look: {}, crowd: [{ pid: 'X1', name: 'Dee', act: 'drink_bar', look: {}, cr: 90, tx: { risk: 50 }, sk: 0.5, will: 60, busy: 0 }] }) }); }")   # v0.238: the owner's crew can sit in
            pg.wait_for_function("UI_DEBUG.rp().owner && UI_DEBUG.rp().owner.X1", timeout=10000)
            pg.evaluate("GROOM.current().place(-4.5, -3.4)"); pg.evaluate("GROOM.current().use('cards')"); pg.wait_for_selector('#cdh', timeout=6000)   # v0.216: a fleetmate's card table
            if not pg.locator('[data-cdgo="bj"]').count(): errors.append(f'{name}: a guest can’t start a game at a fleetmate’s empty card table')   # v0.237: anyone can start a game
            else:
                if not pg.locator('[data-cdinv="X1"]').count():   # she may have wandered over and sat down already
                    if 'Dee' not in pg.inner_text('#grside'): errors.append(f'{name}: the bar owner’s crew can’t be invited to a guest’s game')
                else: pg.click('[data-cdinv="X1"]'); pg.wait_for_timeout(200)
                pg.click('[data-cdgo="bj"]'); pg.wait_for_selector('.cdpanel', timeout=4000); pg.wait_for_timeout(4500)
                if pg.evaluate("(() => { const r = FLEET._mock.hub({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: 'mockLark01:r9', data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', vn: 'The Rusty Spoon', vk: 'bar' }) }); const me = r.here.find(x => x.id === SIM.S.fh.id); return !!(me && me.d.tbl); })()") is not True: errors.append(f'{name}: a guest’s own game is not shared with the room')
                if pg.locator('#cdleave').count(): pg.click('#cdleave')
                pg.wait_for_timeout(300)
            if pg.locator('#cdx').count() and pg.locator('#cdx').is_visible(): pg.click('#cdx')
            pg.evaluate("() => FLEET._mock.hub({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: 'mockLark01:r9', data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', vn: 'The Rusty Spoon', vk: 'bar', x: 2, z: 1, yaw: 0, look: {}, rl: { seed: 5, round: 3, last: { r: 2, n: 7 }, players: [{ id: 'mockLark01', name: 'Kim Lark' }] } }) })")   # v0.239: bet at a fleetmate's wheel
            try:
                pg.wait_for_function("(UI_DEBUG.rp().games || []).some(g => g.kind === 'rl')", timeout=10000); pg.evaluate("GROOM.current().place(-4.5, -3.4)"); pg.evaluate("GROOM.current().use('cards')"); pg.wait_for_selector('.rlpanel', timeout=6000)
                pg.evaluate("document.querySelectorAll('.rldet').forEach(d => { d.open = true; })"); cr0 = pg.evaluate("SIM.S.people[SIM.S.captain].cr"); pg.click('[data-rlb="red"]'); pg.wait_for_function("UI_DEBUG.rp().rb && UI_DEBUG.rp().rb.r === 3", timeout=4000)
                pg.evaluate("() => FLEET._mock.hub({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: 'mockLark01:r9', data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', vn: 'The Rusty Spoon', vk: 'bar', x: 2, z: 1, yaw: 0, look: {}, rl: { seed: 5, round: 4, last: { r: 3, n: 1 }, players: [{ id: 'mockLark01', name: 'Kim Lark' }] } }) })")
                pg.wait_for_function(f"SIM.S.people[SIM.S.captain].cr > {cr0}", timeout=15000); pg.click('#rlx'); pg.wait_for_timeout(200)
            except Exception as e: errors.append(f'{name}: roulette at a fleetmate’s wheel: {str(e)[:120]}')
            pg.evaluate("() => FLEET._mock.hub({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: 'mockLark01:r9', data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', vn: 'The Rusty Spoon', vk: 'bar', x: 2, z: 1, yaw: 0, look: {} }) })"); pg.wait_for_timeout(2500)
            pg.evaluate("() => { const me = SIM.S.fh.id, h = FLEET._mock.hub; h({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: 'mockLark01:r9', data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', vn: 'The Rusty Spoon', vk: 'bar', x: 2, z: 1, yaw: 0, look: {}, pool: { game: 'eight', seed: 7, players: [{ id: 'mockLark01', name: 'Kim Lark' }, { id: me, name: 'Cap' }], log: [{ sh: { dx: 1, dy: 0, power: 0.9, tipX: 0, tipY: 0, elev: 0 }, by: 'mockLark01' }] } }) }); }")   # v0.218: a fleetmate racked us in
            pg.wait_for_function("(UI_DEBUG.rp().games || []).some(g => g.table === 'pool')", timeout=10000)   # v0.237: the room check-in shows who's running the table
            pg.evaluate("GROOM.current().place(1.5, -0.8)"); pg.wait_for_timeout(200); pg.evaluate("GROOM.current().use('pool')"); pg.wait_for_selector('.plview canvas', timeout=8000); pg.wait_for_timeout(500)
            if pg.evaluate("UI_DEBUG.poolNow.G.shots") != 1: errors.append(f'{name}: the fleet pool game did not catch up on the break')
            pg.screenshot(path=f'{SHOTS}/{name}_13p_fleetpool.png', full_page=False)
            if pg.evaluate("UI_DEBUG.poolNow.state().turn === SIM.S.fh.id"):
                pg.click('#plshoot'); pg.wait_for_timeout(400)
                if not pg.evaluate("UI_DEBUG.rp().ps && UI_DEBUG.rp().ps.n === 1"): errors.append(f'{name}: our fleet pool shot was not sent')
            pg.click('#plx'); pg.wait_for_timeout(300)
            pg.evaluate("() => { const me = SIM.S.fh.id, h = FLEET._mock.hub; h({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: 'mockLark01:r9', data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', vn: 'The Rusty Spoon', vk: 'bar', x: 2, z: 1, yaw: 0, look: {}, hd: { seed: 77, mode: 'stable', players: [{ id: 'mockLark01', name: 'Kim Lark' }, { id: me, name: 'Cap' }], log: [{ k: 'dose', can: 0 }] } }) }); }")   # v0.220: a fleetmate's Hot Dose trial
            pg.wait_for_function("(UI_DEBUG.rp().games || []).some(g => g.kind === 'hd')", timeout=10000)
            pg.evaluate("GROOM.current().place(-4.5, -3.4)"); pg.wait_for_timeout(200); pg.evaluate("GROOM.current().use('cards')"); pg.wait_for_selector('.hdview canvas', timeout=8000); pg.wait_for_timeout(800)
            if pg.evaluate("UI_DEBUG.hdNow.G.log.length") != 1: errors.append(f'{name}: the fleet Hot Dose trial did not catch up')
            pg.screenshot(path=f'{SHOTS}/{name}_13q_fleethotdose.png', full_page=False)
            pg.wait_for_selector('#hddose', timeout=8000); pg.click('#hddose'); pg.locator('[data-hdcan]').first.click(); pg.wait_for_timeout(400)
            if not pg.evaluate("(UI_DEBUG.rp().hs || []).some(m => m.n === 1)"): errors.append(f'{name}: our Hot Dose move was not sent')
            pg.click('#hdx'); pg.wait_for_timeout(200)
            if pg.locator('.hdview').count(): pg.click('#hdx'); pg.wait_for_timeout(300)
            try:   # v0.285: Kim goes to her Quarters; we follow
                pg.evaluate("() => { const h = FLEET._mock.hub; h({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: 'mockLark01:room:quarters', data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', vn: 'Captain Lark’s quarters', vk: 'quarters', x: 0, z: 0, yaw: 0, look: {}, crowd: [], rd: { stock: { fish: [{ key: 'st:goldfish', name: 'Goldie', species: 'Comet goldfish', look: { body: 'long', limbs: 'fins', n: 2, extras: [], eyes: 2 }, hues: ['#f08a24', '#ffd27a'], size: 1 }], bugs: [] }, trophies: [{ icon: '🏆', label: 'Kim’s cup' }], captains: [] } }) }); h({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: 'mockLark01:r9', data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', vn: 'The Rusty Spoon', vk: 'bar', x: 2, z: 1, yaw: 0, look: {}, hop: { to: 'mockLark01:room:quarters', host: 'mockLark01', name: 'Captain Lark’s quarters', kind: 'quarters', ship: 'Wandering Lark', t: Date.now() } }) }); }")
                pg.wait_for_selector('#followcard #fcgo', timeout=12000); pg.click('#fcgo')
                pg.wait_for_function("document.querySelector('.groom .grname') && /quarters/.test(document.querySelector('.groom .grname').textContent)", timeout=12000)
                pg.screenshot(path=f'{SHOTS}/{name}_13s_followed.png', full_page=False)
            except Exception as e: errors.append(f'{name}: following a fleetmate to their Quarters: {str(e)[:120]}')
            pg.click('#grleave'); pg.wait_for_timeout(500)
            if pg.locator('.groom').count(): errors.append(f'{name}: leaving a fleetmate’s room did not close it')
            vid = pg.evaluate("(() => { const S = SIM.S; let v = SIM.venues()[0]; if (!v) { const r = S.rooms.find(x => x.built && !['cryo_bay', 'bridge', 'quarters'].includes(x.type)); window._grT2 = [r.uid, r.type]; r.type = 'lounge'; v = SIM.venues()[0]; } return v ? v.id : null; })()")   # v0.236: invite a fleetmate from our own bar
            pg.evaluate(f"UI_DEBUG.openVenue('{vid}')"); pg.wait_for_selector('.groom canvas', timeout=8000); pg.click('#grlist'); pg.wait_for_selector('#grinvite', timeout=4000); pg.click('#grinvite')
            pg.wait_for_selector('[data-inv="mockLark01"]', timeout=4000); pg.click('[data-inv="mockLark01"]'); pg.wait_for_function("document.querySelector('[data-inv=mockLark01]') && /Invited/.test(document.querySelector('[data-inv=mockLark01]').textContent)", timeout=6000)
            if not pg.evaluate("(() => { const r = FLEET._mock.hub({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'sync' }); return (r.inbox || []).some(x => /\"inv\"/.test(x.payload)); })()"): errors.append(f'{name}: the invite never reached the fleetmate')
            if pg.locator('#sheetclose').count(): pg.click('#sheetclose'); pg.wait_for_timeout(150)
            pg.evaluate("(k) => FLEET._mock.hub({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'grp', venue: k, data: JSON.stringify({ cap: 'Kim Lark', ship: 'Wandering Lark', x: 1, z: 1, yaw: 0, look: {}, pool: { game: 'eight', seed: 7, players: [{ id: 'mockLark01', name: 'Kim Lark' }, { id: 'CAM', name: 'CAM' }], log: [] } }) })", pg.evaluate(f"SIM.S.fh.id + ':{vid}'"))   # v0.237: a guest's game in our bar shows in Active games
            try:
                pg.wait_for_selector('#grgames:not([hidden]) [data-ggo]', timeout=10000); shot_el(pg, '#grgames', path=f'{SHOTS}/{name}_13s_activegames.png')
                if 'Kim Lark' not in pg.inner_text('#grgames'): errors.append(f'{name}: Active games does not say who runs the game')
                pg.locator('[data-ggo]').first.click(); pg.wait_for_selector('.plview canvas', timeout=15000)
                if pg.evaluate("UI_DEBUG.poolNow && UI_DEBUG.poolNow.runner") != 'mockLark01': errors.append(f'{name}: watching a guest’s pool game is not following them')
                pg.click('#plx'); pg.wait_for_timeout(300)
            except Exception as e: errors.append(f'{name}: Active games / watching a guest’s game: {str(e)[:120]}')
            pg.click('#grleave'); pg.wait_for_timeout(500); pg.evaluate("(() => { const t = window._grT2; if (t) { const r = SIM.S.rooms.find(x => x.uid === t[0]); if (r) r.type = t[1]; } })()")
    except Exception as ex: errors.append(f'{name}: voice notes/music: {str(ex)[:200]}')
    if pg.locator('#sheetclose').count(): pg.click('#sheetclose'); pg.wait_for_timeout(150)
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_selector('[data-flview]', timeout=8000)
    pid = pg.evaluate("(() => { const q = SIM.S.order.map(id => SIM.S.people[id]).find(x => x && !x.isCaptain && x.state === 'active' && !x.fleet); return q ? q.id : null; })()")   # v0.203: exchange and prisoner cards
    if pid:
        pg.evaluate(f"UI_DEBUG.openExchange('{pid}')"); pg.wait_for_timeout(300)
        if pg.locator('#exgo').count() < 1: errors.append(f'{name}: the exchange sheet did not open')
        else: shot_loc(pg, pg.locator('.sheet').first, f'{SHOTS}/{name}_13f_exchange.png')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    pg.evaluate("(() => { SIM.S.prisoners = (SIM.S.prisoners || []).concat([{ id: 'prT1', name: { first: 'Rook', last: 'Vane' }, pid: Object.keys(SIM.D.ppl).find(k => SIM.D.ppl[k].crew), mood: 'willing', taken: 0, from: 'raider', fac: null, rank: null }]); })()")
    pg.evaluate("UI_DEBUG.openPrisoner('prT1')"); pg.wait_for_timeout(300)
    if 'Prisoner' not in pg.inner_text('.sheet') or pg.locator('#prsend').count() < 1: errors.append(f'{name}: prisoner card missing or no transfer')
    else: shot_loc(pg, pg.locator('.sheet').first, f'{SHOTS}/{name}_13g_prisoner.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150); pg.evaluate("SIM.S.prisoners = SIM.S.prisoners.filter(x => x.id !== 'prT1')")
    if pg.evaluate('V3D.ok'):   # v0.204: watch a friend, and calls, in the live view
        pg.evaluate("UI_DEBUG.settings.miniOff = false; UI_DEBUG.settings.mini = Object.assign(UI_DEBUG.settings.mini || {}, { open: true, tab: 'inside', cam: 'follow', full: false }); UI_DEBUG.renderAll()"); pg.wait_for_timeout(800)
        try:
            pg.wait_for_selector('#minisrc option[value="mockLark01"]', state='attached', timeout=8000); pg.select_option('#minisrc', 'mockLark01')
            pg.wait_for_function("(document.getElementById('minicap') || {}).textContent && document.getElementById('minicap').textContent.includes('Wandering Lark')", timeout=15000)
            pg.evaluate("(UI_DEBUG.callQ = UI_DEBUG.callQ || []).push({ name: 'Ines Ruiz', ship: 'Wandering Lark', text: 'Hello from the Lark!', look: null, go: 'comms' })"); pg.wait_for_selector('.minicall', timeout=5000)
            shot_loc(pg, pg.locator('#minibox'), f'{SHOTS}/{name}_13h_watchfriend.png'); pg.click('[data-callx]'); pg.select_option('#minisrc', '')
        except Exception as ex: errors.append(f'{name}: watching a friend in the live view: {ex}')
        pg.evaluate("UI_DEBUG.settings.miniOff = true; UI_DEBUG.renderAll()"); pg.wait_for_timeout(200)
    if pg.locator('#flboard').count():   # v0.202: records board and challenges
        pg.click('#flboard'); pg.wait_for_selector('#fbtable')
        if pg.locator('#fbtable tbody tr').count() < 10: errors.append(f'{name}: fleet records board is empty')
        shot_loc(pg, pg.locator('.sheet').first, f'{SHOTS}/{name}_13e_board.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
        pg.click('#flchalnew'); pg.wait_for_selector('#cngo'); pg.select_option('#cnstat', 'meals'); pg.click('#cngo'); pg.wait_for_timeout(300)
        if pg.locator('#flchal li').count() < 1: errors.append(f'{name}: the new challenge is not listed')
    else: errors.append(f'{name}: no fleet records card')
    held = pg.evaluate('!!UI_DEBUG.paused'); pg.evaluate('UI_DEBUG.paused = true')   # time stands still, so nobody eats while we count the gift
    food = pg.evaluate('SIM.S.res.food'); n0 = pg.evaluate('SIM.S.order.length')
    pg.locator('[data-flview]').first.click(); pg.wait_for_selector('#arok'); shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_13a_arrivals.png'); pg.click('#arok'); pg.wait_for_timeout(500)
    if pg.evaluate('SIM.S.order.length') != n0 + 2: errors.append(f'{name}: the two crew did not come aboard')
    pg.locator('[data-flok]').first.click(); pg.wait_for_timeout(500)
    if pg.evaluate('SIM.S.res.food') < food + 24: errors.append(f'{name}: the gift of food did not arrive: ' + str([food, pg.evaluate('SIM.S.res.food')]))
    pg.evaluate(f"UI_DEBUG.paused = {'true' if held else 'false'}")
    # chatter and a gift back
    pg.fill('#flmsgin', 'Hello from the test'); pg.click('#flpost'); pg.wait_for_timeout(700)
    if 'Hello from the test' not in pg.inner_text('#main'): errors.append(f'{name}: the fleet message did not post')
    pg.locator('[data-flsend]').first.click(); pg.wait_for_selector('#gsend'); pg.fill('#gn', '5'); pg.click('#gsend'); pg.wait_for_timeout(600)
    if pg.locator('[data-flback]').count() != 1: errors.append(f'{name}: the gift is not shown as on the way')
    pg.locator('[data-flback]').first.click(); pg.wait_for_timeout(600)
    if pg.locator('[data-flback]').count() != 0: errors.append(f'{name}: calling the gift back failed')
    # transfer someone from their file, then call them back
    pid = pg.evaluate("SIM.working().find(p => !p.isCaptain).id")
    pg.evaluate(f"UI_DEBUG.openPerson('{pid}')"); pg.wait_for_selector('#pfleet'); pg.click('#pfleet'); pg.wait_for_selector('#trgo')
    shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_13b_transfer.png'); pg.click('#trgo'); pg.wait_for_timeout(700)
    if pg.evaluate(f"SIM.S.people['{pid}'].state") != 'departed': errors.append(f'{name}: the transfer did not send them')
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(200)
    pg.locator('[data-flback]').first.click(); pg.wait_for_timeout(700)
    if pg.evaluate(f"SIM.S.people['{pid}'].state") != 'active': errors.append(f'{name}: calling crew back failed')
    # the friend's Daily Gale
    pg.locator('[data-flgale]').first.click(); pg.wait_for_selector('#paperhead')
    if 'greenhouse' not in pg.inner_text('#main'): errors.append(f'{name}: the friend’s Gale did not show')
    pg.screenshot(path=f'{SHOTS}/{name}_13c_fleetgale.png', full_page=True); no_overflow(pg, name, 'fleet gale')
    # v0.67: the portal and the friend's galaxy on the star map
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="map"]'); pg.wait_for_timeout(300)
    if pg.locator('[data-mapbr]').count() < 2: errors.append(f'{name}: no galaxy picker on the star map')
    else:
        code = pg.evaluate("SIM.brCode('mockLark01')")
        pg.locator(f'[data-mapbr="{code}"]').first.click(); pg.wait_for_timeout(400)
        if 'portal' not in pg.inner_text('#main'): errors.append(f'{name}: the portal is not described at home')
        pg.click(f'[data-sysl="{code}_sys3"]'); pg.wait_for_timeout(300)
        t = pg.inner_text('#syspanel')
        if 'Greenhope' not in t or 'Wandering Lark' not in t: errors.append(f'{name}: the friend’s ship and colony are not shown: ' + t[:200])
        if 'portal' not in t.lower() and 'days' not in t: errors.append(f'{name}: no trip shown into the friend’s galaxy')
        pg.screenshot(path=f'{SHOTS}/{name}_14_friendgalaxy.png', full_page=True); no_overflow(pg, name, 'friend galaxy')
        # v0.392: the Gale is drawn only in the galaxy she's in, and the map says so anywhere else
        pg.evaluate("() => { const M = SIM.S.map; window.__mh = [M.here, M.at, M.trip]; }")
        pg.evaluate("c => { const M = SIM.S.map; M.trip = null; M.here = c + '_sys3'; M.at = null; }", code); pg.locator('[data-mapbr=""]').first.click(); pg.wait_for_timeout(300)
        t = pg.inner_text('#main')
        if 'isn’t in this galaxy' not in t or 'Gale here' not in pg.locator(f'[data-mapbr="{code}"]').first.inner_text(): errors.append(f'{name}: the map does not say the Gale is in another galaxy')
        if pg.locator('#starmap circle[stroke="#f0a63a"]').count(): errors.append(f'{name}: the Gale’s ring is drawn in the wrong galaxy')
        pg.screenshot(path=f'{SHOTS}/{name}_14_galeaway.png', full_page=True); no_overflow(pg, name, 'gale in another galaxy')
        pg.click('[data-galeshow]'); pg.wait_for_timeout(300)
        if pg.locator('#galeaway').count() or pg.locator(f'[data-mapbr="{code}"]').first.get_attribute('aria-pressed') != 'true': errors.append(f'{name}: Show me did not open the galaxy she is in')
        pg.evaluate("() => { const M = SIM.S.map; [M.here, M.at, M.trip] = window.__mh; }")
        pg.locator('[data-mapbr=""]').first.click(); pg.wait_for_timeout(200)
    # v0.68: view and walk the pretend friend's ship, and see it in the system view
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
    if pg.locator('[data-flvisit]').count() < 1: errors.append(f'{name}: no View their ship button')
    else:
        pg.locator('[data-flvisit]').first.click(); pg.wait_for_selector('#visit', timeout=15000); pg.wait_for_timeout(900)
        if 'Wandering Lark' not in pg.inner_text('#visit'): errors.append(f'{name}: the visit did not open the Lark')
        pg.screenshot(path=f'{SHOTS}/{name}_15_visit_ext.png')
        pg.locator('#visit [data-vdk="0"]').first.click(); pg.wait_for_timeout(700); pg.click('#vwalk2'); pg.wait_for_timeout(400)
        pg.click('[data-vf="fw"]'); pg.click('[data-vf="tl"]'); pg.wait_for_timeout(600)
        pg.screenshot(path=f'{SHOTS}/{name}_15b_visit_walk.png'); no_overflow(pg, name, 'visit')
        pg.evaluate('UI_DEBUG.paused = true'); food = pg.evaluate('SIM.S.res.food')
        pg.click('#vclose'); pg.wait_for_timeout(300)
        if pg.locator('#visit').count(): errors.append(f'{name}: the visit did not close')
        if pg.evaluate('SIM.S.res.food') != food: errors.append(f'{name}: visiting changed our game')
        pg.evaluate('UI_DEBUG.paused = false')
    code = pg.evaluate("SIM.brCode('mockLark01')")
    pg.evaluate(f"SIM.teleport('{code}_sys3')"); pg.click('[data-msub="map"]'); pg.wait_for_timeout(300)
    if pg.locator('[data-mapmode="system"]').count(): pg.click('[data-mapmode="system"]'); pg.wait_for_timeout(1200)
    pg.screenshot(path=f'{SHOTS}/{name}_15c_system_friend.png'); pg.evaluate("SIM.teleport('landfall')")
    # v0.69: the Lark parks at Landfall with us and its sensors see a flare; and a replay of its last event
    pg.evaluate("""() => { const h = FLEET._mock.hub, F = { id: 'mockLark01', name: 'Wandering Lark', captain: 'Captain Ines Ruiz' }, now = Date.now();
      SIM.S.hazard = null; SIM.S.cfg.switches.events = true; SIM.S.hazNext = SIM.S.t + 9 * SIM.DAY;   // none of our own meanwhile
      h({ pass: 'test', ship: F, act: 'sync', info: { day: 41, awake: 18, asleep: 260, morale: 64, seed: 424242, loc: { s: 'landfall', p: null, to: null, k: 0, since: now - 9e6 },
        ev: [{ uid: 9001, kind: 'solar_flare', sys: 'landfall', lead: 3, rt: now }], hz: [{ uid: 55, kind: 'meteor_shower', fx: null, lines: ['Rocks rattle off the Lark.', 'Two rooms dented, nobody hurt.'] }] },
        posts: [{ kind: 'event:55', text: '☄️ Meteor shower: rocks rattle off the Lark.' }] }); }""")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(200); pg.click('#flnow'); pg.wait_for_timeout(1500)
    if pg.evaluate('SIM.S.hazard && SIM.S.hazard.fleet') != 'Wandering Lark': errors.append(f'{name}: the Lark’s flare was not shared with us: ' + str(pg.evaluate('SIM.S.hazard && SIM.S.hazard.kind')))
    if 'longest' not in pg.inner_text('#main'): errors.append(f'{name}: Comms does not say who calls the events here')
    if pg.locator('#fldistress').count():
        pg.click('#fldistress'); pg.wait_for_timeout(1200)
        if 'calls for help' not in pg.inner_text('#main'): errors.append(f'{name}: the distress call did not post')
    if pg.locator('[data-flreplay]').count():
        pg.locator('[data-flreplay]').first.click(); pg.wait_for_selector('#vcap', timeout=15000); pg.wait_for_timeout(3500)
        if 'Two rooms dented' not in pg.inner_text('#vcap'): errors.append(f'{name}: the replay lines did not show')
        pg.screenshot(path=f'{SHOTS}/{name}_16_replay.png'); pg.click('#vclose'); pg.wait_for_timeout(200)
    else: errors.append(f'{name}: no Replay button on the Lark’s event')
    pg.evaluate('SIM.S.hazard = null')
    # v0.70: dock with the Lark at Landfall, shore leave aboard, go aboard, see both ships outside, undock
    pg.evaluate("""() => { const h = FLEET._mock.hub, F = { id: 'mockLark01', name: 'Wandering Lark', captain: 'Captain Ines Ruiz' };
      if (!SIM.S.rooms.some(r => r.type === 'eva_airlock' || r.type === 'docking_bay')) { const r0 = SIM.S.rooms.find(r => r.type === 'lift') || SIM.S.rooms[0]; SIM.S.rooms.push(Object.assign(JSON.parse(JSON.stringify(r0)), { uid: 990001, type: 'eva_airlock' })); }
      h({ pass: 'test', ship: F, act: 'sync', info: { day: 41, awake: 18, asleep: 260, morale: 64, seed: 424242, loc: { s: 'landfall', p: null, to: null, k: 0, since: Date.now() - 9e6 }, dock: { can: true, allow: true, rooms: ['gym', 'theater', 'docking_bay', 'quarters'] } } }); }""")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(200); pg.click('#flnow'); pg.wait_for_timeout(1500)
    if pg.locator('[data-fldock]').count() < 1: errors.append(f'{name}: no Dock button with the Lark at Landfall')
    else:
        pg.locator('[data-fldock]').first.click(); pg.wait_for_timeout(1200)
        if 'Docked with the Wandering Lark' not in pg.inner_text('#main'): errors.append(f'{name}: docking did not show')
        pg.screenshot(path=f'{SHOTS}/{name}_17_docked.png', full_page=True); no_overflow(pg, name, 'docked')
        pg.click('#flsl'); pg.wait_for_selector('[data-pk^="fleetleave:"]'); pg.locator('[data-pk^="fleetleave:"]').first.click(); pg.wait_for_timeout(150); pg.click('#slgo'); pg.wait_for_timeout(300)
        if pg.evaluate("SIM.working().concat(Object.values(SIM.S.people)).filter(p => p.leaveShip).length") < 1: errors.append(f'{name}: shore leave aboard did not start')
        # v0.78: guests stroll each other's decks
        pg.wait_for_timeout(2500); pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(400)
        if pg.locator('#flguests').count() < 1: errors.append(f'{name}: no visitors listed while docked')
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300); pg.locator('[data-dk="0"]').first.click(); pg.wait_for_timeout(1500)
        if pg.evaluate("(SIM.S.guests || []).filter(id => /^G:mockLark/.test(id)).length") < 1 and pg.evaluate("!!(UI_DEBUG.deck && UI_DEBUG.deck.guestList) && UI_DEBUG.deck.guestList().length") < 1: errors.append(f'{name}: no guests walking our deck')
        pg.screenshot(path=f'{SHOTS}/{name}_17a_guests.png')
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
        if pg.locator('#flaboard').count():
            pg.click('#flaboard'); pg.wait_for_selector('#visit', timeout=15000); pg.wait_for_timeout(800)
            if pg.locator('[data-vf="fw"]').count() < 1: errors.append(f'{name}: going aboard did not start walking')
            if pg.locator('#vguests').count() < 1: errors.append(f'{name}: our visiting crew not listed aboard their ship')
            pg.click('#vclose'); pg.wait_for_timeout(200)
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(200)
        if pg.locator('[data-ext]').count(): pg.locator('[data-ext]').first.click(); pg.wait_for_timeout(2500); pg.screenshot(path=f'{SHOTS}/{name}_17b_docked_ext.png')
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(200); pg.click('#flundock'); pg.wait_for_timeout(500)
        if pg.evaluate('!!SIM.S.fh.dock'): errors.append(f'{name}: undocking failed')
    # v0.71: offer the Lark a trade; the Lark takes it and pays; then the Lark offers a repeating route we always accept
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
    pg.locator('[data-fltrade]').first.click(); pg.wait_for_selector('#tsend')
    pg.select_option('#tgw', 'metals'); pg.fill('#tgn', '40'); pg.select_option('#tww', 'food'); pg.fill('#twn', '15')
    shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_18_trade.png')
    met = pg.evaluate('SIM.S.res.metals'); pg.click('#tsend'); pg.wait_for_timeout(800)
    if pg.evaluate('SIM.S.res.metals') != met - 40: errors.append(f'{name}: the trade offer did not hold our metals')
    pg.evaluate("""() => { const h = FLEET._mock.hub, F = { id: 'mockLark01', name: 'Wandering Lark' }, me = SIM.S.fh.id;
      const r = h({ pass: 'test', ship: F, act: 'sync' }); const off = r.inbox.find(x => /trade/.test(x.payload));
      if (off) { h({ pass: 'test', ship: F, act: 'claim', mid: off.id, accept: true });
        h({ pass: 'test', ship: F, act: 'send', to: me, kind: 'gift', mid: 'mockPay' + Date.now().toString(36), payload: JSON.stringify({ v: 1, gift: { kind: 'res', res: 'food', n: 15 }, pay: off.id }) }); }
      h({ pass: 'test', ship: F, act: 'send', to: me, kind: 'gift', mid: 'mockRt1' + Date.now().toString(36), payload: JSON.stringify({ v: 1, gift: { kind: 'res', res: 'water', n: 7 }, trade: { want: { kind: 'res', res: 'parts', n: 2 }, route: 'rtLark' } }) }); }""")
    food = pg.evaluate('SIM.S.res.food'); pg.click('#flnow'); pg.wait_for_timeout(2500)
    if pg.evaluate('SIM.S.res.food') < food + 15: errors.append(f'{name}: the Lark’s payment did not settle the trade')
    if pg.locator('[data-fltake]').count() < 1: errors.append(f'{name}: the Lark’s route offer is not in deliveries')
    else:
        pg.locator('[data-flalways]').first.check(); wat = pg.evaluate('SIM.S.res.water'); pg.locator('[data-fltake]').first.click(); pg.wait_for_timeout(1500)
        if pg.evaluate('SIM.S.res.water') < wat + 7: errors.append(f'{name}: accepting the trade did not bring the water')
        if not pg.evaluate("(SIM.S.fh.autoRoute || {}).rtLark"): errors.append(f'{name}: always-accept was not remembered')
        pg.evaluate("""() => FLEET._mock.hub({ pass: 'test', ship: { id: 'mockLark01', name: 'Wandering Lark' }, act: 'send', to: SIM.S.fh.id, kind: 'gift', mid: 'mockRt2' + Date.now().toString(36), payload: JSON.stringify({ v: 1, gift: { kind: 'res', res: 'water', n: 7 }, trade: { want: { kind: 'res', res: 'parts', n: 2 }, route: 'rtLark' } }) })""")
        wat = pg.evaluate('SIM.S.res.water'); pg.click('#flnow'); pg.wait_for_timeout(2500)
        if pg.evaluate('SIM.S.res.water') < wat + 7: errors.append(f'{name}: the repeating route was not accepted by itself')
    pg.screenshot(path=f'{SHOTS}/{name}_18b_trades.png', full_page=True); no_overflow(pg, name, 'trades')
    # v0.72: found a station, take the helm (the interface swaps), build, go back, view it
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
    pg.evaluate("SIM.S.res.metals = Math.max(SIM.S.res.metals, 2000); SIM.S.res.parts = Math.max(SIM.S.res.parts, 1000); SIM.S.map.trip = null")
    pg.click('[data-msub="map"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
    if pg.locator('#stfound').count() < 1: errors.append(f'{name}: no Found a station control')
    else:
        home_name = pg.evaluate('SIM.S.shipName'); home_rooms = pg.evaluate('SIM.S.rooms.length')
        pg.fill('#stname', 'Fleet Haven'); pg.click('#stfound')
        try: pg.wait_for_selector('#helmbar', timeout=20000)
        except Exception: errors.append(f'{name}: no helm bar after founding: ' + (pg.inner_text('#stmsg') if pg.locator('#stmsg').count() else '?') + ' / ' + (pg.inner_text('.toast') if pg.locator('.toast').count() else '')); raise
        pg.wait_for_timeout(800)
        if pg.evaluate('SIM.S.shipName') != 'Fleet Haven' or not pg.evaluate('!!SIM.S.station'): errors.append(f'{name}: the interface did not swap to the station')
        pg.screenshot(path=f'{SHOTS}/{name}_19_station_deck.png')
        if pg.locator('[data-ext]').count(): pg.locator('[data-ext]').first.click(); pg.wait_for_timeout(2000); pg.screenshot(path=f'{SHOTS}/{name}_19b_station_ext.png')
        ok_build = pg.evaluate("""() => { for (let y = 0; y < 33; y++) for (let x = 0; x < 33; x++) if (SIM.canBuild('lounge', x, y, { deck: 0, variant: 'large' }) === '') return SIM.build('lounge', x, y, { deck: 0, variant: 'large' }) === ''; return false; }""")
        if not ok_build: errors.append(f'{name}: could not build a large lounge on the station')
        if 'only one' in pg.evaluate("SIM.canBuild('cryo_bay', 0, 0, { deck: 0 })"): errors.append(f'{name}: a station still cannot build a cryo bay')   # v0.152
        pg.evaluate("UI_DEBUG.homeNews('Word from the ship while we hold the helm')")   # v0.154
        if not pg.evaluate("UI_DEBUG.updatesAll().some(n => /Word from the ship/.test(n.text))"): errors.append(f'{name}: at the helm, our own ship\'s updates are missing from the inbox')
        pg.wait_for_timeout(500); pg.click('#helmback'); pg.wait_for_timeout(1500)
        if pg.evaluate('SIM.S.shipName') != home_name or pg.evaluate('SIM.S.rooms.length') != home_rooms: errors.append(f'{name}: back on our ship, something changed')
        if pg.locator('#helmbar').count(): errors.append(f'{name}: the helm bar stayed after going back')
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
        if pg.locator('[data-stview]').count():
            pg.locator('[data-stview]').first.click(); pg.wait_for_selector('#visit', timeout=15000); pg.wait_for_timeout(1500)
            if 'Fleet Haven' not in pg.inner_text('#visit'): errors.append(f'{name}: viewing the station failed')
            if pg.evaluate("UI_DEBUG.visit && UI_DEBUG.visit.X.S.rooms.some(r => r.type === 'lounge' && r.variant === 'large')") is not True: errors.append(f'{name}: the large lounge did not save with the station')
            pg.screenshot(path=f'{SHOTS}/{name}_19c_station_view.png'); pg.click('#vclose'); pg.wait_for_timeout(200)
        else: errors.append(f'{name}: the station is not listed in Comms')
    # v0.73: dock at the station, go aboard, move someone to live there
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(200); pg.click('#flnow'); pg.wait_for_timeout(2500)
    if pg.locator('[data-stdock]').count() < 1: errors.append(f'{name}: no Dock button for the station here')
    else:
        pg.locator('[data-stdock]').first.click(); pg.wait_for_timeout(1500)
        if not pg.evaluate('!!(SIM.S.fh.dock && SIM.S.fh.dock.station)'): errors.append(f'{name}: docking at the station failed')
        if 'Docked with' not in pg.inner_text('#main') and 'docked' not in pg.inner_text('#main'): errors.append(f'{name}: no docked card for the station')
        # v0.83: the station on the map, and outside our ship
        pg.click('[data-msub="map"]'); pg.wait_for_timeout(1500)
        pg.evaluate("Object.assign(SIM.S.res, { silicates: 500, metals: Math.max(SIM.S.res.metals, 800), parts: Math.max(SIM.S.res.parts, 400) }); UI_DEBUG.sysSel = SIM.S.map.here; UI_DEBUG.mapBr = null"); pg.click('[data-msub="missions"]'); pg.click('[data-msub="map"]'); pg.wait_for_timeout(800)
        if pg.locator('#buildrelay').count() < 1:
            if 'Relay point' not in pg.inner_text('#syspanel'): errors.append(f'{name}: the station here is not shown as a relay point: ' + pg.inner_text('#syspanel')[:200])
        else:
            pg.click('#buildrelay'); pg.wait_for_selector('#rlgo'); pg.click('#rlgo'); pg.wait_for_timeout(300)
            if pg.evaluate("(SIM.S.relays || []).length") != 1: errors.append(f'{name}: building a relay did not start')
        # v0.116: send a relay pod to another system
        tgt = pg.evaluate("(() => { Object.assign(SIM.S.res, { metals: 5000, parts: 5000, silicates: 5000, fuel: Math.max(SIM.S.res.fuel, 5000) }); const sy = SIM.S.map.systems.find(q => q.id !== SIM.S.map.here && SIM.canLaunchPod(q.id) === ''); if (!sy) return null; UI_DEBUG.sysSel = sy.id; return sy.id; })()")
        if tgt:
            pg.click('[data-msub="missions"]'); pg.click('[data-msub="map"]'); pg.wait_for_timeout(800)
            if pg.locator('#sendpod').count() < 1: errors.append(f'{name}: no Send a relay pod button for a system without a relay')
            else:
                pg.click('#sendpod'); pg.wait_for_selector('#podgo'); shot_loc(pg, pg.locator('.sheet').last, f'{SHOTS}/{name}_27b_relaypod.png'); pg.click('#podgo'); pg.wait_for_timeout(400)
                if pg.evaluate(f"!(SIM.S.pods || []).some(q => q.to === '{tgt}')"): errors.append(f'{name}: sending a relay pod did not work')
                elif 'relay pod is on the way' not in pg.inner_text('#syspanel'): errors.append(f'{name}: the map does not show the pod on its way')
            pg.evaluate("UI_DEBUG.sysSel = SIM.S.map.here"); pg.click('[data-msub="missions"]'); pg.click('[data-msub="map"]'); pg.wait_for_timeout(500)
        if pg.locator('#flstations [data-stopen]').count() < 1: errors.append(f'{name}: no Fleet stations list on the map')
        else:
            pg.screenshot(path=f'{SHOTS}/{name}_27_station_map.png'); pg.locator('#flstations [data-stopen]').first.click(); pg.wait_for_timeout(400)
            if pg.locator('.sheet [data-stview]').count() < 1: errors.append(f'{name}: tapping a station on the map did not open its panel')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
        if pg.locator('[data-ext]').count(): pg.locator('[data-ext]').first.click(); pg.wait_for_timeout(3000); pg.screenshot(path=f'{SHOTS}/{name}_27b_docked_station_ext.png')
        # v0.101: docked at a station, we can throw a party there
        pg.click('[data-tab="missions"]'); pg.wait_for_timeout(300); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(600)
        if pg.locator('[data-stparty]').count() < 1: errors.append(f'{name}: no Throw a party button while docked at a station')
        else:
            t0 = pg.evaluate("SIM.econ().treasury"); pg.evaluate("SIM.econ().treasury = Math.max(SIM.econ().treasury, 5000)"); t0 = pg.evaluate("SIM.econ().treasury")
            pg.locator('[data-stparty]').first.click(); pg.wait_for_timeout(200); pg.locator('[data-stparty]').first.click(); pg.wait_for_timeout(2500)
            if pg.evaluate("SIM.econ().treasury") >= t0: errors.append(f'{name}: throwing a party did not go through')
            pg.screenshot(path=f'{SHOTS}/{name}_28_party.png')
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
        # v0.98.3: another fleet ship docked at the same station shows outside our ship too
        if pg.locator('[data-ext]').count():
            pg.evaluate('''(() => { const F = SIM.S.fh, m = (F.members || []).find(x => x.id !== F.id); if (!m) return; m.info = m.info || {}; m.info.dock = { with: F.dock.fid }; UI_DEBUG.T.fst().next = Date.now() + 1e9; UI_DEBUG.dockG = null; })()''')
            pg.click('[data-tab="crew"]'); pg.wait_for_timeout(300); pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
            if pg.locator('[data-ext]').count(): pg.locator('[data-ext]').first.click()
            pg.wait_for_timeout(5000)
            if pg.evaluate("!!(UI_DEBUG.hull && UI_DEBUG.dockG && UI_DEBUG.dockG.okey)") is not True: errors.append(f'{name}: the other docked ship was not picked up for our exterior view')
            pg.screenshot(path=f'{SHOTS}/{name}_27c_docked_station_others.png')
            pg.evaluate("(() => { const F = SIM.S.fh, m = (F.members || []).find(x => x.id !== F.id); if (m && m.info) delete m.info.dock; UI_DEBUG.T.fst().next = 0; })()")
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
        pid = pg.evaluate("(SIM.working().find(p => !p.isCaptain && p.state === 'active') || {}).id")
        if pid and pg.evaluate("Object.keys(UI_DEBUG.STA.keep).length") > 0:
            pg.evaluate(f"UI_DEBUG.openPerson('{pid}')"); pg.wait_for_selector('#pfleet'); pg.click('#pfleet'); pg.wait_for_selector('#trto')
            st = pg.evaluate("[...document.querySelectorAll('#trto option')].map(o => o.value).find(v => v.startsWith('st'))")
            if not st: errors.append(f'{name}: the station is not offered as a home')
            else:
                pg.select_option('#trto', st); pg.click('#trgo'); pg.wait_for_timeout(1200)
                if pg.evaluate(f"SIM.S.people['{pid}'].state") != 'departed': errors.append(f'{name}: they did not move to the station')
                if not pg.evaluate(f"Object.values(UI_DEBUG.STA.keep).some(k => k.X.S.order.length > 1)"): errors.append(f'{name}: the station did not take them in')
        else: errors.append(f'{name}: the station is not being kept in the background')
        pg.screenshot(path=f'{SHOTS}/{name}_20_station_life.png', full_page=True); no_overflow(pg, name, 'station life')
    # v0.74: the station bank, and supplies from the station to a colony of ours
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
    order = pg.evaluate("(() => { const hs = [...document.querySelectorAll('#app h3')].map(h => h.textContent.trim()); const hub = hs.findIndex(t => /Fleet Hub/.test(t)), st = hs.findIndex(t => /station/i.test(t)), sh = hs.indexOf('Ships'); return hub >= 0 && st > hub && sh > st ? 'ok' : hs.join(' | ').slice(0, 300); })()")   # v0.117
    if order != 'ok': errors.append(f'{name}: Comms order is not Fleet Hub, stations, Ships: {order}')
    if pg.locator('[data-stbank]').count() < 1: errors.append(f'{name}: no Bank button')
    else:
        met = pg.evaluate('SIM.S.res.metals')
        pg.locator('[data-stbank]').first.click(); pg.wait_for_selector('#bkin'); pg.select_option('#bkw', 'metals'); pg.fill('#bkn', '100'); pg.click('#bkin'); pg.wait_for_timeout(1200)
        if pg.evaluate('SIM.S.res.metals') > met - 100: errors.append(f'{name}: the deposit did not leave our stores')
        pg.locator('[data-sthelm]').first.click(); pg.wait_for_selector('#helmbar', timeout=15000); pg.wait_for_timeout(600)
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
        if pg.locator('[data-ext]').count():
            pg.locator('[data-ext]').first.click(); pg.wait_for_timeout(3500)
            if pg.locator('#dockedhere').count() < 1: errors.append(f'{name}: no Docked here list at the station helm')
            pg.screenshot(path=f'{SHOTS}/{name}_27c_station_helm_ext.png')
        pg.locator('[data-dk="0"]').first.click(); pg.wait_for_timeout(2500)
        if pg.evaluate("!!(UI_DEBUG.deck && UI_DEBUG.deck.dockedList)") and pg.evaluate("UI_DEBUG.deck.dockedList().length") < 1: errors.append(f'{name}: our docked ship is not outside the station airlocks')
        shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_27d_station_deck_docked.png')
        pg.click('[data-tab="crew"]'); pg.wait_for_timeout(300); pg.click('[data-csub="people"]'); pg.wait_for_timeout(400); pg.locator('[data-person]').first.click(); pg.wait_for_timeout(500)
        if pg.locator('.sheet').count() < 1: errors.append(f'{name}: the station captain’s panel did not open')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        if pg.evaluate("Object.values(SIM.S.bank || {}).some(a => a.metals >= 100)") is not True: errors.append(f'{name}: the bank deposit is not in the station')
        if pg.evaluate("(UI_DEBUG.STA && (window.SIM.S.station ? 1 : 0))") and pg.evaluate("1"):
            pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
            if pg.locator('[data-stdrop]').count():
                pg.locator('[data-stdrop]').first.click(); pg.wait_for_timeout(400)
                if pg.locator('#sugo').count(): pg.fill('[data-sun="0"]', '40'); pg.locator('.suopt input').last.check(); pg.wait_for_timeout(300); pg.click('#sugo'); pg.wait_for_timeout(700)
            pg.screenshot(path=f'{SHOTS}/{name}_21_station_helm_comms.png', full_page=True)
        # v0.98.2: the station setting and the two rescue buttons, at the helm
        pg.click('[data-tab="menu"]'); pg.wait_for_timeout(300); pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
        if pg.locator('#sstbg').count() < 1: errors.append(f'{name}: no Keep running setting at the station helm')
        elif pg.locator('#sstbg').is_checked(): errors.append(f'{name}: a station should wait by default (Keep running off)')
        if pg.locator('[data-ad="strestore"]').count() < 1 or pg.locator('[data-ad="stsupply"]').count() < 1: errors.append(f'{name}: no station rescue buttons in admin')
        else:
            pg.evaluate("(() => { const p = Object.values(SIM.S.people).find(q => q && !q.guest); if (p) { p.state = 'dead'; p.cause = 'test'; } SIM.S.res.food = 0; })()")
            pg.locator('[data-ad="strestore"]').click(); pg.locator('[data-ad="strestore"]').click(); pg.wait_for_timeout(300)
            if pg.evaluate("Object.values(SIM.S.people).some(q => q && !q.guest && q.state === 'dead')"): errors.append(f'{name}: Restore the station did not bring everyone back')
            pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)"); pg.wait_for_timeout(150)
            pg.locator('[data-ad="stsupply"]').click(); pg.locator('[data-ad="stsupply"]').click(); pg.wait_for_timeout(300)
            if pg.evaluate("SIM.S.res.food") <= 0: errors.append(f'{name}: Restore starting supplies did not top up food')
        # v0.114: a station's place for traffic: parked, its own system; moving, the system it's passing (or none in deep space)
        lc = pg.evaluate("(() => { const X = window.SIM; if (!X.locSys) return 'missing'; if (X.locSys() !== X.S.map.here || X.stationMove() !== null) return 'parked wrong'; const keep = X.S.map.trip; const to = X.S.map.systems.find(sy => sy.id !== X.S.map.here && !sy.br); X.S.map.trip = { from: X.S.map.here, to: to.id, start: X.S.t, end: X.S.t + 30 * X.DAY, ly: 40, fuel: 0, id: X.S.t }; const a = X.locSys(), m = X.stationMove(); X.S.map.trip = keep; return a === X.S.map.here && m && m.left > 0 ? 'ok' : 'moving wrong ' + a; })()")
        if lc != 'ok': errors.append(f'{name}: a moving station does not place its traffic right: {lc}')
        # v0.112: traffic and Nearby ships at a station's helm too
        pg.click('[data-tab="missions"]'); pg.wait_for_timeout(300)
        if pg.locator('[data-msub="comms"]').count():
            pg.click('[data-msub="comms"]'); pg.wait_for_timeout(400)
            if pg.locator('#nearby').count() < 1: errors.append(f'{name}: no Nearby ships at the station helm')
            pg.click('[data-msub="map"]'); pg.wait_for_timeout(400)
            if pg.locator('#maptraffic').count() < 1: errors.append(f'{name}: no traffic on the star map at the station helm')
        else: errors.append(f'{name}: no Comms at the station helm')
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(400)
        # v0.111: our own ship's needs show at the station helm; something urgent pauses the game with a way back
        pg.evaluate('(() => { UI_DEBUG.paused = false; })()'); pg.wait_for_timeout(400)
        pg.evaluate("(() => { const H = UI_DEBUG.T.home(); H.S.distress = (H.S.distress || []).concat([{ id: 'rdHELM', sys: H.S.map.here, fid: 'x', ship: 'x', name: 'the Helm Test', pid: 'poignant', crew: 3, str: 5, at: H.S.t, until: H.S.t + 600 }]); })()"); pg.wait_for_timeout(2600)
        if pg.locator('#helmgo').count() < 1: errors.append(f'{name}: an urgent call to our own ship did not reach the station helm')
        else:
            if not pg.evaluate('UI_DEBUG.paused'): errors.append(f'{name}: an urgent call to our own ship did not pause the game at the helm')
            shot_el(pg, '#helmbar', path=f'{SHOTS}/{name}_48_helm_ship_alert.png'); pg.click('#helmmore > summary'); pg.wait_for_timeout(200); pg.click('#helmok'); pg.wait_for_timeout(300)
        pg.evaluate("(() => { const H = UI_DEBUG.T.home(); H.S.distress = (H.S.distress || []).filter(d => d.id !== 'rdHELM'); })()")
        # v0.110.1: station saves are packed small; a station too big to share never traps you at the helm
        pg.evaluate("UI_DEBUG.T.saveHelm()"); pg.wait_for_timeout(1500)
        sz = pg.evaluate("(() => { const s = UI_DEBUG.T.sta(); return s.size && s.size[s.id]; })()")
        if not sz or sz['packed'] * 3 > sz['raw']: errors.append(f'{name}: the station save is not being packed small: {sz}')
        mx = pg.evaluate("UI_DEBUG.T.stn().maxSaveChars"); pg.evaluate("UI_DEBUG.T.stn().maxSaveChars = 500; UI_DEBUG.T.stn().maxDriveChars = 500")
        pg.click('#helmback'); pg.wait_for_timeout(1800)
        if pg.locator('#helmbar').count(): errors.append(f'{name}: a station too big to store still traps you at the helm')
        elif not pg.evaluate("Object.values(UI_DEBUG.T.sta().keep || {}).some(k => k.stuck)"): errors.append(f'{name}: the too-big station was not kept on this device')
        pg.evaluate(f"UI_DEBUG.T.stn().maxSaveChars = {mx}; delete UI_DEBUG.T.stn().maxDriveChars")
        t0 = pg.evaluate("(() => { const k = Object.values(UI_DEBUG.T.sta().keep || {})[0]; return k ? k.X.S.t : null; })()")
        if t0 is not None:
            pg.wait_for_timeout(2500)
            if pg.evaluate("(() => { const k = Object.values(UI_DEBUG.T.sta().keep || {})[0]; return k ? k.X.S.t : null; })()") != t0: errors.append(f'{name}: a station nobody is at the helm of kept running')
        if pg.locator('#helmbar').count(): errors.append(f'{name}: still at the helm')
        # v0.115: station watch: a station this game runs asks for an answer; it pauses this game and shows in the inbox with the answers
        if pg.evaluate("Object.keys(UI_DEBUG.T.sta().keep || {}).length"):
            pg.evaluate("(() => { UI_DEBUG.paused = false; const k = Object.values(UI_DEBUG.T.sta().keep)[0]; const X = k.X; X.S.peoples.poignant = X.S.peoples.poignant || { contact: 0, attitude: 0, lang: 0 }; X.S.encounter = { kind: 'poignant', sys: X.S.map.here, day: 0, at: X.S.t }; })()"); pg.wait_for_timeout(2500)
            if not pg.evaluate('UI_DEBUG.paused'): errors.append(f'{name}: an urgent station alert did not pause the game running it')
            pg.click('#ibbtn'); pg.wait_for_selector('#ibneeds', timeout=5000)
            if pg.locator('[data-ibsa$="|talk"]').count() < 1: errors.append(f'{name}: the station alert has no answers in the inbox')
            else:
                shot_loc(pg, pg.locator('#ibneeds'), f'{SHOTS}/{name}_49_station_watch.png'); pg.locator('[data-ibsa$="|talk"]').first.click(); pg.wait_for_timeout(500)
                if pg.evaluate("Object.values(UI_DEBUG.T.sta().keep)[0].X.S.encounter"): errors.append(f'{name}: answering a station alert from the inbox did nothing')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.evaluate('UI_DEBUG.paused = false')
        # v0.118: the Vessels switcher lists our ship and the stations
        if pg.locator('#vsbtn').count() < 1: errors.append(f'{name}: no Vessels button with a station around')
        else:
            pg.click('#vsbtn'); pg.wait_for_timeout(400)
            if pg.locator('[data-vsgo]').count() < 1: errors.append(f'{name}: the Vessels list has nothing to switch to')
            else: shot_loc(pg, pg.locator('.sheet').last, f'{SHOTS}/{name}_49b_vessels.png')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        # v0.119: build-ready seed ship: load it, launch it, take its helm, come back
        pg.evaluate("(() => { UI_DEBUG.paused = true; const S = SIM.S; S.seedYard = { name: 'Acorn', start: 0, until: 0, ready: true }; S.order.filter(id => S.people[id].state === 'asleep').slice(0, 3).forEach(id => { S.people[id].state = 'active'; S.people[id].pod = 'none'; }); Object.assign(S.res, { fuel: Math.max(S.res.fuel, 500), food: Math.max(S.res.food, 800), water: Math.max(S.res.water, 800), metals: Math.max(S.res.metals, 500), parts: Math.max(S.res.parts, 300), medicine: Math.max(S.res.medicine, 50) }); })()")
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="colonies"]'); pg.wait_for_timeout(500)
        if pg.locator('#seedload').count() < 1: errors.append(f'{name}: no Load and launch for a ready seed ship')
        else:
            pg.click('#seedload'); pg.wait_for_selector('#sdto'); pg.select_option('#sdto', index=1); pg.wait_for_timeout(200)
            for i in range(3): pg.locator('[data-sdp]:not(:checked)').first.click(); pg.wait_for_timeout(250)
            pg.fill('#sdn', '9'); pg.locator('#sdn').dispatch_event('change'); pg.wait_for_timeout(200)
            shot_loc(pg, pg.locator('.sheet').last, f'{SHOTS}/{name}_49c_seed_launch.png')
            if pg.locator('#sdgo[aria-disabled]').count(): errors.append(f'{name}: the seed ship would not launch: ' + pg.inner_text('.sheet')[-200:])
            else:
                pg.click('#sdgo'); pg.wait_for_timeout(2500)
                sid = pg.evaluate("Object.keys(SIM.S.localSt || {}).find(k => SIM.S.localSt[k].kind === 'seed') || ''")
                if not sid: errors.append(f'{name}: launching made no seed ship')
                else:
                    pg.click('#vsbtn'); pg.wait_for_timeout(400); pg.locator('[data-vsgo]').last.click(); pg.wait_for_selector('#helmbar', timeout=15000); pg.wait_for_timeout(800)
                    if not pg.evaluate("!!(SIM.S.seedShip && SIM.S.rooms.some(r => r.type === 'cryo_bay' && r.variant === 'compact'))"): errors.append(f'{name}: the seed ship helm is not the seed ship')
                    for tb in ['ship', 'crew', 'missions']:
                        if pg.locator(f'[data-tab="{tb}"]').count(): pg.click(f'[data-tab="{tb}"]'); pg.wait_for_timeout(500)
                    pg.screenshot(path=f'{SHOTS}/{name}_49d_seed_helm.png')
                    pg.click('#helmback'); pg.wait_for_timeout(1800)
                    if pg.locator('#helmbar').count(): errors.append(f'{name}: could not leave the seed ship helm')
        # v0.159: a second seed ship comes alongside: its own vessel; people cross over with the picker
        pg.evaluate("(() => { SIM.S.seedYard = { name: 'Bramble', start: 0, until: 0, ready: true }; UI_DEBUG.renderAll(); })()"); pg.click('[data-tab="missions"]'); pg.click('[data-msub="colonies"]'); pg.wait_for_timeout(500)
        if pg.locator('#seedalong').count() < 1: errors.append(f'{name}: no Bring it alongside for a ready seed ship')
        else:
            pg.click('#seedalong'); pg.wait_for_timeout(2500)
            if pg.locator('[data-seedact="send"]').count() < 1: errors.append(f'{name}: the seed ship did not come alongside')
            else:
                pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
                if pg.locator('[data-ext]').count(): pg.click('[data-ext]'); pg.wait_for_timeout(1500)
                if not pg.evaluate("!!(UI_DEBUG.hull && UI_DEBUG.hull.hasAlong && UI_DEBUG.hull.hasAlong())"): errors.append(f'{name}: the seed ship alongside is not drawn outside')
                pg.click('[data-tab="missions"]'); pg.click('[data-msub="colonies"]'); pg.wait_for_timeout(500)
                pg.click('[data-seedact="send"]'); pg.wait_for_selector('[data-pk^="seedsend:"]'); pg.locator('[data-pk^="seedsend:"]').first.click(); pg.wait_for_timeout(200); pg.click('#ssgo'); pg.wait_for_timeout(600)
                if pg.evaluate("SIM.S.order.filter(id => (SIM.S.people[id].fleet || {}).to === 'Bramble').length") < 1: errors.append(f'{name}: nobody crossed to the seed ship alongside: ' + pg.inner_text('#seedcard')[:200])
                pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
                if pg.locator('[data-fleet]').count(): pg.click('[data-fleet]'); pg.wait_for_timeout(400)
                if pg.locator('#seedcard').count() < 1: errors.append(f'{name}: no Seed ships card under Ship → Fleet')
        pg.evaluate('UI_DEBUG.paused = false')
    # v0.121: someone asks to leave; the inbox has their request with the answers
    if pg.locator('#helmbar').count(): pg.click('#helmback'); pg.wait_for_timeout(1500)
    pg.evaluate("(() => { const S = SIM.S, p = S.order.map(id => S.people[id]).find(x => x.state === 'active' && !x.isCaptain); if (p) S.leaveReq = { pid: p.id, why: 'homesick', to: null, at: S.t }; })()")
    pg.click('#ibbtn'); pg.wait_for_selector('#ibneeds', timeout=5000)
    if pg.locator('[data-ibsa$="|no"]').count() < 1: errors.append(f'{name}: a leave request does not show in the inbox')
    else:
        pg.locator('[data-ibsa$="|no"]').first.click(); pg.wait_for_timeout(400)
        if pg.evaluate('!!SIM.S.leaveReq'): errors.append(f'{name}: answering a leave request did nothing')
    # v0.167: Under way: an answered call for help waits there, not in Needs you
    pg.evaluate("(() => { const S = SIM.S; S.distress = (S.distress || []).concat([{ id: 'dTest', name: 'the Testwing', sys: S.map.here, until: S.t + 600, at: S.t }]); S.sorties = (S.sorties || []).concat([{ id: 'soTest', kind: 'fight', target: 'dTest', sys: S.map.here, craft: [], crew: [], state: 'out', out: S.t, arr: S.t + 120 }]); })()")
    if pg.locator('[data-ibseg="under"]').count() < 1: errors.append(f'{name}: no Under way tab in the inbox')
    else:
        pg.click('[data-ibseg="under"]'); pg.wait_for_timeout(300)
        if 'Testwing' not in (pg.inner_text('#ibunder') if pg.locator('#ibunder').count() else ''): errors.append(f'{name}: an answered call is not under Under way')
        pg.click('[data-ibseg="needs"]'); pg.wait_for_timeout(300)
        if 'Testwing' in pg.inner_text('.sheet'): errors.append(f'{name}: an answered call still shows in Needs you')
        pg.click('[data-ibseg="under"]'); pg.wait_for_timeout(200); pg.click('[data-ibseg="needs"]')
    pg.evaluate("(() => { const S = SIM.S; S.distress = (S.distress || []).filter(d => d.id !== 'dTest'); S.sorties = (S.sorties || []).filter(x => x.id !== 'soTest'); })()")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # v0.75: the trading hall
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
    if pg.locator('[data-sthall]').count() < 1: errors.append(f'{name}: no Trading hall button')
    else:
        pg.evaluate("UI_DEBUG.paused = true; SIM.S.res.metals = Math.max(SIM.S.res.metals, 500)"); met = pg.evaluate('SIM.S.res.metals')   # paused, so nothing else moves the metals
        pg.locator('[data-sthall]').first.click(); pg.wait_for_selector('#hpost', timeout=10000); pg.fill('#hgn', '30'); pg.click('#hpost'); pg.wait_for_timeout(1200)
        if pg.evaluate('SIM.S.res.metals') != met - 30: errors.append(f'{name}: posting an offer did not hold our metals')
        pg.evaluate('UI_DEBUG.paused = false')
        for _ in range(3): pg.click('#flnow'); pg.wait_for_timeout(2500)   # whoever keeps the station takes in the offer
        pg.locator('[data-sthall]').first.click(); pg.wait_for_selector('#hpost', timeout=10000)
        if pg.locator('[data-hx]').count() < 1: errors.append(f'{name}: our offer is not in the hall')
        shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_22_hall.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # v0.76: the captains' council
    if pg.locator('[data-stcouncil]').count() < 1: errors.append(f'{name}: no Council button')
    else:
        pg.locator('[data-stcouncil]').first.click(); pg.wait_for_selector('#cgo', timeout=10000)
        pg.select_option('#ck', 'rename'); pg.fill('#cn', 'Haven Prime'); pg.click('#cgo'); pg.wait_for_timeout(800)
        for _ in range(2): pg.click('#flnow'); pg.wait_for_timeout(2500)
        pg.locator('[data-stcouncil]').first.click(); pg.wait_for_selector('#cgo', timeout=10000)
        if 'Haven Prime' not in pg.inner_text('.sheet'): errors.append(f'{name}: the proposal is not on the council')
        shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_23_council.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # v0.77: the station sets off; we ride along, then part ways
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
    if pg.locator('[data-stdock]').count():
        pg.locator('[data-stdock]').first.click(); pg.wait_for_timeout(1500)
    pg.locator('[data-sthelm]').first.click(); pg.wait_for_selector('#helmbar', timeout=15000); pg.wait_for_timeout(500)
    dest = pg.evaluate("(SIM.S.map.systems.find(q => !q.br && q.id !== SIM.S.map.here && SIM.canTravel(q.id) === '') || {}).id")
    if dest:
        pg.evaluate(f"SIM.recallLeave && SIM.recallLeave(); SIM.travel('{dest}')"); pg.click('#helmback'); pg.wait_for_timeout(1500)
        for _ in range(2): pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(200); pg.click('#flnow'); pg.wait_for_timeout(2500)
        if pg.evaluate(f"!(SIM.S.map.trip && SIM.S.map.trip.to === '{dest}')"): errors.append(f'{name}: we did not ride along with the moving station')
        if 'on the move to' not in pg.inner_text('#main'): errors.append(f'{name}: the station is not shown on the move')
        pg.screenshot(path=f'{SHOTS}/{name}_24_ride_along.png', full_page=True)
    else: errors.append(f'{name}: no destination for the station')
    # v0.79: the fleet jobs board, both ways, with the pretend Lark
    if pg.evaluate('!!document.getElementById("helmback")'): pg.click('#helmback'); pg.wait_for_timeout(1000)
    pg.evaluate("""() => { const h = FLEET._mock.hub, F = { id: 'mockLark01', name: 'Wandering Lark', captain: 'Captain Ines Ruiz' }; window._lark = (job, gift) => h({ pass: 'test', ship: F, act: 'send', to: SIM.S.fh.id, kind: 'gift', mid: 'jm' + Math.random().toString(36).slice(2, 10), payload: JSON.stringify({ v: 1, ship: 'Wandering Lark', gift: gift || null, job }) });
      h({ pass: 'test', ship: F, act: 'sync', info: { day: 42, awake: 18, asleep: 260, morale: 64, seed: 424242, loc: { s: 'landfall', p: null, to: null, k: 0, since: Date.now() - 9e6 }, jobs: [{ id: 'jL1', kind: 'deliver', res: 'water', n: 10, pay: { kind: 'res', res: 'parts', n: 5 }, by: 'escrow', status: 'open', posted: 42 }] } }); SIM.S.res.water = Math.max(SIM.S.res.water, 500); }""")
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(200); pg.click('#flnow'); pg.wait_for_timeout(1500)
    if pg.locator('[data-fldockwhy]').count() < 1: errors.append(f'{name}: no reason shown for not docking')
    pg.click('#jobopen'); pg.wait_for_selector('#jobtheirs')
    if 'Deliver 10' not in pg.inner_text('#jobtheirs'): errors.append(f'{name}: the Lark’s job is not on the board')
    shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_25_jobs.png')
    if pg.locator('[data-jtake]').count() < 1: errors.append(f'{name}: no Take button')
    else:
        pg.locator('[data-jtake]').first.click(); pg.wait_for_timeout(800)
        pg.evaluate("_lark({ act: 'taken', id: 'jL1' })"); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); pg.click('#flnow'); pg.wait_for_timeout(2500)
        if pg.evaluate("(SIM.S.fh.taken || {})['mockLark01:jL1']") != 'yours': errors.append(f'{name}: taking the job was not confirmed')
        w0 = pg.evaluate('SIM.S.res.water'); pg.click('#jobopen'); pg.wait_for_selector('[data-jdone]'); pg.locator('[data-jdone]').first.click(); pg.wait_for_timeout(800)
        if pg.evaluate('SIM.S.res.water') != w0 - 10: errors.append(f'{name}: handing in did not send the water')
        p0 = pg.evaluate('SIM.S.res.parts'); pg.evaluate("_lark({ act: 'paid', id: 'jL1', text: 'deliver' }, { kind: 'res', res: 'parts', n: 5 })"); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); pg.click('#flnow'); pg.wait_for_timeout(2500)
        if pg.evaluate('SIM.S.res.parts') != p0 + 5: errors.append(f'{name}: the job reward did not arrive')
    # post one of ours; the Lark takes it and hands it in
    pg.click('#jobopen'); pg.wait_for_selector('#jpost'); pg.evaluate("document.querySelector('#jobmine').closest('.sheet').querySelector('details').open = true")
    pg.select_option('#jkind', 'deliver'); pg.select_option('#jres', 'metals'); pg.fill('#jn', '40'); pg.select_option('#jpr', 'food'); pg.fill('#jpn', '30'); pg.click('#jpost'); pg.wait_for_timeout(800)
    jid = pg.evaluate("(SIM.jobsOf()[0] || {}).id")
    if not jid: errors.append(f'{name}: posting a job failed')
    else:
        pg.keyboard.press('Escape'); pg.evaluate('UI_DEBUG.paused = true'); m0 = pg.evaluate('SIM.S.res.metals')   # paused, so only the job moves the metals
        pg.evaluate(f"_lark({{ act: 'take', id: '{jid}' }})"); pg.click('#flnow'); pg.wait_for_timeout(2500)
        if pg.evaluate(f"(SIM.jobsOf().find(j => j.id === '{jid}') || {{}}).status") != 'taken': errors.append(f'{name}: the Lark could not take our job')
        pg.evaluate(f"_lark({{ act: 'done', id: '{jid}' }}, {{ kind: 'res', res: 'metals', n: 40 }})"); pg.click('#flnow'); pg.wait_for_timeout(2500)
        if pg.evaluate(f"SIM.jobsOf().some(j => j.id === '{jid}')") or pg.evaluate('SIM.S.res.metals') != m0 + 40: errors.append(f'{name}: handing in our job did not finish it')
        pg.evaluate('UI_DEBUG.paused = false')
    # v0.82.2: a transfer the station lost shows up and can be brought back
    lost = pg.evaluate("""(() => { const st = (SIM.S.fh.stations || [])[0]; const p = SIM.sleepers()[5]; if (!st || !p) return null; p.state = 'departed'; p.fleet = { status: 'gone', to: st.name, was: 'asleep' }; return p.id; })()""")
    if lost:
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(4000); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(600)
        if pg.locator('#stlostback').count() < 1: errors.append(f'{name}: a lost transfer is not shown')
        else:
            pg.click('#stlostback'); pg.wait_for_timeout(400)
            if pg.evaluate(f"SIM.S.people['{lost}'].state") != 'asleep': errors.append(f'{name}: bringing them back did not work')
    # v0.85: station status and a supply drop from Comms, without taking the helm
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(2500); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(500)
    stt = pg.locator('[data-ststat]').first.inner_text() if pg.locator('[data-ststat]').count() else ''
    if 'awake' not in stt: errors.append(f'{name}: no station status line ({stt})')
    if pg.locator('[data-stdrop]').count():
        d0 = pg.evaluate("SIM.S.log.filter(l => /30 water/.test(l.text)).length"); pg.evaluate("SIM.econ().treasury = Math.max(SIM.econ().treasury, 5000)"); pg.locator('[data-stdrop]').first.click(); pg.wait_for_selector('#sugo'); pg.wait_for_timeout(1500); pg.select_option('[data-suw="0"]', 'water'); pg.fill('[data-sun="0"]', '30'); pg.keyboard.press('Tab'); pg.wait_for_timeout(300)
        if pg.locator('.suopt').count(): pg.locator('.suopt input').last.check(); pg.wait_for_timeout(300)   # v0.313: the hired courier is always there
        pg.screenshot(path=f'{SHOTS}/{name}_supply.png'); pg.click('#sugo')
        for _ in range(30):   # the station answers through the hub; slow machines need a moment
            pg.wait_for_timeout(500)
            if not pg.locator('#sugo').count(): break
        if pg.evaluate("SIM.S.log.filter(l => /30 water/.test(l.text)).length") <= d0: errors.append(f'{name}: a remote supply drop did not go out (' + (pg.inner_text('.sheet')[-300:] if pg.locator('.sheet').count() else '') + ')')
        if pg.locator('.sheet').count(): pg.keyboard.press('Escape')
    else: errors.append(f'{name}: no Supply my colonies order on the station card')
    if pg.locator('[data-stships]').count():   # v0.149: supplies from the station to our own ship
        d0 = pg.evaluate("SIM.S.log.filter(l => /30 water/.test(l.text)).length"); pg.evaluate("SIM.econ().treasury = Math.max(SIM.econ().treasury, 5000)"); pg.locator('[data-stships]').first.click(); pg.wait_for_selector('#sugo'); pg.wait_for_timeout(1500); pg.select_option('[data-suw="0"]', 'water'); pg.fill('[data-sun="0"]', '30'); pg.keyboard.press('Tab'); pg.wait_for_timeout(300)
        if pg.locator('.suopt').count(): pg.locator('.suopt input').last.check(); pg.wait_for_timeout(300)   # v0.313: the hired courier is always there
        pg.screenshot(path=f'{SHOTS}/{name}_supply.png'); pg.click('#sugo')
        for _ in range(30):   # the station answers through the hub; slow machines need a moment
            pg.wait_for_timeout(500)
            if not pg.locator('#sugo').count(): break
        if pg.evaluate("SIM.S.log.filter(l => /30 water/.test(l.text)).length") <= d0: errors.append(f'{name}: supplies to our ship did not go out (' + (pg.inner_text('.sheet')[-300:] if pg.locator('.sheet').count() else '') + ')')
        if pg.locator('.sheet').count(): pg.keyboard.press('Escape')
    else: errors.append(f'{name}: no Supply my ships order on the station card')
    # v0.153: send a captured ship somewhere else
    pg.evaluate("(() => { try { SIM.recallLeave(); } catch (e) {} if (!SIM.ferryPilots().length) { const p = SIM.S.order.map(i => SIM.S.people[i]).find(q => !q.isCaptain && !q.child && !q.robot && ['asleep', 'ashore', 'active'].includes(q.state)); if (p) { p.state = 'active'; p.reviveLeft = 0; } } })()")   # (crew can all be ashore on leave)
    pg.evaluate("SIM.S.prizes = [{ id: 'pzT', name: 'Test Hulk', boarded: true, cargo: {}, until: SIM.S.t + 9 * SIM.DAY, waits: true, pid: Object.keys(SIM.D.ppl)[0] }]")
    pg.evaluate("UI_DEBUG.openFerry('p:pzT')"); pg.wait_for_timeout(300)
    if pg.locator('#fydest option').count() < 1: errors.append(f'{name}: the send-a-ship sheet has nowhere to send')
    else:
        pg.evaluate("(() => { const s = document.querySelector('#fydest'), o = [...s.options].find(o => /🛰|🌱|⛵/.test(o.textContent)); if (o) { s.value = o.value; s.dispatchEvent(new Event('change')); } })()")
        pg.click('#fygo'); pg.wait_for_timeout(500)
        if pg.evaluate("SIM.S.prizes.some(z => z.id === 'pzT')"): errors.append(f'{name}: sending the prize failed: ' + (pg.inner_text('#fym') if pg.locator('#fym').count() else ''))
    if pg.locator('.sheet').count(): pg.keyboard.press('Escape')
    pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
    if 'breathes 2 a day' not in pg.evaluate("(document.getElementById('statusbox') || {}).textContent || ''"): errors.append(f'{name}: no air guide in Ship status')
    if 'Ship condition' not in pg.evaluate("(document.getElementById('statusbox') || {}).textContent || ''"): errors.append(f'{name}: no Ship condition in Ship status')   # v0.137
    nm = pg.evaluate("(SIM.S.map.systems.find(s => /^[A-Z]/.test(s.name) && s.name.length > 3) || {}).name || ''")
    if nm:
        pg.evaluate("n => SIM.S.log.push({ t: SIM.S.t, text: 'Charted notes mention ' + n + '.', kind: 'info' })", nm); pg.click('[data-tab="log"]'); pg.wait_for_timeout(300); pg.click('[data-lseg="log"]'); pg.wait_for_timeout(400)
        if pg.locator('.log .slink').count() < 1: errors.append(f'{name}: a system name in the log is not a link')
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(400)
    # v0.80: send two sleepers to the Lark in one shipment
    pg.click('[data-tab="manifest"]'); pg.wait_for_timeout(300)
    if pg.locator('#sendmany').count() < 1: errors.append(f'{name}: no Send sleepers button')
    else:
        pg.click('#sendmany'); pg.wait_for_selector('#smto')
        pg.evaluate("document.getElementById('smto').value = 'mockLark01'; document.getElementById('smto').dispatchEvent(new Event('change'))"); pg.wait_for_timeout(300)
        for k in range(2): pg.locator('[data-smp]').nth(k).check(); pg.wait_for_timeout(250)
        shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_26_send_sleepers.png')
        n0 = pg.evaluate("Object.values(SIM.S.people).filter(p => p.state === 'departed').length")
        pg.click('#smgo'); pg.wait_for_timeout(1500)
        if pg.evaluate("Object.values(SIM.S.people).filter(p => p.state === 'departed').length") < n0 + 2: errors.append(f'{name}: the sleepers did not set off')

def seg_happenings(pg, name):
    # v0.90: a request from the comms team shows on the Missions screen
    pg.click('[data-tab="menu"]'); pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
    pg.select_option('#adev', 'comms_request'); pg.click('#adevgo'); pg.wait_for_timeout(300)
    pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.wait_for_timeout(500)
    if pg.locator('#contracts').count() < 1 and pg.evaluate("!SIM.S.map.trip"): errors.append(f'{name}: no Requests and trails card')
    elif pg.locator('#contracts [data-ctgo]').count(): pg.locator('#contracts [data-ctgo]').first.click(); pg.wait_for_timeout(300); pg.screenshot(path=f'{SHOTS}/{name}_29_contract.png', full_page=True)
    # v0.88: a new kind of happening plays out
    pg.click('[data-tab="menu"]'); pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
    pg.evaluate("SIM.S.hazard = null")   # a random event already on its way would block the admin trigger
    pg.select_option('#adev', 'creature_swarm'); pg.click('#adevgo'); pg.wait_for_timeout(300)
    pg.evaluate("SIM.advance(40)"); pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
    if pg.locator('[data-ext]').count(): pg.locator('[data-ext]').first.click()
    pg.wait_for_timeout(5000); pg.screenshot(path=f'{SHOTS}/{name}_28_creatures.png')
    if pg.evaluate("((SIM.S.hazLog || []).slice(-1)[0] || {}).kind") != 'creature_swarm': errors.append(f'{name}: the creature swarm did not play out')
    # v0.86: admin can trigger any event, and leave a prize to board
    for ev in ['prize', 'raiders']:
        pg.click('[data-tab="menu"]'); pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
        if ev == 'raiders': pg.evaluate("SIM.S.hazard = null")
        pg.select_option('#adev', ev); pg.click('#adevgo'); pg.wait_for_timeout(400)
    if pg.evaluate("(SIM.S.prizes || []).length") < 1: errors.append(f'{name}: admin could not make a prize ship')
    if not pg.evaluate("!!(SIM.S.hazard && SIM.S.hazard.kind === 'raiders')"): errors.append(f'{name}: admin could not trigger raiders')
    # v0.97: tenants and charters, Build it now, a hired team on the mission planner, a storefront, a visitor card
    pg.evaluate("SIM.S.hazard = null; SIM.lease().board = ['slurry_cola', 'pebble_guard', 'hopskip_shuttles']; SIM.lease().boardDay = Math.floor(SIM.S.t / SIM.DAY); SIM.econ().treasury = 9000; Object.assign(SIM.S.res, { metals: 2000, parts: 800 }); UI_DEBUG.crewSeg = 'economy'")
    pg.click('[data-tab="crew"]'); pg.wait_for_timeout(300); pg.click('[data-csub="economy"]'); pg.wait_for_timeout(400)
    if pg.locator('#leases').count() < 1: errors.append(f'{name}: no Tenants and charters card')
    else:
        pg.evaluate("document.getElementById('lboard').open = true"); pg.wait_for_timeout(200)
        if pg.locator('#leases [data-buildnow="lease_shop"]').count() < 1: errors.append(f'{name}: no Build it now button for the leased storefront')
        else:
            pg.locator('#leases [data-buildnow="lease_shop"]').first.click(); pg.wait_for_timeout(500)
            if pg.evaluate("UI_DEBUG.build && UI_DEBUG.build.mode === 'build' && UI_DEBUG.build.type === 'lease_shop'") is not True: errors.append(f'{name}: Build it now did not pick the storefront in build mode')
            if pg.locator('#tipcard').count(): pg.click('#tipok'); pg.wait_for_timeout(200)
        got = pg.evaluate('''(() => { for (const t of ['lease_shop', 'contractor_quarters']) { let ok = false; for (let y = 1; y < 30 && !ok; y++) for (let x = 1; x < 44 && !ok; x++) for (const d of [0, 1, 2]) { if (d >= SIM.S.decks.length) continue; if (SIM.build(t, x, y, { deck: d }) === '') { ok = true; break; } } if (!ok) return t; } SIM.adminFinishAll(); return ''; })()''')
        if got: errors.append(f'{name}: could not find room to build a {got}')
        else:
            pg.click('[data-tab="crew"]'); pg.wait_for_timeout(300); pg.click('[data-csub="economy"]'); pg.wait_for_timeout(400); pg.evaluate("document.getElementById('lboard').open = true")
            for co in ['slurry_cola', 'pebble_guard']:
                if pg.locator(f'[data-lsign="{co}"]').count() < 1: errors.append(f'{name}: {co} not on the board'); continue
                if co == 'pebble_guard' and pg.locator('[data-lspot]').count() and ': ' not in pg.inner_text('#lboard'): errors.append(f'{name}: the Where list does not say who is in each room')
                pg.locator(f'[data-lsign="{co}"]').first.click(); pg.wait_for_timeout(400)
                if pg.locator('#tipcard').count(): pg.click('#tipok'); pg.wait_for_timeout(200)
            n = pg.evaluate('SIM.leaseActive().length')
            if n < 2: errors.append(f'{name}: signing tenants failed ({n} active)')
            pg.screenshot(path=f'{SHOTS}/{name}_30_tenants.png', full_page=True); no_overflow(pg, name, 'tenants')
            if 'Slurry Cola' not in pg.inner_text('#leases'): errors.append(f'{name}: the new tenant is not listed')
            # v0.122: a shuttle line shows its route and takes bookings
            pg.evaluate("(() => { const co = SIM.D.lse.companies.find(c => c.kind === 'shuttle'); const rm = SIM.S.rooms.find(r => r.type === 'visitor_terminal') || SIM.S.rooms[0]; SIM.S.lease.list.push({ id: 9901, kind: 'shuttle', co: co.id, since: Math.floor(SIM.S.t / SIM.DAY), deal: SIM.leaseDeals(co.id)[0], owed: 0, xp: 0, lvl: 1, jobs: 0, away: null, taken: 0, pay: 1, rentMul: 1, nf: 0, staff: [], room: rm.uid, ship: { cls: 'shuttle', at: rm.uid, colors: co.colors } }); })()")
            pg.click('[data-tab="ship"]'); pg.click('[data-tab="crew"]'); pg.wait_for_timeout(300); pg.click('[data-csub="economy"]'); pg.wait_for_timeout(400)
            if pg.locator('[data-lbook="9901"]').count() < 1: errors.append(f'{name}: no booking button on a shuttle line')
            else:
                pg.locator('[data-lbook="9901"]').first.click(); pg.wait_for_timeout(400)
                if 'Book on the line' not in pg.inner_text('.sheet'): errors.append(f'{name}: the booking sheet did not open')
                else: shot_loc(pg, pg.locator('.sheet').last, f'{SHOTS}/{name}_30b_booking.png')
                pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
            pg.evaluate("(() => { const l = SIM.S.lease.list.find(x => x.id === 9901); if (l) l.ended = Math.floor(SIM.S.t / SIM.DAY); })()")
            pg.evaluate('SIM.advance(SIM.DAY)'); pg.wait_for_timeout(300)
            if pg.evaluate("Object.keys(SIM.S.people).filter(k => k.startsWith('G:ten')).length") < 1: errors.append(f"{name}: the tenant's staff did not come aboard")
            v = pg.evaluate("Object.keys(SIM.S.people).find(k => k.startsWith('G:ten'))")
            if v:
                pg.evaluate(f"UI_DEBUG.openVisitor(SIM.S.people['{v}'])"); pg.wait_for_selector('.sheet .kv', timeout=8000); pg.wait_for_timeout(400)
                if pg.locator('#tipcard').count(): pg.click('#tipok'); pg.wait_for_timeout(200)
                card = pg.locator('.sheet').last.inner_text() if pg.locator('.sheet').count() else 'no card'   # (in the long run other shops can have staff aboard too)
                if 'works for' not in card.lower(): errors.append(f'{name}: the tenant card does not say who they work for: ' + card[:300])
                elif 'Slurry Cola' not in card: print('  (the first shop worker aboard was from another shop: ' + card[:120].replace(chr(10), ' ') + ')')
                pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
            pg.click('[data-tab="ship"]'); pg.wait_for_timeout(1500); pg.screenshot(path=f'{SHOTS}/{name}_31_storefront.png')
            pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.wait_for_timeout(500)
            if pg.locator('#mteams').count() < 1 and pg.evaluate("!SIM.S.map.trip && !SIM.S.map.hop"): errors.append(f'{name}: no Hired team choice on the mission planner')
            elif pg.locator('#mteams').count():
                if pg.locator('#tipcard').count(): pg.click('#tipok'); pg.wait_for_timeout(200)
                pg.locator('#mteams [data-mhire]').nth(1).check(); pg.wait_for_timeout(300)
                if pg.evaluate("UI_DEBUG.msel ? 1 : 1") and pg.locator('#mteams [data-mhire]').nth(1).is_checked() is not True: errors.append(f'{name}: could not pick the hired team')
                shot_loc(pg, pg.locator('#mteams'), f'{SHOTS}/{name}_32_team_pick.png')
            # v0.102: trouble with a visitor reaches Crew → Authority and the inbox; a ban shows in Settings and can be lifted
            pg.evaluate("(() => { const c = SIM.S.order.find(id => SIM.S.people[id].state === 'active' && !SIM.S.people[id].isCaptain) || SIM.S.order[0]; SIM.S.incN = (SIM.S.incN || 0) + 1; SIM.S.incidents = (SIM.S.incidents || []).concat([{ id: SIM.S.incN, t: SIM.S.t, day: 3, kind: 'scuffle', text: 'Tor Grim and someone came to blows. Bruises, nothing worse.', guestStarted: true, gid: 'G:shipX:t1', gname: 'Tor Grim', from: 'shipX', ship: 'Lark', crew: c, done: false }]); })()")
            pg.click('[data-tab="crew"]'); pg.wait_for_timeout(300); pg.click('[data-csub="authority"]'); pg.wait_for_timeout(400)
            if pg.locator('#incidents [data-inc]').count() < 3: errors.append(f'{name}: no trouble-with-visitors card with choices')
            else:
                shot_loc(pg, pg.locator('#incidents'), f'{SHOTS}/{name}_37_incident.png')
                pg.locator('#incidents [data-inc$="|ban"]').first.click(); pg.wait_for_timeout(300)
                if pg.evaluate("SIM.incidentsOpen().length") != 0: errors.append(f'{name}: answering the incident did not clear it')
                if not pg.evaluate("SIM.banned('shipX', 't1')"): errors.append(f'{name}: the ban did not stick')
                pg.click('[data-tab="menu"]'); pg.wait_for_timeout(400)
                if pg.locator('[data-unban]').count() < 1: errors.append(f'{name}: the ban is not listed in Settings')
                else:
                    pg.locator('[data-unban]').first.click(); pg.wait_for_timeout(300)
                    if pg.evaluate("SIM.banned('shipX', 't1')"): errors.append(f'{name}: Lift the ban did not work')
            # v0.100: opening hours show in the rooms list (Open until… / Closed, opens…)
            want = pg.evaluate("SIM.S.rooms.some(r => r.built && SIM.roomHours(r) !== 'always')")
            pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
            pg.wait_for_timeout(400); txt = pg.inner_text('body')
            if want and 'Open until' not in txt and 'Closed, opens' not in txt and 'Open all hours' not in txt: errors.append(f'{name}: the rooms list shows no opening hours')
            if pg.evaluate("SIM.S.cfg.switches.hours") is not True: errors.append(f'{name}: opening hours should be on by default')
            # v0.103: What's new, newest first, searchable; bug report details
            pg.click('[data-tab="menu"]'); pg.wait_for_timeout(300)
            if pg.locator('#mwhatsnew').count() < 1: errors.append(f'{name}: no What’s new button')
            else:
                pg.click('#mwhatsnew'); pg.wait_for_selector('#wnlist', timeout=5000)
                first = pg.locator('#wnlist summary strong').first.inner_text()
                if first != 'v' + pg.evaluate('SIM.VERSION'): errors.append(f'{name}: What’s new does not start with this version ({first})')
                pg.fill('#wnq', 'bar night'); pg.wait_for_timeout(300)
                if 'v0.101.0' not in pg.inner_text('#wnlist') or 'v0.1.0' in pg.inner_text('#wnlist'): errors.append(f'{name}: What’s new search does not filter')
                shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_38_whatsnew.png'); pg.click('#wnx'); pg.wait_for_timeout(200)
            rep = pg.evaluate('UI_DEBUG.bugReportText()')
            if 'Version: ' not in rep or 'Switches off' not in rep: errors.append(f'{name}: the bug report details are incomplete')
            # v0.104: traffic on the star map (list + filter) and Nearby ships in Comms with hailing
            pg.evaluate("(() => { if (SIM.S.map.trip) { SIM.S.map.here = SIM.S.map.trip.to; SIM.S.map.trip = null; } for (let d = 0; d < 40; d++) { if (SIM.trafficHere().some(f => f.kind !== 'raider')) break; SIM.S.t += SIM.DAY; } })()")
            pg.click('[data-tab="missions"]'); pg.click('[data-msub="map"]'); pg.wait_for_timeout(300)
            if pg.locator('#maptraffic').count() < 1: errors.append(f'{name}: no traffic list on the star map')
            else:
                pg.evaluate("document.getElementById('maptraffic').open = true"); pg.select_option('#mtsel', 'trader'); pg.wait_for_timeout(300)
                if pg.evaluate("[...document.querySelectorAll('#maptraffic li')].some(li => /Raider/.test(li.textContent))"): errors.append(f'{name}: the traffic filter did not filter')
                pg.select_option('#mtsel', 'all'); pg.wait_for_timeout(200)
            # v0.110: the 3D map shows the traffic, places and relays too (not just the flat map)
            if pg.evaluate('V3D.ok && !UI_DEBUG.settings.flat') and pg.locator('[data-mapmode="cluster"]').count():
                pg.evaluate("SIM.villagesIn(SIM.D.cluster.home.id).forEach(v => SIM.discoverVillage(v, 'scan', true))")
                pg.click('[data-mapmode="cluster"]'); pg.wait_for_timeout(2500)
                st = pg.evaluate('UI_DEBUG.sysv && UI_DEBUG.sysv.shipsShown ? UI_DEBUG.sysv.shipsShown() : null')
                if not st or st['cluster'] < 1: errors.append(f'{name}: no ships on the 3D cluster map: {st}')
                elif st['places'] < 1: errors.append(f'{name}: found villages are not on the 3D cluster map: {st}')
                shot_el(pg, '#sysview', path=f'{SHOTS}/{name}_45_3d_cluster_traffic.png')
                pg.click('[data-mapmode="system"]'); pg.wait_for_timeout(2500)
                st = pg.evaluate('UI_DEBUG.sysv.shipsShown()')
                if st['system'] < 1: errors.append(f'{name}: no ships in the 3D system view though some are here: {st}')
                if not st.get('gale'): errors.append(f'{name}: the map does not draw our Gale as its own model: {st}')   # v0.150
                shot_el(pg, '#sysview', path=f'{SHOTS}/{name}_46_3d_system_traffic.png')
            pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
            if pg.locator('#nearby').count() < 1: errors.append(f'{name}: no Nearby ships in Comms')
            elif pg.locator('#nearby [data-hail]').count() < 1: errors.append(f'{name}: no ship to hail: ' + pg.inner_text('#nearby')[:200])
            else:
                pg.keyboard.press('1'); pg.wait_for_timeout(300)
                if pg.locator('.sheet #hx').count() < 1: errors.append(f'{name}: number key did not hail')
                else:
                    shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_39_hail.png')
                    if pg.locator('.sheet #hnews').count(): pg.click('.sheet #hnews'); pg.wait_for_timeout(200)
                    pg.click('.sheet #hx'); pg.wait_for_timeout(200)
            # v0.163: hail a raider and take the fight to it
            rid = pg.evaluate("(() => { const f = SIM.trafficHere().find(x => x.kind === 'raider'); return f ? f.id : null; })()")
            if rid and pg.locator(f'#nearby [data-hail="{rid}"]').count():
                pg.locator(f'#nearby [data-hail="{rid}"]').first.click(); pg.wait_for_timeout(300)
                if pg.locator('.sheet #hattack').count() < 1: errors.append(f'{name}: no Attack them when hailing a raider')
                else:
                    pg.click('.sheet #hattack'); pg.wait_for_timeout(500)
                    if pg.locator('#tipcard').count(): pg.click('#tipok'); pg.wait_for_timeout(200)
                    if pg.locator('.sheet #bpgo').count() < 1: errors.append(f'{name}: Attack them did not open Battle stations')
                    elif 'battle' in pg.inner_text('.sheet').lower(): pg.click('.sheet #bpx'); pg.wait_for_timeout(200)
                if pg.locator('.sheet #hx').count(): pg.click('.sheet #hx'); pg.wait_for_timeout(200)
            # v0.105: villages — found places show in the system panel, on the map, and open a card you can trade from
            pg.evaluate("(() => { const h = SIM.D.cluster.home.id; SIM.villagesIn(h).forEach(v => SIM.discoverVillage(v, 'scan', true)); UI_DEBUG.sysSel = h; UI_DEBUG.mapBr = ''; })()")
            pg.click('[data-msub="map"]'); pg.wait_for_timeout(300)
            if pg.locator('#syspanel [data-village]').count() < 1: errors.append(f'{name}: found villages are not listed in the system panel')
            else:
                pg.locator('#syspanel [data-village]').first.click(); pg.wait_for_timeout(300)
                if pg.locator('.sheet #vx').count() < 1 or 'Trade' not in pg.inner_text('.sheet'): errors.append(f'{name}: the village card did not open')
                else:
                    shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_40_village.png')
                    b = pg.locator('.sheet [data-vbuy]:not([disabled]), .sheet [data-vsell]:not([disabled])')
                    if b.count():
                        b.first.click(); pg.wait_for_timeout(300)
                        if 'Done.' not in pg.inner_text('.sheet'): errors.append(f'{name}: trading at a village failed')
                    pg.click('.sheet #vx'); pg.wait_for_timeout(200)
            # v0.109: tap a ship → a card first; stop anywhere while under way
            pg.evaluate("(() => { const f = SIM.trafficNow().find(x => x.regular); if (f) SIM.S.npcDock = [{ id: f.id, ship: f.ship, name: f.name.replace(/^the /, ''), pid: f.pid, kind: f.kind, cls: 'freighter', colors: ['#4a3a32', '#d9762a'], at: null }]; if (f) UI_DEBUG.openShipCard('N:' + f.id); })()")
            pg.wait_for_timeout(300)
            if pg.locator('.sheet #scX').count() < 1 or 'Crew:' not in pg.inner_text('.sheet'): errors.append(f'{name}: tapping an NPC ship did not bring up its card')
            else: shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_42_shipcard.png'); pg.click('.sheet #scX'); pg.wait_for_timeout(200)
            pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
            if pg.locator('[data-dk="x"], [data-ext]').count(): pg.locator('[data-dk="x"], [data-ext]').first.click(); pg.wait_for_timeout(2500); shot_el(pg, '#deckhost', path=f'{SHOTS}/{name}_43_npc_docked_ext.png'); pg.locator('[data-dk="0"]').first.click(); pg.wait_for_timeout(1500)
            pg.evaluate("SIM.S.npcDock = []")
            pg.evaluate("(() => { SIM.recallLeave && SIM.recallLeave(); SIM.S.res.fuel = Math.max(SIM.S.res.fuel, 2000); SIM.S.missions.forEach(m => m.done = true); const d = SIM.S.map.systems.find(s => s.id !== SIM.S.map.here && !s.br && SIM.canTravel(s.id) === ''); if (d) SIM.travel(d.id); SIM.advance(120); })()")
            pg.click('[data-tab="missions"]'); pg.click('[data-msub="map"]'); pg.wait_for_timeout(400)
            if pg.locator('#tstop').count() < 1: errors.append(f'{name}: no Stop here button while under way')
            else:
                pg.click('#tstop'); pg.wait_for_timeout(300)
                if pg.locator('#tresume').count() < 1 or 'deep space' not in pg.inner_text('#underway'): errors.append(f'{name}: stopping did not hold the ship in deep space')
                else:
                    shot_el(pg, '#underway', path=f'{SHOTS}/{name}_44_stopped.png')
                    # v0.120: a deep-space find shows under the ship's position, with what we can do about it
                    pg.evaluate("SIM.findRoll(1)"); pg.click('[data-msub="missions"]'); pg.click('[data-msub="map"]'); pg.wait_for_timeout(500)
                    if pg.locator('#finds [data-fdgo$="|ignore"]').count() < 1: errors.append(f'{name}: a deep-space find does not show on the map')
                    else: shot_el(pg, '#underway', path=f'{SHOTS}/{name}_44b_find.png'); pg.locator('#finds [data-fdgo$="|ignore"]').first.click(); pg.wait_for_timeout(300)
                    pg.click('#tresume'); pg.wait_for_timeout(300)
                if pg.evaluate("!!(SIM.S.map.trip && SIM.S.map.trip.stopped)"): errors.append(f'{name}: resume did not get the ship moving')
            pg.evaluate("(() => { if (SIM.S.map.trip) SIM.advance(SIM.S.map.trip.end - SIM.S.t + 30); })()"); pg.click('[data-tab="missions"]'); pg.wait_for_timeout(200)
            # v0.107: every switch shows with a readable name, even when the save never had it
            pg.evaluate("delete SIM.S.cfg.switches.crime; delete SIM.S.cfg.switches.sandbox")
            pg.click('[data-tab="menu"]'); pg.wait_for_timeout(300); pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
            if pg.locator('[data-sw="crime"]').count() < 1 or pg.locator('[data-sw="sandbox"]').count() < 1: errors.append(f'{name}: a switch the save lacks is missing from the list')
            elif not pg.locator('[data-sw="crime"]').is_checked() or pg.locator('[data-sw="sandbox"]').is_checked(): errors.append(f'{name}: missing switches should show their defaults')
            elif 'Crime, cases and the brig' not in pg.inner_text('#main'): errors.append(f'{name}: switches have no readable names')
            pg.evaluate("SIM.S.cfg.switches.crime = true; SIM.S.cfg.switches.sandbox = false"); pg.click('[data-tab="missions"]'); pg.wait_for_timeout(300)
            # v0.106: raids — a distress call shows in Comms and the inbox; answering settles it; a wreck can be rescued
            pg.evaluate("(() => { if (SIM.S.map.here !== SIM.D.cluster.home.id && !SIM.S.map.trip) SIM.teleport(SIM.D.cluster.home.id); const R = SIM.D.trf.npc.raids, c = R.chancePerSystemDay, e = R.escapeAlone; R.chancePerSystemDay = 1; for (let i = 0; i < 5 && !(SIM.S.distress || []).length; i++) SIM.advance(SIM.DAY); R.chancePerSystemDay = c; (SIM.S.distress || []).forEach(d => d.until = SIM.S.t + 600); })()")
            pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
            if pg.locator('#distress').count() < 1: errors.append(f'{name}: no Calls for help card after a raid')
            else:
                shot_loc(pg, pg.locator('#distress'), f'{SHOTS}/{name}_41_distress.png')
                # v0.111: plan a response: the planner opens, and sending them starts a mission (nothing settles instantly)
                if pg.locator('#distress [data-sortie^="fight|"]').count():
                    pg.locator('#distress [data-sortie^="fight|"]').first.click(); pg.wait_for_timeout(400)
                    if pg.locator('.sheet #soGo').count() < 1: errors.append(f'{name}: the response planner did not open')
                    else:   # v0.166: sorting by a skill column and Fill the team
                        if pg.locator('.sheet [data-pksort="sortie:raw:piloting"]').count():
                            if pg.locator('.sheet [data-pksort="sortie:raw:piloting"]').is_visible(): pg.click('.sheet [data-pksort="sortie:raw:piloting"]')
                            else: pg.select_option('.sheet [data-pksortsel="sortie"]', 'raw:piloting')   # phones sort from the list
                            pg.wait_for_timeout(300)
                            if pg.evaluate("(UI_DEBUG.pk.sortie || {}).sort") != 'raw:piloting': errors.append(f'{name}: sorting the response team by Flying did nothing')
                        else: errors.append(f'{name}: no Flying column to sort the response team')
                        if pg.locator('.sheet #soFill').count() < 1: errors.append(f'{name}: no Fill the team in the response planner')
                        shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_47_planner.png')
                        if pg.locator('.sheet #soGo').is_enabled():
                            pg.click('.sheet #soGo'); pg.wait_for_timeout(400)
                            if pg.evaluate('(SIM.S.sorties || []).length') < 1: errors.append(f'{name}: sending help did not start a mission')
                        else: pg.click('.sheet #soX'); pg.wait_for_timeout(200)
                n0 = pg.evaluate('(SIM.S.distress || []).filter(d => !(SIM.S.sorties || []).some(s => s.target === d.id)).length')
                pg.evaluate("(() => { const O = SIM.D.trf.npc.raids.outcomes; UI_DEBUG._o = Object.assign({}, O); Object.assign(O, { helped: 0, taken: 0, lost: 0, wrecked: 1 }); })()")
                bb = pg.locator('#distress [data-dsgo]').first
                if bb.count(): bb.click(); pg.wait_for_timeout(300)
                pg.evaluate("Object.assign(SIM.D.trf.npc.raids.outcomes, UI_DEBUG._o)")
                if n0 and pg.evaluate('(SIM.S.distress || []).filter(d => !(SIM.S.sorties || []).some(s => s.target === d.id)).length') >= n0: errors.append(f'{name}: letting a call go did nothing')
                pg.evaluate("(() => { const w = (SIM.S.wrecks || [])[0]; if (w) w.sys = SIM.S.map.here; })()"); pg.click('[data-msub="map"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
                if pg.locator('#distress [data-wrres]').count():
                    pg.locator('#distress [data-wrres]').first.click(); pg.wait_for_timeout(300)
                    pg.evaluate("SIM.advance(5 * 60)"); pg.click('[data-msub="map"]'); pg.click('[data-msub="comms"]'); pg.wait_for_timeout(300)
                    if pg.locator('#distress [data-rsc]').count() < 1: errors.append(f'{name}: rescued people have no choice to make')
                    else: pg.locator('#distress [data-rsc$="|home"]').first.click(); pg.wait_for_timeout(300)
            # v0.99: resource sliders in Settings, marked in Ship status; Back to defaults
            pg.click('[data-tab="menu"]'); pg.wait_for_timeout(400)
            if pg.locator('#balance').count() < 1: errors.append(f'{name}: no Resources (testing) section in Menu')
            else:
                pg.evaluate("document.getElementById('balance').open = true"); pg.wait_for_timeout(200)
                pg.evaluate("(() => { const i = document.querySelector('[data-bal=\"air\"]'); i.value = 150; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); })()"); pg.wait_for_timeout(400)
                if pg.evaluate("SIM.balProd('air')") != 1.5: errors.append(f'{name}: the air slider did not change production')
                shot_loc(pg, pg.locator('#balance'), f'{SHOTS}/{name}_36_sliders.png')
                pg.click('[data-tab="ship"]'); pg.wait_for_timeout(500); pg.evaluate("document.querySelectorAll('#statusbox details').forEach(d => d.open = true)")
                if '150% in Settings' not in pg.inner_text('#statusbox'): errors.append(f'{name}: Ship status does not mark the slider')
                pg.click('[data-tab="menu"]'); pg.wait_for_timeout(300); pg.evaluate("document.getElementById('balance').open = true"); pg.click('#balreset'); pg.wait_for_timeout(300)
                if pg.evaluate("SIM.balProd('air')") != 1: errors.append(f'{name}: Back to defaults did not reset the sliders')
            # v0.98: a partner request shows on Crew, in the inbox, and clears from both when answered; updates have their own tab
            pg.evaluate("(() => { const Q = SIM.lease(), l = SIM.leaseActive().find(x => x.co === 'slurry_cola'); l.deal = 'partner'; Q.nextReq = (Q.nextReq || 0) + 1; Q.reqs.push({ id: Q.nextReq, kind: 'veto', key: 'envy', lid: l.id, co: l.co, place: 'ship', made: 1, text: 'Slurry Cola wants to hold a members-only sale.' }); SIM.news('Test update: a cave-in at nowhere.'); })()")
            pg.click('[data-tab="ship"]'); pg.wait_for_timeout(400)
            if pg.locator('nav.tabs [data-tab="crew"] .badge').count() < 1: errors.append(f'{name}: no Crew badge for a tenant request')
            if pg.locator('#ibbtn .ibn').count() < 1: errors.append(f'{name}: the inbox button shows no count')
            pg.click('#ibbtn'); pg.wait_for_selector('#ibneeds', timeout=5000)
            if 'members-only' not in pg.inner_text('#ibneeds'): errors.append(f'{name}: the request is not in the inbox')
            shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_33_inbox.png')
            pg.click('[data-ibseg="updates"]'); pg.wait_for_timeout(300)
            if 'Test update' not in pg.inner_text('.sheet'): errors.append(f'{name}: updates tab missing the update')
            pg.click('[data-ibseg="needs"]'); pg.wait_for_timeout(200)
            i = pg.evaluate("[...document.querySelectorAll('#ibneeds li')].findIndex(li => /members-only/.test(li.textContent))")
            pg.locator('[data-ibgo]').nth(max(0, i)).click(); pg.wait_for_timeout(600)
            if pg.locator('#lreqs').count() < 1: errors.append(f'{name}: Go did not take us to the tenant requests')
            else:
                rid = pg.evaluate("(SIM.leaseReqs().find(r => /members-only/.test(r.text)) || {}).id"); pg.click(f'#lreqs [data-reqyes="{rid}"]'); pg.wait_for_timeout(400)   # by its own number: another tenant can ask for something while the test runs
                if pg.evaluate(f"SIM.leaseReqs().some(r => r.id === {rid})"): errors.append(f'{name}: answering the request did not clear it')
            n = pg.evaluate("SIM.leaseReqs().filter(r => r.place === 'ship').length")
            if pg.locator('nav.tabs [data-tab="crew"] .badge').count() and n == 0 and pg.evaluate("!(SIM.S.cases || []).length && !(SIM.S.council && (SIM.S.council.proposal || SIM.S.council.ultimatum))"): errors.append(f'{name}: the Crew badge stayed after answering')
            # v0.98.1: a fleet station someone else runs: its requests reach us through their check-in note, and we can answer
            ok_fleet = pg.evaluate('''(() => { const F = SIM.S.fh; const T = UI_DEBUG.T; if (!F || !F.joined || !T.fleetLive()) return 'nofleet'; const m = (F.members || []).find(x => x.id !== F.id); if (!m) return 'nomember';
              const STA = T.sta(); let x = T.stationList().find(q => !q.local && !T.stationEngine(q.id)); if (!x) { for (const k in STA.keep) if (!STA.keep[k].local) delete STA.keep[k]; x = T.stationList().find(q => !q.local && !T.stationEngine(q.id)); } if (!x) return 'nostation';
              m.info = m.info || {}; m.info.st = {}; m.info.st[x.id] = { at: 9e9, reqs: [{ id: 7, kind: 'veto', text: 'Test Co wants to dig faster at the rock.', made: 3 }], news: [{ id: 1, t: 5, text: 'Test Rock council approved a lease.' }] }; window.__tst = x.id; T.fst().next = Date.now() + 1e9; return 'ok'; })()''')
            if ok_fleet == 'ok':
                pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300); pg.click('#ibbtn'); pg.wait_for_selector('#ibneeds', timeout=5000)
                if 'Test Co wants' not in pg.inner_text('#ibneeds'): errors.append(f"{name}: a fleet station's request did not reach our inbox")
                pg.click('[data-ibseg="updates"]'); pg.wait_for_timeout(200)
                if 'Test Rock council' not in pg.inner_text('.sheet'): errors.append(f"{name}: a fleet station's update did not reach our Updates")
                pg.click('[data-ibseg="needs"]'); pg.wait_for_timeout(200)
                i = pg.evaluate("[...document.querySelectorAll('#ibneeds li')].findIndex(li => /Test Co/.test(li.textContent))")
                pg.locator('[data-ibgo]').nth(max(0, i)).click(); pg.wait_for_timeout(800)
                tst = pg.evaluate('window.__tst')
                if pg.locator(f'[data-fstreqs="{tst}"] [data-fsr]').count() < 1: errors.append(f'{name}: no answer buttons on the fleet station card')
                else:
                    pg.screenshot(path=f'{SHOTS}/{name}_35_fleet_station_req.png')
                    pg.locator(f'[data-fstreqs="{tst}"] [data-fsr]').first.click(); pg.wait_for_timeout(1200)
                    if not pg.evaluate("!!(SIM.S.fh.sentReq && SIM.S.fh.sentReq[window.__tst + ':7'])"): errors.append(f'{name}: answering a fleet station request did not send')
                    elif 'Test Co' in pg.evaluate("UI_DEBUG.T.needsYou().map(a => a.text).join(' ')"): errors.append(f'{name}: an answered fleet request still counts as waiting')
                pg.evaluate("(() => { const m = (SIM.S.fh.members || []).find(x => x.id !== SIM.S.fh.id); if (m && m.info) delete m.info.st; UI_DEBUG.T.fst().next = 0; })()")
            else: print(f'{name}: fleet station check skipped ({ok_fleet})', flush=True)
            if pg.locator('[data-lreneg]').count():
                pg.locator('[data-lreneg]').first.click(); pg.wait_for_selector('#rngo', timeout=5000)
                if '%' not in pg.inner_text('.sheet') and 'accept' not in pg.inner_text('.sheet'): errors.append(f'{name}: renegotiating shows no odds')
                shot_loc(pg, pg.locator('.sheet'), f'{SHOTS}/{name}_34_reneg.png'); pg.click('#rnx')



def border(pg, mid):   # v0.343: find an order in whichever group holds it (Attack, Defend, Move, Trick) and tap it; True if it could be tapped
    for g in [None] + pg.evaluate("[...document.querySelectorAll('[data-bgrp]')].map(b => b.dataset.bgrp)"):
        if g and pg.locator(f'[data-bgrp="{g}"]').count(): pg.locator(f'[data-bgrp="{g}"]').click(); pg.wait_for_timeout(120)
        if pg.locator(f'.borders [data-bo="{mid}"]').count():
            b = pg.locator(f'.borders [data-bo="{mid}"]').first
            if b.is_visible() and b.get_attribute('aria-disabled') != 'true': b.click(); pg.wait_for_timeout(120); return True
            return False
    return False

def seg_battles(pg, name):
    pg.evaluate('UI_DEBUG.paused = true'); ships_check(pg, name); craft_check(pg, name); elsewhere_check(pg, name); wardrobe_check(pg, name); title_menu(pg, name); away_check(pg, name)
    # v0.347 and v0.348: raiders reach us; intel on the card; the clock waits; take command, back out of the prep, then let the crew handle it
    try:
        pg.evaluate("() => { window.NO_COMMAND = false; const S = SIM.S; S.cfg.switches.boarding = false; document.querySelectorAll('#sheetback').forEach(e => e.remove()); UI_DEBUG.sheet = null; S.cfg.switches.events = true; S.hazard = null; SIM.spawnHazard('raiders', 1); UI_DEBUG.hazSeen = S.hazard.uid; S.hazard.picks = { posture: 'fight' }; SIM.advance(120); }")
        pg.wait_for_selector('#cmdgo', timeout=8000); t0 = pg.evaluate('SIM.S.t')
        if pg.locator('.sheet .intel').count() < 1: errors.append(f'{name}: no intel on the Take command pop-up')
        pg.click('#cmdgo'); pg.wait_for_selector('#bpgo', timeout=8000)
        if pg.locator('#bpmis').count(): errors.append(f'{name}: a fight that came to us offers other missions')
        pg.click('#bpx'); pg.wait_for_selector('#cmdback', timeout=8000)
        if pg.evaluate('SIM.S.t') != t0: errors.append(f'{name}: the clock moved while a fight was waiting')
        pg.click('#cmdback'); pg.wait_for_selector('#cmdauto', timeout=8000); pg.click('#cmdauto'); pg.wait_for_timeout(400)
        if pg.evaluate('!!SIM.S.cmdWait || !!SIM.S.hazard'): errors.append(f'{name}: letting the crew handle it did not settle the fight')
        pg.evaluate("() => { document.querySelectorAll('#sheetback').forEach(e => e.remove()); UI_DEBUG.sheet = null; SIM.S.cfg.switches.events = false; }")
    except Exception as e: errors.append(f'{name}: take command broke: {str(e)[:200]}')
    boarding_check(pg, name); rescue_check(pg, name)
    rift_check(pg, name); choir_check(pg, name); fold_check(pg, name); threshold_check(pg, name); hunt_check(pg, name); wreck_check(pg, name)
    # v0.350: save a team, put it on call, pick it for a mission; pick temp crew
    try:
        pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.wait_for_selector('#squads', timeout=8000); pg.click('[data-tmnew]'); pg.wait_for_selector('#tmname', timeout=8000); pg.fill('#tmname', 'Test Team')
        pg.locator('#sheetback input[data-pk]').nth(1).click(); pg.wait_for_timeout(300); pg.locator('#sheetback input[data-pk]').nth(2).click(); pg.wait_for_timeout(300)
        if pg.input_value('#tmname') != 'Test Team': errors.append(f'{name}: picking people lost the team name')
        pg.click('#tmok'); pg.wait_for_timeout(400)
        if 'Test Team' not in pg.inner_text('#squads'): errors.append(f'{name}: the new team is not listed')
        pg.locator('[data-tmcall]').first.click(); pg.wait_for_timeout(300)
        if 'On call' not in pg.inner_text('#squads'): errors.append(f'{name}: the team did not go on call')
        pg.locator('[data-tmuse]').first.click(); pg.wait_for_timeout(300)
        if pg.locator('[data-tmuse][aria-pressed="true"]').count() != 1: errors.append(f'{name}: picking a saved team did nothing')
        pg.locator('[data-tmcall]').first.click(); pg.wait_for_timeout(200)
        pg.click('[data-tmtemps]'); pg.wait_for_selector('#tmtx', timeout=8000); pg.locator('#sheetback input[data-pk]').nth(0).click(); pg.wait_for_timeout(300)
        if pg.evaluate('SIM.teams.temps().length') != 1: errors.append(f'{name}: picking temp crew did nothing')
        pg.evaluate("() => { for (const p of SIM.teams.temps()) SIM.assign(p.id, null); SIM.S.squads = []; UI_DEBUG.mission = null; }"); pg.click('#tmtx'); pg.wait_for_timeout(200)
    except Exception as e: errors.append(f'{name}: saved teams broke: {str(e)[:200]}')
    # v0.125: a battle, start to finish: the Battle stations card, orders, a helm move, the summary, back to the ship
    if pg.locator('#helmbar').count(): pg.click('#helmback'); pg.wait_for_timeout(1500)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200); pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.wait_for_timeout(400)
    if pg.locator('#btgo').count() < 1: errors.append(f'{name}: no Battle stations card in Missions')
    else:
        t0 = pg.evaluate('SIM.S.t'); pg.evaluate("Object.assign(SIM.S.res, { metals: Math.max(SIM.S.res.metals, 400), parts: Math.max(SIM.S.res.parts, 300), chemicals: Math.max(SIM.S.res.chemicals || 0, 60), medicine: Math.max(SIM.S.res.medicine, 20) })")
        # v0.134: a Keel Lance on the nose (a hull part now); the battle offers it and the ship model still builds
        lance = pg.evaluate("(() => { Object.assign(SIM.S.res, { metals: SIM.S.res.metals + 200, parts: SIM.S.res.parts + 100, crystals: (SIM.S.res.crystals || 0) + 10 }); const W = SIM.S.decks[0].w, H = SIM.S.decks[0].hull; for (let y = 0; y < SIM.S.decks[0].h; y++) for (let x = W - 1; x >= 3; x--) if (H[y * W + x]) { if (SIM.canMount('keel_lance', 0, x, y, 'e') === '') return SIM.mount('keel_lance', 0, x, y, 'e') || 'ok'; break; } return 'no spot'; })()")
        if lance != 'ok': errors.append(f'{name}: could not mount a Keel Lance on the nose ({lance})')
        pg.click('#btgo'); pg.wait_for_selector('#bpgo', timeout=8000)   # v0.126: the prep screen first
        if pg.locator('select[data-bpman]').count():   # v0.136: post someone for this fight only
            sel = pg.locator('select[data-bpman]').first; opts = sel.locator('option').count()
            if opts > 1:
                job0 = pg.evaluate("JSON.stringify(SIM.S.order.map(id => SIM.S.people[id] && SIM.S.people[id].duty))")
                sel.select_option(index=1); pg.wait_for_timeout(400)
                if pg.locator('[data-bpunpost]').count() < 1: errors.append(f'{name}: posting someone for the fight did not show them')
                if pg.evaluate("JSON.stringify(SIM.S.order.map(id => SIM.S.people[id] && SIM.S.people[id].duty))") != job0: errors.append(f'{name}: posting someone for the fight changed their job')
        if 'Intel' not in pg.inner_text('.sheet') or 'Fabricate' not in pg.inner_text('.sheet'): errors.append(f'{name}: the battle prep screen is missing Intel or Fabricate')
        pg.locator('[data-bpfab="chaff|1"]').click(); pg.wait_for_timeout(300)
        if pg.evaluate('SIM.mag().chaff') < 1: errors.append(f'{name}: fabricating chaff did not stock the magazine')
        shot_loc(pg, pg.locator('.sheet').last, f'{SHOTS}/{name}_59_battle_prep.png'); pg.click('#bpgo'); pg.wait_for_selector('#battle', timeout=8000); pg.wait_for_timeout(2500)
        pg.screenshot(path=f'{SHOTS}/{name}_60_battle.png')
        if pg.locator('#battle [data-bo="point_guns"]').count() < 1: errors.append(f'{name}: the battle shows no orders')
        if pg.locator('#battle .blab').count() < 2: errors.append(f'{name}: no ship labels over the 3D battle')
        if pg.locator('#battle .btut').count() < 1: errors.append(f'{name}: CAM did not walk us through the first battle')
        if pg.locator('[data-bo="lance"]').count() < 1: errors.append(f'{name}: the Keel Lance hull part gave no battle move')
        # v0.343: the new layout keeps every control the old one had, and says which moves end your turn
        for q, w in [('[data-bh]', 'quick moves'), ('[data-bgrp]', 'groups of orders'), ('[data-bspd]', 'speed buttons'), ('[data-bcam]', 'camera buttons'), ('[data-bsel]', 'the list of ships'), ('[data-blf]', 'log filters'), ('#breps', 'the replay switch'), ('.bmore', 'power and facing')]:
            if pg.locator('#battle ' + q).count() < 1: errors.append(f'{name}: the battle screen has no {w}')
        have = pg.evaluate("(() => { const S = new Set(); for (const g of [...document.querySelectorAll('[data-bgrp]')].map(b => b.dataset.bgrp)) { document.querySelector(`[data-bgrp=\"${g}\"]`).click(); document.querySelectorAll('.borders [data-bo]').forEach(b => S.add(b.dataset.bo)); } document.querySelector('[data-bgrp]').click(); return [...S].sort().join(); })()"); want = pg.evaluate("BATTLE.movesOf(BVIEW.now.B, BVIEW.now.B.ships.find(s => s.id === 'gale'), BVIEW.now.D).map(m => m.id).sort().join()")
        if have != want: errors.append(f'{name}: the four groups do not hold every order ({have} | {want})')
        wide = pg.evaluate("(() => { const W = innerWidth; return [...document.querySelectorAll('#battle button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && b.offsetParent && !b.closest('.border,.blabels') && (r.right > W + 2 || r.left < -2); }).map(b => b.textContent.trim().slice(0, 24)).join(', '); })()")
        if wide: errors.append(f'{name}: battle buttons run off the screen: {wide}')
        try: pg.wait_for_function("document.querySelector('#battle .bnow') && !document.querySelector('#battle.film')", timeout=60000); pg.screenshot(path=f'{SHOTS}/{name}_60a_battle_turn.png')   # v0.343: past the opening shots, to our first turn
        except Exception: errors.append(f'{name}: our first turn never came')
        # v0.133: Burn: pick a berth (list or tap), it's highlighted, then Confirm
        if not border(pg, 'burn'): errors.append(f'{name}: Burn could not be picked on our first turn')
        else:
            pg.wait_for_timeout(300)
            if pg.locator('[data-bb]').count() < 1: errors.append(f'{name}: Burn shows no berths to pick')
            else:
                pg.locator('[data-bb]').first.click(); pg.wait_for_timeout(300)
                if pg.locator('#bconfirm').count() < 1 or pg.locator('[data-bb][aria-pressed="true"]').count() != 1: errors.append(f'{name}: picking a berth did not highlight it and ask to confirm')
                else:
                    shot_loc(pg, pg.locator('#battle .bpanel'), f'{SHOTS}/{name}_60b_burn_confirm.png'); pg.click('#bconfirm'); pg.wait_for_timeout(400)
                    if pg.locator('[data-bb]').count(): errors.append(f'{name}: Confirm did not give the Burn order')
        # an order with no target (Brace) has to register too, not only the ones you aim
        pg.locator('[data-bspd="0"]').click(); pg.wait_for_timeout(200)
        try:
            pg.wait_for_function("document.querySelector('#battle .bnow') || document.querySelector('#battle .bsum')", timeout=30000)
            if pg.locator('#battle .bnow').count() and border(pg, 'brace'):
                a0 = pg.evaluate("BVIEW.now.B.acts"); pg.click('#bconfirm'); pg.wait_for_function("a => BVIEW.now.B.acts > a || document.querySelector('#battle .bsum')", arg=a0, timeout=15000)
        except Exception: errors.append(f'{name}: Brace did not register')
        for k in range(120):
            if pg.locator('#battle .bsum').count(): break
            if k == 3:
                if pg.locator('[data-bh="vent"]').count(): pg.locator('[data-bh="vent"]').click(); pg.wait_for_timeout(150)
            if pg.locator('#battle .bnow').count():
                if border(pg, 'point_guns'):
                    if k == 0 and 'ends your turn' not in pg.inner_text('#bconfirm'): errors.append(f'{name}: the order button does not say it ends the turn')
                    if pg.locator('#bconfirm:not([disabled])').count(): pg.click('#bconfirm')
                elif border(pg, 'brace') and pg.locator('#bconfirm:not([disabled])').count(): pg.click('#bconfirm')
            pg.wait_for_timeout(250)
        if pg.locator('#battle .bsum').count() < 1: errors.append(f'{name}: the battle never reached its summary')
        else:
            shot_loc(pg, pg.locator('#battle .bpanel'), f'{SHOTS}/{name}_61_battle_summary.png'); pg.click('#bback'); pg.wait_for_timeout(800)
            if pg.locator('#battle').count(): errors.append(f'{name}: Back to the ship did not close the battle')
            if pg.evaluate('SIM.S.t') < t0 + 59: errors.append(f'{name}: no hour passed aboard after the battle')
            if pg.evaluate('(SIM.S.battles || {}).n || 0') < 1: errors.append(f'{name}: the battle was not counted')
            if pg.evaluate('!!SIM.S.battleNow'): errors.append(f'{name}: a finished battle was left saved')
            # v0.131: watch it again; v0.128/0.129: the mission picker and Battle Rank on the card
            pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.wait_for_timeout(400); pg.evaluate("document.querySelectorAll('#battlecard details').forEach(d => d.open = true)")
            if 'Battle Rank' not in pg.inner_text('#battlecard'): errors.append(f'{name}: no Battle Rank on the card')
            if pg.locator('[data-btrp]').count() < 1: errors.append(f'{name}: no Watch again after a fight')
            else:
                r0 = pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.battles])"); pg.locator('[data-btrp]').first.click(); pg.wait_for_selector('#battle .breplay', timeout=8000); pg.locator('[data-bspd="0"]').click()
                pg.wait_for_selector('#battle .bsum', timeout=60000); pg.screenshot(path=f'{SHOTS}/{name}_62_replay.png')
                if 'Replay over' not in pg.inner_text('#battle .bsum'): errors.append(f'{name}: the replay did not finish')
                pg.click('#bback'); pg.wait_for_timeout(500)
                if pg.evaluate("JSON.stringify([SIM.S.t, SIM.S.battles])") != r0: errors.append(f'{name}: watching a replay changed the game')
            pg.click('#btgo'); pg.wait_for_timeout(600)
            if pg.locator('#bpmis').count() < 1: errors.append(f'{name}: no mission picker on the prep screen')
            else: pg.select_option('#bpmis', 'escort'); pg.wait_for_timeout(400); shot_loc(pg, pg.locator('.sheet').last, f'{SHOTS}/{name}_63_mission.png')
            pg.click('#bpx'); pg.wait_for_timeout(300)
            # v0.135: host a fleet battle (alone is fine): the lobby, then the fight with the fleet bar, then back
            pg.click('[data-tab="missions"]'); pg.click('[data-msub="missions"]'); pg.wait_for_timeout(400)
            if pg.evaluate("!!(SIM.S.fh && SIM.S.fh.joined)"):
                if pg.locator('#mphost').count() < 1: errors.append(f'{name}: no Host a fleet battle button')
                else:
                    pg.click('#mphost'); pg.wait_for_selector('#bplobby', timeout=8000); pg.wait_for_timeout(600)
                    try: pg.screenshot(path=f'{SHOTS}/{name}_64_lobby.png')   # the lobby redraws as it polls, so shoot the page, not the sheet
                    except Exception: pass
                    pg.wait_for_timeout(4500)
                    pg.click('#bpgo'); pg.wait_for_selector('#battle .bmp', timeout=8000); pg.screenshot(path=f'{SHOTS}/{name}_65_fleetbattle.png')
                    if pg.locator('#bmphold').count() < 1: errors.append(f'{name}: the host has no Hold button')
                    pg.locator('[data-bspd="0"]').click()
                    for k in range(160):
                        if pg.locator('#battle .bsum').count(): break
                        if pg.locator('#battle .bnow').count() and border(pg, 'brace') and pg.locator('#bconfirm:not([disabled])').count(): pg.click('#bconfirm')
                        pg.wait_for_timeout(250)
                    if pg.locator('#battle .bsum').count() < 1: errors.append(f'{name}: the fleet battle never finished')
                    else: pg.click('#bback'); pg.wait_for_timeout(600)
            pg.evaluate("UI_DEBUG.openHandbook('Keel Lance')"); pg.wait_for_timeout(500)
            if 'Order: Keel Lance' not in pg.inner_text('#main'): errors.append(f'{name}: battle moves are missing from the Handbook')

def seg_monsters(pg, name):   # v0.310: the question for older saves, the warning, the turn, a monster loose, and helping them back
    pg.evaluate("""() => { const S = SIM.S; if (UI_DEBUG.sheet) UI_DEBUG.closeSheet && UI_DEBUG.closeSheet(); S.hazard = null; S.cfg.switches.events = false; S.rooms.forEach(r => { if (r.built) r.cond = 100; });
      const L = Object.values(S.people).filter(p => p.state === 'asleep').slice(0, 3); window.__mo = L.map(p => p.id); for (const p of L) { p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; if (!S.order.includes(p.id)) S.order.push(p.id); for (const [t, z] of [['volcanic', 'torso'], ['fungal', 'arms'], ['abyssal', 'head']]) SIM.dose(p, t, z, 110); }
      delete S.volOk; delete S.volAsk; S.cfg.switches.monsters = true; SIM.monsters.check(); }""")
    for _ in range(12):
        if pg.locator('[data-ask]').count(): break
        if pg.locator('#sheetclose').count(): pg.click('#sheetclose')
        pg.wait_for_timeout(500)
    if not pg.locator('[data-ask]').count(): errors.append(f'{name}: an older save was not asked about its Volatile crew'); return
    pg.screenshot(path=f'{SHOTS}/{name}_mon1_ask.png'); a = pg.evaluate('window.__mo'); pg.click(f'[data-ask="{a[0]}|0"]'); pg.wait_for_timeout(250); pg.click(f'[data-ask="{a[1]}|1"]'); pg.wait_for_timeout(250)
    if pg.evaluate(f"SIM.personStrain(SIM.S.people['{a[0]}'])") != 7 or not pg.evaluate(f"!!SIM.S.people['{a[1]}'].vol"): errors.append(f'{name}: the answers did not take')
    while pg.locator('[data-ask$="|0"]').count(): pg.locator('[data-ask$="|0"]').first.click(); pg.wait_for_timeout(250)
    pg.evaluate(f"SIM.monsters.turn(SIM.S.people['{a[1]}'])"); pg.wait_for_selector('.monturn', timeout=8000); pg.wait_for_timeout(1700); pg.screenshot(path=f'{SHOTS}/{name}_mon2_turn.png'); pg.click('#mongo'); pg.wait_for_selector('#monsters', timeout=5000)
    if pg.locator('#main #monsters [data-mon$="|security"]').count() != 1: errors.append(f'{name}: the loose monster has no Send security button')
    pg.click('[data-mon$="|seal"]'); pg.wait_for_timeout(400)
    if not pg.evaluate("SIM.monsters.loose()[0].monster.seal > 0"): errors.append(f'{name}: the room was not sealed')
    pg.evaluate("() => { const p = SIM.monsters.loose()[0]; p.monster.st = 'held'; p.monster.place = 'brig'; UI_DEBUG.renderAll(); }"); pg.wait_for_timeout(300); pg.click('[data-mon$="|helpback"]'); pg.wait_for_timeout(400)
    if 'Recovery' not in pg.inner_text('#monsters') or not pg.evaluate("SIM.monsters.held()[0].monster.help === 1"): errors.append(f'{name}: helping a monster back did not start')
    pg.screenshot(path=f'{SHOTS}/{name}_mon3_page.png'); pg.evaluate("SIM.S.cfg.switches.monsters = false")

# The long playthrough, in order. Each piece belongs to an area; the full run plays them all, one after another.
# An area run (AREA=racing) starts each of its pieces from a prepared save in tests/checkpoints/ instead.
SEGS = [
    ('start', 'ship', seg_start),
    ('build', 'ship', seg_build),
    ('crewview', 'crew', seg_crewview),
    ('arcade', 'racing', seg_arcade),
    ('money_cam', 'money', seg_money_cam),
    ('rooms', 'rooms', seg_rooms),
    ('people', 'crew', seg_people),
    ('gameroom', 'rooms', seg_gameroom),
    ('records_animals', 'crew', seg_records_animals),
    ('codex_factions', 'space', seg_codex_factions),
    ('aliens_council', 'crew', seg_aliens_council),
    ('colony', 'colonies', seg_colony),
    ('economy', 'money', seg_economy),
    ('live_views', 'ship', seg_live_views),
    ('starmap', 'space', seg_starmap),
    ('freight', 'colonies', seg_freight),
    ('fleet', 'fleet', seg_fleet),
    ('happenings', 'money', seg_happenings),
    ('battles', 'battles', seg_battles),
    ('monsters', 'crew', seg_monsters),
]
AREAS = sorted({a for _, a, _ in SEGS})

def keep_checkpoint(pg, seg):   # MAKE=1: the ship and settings as they are when this piece starts
    d = pg.evaluate("""() => ({ save: SIM.serialize(), day: Math.floor(SIM.S.t / SIM.DAY), v: SIM.VERSION, paused: !!UI_DEBUG.paused, tab: UI_DEBUG.tab, csub: UI_DEBUG.csub || null,
      ls: Object.fromEntries(Object.keys(localStorage).filter(k => k !== 'spaced-manifest-auto').map(k => [k, localStorage.getItem(k)])) })""")
    with open(os.path.join(CHECKS, seg + '.json.gz'), 'wb') as f: f.write(gzip.compress(json.dumps(d, separators=(',', ':')).encode(), mtime=0))

def from_checkpoint(pg, seg):   # open the page and load that piece's prepared save, the way a player's own save loads
    d = json.loads(gzip.decompress(open(os.path.join(CHECKS, seg + '.json.gz'), 'rb').read()))
    pg.goto(URL.replace('index.html?notitle', 'tests/blank.html')); pg.add_script_tag(url=URL.replace('index.html?notitle', 'js/store.js'))
    pg.evaluate("async d => { localStorage.clear(); for (const k in d.ls) localStorage.setItem(k, d.ls[k]); try { const k = 'spaced-manifest-settings', st = JSON.parse(localStorage.getItem(k) || '{}'); st.whatsNewPopup = false; localStorage.setItem(k, JSON.stringify(st)); } catch (e) {} await STORE.wipe(); const s = JSON.parse(d.save); if ('lastReal' in s) s.lastReal = Date.now(); if (s.cfg && s.cfg.switches) s.cfg.switches.monsters = false; await STORE.autosave(JSON.stringify(s), d.day, d.v); }", d)   # (no 'while you were away' catch-up)
    pg.goto(URL); pg.wait_for_selector('#top', timeout=20000)
    pg.evaluate("d => { UI_DEBUG.tipsOff(); UI_DEBUG.paused = d.paused; UI_DEBUG.tab = d.tab; if (d.csub) UI_DEBUG.csub = d.csub; UI_DEBUG.renderAll(); }", d); pg.wait_for_timeout(300)

def steps(pg, name):
    for seg, area, run in SEGS:
        if AREA and area not in AREA: continue
        t = time.time()
        if AREA and seg != 'start': from_checkpoint(pg, seg)
        elif MAKE and name == 'desktop' and seg != 'start': keep_checkpoint(pg, seg)
        try: run(pg, name)
        except Exception as e:
            if not AREA: raise   # the full run is one long story: the rest can't follow
            pg.screenshot(path=f'{SHOTS}/{name}_{seg}_FAILED.png', full_page=True); errors.append(f"{name}: {seg} failed: {type(e).__name__} {str(e)[:300]}")
        print(f'  {name}: {seg} ({area}) {time.time() - t:.0f}s', flush=True)

def wide(p, name, vp):   # v0.94: the new layout on a wide screen, then narrower
    ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    b = p.chromium.launch(executable_path=CHROME, args=ARGS) if CHROME else p.chromium.launch(args=ARGS)
    pg = b.new_context(viewport=vp).new_page()
    pg.add_init_script(NOCMD)
    if REDRAW: pg.add_init_script(CALM)
    pg.add_init_script("try { if (!localStorage.getItem('spaced-manifest-settings')) localStorage.setItem('spaced-manifest-settings', JSON.stringify({ miniOff: true })); } catch (e) {}")   # v0.193: the live view is checked on its own; keep it out of the way elsewhere
    pg.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    pg.on('console', lambda m: (m.type == 'error' or 'hull model' in m.text) and 'ERR_TUNNEL_CONNECTION_FAILED' not in m.text and errors.append(f'{name} console: {m.text}'))   # (the test machine has no internet: the TV's YouTube can't load)   # v0.133: a failed ship model is an error too
    try:
        pg.goto(URL); pg.wait_for_selector('#dnext'); pg.click('#dskip') if pg.locator('#dskip').count() else None
        for _ in range(8):
            if pg.locator('#cfirst').count(): break
            if pg.locator('#dskip').count(): pg.click('#dskip')
            elif pg.locator('#dnext').count(): pg.click('#dnext')
            pg.wait_for_timeout(400)
        pg.wait_for_selector('#cfirst'); pg.fill('#cfirst', 'Wide'); pg.fill('#clast', 'Screen'); pg.click('[data-bg="engineer"]')
        pg.click('#cdone'); pg.wait_for_selector('#dnext'); pg.click('#dskip'); pg.wait_for_selector('#top'); pg.wait_for_timeout(400)
        pg.wait_for_selector('#tipcard', timeout=5000); pg.click('#tipbook'); pg.wait_for_timeout(400)
        if pg.locator('#handbook').count() < 1: errors.append(f'{name}: the tip’s Handbook button did not open the Handbook')
        pg.evaluate('UI_DEBUG.tipsOff()'); pg.fill('#hbq', 'water'); pg.wait_for_timeout(200)
        hb = pg.inner_text('#hblist')
        if 'Water reclaimer' not in hb or 'not found yet' not in hb: errors.append(f'{name}: Handbook search or not-found markers missing: ' + hb[:200])
        pg.locator('#hblist details').first.click(); pg.wait_for_timeout(100)
        pg.screenshot(path=f'{SHOTS}/{name}_handbook.png')
        if pg.evaluate("UI_DEBUG.hbView.length") < 3: errors.append(f'{name}: too few Handbook results for water')
        pg.click('#hbbtn'); pg.wait_for_timeout(300)
        if pg.locator('#handbook').count() < 1: errors.append(f'{name}: the ? button did not open the Handbook')
        pg.click('[data-tab="menu"]'); pg.evaluate("document.querySelectorAll('#main details').forEach(d => d.open = true)")
        pg.locator('#swide').scroll_into_view_if_needed(); pg.click('#swide'); pg.click('[data-tab="ship"]'); pg.wait_for_timeout(500)
        if not pg.evaluate("document.body.classList.contains('wide')"): errors.append(f'{name}: the wide layout did not turn on')
        if pg.locator('#wl [data-room]').count() < 1: errors.append(f'{name}: rooms list not in the left column')
        if 'Ship status' not in pg.inner_text('#wr'): errors.append(f'{name}: ship status not in the right column')
        if pg.locator('#statusbox .fixit').count() < 1: errors.append(f'{name}: a falling status line has no fix-it help')
        pg.click('[data-bm="build"]'); pg.wait_for_timeout(300)
        if pg.locator('#wr #bpanel #bcat').count() < 1 or pg.locator('.bfloat #fplace').count() < 1: errors.append(f'{name}: new build panel or floating tools missing')
        pg.click('#bcat'); pg.wait_for_timeout(300)
        if pg.locator('#wr #catalog').count() < 1: errors.append(f'{name}: catalog did not open in the right column')
        pg.fill('#catq', 'hydro'); pg.wait_for_timeout(200)
        if pg.locator('#catlist [data-cpick="hydroponics"]').count() < 1: errors.append(f'{name}: catalog search failed')
        if pg.evaluate('V3D.ok') and pg.locator('#catlist img').count() < 1: errors.append(f'{name}: no room pictures in the catalog')
        pg.click('#catlist [data-cfav="hydroponics"]'); pg.wait_for_timeout(150)
        if 'hydroponics' not in pg.evaluate("UI_DEBUG.settings.favRooms || []"): errors.append(f'{name}: favourite did not save')
        pg.screenshot(path=f'{SHOTS}/{name}_catalog.png')
        pg.click('#catlist [data-cpick="hydroponics"]'); pg.wait_for_timeout(300)
        if pg.locator('#catalog').count() or pg.evaluate("UI_DEBUG.build.type") != 'hydroponics': errors.append(f'{name}: picking a room did not close the catalog and select it')
        pg.evaluate("(() => { const b = UI_DEBUG.build, d = SIM.S.decks[b.deck]; for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (!SIM.canBuild('hydroponics', x, y, { variant: b.variant, rot: b.rot, deck: b.deck })) { b.gx = x; b.gy = y; return; } })()")
        pg.click('[data-fn="1,0"]'); pg.click('[data-fn="-1,0"]'); n0 = pg.evaluate("SIM.S.rooms.length"); pg.evaluate("document.activeElement.blur()"); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
        if pg.evaluate("SIM.S.rooms.length") != n0 + 1: errors.append(f'{name}: Enter did not build')
        if 'hydroponics' != (pg.evaluate("(UI_DEBUG.settings.recentRooms || [])[0]") or ''): errors.append(f'{name}: recent rooms not remembered')
        pg.keyboard.press('b'); pg.wait_for_timeout(200)
        if pg.locator('#catalog').count() < 1: errors.append(f'{name}: B did not open the catalog')
        pg.screenshot(path=f'{SHOTS}/{name}_ship.png')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        # rooms list: pictures, problems first
        if pg.locator('#wl .list-rooms button.rpic img, #wl .list-rooms button.rpic .foot').count() < 1: errors.append(f'{name}: rooms list has no room pictures')
        # Space: sections on the left, system details on the right, our craft on the right of Operations
        pg.click('[data-tab="missions"]'); pg.wait_for_timeout(300); pg.click('#wl [data-msub="map"]'); pg.wait_for_timeout(1200)
        if pg.locator('#wl .snav [data-msub]').count() < 5: errors.append(f'{name}: Space sections not listed on the left')
        if pg.locator('#wr #syspanel').count() < 1: errors.append(f'{name}: system details not in the right column')
        pg.screenshot(path=f'{SHOTS}/{name}_space_map.png')
        pg.click('#wl [data-msub="missions"]'); pg.wait_for_timeout(500)
        if 'Our craft' not in pg.inner_text('#wr'): errors.append(f'{name}: our craft not on the right of Operations')
        pg.screenshot(path=f'{SHOTS}/{name}_space_ops.png')
        # Crew: filters left, a person's file on the right
        pg.click('[data-tab="crew"]'); pg.wait_for_timeout(400)
        if pg.locator('#wl .finder').count() < 1: errors.append(f'{name}: crew filters not on the left')
        pg.locator('#main [data-person]').first.click(); pg.wait_for_timeout(400)
        if pg.locator('#wr #sheetbody').count() < 1 or pg.locator('.sheet-back').count(): errors.append(f'{name}: the person file did not open in the right column')
        pg.screenshot(path=f'{SHOTS}/{name}_crew.png')
        pg.click('#wr #sheetclose'); pg.wait_for_timeout(300)
        if pg.locator('#wr #sheetbody').count(): errors.append(f'{name}: closing the side file did not close it')
        # v0.185: Animals: list left, the animal in the middle, lab work right
        pg.evaluate("SIM.S.herds = [{ id: 9101, src: 'earth', sp: 'goat', count: 3, tame: 9, health: 90, exposure: { volcanic: 999 } }, { id: 9102, src: 'earth', sp: 'dog', count: 2, tame: 9, health: 90 }]")
        pg.click('[data-csub="animals"]'); pg.wait_for_timeout(400)
        if pg.locator('#wl .anlist [data-ansel]').count() < 2 or pg.locator('#wr [data-ansec="prot"]').count() < 1 or 'Family' not in pg.inner_text('#main'): errors.append(f'{name}: animals not spread across the three columns')
        pg.click('#wl [data-ansel="h:9102"]'); pg.wait_for_timeout(300)
        if 'Dog' not in pg.inner_text('#main'): errors.append(f'{name}: picking from the left list did not show it in the middle')
        pg.screenshot(path=f'{SHOTS}/{name}_animals.png')
        # Manifest: filters left
        pg.click('[data-tab="manifest"]'); pg.wait_for_timeout(400)
        if pg.locator('#wl .finder').count() < 1: errors.append(f'{name}: manifest filters not on the left')
        pg.screenshot(path=f'{SHOTS}/{name}_manifest.png')
        # Log: stories left, the Daily Gale right
        pg.click('[data-tab="log"]'); pg.wait_for_timeout(300); pg.click('[data-lseg="log"]'); pg.wait_for_timeout(300)
        if 'CREW STORIES' not in pg.inner_text('#wl') or 'DAILY GALE' not in pg.inner_text('#wr'): errors.append(f'{name}: log side columns missing')
        pg.screenshot(path=f'{SHOTS}/{name}_log.png')
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
        pg.set_viewport_size({'width': 1280, 'height': 860}); pg.wait_for_timeout(500)
        if pg.evaluate("document.body.classList.contains('wide')"): errors.append(f'{name}: still wide after narrowing the window')
        pg.click('[data-tab="ship"]'); pg.wait_for_timeout(300)
        if pg.locator('#main #bpanel').count() < 1: errors.append(f'{name}: build panel not back in the centre column when narrow')
        pg.click('#bcat'); pg.wait_for_timeout(300)
        if pg.locator('.sheet #catalog').count() < 1: errors.append(f'{name}: narrow screens should open the catalog as a sheet')
    except Exception as e:
        pg.screenshot(path=f'{SHOTS}/{name}_FAILED.png'); errors.append(f"{name}: step failed: {type(e).__name__} {str(e)[:300]}")
    b.close()

def deck(p, name, vp, mobile):
    ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    b = p.chromium.launch(executable_path=CHROME, args=ARGS) if CHROME else p.chromium.launch(args=ARGS)
    pg = b.new_context(viewport=vp, is_mobile=mobile, has_touch=mobile).new_page()
    pg.add_init_script(NOCMD)
    if REDRAW: pg.add_init_script(CALM)
    pg.add_init_script("try { if (!localStorage.getItem('spaced-manifest-settings')) localStorage.setItem('spaced-manifest-settings', JSON.stringify({ miniOff: true })); } catch (e) {}")   # v0.193: the live view is checked on its own; keep it out of the way elsewhere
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
        shot_loc(pg, pg.locator('#view'), f'{SHOTS}/{name}_deck_view.png')
        no_overflow(pg, name, 'deck')
    except Exception as e:
        pg.screenshot(path=f'{SHOTS}/{name}_deck_FAILED.png', full_page=True)
        errors.append(f'{name} deck step failed: ' + str(e).splitlines()[0])
    b.close()

PHONE, DESK, WIDE = {'width': 390, 'height': 844}, {'width': 1280, 'height': 860}, {'width': 1920, 'height': 1080}

def finish():
    srv.shutdown()
    for e in errors: print('ERROR', e)
    print('BROWSER OK' if not errors else f'{len(errors)} browser errors'); sys.exit(1 if errors else 0)

if __name__ == '__main__':
    bad = [a for a in AREA if a not in AREAS]
    if bad: print('No such area:', ', '.join(bad), '- pick from', ', '.join(AREAS)); sys.exit(2)
    if AREA:   # a quick check of just these areas, on desktop unless ONLY=phone
        with sync_playwright() as p: play(p, *(('phone', PHONE, True) if ONLY == 'phone' else ('desktop', DESK, False)))
        finish()
    if not ONLY:   # everything: the phone and desktop passes side by side, each in its own process
        t0 = time.time(); runs = [(o, subprocess.Popen([sys.executable, '-u', os.path.abspath(__file__)], env=dict(os.environ, ONLY=o))) for o in ('desktop', 'phone')]
        codes = {o: r.wait() for o, r in runs}; ok = not any(codes.values()); srv.shutdown()
        print(f'Full browser test: {(time.time() - t0) / 60:.1f} minutes. ' + ('ALL BROWSER PASSES OK' if ok else 'FAILED: ' + ', '.join(o for o, c in codes.items() if c))); sys.exit(0 if ok else 1)
    with sync_playwright() as p:
        if ONLY == 'phone': deck(p, 'phone', PHONE, True); play(p, 'phone', PHONE, True)
        else: deck(p, 'desktop', DESK, False); play(p, 'desktop', DESK, False); wide(p, 'wide', WIDE)
    finish()
