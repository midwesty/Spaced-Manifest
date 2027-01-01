/* SPACED: Manifest — turn-based battles (v0.125, Stage 1: single player).
   A self-contained, seeded engine: the same setup and the same choices always give the same fight.
   It never touches the main game; the game builds a setup from the ship, and takes the result back afterwards.
   Two tracks: Orders run on a visible turn list (each move pushes you back by its cost); Helm moves run on
   your own bar and happen whenever you have a charge. Every number comes from data/battle.json. */
(function (root) {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(B) { let t = (B.rng = (B.rng + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function hstr(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const pick = (B, a) => a[Math.floor(rng(B) * a.length)];

/* ---------- the Sphere: fixed berths in three shells ---------- */
function berths(R) {
  const out = []; let shellIx = 0;
  for (const sh of R.shells) { const n = sh.n, off = shellIx * 0.61;
    for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, rad = Math.sqrt(1 - y * y), th = i * 2.399963 + off;
      const x = Math.cos(th) * rad, z = Math.sin(th) * rad, hi = y > 0.33 ? 'high' : y < -0.33 ? 'low' : 'level';
      out.push({ i: out.length, shell: sh.id, sh: shellIx, x: x * sh.r, y: y * sh.r * 0.8, z: z * sh.r, name: sh.label + ' ' + (i + 1) + ', ' + hi }); }
    shellIx++; }
  for (const b of out) { b.nb = out.filter(o => o !== b).map(o => [o.i, Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z)]).sort((a, c) => a[1] - c[1]).slice(0, R.neighbours).map(x => x[0]); }
  for (const b of out) for (const j of b.nb) if (!out[j].nb.includes(b.i)) out[j].nb.push(b.i);   // both ways
  return out;
}
const pos = (B, s) => B.berths[s.berth];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const alive = B => B.ships.filter(s => !s.down && !s.gone);
const foes = (B, s) => alive(B).filter(o => o.side !== s.side && o.side !== 'neutral' && s.side !== 'neutral');
const friends = (B, s) => alive(B).filter(o => o.side === s.side);
const shipById = (B, id) => B.ships.find(s => s.id === id);

/* v0.387: a battle with rules of its own on top (the Graveyard hunt, js/hunt.js). B.x is its data, XR[id] what it does; every other battle has neither */
const XR = {}, xr = (B, f) => (B.x && XR[B.x.id] && XR[B.x.id][f]) || null;
/* ---------- making a battle ---------- */
function create(setup, D) {
  const BD = D.battle, R = BD.rules, B = { v: 1, seed: setup.seed >>> 0, rng: (setup.seed >>> 0) || 7, R, berths: berths(R), ships: [], log: [], round: 0, ev: 0, over: null, waiting: null, queued: {}, intent: {}, stats: {}, heals: {}, sys: setup.system || null, crew: setup.crew || {}, tier: setup.tier || 1, faction: null, opening: null };
  Object.defineProperty(B, 'D', { value: D, enumerable: false, writable: true });
  // opening roll
  const ops = BD.openings, tot = ops.reduce((a, o) => a + o.w, 0); let r = rng(B) * tot * (1 - Math.min(0.3, (setup.gale.sensors || 0) / 200)); B.opening = ops[0];
  if (setup.opening) B.opening = ops.find(o => o.id === setup.opening) || ops[0]; else for (const o of ops) { if ((r -= o.w) < 0) { B.opening = o; break; } }
  // our ship
  const mkGale = (g, id) => { const gs = { id, side: 'us', you: true, owner: g.owner || null, ownerName: g.ownerName || null, name: g.name, cls: g.cls || 'gale', icon: g.cls === 'craft' ? '▲' : '⛵', size: g.size || 2.2, craftId: g.craftId, craftCls: g.craftCls, mods: g.mods, hullMax: g.hull, hull: Math.min(g.hull, g.hullNow != null ? g.hullNow : g.hull), shMax: g.shield, sh: g.shield, guns: g.guns, acc: 1, speed: g.speed || 1, heat: 0, pips: Object.assign({}, R.pipPresets[0]), pipPreset: 'balanced', facing: null, shieldTo: null, effects: {}, immune: {}, rooms: g.rooms || {}, sensors: g.sensors || 0, mass: g.mass || 0, helm: { bar: 0, charges: 1 }, picket: false, colors: g.colors || ['#6a6e6a', '#c8402a'], craft: (g.wing != null ? (g.craft || []).filter(c => String(c.id) === String(g.wing)) : (g.craft || [])).slice(), ammo: Object.assign({}, g.ammo || {}), used: {}, revives: 0 };
  if (g.preset) { const pp = R.pipPresets.find(x => x.id === g.preset); if (pp) { gs.pips = { w: pp.w, s: pp.s, e: pp.e, n: pp.n }; gs.pipPreset = pp.id; } }
  return gs; };
  const gs = mkGale(setup.gale, 'gale');
  B.ships.push(gs);
  (setup.allies || []).forEach((a, k) => B.ships.push(mkGale(a, 'p' + (k + 1))));   // v0.135: fleet mates' Gales in a multiplayer battle
  B.np = 1 + (setup.allies || []).length;
  // enemies
  const fac = BD.factions.find(f => f.id === setup.faction) || pick(B, BD.factions.filter(f => !f.special));   /* hunters and patrols only come when called */ B.faction = fac.id; const tier = BD.tiers[clamp((setup.tier || 1) - 1, 0, BD.tiers.length - 1)];
  const want = setup.count || (tier.count[0] + Math.floor(rng(B) * (tier.count[1] - tier.count[0] + 1)) + (setup.squad ? 0 : (setup.allies || []).length * (BD.rules.perAlly || 2)));
  const names = fac.names.slice(); let k = 0;
  const addFoe = (C, nm, cond) => { B.ships.push({ id: 'e' + B.ships.length, side: 'them', name: 'the ' + nm, cls: C.id, icon: C.icon, size: C.size, faction: fac.id, people: fac.people || null, personality: fac.personality, hullMax: Math.round(C.hull * tier.mul), hull: Math.round(C.hull * tier.mul), shMax: Math.round(C.shield * tier.mul), sh: Math.round(C.shield * tier.mul), guns: C.guns * tier.mul, acc: C.acc, speed: C.speed, missiles: C.missiles || 0, launches: C.launches || 0, heat: 0, pips: Object.assign({}, R.pipPresets[0]), facing: 'gale', shieldTo: 'gale', effects: {}, immune: {}, ai: C.ai, ram: C.ram ? C.ram * tier.mul : 0, healPow: C.heal || 0, helm: { bar: 0, charges: 0 }, colors: fac.colors, craftCls: C.craft }); if (cond) { const f = B.ships[B.ships.length - 1]; f.hull = Math.max(1, Math.round(f.hullMax * cond / 100)); } };
  for (const F of setup.foes || []) { const C = BD.classes.find(c => c.id === F.cls) || BD.classes[0], nm = setup.foeName && !k ? String(setup.foeName).replace(/^the /i, '') : names.length ? names.splice(Math.floor(rng(B) * names.length), 1)[0] : C.label + ' ' + (k + 1); k++; addFoe(C, nm, F.cond); }   // v0.347: the ships our scouts counted
  if (!(setup.foes || []).length) while (B.ships.filter(s => s.side === 'them').length < want) { const C = BD.classes.find(c => c.id === (setup.classes ? setup.classes[k % setup.classes.length] : pick(B, fac.classes))) || BD.classes[0]; k++;
    const n = C.pack[0] + Math.floor(rng(B) * (C.pack[1] - C.pack[0] + 1));
    for (let i = 0; i < n && B.ships.filter(s => s.side === 'them').length < want; i++) { const nm = setup.foeName && !B.ships.some(s => s.side === 'them') ? String(setup.foeName).replace(/^the /i, '') : names.length ? names.splice(Math.floor(rng(B) * names.length), 1)[0] : C.label + ' ' + (k + i);   // v0.163: the raider we hailed leads
      addFoe(C, nm); } }
  // v0.128: the mission
  const MS = BD.missions || []; let mi = MS.find(m => m.id === setup.mission); if (setup.mission === 'any' && MS.length) { const tw = MS.reduce((a, m) => a + m.w, 0); let rr = rng(B) * tw; for (const m of MS) if ((rr -= m.w) < 0) { mi = m; break; } }
  B.mission = mi ? mi.id : 'skirmish'; const MI = mi || {};
  if (B.mission === 'flagship') { const fl = B.ships.filter(s => s.side === 'them').sort((a, c) => c.hullMax - a.hullMax)[0]; if (fl) { fl.flag = true; fl.hullMax = fl.hull = Math.round(fl.hullMax * MI.bossMul); fl.shMax = fl.sh = Math.round(fl.shMax * MI.bossMul); fl.name = fl.name.replace(/^the /, 'the flagship '); fl.size *= 1.25; const BO = BD.bosses; if (BO && (setup.tier || 1) >= BO.fromTier) { fl.boss = true; fl.resolve = fl.resolveMax = (BO.resolve || {})[String(setup.tier || 1)] || 1; fl.phase = 0; fl.gunsBase = fl.guns; } } }
  if (B.mission === 'escort') { const nm = MI.names.slice(); for (let i = 0; i < MI.convoy; i++) B.ships.push({ id: 'n' + i, side: 'us', convoy: true, name: 'the freighter ' + (nm.length ? nm.splice(Math.floor(rng(B) * nm.length), 1)[0] : 'Freighter ' + (i + 1)), cls: 'freighter', icon: '📦', size: 1.6, hullMax: Math.round(MI.convoyHull * tier.mul), hull: Math.round(MI.convoyHull * tier.mul), shMax: MI.convoyShield, sh: MI.convoyShield, guns: 0, acc: 1, speed: 0.8, heat: 0, pips: Object.assign({}, R.pipPresets[0]), effects: {}, immune: {}, helm: { bar: 0, charges: 0 }, colors: ['#8a8f86', '#d9b44a'], craftCls: 'freighter' }); }
  if (B.mission === 'holdout') B.hold = { rounds: MI.rounds, every: MI.every, next: MI.every };
  place(B);
  if (B.mission === 'wreck') { const free = B.berths.filter(b => b.shell !== 'outer' && !B.ships.some(x => x.berth === b.i)); for (let i = 0; i < MI.wrecks && free.length; i++) { const b = free.splice(Math.floor(rng(B) * free.length), 1)[0]; B.ships.push({ id: 'x' + i, side: 'neutral', wreck: true, name: 'a wreck', cls: 'wreck', icon: '⛬', size: 1.8, hullMax: MI.wreckHull, hull: MI.wreckHull, shMax: 0, sh: 0, guns: 0, acc: 1, speed: 1, heat: 0, pips: Object.assign({}, R.pipPresets[0]), effects: {}, immune: {}, helm: { bar: 0, charges: 0 }, colors: ['#4a4c4a', '#6b5a4a'], craftCls: 'freighter', berth: b.i }); } }
  // turn clock: lower 'next' acts first
  for (const s of B.ships) s.next = s.wreck ? Infinity : Math.round(R.baseCT / s.speed * (0.4 + rng(B) * 0.6));
  if (B.opening.id === 'surprise') for (const s of B.ships) { if (s.side === 'us') s.next = 0; else s.next += R.baseCT * 0.6; }
  if (B.opening.id === 'ambushed') for (const s of B.ships) { if (s.side === 'them') s.next = Math.round(s.next * 0.3); else s.next += R.baseCT * 0.6; }
  for (const s of B.ships) { B.stats[s.id] = { dealt: 0, taken: 0, healed: 0, effects: 0, covered: 0, systems: [], streak: 0, best: 0 }; if (s.side === 'them') planIntent(B, s); }
  if (setup.x) { B.x = JSON.parse(JSON.stringify(setup.x)); if (xr(B, 'setup')) xr(B, 'setup')(B, setup); face(B, gs); return B; }
  face(B, gs); log(B, gs, 'Battle stations. ' + B.opening.label + ': ' + B.opening.about + ' ' + foes(B, gs).length + ' ships: ' + (BD.factions.find(f => f.id === B.faction) || {}).label + '.' + (mi && B.mission !== 'skirmish' ? ' ' + mi.icon + ' ' + mi.label + ': ' + mi.about : ''), 'info');
  return B;
}
function place(B) {
  const bs = B.berths, mid = bs.filter(b => b.shell === 'middle'), inner = bs.filter(b => b.shell === 'inner'), outer = bs.filter(b => b.shell === 'outer'), used = new Set(), take = (list, key) => { const b = list.filter(x => !used.has(x.i)).sort(key)[0]; if (b) used.add(b.i); return b ? b.i : null; };
  const us = B.ships.filter(s => s.side === 'us'), them = B.ships.filter(s => s.side === 'them'), op = B.opening.id;
  for (const s of us) s.berth = take(mid, (a, c) => a.x - c.x);
  them.forEach((s, i) => { const flip = op === 'surrounded' ? i % 2 === 1 : op === 'ambushed'; s.berth = take(i % 3 === 2 ? inner : mid.concat(outer), flip ? (a, c) => (a.x - c.x) : (a, c) => (c.x - a.x)); if (s.berth == null) s.berth = take(bs, (a, c) => c.x - a.x); });
}
function face(B, s) { const f = foes(B, s); if (!f.length) return; const p = pos(B, s); const n = f.slice().sort((a, c) => dist(p, pos(B, a)) - dist(p, pos(B, c)))[0]; if (!s.facing) s.facing = n.id; if (!s.shieldTo) s.shieldTo = n.id; }

/* ---------- reading the battle ---------- */
function turnOrder(B, n) {   // the next n turns, as the clock stands (each ship listed again after its usual cost)
  const sim = alive(B).filter(s => s.next !== Infinity).map(s => ({ id: s.id, next: s.next, cost: B.R.baseCT / (speedOf(B, s)) })), out = [];
  for (let k = 0; k < (n || B.R.orderAhead) && sim.length; k++) { sim.sort((a, c) => a.next - c.next || (a.id < c.id ? -1 : 1)); const x = sim[0]; out.push(x.id); x.next += x.cost; }
  return out;
}
function current(B) { const a = alive(B).filter(s => s.next !== Infinity); if (!a.length) return null; return a.sort((x, y) => x.next - y.next || (x.id < y.id ? -1 : 1))[0]; }
function speedOf(B, s) { const P = B.R.pip; let v = s.speed * (1 + P.speedPer * ((s.pips.e || 1) - 1)); if (s.side === 'us' && s.mass > B.R.burnHeavyMass) v *= 0.9; return Math.max(0.3, v); }
function tierFor(B, viewer, s) { if (s.side === viewer.side) return 4; let t = 1 + (viewer.sensors >= 10) + (viewer.sensors >= 20) + (viewer.sensors >= 35); if ((viewer.pips.n || 1) >= 3) t++; if ((B.scanned || {})[s.id]) t = 4; if ((B.fields || []).some(f => f.kind === 'fog' && f.turns > 0 && f.berth === s.berth)) t = 1; return clamp(t, 1, 4); }
function card(B, viewerId, id) {   // what we know about a ship (sensor tier decides how much)
  const v = shipById(B, viewerId), s = shipById(B, id); if (!s || !v) return null; const t = tierFor(B, v, s), C = (B.D || {}).classes;
  const out = { id: s.id, name: s.name, side: s.side, cls: s.cls, icon: s.icon, tier: t, berth: B.berths[s.berth] ? B.berths[s.berth].name : '', down: !!s.down, effects: Object.keys(s.effects).filter(k => s.effects[k] > 0) };
  if (t >= 2 || s.side === v.side) Object.assign(out, { hull: Math.max(0, Math.round(s.hull)), hullMax: s.hullMax, sh: Math.round(s.sh), shMax: s.shMax });
  if (t >= 3 || s.side === v.side) Object.assign(out, { heat: Math.round(s.heat), guns: Math.round(s.guns), facing: s.facing, shieldTo: s.shieldTo, personality: s.personality || null });
  if (t >= 4 && B.intent[s.id]) out.intent = B.intent[s.id];
  return out;
}
function reach(B, s, hops) {   // berths a Burn can end in: along neighbours, passing taken berths but never stopping in one
  const taken = new Set(alive(B).filter(o => o !== s).map(o => o.berth)), seen = new Map([[s.berth, 0]]), q = [s.berth];
  while (q.length) { const b = q.shift(), d = seen.get(b); if (d >= hops) continue; for (const nb of B.berths[b].nb) if (!seen.has(nb)) { seen.set(nb, d + 1); q.push(nb); } }
  return [...seen.entries()].filter(([b]) => b !== s.berth && !taken.has(b)).map(([b, d]) => ({ berth: b, hops: d, name: B.berths[b].name }));
}
function hopsOf(B, s, m) { return Math.max(1, ((m && m.hops) || 0) + B.R.burnHops + ((s.pips.e || 1) >= 3 ? 1 : 0) - (s.mass > B.R.burnHeavyMass ? 1 : 0)); }
function movesOf(B, s, D) {   // which Orders this ship has, and why any are greyed out
  const out = []; for (const m of D.battle.orders) { let why = '';
    if (m.needs) { const rs = (s.rooms || {})[m.needs] || []; if (!rs.length) continue; if (!rs.some(r => r.crew)) why = m.needs === 'keel_lance' ? 'Needs gun crew assigned to fire.' : 'Nobody is assigned to the ' + (D.room[m.needs] ? D.room[m.needs].label.toLowerCase() : m.needs) + '.'; else if (m.mk && !rs.some(r => r.mk >= m.mk)) continue; }
    if (m.kind === 'withdraw' && B.berths[s.berth].shell !== 'outer') why = 'Only from the outer shell.';
    if (m.kind === 'withdraw' && s.withdrawing != null) why = 'Pulling out: ' + s.withdrawing + ' more turn' + (s.withdrawing === 1 ? '' : 's') + '.';   // v0.135: choosing it again used to restart the countdown
    if ((m.kind === 'move' || m.kind === 'withdraw') && (s.effects.anchored || 0) > 0) why = 'Anchored: you can’t move.';
    if (m.close && !foes(B, s).some(o => byUs(B, s, o))) why = 'No enemy close enough: Burn in closer first.';
    if (m.kind === 'lance' && s.lance) why = 'Already charging.';
    if (m.kind === 'interpose' && !friends(B, s).some(o => o !== s)) why = 'No ally here to cover.';
    if (m.ammo && !((s.ammo || {})[m.ammo] > 0)) why = 'None left: fabricate more before a fight.';
    if (m.kind === 'launch' && (!s.craft || !s.craft.length || B.ships.some(o => o.wingOf === s.id && !o.down))) why = s.craft && s.craft.length ? 'Your wingmate is already out.' : 'No ready craft to launch.';
    out.push({ id: m.id, label: m.label, kind: m.kind, about: m.about, why, needsTarget: ['attack', 'scan', 'debuff', 'heal', 'tractor', 'harpoon', 'lance', 'aegis', 'interpose', 'lock'].includes(m.kind) && m.shape !== 'all', ammo: m.ammo ? (s.ammo || {})[m.ammo] || 0 : null, needsBerth: m.kind === 'move' || m.kind === 'field' }); }
  return out;
}
const CLOSE = 13, byUs = (B, a, b) => dist(pos(B, a), pos(B, b)) <= CLOSE || B.berths[a.berth].nb.includes(b.berth);   // v0.389: every neighbouring berth is close enough to ram, above and below included
function targetsFor(B, s, moveId, D) { const m = D.battle.orders.find(x => x.id === moveId); if (!m) return []; if (m.kind === 'interpose') return friends(B, s).filter(o => o !== s); if (m.kind === 'heal' || m.kind === 'aegis') return friends(B, s).filter(o => m.kind === 'aegis' || !o.wingOf || o.hull < o.hullMax); const f = foes(B, s); return m.close ? f.filter(o => byUs(B, s, o)) : f; }
function fieldBerths(B, s) { const seen = new Map([[s.berth, 0]]), q = [s.berth]; while (q.length) { const b = q.shift(), d = seen.get(b); if (d >= 4) continue; for (const nb of B.berths[b].nb) if (!seen.has(nb)) { seen.set(nb, d + 1); q.push(nb); } }
  return [...seen.keys()].filter(b => b !== s.berth).map(b => ({ berth: b, hops: seen.get(b), name: B.berths[b].name, who: (alive(B).find(o => o.berth === b) || {}).name || null })); }

/* ---------- the log and events (the UI animates events and reads the log) ---------- */
function log(B, s, text, kind, extra) { const e = Object.assign({ i: B.ev++, round: B.round, who: s ? s.id : null, side: s ? s.side : null, text, kind: kind || 'info' }, extra || {}); B.log.push(e); if (B.log.length > 400) B.log.splice(0, B.log.length - 400); return e; }
function callout(B, role, key, D) { const ppl = (B.crew[role] || []).concat(B.crew.bridge || []), lines = (D.battle.callouts[key] || []); if (!ppl.length || !lines.length) return null; const h = hstr(B.seed + ':' + B.ev + ':' + key); return { who: ppl[h % ppl.length], line: lines[(h >>> 8) % lines.length] }; }

/* ---------- combat ---------- */
function shellOf(B, s) { return B.R.shells.find(x => x.id === B.berths[s.berth].shell); }
function blocker(B, a, t) {   // the first ship sitting in the line of fire, if any
  const fl = (B.x && B.x.flat) || 1, at = s => { const p = pos(B, s); return fl === 1 ? p : { x: p.x, y: p.y * fl, z: p.z }; }, A = at(a), T = at(t), L = dist(A, T) || 1; let best = null, bk = 1;   // flat: measured the way it's drawn, so what you see in the way is in the way
  for (const o of alive(B)) { if (o === a || o === t) continue; const P = at(o), k = ((P.x - A.x) * (T.x - A.x) + (P.y - A.y) * (T.y - A.y) + (P.z - A.z) * (T.z - A.z)) / (L * L); if (k <= 0.05 || k >= 0.95) continue;
    const C = { x: A.x + (T.x - A.x) * k, y: A.y + (T.y - A.y) * k, z: A.z + (T.z - A.z) * k }; if (dist(C, P) < ((B.x && B.x.block) || B.R.blockRadius) && k < bk) { bk = k; best = o; } }
  return best;
}
function cloudFor(B, t) { return (B.clouds || []).find(c => c.hp > 0 && c.turns > 0 && c.side === t.side && (c.berth === t.berth || B.berths[t.berth].nb.includes(c.berth))); }
function missileHit(B, a, t, base) { const c = cloudFor(B, t); if (c) { c.hp--; return { target: t.id, miss: true, flak: true, cloud: c.id }; } return hitOne(B, a, t, base, {}); }
function facingMul(B, t, a) { const F = B.R.facing, f = t.facing && shipById(B, t.facing); if (!f || f.down) return F.broadside; const T = pos(B, t), v1 = [pos(B, f).x - T.x, pos(B, f).y - T.y, pos(B, f).z - T.z], v2 = [pos(B, a).x - T.x, pos(B, a).y - T.y, pos(B, a).z - T.z];
  const c = (v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1); return c >= F.cosBow ? F.bow : c <= F.cosStern ? F.stern : F.broadside; }
function hitOne(B, a, t, base, o) {   // one shot: aim, shields, facing, brace; returns the record
  const R = B.R, P = R.pip, sa = shellOf(B, a), st = shellOf(B, t), D = B.D;
  let acc = R.baseAcc * a.acc * sa.acc * (1 + P.accPer * ((a.pips.n || 1) - 1)) * (a.effects.jammed > 0 ? 0.75 : 1) - Math.min(R.dodgeCap, P.dodgePer * ((t.pips.e || 1) - 1) + (t.cls === 'skiff' ? 0.06 : 0));
  if (o.sure) acc = 1; const rec = { target: t.id, dmg: 0, sh: 0, crit: false, miss: false };
  if (rng(B) > acc) { rec.miss = true; return rec; }
  if (!o.heal && (t.effects.guarded || 0) > 0 && t.guardBy) { const gd = shipById(B, t.guardBy); if (gd && !gd.down && gd !== a && dist(pos(B, gd), pos(B, t)) <= CLOSE) { rec.covered = t.id; rec.target = gd.id; t = gd; } }
  if (t.picket && !o.heal) { t.picket = false; rec.picket = true; return rec; }
  let dmg = base * (P.dmgBase + P.dmgPer * (a.pips.w || 1)) * ((sa.range + st.range) / 2) * (t.effects.marked > 0 ? R.marked : 1);
  if (rng(B) < R.baseCrit + P.critPer * ((a.pips.n || 1) - 1)) { dmg *= R.critMul; rec.crit = true; }
  const f = t.effects.exposed > 0 && t.shieldTo !== a.id ? 0 : t.shieldTo == null ? 0.75 : t.shieldTo === a.id ? 1 : R.shieldOff, abs = Math.min(t.sh, dmg * f);
  t.sh -= abs; let hull = (dmg - abs) * facingMul(B, t, a) * (t.braced ? R.brace : 1) * (!t.braced && B.ships.some(w => !w.down && w !== t && w.side === t.side && (w.effects.bulwark || 0) > 0 && dist(pos(B, w), pos(B, t)) <= CLOSE) ? R.brace : 1); hull = Math.round(hull * 10) / 10;
  t.hull -= hull; rec.dmg = Math.round(hull); rec.sh = Math.round(abs); B.stats[a.id].dealt += hull + abs; B.stats[t.id].taken += hull + abs;
  if (xr(B, 'hit')) xr(B, 'hit')(B, a, t, hull + abs); if (t.hull <= 0 && !t.down) down(B, t, a);
  return rec;
}
/* v0.343: what a shot looks like before you take it, for the screen: chance to hit, and damage if everything lands. Reads the fight, never changes it (no dice) */
function odds(B, sid, moveId, tid) { const s = shipById(B, sid), t = shipById(B, tid), m = B.D.battle.orders.find(x => x.id === moveId); if (!s || !t || !m || !['attack', 'lance'].includes(m.kind)) return null; const R = B.R, P = R.pip, sa = shellOf(B, s), st = shellOf(B, t);
  const acc = m.kind === 'lance' ? 1 : Math.max(0, Math.min(1, R.baseAcc * s.acc * sa.acc * (1 + P.accPer * ((s.pips.n || 1) - 1)) * (s.effects.jammed > 0 ? 0.75 : 1) - Math.min(R.dodgeCap, P.dodgePer * ((t.pips.e || 1) - 1) + (t.cls === 'skiff' ? 0.06 : 0))));
  let shots = m.shots || 1, base = s.guns * (m.power || 1); if (m.perRoom) { const rs = ((s.rooms || {})[m.perRoom] || []).filter(r => r.crew); shots = Math.max(1, rs.length); base = rs.reduce((a, r) => a + r.out, 0) * s.guns * (m.power || 1) / shots; }
  const f = t.effects.exposed > 0 && t.shieldTo !== s.id ? 0 : t.shieldTo == null ? 0.75 : t.shieldTo === s.id ? 1 : R.shieldOff, one = base * (P.dmgBase + P.dmgPer * (s.pips.w || 1)) * ((sa.range + st.range) / 2) * (t.effects.marked > 0 ? R.marked : 1); let sh = t.sh, tot = 0;
  for (let k = 0; k < shots; k++) { const abs = Math.min(sh, one * f); sh -= abs; tot += abs + (one - abs) * facingMul(B, t, s) * (t.braced ? R.brace : 1); }
  const bl = m.missile || m.kind === 'lance' ? null : blocker(B, s, t); return { hit: acc, shots, dmg: Math.round(tot), blocked: bl ? { name: bl.name, ours: bl.side === s.side } : null, lance: m.kind === 'lance' }; }
function down(B, t, by) { if (xr(B, 'down') && xr(B, 'down')(B, t, by)) return;
  if (t.boss && (t.resolve || 0) > 0) { const BO = B.D.battle.bosses, ph = BO.phases[Math.min(t.phase, BO.phases.length - 1)]; t.resolve--; t.phase++; t.hull = t.hullMax; t.sh = t.shMax; t.guns = t.gunsBase * (ph.guns || 1); t.helmEvery = ph.helmEvery || 0; t.bossTurns = 0; for (const k in t.effects) t.effects[k] = 0;
    log(B, t, '♛ ' + ph.say.replace('{name}', cap(t.name)) + ' ' + ph.label + '.', 'bad', { fx: 'heal', target: t.id, crit: true });
    if (ph.call) for (let i = 0; i < ph.call; i++) { const src = B.ships.find(x => x.side === 'them' && !x.boss); const free = B.berths.filter(b => !alive(B).some(x => x.berth === b.i)); if (!src || !free.length) break;
      const n = Object.assign(JSON.parse(JSON.stringify(src)), { id: 'e' + B.ships.length, name: src.name.replace(/^the /, 'the escort '), down: false, gone: false, hull: src.hullMax, sh: src.shMax, effects: {}, immune: {}, heat: 0, berth: free[Math.floor(rng(B) * free.length)].i, next: t.next + 10 }); B.ships.push(n); B.stats[n.id] = { dealt: 0, taken: 0, healed: 0, effects: 0, covered: 0, systems: [], streak: 0, best: 0 }; planIntent(B, n); log(B, n, '⚠ ' + cap(n.name) + ' answers the call.', 'bad', { fx: 'burn', target: n.id }); }
    return; }
  if (t.you && (t.ammo || {}).revive > 0) { const seq = B.R.revives || [0.5, 0.35, 0.2, 0.05], k = Math.min(t.revives || 0, seq.length - 1); t.hull = Math.round(t.hullMax * seq[k]); t.revives = (t.revives || 0) + 1; t.ammo.revive--; t.used.revive = (t.used.revive || 0) + 1;
    log(B, t, '✚ Revive drones swarm the ' + t.name.replace(/^the /, '') + ': back in the fight at ' + Math.round(seq[k] * 100) + '% hull.', 'good', { fx: 'heal', target: t.id, crit: true, callout: callout(B, 'drone_ops', 'revive', B.D) }); return; }
  t.down = true; t.hull = 0; t.next = Infinity; for (const o of B.ships) if (o.wingOf === t.id && !o.down) { o.down = true; o.next = Infinity; }
  log(B, t, (t.side === 'them' ? '💥 ' : '✖ ') + cap(t.name) + (t.side === 'them' ? ' is disabled and drifting.' : t.wingOf ? ' is knocked out of the fight.' : ' is crippled and drifting.'), t.side === 'them' ? 'good' : 'bad', { fx: 'down', target: t.id }); }
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function addEffect(B, t, id, turns, by) { if (!id || t.down) return false; if ((t.immune[id] || 0) > 0) { log(B, t, cap(t.name) + ' shrugs off ' + (B.D.battle.effects[id] || {}).label + ' (still recovering from the last one).', 'info'); return false; }
  t.effects[id] = Math.max(t.effects[id] || 0, turns); if (id === 'slowed') t.next += B.R.baseCT * 0.5; if (by) B.stats[by.id].effects++; return true; }
function endTurn(B, s, move) {   // the clock, heat, shields and effects after a ship acts
  const R = B.R, m = move || { ct: R.baseCT }; let ct = (m.ct || R.baseCT) + (m.extraCT || 0); if (s.you) for (const c of B.clouds || []) c.turns--;
  s.next += Math.round(ct / speedOf(B, s)); s.heat = Math.max(0, s.heat - R.heat.coolPerTurn); s.sh = Math.min(s.shMax, s.sh + s.shMax * R.pip.regenPer * (s.pips.s || 1) * ((s.effects.aegis || 0) > 0 ? 2 : 1)); for (const f of B.fields || []) if (f.owner === s.id) f.turns--;
  for (const k of Object.keys(s.effects)) if (s.effects[k] > 0) { s.effects[k]--; if (s.effects[k] === 0 && ['stalled', 'jammed', 'slowed'].includes(k)) s.immune[k] = R.immunity + 1; }
  for (const k of Object.keys(s.immune)) if (s.immune[k] > 0) s.immune[k]--;
  // every turn that passes feeds everyone's helm bars a little; enemies act on theirs at once
  for (const o of alive(B)) { if (o.side === 'us' && o.you) { o.helm.bar += R.helm.perTurn; while (o.helm.bar >= 1 && o.helm.charges < R.helm.charges) { o.helm.bar -= 1; o.helm.charges++; } if (o.helm.charges >= R.helm.charges) o.helm.bar = Math.min(o.helm.bar, 0.999); }
    else if (o.side === 'them') { o.helm.bar += R.enemyHelmPerTurn; if (o.helm.bar >= 1) { o.helm.bar -= 1; enemyHelm(B, o); } } }
}
function inField(B, s, why) { const F = B.D.battle.fields; for (const f of B.fields || []) { if (f.turns <= 0 || f.berth !== s.berth) continue; const K = F[f.kind]; if (!K) continue;
    if (K.dmg) { const d = Math.max(1, Math.round(s.hullMax * K.dmg)); s.hull -= d; log(B, s, K.icon + ' ' + cap(s.name) + ' burns in the ' + K.label + ': ' + d + ' hull.', s.side === 'us' ? 'bad' : 'good', { fx: 'breach', target: s.id }); if (s.hull <= 0) { down(B, s); return; } }
    if (K.effect && addEffect(B, s, K.effect, 1)) log(B, s, K.icon + ' ' + cap(s.name) + ' is caught in the ' + K.label + ': ' + (B.D.battle.effects[K.effect] || {}).label + '.', s.side === 'us' ? 'bad' : 'good', { fx: 'stall', target: s.id }); } }
function startTurn(B, s) {   // breach, overheat, stall: things that happen as a ship's turn begins. Returns false if the turn is lost.
  const R = B.R; s.braced = false; inField(B, s); if (s.down) return false;
  if (s.effects.breach > 0) { const d = Math.round(s.hullMax * 0.04); s.hull -= d; log(B, s, cap(s.name) + ' loses ' + d + ' hull to the breach.', s.side === 'us' ? 'bad' : 'good', { fx: 'breach', target: s.id }); if (s.hull <= 0) { down(B, s); return false; } }
  if (s.heat > R.heat.max) { const d = Math.round(s.hullMax * R.heat.overPenalty); s.hull -= d; s.heat = R.heat.ventTo; log(B, s, '♨ ' + cap(s.name) + ' overheats: ' + d + ' hull, and an emergency vent.', s.side === 'us' ? 'bad' : 'good', { fx: 'vent', target: s.id }); if (s.hull <= 0) { down(B, s); return false; } }
  if (s.effects.stalled > 0) { log(B, s, cap(s.name) + ' is stalled and loses the turn.', s.side === 'us' ? 'bad' : 'good', { fx: 'stall', target: s.id }); s.effects.stalled = 0; s.immune.stalled = R.immunity + 1; endTurn(B, s, { ct: R.baseCT * 0.6 }); return false; }
  return true;
}

/* ---------- doing an Order ---------- */
function canOrder(B, sid, o) {
  const s = shipById(B, sid), D = B.D; if (!s || s.down || B.over) return 'Not now.'; const m = D.battle.orders.find(x => x.id === o.move); if (!m) return 'Pick an order.';
  const mv = movesOf(B, s, D).find(x => x.id === m.id); if (!mv) return 'This ship can’t do that.'; if (mv.why) return mv.why;
  if (mv.needsTarget) { const t = shipById(B, o.target); if (!t || t.down || t.gone) return 'Pick a target.'; if (!targetsFor(B, s, m.id, D).includes(t)) return 'Not a valid target.'; }
  if (mv.needsBerth && m.kind === 'field' && !fieldBerths(B, s).some(r => r.berth === o.berth)) return 'Pick a berth within 4 hops.';
  if (mv.needsBerth && m.kind === 'move' && !reach(B, s, hopsOf(B, s, m)).some(r => r.berth === o.berth)) return 'Pick a free berth within ' + hopsOf(B, s, m) + ' hops.';
  return '';
}
function order(B, sid, o) {   // queue an Order for this ship; it runs on its turn (or now, if it's already waiting)
  const why = canOrder(B, sid, o); if (why) return why; B.queued[sid] = Object.assign({}, o); if (!B.playing) (B.rec = B.rec || []).push({ n: B.acts || 0, k: 'o', s: sid, o: Object.assign({}, o) }); return '';
}
function act(B, s, o) {
  const D = B.D, m = D.battle.orders.find(x => x.id === o.move), t = o.target ? shipById(B, o.target) : m.shape === 'all' ? foes(B, s)[0] : null, out = { move: m.id, kind: m.kind, fx: m.fx, who: s.id, target: t ? t.id : null, hits: [] };
  const say = (role, key) => { const c = s.side === 'us' ? callout(B, role, key, D) : null; return c ? { callout: c } : {}; };
  const role = (D.battle.roles || {})[m.id] || 'bridge';
  if (m.kind === 'attack') {
    let shots = m.shots || 1, base = s.guns * (m.power || 1); if (m.perRoom) { const rs = ((s.rooms || {})[m.perRoom] || []).filter(r => r.crew); shots = Math.max(1, rs.length); base = rs.reduce((a, r) => a + r.out, 0) * s.guns * (m.power || 1) / shots; }
    const tgts = m.shape === 'all' ? foes(B, s) : m.shape === 'spread' ? [t].concat(foes(B, s).filter(o => o !== t && B.berths[t.berth].nb.includes(o.berth))) : [t];
    if (m.ammo) { s.ammo[m.ammo]--; s.used[m.ammo] = (s.used[m.ammo] || 0) + 1; }
    for (const tg of tgts) for (let k = 0; k < shots; k++) { if (tg.down) break; if (m.missile) { const r = missileHit(B, s, tg, base); out.hits.push(r); if (!r.miss && m.effect) addEffect(B, tg, m.effect, m.turns, s); continue; } const bl = blocker(B, s, tg); let real = tg;
      if (bl) { if (bl.side === s.side) { out.hits.push({ target: tg.id, blocked: bl.id, miss: true }); continue; } real = bl; }
      const r = hitOne(B, s, real, base * (tg === t ? 1 : 0.6), {}); if (bl) r.blockedFor = tg.id; out.hits.push(r); if (!r.miss && m.effect) addEffect(B, real, m.effect, m.turns, s); }
    s.heat += m.heat || 0;
    // the wingmate fires whenever its ship attacks
    for (const w of B.ships.filter(x => x.wingOf === s.id && !x.down)) { if (t.down) break; const r = hitOne(B, w, t, w.guns, {}); r.wing = w.id; out.hits.push(r); }
    const tot = out.hits.reduce((a, h) => a + (h.dmg || 0) + (h.sh || 0), 0), crit = out.hits.some(h => h.crit), miss = out.hits.every(h => h.miss), fl = out.hits.filter(h => h.flak).length;
    out.crit = crit; const what = miss && fl ? 'caught by flak' : miss ? (out.hits.some(h => h.blocked) ? 'blocked by ' + shipById(B, out.hits.find(h => h.blocked).blocked).name : 'all missed') : out.hits.some(h => h.picket) ? 'a picket drone took the hit' : tot + ' damage' + (crit ? ' (critical!)' : '') + (out.hits.some(h => h.blockedFor) ? ' (into a ship in the way)' : '');
    if (m.shape === 'all') out.target = (tgts[0] || {}).id;
    log(B, s, (crit ? '💥 ' : '') + cap(s.name) + ': ' + m.label + ' → ' + (m.shape === 'all' ? 'every enemy' : t.name) + ': ' + what + (fl && !miss ? ' (' + fl + ' caught by flak)' : '') + '.', s.side === 'us' ? (miss ? 'info' : 'good') : (miss ? 'info' : 'bad'), Object.assign({ fx: m.fx, target: t.id, crit, hits: out.hits }, say(role, crit ? 'crit' : m.id)));
  } else if (m.kind === 'brace') { s.braced = true; log(B, s, cap(s.name) + ' braces.', 'info', Object.assign({ fx: 'brace' }, say(role, 'brace')));
  } else if (m.kind === 'move') { const from = s.berth, r = reach(B, s, hopsOf(B, s, m)).find(x => x.berth === o.berth); s.berth = o.berth; out.from = from; out.to = o.berth; out.extraCT = (m.ctPerHop || 0) * (r ? r.hops : 1);
    log(B, s, cap(s.name) + ' burns to ' + B.berths[o.berth].name + '.', 'info', Object.assign({ fx: 'burn', from, to: o.berth }, say(role, 'burn'))); inField(B, s);
  } else if (m.kind === 'scan') { B.scanned = B.scanned || {}; B.scanned[t.id] = true; addEffect(B, t, m.effect, m.turns, s); log(B, s, cap(s.name) + ' scans ' + t.name + ' and marks it: everyone hits it harder.', 'good', Object.assign({ fx: 'scan', target: t.id }, say(role, 'scan')));
  } else if (m.kind === 'debuff') { const r = hitOne(B, s, t, 0, { sure: false }); if (!r.miss) { addEffect(B, t, m.effect, m.turns, s); log(B, s, cap(s.name) + ': ' + m.label + ' on ' + t.name + ': ' + (D.battle.effects[m.effect] || {}).label + '.', 'good', Object.assign({ fx: m.fx, target: t.id }, say(role, m.id))); } else log(B, s, cap(s.name) + ': ' + m.label + ' misses ' + t.name + '.', 'info', { fx: m.fx, target: t.id });
  } else if (m.kind === 'lock') { const r = hitOne(B, s, t, 0, {}); out.hits.push(r); if (!r.miss && !r.picket) { addEffect(B, t, m.effect, m.turns, s); t.locked = s.id; log(B, s, '🔗 ' + cap(s.name) + ' clamps onto ' + t.name + ' and holds it. Beat it like this and it’s ours to tow.', 'good', Object.assign({ fx: 'tractor', target: t.id }, say(role, 'anchor'))); } else log(B, s, cap(s.name) + ' can’t get a grip on ' + t.name + '.', 'info', { fx: 'tractor', target: t.id });
  } else if (m.kind === 'heal') { const n = (B.heals[t.id] = (B.heals[t.id] || 0) + 1), amt = Math.round(t.hullMax * m.power * Math.pow(1 - B.R.healDecay, n - 1)); const before = t.hull; t.hull = Math.min(t.hullMax, t.hull + amt); B.stats[s.id].healed += t.hull - before;
    log(B, s, cap(s.name) + ': ' + m.label + ' mend ' + Math.round(t.hull - before) + ' hull on ' + t.name + '.', 'good', Object.assign({ fx: 'heal', target: t.id }, say(role, m.id)));
  } else if (m.kind === 'interpose') { const tb = B.berths[t.berth], free = tb.nb.filter(b => !alive(B).some(x => x.berth === b)), near = dist(pos(B, s), pos(B, t)) <= CLOSE;
    if (!near && free.length) { const sp = pos(B, s), d2 = b => Math.hypot(B.berths[b].x - sp.x, B.berths[b].y - sp.y, B.berths[b].z - sp.z), to = free.sort((a, c) => d2(a) - d2(c))[0], from = s.berth; s.berth = to; out.from = from; out.to = to; inField(B, s); }
    t.guardBy = s.id; addEffect(B, t, 'guarded', 2, s); log(B, s, '🛡 ' + cap(s.name) + ' moves to cover ' + t.name + ': shots at them will hit ' + s.name + ' instead.', 'info', Object.assign({ fx: 'burn', from: out.from, to: out.to, target: t.id }, say(role, 'interpose')));
  } else if (m.kind === 'bulwark') { s.braced = true; addEffect(B, s, 'bulwark', 2, s); log(B, s, '▣ ' + cap(s.name) + ' braces and spreads its shields over every ally close by.', 'info', Object.assign({ fx: 'shield', target: s.id }, say(role, 'bulwark')));
  } else if (m.kind === 'lance') { s.lance = { target: t.id }; s.heat += m.heat || 0; log(B, s, '⚡ ' + cap(s.name) + ' charges the Keel Lance at ' + t.name + '. It fires next turn.', 'info', Object.assign({ fx: 'charge', target: s.id }, say(role, 'lance')));
  } else if (m.kind === 'tractor') { const tb = B.berths[t.berth], sp = pos(B, s), occ = b => alive(B).find(x => x.berth === b), ds = b => Math.hypot(B.berths[b].x - sp.x, B.berths[b].y - sp.y, B.berths[b].z - sp.z);
    const nb = tb.nb.slice().sort((a, c) => m.pull ? ds(a) - ds(c) : ds(c) - ds(a))[0], who = occ(nb);
    if (who && who !== s) { const d = Math.round(s.guns * (m.power || 0.6)); for (const x of [t, who]) { x.hull -= d; B.stats[s.id].dealt += d; if (x.hull <= 0) down(B, x, s); } log(B, s, cap(s.name) + (m.pull ? ' hauls ' : ' shoves ') + t.name + ' into ' + who.name + ': ' + d + ' damage to each.', 'good', Object.assign({ fx: 'tractor', target: t.id, hits: [{ target: t.id, dmg: d }, { target: who.id, dmg: d }] }, say(role, m.id))); }
    else if (nb != null && !((t.effects.anchored || 0) > 0)) { const from = t.berth; t.berth = nb; log(B, s, cap(s.name) + (m.pull ? ' pulls ' : ' pushes ') + t.name + ' to ' + B.berths[nb].name + '.', 'good', Object.assign({ fx: 'tractor', target: t.id, from, to: nb }, say(role, m.id))); inField(B, t); }
    else log(B, s, cap(s.name) + '’s tractor beam can’t shift ' + t.name + '.', 'info', { fx: 'tractor', target: t.id });
  } else if (m.kind === 'aegis') { const add = Math.round(t.shMax * (m.power || 0.4)); t.sh = Math.min(t.shMax, t.sh + add); addEffect(B, t, 'aegis', 2, s); log(B, s, cap(s.name) + ' projects shields onto ' + (t === s ? 'itself' : t.name) + ': +' + add + ', recharging faster.', 'good', Object.assign({ fx: 'shield', target: t.id }, say(role, 'aegis')));
  } else if (m.kind === 'harpoon') { const r = hitOne(B, s, t, 0, {}); out.hits.push(r);
    if (!r.miss && !r.picket) { addEffect(B, t, 'stalled', 1, s); addEffect(B, t, 'exposed', 2, s); if (rng(B) < 0.25) { B.injured = (B.injured || 0) + 1; } log(B, s, '⚓ The harpoon pod bites into ' + t.name + ': the team sabotages it (stalled, shields down on one side) and gets back.', 'good', Object.assign({ fx: 'harpoon', target: t.id }, say(role, 'harpoon'))); }
    else log(B, s, 'The harpoon pod misses ' + t.name + ' and is reeled back in.', 'info', { fx: 'harpoon', target: t.id, miss: true });
  } else if (m.kind === 'field') { const F = B.D.battle.fields, K = F[m.field]; B.fields = (B.fields || []).filter(f => f.turns > 0); const mine = B.fields.filter(f => f.owner === s.id); while (mine.length >= F.perShip) B.fields.splice(B.fields.indexOf(mine.shift()), 1); B.fields.push({ id: 'f' + B.ev, kind: m.field, berth: o.berth, owner: s.id, side: s.side, turns: F.turns });
    log(B, s, K.icon + ' ' + cap(s.name) + ' lays a ' + K.label + ' in ' + B.berths[o.berth].name + ' for ' + F.turns + ' turns.', 'info', Object.assign({ fx: 'field', to: o.berth, field: m.field }, say(role, m.id)));
  } else if (m.kind === 'withdraw') { s.withdrawing = B.R.withdrawTurns; log(B, s, cap(s.name) + ' starts to pull out of the fight: ' + s.withdrawing + ' more turns.', 'info', { fx: 'withdraw', target: s.id });
  } else if (m.kind === 'launch') { const c = s.craft[0], nb = reach(B, s, 1)[0] || reach(B, s, 3)[0]; if (c && nb) { const w = { id: 'w' + B.ships.length, side: s.side, name: 'the ' + c.name, cls: 'wing', icon: '▲', size: 0.8, wingOf: s.id, craftId: c.id, craftCls: c.cls, hullMax: c.hull, hull: c.hull, shMax: 0, sh: 0, guns: c.guns, acc: 0.9, speed: 1, heat: 0, pips: Object.assign({}, B.R.pipPresets[0]), facing: null, shieldTo: null, effects: {}, immune: {}, helm: { bar: 0, charges: 0 }, colors: s.colors, berth: nb.berth, next: Infinity };
      B.ships.push(w); B.stats[w.id] = { dealt: 0, taken: 0, healed: 0, effects: 0, covered: 0, systems: [], streak: 0, best: 0 }; log(B, s, cap(s.name) + ' launches ' + w.name + '. It fires whenever we do.', 'good', Object.assign({ fx: 'launch', target: w.id }, say(role, 'wingmate'))); } }
  // streak: a chain of moves using different systems
  if (s.side === 'us') { const st = B.stats[s.id], sysk = m.needs || m.kind; if (st.systems[st.systems.length - 1] !== sysk) { st.streak++; st.best = Math.max(st.best, st.streak); } else st.streak = 1; st.systems.push(sysk); }
  endTurn(B, s, Object.assign({}, m, { extraCT: out.extraCT || 0 }));
  if (s.withdrawing != null && m.kind !== 'withdraw') { s.withdrawing--; if (s.withdrawing <= 0) { s.gone = true; s.next = Infinity; log(B, s, cap(s.name) + ' has left the fight.', 'info', { fx: 'burn' }); } }
  return out;
}

/* ---------- the enemy mind: intent first (shown as a marker), then the act ---------- */
function planIntent(B, s) {
  const D = B.D, P = D.battle.personalities[s.personality] || {}, us = foes(B, s), mates = friends(B, s); if (!us.length) { B.intent[s.id] = null; return; }
  const weak = us.slice().sort((a, c) => a.hull / a.hullMax - c.hull / c.hullMax)[0], near = us.slice().sort((a, c) => dist(pos(B, s), pos(B, a)) - dist(pos(B, s), pos(B, c)))[0], r = rng(B);
  let it = { move: 'attack', target: (r < (P.focusWeak || 0.3) ? weak : near).id };
  if (s.ai === 'heal') { const h = mates.filter(m => m.hull < m.hullMax * 0.65).sort((a, c) => a.hull / a.hullMax - c.hull / c.hullMax)[0]; if (h) it = { move: 'heal', target: h.id }; }
  if (s.ai === 'jam') { const j = us.find(u => !(u.effects.jammed > 0) && !((u.immune.jammed || 0) > 0)); if (j && rng(B) < 0.6) it = { move: 'jam', target: j.id }; }
  if (s.ai === 'close' && B.berths[s.berth].shell !== 'inner' && rng(B) < (P.close || 0.4) + 0.3) it = { move: 'close', target: near.id };
  else if (s.ai === 'close' && s.ram && dist(pos(B, s), pos(B, near)) < 16) it = { move: 'ram', target: near.id };
  if (s.ai === 'flank' && rng(B) < 0.35) it = { move: 'flank', target: near.id };
  if (s.missiles > 0 && rng(B) < 0.3) it = { move: 'missile', target: (r < 0.5 ? weak : near).id };
  if (s.ai === 'carrier' && s.launches > 0 && rng(B) < 0.45) it = { move: 'launch', target: null };
  if (s.hull < s.hullMax * 0.35 && rng(B) < (P.brace || 0.1)) it = { move: 'brace', target: null };
  B.intent[s.id] = it;
}
function bossHelm(B, s) {   // a boss's bonus Helm move every few turns
  if (!s.boss || !s.helmEvery) return; s.bossTurns = (s.bossTurns || 0) + 1; if (s.bossTurns % s.helmEvery) return;
  if (s.heat > B.R.heat.max * 0.6) { s.heat = B.R.heat.ventTo; log(B, s, '♛ ' + cap(s.name) + ' vents its heat (a bonus Helm move).', 'info', { fx: 'vent', target: s.id }); }
  else if (s.hull < s.hullMax * 0.6) { const h = Math.round(s.hullMax * 0.08); s.hull = Math.min(s.hullMax, s.hull + h); log(B, s, '♛ ' + cap(s.name) + ' patches itself: +' + h + ' hull (a bonus Helm move).', 'bad', { fx: 'heal', target: s.id }); }
  else { B.clouds = B.clouds || []; B.clouds.push({ id: 'c' + B.ev, berth: s.berth, side: s.side, hp: 1, turns: 4 }); log(B, s, '♛ ' + cap(s.name) + ' blooms chaff (a bonus Helm move).', 'info', { fx: 'chaff', who: s.id, target: s.id }); } }
function enemyAct(B, s) { bossHelm(B, s);
  const D = B.D; let it = B.intent[s.id]; const t = it && it.target && shipById(B, it.target); if (!it || (it.target && (!t || t.down || t.gone))) { planIntent(B, s); it = B.intent[s.id]; }
  if (!it) { endTurn(B, s, { ct: B.R.baseCT }); return null; } const T = it.target && shipById(B, it.target); let out = null;
  if ((it.move === 'attack' || it.move === 'ram' || it.move === 'missile') && (s.effects.ghosted || 0) > 0) { out = log(B, s, '👻 ' + cap(s.name) + ' fires at a ghost signal. Nothing there.', 'good', { fx: 'enemyfire', target: s.id, hits: [{ target: s.id, miss: true }] }); }
  else if (it.move === 'attack' || it.move === 'ram') { const bl = blocker(B, s, T), mine = bl && (bl.side === s.side || bl.needed), real = bl && !mine ? bl : T, base = it.move === 'ram' ? s.ram : s.guns;
    const r = mine ? { target: T.id, miss: true, blocked: bl.id } : hitOne(B, s, real, base, {}); if (bl && !mine) r.blockedFor = T.id;
    if (it.move === 'ram' && !r.miss) addEffect(B, real, 'stalled', 1, s); s.heat += 14;
    const crit = !!r.crit, hitWord = r.miss ? (r.blocked ? 'blocked by ' + shipById(B, r.blocked).name : 'misses') : r.picket ? 'hits a picket drone' : (r.dmg + r.sh) + ' damage' + (crit ? ' (critical!)' : '') + (r.blockedFor ? ' (to ' + real.name + ', in the way)' : '');
    const c = real.side === 'us' && !r.miss ? callout(B, 'bridge', 'hit', D) : null;
    out = log(B, s, cap(s.name) + (it.move === 'ram' ? ' rams ' : ' fires on ') + T.name + ': ' + hitWord + '.', real.side === 'us' && !r.miss ? 'bad' : 'info', Object.assign({ fx: it.move === 'ram' ? 'ram' : 'enemyfire', target: real.id, crit, hits: [r] }, c ? { callout: c } : {}));
  } else if (it.move === 'missile') { s.missiles--; const hits = [missileHit(B, s, T, s.guns * 0.9), missileHit(B, s, T, s.guns * 0.9)], fl = hits.filter(h => h.flak).length, dmg = hits.reduce((a, h) => a + (h.dmg || 0) + (h.sh || 0), 0);
    out = log(B, s, cap(s.name) + ' fires missiles at ' + T.name + ': ' + (fl === 2 ? 'both caught by flak' : dmg + ' damage' + (fl ? ' (one caught by flak)' : '')) + '.', T.side === 'us' && dmg ? 'bad' : 'info', { fx: 'missiles', target: T.id, crit: hits.some(h => h.crit), hits });
  } else if (it.move === 'launch') { s.launches--; const nb = reach(B, s, 2)[0], C = B.D.battle.classes.find(c => c.id === 'skiff'), mul = (B.D.battle.tiers[clamp(B.tier - 1, 0, 2)] || { mul: 1 }).mul;
    if (nb && C) { const k = { id: 'e' + B.ships.length, side: 'them', name: 'a fighter from ' + s.name.replace(/^the /, 'the '), cls: 'skiff', icon: C.icon, size: C.size * 0.8, faction: s.faction, personality: s.personality, hullMax: Math.round(C.hull * mul * 0.7), hull: Math.round(C.hull * mul * 0.7), shMax: 0, sh: 0, guns: C.guns * mul * 0.8, acc: C.acc, speed: C.speed, missiles: 0, launches: 0, heat: 0, pips: Object.assign({}, B.R.pipPresets[0]), facing: 'gale', shieldTo: 'gale', effects: {}, immune: {}, ai: 'flank', helm: { bar: 0, charges: 0 }, colors: s.colors, craftCls: 'courier', berth: nb.berth, next: s.next + 20 };
      B.ships.push(k); B.stats[k.id] = { dealt: 0, taken: 0, healed: 0, effects: 0, covered: 0, systems: [], streak: 0, best: 0 }; planIntent(B, k); out = log(B, s, cap(s.name) + ' launches a fighter.', 'bad', { fx: 'launch', target: k.id }); }
  } else if (it.move === 'heal') { const n = (B.heals[T.id] = (B.heals[T.id] || 0) + 1), amt = Math.round(T.hullMax * s.healPow * Math.pow(1 - B.R.healDecay, n - 1)), b0 = T.hull; T.hull = Math.min(T.hullMax, T.hull + amt); out = log(B, s, cap(s.name) + ' mends ' + Math.round(T.hull - b0) + ' hull on ' + T.name + '.', 'bad', { fx: 'heal', target: T.id });
  } else if (it.move === 'jam') { const r = hitOne(B, s, T, 0, {}); if (!r.miss && addEffect(B, T, 'jammed', 2, s)) out = log(B, s, cap(s.name) + ' jams ' + T.name + ': aim spoiled for 2 turns.', 'bad', { fx: 'jam', target: T.id }); else out = log(B, s, cap(s.name) + ' tries to jam ' + T.name + ' and fails.', 'info', { fx: 'jam', target: T.id });
  } else if ((it.move === 'close' || it.move === 'flank') && (s.effects.anchored || 0) > 0) { out = log(B, s, '⚓ ' + cap(s.name) + ' strains against the anchor and goes nowhere.', 'good', { fx: 'tractor', target: s.id });
  } else if (it.move === 'close' || it.move === 'flank') { const opts = reach(B, s, 2); if (opts.length) { const tp = pos(B, T), fp = T.facing && shipById(B, T.facing) ? pos(B, shipById(B, T.facing)) : null;
      const score = o => { const b = B.berths[o.berth]; let v = -Math.hypot(b.x - tp.x, b.y - tp.y, b.z - tp.z); if (it.move === 'flank' && fp) v -= Math.hypot(b.x - fp.x, b.y - fp.y, b.z - fp.z) * -0.6; return v; };
      const best = opts.sort((a, c) => score(c) - score(a))[0], from = s.berth; s.berth = best.berth; out = log(B, s, cap(s.name) + (it.move === 'flank' ? ' swings round to flank ' : ' closes in on ') + T.name + '.', 'info', { fx: 'burn', from, to: best.berth }); inField(B, s); }
  } else if (it.move === 'brace') { s.braced = true; out = log(B, s, cap(s.name) + ' braces.', 'info', { fx: 'brace' }); }
  endTurn(B, s, { ct: it.move === 'close' || it.move === 'flank' ? 70 : 100 }); s.braced = it.move === 'brace';
  if (!s.down) planIntent(B, s);
  return out;
}
function enemyHelm(B, s) {   // enemies turn toward whoever hurt them, angle shields, vent when hot
  const us = foes(B, s); if (!us.length) return; if (s.heat > 60) { s.heat = Math.max(0, s.heat - B.R.heat.vent); log(B, s, cap(s.name) + ' vents heat.', 'info', { fx: 'vent', target: s.id, helm: true }); return; }
  const threat = us.slice().sort((a, c) => (B.stats[c.id].dealt || 0) - (B.stats[a.id].dealt || 0))[0]; if (s.shieldTo !== threat.id) { s.shieldTo = threat.id; s.facing = threat.id; log(B, s, cap(s.name) + ' turns its bow and shields toward ' + threat.name + '.', 'info', { fx: 'turn', target: s.id, helm: true }); }
}

/* ---------- Helm moves: whenever you have a charge ---------- */
function helmWhy(B, sid, h) { const s = shipById(B, sid), D = B.D; if (!s || s.down || B.over) return 'Not now.'; const H = D.battle.helm.find(x => x.id === h.kind); if (!H) return 'Pick a helm move.';
  if (H.needs && !((s.rooms || {})[H.needs] || []).length) return 'Needs a ' + (D.room[H.needs] ? D.room[H.needs].label.toLowerCase() : H.needs) + '.'; if (s.helm.charges < 1) return 'The helm bar isn’t ready yet.';
  if (['come_about', 'angle'].includes(h.kind) && !foes(B, s).some(o => o.id === h.target)) return 'Pick an enemy ship.'; if (h.kind === 'reroute' && !B.R.pipPresets.some(p => p.id === h.preset)) return 'Pick a power setting.';
  if (h.kind === 'picket' && s.picket) return 'A picket drone is already out.'; if (H.ammo && !((s.ammo || {})[H.ammo] > 0)) return 'No ' + ((B.D.battle.items[H.ammo] || {}).label || H.ammo) + ' left.'; return ''; }
function helm(B, sid, h) { const why = helmWhy(B, sid, h); if (why) return why; if (!B.playing) (B.rec = B.rec || []).push({ n: B.acts || 0, k: 'h', s: sid, o: Object.assign({}, h) }); const s = shipById(B, sid), H = B.D.battle.helm.find(x => x.id === h.kind); s.helm.charges--;
  if (h.kind === 'vent') { const v = Math.min(s.heat, B.R.heat.vent); s.heat -= v; log(B, s, '♨ ' + cap(s.name) + ' vents ' + Math.round(v) + ' heat.', 'info', { fx: 'vent', target: s.id, helm: true, callout: callout(B, 'bridge', 'vent', B.D) }); }
  if (h.kind === 'come_about') { s.facing = h.target; log(B, s, cap(s.name) + ' comes about: bow toward ' + shipById(B, h.target).name + '.', 'info', { fx: 'turn', target: s.id, helm: true }); }
  if (h.kind === 'angle') { s.shieldTo = h.target; log(B, s, cap(s.name) + ' angles shields toward ' + shipById(B, h.target).name + '.', 'info', { fx: 'shield', target: s.id, helm: true }); }
  if (h.kind === 'reroute') { const p = B.R.pipPresets.find(x => x.id === h.preset); s.pips = { w: p.w, s: p.s, e: p.e, n: p.n }; s.pipPreset = p.id; log(B, s, cap(s.name) + ' reroutes power: ' + p.label + '.', 'info', { fx: 'power', target: s.id, helm: true }); }
  if (h.kind === 'chaff') { s.ammo.chaff--; s.used.chaff = (s.used.chaff || 0) + 1; B.clouds = (B.clouds || []).filter(c => c.hp > 0 && c.turns > 0); B.clouds.push({ id: 'c' + B.ev, berth: s.berth, side: s.side, hp: B.R.chaff.hp, turns: B.R.chaff.turns }); log(B, s, '❋ ' + cap(s.name) + ' blooms chaff: a flak cloud hangs in ' + B.berths[s.berth].name + '.', 'info', { fx: 'chaff', target: s.id, helm: true, callout: callout(B, 'gun_crew', 'chaff', B.D) }); }
  if (h.kind === 'picket') { s.picket = true; log(B, s, cap(s.name) + ' parks a picket drone in the way of the next hit.', 'info', { fx: 'drones', target: s.id, helm: true }); }
  return ''; }
function helmTick(B, seconds) {   // real time fills our bar (only while the battle runs)
  if (B.over) return; const R = B.R; for (const s of B.ships) if (s.you && !s.down) { if (s.helm.charges >= R.helm.charges) continue; s.helm.bar += seconds / (R.helm.fillSeconds * (B.helmMul || 1)); while (s.helm.bar >= 1 && s.helm.charges < R.helm.charges) { s.helm.bar -= 1; s.helm.charges++; } if (s.helm.charges >= R.helm.charges) s.helm.bar = 0; }
}

/* ---------- running the clock: act until a choice is needed ---------- */
function step(B, maxActs) {
  const out = []; for (let k = 0; k < (maxActs || 1) && !B.over; k++) {
    check(B); if (B.over) break;
    const s = current(B); if (!s) { finish(B); break; }
    if (!(s.side === 'us' && s.you && !s.lance && !B.queued[s.id])) B.acts = (B.acts || 0) + 1;   // v0.131: a count of acts, for replays
    if (s.side === 'us' && s.you && s.lance) { B.waiting = null; if (!startTurn(B, s)) { check(B); continue; } out.push(fireLance(B, s)); B.pacts = (B.pacts || 0) + 1; B.round = Math.floor(B.pacts / (B.np || 1)); check(B); continue; }
    if (s.side === 'us' && s.you) { if (!B.queued[s.id]) { B.waiting = s.id; break; } B.waiting = null; if (!startTurn(B, s)) { check(B); continue; } const q = B.queued[s.id]; delete B.queued[s.id];
      if (canOrder(B, s.id, q)) { log(B, s, 'The order no longer works (' + canOrder(B, s.id, q) + '). ' + cap(s.name) + ' braces instead.', 'info'); s.braced = true; endTurn(B, s, { ct: 70 }); }
      else { out.push(act(B, s, q)); B.pacts = (B.pacts || 0) + 1; B.round = Math.floor(B.pacts / (B.np || 1)); if (B.round >= B.R.turnCap && !B.over && !B.x) { log(B, null, 'They’ve had enough: the enemy pulls back.', 'info'); B.over = { result: 'held' }; } } }
    else if (s.side === 'them') { if (startTurn(B, s) && !(xr(B, 'act') && xr(B, 'act')(B, s))) out.push(enemyAct(B, s)); if (xr(B, 'acted') && !B.over) xr(B, 'acted')(B, s); }
    else if (s.convoy) { if (startTurn(B, s)) { s.braced = true; endTurn(B, s, { ct: B.R.baseCT }); } }
    else { s.next = Infinity; }
    if (B.hold && !B.over) holdTick(B);
    check(B);
  }
  return out.filter(Boolean);
}
function fireLance(B, s) {   // one huge shot along the line, through every enemy on it
  const m = B.D.battle.orders.find(x => x.id === 'lance'), t0 = shipById(B, s.lance.target), A = pos(B, s); s.lance = null; let t = t0 && !t0.down ? t0 : foes(B, s)[0]; if (!t) { endTurn(B, s, { ct: 60 }); return null; }
  const T = pos(B, t), L = dist(A, T), hits = [];
  for (const o of foes(B, s)) { const P = pos(B, o), k = ((P.x - A.x) * (T.x - A.x) + (P.y - A.y) * (T.y - A.y) + (P.z - A.z) * (T.z - A.z)) / (L * L); if (k <= 0) continue; const C = { x: A.x + (T.x - A.x) * k, y: A.y + (T.y - A.y) * k, z: A.z + (T.z - A.z) * k };
    if (dist(C, P) < B.R.blockRadius * 1.4 || o === t) hits.push(hitOne(B, s, o, s.guns * m.power * (o === t ? 1 : 0.8), {})); }
  const tot = hits.reduce((a, h) => a + (h.dmg || 0) + (h.sh || 0), 0), crit = hits.some(h => h.crit); endTurn(B, s, { ct: 100 });
  return log(B, s, '⚡ ' + cap(s.name) + ' fires the Keel Lance: ' + (tot ? tot + ' damage across ' + hits.filter(h => !h.miss).length + ' ship' + (hits.filter(h => !h.miss).length > 1 ? 's' : '') : 'it goes wide') + (crit ? ' (critical!)' : '') + '.', tot ? 'good' : 'info', { fx: 'lance', target: t.id, crit: true, hits, callout: callout(B, 'gun_crew', 'lance', B.D) }); }
function holdTick(B) {   // hold out: reinforcements, then the clock runs out for them
  const H = B.hold; if (B.round >= H.rounds) { B.over = { result: 'won' }; log(B, shipById(B, 'gale'), '⏳ We held out. They give up and leave.', 'good', { fx: 'win', callout: callout(B, 'bridge', 'win', B.D) }); return; }
  if (B.round >= H.next) { H.next += H.every; const src = B.ships.find(x => x.side === 'them'); if (!src) return; const free = B.berths.filter(b => b.shell === 'outer' && !alive(B).some(x => x.berth === b.i)); if (!free.length) return;
    const n = Object.assign(JSON.parse(JSON.stringify(src)), { id: 'e' + B.ships.length, name: src.name.replace(/^the /, 'the second ').replace(/second second/, 'next'), down: false, gone: false, hull: src.hullMax, sh: src.shMax, effects: {}, immune: {}, heat: 0, berth: free[Math.floor(rng(B) * free.length)].i, next: (current(B) || {}).next || 0, flag: false });
    B.ships.push(n); B.stats[n.id] = { dealt: 0, taken: 0, healed: 0, effects: 0, covered: 0, systems: [], streak: 0, best: 0 }; planIntent(B, n); log(B, n, '⚠ More of them: ' + n.name + ' arrives.', 'bad', { fx: 'burn', target: n.id }); } }
function players(B) { return B.ships.filter(s => s.you && !s.wingOf); }
function check(B) { if (B.over) return; if (xr(B, 'check') && xr(B, 'check')(B)) return; const g = shipById(B, 'gale');
  if ((B.np || 1) > 1) {   // v0.135: multiplayer: the fight goes on while any of us is still in it
    const P = players(B), inn = P.filter(s => !s.down && !s.gone);
    if (!inn.length) { const anyGone = P.some(s => s.gone); B.over = { result: P.every(s => s.down) ? 'lost' : B.mission === 'blockade' && anyGone ? 'won' : 'withdrew', broke: B.mission === 'blockade' && anyGone }; log(B, g, P.every(s => s.down) ? 'Every one of our ships is crippled. CAM pulls us all out.' : 'The last of us has left the fight.', P.every(s => s.down) ? 'bad' : 'info', { fx: P.every(s => s.down) ? 'lose' : 'burn' }); return; }
    if (g.down || g.gone) { if (B.mission === 'flagship' && B.ships.some(s => s.flag && s.down) && B.ships.some(s => s.side === 'them' && !s.down && !s.gone)) { for (const s of B.ships) if (s.side === 'them' && !s.down) s.gone = true; B.over = { result: 'won' }; return; } if (!B.ships.some(s => s.side === 'them' && !s.down && !s.gone)) { B.over = { result: 'won' }; log(B, inn[0], 'Victory. ' + (B.ships.filter(s => s.side === 'them' && s.down).length) + ' enemy ships disabled.', 'good', { fx: 'win' }); } return; } }
  if (g.down) { B.over = { result: 'lost' }; log(B, g, 'The ' + g.name.replace(/^the /i, '') + ' is crippled. CAM pulls us out of the fight.', 'bad', { fx: 'lose' }); }
  else if (g.gone) { B.over = { result: B.mission === 'blockade' ? 'won' : 'withdrew' }; if (B.mission === 'blockade') { B.over.broke = true; log(B, g, '⛓ We broke through the blockade.', 'good', { fx: 'win' }); } }
  else if (B.mission === 'flagship' && B.ships.some(s => s.flag && s.down) && B.ships.some(s => s.side === 'them' && !s.down && !s.gone)) { for (const s of B.ships) if (s.side === 'them' && !s.down) s.gone = true; B.over = { result: 'won' }; log(B, g, '♛ The flagship is down. The rest of them run.', 'good', { fx: 'win', callout: callout(B, 'bridge', 'win', B.D) }); }
  else if (!B.ships.some(s => s.side === 'them' && !s.down && !s.gone)) { B.over = { result: 'won' }; log(B, g, 'Victory. ' + (B.ships.filter(s => s.side === 'them' && s.down).length) + ' enemy ships disabled.', 'good', { fx: 'win', callout: callout(B, 'bridge', 'win', B.D) }); }
}
function finish(B) { if (!B.over) B.over = { result: 'held' }; }
function result(B, sid) {   // what the game needs afterwards (sid: whose ship, in multiplayer)
  const g = shipById(B, sid || 'gale'), cv = B.ships.filter(s => s.convoy), bs = B.ships.find(s => s.boss); return { alliesDown: players(B).filter(s => s.id !== g.id && s.down).map(s => s.ownerName || s.name), boss: bs ? { name: bs.name, down: !!bs.down, phases: bs.phase || 0 } : null, broke: !!(B.over && B.over.broke), mission: B.mission || 'skirmish', convoy: cv.length, saved: cv.filter(s => !s.down).length, flagDown: B.ships.some(s => s.flag && s.down), injured: B.injured || 0, used: Object.assign({}, g.used || {}), revives: g.revives || 0, result: (B.over || {}).result || (g.gone ? 'withdrew' : g.down ? 'lost' : null), share: 1 / (B.np || 1), me: g.id, rounds: B.round, galeHull: Math.max(0, Math.round(g.hull)), galeHullMax: g.hullMax, galeLostFrac: Math.max(0, (g.hullStart - g.hull) / g.hullMax),
    replay: B.playing ? null : { setup: B.setup0, rec: B.rec || [] }, disabled: B.ships.filter(s => s.side === 'them' && s.down).map(s => ({ id: s.id, name: s.name, cls: s.cls, faction: s.faction, locked: !!s.locked })), squad: (B.setup0 || {}).squad ? players(B).map(s => ({ craftId: s.craftId, name: s.name, down: !!s.down, gone: !!s.gone, hullFrac: s.hull / s.hullMax })) : null, wings: B.ships.filter(s => s.wingOf).map(s => ({ craftId: s.craftId, down: !!s.down, hullFrac: s.hull / s.hullMax })), stats: B.stats, tier: B.tier, faction: B.faction }; }
function start(setup, D) { const B = create(setup, D); B.ships.forEach(s => { s.hullStart = s.hull; }); B.setup0 = JSON.parse(JSON.stringify(setup)); B.rec = []; return B; }
/* v0.131: replays. Same setup + the same inputs at the same moments = the same battle. */
function replay(rp, D) { const B = start(rp.setup, D); B.playing = true; B.script = (rp.rec || []).slice(); B.si = 0; return B; }
function feed(B) {   // apply every recorded input due at this moment; returns false when the script has nothing left for a waiting ship
  while (B.script && B.si < B.script.length && (B.script[B.si].n || 0) <= (B.acts || 0)) { const x = B.script[B.si++], sh = shipById(B, x.s);
    if (x.k === 'h' && sh) { sh.helm.charges = Math.max(sh.helm.charges, 1); helm(B, x.s, x.o); } else order(B, x.s, x.o); }
  return !(B.waiting && !B.queued[B.waiting] && B.si >= (B.script || []).length); }
function revive(B, D) { Object.defineProperty(B, 'D', { value: D, enumerable: false, writable: true }); return B; }   // after loading a saved battle

const API = { X: XR, blocker, endTurn, hitOne, down, log, planIntent, addEffect, pos, dist, rng, players, replay, feed, _hitOne: hitOne, fieldBerths, start, revive, step, order, canOrder, helm, helmWhy, helmTick, turnOrder, current, card, reach, hopsOf, movesOf, odds, targetsFor, result, shipById, alive, foes, friends, berths, tierFor, speedOf };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.BATTLE = API;
})(typeof window !== 'undefined' ? window : globalThis);
