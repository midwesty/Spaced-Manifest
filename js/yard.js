/* SPACED: Manifest — the craft refit rules (v0.353). A craft is a hull with a set number of slots and a weight limit; parts find their own place.
   Slots are the same cells craft have always had (stern on the left, nose on the right), so every saved craft carries on as it is. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const cl = c => C.D.ccls[c.cls], mod = id => C.D.cmod[id], store = () => (C.S.modStore = C.S.modStore || {}), size = c => cl(c).w * cl(c).h, craft = id => (C.S.fleet || []).find(q => q.id === id);
  const col = (c, i) => i % cl(c).w, allowed = (c, m, i) => { const o = mod(m) && mod(m).only; return !o || (o === 'stern' ? col(c, i) === 0 : col(c, i) === cl(c).w - 1); };
  const count = cells => { const n = {}; for (const m of cells) if (m) n[m] = (n[m] || 0) + 1; return n; }, used = c => c.cells.filter(Boolean).length, limit = c => cl(c).weight || 99;
  /* where a part goes: an empty slot in the middle for most things, the stern for engines, the nose for cockpits, moving something small aside if it must */
  function spot(c, m) {
    const N = size(c), open = [], rank = i => (col(c, i) === 0 || col(c, i) === cl(c).w - 1 ? 1 : 0); for (let i = 0; i < N; i++) if (!c.cells[i]) open.push(i); if (!open.length) return null;
    const ok = open.filter(i => allowed(c, m, i)).sort((a, b) => rank(a) - rank(b) || a - b); if (ok.length) return { i: ok[0] };
    for (let i = 0; i < N; i++) { const o = c.cells[i]; if (!o || !allowed(c, m, i) || mod(o).only === mod(m).only) continue; const to = open.find(e => allowed(c, o, e)); if (to != null) return { i, from: i, to }; } return null; }
  function fitWhy(c, m) {   // whether it can go on at all, before the price
    const M = mod(m); if (!M) return 'No such part.'; if (M.classes && !M.classes.includes(c.cls)) return 'Only fits a ' + M.classes.map(k => C.D.ccls[k].label.toLowerCase()).join(' or ') + '.';
    const n = count(c.cells)[m] || 0; if (M.max && n >= M.max) return M.max === 1 ? 'One is all it can use.' : 'It can only use ' + M.max + '.'; if (used(c) >= size(c)) return 'Every slot is full. Take something off first.';
    if (!spot(c, m)) return M.only === 'stern' ? 'No room left at the stern.' : 'No room left at the nose.'; const w = C.stats(c).mass + M.mass; if (w > limit(c)) return 'Too heavy: ' + w + ' of ' + limit(c) + '. Take something off first.'; return ''; }
  const cost = m => (store()[m] > 0 ? {} : mod(m).cost);
  function addWhy(c, m) { if (C.out(c)) return 'It is ' + C.where(c) + '. Refit it when it comes home.'; return fitWhy(c, m) || C.afford(cost(m)); }
  function put(c, m) { const s = spot(c, m), cells = c.cells.slice(); if (!s) return cells; if (s.to != null) cells[s.to] = cells[s.from]; cells[s.i] = m; return cells; }
  const without = (c, i) => c.cells.map((m, k) => (k === i ? null : m));
  function add(id, m) { const c = craft(id); if (!c) return 'No such craft.'; const w = addWhy(c, m); if (w) return w; const st = store(); if (st[m] > 0) { if (!--st[m]) delete st[m]; } else C.pay(mod(m).cost); c.cells = put(c, m); return ''; }
  function off(id, i) { const c = craft(id); if (!c) return 'No such craft.'; if (C.out(c)) return 'It is ' + C.where(c) + '. Refit it when it comes home.'; const m = c.cells[i]; if (!m) return 'Nothing there.'; store()[m] = (store()[m] || 0) + 1; c.cells = without(c, i); return ''; }
  function swapWhy(c, i, m) { if (C.out(c)) return 'It is ' + C.where(c) + '. Refit it when it comes home.'; const w = fitWhy(Object.assign({}, c, { cells: without(c, i) }), m); return w ? w.replace(' Take something off first.', '') : c.draft ? '' : C.afford(cost(m)); }
  function swap(id, i, m) { const c = craft(id); if (!c) return 'No such craft.'; const w = swapWhy(c, i, m); if (w) return w; off(id, i); return add(id, m); }
  const crowded = (c, m) => /Take something off first/.test(fitWhy(c, m));   // it would fit if something else came off
  /* what a set of parts would cost on this craft: parts it has and parts in the store are free */
  function price(cells, have) { const need = count(cells), got = count(have || []), st = store(), t = {}, take = {}; for (const m in need) { let n = need[m] - (got[m] || 0); if (n <= 0) continue; const s = Math.min(n, st[m] || 0); if (s) take[m] = s; n -= s; for (const k in mod(m).cost) t[k] = (t[k] || 0) + mod(m).cost[k] * n; } return { cost: t, take }; }
  /* ---------- saved builds, next to the ready-made ones ---------- */
  const mine = () => (C.S.craftBuilds = C.S.craftBuilds || []);
  const builds = cls => C.D.craft.templates.map(t => ({ id: t.id, name: t.label, cls: t.class, cells: t.cells, ready: true })).concat(mine()).filter(b => !cls || b.cls === cls);
  function saveBuild(c, name) { name = String(name || '').trim().slice(0, 30); if (!name) return 'Give it a name.'; const old = mine().find(b => b.name.toLowerCase() === name.toLowerCase()); if (!old && mine().length >= 12) return 'Twelve saved builds at most. Delete one first.'; const b = old || { id: 'cb' + C.S.uid++ }; Object.assign(b, { name, cls: c.cls, cells: c.cells.slice(), paint: c.paint ? Object.assign({}, c.paint) : null }); if (!old) mine().push(b); return ''; }
  function dropBuild(id) { C.S.craftBuilds = mine().filter(b => b.id !== id); return ''; }
  function useWhy(c, b) { if (!b) return 'No such build.'; if (b.cls !== c.cls) return 'That build is for a ' + C.D.ccls[b.cls].label.toLowerCase() + '.'; if (C.out(c)) return 'It is ' + C.where(c) + '.'; if (JSON.stringify(count(b.cells)) === JSON.stringify(count(c.cells))) return 'It’s built like that already.'; return C.afford(price(b.cells, c.cells).cost); }
  function useBuild(id, bid) { const c = craft(id), b = builds().find(x => x.id === bid); if (!c) return 'No such craft.'; const w = useWhy(c, b); if (w) return w; const p = price(b.cells, c.cells), st = store(), had = count(c.cells), want = count(b.cells); C.pay(p.cost); for (const m in p.take) { st[m] -= p.take[m]; if (!st[m]) delete st[m]; } for (const m in had) { const n = had[m] - (want[m] || 0); if (n > 0) st[m] = (st[m] || 0) + n; } c.cells = b.cells.slice(); if (b.paint) c.paint = Object.assign({}, b.paint); return ''; }
  /* ---------- a new craft, put together on the refit screen before any work starts ---------- */
  function draft(bid) { const b = builds().find(x => x.id === bid); return b ? { id: 'new', name: b.name, tpl: b.ready ? b.id : (C.D.craft.templates.find(t => t.class === b.cls) || {}).id, cls: b.cls, cells: b.cells.slice(), paint: b.paint || null, cond: 100, built: false, draft: true } : null; }
  const draftCost = c => { const p = price(c.cells, []), t = Object.assign({}, cl(c).hullCost); for (const k in p.cost) t[k] = (t[k] || 0) + p.cost[k]; return { cost: t, take: p.take }; };
  function startWhy(c) { const w = C.berthWhy(c.cls); if (w) return w; if (!c.cells.includes('cockpit')) return 'It needs a cockpit.'; if (!c.cells.includes('engine') && !c.cells.includes('booster')) return 'It needs an engine.'; if (C.stats(c).mass > limit(c)) return 'Too heavy to fly.'; return C.afford(draftCost(c).cost); }
  function start(d) { const w = startWhy(d); if (w) return w; const p = draftCost(d), st = store(); C.pay(p.cost); for (const m in p.take) { st[m] -= p.take[m]; if (!st[m]) delete st[m]; } C.launch({ tpl: d.tpl, cells: d.cells.slice(), paint: d.paint, name: d.named ? d.name : '' }); return ''; }
  /* ---------- paint: its own two colors, or the ship's ---------- */
  function paint(c, main, trim) { if (!main && !trim) { delete c.paint; return ''; } const P = c.paint || Object.assign({}, C.S.paint); c.paint = { main: main || P.main, trim: trim || P.trim }; return ''; }
  function colors(c) { const pm = C.D.hullParts.paint, P = c.paint || C.S.paint || {}, h = (L, id) => (L.find(x => x.id === id) || L[0]).hex; return [h(pm.main, P.main), h(pm.trim, P.trim)]; }
  const tryWhy = c => C.tryWhy(c);
  return { tryWhy, limit, size, used, spot, fitWhy, addWhy, cost, put, without, add, off, swap, swapWhy, crowded, price, builds, saveBuild, dropBuild, useWhy, useBuild, draft, draftCost, startWhy, start, paint, colors, craft, on: () => C.S.cfg.switches.refit3d !== false };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.YARDKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
