"""The "nothing gets lost" check (v0.341). Walks every tab and sub-tab of a prepared save, opens every pop-up it can reach, and writes down
every control: buttons, links, fields, folds, tabs, pictures, table columns and headings, with the words on them and which column they sit in.
Emoji, numbers and names are left out, so a new look doesn't matter but a missing button does.
  python3 tests/controls.py save  tests/controls_base.json   (from the version to compare with)
  python3 tests/controls.py check tests/controls_base.json   (lists anything missing or moved to another column; exits 1 if there is any)"""
import gzip, http.server, json, threading, os, sys, functools, shutil, re, collections
from playwright.sync_api import sync_playwright
ROOT = os.environ.get('SITE') or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); HERE = os.path.dirname(os.path.abspath(__file__))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/index.html?notitle'
JS = r'''
window.CTL = (() => {
  const seen = e => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden'; };
  const words = t => String(t || '').replace(/[^\x20-\x7e’]/g, ' ').replace(/[\d][\d.,:/]*/g, '#').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 60);
  const NAMES = () => { const n = new Set(); for (const p of Object.values(SIM.S.people || {})) for (const k of ['first', 'last', 'nick', 'name']) if (p[k] && String(p[k]).length > 2) n.add(String(p[k]).toLowerCase()); return n; };
  const sig = e => { const d = Object.keys(e.dataset || {}).filter(k => !/^(k|t|ctl)$/.test(k)).sort().join(','); return e.tagName.toLowerCase() + (e.type && e.tagName === 'INPUT' ? ':' + e.type : '') + (e.id && !/\d{2,}/.test(e.id) ? '#' + e.id : '') + (d ? '[' + d + ']' : '') + (e.getAttribute('role') ? '@' + e.getAttribute('role') : ''); };
  function list(root) { const N = NAMES(), out = []; root.querySelectorAll('details').forEach(d => { d.open = true; });
    root.querySelectorAll('button,a,input,select,textarea,summary,[role=button],[role=tab],[role=radio],[role=switch],[role=slider],th,h1,h2,h3,h4,canvas,[data-person]').forEach(e => { if (!seen(e)) return; const r = e.getBoundingClientRect(), w = innerWidth;
      let t = words(e.getAttribute('aria-label') || (e.tagName === 'SELECT' ? [...e.options].slice(0, 12).map(o => o.text).join(' ') : e.tagName === 'INPUT' ? e.placeholder || (e.labels && e.labels[0] && e.labels[0].textContent) : e.textContent)); t = t.split(' ').map(x => N.has(x.replace(/[^a-z’'-]/g, '')) ? '~' : x).join(' ');
      const col = w > 1400 && !e.closest('.sheet,#sheetback') ? (e.closest('#wl') ? 'L' : e.closest('#wr') ? 'R' : e.closest('#top') ? 'T' : e.closest('nav.tabs') ? 'N' : 'M') : ''; out.push([sig(e), t, col]); });
    const im = root.querySelectorAll('img,svg').length; out.push(['pictures', im ? 'some' : 'none', '']); return out; }
  return { list, sig, words }; })();
'''
STATES = [('ship', None)] + [('ship', v) for v in ('ext', 'fleet')] + [('crew', s) for s in ('people', 'staffing', 'authority', 'council', 'credits', 'animals', 'mutations', 'automachs', 'health')] + [('manifest', None)] + [('missions', s) for s in ('map', 'missions', 'colonies', 'peoples', 'factions', 'market', 'codex', 'comms')] + [('log', s) for s in ('log', 'prod', 'chal', 'stories', 'records', 'paper', 'net', 'handbook')] + [('menu', None)]
SKIP = re.compile(r'delete|erase|start over|new game|new ship|leave the fleet|import|export|download|copy|share|fullscreen|full screen|record|microphone|play\b|watch|main menu|seek a fight|walk|enter|visit|game room|bridge|quarters|test save|reload', re.I)
def run(p, name, vp, save, deep):
    A = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']; C = shutil.which('google-chrome') or shutil.which('chromium'); b = p.chromium.launch(executable_path=C, args=A) if C else p.chromium.launch(args=A)
    pg = b.new_context(viewport=vp).new_page(); pg.add_init_script("window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 1500); window.cancelAnimationFrame = id => clearTimeout(id); let q_ = 7; Math.random = () => (q_ = (q_ * 16807) % 2147483647) / 2147483647; try { if (!localStorage.getItem('spaced-manifest-settings')) localStorage.setItem('spaced-manifest-settings', JSON.stringify({ miniOff: true, calm: true, tipsOff: true, mute: true })); } catch (e) {}")
    pg.on('dialog', lambda d: d.dismiss()); bad = []; pg.on('pageerror', lambda e: bad.append(str(e)[:160])); out = {}
    d = json.loads(gzip.decompress(open(os.path.join(HERE, 'checkpoints', save + '.json.gz'), 'rb').read()))
    def boot():   # the way a player's own save loads
        pg.goto(URL.replace('index.html?notitle', 'tests/blank.html')); pg.add_script_tag(url=URL.replace('index.html?notitle', 'js/store.js'))
        pg.evaluate("async d => { localStorage.clear(); for (const k in d.ls) localStorage.setItem(k, d.ls[k]); const k = 'spaced-manifest-settings', st = JSON.parse(localStorage.getItem(k) || '{}'); Object.assign(st, { whatsNewPopup: false, miniOff: true, calm: true, big: false, uiScale: 1 }); localStorage.setItem(k, JSON.stringify(st)); await STORE.wipe(); const s = JSON.parse(d.save); if ('lastReal' in s) s.lastReal = Date.now(); if (s.cfg && s.cfg.switches) s.cfg.switches.monsters = false; await STORE.autosave(JSON.stringify(s), d.day, d.v); }", d)
        pg.goto(URL); pg.wait_for_selector('#top', timeout=30000); pg.evaluate("() => { UI_DEBUG.tipsOff(); UI_DEBUG.paused = true; UI_DEBUG.renderAll(); }"); pg.evaluate(JS); pg.wait_for_timeout(300)
    fresh = boot
    boot(); go = "([t, s]) => { const U = UI_DEBUG; U.tab = t; if (t === 'crew') U.crewSeg = s; if (t === 'missions') U.spaceSeg = s; if (t === 'log') U.logSeg = s; if (t === 'ship') { const v = document.querySelector('[data-view]'); } U.colony = null; U.renderAll(); }"
    for t, s in STATES:
        key = f'{name}/{t}{":" + s if s else ""}'
        try:
            pg.evaluate(go, [t, s])
            if t == 'ship' and s: pg.evaluate("s => { const q = [...document.querySelectorAll('#main button')].find(b => s === 'ext' ? /exterior/i.test(b.textContent) : /^\\W*fleet/i.test(b.textContent)); if (q) q.click(); }", s)
            pg.wait_for_timeout(250); out[key] = pg.evaluate("CTL.list(document.body)")
        except Exception as e: out[key] = [['error', str(e)[:120], '']]; continue
        if not deep: continue
        n = pg.evaluate("() => { const S = new Set(), L = []; document.querySelectorAll('#main button,#wl button,#wr button,#top button').forEach(e => { if (!e.getClientRects().length || e.disabled) return; const k = CTL.sig(e) + '|' + (e.id || Object.keys(e.dataset).length > 0 ? (e.id ? '' : CTL.words(e.textContent).slice(0, 14)) : CTL.words(e.textContent)); if (/data-tab|csub|lseg|sseg/.test(CTL.sig(e)) || S.has(k)) return; S.add(k); L.push([k, CTL.words(e.getAttribute('aria-label') || e.textContent)]); }); return L; }")
        for k, w in n:
            if SKIP.search(w) or SKIP.search(k): continue
            try:
                pg.evaluate("() => { const U = UI_DEBUG; document.querySelectorAll('#sheetback').forEach(e => e.remove()); U.sheet = null; }"); pg.evaluate(go, [t, s]) if not (t == 'ship' and s) else None
                pg.evaluate("document.querySelectorAll('#main details,#wl details,#wr details').forEach(d => d.open = true)")
                hit = pg.evaluate("k => { const e = [...document.querySelectorAll('#main button,#wl button,#wr button,#top button')].find(e => e.getClientRects().length && k === CTL.sig(e) + '|' + (e.id || Object.keys(e.dataset).length > 0 ? (e.id ? '' : CTL.words(e.textContent).slice(0, 14)) : CTL.words(e.textContent))); if (!e) return false; e.click(); return true; }", k)
                if not hit: continue
                pg.wait_for_timeout(60); L = pg.evaluate("() => { const q = document.querySelector('#sheetback'); return q ? CTL.list(q) : null; }")
                if L: out[f'{key} > {k}'] = L
                else: fresh(); pg.evaluate(go, [t, s])
            except Exception as e:
                try: boot(); pg.evaluate(go, [t, s])
                except Exception: pass
        fresh()
    b.close(); print(name, len(out), 'screens,', sum(len(v) for v in out.values()), 'controls', '| page errors:', len(set(bad)), list(set(bad))[:3], flush=True); return out
def main():
    mode, path = sys.argv[1], sys.argv[2]; R = {}; deep = os.environ.get('SHALLOW') != '1'
    with sync_playwright() as p:
        for name, vp, save, d in [('wide', {'width': 1920, 'height': 1080}, 'battles', deep), ('phone', {'width': 390, 'height': 844}, 'battles', False), ('wide-colony', {'width': 1920, 'height': 1080}, 'colony', False), ('wide-fleet', {'width': 1920, 'height': 1080}, 'fleet', False)]: R.update(run(p, name, vp, save, d))
    if mode == 'save': (gzip.open(path, 'wt') if path.endswith('.gz') else open(path, 'w')).write(json.dumps(R, separators=(',', ':'))); return
    B = json.load(gzip.open(path, 'rt') if path.endswith('.gz') else open(path)); lost = 0
    if os.environ.get('OUT'): json.dump(R, open(os.environ['OUT'], 'w'))
    for k, v in B.items():
        if k not in R: print('SCREEN GONE', k); lost += 1; continue
        a, c = collections.Counter(map(tuple, v)), collections.Counter(map(tuple, R[k])); any_ = collections.Counter((x[0], x[1]) for x in R[k])
        for q, n in (a - c).items():
            tag = 'MOVED' if any_.get((q[0], q[1])) and q[2] else 'MISSING'
            if tag == 'MISSING' and any_.get((q[0], q[1]), 0) >= 1: continue   # fewer copies of the same thing: the list just changed length
            print(tag, k, q, n); lost += 1
    print('controls:', 'NOTHING LOST' if not lost else f'{lost} to look at'); sys.exit(1 if lost else 0)
main()
