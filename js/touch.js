/* SPACED: Manifest — taps come first (v0.329). Knows when a finger is on the screen, so nothing swaps the button under it, heavy work waits its turn,
   and a tap whose button was redrawn mid-press still lands. Nothing here changes what the game draws.
   TOUCH.held()          a finger is down, or its click hasn't arrived yet
   TOUCH.free(key, fn)   run fn now, or as soon as the finger is up (the newest fn per key wins)
   TOUCH.idle(fn, ms)    run fn once nobody has touched the screen for a moment and the browser has a gap */
(function (root) {
'use strict';
const D = root.document, SEL = 'button,a[href],summary,label,select,input,textarea,[role="button"],[role="tab"],[role="radio"]', now = () => performance.now();
let down = 0, until = 0, last = -1e9, start = null, mine = null, timer = 0; const WAIT = new Map();
const held = () => (down && now() - down < 2500) || now() < until, quiet = ms => !held() && now() - last > ms;
function flush() { clearTimeout(timer); if (!WAIT.size) return; if (held()) { timer = setTimeout(flush, 40); return; } const L = [...WAIT.values()]; WAIT.clear(); for (const f of L) try { f(); } catch (e) { console.warn('after a tap:', e); } }
function free(key, fn) { if (!held()) return fn(); WAIT.set(key, fn); clearTimeout(timer); timer = setTimeout(flush, 40); }
function idle(fn, ms) { ms = ms || 300; const go = () => { if (!quiet(ms)) return setTimeout(go, 90); if (root.requestIdleCallback) root.requestIdleCallback(() => (held() ? go() : fn()), { timeout: 400 }); else fn(); }; setTimeout(go, 24); }
/* the same control, even if the screen was drawn again: same kind, same id, same data, same words */
const sign = e => e ? [e.tagName, e.id, JSON.stringify(e.dataset), e.id || Object.keys(e.dataset).length ? '' : (e.textContent || '').trim().slice(0, 60)].join('|') : '';
const ctl = e => (e && e.closest ? e.closest(SEL) : null);
if (D && D.addEventListener) {
  const o = { capture: true, passive: true };
  const lift = tapped => { down = 0; last = now(); until = last + (tapped ? 90 : 0); if (WAIT.size) { clearTimeout(timer); timer = setTimeout(flush, 95); } };
  D.addEventListener('pointerdown', () => { down = last = now(); }, o);
  D.addEventListener('pointerup', () => lift(true), o); D.addEventListener('pointercancel', () => lift(false), o);
  D.addEventListener('scroll', () => { last = now(); }, o);
  D.addEventListener('touchstart', e => { const t = e.touches; if (t.length !== 1) { start = null; return; } const c = ctl(e.target); start = c ? { c, el: e.target, s: sign(c), x: t[0].clientX, y: t[0].clientY, at: now(), hit: false } : null; const el = e.target; ended = false; el.addEventListener('touchend', end, { once: true, passive: true }); }, o);   // on the button itself: once it's been redrawn, the page never hears the finger lift
  D.addEventListener('touchmove', e => { const t = e.touches[0]; if (start && t && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 12) start = null; }, o);
  D.addEventListener('touchcancel', () => { start = null; }, o);
  let ended = false, watch = null;
  function end(e) { if (ended) return; ended = true; lift(true); const q = start, t = e && e.changedTouches && e.changedTouches[0]; start = null; if (!q || (t && Math.hypot(t.clientX - q.x, t.clientY - q.y) > 12) || now() - q.at > 900 || (q.c.isConnected && q.el.isConnected)) return; watch = q;
    setTimeout(() => { if (watch === q) watch = null; if (q.hit) return; const n = ctl(D.elementFromPoint(q.x, q.y)); if (!n || n.disabled || sign(n) !== q.s) return; mine = { s: q.s, at: now() }; n.click(); }, 130); }
  D.addEventListener('touchend', end, o);
  D.addEventListener('click', e => { until = 0; if (!e.isTrusted) return; if (watch) watch.hit = true; if (mine && now() - mine.at < 450 && sign(ctl(e.target)) === mine.s) { e.preventDefault(); e.stopImmediatePropagation(); } mine = null; }, true);   // never twice
}
root.TOUCH = { held, quiet, free, idle };
})(typeof window !== 'undefined' ? window : globalThis);
