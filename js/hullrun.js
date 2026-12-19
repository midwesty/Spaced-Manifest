/* SPACED: Manifest — Hull Running (v0.259 prototype). Pure race engine: no page code.
   A race is laps × stretches. Each stretch: every racer plans (throttle, which way, one move),
   then the stretch resolves for everyone at once. Same setup + same plans = same race. */
(function (root) {
'use strict';
function rng(R) { let t = (R.rng = (R.rng + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (R, a) => a[Math.floor(rng(R) * a.length)];
function create(setup, H) {   // setup: { seed, laps, track, racers: [{ id, name, chassis, you, style }] }
  const T = H.tracks.find(t => t.id === setup.track) || H.tracks[0];
  const R = { v: 1, rng: (setup.seed >>> 0) || 7, laps: setup.laps || H.rules.laps, track: T.id, lap: 1, si: 0, done: false, log: [], ev: 0, racers: [], plans: {}, last: {}, stretchNo: 0 };
  Object.defineProperty(R, 'H', { value: H, enumerable: false, writable: true });
  setup.racers.forEach((r, i) => R.racers.push({ id: r.id, name: r.name, chassis: r.chassis, you: !!r.you, style: r.style || 'push', t: i * 0.15, heat: 0, flow: 0, charges: {}, finished: false, place: null, mishaps: 0 }));
  resetCharges(R); say(R, 'start', {}); return R; }
function T(R) { return R.H.tracks.find(t => t.id === R.track); }
function stretch(R) { return T(R).stretches[R.si]; }
function CH(R, id) { return R.H.chassis.find(c => c.id === id); }
function MV(R, id) { return R.H.moves.find(m => m.id === id); }
function resetCharges(R) { for (const r of R.racers) { r.charges = {}; for (const m of CH(R, r.chassis).moves) r.charges[m] = 1; } }
function say(R, k, v) { const L = (R.H.announcer || {})[k]; if (!L || !L.length) return; let t = pick(R, L); for (const x in v) t = t.split('{' + x + '}').join(v[x]); R.log.push({ i: R.ev++, cam: true, text: t, lap: R.lap, si: R.si }); }
function standings(R) { return R.racers.slice().sort((a, b) => (a.finished === b.finished ? 0 : a.finished ? -1 : 1) || a.t - b.t); }
function preview(R, rid) {   // the card for this stretch: each way with its risk for this racer and whether its chassis is good there
  const s = stretch(R), r = R.racers.find(x => x.id === rid), C = CH(R, r.chassis), Q = R.H.rules;
  return { stretch: s, lap: R.lap, laps: R.laps, n: R.si + 1, of: T(R).stretches.length, ways: s.ways.map(w => { const good = (w.good || []).includes(r.chassis); return { id: w.id, label: w.label, good, air: !!w.air,
    time: Object.fromEntries(Object.keys(Q.throttle).map(k => [k, +(w.base * (good ? Q.goodTime : 1) / C.speed * Q.throttle[k].time).toFixed(2)])), risk: Object.fromEntries(Object.keys(Q.throttle).map(k => [k, Math.round(Math.max(0, Math.min(0.95, riskOf(R, r, w, k, null))) * 100)])) }; }),
    moves: C.moves.filter(m => r.charges[m] > 0).map(m => MV(R, m)) }; }
function riskOf(R, r, w, thr, move) { const Q = R.H.rules, C = CH(R, r.chassis), good = (w.good || []).includes(r.chassis); if (move && (MV(R, move) || {}).kind === 'safe') return 0;
  let k = w.risk + Q.throttle[thr].risk + (good ? Q.goodRisk : 0) + r.heat / 400; k /= C.grip * (w.air ? C.air : 1) * C.armor ** 0.5; if (move === 'gap_leap' && w.air) k = 0; return Math.max(0, k); }
function autoPlan(R, r) { const s = stretch(R), Q = R.H.rules; let best = null;
  for (const w of s.ways) { const good = (w.good || []).includes(r.chassis), C = CH(R, r.chassis), t = w.base * (good ? Q.goodTime : 1) / C.speed, k = riskOf(R, r, w, r.style, null), score = t + k * Q.mishapTime * 2.2; if (!best || score < best.score) best = { w, score }; }
  let thr = r.style; if (r.heat > 60) thr = 'safe'; let move = null; const ms = CH(R, r.chassis).moves.filter(m => r.charges[m] > 0);
  for (const m of ms) { const M = MV(R, m); if ((M.kind === 'air' && best.w.air) || (M.kind === 'safe' && riskOf(R, r, best.w, thr, null) > 0.15) || (M.kind === 'self' && R.si === T(R).stretches.length - 1) || ((M.kind === 'ahead' || M.kind === 'draft') && aheadOf(R, r)) || (M.kind === 'behind' && behindOf(R, r))) { move = m; break; } }
  return { throttle: thr, way: best.w.id, move }; }
function aheadOf(R, r) { const st = standings(R), i = st.indexOf(r); return i > 0 && st[i - 1].t - r.t > -1.2 ? st[i - 1] : null; }
function behindOf(R, r) { const st = standings(R), i = st.indexOf(r); return i < st.length - 1 && st[i + 1].t - r.t < 1.2 ? st[i + 1] : null; }
function plan(R, rid, p) { const r = R.racers.find(x => x.id === rid); if (!r || R.done) return 'Not now.'; const s = stretch(R);
  if (p === 'same') p = R.last[rid] ? Object.assign({}, R.last[rid], { move: null }) : null; if (p === 'auto' || !p) p = autoPlan(R, r);
  if (!s.ways.some(w => w.id === p.way)) p = Object.assign({}, p, { way: s.ways[0].id }); if (!R.H.rules.throttle[p.throttle]) p.throttle = 'push';
  if (p.move && !(r.charges[p.move] > 0)) p.move = null; R.plans[rid] = p; return ''; }
function ready(R) { return R.racers.every(r => r.finished || R.plans[r.id]); }
function resolve(R) {   // everyone runs the stretch; returns this stretch's events
  if (R.done) return []; for (const r of R.racers) if (!r.finished && !R.plans[r.id]) plan(R, r.id, 'auto');
  const s = stretch(R), Q = R.H.rules, before = standings(R).map(r => r.id), ev = [], lead0 = before[0];
  const add = {}; for (const r of R.racers) add[r.id] = 0;
  for (const r of R.racers) { if (r.finished) continue; const p = R.plans[r.id], w = s.ways.find(x => x.id === p.way), C = CH(R, r.chassis), good = (w.good || []).includes(r.chassis), TH = Q.throttle[p.throttle];
    let t = w.base * (good ? Q.goodTime : 1) / C.speed * TH.time * (1 - r.flow * Q.flowTime / 100 * 10) ; const k = riskOf(R, r, w, p.throttle, p.move), roll = rng(R), e = { id: r.id, way: w.id, throttle: p.throttle, move: p.move, mishap: false, air: !!w.air };
    if (p.move) { const M = MV(R, p.move); r.charges[p.move]--; e.moveLabel = M.label; say(R, 'move', { name: r.name, move: M.label });
      if (M.kind === 'self') t += M.time; if (M.kind === 'air' && w.air) t *= 1 + M.time; if (M.kind === 'draft') { const a = aheadOf(R, r); if (a) t *= 1 + M.time; }
      if (M.kind === 'ahead') { const a = aheadOf(R, r); if (a) { add[a.id] += M.time; e.hit = a.id; } } if (M.kind === 'behind') { const b = behindOf(R, r); if (b) { add[b.id] += M.time; e.hit = b.id; } } }
    if (roll < k) { e.mishap = true; r.mishaps++; t += Q.mishapTime; r.heat += Q.mishapHeat; r.flow = 0; say(R, 'mishap', { name: r.name, feature: s.label }); } else r.flow = Math.min(100, r.flow + Q.flowPer);
    r.heat = Math.max(0, r.heat + TH.heat - Q.coolPerStretch); if (r.heat >= Q.spinAt) { t += Q.spinTime; r.heat = 50; e.spin = true; say(R, 'mishap', { name: r.name, feature: s.label }); }
    add[r.id] += t; e.t = +t.toFixed(2); ev.push(e); R.last[r.id] = R.plans[r.id]; }
  for (const r of R.racers) r.t += add[r.id];
  R.plans = {}; R.stretchNo++; const after = standings(R); if (after[0].id !== lead0) say(R, 'lead', { name: after[0].name });
  R.si++; if (R.si >= T(R).stretches.length) { R.si = 0; R.lap++; resetCharges(R); if (R.lap === R.laps && R.laps > 1) say(R, 'lap', {}); }
  if (R.lap > R.laps) { R.done = true; const st = standings(R); st.forEach((r, i) => { r.finished = true; r.place = i + 1; }); say(R, st[1] && st[1].t - st[0].t < 0.3 ? 'close' : 'finish', { name: st[0].name }); }
  return ev; }
function result(R) { const st = standings(R); return { done: R.done, order: st.map(r => ({ id: r.id, name: r.name, chassis: r.chassis, you: r.you, time: +r.t.toFixed(2), place: r.place, mishaps: r.mishaps })) }; }
const API = { create, preview, plan, ready, resolve, standings, result, autoPlan, stretch };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HULLRUN = API;
})(typeof window !== 'undefined' ? window : globalThis);
