/* SPACED: Manifest — Hull Running (v0.259 prototype, v0.262 prototype 2). Pure race engine: no page code.
   A race is laps × stretches. Each stretch, in race order (the leader first), every racer claims a route
   (each has room for only so many), spends their own clock on minor moves (vent heat, shift power, charge
   boost, trim glide, prep a weapon), and commits one major move (route, throttle, one move or weapon).
   Then the stretch resolves for everyone at once and each racer ends up where their time puts them.
   Same setup + same plans = same race. */
(function (root) {
'use strict';
function rng(R) { let t = (R.rng = (R.rng + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (R, a) => a[Math.floor(rng(R) * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function create(setup, H) {   // setup: { seed, laps, track, racers: [{ id, name, chassis, you, style }] }
  const T = H.tracks.find(t => t.id === setup.track) || H.tracks[0];
  const R = { v: 2, rng: (setup.seed >>> 0) || 7, laps: setup.laps || H.rules.laps, track: T.id, lap: 1, si: 0, done: false, log: [], ev: 0, racers: [], plans: {}, last: {}, stretchNo: 0, minors: {}, crates: {} };
  Object.defineProperty(R, 'H', { value: H, enumerable: false, writable: true });
  setup.racers.forEach((r, i) => R.racers.push({ id: r.id, name: r.name, chassis: r.chassis, you: !!r.you, style: r.style || 'push', t: i * 0.15, heat: 0, flow: 0, charges: {}, finished: false, place: null, mishaps: 0,
    power: 100, boost: 0, glide: 0, item: null, armed: false, ticks: Q(R).ticks || 3, grip: 0, u: -i * 0.03, hits: 0 }));
  newLap(R); say(R, 'start', {}); return R; }
function Q(R) { return R.H.rules; }
function T(R) { return R.H.tracks.find(t => t.id === R.track); }
function stretch(R) { return T(R).stretches[R.si]; }
function CH(R, id) { return R.H.chassis.find(c => c.id === id); }
function MV(R, id) { return R.H.moves.find(m => m.id === id); }
function WP(R, id) { return (R.H.weapons || []).find(w => w.id === id); }
function MN(R, id) { return (R.H.minor || []).find(m => m.id === id); }
function newLap(R) {   // charges back, and fresh crates scattered on the routes
  for (const r of R.racers) { r.charges = {}; for (const m of CH(R, r.chassis).moves) r.charges[m] = 1; }
  R.crates = {}; const W = (R.H.weapons || []); if (!W.length) return;
  for (const s of T(R).stretches) for (const w of s.ways) if (rng(R) < (Q(R).pickupChance || 0)) (R.crates[s.id] = R.crates[s.id] || {})[w.id] = pick(R, W).id; }
function say(R, k, v) { const L = (R.H.announcer || {})[k]; if (!L || !L.length) return; let t = pick(R, L); for (const x in v) t = t.split('{' + x + '}').join(v[x]); R.log.push({ i: R.ev++, cam: true, text: t, lap: R.lap, si: R.si }); }
function standings(R) { return R.racers.slice().sort((a, b) => (a.finished === b.finished ? 0 : a.finished ? -1 : 1) || a.t - b.t); }
function claims(R) { const c = {}; for (const id in R.plans) { const w = R.plans[id].way; (c[w] = c[w] || []).push(id); } return c; }
function roomOf(R, w) { return w.room || Q(R).room || 2; }
function isFull(R, w, rid) { const c = claims(R)[w.id] || []; return c.filter(x => x !== rid).length >= roomOf(R, w); }
function wayTime(R, r, w, thr) { const C = CH(R, r.chassis), good = (w.good || []).includes(r.chassis); return w.base * (good ? Q(R).goodTime : 1) / C.speed * Q(R).throttle[thr].time * (1 - r.flow / 100 * 0.12); }
function riskOf(R, r, w, thr, move) { const q = Q(R), C = CH(R, r.chassis), good = (w.good || []).includes(r.chassis); if (move && (MV(R, move) || {}).kind === 'safe') return 0;
  let k = w.risk + q.throttle[thr].risk + (good ? q.goodRisk : 0) + r.heat / 400 + (r.grip || 0); k /= C.grip * (w.air ? C.air : 1) * C.armor ** 0.5; if (move === 'gap_leap' && w.air) k = 0; if (w.air && r.glide >= (q.glideUse || 40)) k *= q.glideRisk || 0.5; return Math.max(0, k); }
function canThrottle(R, r, k) { const t = Q(R).throttle[k]; return !!t && (!t.needBoost || r.boost >= t.needBoost); }
function preview(R, rid) {   // everything a racer sees when planning this stretch
  const s = stretch(R), r = R.racers.find(x => x.id === rid), C = CH(R, r.chassis), q = Q(R), cl = claims(R), crates = R.crates[s.id] || {};
  const ways = s.ways.map(w => { const good = (w.good || []).includes(r.chassis), who = (cl[w.id] || []).filter(x => x !== rid);
    return { id: w.id, label: w.label, kind: w.kind || 'middle', good, air: !!w.air, room: roomOf(R, w), taken: who.map(x => R.racers.find(y => y.id === x).name), full: who.length >= roomOf(R, w), crate: crates[w.id] || null,
      time: Object.fromEntries(Object.keys(q.throttle).map(k => [k, +wayTime(R, r, w, k).toFixed(2)])), risk: Object.fromEntries(Object.keys(q.throttle).map(k => [k, Math.round(clamp(riskOf(R, r, w, k, null), 0, 0.95) * 100)])) }; });
  const moves = C.moves.filter(m => r.charges[m] > 0).map(m => MV(R, m)), W = r.item && WP(R, r.item);
  if (W && r.armed && W.kind !== 'self') moves.push({ id: 'fire', label: 'Fire: ' + W.label, about: W.about, kind: 'fire', icon: W.icon });
  const order = standings(R).filter(x => !x.finished), pos = order.indexOf(r);
  return { stretch: s, lap: R.lap, laps: R.laps, n: R.si + 1, of: T(R).stretches.length, ways, moves, ticks: r.ticks, bars: { heat: Math.round(r.heat), power: Math.round(r.power), boost: Math.round(r.boost), glide: Math.round(r.glide) },
    item: r.item ? Object.assign({}, WP(R, r.item), { armed: r.armed }) : null, throttles: Object.keys(q.throttle).filter(k => canThrottle(R, r, k)), minors: (R.H.minor || []).map(m => Object.assign({}, m, { why: minorWhy(R, r, m) })),
    pos: pos + 1, ahead: order.slice(0, pos).map(x => x.id), planned: Object.keys(R.plans) }; }
function minorWhy(R, r, M) { if (r.ticks < (M.ticks || 1)) return 'No time left on your clock this stretch.'; if (M.power && r.power < -M.power) return 'Not enough power.';
  if (M.heat && r.heat <= 0) return 'You’re already cool.'; if (M.boost && r.boost >= 100) return 'Boost is full.'; if (M.glide && r.glide >= 100) return 'Glide is full.';
  const W = r.item && WP(R, r.item); if (M.arm && (!W || W.kind === 'self')) return 'You aren’t carrying a weapon.'; if (M.arm && r.armed) return 'Already prepped.'; if (M.use && (!W || W.kind !== 'self')) return 'You aren’t carrying an item for yourself.';
  if (M.risk && r.grip) return 'Already done this stretch.'; return ''; }
function minor(R, rid, id) {   // a minor move, on your own clock: applies at once
  const r = R.racers.find(x => x.id === rid), M = MN(R, id); if (!r || !M || R.done) return 'Not now.'; const why = minorWhy(R, r, M); if (why) return why;
  r.ticks -= M.ticks || 1; if (M.power) r.power = clamp(r.power + M.power, 0, 100); if (M.heat) r.heat = clamp(r.heat + M.heat, 0, 150); if (M.boost) r.boost = clamp(r.boost + M.boost, 0, 100); if (M.glide) r.glide = clamp(r.glide + M.glide, 0, 100); if (M.risk) r.grip = M.risk;
  if (M.arm) r.armed = true; if (M.use) { const W = WP(R, r.item); if (W.heat) r.heat = clamp(r.heat + W.heat, 0, 150); if (W.power) r.power = clamp(r.power + W.power, 0, 100); if (W.boost) r.boost = clamp(r.boost + W.boost, 0, 100); (R.minors[rid] = R.minors[rid] || []).push({ id, item: W.id, anim: W.anim }); r.item = null; r.armed = false; return ''; }
  (R.minors[rid] = R.minors[rid] || []).push({ id }); return ''; }
function aheadOf(R, r, gap) { const st = standings(R).filter(x => !x.finished), i = st.indexOf(r); return i > 0 && r.t - st[i - 1].t < (gap || 1.2) ? st[i - 1] : null; }
function behindOf(R, r, gap) { const st = standings(R).filter(x => !x.finished), i = st.indexOf(r); return i >= 0 && i < st.length - 1 && st[i + 1].t - r.t < (gap || 1.2) ? st[i + 1] : null; }
function autoPlan(R, r) {   // the best free route, a throttle and a move (no side effects)
  const s = stretch(R), q = Q(R), crates = R.crates[s.id] || {}; let best = null;
  const free = s.ways.filter(w => !isFull(R, w, r.id)), ways = free.length ? free : s.ways;
  for (const w of ways) { const t = wayTime(R, r, w, r.style), k = riskOf(R, r, w, r.style, null), score = t + k * q.mishapTime * 2.2 - (crates[w.id] && !r.item ? 0.35 : 0); if (!best || score < best.score) best = { w, score }; }
  let thr = r.style; if (r.heat > 60) thr = 'safe'; else if (canThrottle(R, r, 'boost') && (r.style === 'redline' || r.boost >= 80)) thr = 'boost';
  let move = null; const W = r.item && WP(R, r.item);
  if (W && r.armed && W.kind !== 'self' && (W.kind === 'ahead' ? aheadOf(R, r, q.weaponRange) : behindOf(R, r, q.weaponRange))) move = 'fire';
  else for (const m of CH(R, r.chassis).moves.filter(m => r.charges[m] > 0)) { const M = MV(R, m);
    if ((M.kind === 'air' && best.w.air) || (M.kind === 'safe' && riskOf(R, r, best.w, thr, null) > 0.15) || (M.kind === 'self' && R.si === T(R).stretches.length - 1) || ((M.kind === 'ahead' || M.kind === 'draft' || M.kind === 'grab') && aheadOf(R, r)) || (M.kind === 'behind' && behindOf(R, r))) { move = m; break; } }
  return { throttle: thr, way: best.w.id, move }; }
function autoMinors(R, r) {   // what a sensible pit crew does with the clock
  const s = stretch(R), W = r.item && WP(R, r.item), q = Q(R);
  for (let g = 0; g < 4 && r.ticks > 0; g++) {
    if (r.heat > 55 && !minor(R, r.id, 'vent')) continue;
    if (W && W.kind === 'self' && r.item && (r.heat > 50 || r.power < 40) && !minor(R, r.id, 'use')) continue;
    if (W && W.kind !== 'self' && r.item && !r.armed && !minor(R, r.id, 'arm')) continue;
    if (s.ways.some(w => w.air) && r.glide < (q.glideUse || 40) && r.power > 30 && !minor(R, r.id, 'trim')) continue;
    if (r.power > 60 && r.boost < 70 && !minor(R, r.id, 'charge')) continue;
    if (s.ways.some(w => w.risk > 0.1) && r.power > 40 && !r.grip && !minor(R, r.id, 'grip')) continue;
    break; } }
function planAhead(R, rid) {   // everyone ahead of you in the race (not you, not other players) plans first and claims their routes
  const out = []; for (const r of standings(R)) { if (r.id === rid) break; if (r.finished || r.you || R.plans[r.id]) continue; autoMinors(R, r); plan(R, r.id, 'auto'); out.push(r.id); } return out; }
function plan(R, rid, p) { const r = R.racers.find(x => x.id === rid); if (!r || R.done) return 'Not now.'; const s = stretch(R);
  if (p === 'same') p = R.last[rid] ? Object.assign({}, R.last[rid], { move: null }) : null; if (p === 'auto' || !p) { if (p === 'auto' && rid && r.you) autoMinors(R, r); p = autoPlan(R, r); }
  p = Object.assign({}, p); let w = s.ways.find(x => x.id === p.way); if (!w) w = s.ways[0];
  if (isFull(R, w, rid)) { const alt = s.ways.find(x => !isFull(R, x, rid)); if (alt) { if (p.strict) return 'That route is full: ' + roomOf(R, w) + ' runners already claimed it.'; w = alt; } else p.crowded = true; }   // v0.267: every route full: you crowd on, at extra risk
  p.way = w.id; delete p.strict; if (!canThrottle(R, r, p.throttle)) p.throttle = 'push';
  if (p.move === 'fire') { const W = r.item && WP(R, r.item); if (!W || !r.armed || W.kind === 'self') p.move = null; } else if (p.move && !(r.charges[p.move] > 0)) p.move = null;
  R.plans[rid] = p; return ''; }
function ready(R) { return R.racers.every(r => r.finished || R.plans[r.id]); }
const CAUSE = { steam: 'caught by a steam blast', wash: 'blown off line by the engine wash', ramp: 'a bad landing off the ramp', leap: 'came up short on the leap', duct: 'clipped the duct wall', rail: 'slipped off the rail', roof: 'skidded on the roof plating', timing: 'mistimed a vent', mast: 'clipped the mast', rim: 'scraped the rim', low: 'hit a seam in the plating', middle: 'hit a loose panel' };
function resolve(R) {   // everyone runs the stretch; returns this stretch's events
  if (R.done) return []; for (const r of standings(R)) if (!r.finished && !R.plans[r.id]) { autoMinors(R, r); plan(R, r.id, 'auto'); }
  const s = stretch(R), q = Q(R), st0 = standings(R), lead0 = st0[0].id, add = {}, riskAdd = {}, E = {}, crates = R.crates[s.id] || {};
  for (const r of R.racers) { add[r.id] = 0; riskAdd[r.id] = 0; }
  const live = st0.filter(r => !r.finished);
  // 1. each racer's own run: route, throttle, boost, glide
  for (const r of live) { const p = R.plans[r.id], w = s.ways.find(x => x.id === p.way), TH = q.throttle[p.throttle];
    const e = E[r.id] = { id: r.id, way: w.id, kind: w.kind || 'middle', throttle: p.throttle, move: p.move, mishap: false, air: !!w.air, hitBy: [], minors: R.minors[r.id] || [], u0: r.u, t0: r.t };
    let t = wayTime(R, r, w, p.throttle); e.k = riskOf(R, r, w, p.throttle, p.move === 'fire' ? null : p.move) + (p.crowded ? (q.crowdedRisk || 0.1) : 0); e.crowded = !!p.crowded;
    if (TH.needBoost) { r.boost -= TH.needBoost; e.boost = true; say(R, 'boost', { name: r.name }); }
    if (w.air && r.glide >= (q.glideUse || 40)) { r.glide -= q.glideUse || 40; t *= q.glideTime || 0.92; e.glide = true; }
    e.t = t; }
  // 2. moves and weapons, in race order (targets are who was ahead or behind going in)
  const hit = (tg, by, what, icon, anim, dt, dk, dh) => { if (!tg || !E[tg.id]) return; add[tg.id] += dt || 0; riskAdd[tg.id] += dk || 0; if (dh) tg.heat = clamp(tg.heat + dh, 0, 150); E[tg.id].hitBy.push({ by: by.id, name: by.name, what, icon, anim, risk: !!dk }); tg.hits++; };
  for (const r of live) { const p = R.plans[r.id], e = E[r.id], w = s.ways.find(x => x.id === p.way); if (!p.move) continue;
    if (p.move === 'fire') { const W = WP(R, r.item); r.item = null; r.armed = false; if (!W) continue; e.fire = W.id; e.fireLabel = W.label; e.anim = W.anim;
      const tg = W.kind === 'ahead' ? aheadOf(R, r, q.weaponRange) : behindOf(R, r, q.weaponRange); e.target = tg ? tg.id : null;
      if (tg) { hit(tg, r, W.label, W.icon, W.anim, W.time, W.risk, W.heat); say(R, 'fire', { name: r.name, item: W.label, target: tg.name }); } continue; }
    const M = MV(R, p.move); r.charges[p.move]--; e.moveLabel = M.label; e.anim = M.anim; say(R, 'move', { name: r.name, move: M.label });
    if (M.kind === 'self') e.t += M.time; if (M.kind === 'air' && w.air) e.t *= 1 + M.time; if (M.kind === 'draft') { const a = aheadOf(R, r); if (a) { e.t *= 1 + M.time; e.target = a.id; } }
    if (M.kind === 'ahead' || M.kind === 'grab') { const a = aheadOf(R, r); if (a) { hit(a, r, M.label, '💥', M.anim, M.time); e.target = a.id; if (M.self) e.t += M.self; } }
    if (M.kind === 'behind') { const b = behindOf(R, r); if (b) { hit(b, r, M.label, '💥', M.anim, M.time); e.target = b.id; } } }
  // 3. crowding: runners close together on the same route rub panels
  for (const w of s.ways) { const on = live.filter(r => E[r.id].way === w.id).sort((a, b) => a.t - b.t);
    for (let i = 1; i < on.length; i++) if (on[i].t - on[i - 1].t < (q.crowdGap || 0.7)) { const a = on[i - 1], b = on[i]; riskAdd[a.id] += q.crowdRisk || 0.06; riskAdd[b.id] += q.crowdRisk || 0.06; E[a.id].crowd = b.id; E[b.id].crowd = a.id; } }
  // 4. the dice, heat, power and pickups
  for (const r of live) { const p = R.plans[r.id], e = E[r.id], w = s.ways.find(x => x.id === p.way), TH = q.throttle[p.throttle], k = clamp(e.k + riskAdd[r.id], 0, 0.95), roll = rng(R);
    if (roll < k) { e.mishap = true; r.mishaps++; e.t += q.mishapTime; r.heat += q.mishapHeat; r.flow = 0;
      const wh = e.hitBy.find(h => h.risk); e.cause = wh ? 'lost it in ' + wh.name + '’s ' + wh.what : e.crowd && roll < riskAdd[r.id] ? 'bumped by ' + R.racers.find(x => x.id === e.crowd).name : CAUSE[e.kind] || 'clipped the ' + s.label.toLowerCase();
      e.causeKind = wh ? 'weapon' : e.crowd && roll < riskAdd[r.id] ? 'bump' : 'track';
      if (e.causeKind === 'bump') say(R, 'bump', { name: r.name, other: R.racers.find(x => x.id === e.crowd).name, feature: s.label }); else say(R, 'mishap', { name: r.name, feature: s.label }); }
    else { r.flow = Math.min(100, r.flow + q.flowPer); r.boost = clamp(r.boost + (q.boostPerClean || 0), 0, 100); }
    r.heat = Math.max(0, r.heat + TH.heat - q.coolPerStretch * (CH(R, r.chassis).cool || 1)); if (r.heat >= q.spinAt) { e.t += q.spinTime; r.heat = 50; e.spin = true; e.cause = e.cause || 'overheated and spun'; say(R, 'mishap', { name: r.name, feature: s.label }); }
    else if (r.heat >= 70 && !e.mishap) say(R, 'hot', { name: r.name });
    r.power = clamp(r.power + (q.powerRegen || 0), 0, 100);
    if (crates[w.id] && !r.item) { r.item = crates[w.id]; r.armed = false; e.pickup = r.item; delete crates[w.id]; say(R, 'pickup', { name: r.name, item: WP(R, r.item).label }); }
    add[r.id] += e.t; r.grip = 0; r.ticks = q.ticks || 3; R.last[r.id] = R.plans[r.id]; }
  for (const r of R.racers) r.t += add[r.id];
  // 5. where everyone is now: the leader at the end of the stretch, the rest spread back by their gap
  R.stretchNo++; const lead = standings(R).filter(r => !r.finished)[0];
  for (const r of live) { r.u = R.stretchNo - Math.min(0.92, (r.t - lead.t) / (q.spreadEvery || 4.9)); const e = E[r.id]; e.u1 = r.u; e.t = +(add[r.id]).toFixed(2); e.place = standings(R).indexOf(r) + 1; e.bars = { heat: Math.round(r.heat), power: Math.round(r.power), boost: Math.round(r.boost), glide: Math.round(r.glide) }; }
  R.plans = {}; R.minors = {}; const after = standings(R); if (after[0].id !== lead0) say(R, 'lead', { name: after[0].name });
  R.si++; if (R.si >= T(R).stretches.length) { R.si = 0; R.lap++; if (R.lap <= R.laps) newLap(R); if (R.lap === R.laps && R.laps > 1) say(R, 'lap', {}); }
  if (R.lap > R.laps) { R.done = true; const st = standings(R); st.forEach((r, i) => { r.finished = true; r.place = i + 1; }); say(R, st[1] && st[1].t - st[0].t < 0.3 ? 'close' : 'finish', { name: st[0].name }); }
  return live.map(r => E[r.id]); }
function result(R) { const st = standings(R); return { done: R.done, order: st.map(r => ({ id: r.id, name: r.name, chassis: r.chassis, you: r.you, time: +r.t.toFixed(2), place: r.place, mishaps: r.mishaps, hits: r.hits })) }; }
const API = { create, preview, plan, ready, resolve, standings, result, autoPlan, stretch, minor, planAhead, claims, autoMinors };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HULLRUN = API;
})(typeof window !== 'undefined' ? window : globalThis);
