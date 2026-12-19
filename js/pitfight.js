/* SPACED: Manifest — Scrap Pit 2 (v0.264). Pure fight engine: no page code.
   A fight is rounds. Each round, in initiative order, every robot claims where it's going (spots have room for so
   many; the legs decide what it can reach), spends its own clock on minor moves (vent, brace, aim, play to the crowd,
   overclock) and commits one major move. Then the round plays out in that order. Heat builds; venting cools but
   drops your guard. Each fighter earns their own crowd hype; a crowd that's into you throws something in.
   Same setup + same plans = same fight. */
(function (root) {
'use strict';
function rng(F) { let t = (F.rng = (F.rng + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (F, a) => a[Math.floor(rng(F) * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LEGKEY = { legs_walker: 'legs', legs_treads: 'treads', legs_spider: 'spider', legs_hover: 'hover', legs_magboots: 'magboots', legs_wings: 'wings' };
function statsOf(build, AM) { const fr = AM.frames.find(f => f.id === build.frame) || AM.frames[0], st = Object.assign({}, fr.base);
  for (const sl in build.parts || {}) { const p = AM.parts.find(x => x.id === build.parts[sl]); if (p) for (const k in p.stats || {}) st[k] = (st[k] || 0) + p.stats[k]; }
  for (const k in st) st[k] = Math.max(0, st[k]); return { frame: fr, st }; }
function create(setup, P, AM) {   // setup: { seed, mode, fighters: [{ id, name, team, you, build, hp, colors }] }
  const F = { v: 1, rng: (setup.seed >>> 0) || 11, mode: setup.mode || 'duel', round: 1, done: false, winner: null, fighters: [], plans: {}, minors: {}, log: [], ev: 0, order: [], wave: setup.wave || 0 };
  Object.defineProperty(F, 'P', { value: P, enumerable: false, writable: true }); Object.defineProperty(F, 'AM', { value: AM, enumerable: false, writable: true });
  const starts = ['F1', 'F3', 'F6', 'R2', 'R1', 'F4'];
  setup.fighters.forEach((s, i) => { const { frame, st } = statsOf(s.build, AM), q = P.rules, legPart = (s.build.parts || {}).legs, LG = P.legs[LEGKEY[legPart] || 'legs'] || {}, hpMax = Math.round(q.hpBase + (st.armor || 0) * q.hpPerArmor + (LG.hp || 0));
    const moves = P.moves.filter(m => m.from === 'any' || (m.part && Object.values(s.build.parts || {}).includes(m.part)) || (m.frame && m.frame === frame.id)).map(m => m.id);
    F.fighters.push({ id: s.id, name: s.name, team: s.team, you: !!s.you, build: s.build, frame: frame.id, legs: LEGKEY[legPart] || 'legs', st, hpMax, hp: s.hp != null ? clamp(s.hp, 1, hpMax) : hpMax, heat: 0, hype: 0,
      at: starts[i % starts.length], ticks: q.ticks + (Object.values(s.build.parts || {}).includes('core_overclock') ? 1 : 0), moves, used: {}, loose: {}, shred: 0, boost: 0, stun: false, out: false, colors: s.colors || null, face: Object.values(s.build.parts || {}).includes('head_face'), r: {} }); });
  rollOrder(F); say(F, 'start', {}); return F; }
function Q(F) { return F.P.rules; }
function spot(F, id) { return F.P.arena.spots.find(s => s.id === id); }
function pos(s) { const a = s.ang * Math.PI / 180; return { x: Math.cos(a) * s.r, y: s.y, z: Math.sin(a) * s.r }; }
function dist(F, a, b) { const p = pos(spot(F, a)), q = pos(spot(F, b)); return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); }
function mv(F, id) { return F.P.moves.find(m => m.id === id); }
function fi(F, id) { return F.fighters.find(f => f.id === id); }
function live(F) { return F.fighters.filter(f => !f.out); }
function foes(F, f) { return live(F).filter(x => x.team !== f.team); }
function say(F, k, v) { const L = (F.P.callouts || {})[k]; if (!L || !L.length) return ''; let t = pick(F, L); for (const x in v) t = t.split('{' + x + '}').join(v[x]); F.log.push({ i: F.ev++, round: F.round, text: t }); return t; }
function rollOrder(F) { F.order = live(F).map(f => ({ id: f.id, k: (f.st.speed || 0) + (f.legs === 'wings' ? 1 : 0) + rng(F) * 3 })).sort((a, b) => b.k - a.k).map(x => x.id); }
function linksOf(F, sid) { return F.P.arena.links.filter(l => l[0] === sid || l[1] === sid).map(l => ({ to: l[0] === sid ? l[1] : l[0], type: l[2] })); }
function legOf(F, f) { return F.P.legs[f.legs] || F.P.legs.legs; }
function claimed(F, sid, except) { let n = 0; for (const f of live(F)) { if (f.id === except) continue; const p = F.plans[f.id], end = p ? p.to : f.at; if (end === sid) n++; } return n; }
function full(F, sid, except) { return claimed(F, sid, except) >= (spot(F, sid).cap || 1); }
function reach(F, f) {   // where this robot can get to this round, and how
  const L = legOf(F, f), out = {}; out[f.at] = 'stay'; let front = [f.at];
  for (let s = 0; s < L.steps; s++) { const nx = []; for (const a of front) for (const l of linksOf(F, a)) if (L.links.includes(l.type) && !(l.to in out)) { out[l.to] = l.type === 'walk' && out[a] !== 'stay' ? out[a] : l.type; nx.push(l.to); } front = nx; }
  if (L.fly) for (const s of F.P.arena.spots) if (!(s.id in out) && dist(F, f.at, s.id) <= Q(F).flyRange) out[s.id] = 'fly';
  return out; }
function adjacent(F, a, b) { return a === b || linksOf(F, a).some(l => l.to === b); }
function endAt(F, t) { const p = F.plans[t.id]; return p && p.to ? p.to : t.at; }   // where someone's heading, if they've already picked
function inRange(F, f, from, t, M, toAt) { if (!t || t.out) return false; const to = toAt || t.at;
  if (M.kind === 'melee') return adjacent(F, from, to);
  if (M.kind === 'reach') return adjacent(F, from, to) || linksOf(F, from).some(l => adjacent(F, l.to, to)) || dist(F, from, to) <= 7;
  if (M.kind === 'ranged') return dist(F, from, to) <= Q(F).rangedRange;
  if (M.kind === 'drop') return spot(F, from).tier > spot(F, to).tier && dist(F, from, to) <= 11;
  return true; }
function hitChance(F, f, t, M, from) { const q = Q(F), up = spot(F, from).tier - spot(F, t.at).tier; let c = q.baseHit + (f.r.aim || 0) + (f.st.sensors || 0) * q.aimPerSensors + Math.max(0, up) * q.heightAim - (t.st.speed || 0) * q.dodgePerSpeed - (legOf(F, t).dodge || 0);
  if (t.r.evade) return 0; if (t.r.smoke && M.kind === 'ranged') return 0; return clamp(c, 0.15, 0.97); }
function dmgOf(F, f, t, M, from) { const q = Q(F), up = Math.max(0, spot(F, from).tier - spot(F, t.at).tier); let d = (M.dmg || 0) + (M.kind === 'ranged' ? (f.st.sensors || 0) : (f.st.strength || 0) * q.atkPerStrength);
  d *= (1 + (f.r.power || 0)) * (1 + (f.boost || 0)) * (1 + up * q.heightDmg) * Math.max(0.5, 1 - (t.st.armor || 0) * q.armorCut) * (1 + t.shred * 0.06);
  if (t.r.vent) d *= 1 + q.ventGuard; if (t.r.brace) d *= 1 - q.braceCut; if (t.r.anchor) d *= 0.5; return Math.max(1, Math.round(d)); }
function movesFor(F, f) { return f.moves.filter(id => !f.loose[id] && !(mv(F, id).once && f.used[id])).map(id => mv(F, id)); }
function preview(F, fid, to) {   // what a fighter sees while planning (to: the spot they're thinking of)
  const f = fi(F, fid), R = reach(F, f), dest = to && R[to] ? to : f.at, q = Q(F);
  const spots = F.P.arena.spots.map(s => ({ id: s.id, label: s.label, kind: s.kind, tier: s.tier, hazard: s.hazard || null, about: s.about, how: R[s.id] || null, full: s.id !== f.at && full(F, s.id, fid), here: live(F).filter(x => x.at === s.id).map(x => x.name), claimedBy: live(F).filter(x => x.id !== fid && F.plans[x.id] && F.plans[x.id].to === s.id).map(x => x.name) }));
  const moves = movesFor(F, f).map(M => ({ id: M.id, label: M.label, about: M.about, kind: M.kind, once: !!M.once, targets: M.kind === 'self' ? [] : foes(F, f).filter(t => inRange(F, f, dest, t, M, endAt(F, t))).map(t => ({ id: t.id, name: t.name, hit: Math.round(hitChance(F, f, t, M, dest) * 100), dmg: dmgOf(F, f, t, M, dest) })) }));
  const pos0 = F.order.indexOf(fid);
  return { round: F.round, spots, moves, dest, ticks: f.ticks, minors: F.P.minor.map(m => Object.assign({}, m, { why: minorWhy(F, f, m) })), me: f, ahead: F.order.slice(0, pos0), turn: pos0 + 1, of: F.order.length }; }
function minorWhy(F, f, M) { if (f.out) return 'Out of the fight.'; if (f.ticks < (M.ticks || 1)) return f.stun ? 'Stunned: no minor moves this round.' : 'No time left on your clock this round.';
  if (M.vent && f.heat <= 0) return 'You’re cool already.'; if (M.vent && f.r.vent) return 'Already venting.'; if (M.brace && f.r.brace) return 'Already braced.'; if (M.aim && f.r.aim) return 'Already aiming.'; if (M.power && f.r.power) return 'Already overclocked.'; if (M.power && f.heat >= 80) return 'Too hot to overclock.'; return ''; }
function minor(F, fid, id) { const f = fi(F, fid), M = F.P.minor.find(m => m.id === id); if (!f || !M || F.done) return 'Not now.'; const w = minorWhy(F, f, M); if (w) return w;
  f.ticks -= M.ticks || 1; if (M.heat) f.heat = clamp(f.heat + M.heat, 0, 150); if (M.vent) f.r.vent = true; if (M.brace) f.r.brace = true; if (M.aim) f.r.aim = M.aim; if (M.power) f.r.power = M.power;
  if (M.hype) f.hype = clamp(f.hype + M.hype * (f.face ? 2 : 1), 0, 100); (F.minors[fid] = F.minors[fid] || []).push(id); return ''; }
function autoMinors(F, f) { const hpF = f.hp / f.hpMax;
  for (let g = 0; g < 5 && f.ticks > 0; g++) { if (f.heat > 55 && !minor(F, f.id, 'vent')) continue; if (hpF < 0.4 && !minor(F, f.id, 'brace')) continue; if (!minor(F, f.id, 'aim')) continue;
    if (f.hype < 45 && !minor(F, f.id, 'taunt')) continue; if (f.heat < 35 && !minor(F, f.id, 'overclock')) continue; if (!minor(F, f.id, 'brace')) continue; break; } }
function autoPlan(F, f) {   // a sensible plan: the best hit it can land from a spot it can reach, else close the distance
  const R = reach(F, f), q = Q(F), E = foes(F, f); if (!E.length) return { to: f.at, move: null, target: null }; let best = null; const hpF = f.hp / f.hpMax;
  for (const to in R) { if (to !== f.at && full(F, to, f.id)) continue; const s = spot(F, to), L = legOf(F, f); let base = s.tier * 1.5 - (s.hazard && !L.float ? (s.hazard === 'grinder' ? 18 : 7) : 0);
    for (const M of movesFor(F, f)) { if (M.kind === 'self') { const want = (M.heal && hpF < 0.45) || ((M.evade || M.anchor || M.block) && hpF < 0.5 && E.some(t => adjacent(F, t.at, to))) || (M.smoke && hpF < 0.5); if (want) { const sc = base + 14; if (!best || sc > best.sc) best = { sc, to, move: M.id, target: null }; } continue; }
      for (const t of E) if (inRange(F, f, to, t, M, endAt(F, t))) { const sc = base + hitChance(F, f, t, M, to) * dmgOf(F, f, t, M, to) * (1 + (1 - t.hp / t.hpMax)) + (M.throw || M.shove ? 3 : 0); if (!best || sc > best.sc) best = { sc, to, move: M.id, target: t.id }; } }
    if (!best || best.sc < base) { const near = Math.min(...E.map(t => dist(F, to, t.at))), sc = base - near * 0.6 - 4; if (!best || sc > best.sc) best = { sc, to, move: null, target: null }; } }
  return { to: best.to, move: best.move, target: best.target }; }
function planAhead(F, fid) { const out = []; for (const id of F.order) { if (id === fid) break; const f = fi(F, id); if (f.out || f.you || F.plans[id]) continue; autoMinors(F, f); plan(F, id, 'auto'); out.push(id); } return out; }
function plan(F, fid, p) { const f = fi(F, fid); if (!f || f.out || F.done) return 'Not now.'; if (p === 'auto') { if (f.you) autoMinors(F, f); p = autoPlan(F, f); }
  p = Object.assign({ to: f.at }, p); const R = reach(F, f); if (!(p.to in R)) { if (p.strict) return 'You can’t get there from here.'; p.to = f.at; }
  if (p.to !== f.at && full(F, p.to, fid)) { if (p.strict) return 'That spot is full: ' + spot(F, p.to).label + '.'; p.to = f.at; }
  if (p.move) { const M = mv(F, p.move); if (!M || !movesFor(F, f).includes(M)) { if (p.strict) return 'You can’t use that move now.'; p.move = null; } else if (M.kind !== 'self') { const t = fi(F, p.target); if (!t || t.out || t.team === f.team) { if (p.strict) return 'Pick who to hit.'; p.move = null; } } }
  delete p.strict; F.plans[fid] = p; return ''; }
function moveTo(F, f, to, how, ev) { const from = f.at; if (from === to) return; f.at = to; ev.push({ k: 'move', id: f.id, from, to, how, text: f.name + ' ' + ({ fly: 'flies', climb: 'climbs', jump: 'jumps', ramp: 'drives up the ramp', walk: 'moves' }[how] || 'moves') + ' to the ' + spot(F, to).label + '.' }); if (how === 'climb') say(F, 'climb', { name: f.name }); if (how === 'fly') say(F, 'fly', { name: f.name }); }
function knock(F, f, t, kind, ev) {   // throw or shove: to a spot below or beside, a hazard if one's handy
  const L = legOf(F, t); if (t.r.anchor || (kind === 'shove' && L.heavy)) { ev.push({ k: 'hold', id: t.id, text: t.name + ' doesn’t budge.' }); return; }
  const here = spot(F, t.at), opts = linksOf(F, t.at).map(l => spot(F, l.to)).filter(s => s.tier <= here.tier && s.id !== f.at); if (!opts.length) return;
  opts.sort((a, b) => (b.hazard ? 10 : 0) - (a.hazard ? 10 : 0) || a.tier - b.tier); const to = opts[0], drop = here.tier - to.tier, from = t.at; t.at = to.id;
  ev.push({ k: kind, id: f.id, target: t.id, from, to: to.id, text: f.name + (kind === 'throw' ? ' throws ' : ' shoves ') + t.name + ' to the ' + to.label + '.' }); if (to.hazard) { f.hype = clamp(f.hype + F.P.crowdHype.throwHazard, 0, 100); say(F, 'throw', { name: f.name, target: t.name, spot: to.label }); }
  if (drop > 0 && !L.fly) { const d = Math.round(drop * Q(F).fallPerTier); hurt(F, t, d, ev); ev.push({ k: 'fall', id: t.id, dmg: d, text: t.name + ' falls and takes ' + d + '.' }); say(F, 'fall', { name: t.name }); } }
function hurt(F, t, d, ev, by) { t.hp = Math.max(0, t.hp - d); if (t.hp <= 0 && !t.out) { t.out = true; t.koBy = by ? by.id : null; if (by) by.hype = clamp(by.hype + F.P.crowdHype.ko, 0, 100); ev.push({ k: 'ko', id: t.id, by: by ? by.id : null, text: t.name + ' is down.' }); say(F, 'ko', { name: t.name }); } }
function resolve(F) { if (F.done) return []; const ev = [], q = Q(F), H = F.P.crowdHype;
  for (const id of F.order) { const f = fi(F, id); if (!f.out && !F.plans[id]) { autoMinors(F, f); plan(F, id, 'auto'); } }
  for (const f of live(F)) for (const m of F.minors[f.id] || []) ev.push({ k: 'minor', id: f.id, minor: m, text: f.name + ': ' + F.P.minor.find(x => x.id === m).label.toLowerCase() + '.' });
  for (const f of live(F)) if (f.r.vent) say(F, 'vent', { name: f.name });
  for (const id of F.order) { const f = fi(F, id); if (f.out) continue; const p = F.plans[id], M = p.move ? mv(F, p.move) : null, R = reach(F, f);
    if (p.to !== f.at) { if (full(F, p.to, f.id) && live(F).filter(x => x.at === p.to && x.id !== f.id).length >= (spot(F, p.to).cap || 1)) ev.push({ k: 'blocked', id: f.id, text: f.name + ' can’t get onto the ' + spot(F, p.to).label + ': it’s full.' }); else moveTo(F, f, p.to, R[p.to] || 'walk', ev); }
    if (!M) continue; if (M.once) f.used[M.id] = true;
    if (M.kind === 'self') { if (M.heal) f.hp = Math.min(f.hpMax, f.hp + M.heal); if (M.evade) f.r.evade = true; if (M.anchor) f.r.anchor = true; if (M.smoke) f.r.smoke = true; if (M.block) f.r.block = true;
      ev.push({ k: 'self', id: f.id, move: M.id, anim: M.anim, text: f.name + ' uses ' + M.label + '.' }); continue; }
    const t = fi(F, p.target); const from = f.at;
    if (!t || t.out) { ev.push({ k: 'miss', id: f.id, move: M.id, anim: M.anim, text: f.name + '’s ' + M.label + ' has nobody to hit.' }); continue; }
    if (!inRange(F, f, from, t, M)) { ev.push({ k: 'miss', id: f.id, target: t.id, move: M.id, anim: M.anim, why: 'range', text: f.name + '’s ' + M.label + ' can’t reach ' + t.name + ' (on the ' + spot(F, t.at).label + ').' }); f.hype = clamp(f.hype + H.miss, 0, 100); continue; }
    f.heat = clamp(f.heat + (M.heat || 0), 0, 150); const ch = hitChance(F, f, t, M, from), d = dmgOf(F, f, t, M, from), up = spot(F, from).tier - spot(F, t.at).tier;
    if (M.kind === 'drop') { const old = f.at; f.at = t.at; ev.push({ k: 'move', id: f.id, from: old, to: t.at, how: 'drop', text: f.name + ' drops from the ' + spot(F, old).label + '.' }); }
    if (rng(F) >= ch) { ev.push({ k: 'miss', id: f.id, target: t.id, move: M.id, anim: M.anim, text: f.name + '’s ' + M.label + ' misses ' + t.name + (t.r.evade ? ' (evaded)' : t.r.smoke ? ' (lost in the smoke)' : '') + '.' }); say(F, 'miss', { name: f.name, move: M.label }); f.hype = clamp(f.hype + H.miss, 0, 100); f.boost = 0; continue; }
    if (t.r.block) { t.r.block = false; ev.push({ k: 'block', id: t.id, target: f.id, anim: 'shield', text: t.name + '’s shield wall stops it and hits back for 8.' }); hurt(F, f, 8, ev, t); f.boost = 0; continue; }
    hurt(F, t, d, ev, f); f.boost = 0; f.hype = clamp(f.hype + H.hit + (d >= 12 ? H.bigHit : 0) + (up > 0 ? H.height : 0), 0, 100);
    ev.push({ k: 'hit', id: f.id, target: t.id, move: M.id, anim: M.anim, dmg: d, up, text: f.name + '’s ' + M.label + ' hits ' + t.name + ' for ' + d + (up > 0 ? ' (from above)' : '') + '.' }); say(F, 'hit', { name: f.name, target: t.name, move: M.label });
    if (t.out) continue; if (M.stun) t.stun = true; if (M.shred) t.shred += M.shred; if (M.loosen && rng(F) < 0.35) { const L0 = t.moves.filter(x => x !== 'strike' && !t.loose[x]); if (L0.length) { const lm = pick(F, L0); t.loose[lm] = true; ev.push({ k: 'loose', id: t.id, move: lm, text: 'That knocked ' + t.name + '’s ' + mv(F, lm).label + ' loose for the fight.' }); } }
    if (M.throw) knock(F, f, t, 'throw', ev); if (M.shove) knock(F, f, t, 'shove', ev); }
  // the end of the round: hazards, heat, the crowd
  for (const f of live(F)) { const s = spot(F, f.at), L = legOf(F, f); if (!s.hazard) continue; let d = 0;
    if (s.hazard === 'grinder' && !L.float) d = q.grinderDmg; if (s.hazard === 'shock' && !L.float) d = q.shockDmg; if (s.hazard === 'flame' && F.round % q.flameEvery === 0) d = q.flameDmg;
    if (d) { ev.push({ k: 'hazard', id: f.id, spot: s.id, hazard: s.hazard, dmg: d, text: 'The ' + s.label + ' gets ' + f.name + ' for ' + d + '.' }); say(F, 'hazard', { name: f.name, spot: s.label }); hurt(F, f, d, ev); } }
  if (F.round % q.flameEvery === 0) ev.push({ k: 'flames', text: 'The flame vents erupt.' });
  for (const f of live(F)) { if (f.heat >= q.heatMax) { ev.push({ k: 'overheat', id: f.id, dmg: q.overheatDmg, text: f.name + ' overheats and takes ' + q.overheatDmg + '.' }); say(F, 'overheat', { name: f.name }); f.heat = 60; hurt(F, f, q.overheatDmg, ev); }
    f.heat = Math.max(0, f.heat - q.coolPerRound); f.hype = clamp(f.hype - q.hypeDecay, 0, 100); }
  for (const f of live(F)) if (f.hype >= q.hypeGift) { const G = F.P.gifts, g = f.hp / f.hpMax < 0.5 ? G.find(x => x.heal) : f.heat > 60 ? G.find(x => x.heat) : pick(F, G.filter(x => x.boost));
    if (g.heal) f.hp = Math.min(f.hpMax, f.hp + g.heal); if (g.heat) f.heat = Math.max(0, f.heat + g.heat); if (g.boost) f.boost = g.boost; f.hype -= q.giftCost;
    ev.push({ k: 'gift', id: f.id, gift: g.id, text: 'The crowd loves ' + f.name + ': in comes ' + g.label + '! ' + g.about }); say(F, 'gift', { name: f.name, gift: g.label }); }
  for (const f of F.fighters) { f.r = {}; f.ticks = f.stun ? 0 : q.ticks + (Object.values(f.build.parts || {}).includes('core_overclock') ? 1 : 0); f.stun = false; }
  F.plans = {}; F.minors = {};
  const teams = [...new Set(live(F).map(f => f.team))];
  if (teams.length <= 1 || F.round >= q.rounds) { F.done = true; F.winner = teams.length === 1 ? teams[0] : bestTeam(F); const w = live(F).filter(f => f.team === F.winner)[0] || F.fighters.find(f => f.team === F.winner);
    ev.push({ k: 'win', team: F.winner, text: (w ? w.name : 'Someone') + (F.round >= q.rounds && teams.length > 1 ? ' wins on points.' : ' wins.') }); say(F, 'win', { name: w ? w.name : '' }); }
  else { F.round++; rollOrder(F); }
  return ev; }
function bestTeam(F) { const by = {}; for (const f of F.fighters) by[f.team] = (by[f.team] || 0) + (f.out ? 0 : f.hp / f.hpMax); return Object.entries(by).sort((a, b) => b[1] - a[1])[0][0]; }
function result(F, me) { const f = fi(F, me) || F.fighters.find(x => x.you); const won = F.done && f && String(F.winner) === String(f.team);
  return { done: F.done, result: won ? 'won' : 'lost', rounds: F.round, myHp: f ? f.hp : 0, hype: f ? f.hype : 0, myOut: f ? f.out : true, disabled: F.fighters.filter(x => x.out && x.team !== (f || {}).team).map(x => ({ name: x.name })),
    order: F.fighters.map(x => ({ id: x.id, name: x.name, team: x.team, hp: x.hp, hpMax: x.hpMax, out: x.out, you: x.you })) }; }
const API = { create, preview, plan, minor, resolve, result, autoPlan, autoMinors, planAhead, reach, spot, pos, statsOf, LEGKEY };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PITFIGHT = API;
})(typeof window !== 'undefined' ? window : globalThis);
