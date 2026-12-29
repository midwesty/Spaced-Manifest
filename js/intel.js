/* SPACED: Manifest — mission intel (v0.347): what we know about trouble before we go. Three levels: 0 Unknown, 1 Rough, 2 Clear. Sensors set the
   start; a scan or a scout raises it. Also works out who is really there (the same group every time you look), so what the card says is what you meet.
   js/sim.js hands this what it needs. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const X = () => C.D.intel || null, on = () => !!X() && C.S.cfg.switches.intel !== false, all = () => (C.S.intel = C.S.intel || {}), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = k => { let a = C.hash('intel:' + k) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  /* ---------- what a key stands for: d: a distress call, h: the danger coming at us, j: a bounty or defence job, c: raiders on the ground ---------- */
  function find(k) { const S = C.S, id = String(k).slice(2);
    if (k[0] === 'd') { const d = (S.distress || []).find(x => x.id === id); return d && { t: 'ships', sys: d.sys, str: d.str, fac: 'raiders', until: d.until, name: 'the raiders attacking ' + d.name }; }
    if (k[0] === 'h') { const h = S.hazard; return h && String(h.uid) === id && h.str > 0 ? { t: 'ships', sys: C.at(), coming: true, str: h.str, fac: h.kind === 'raiders' ? 'poignant' : 'raiders', until: h.at, name: h.kind === 'raiders' ? 'the raiders' : 'the raiders attacking that ship' } : null; }
    if (k[0] === 'f') { const F = S.cmdFlight; return F && F.id === id ? { t: 'ships', sys: F.sys, coming: true, str: F.str, fac: 'raiders', until: F.until, name: 'the raiders after the ' + F.name } : null; }
    if (k[0] === 'j') { const a = ((S.fj || {}).active || []).find(x => x.id === id); return a && (a.type === 'bounty' || a.type === 'defend') ? { t: 'ships', sys: a.destSys, str: X().jobStrength[clamp(a.tier || 0, 0, 2)], fac: 'raiders', until: a.until, lead: a.type === 'bounty' ? a.target : null, name: a.type === 'bounty' ? a.target || 'the target' : 'the raiders at ' + a.destName } : null; }
    if (k[0] === 'c') { const c = (S.contracts || []).find(x => String(x.id) === id); return c && X().ground[c.type] ? { t: 'ground', sys: c.sys, G: X().ground[c.type], until: c.until, name: c.label } : null; }
    return null; }
  /* the ships behind a strength number: the same list every time for the same key */
  function foes(k, o) { o = o || find(k); if (!o || o.t !== 'ships') return []; const F = C.D.battle.factions.find(f => f.id === o.fac) || C.D.battle.factions[0], P = X().points, r = rnd(k), out = []; let left = o.str;
    const lv0 = Math.min(...F.classes.map(c => P[c] || 9));
    while (out.length < X().maxShips && (out.length < 1 || left >= lv0 * 0.6)) { const L = F.classes.filter(c => (P[c] || 9) <= left * 1.25), pool = L.length ? L : [F.classes.slice().sort((a, b) => (P[a] || 9) - (P[b] || 9))[0]], big = out.length === X().maxShips - 1, cls = big ? pool.slice().sort((a, b) => P[b] - P[a])[0] : pool[Math.floor(r() * pool.length)], p = P[cls] || 9;
      out.push({ cls, cond: Math.round(clamp(left / p, 0.55, 1) * (0.8 + r() * 0.2) * 100) }); left -= p; }
    return out; }
  function squad(k, o) { const r = rnd(k), G = o.G, n = G.n[0] + Math.floor(r() * (G.n[1] - G.n[0] + 1)), q = Math.floor(r() * 3); return { n, cond: q, odds: X().groundOdds[q] }; }
  /* ---------- how much we know ---------- */
  function base(o) { const R = X().levels, near = o.coming || o.sys === C.at(), s = C.sensors(); if (!near && !C.inRange(o.sys)) return 0; const v = s - (near ? 0 : R.far); return v >= R.clear ? 2 : v >= R.rough ? 1 : 0; }
  function level(k, o) { o = o || find(k); if (!o) return 0; const q = all()[k]; return clamp(Math.max(base(o), q ? q.lv : 0), 0, 2); }
  const LV = [['unknown', '○', 'Unknown'], ['rough', '◐', 'Rough'], ['clear', '●', 'Clear']];
  const condW = c => (c >= 85 ? 'in good shape' : c >= 65 ? 'a little worn' : 'badly worn');
  function read(k) {   // everything a card needs, in words
    if (!on()) return null; const o = find(k); if (!o) return null; const lv = level(k, o), CL = id => (C.D.battle.classes.find(c => c.id === id) || {}).label || id, out = { k, lv, id: LV[lv][0], mark: LV[lv][1], word: LV[lv][2], name: o.name, sys: o.sys, lines: [] };
    if (o.t === 'ships') { const F = foes(k, o), n = F.length, av = F.reduce((a, f) => a + f.cond, 0) / Math.max(1, n), cnt = {}; for (const f of F) cnt[f.cls] = (cnt[f.cls] || 0) + 1; const fl = (C.D.battle.factions.find(f => f.id === o.fac) || {}).label || 'Raiders';
      out.lines = [['Who', lv >= 1 ? fl + (o.lead ? ', led by ' + o.lead : '') : 'Can’t tell yet'], ['How many', lv === 2 ? n + ' ship' + (n > 1 ? 's' : '') + ': ' + Object.entries(cnt).map(([c, m]) => m + ' ' + CL(c).toLowerCase() + (m > 1 ? 's' : '')).join(', ') : lv === 1 ? (n <= 2 ? 'One or two ships' : n <= 4 ? 'Three or four ships' : 'Five ships or more') : 'Can’t tell yet'], ['Condition', lv === 2 ? condW(av).replace(/^./, c => c.toUpperCase()) + ' (hulls about ' + Math.round(av) + '%)' : lv === 1 ? 'Can’t tell yet' : 'Can’t tell yet']]; if (lv === 2) out.str = Math.round(o.str); }
    else { const q = squad(k, o), G = o.G; out.lines = [['Who', lv >= 1 ? G.who : 'Can’t tell yet'], ['How many', lv === 2 ? 'About ' + q.n + ' people' : lv === 1 ? (q.n <= 6 ? 'A handful of people' : 'A dozen or so people') : 'Can’t tell yet'], ['Condition', lv === 2 ? ['Tired and short of food', 'Rested and ready', 'Well armed and dug in'][q.cond] : 'Can’t tell yet']]; }
    const q = all()[k] || {}; out.busy = q.scan && C.S.t < q.scan ? q.scan : 0; out.scout = (C.S.sorties || []).find(s => s.kind === 'scout' && s.target === 'i:' + k) || null; out.bonus = bonus(k);
    if (lv < 2 && !out.busy) { const w = scanWhy(k); if (w !== 'There isn’t time.' || !o.coming) out.scanWhy = w; } if (lv < 2 && !out.scout && !(o.coming)) out.scoutWhy = scoutPlan(k).why; return out; }
  const bonus = k => { const q = all()[k]; return on() && q && q.did ? X().bonus[clamp(q.lv, 0, 2)] : 0; };   // looking first pays: a few points on the odds
  /* ---------- a sensor sweep ---------- */
  const scanMins = () => Math.round(clamp(X().scan.hours[1] - C.sensors() * X().scan.perSensor, X().scan.hours[0], X().scan.hours[1]) * 60);
  function scanning() { const I = all(); for (const k in I) if (I[k].scan && C.S.t < I[k].scan) return k; return null; }
  function scanWhy(k) { const o = find(k); if (!on() || !o) return 'That has ended.'; if (level(k, o) >= 2) return 'We already know all we can from here.'; if (C.sensors() <= 0) return 'We have no working sensors.'; const b = scanning(); if (b) return b === k ? 'The sweep is already running.' : 'The sensors are busy with another sweep.'; if (!o.coming && o.sys !== C.at() && !C.inRange(o.sys)) return 'Out of sensor range.'; if (C.S.t + scanMins() >= o.until) return 'There isn’t time.'; return ''; }
  function scan(k) { const w = scanWhy(k); if (w) return w; const q = all()[k] = all()[k] || { lv: level(k) }; q.scan = C.S.t + scanMins(); C.log('🛰 Sweeping ' + find(k).name + ': about ' + C.span(scanMins()) + '.', 'info'); return ''; }
  /* ---------- a scout: one craft and one pilot go and look ---------- */
  function scoutPlan(k) { const o = find(k); if (!on() || !o) return { why: 'That has ended.' }; if (o.coming) return { why: 'They’re coming to us.' }; if (C.station()) return { why: 'Scouts fly from a ship.' }; const L = C.scoutCraft(o.sys); if (!L.length) return { why: o.sys === C.at() ? 'No craft ready.' : 'No ready craft can jump there.' }; const c = L[0], pi = C.pilot(); if (!pi) return { why: 'Nobody free to fly.' }; if (C.fuel() < c.fuel) return { why: 'Not enough fuel: ' + c.fuel + ' needed.' }; if (C.S.t + c.hours * 60 >= o.until) return { why: 'A scout wouldn’t be back in time.' }; return { why: '', craft: c, pilot: pi, sys: o.sys }; }
  function scout(k) { const p = scoutPlan(k); if (p.why) return p.why; C.sendScout(k, p); C.log('🚀 The ' + p.craft.name + ' went ahead to look at ' + find(k).name + ', ' + p.pilot.name + ' flying: there in about ' + C.span(Math.round(p.craft.hours * 60)) + '.', 'info'); return ''; }
  function scouted(target) { const k = String(target).slice(2), o = find(k); if (!o) { C.log('The scout got there and found nobody: it’s over.', 'info'); return; } all()[k] = { lv: 2, did: true }; C.log('🚀 Our scout reported in on ' + o.name + '. We know what’s there now.', 'good'); }
  function step() {   // every time the clock moves
    if (!on()) return; const I = C.S.intel; if (!I) return; for (const k in I) { const o = find(k), q = I[k]; if (!o) { delete I[k]; continue; } if (q.scan && C.S.t >= q.scan) { delete q.scan; q.lv = clamp(level(k, o) + 1, 1, 2); q.did = true; C.log('🛰 Sweep done: we have a ' + (q.lv === 2 ? 'clear' : 'rough') + ' picture of ' + o.name + '.', 'good'); } } }
  /* everything worth knowing about in one system: for the star map */
  function inSystem(sys) { if (!on()) return []; const S = C.S, L = []; for (const d of S.distress || []) if (d.sys === sys && S.t < d.until) L.push('d:' + d.id); for (const a of (S.fj || {}).active || []) if (a.destSys === sys && (a.type === 'bounty' || a.type === 'defend')) L.push('j:' + a.id); for (const c of S.contracts || []) if (c.sys === sys && S.t < c.until && X().ground[c.type]) L.push('c:' + c.id); return L; }
  /* worlds, creatures and peoples use what scans already found */
  function place(lv, lines) { lv = clamp(lv, 0, 2); return { lv, id: LV[lv][0], mark: LV[lv][1], word: LV[lv][2], lines }; }
  return { on, find, foes, squad, level, read, bonus, scan, scanWhy, scanMins, scout, scoutPlan, scouted, step, inSystem, place, LV };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.INTELKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
