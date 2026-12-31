/* SPACED: Manifest — supplies out of a station, seed ship or headquarters ship (v0.313): carried by a real craft (the station's, one of
   ours based there, or one from our ship) or by a hired courier. Relays count both ways. The flight lives in our own save; the station
   only lends the craft. js/sim.js hands this what it needs. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const DAY = 1440, X = () => (C.D.fl || {}).supply, on = () => !!X(), list = () => (C.S.supply = C.S.supply || []), r1 = v => Math.round(v * 100) / 100, craftOf = id => C.S.fleet.find(q => q.id === id);
  const span = days => (days >= 1.5 ? 'about ' + Math.round(days) + ' days' : 'about ' + Math.max(1, Math.round(days * 24)) + ' hours');
  /* one hop between two systems, for a craft. Same system: a few hours. Anywhere else: a jump drive, by relay when there's one at the far end */
  function leg(c, a, b) { if (!a || !b) return null; if (a === b) return { days: X().inSystemHours / 24, fuel: 1, here: true }; if (!C.stats(c).jump) return null; return C.runLeg(c, a, b); }
  function courier(a, b) { const A = C.sys(a), B = C.sys(b); if (!A || !B || (C.cross && C.cross(A, B))) return null; const ly = a === b ? 0 : C.ly(A, B), hop = a !== b && C.relayHop(A, B), days = a === b ? X().inSystemHours / 24 : hop ? C.hopDays(A, B) : Math.max(0.5, ly * X().courier.daysPerLy); return { ly, relay: hop, days: r1(days), price: Math.round(X().courier.base + X().courier.perLy * ly) }; }
  const destSys = to => (to === 'ship' ? C.galeSys() : (C.colony(String(to).slice(4)) || {}).sys || null), destName = to => (to === 'ship' ? 'our ship' : (C.colony(String(to).slice(4)) || {}).name || 'a settlement');
  const size = g => (g.kind === 'animals' ? g.n * (g.size || 1) * C.perSize() : g.n), load = gs => (gs || []).reduce((a, g) => a + size(g), 0);
  const able = c => { const v = C.stats(c); return c.built && v.cockpit && v.cargo > 0 && (c.cond == null ? 100 : c.cond) >= 30; };
  function pilots() { return C.working().filter(p => !p.isCaptain && !p.injured && !C.inBrig(p) && !p.noAway && C.ageOf(p) >= 18 && !C.edge(p)).sort((a, b) => C.skill(b, 'piloting') - C.skill(a, 'piloting')); }

  /* ---------- who could carry it ---------- */
  function plan(o) {   // o: { st: {id, name, sys}, to, who, craft (the craft itself) }
    const a = o.st.sys, b = destSys(o.to); if (!a || !b) return null; if (o.who === 'courier') { const q = courier(a, b); return q && { days: q.days, back: 0, fuel: 0, price: q.price, cap: Infinity, relay: q.relay }; }
    const c = o.craft; if (!c) return null; const home = o.who === 'ours' ? C.galeSys() : a, out = leg(c, a, b), back = o.who === 'ours' && o.to === 'ship' ? { days: 0, fuel: 0 } : leg(c, b, home), fetch = o.who === 'ours' ? leg(c, home, a) : null; if (!out || !back || (o.who === 'ours' && !fetch)) return null;
    return { days: r1(out.days + (fetch ? fetch.days : 0)), fetch: fetch ? fetch.days : 0, outDays: out.days, back: r1(back.days), fuel: out.fuel + back.fuel + (fetch ? fetch.fuel : 0), price: 0, cap: C.stats(c).cargo, relay: out.relay === true }; }
  function options(st, to, fleet) {   // fleet: the station's own craft, as far as we know them
    const out = [], add = (who, c) => { const p = plan({ st, to, who, craft: c }); if (p) out.push(Object.assign({ who, id: c ? c.id : null, craft: c || null, name: c ? c.name : 'A hired courier', key: who + ':' + (c ? c.id : '') }, p)); };
    if (!st.moving) for (const c of fleet || []) if (c.status === 'docked' && able(c)) add('station', c);
    for (const c of C.S.fleet) { if (C.basedOk(c) && String(c.base) === 'st:' + st.id && able(c)) add('based', c); else if (!st.moving && C.ready(c) === '' && able(c)) add('ours', c); }
    out.sort((x, y) => x.days - y.days || y.cap - x.cap); add('courier', null); return out; }

  /* ---------- sending ---------- */
  function why(o) {   // everything we can check from our side
    if (!on()) return 'Not available.'; if (!(o.gs || []).length) return 'Pick something to send.'; for (const g of o.gs) { const w = C.shape(g); if (w) return w; if (o.to !== 'ship' && g.kind !== 'res') return 'Settlements only take supplies this way.'; }
    if (o.to !== 'ship' && !C.colony(String(o.to).slice(4))) return 'Pick where it goes.'; const c = o.craft; if (o.who === 'ours') { const mine = craftOf(o.craftId), w = mine ? C.ready(mine) : 'Pick a craft.'; if (w) return w; } if (o.who === 'based') { const mine = craftOf(o.craftId); if (!mine || !C.basedOk(mine)) return 'That craft isn’t free.'; }
    const p = plan(o); if (!p) return o.who === 'courier' ? 'No route there.' : 'The ' + (c ? c.name : 'craft') + ' has no jump drive, or there’s no route.'; if (load(o.gs) > p.cap) return 'Too much for the ' + c.name + ': ' + load(o.gs) + ' of ' + p.cap + '.';
    if (o.who === 'courier' && C.treasury() < p.price) return 'The courier costs ' + p.price + ' credits. We have ' + Math.floor(C.treasury()) + '.';
    if (o.who === 'ours') { const cr = crewOf(o); if (cr.length < C.minCrew()) return 'Someone has to fly it, and nobody’s free.'; if (cr.length > C.stats(c).seats) return 'No seats for that crew.'; if (C.S.res.fuel < p.fuel) return 'Not enough fuel aboard our ship: ' + p.fuel + ' needed.'; } return ''; }
  const crewOf = o => ((o.crew || []).length ? o.crew.map(id => C.S.people[id]).filter(p => p && p.state === 'active' && !p.isCaptain && C.ageOf(p) >= 18) : pilots().slice(0, C.minCrew()));
  function send(o) {   // the station has already handed the goods (and its craft, or fuel for ours based there) over
    const w = why(o); if (w) return w; const S = C.S, p = plan(o), b = destSys(o.to), c = o.who === 'ours' || o.who === 'based' ? craftOf(o.craftId) : null, r = { id: 'sp' + S.uid++, who: o.who, st: o.st.id, stName: o.st.name, a: o.st.sys, b, to: o.to, gs: JSON.parse(JSON.stringify(o.gs)), craft: c ? c.id : null, cname: o.who === 'courier' ? 'the courier' : 'the ' + o.craft.name, crew: [], at: S.t };
    if (o.who === 'station') r.pack = { id: 0, name: o.craft.name, cls: o.craft.cls, cells: o.craft.cells.slice(), cond: o.craft.cond };
    if (o.who === 'courier') C.payCourier(p.price); if (o.who === 'ours') { S.res.fuel -= p.fuel; r.crew = crewOf(o).map(q => q.id); for (const id of r.crew) { const q = S.people[id]; q.state = 'mission'; q.prevDuty = q.duty; q.duty = null; q.onRun = true; } } if (c) { if (o.who === 'based') c.wasBased = c.base; c.status = 'supply'; }
    if (o.who === 'ours') { r.leg = 'fetch'; r.end = S.t + Math.round(p.fetch * DAY); } else { r.leg = 'out'; r.end = S.t + Math.round((p.outDays || p.days) * DAY); } r.from = o.who === 'ours' ? C.galeSys() : r.a; list().push(r);
    C.log('📦 ' + cap(r.cname) + (o.who === 'ours' ? ' is off to ' + o.st.name + ' to fetch ' : ' left ' + o.st.name + ' with ') + what(r) + ' for ' + destName(o.to) + ': ' + span(p.days) + (p.price ? ', for ' + p.price + ' credits' : '') + '.', 'info'); return ''; }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1), what = r => r.gs.map(g => C.text(g)).join(', ') || 'nothing (it was all taken)';

  /* ---------- the station's side ---------- */
  const hasOf = g => (g.kind === 'res' ? C.S.res[g.res] || 0 : (C.S.herds || []).filter(h => h.src === (g.hsrc || 'earth') && h.sp === g.sp).reduce((a, h) => a + h.count, 0));
  function lend(o) {   // on the station: hand over the goods, and its craft if it's flying them
    const need = {}; for (const g of o.gs) { const k = g.kind + ':' + (g.res || g.sp); need[k] = (need[k] || 0) + g.n; if (hasOf(g) < need[k]) return 'The station only has ' + Math.floor(hasOf(g)) + ' ' + C.text(Object.assign({}, g, { n: 1 })).replace(/^1 /, '') + '.'; }
    const fuelGoods = need['res:fuel'] || 0; if (o.fuel && (C.S.res.fuel || 0) < o.fuel + fuelGoods) return 'The station is short of fuel for the trip: ' + o.fuel + ' needed.'; let c = null; if (o.craftId != null) { c = craftOf(o.craftId); if (!c || c.status !== 'docked' || !able(c)) return 'That craft isn’t free any more.'; }
    for (const g of o.gs) C.take(g); if (o.fuel) C.S.res.fuel -= o.fuel; if (c) { c.status = 'supply'; c.supBack = C.S.t + Math.round(o.away * DAY); } C.note('sent ' + o.gs.map(g => C.text(g)).join(', ') + ' to ' + o.toName, o.by); return ''; }
  function unlend(o) { for (const g of o.gs) C.give(g); if (o.fuel) C.S.res.fuel += o.fuel; const c = o.craftId != null && craftOf(o.craftId); if (c) { c.status = 'docked'; delete c.supBack; } }

  /* ---------- on the way ---------- */
  function finish(r) { const c = r.craft != null && craftOf(r.craft); if (c) { if (r.who === 'based') { c.status = 'based'; c.base = c.wasBased || c.base; c.baseAt = C.S.t; delete c.wasBased; } else c.status = 'docked'; } for (const id of r.crew) { const p = C.S.people[id]; if (p && p.state === 'mission') { p.state = 'active'; p.duty = p.prevDuty || null; delete p.prevDuty; delete p.onRun; C.xp(p, 'piloting', 3); } } C.S.supply = list().filter(x => x !== r); if (c) C.log('📦 ' + cap(r.cname) + ' is back' + (r.who === 'based' ? ' at ' + r.stName : ' aboard') + '.', 'info'); }
  function step() {
    const S = C.S; for (const c of S.fleet || []) if (c.status === 'supply' && c.supBack != null && S.t >= c.supBack) { c.status = 'docked'; delete c.supBack; C.log('📦 The ' + c.name + ' is back from its supply trip.', 'info'); }
    if (!S.supply || !S.supply.length) return; const gale = () => (S.map.trip ? null : S.map.here), later = r => { r.end = Math.max(S.t + 60, (S.map.trip.end || S.t) + 60); };
    for (const r of S.supply.slice()) { if (S.t < r.end) continue; const c = r.craft != null ? craftOf(r.craft) : r.pack || null; if (r.craft != null && !c) { S.supply = list().filter(x => x !== r); for (const g of r.gs) S.drops = (S.drops || []).concat({ ship: true, g, at: S.t, from: r.stName }); continue; }
      if (r.leg === 'fetch') { r.b = destSys(r.to) || C.galeSys(); const l = leg(c, r.a, r.b) || { days: 1 }; r.leg = 'out'; r.from = r.a; r.at = S.t; r.end = S.t + Math.round(l.days * DAY); C.log('📦 ' + cap(r.cname) + ' loaded up at ' + r.stName + ' and is on its way.', 'info'); continue; }
      if (r.leg === 'out') {
        if (r.to !== 'ship' && !destSys(r.to)) { r.to = 'ship'; C.log('📦 The settlement those supplies were for is gone. ' + cap(r.cname) + ' is bringing them to us.', 'warn'); }
        if (r.to === 'ship' && !gale()) { later(r); continue; }   // it meets us when we arrive
        const now = destSys(r.to); if (now !== r.b) { const l = c ? leg(c, r.b, now) : courier(r.b, now); r.from = r.b; r.b = now; r.at = S.t; r.end = S.t + Math.round((l ? l.days : 1) * DAY); C.log('📦 We’d moved on, so ' + r.cname + ' is following us.', 'info'); continue; }   // we weren't where it was headed
        if (c && !r.raid) { r.raid = 1; const hold = {}; for (const g of r.gs) if (g.kind === 'res') hold[g.res] = (hold[g.res] || 0) + g.n; const h0 = Object.assign({}, hold); C.attack({ craft: c, escorts: [], hold, people: r.crew.length, crew: r.crew, from: r.from, at: r.b, noLoss: true }); for (const k in h0) { let lost = h0[k] - hold[k]; for (const g of r.gs) if (lost > 0 && g.kind === 'res' && g.res === k) { const t = Math.min(lost, g.n); g.n -= t; lost -= t; } } r.gs = r.gs.filter(g => g.n > 0); }
        deliver(r); if (!c || r.who === 'station') { S.supply = list().filter(x => x !== r); continue; } const l = leg(c, r.b, r.who === 'ours' ? C.galeSys() : r.a); r.leg = 'home'; r.from = r.b; r.b = r.who === 'ours' ? C.galeSys() : r.a; r.at = S.t; r.end = S.t + (r.who === 'ours' && r.to === 'ship' ? 0 : Math.round((l ? l.days : 1) * DAY)); r.gs = []; if (r.end <= S.t) finish(r); continue; }
      if (r.leg === 'home') { if (r.who === 'ours') { if (!gale()) { later(r); continue; } if (gale() !== r.b) { const l = leg(c, r.b, gale()); r.from = r.b; r.b = gale(); r.at = S.t; r.end = S.t + Math.round((l ? l.days : 1) * DAY); continue; } } finish(r); } } }
  function deliver(r) {
    const S = C.S; if (!r.gs.length) { C.log('📦 ' + cap(r.cname) + ' got here from ' + r.stName + ' with an empty hold: raiders took it all.', 'bad'); return; }
    if (r.to === 'ship') { S.drops = (S.drops || []).concat(r.gs.map(g => ({ ship: true, g, at: S.t, from: r.stName }))); C.drops(); return; }
    const col = C.colony(String(r.to).slice(4)); for (const g of r.gs) col.res[g.res] = (col.res[g.res] || 0) + g.n; C.clog(col, 'Supplies arrived from ' + r.stName + ': ' + what(r) + '.'); C.log('📦 ' + col.name + ' received ' + what(r) + ' from ' + r.stName + '.', 'good'); }
  const flights = () => (C.S.supply || []).map(r => ({ id: r.id, name: r.cname, craft: r.craft, who: r.who, what: what(r), leg: r.leg, a: r.from, b: r.leg === 'fetch' ? r.a : r.b, at: r.at, end: r.end, k: Math.max(0, Math.min(1, (C.S.t - r.at) / Math.max(1, r.end - r.at))), text: r.leg === 'fetch' ? 'fetching supplies from ' + r.stName : r.leg === 'out' ? 'supplies from ' + r.stName + ' to ' + destName(r.to) : 'heading back' }));
  return { X, on, plan, options, why, send, lend, unlend, step, flights, load, courier, pilots, crewOf, destSys, destName, span, size };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.SUPKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
