/* SPACED: Manifest — the live view shows what's happening outside (v0.342): raids, meteors, flares and the rest play in the corner view exactly as
   they do on the big outside view, it cuts to them from whatever you were watching, and goes back afterwards. A video waits meanwhile. */
/* ---------- shared with the other screen files (kept by tools/dev/split_ui.js) ---------- */
import { B, MINI, MV, PTV, UI, applySettings, miniRender, ptvPause } from '../ui.js';
export { liveCutEnd, liveCutText, liveEvent, livePill, livePillTap };
const CUTMS = 15000;
const dropViews = () => { for (const k of ['dv', 'hv']) if (MINI[k]) { try { MINI[k].dispose(); } catch (e) {} MINI[k] = null; } MINI.dockG = MINI.helmG = null; MINI.alongK = null; };
const words = e => { const K = SIM.evKind(e.kind) || {}; return ((K.icon ? K.icon + ' ' : '') + (K.label || 'Something outside')).trim(); };
const showing = () => UI.tab === 'ship' && B().view === 'ext' && !MV().full;   // the big view already has it
function liveEvent(e, spec, still) {   // an event has just begun (called with the big views)
  if (!MINI.box || UI.settings.miniOff) return; const M = MV(), text = words(e), lines = (e.lines || []).slice(); MINI.ev = { spec, still, text, lines, at: Date.now(), until: Date.now() + CUTMS };
  if (!M.open) { miniRender(); setTimeout(() => { if (MINI.ev && Date.now() >= MINI.ev.until) { MINI.ev = null; miniRender(); } }, CUTMS + 100); return; }   // tucked away stays tucked away: the pill says what it is
  if (UI.settings.miniEvents === false || showing() || UI.inRoom || UI.inBattle) { if (!still && !MINI.src) for (const v of [M.tab === 'outside' && MINI.hv, M.tab === 'inside' && MINI.dv]) if (v && v.canvas && v.canvas.isConnected) try { v.playEvent(spec); } catch (er) { console.warn('live view event:', er); } return; }
  cutTo(MINI.ev); }
function cutTo(E) { const M = MV(), old = MINI.cut && MINI.cut.live ? MINI.cut : null;
  const cut = MINI.cut = { live: true, until: E.until, text: E.text, lines: E.lines, at: E.at, back: old ? old.back : MINI.cut ? MINI.cut.back : M.tab, src: old ? old.src : MINI.src, held: old ? old.held : false };
  if (PTV.el && !PTV.paused && PTV.mode !== 'pop' && !old && cut.back === 'media') { cut.held = true; ptvPause(true); }   // the video waits, and picks up where it left off (popped out, it isn't in the way and plays on)
  if (MINI.src) { MINI.src = null; MINI.fx = null; dropViews(); } if (M.tab !== 'outside') M.tab = 'outside'; miniRender();
  if (!E.still && MINI.hv) try { MINI.hv.playEvent(E.spec); } catch (er) { console.warn('live view event:', er); }
  clearTimeout(MINI.cutTm); MINI.cutTm = setTimeout(() => { if (MINI.cut === cut) liveCutEnd(); }, Math.max(500, E.until - Date.now())); }
function liveCutEnd(stay) {   // back to what was on. stay: you picked something else yourself meanwhile
  const cut = MINI.cut; if (!cut || !cut.live) return; MINI.cut = null; MINI.ev = null; clearTimeout(MINI.cutTm); const M = MV(); if (!stay && M.tab === 'outside') M.tab = cut.back; if (cut.src && !stay) { MINI.src = cut.src; MINI.fx = null; dropViews(); }
  if (cut.held && PTV.el && PTV.paused) ptvPause(false); applySettings(); miniRender(); }
function liveCutText() { const c = MINI.cut; if (!c || !c.live) return ''; const L = [c.text].concat(c.lines || []), i = Math.min(L.length - 1, Math.floor((Date.now() - c.at) / 3200)); return L[Math.max(0, i)]; }
const livePill = () => MINI.ev && Date.now() < MINI.ev.until ? MINI.ev.text : '';
function livePillTap() {   // opened from the pill while something is on: straight to it
  const E = MINI.ev; if (!E || Date.now() >= E.until) return false; E.at = Date.now(); E.until = Date.now() + CUTMS; if (showing()) return false; cutTo(E); return true; }
