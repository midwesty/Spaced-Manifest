/* SPACED: Manifest — the barrier and the Shallows (v0.377): five systems past the edge of each cluster, crossing to them, and what's out there. Words and numbers: data/shallows.json.
   The far systems live in S.map.outer, apart from S.map.systems, so nothing that already existed can move or change because of them. js/sim.js hands this what it needs. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const K = () => C.D.shallows || null, on = () => !!K() && C.S.cfg.switches.rift !== false && C.S.cfg.switches.riftSigns !== false, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), fill = (t, o) => String(t).replace(/\{(\w+)\}/g, (m, k) => (o && o[k] != null ? o[k] : m));
  const st = () => (C.S.shal = C.S.shal || { mats: {}, stock: {}, met: {}, crossed: 0 }), peek = () => C.S.shal || { mats: {}, stock: {}, met: {}, crossed: 0 }, say = (k, o, tone) => { const t = K().words[k]; if (t) C.log(fill(t, o), tone || 'info'); }, add = (k, n) => { const m = st().mats; m[k] = Math.max(0, (m[k] || 0) + n); };
  const outer = () => (C.S.map && C.S.map.outer) || [], sideOf = y => (y && y.outer ? 1 : 0), same = (a, b) => (a.br || '') === (b.br || '');
  /* ---------- making them: the galaxy's number, on dice of their own ---------- */
  function gen(seed, systems) {
    const O = K().gen, G = C.D.cluster; let s = ((seed >>> 0) ^ 0x7a3c19e5) >>> 0; const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const pick = w => { let x = r() * Object.values(w).reduce((a, b) => a + b, 0); for (const k in w) { x -= w[k]; if (x <= 0) return k; } return Object.keys(w)[0]; }, h = systems.find(q => q.id === G.home.id) || systems[0], cx = systems.reduce((a, q) => a + q.x, 0) / systems.length, cy = systems.reduce((a, q) => a + q.y, 0) / systems.length;
    const a0 = Math.atan2(h.y - cy, h.x - cx) + (r() - 0.5) * 0.3, kinds = O.places.slice(), out = [], names = O.names.slice(); for (let i = kinds.length - 1; i > 1; i--) { const j = 1 + Math.floor(r() * i); const q = kinds[i]; kinds[i] = kinds[j]; kinds[j] = q; }   // the first is always the one nearest Landfall
    for (let i = 0; i < kinds.length; i++) { const a = a0 + i * Math.PI * 2 / kinds.length + (i ? (r() - 0.5) * 0.45 : 0); let far = 0; for (const q of systems) { const d = Math.hypot(q.x - cx, q.y - cy), c = Math.cos(a - Math.atan2(q.y - cy, q.x - cx)); if (c > 0) far = Math.max(far, d * Math.pow(c, 1.6)); }
      const d = far + O.past[0] + r() * (O.past[1] - O.past[0]), P = K().places[kinds[i]], id = 'out' + (i + 1), nm = names.splice(Math.floor(r() * names.length), 1)[0], n = P.worlds != null ? P.worlds : 2 + Math.floor(r() * 2), planets = [];
      for (let k = 0; k < n; k++) { const b = k === 0 && P.biome ? P.biome : pick(O.biomes), T = G.biomeTraits[b] || {}; planets.push({ id: id + '_' + k, name: nm + ' ' + ['I', 'II', 'III', 'IV'][k], biome: b, size: ['small', 'medium', 'large'][Math.floor(r() * 3)], scan: 0, note: '', outer: 1, gravity: T.gravity || ['low', 'normal', 'high'][Math.floor(r() * 3)], atmosphere: T.atmosphere || 'thin' }); }
      out.push({ id, name: nm, star: P.star || pick(O.stars), x: Math.round((cx + Math.cos(a) * d) * 10) / 10, y: Math.round((cy + Math.sin(a) * d) * 10) / 10, known: 0, outer: 1, place: kinds[i], planets }); }
    return out; }
  function ensure() {   // ours, and each friend's: added once, the same every time
    const M = C.S.map; if (!M || !K() || !M.systems || !M.systems.length) return; M.outer = M.outer || []; const homeId = C.D.cluster.home.id;
    if (!M.outer.some(q => !q.br)) M.outer.push(...gen(C.S.seed, M.systems.filter(q => !q.br)));
    for (const q of M.systems) if (q.br && !M.outer.some(o => o.br === q.br)) { const L = M.systems.filter(x => x.br === q.br || x.id === homeId), seed = C.seedOf(q); M.outer.push(...gen(seed, L).map(o => Object.assign(o, { id: q.br + '_' + o.id, lid: o.id, br: q.br, brName: q.brName, planets: o.planets.map(p => Object.assign(p, { id: q.br + '_' + p.id, lid: p.id, seed })) }))); } }
  /* ---------- the barrier ---------- */
  const seen = () => on() && C.awake();   // once the Rift is awake, CAM can tell there are stars out there
  function between(a, b) { if (!a || !b) return 0; return same(a, b) || !sideOf(a) && !sideOf(b) ? Math.abs(sideOf(a) - sideOf(b)) : sideOf(a) + sideOf(b); }   // how many barriers lie between two systems
  function crossWhy(a, b) { if (!between(a, b)) return ''; const V = C.vessel(); if (V === 'station') return K().words.noStation; if (V !== 'ship') return K().words.noVessel; if (!on() || !C.mark()) return K().words.noDrive; return C.driveOk() ? '' : K().words.brokenDrive; }
  const hopExtra = (a, b) => between(a, b) * K().cross.hopHours;
  function began(trip, a, b, relay) {   // a flight across: remember which side we're on, and where the barrier is
    if (relay || !between(a, b)) return; const out = sideOf(b) > sideOf(a), ly = Math.max(1, trip.ly || C.ly(a, b)), k = clamp(out ? 1 - K().cross.inside / ly : K().cross.inside / ly, 0.12, 0.88); trip.cross = { k, side: sideOf(a), out, done: false }; }
  const sideNow = trip => (trip.cross ? (trip.cross.done ? 1 - trip.cross.side : trip.cross.side) : null);
  const waiting = () => { const t = C.S.map && C.S.map.trip; return t && t.cross && t.held === 'cross' ? t.cross : null; };
  function odds(read) { const Q = K().cross, p = C.pilot(), c = Q.base * (read ? Q.readMul : 1) - (p ? p.skill * Q.perPilot : 0) - Math.min(Q.maxSensors, C.sensors() * Q.perSensor) - Math.max(0, C.mark() - 1) * Q.perMark; return Math.round(100 * clamp(c, Q.min, 0.9)); }
  function go(read) {   // push through, or read the currents first
    const w = waiting(); if (!w || w.ev || w.read) return 'Not now.'; const p = C.pilot(); if (read) { w.read = C.S.t + K().cross.readHours * 60; w.odds = odds(true); say('reading', { hours: K().cross.readHours, name: p ? p.name : 'CAM' }); return ''; } through(odds(false)); return ''; }
  function through(pct) {
    const w = waiting(), t = C.S.map.trip, s = st(), first = !s.crossed; delete w.read; s.crossed++; const p = C.pilot(); if (p) C.xp(p.id, 'piloting', 4); if (first) { C.feel('Crossed the barrier', 6); C.milestone(); }
    if (first || C.rand() * 100 >= pct) { say(first ? 'firstThrough' : w.out ? 'throughOut' : 'throughIn', {}, 'good'); release(); return; }
    const L = K().cross.events, tot = L.reduce((a, e) => a + e.w, 0); let x = C.rand() * tot, e = L[0]; for (const q of L) { x -= q.w; if (x <= 0) { e = q; break; } } w.ev = e.id; C.log('🌊 ' + e.say, 'alert'); void t; }
  function release() { const t = C.S.map.trip, w = t.cross; w.done = true; delete w.ev; t.held = null; }
  const event = () => { const w = waiting(); return w && w.ev ? K().cross.events.find(e => e.id === w.ev) : null; };
  function choiceWhy(id) { const e = event(), c = e && e.choices.find(q => q.id === id); if (!c) return 'Not now.'; if (c.needs === 'lab' && !C.labRoom()) return 'Needs a xenobiology lab with room in it.'; return ''; }
  function choose(id) {
    const why = choiceWhy(id); if (why) return why; const e = event(), c = e.choices.find(q => q.id === id), t = C.S.map.trip, d = c.does || {}, o = {}, range = v => Math.round(v[0] + C.rand() * (v[1] - v[0]));
    if (d.hours) { const h = Array.isArray(d.hours) ? range(d.hours) : d.hours; t.end += h * 60; o.hours = h; } if (d.sooner) { const h = Math.min(range(d.sooner), Math.max(0, Math.floor((t.end - C.S.t) / 60) - 1)); t.end -= h * 60; o.hours = h; }
    if (d.wear) { o.rooms = C.wear(d.rooms || 2, range(d.wear)); } if (d.res) for (const k in d.res) { const n = range(d.res[k]); C.gain(k, n); o[k] = n; } if (d.mat && C.rand() < (d.matChance == null ? 1 : d.matChance)) { add(d.mat, 1); o.found = K().mats[d.mat].name; }
    if (d.animal) { const nm = C.catchOne(near(t)); o.name = nm || 'creature'; } if (d.dose) C.doseAll(d.dose); if (d.mood) C.feel(d.moodText || e.label, d.mood); C.log('🌊 ' + fill(c.done, o) + (o.found ? ' ' + fill(K().words.foundOne, o) : ''), d.tone || 'info'); release(); return ''; }
  const near = t => { const a = C.sys(t.from), b = C.sys(t.to); return (b && b.outer ? b : a && a.outer ? a : outer().find(q => !q.br)) || null; };
  function step() {   // every time the clock moves
    const M = C.S.map, t = M && M.trip; if (!K() || !t || !t.cross || t.cross.done || t.stopped) return; const w = t.cross;
    if (!t.held && (C.S.t - t.start) / Math.max(1, t.end - t.start) >= w.k) { if (C.S.cfg.crossing === 'push' && peek().crossed && !C.offline()) { t.held = 'cross'; return through(odds(false)); } t.held = 'cross'; say(peek().crossed ? 'atBarrier' : 'atBarrierFirst', {}, 'alert'); }
    else if (t.held === 'cross' && w.read && C.S.t >= w.read) through(w.odds); }
  /* ---------- the places ---------- */
  const isPlace = id => typeof id === 'string' && /(^|_)out\d_place$/.test(id), sysOfPlace = id => outer().find(q => q.id + '_place' === id);
  function world(sysId) { const y = outer().find(q => q.id === sysId), P = y && K() && K().places[y.place]; return P && P.look ? { id: y.id + '_place', name: P.name, biome: 'airless', size: 'large', gravity: 'low', atmosphere: 'none', scan: 1, note: '', place: y.place, look: P.look, outer: 1 } : null; }
  const placeAt = id => { const y = id && outer().find(q => q.id === id); return y ? Object.assign({ id: y.place, sys: y.id }, K().places[y.place]) : null; }, here = () => (C.S.map && !C.S.map.trip ? placeAt(C.S.map.here) : null);
  const stockOf = sysId => { const P = placeAt(sysId), s = peek().stock[sysId]; return !P || !P.mat ? 0 : s ? Math.min(P.stock, s.n + Math.floor((C.S.t - s.at) / C.DAY / P.refill)) : P.stock; };
  function take(sysId, n) { const P = placeAt(sysId), have = stockOf(sysId), k = Math.min(have, n), s = st().stock, was = s[sysId]; s[sysId] = { n: have - k, at: have >= P.stock || !was ? C.S.t : was.at + Math.floor((C.S.t - was.at) / C.DAY / P.refill) * P.refill * C.DAY }; return k; }
  function sync() {   // each place's mission is always there to plan while we're in its system
    const P = here(), L = C.S.contracts || []; C.S.contracts = L.filter(c => c.rift !== 'shal' || (P && c.sys === P.sys) || C.busy(c.id)); if (P && P.mission && !C.S.contracts.some(c => c.type === P.mission && c.sys === P.sys)) C.addContract({ type: P.mission, sys: P.sys, rift: 'shal', label: P.job, until: 1e12 }); }
  function result(m, c, res, got) { const P = placeAt(c.sys), n = { great: 3, success: 2, partial: 1 }[res] || 0; C.doseTeam(m, K().dose.mission); if (!P) return true; if (!n) { got.push('nothing we could bring home'); return true; }
    const k = take(c.sys, n), M = K().mats[P.mat]; if (k) { add(P.mat, k); got.push(k + ' ' + (k === 1 ? M.name.toLowerCase() : M.many.toLowerCase())); } else got.push(fill(K().words.pickedClean, { mat: M.name.toLowerCase(), days: P.refill })); for (const r in P.extra || {}) { const v = Math.round((P.extra[r][0] + C.rand() * (P.extra[r][1] - P.extra[r][0])) * n / 2); if (v) { C.gain(r, v); got.push(v + ' ' + r); } } return true; }
  /* ---------- using what we bring back ---------- */
  function mendWhy() { if ((peek().mats.quickbone || 0) < 1) return 'We have no quickbone.'; return C.worst() ? '' : 'Every room is in good shape.'; }
  function mend() { const w = mendWhy(); if (w) return w; const r = C.worst(); add('quickbone', -1); C.heal(r); say('mended', { room: C.roomName(r) }, 'good'); return ''; }
  /* ---------- the people at Holdfast ---------- */
  const folk = () => K().folk, atFolk = () => { const P = here(); return !!P && P.id === 'home'; }, trust = () => peek().trust || 0, met = () => !!peek().met.folk;
  function meet() { if (!atFolk()) return 'The ship has to be there.'; if (met()) return ''; st().met.folk = C.S.t; st().trust = 10; for (const l of folk().meet) C.log('🏮 ' + l, 'info'); C.feel('Met the people of ' + folk().name, 6); return ''; }
  const goodsLeft = g => { const s = peek().sold || {}, q = s[g.id], full = g.stock; return q ? Math.min(full, q.n + Math.floor((C.S.t - q.at) / C.DAY / g.refill)) : full; };
  const priceOf = g => Math.round(g.price * (1 - clamp(trust(), 0, 100) / 100 * folk().bestOff) / 5) * 5;
  function buyWhy(id) { const g = folk().sells.find(q => q.id === id); if (!g) return 'Not for sale.'; if (!atFolk() || !met()) return 'We have to be there.'; if (g.trust && trust() < g.trust) return 'They don’t know us well enough for that yet.'; if (g.crop && (peek().crops || []).includes(g.crop)) return 'We grow it already.'; if (goodsLeft(g) < 1) return 'None left. More in a few days.'; return C.credits() < priceOf(g) ? 'It costs ' + priceOf(g) + ' credits. We have ' + Math.floor(C.credits()) + '.' : ''; }
  function buy(id) { const w = buyWhy(id); if (w) return w; const g = folk().sells.find(q => q.id === id), n = goodsLeft(g); C.pay(priceOf(g)); const s = st(); s.sold = s.sold || {}; s.sold[id] = { n: n - 1, at: C.S.t }; warm(2); if (g.mat) add(g.mat, 1); if (g.crop) { s.crops = (s.crops || []).concat(g.crop); say('planted', { name: K().crops[g.crop].name }, 'good'); } if (g.res) for (const k in g.res) C.gain(k, g.res[k]); return ''; }
  function giveWhy(id) { const g = folk().wants.find(q => q.id === id); if (!g) return 'They don’t need that.'; if (!atFolk() || !met()) return 'We have to be there.'; return C.have(g.res) < g.n ? 'We need ' + g.n + ' ' + g.res + '.' : ''; }
  function give(id) { const w = giveWhy(id); if (w) return w; const g = folk().wants.find(q => q.id === id); C.gain(g.res, -g.n); C.pay(-g.pays); warm(g.trust); return ''; }
  function warm(n) { const s = st(), a = trust(); s.trust = Math.min(100, a + n); for (const L of folk().talk) if (a < L.at && s.trust >= L.at) C.log('🏮 ' + L.say, 'info'); }
  const crops = () => (peek().crops || []).map(k => Object.assign({ id: k }, K().crops[k])).filter(c => c.name), cropFood = () => crops().reduce((a, c) => a + (c.food || 0), 0);
  /* ---------- once a day ---------- */
  function day() { if (!on()) return; sync(); const y = C.S.map && !C.S.map.trip && C.sys(C.S.map.here); if (y && y.outer) C.doseAll(K().dose.day); }
  function arrived() { sync(); const P = here(); if (!P) return; const s = st(); if (!s.met[P.sys]) { s.met[P.sys] = C.S.t; for (const l of P.arrive || []) C.log('🌊 ' + l, 'info'); C.feel('Saw ' + P.name, 4); } }
  /* ---------- fights out there ---------- */
  const foes = () => { const y = C.sys(C.galeSys()); if (!y || !y.outer) return null; const L = K().foes; return L[Math.floor(C.S.t / 60) % L.length]; };
  function jump(k) { const s = st(); if (k === 'mats') { add('shearglass', 6); add('quickbone', 6); } if (k === 'out') { s.crossed = Math.max(1, s.crossed); const y = outer().find(q => !q.br && q.id === 'out1'); if (y) C.teleport(y.id); } if (k === 'folk') { const y = outer().find(q => !q.br && q.place === 'home'); if (y) C.teleport(y.id); } if (k === 'edge') { const t = C.S.map.trip; if (t && t.cross && !t.cross.done) { const q = t.end - t.start; t.start = C.S.t - Math.ceil(q * t.cross.k) - 1; t.end = t.start + q; } } }
  return { on, K, peek, gen, ensure, outer, sideOf, between, crossWhy, hopExtra, began, sideNow, waiting, odds, go, event, choiceWhy, choose, step, seen, isPlace, sysOfPlace, world, placeAt, here, stockOf, sync, result, mendWhy, mend, folk, atFolk, trust, met, meet, goodsLeft, priceOf, buyWhy, buy, giveWhy, give, crops, cropFood, day, arrived, foes, mats: () => peek().mats, add, jump };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.SHALKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
