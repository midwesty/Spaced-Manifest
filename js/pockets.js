/* SPACED: Manifest — the Rift's pockets, fought on foot (v0.385, prototypes). Each one is an away fight (js/away.js) with rules of its own on top: a board, a few extra moves, and
   what the things in there do. The words and numbers are in data/pockets.json. Nothing here runs in any other fight. */
(function (root) {
'use strict';
const W = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./away.js') : root.AWAY;
const copy = x => JSON.parse(JSON.stringify(x)), isDbl = u => !!u.of, them = B => B.units.filter(u => u.side === 'them' && W.isUp(u)), upUs = B => B.units.filter(u => u.side === 'us' && W.isUp(u));
/* ---------- boards ---------- */
/* the same deck the wrong way round: left is right */
function mirror(m) { const w = m.w, f = L => (L ? L.map((v, i) => L[Math.floor(i / w) * w + w - 1 - (i % w)]) : L); return Object.assign({}, m, { hull: f(m.hull), corr: f(m.corr), open: f(m.open), on: f(m.on), bulk: (m.bulk || []).map(([i, d]) => [Math.floor(i / w) * w + w - 1 - (i % w), [-d[0], d[1]]]), rooms: m.rooms.map(r => Object.assign({}, r, { c: r.c.map(([x, y]) => [w - 1 - x, y]) })) }); }
/* ---------- getting somewhere, for anything that isn't a raider ---------- */
function toward(B, u, to, near) {   // one step of a walk: as far along the way as this turn allows
  if (!u.turn && W.speed(B, u) < 1 || u.turn && u.turn.mv < 1) return null; const R = W.reach(B, u, 90), lim = W.mvLeft(B, u); let g = R[to] && !W.who(B, to) ? to : null; if (g == null) g = W.near(B, to, near || 2).filter(i => R[i] && !W.who(B, i)).sort((a, b) => W.dist(B, a, to) * 3 + R[a].d - W.dist(B, b, to) * 3 - R[b].d)[0]; if (g == null || g === u.at) return null;
  const p = W.pathTo(R, g); let j = 0; for (let k = 1; k < p.length && R[p[k]].d <= lim; k++) if (!W.who(B, p[k])) j = k; return j ? p[j] : null; }
const nearest = (B, u, L) => L.slice().sort((a, b) => W.dist(B, u.at, a.at) - W.dist(B, u.at, b.at) || (a.id < b.id ? -1 : 1))[0];

/* ---------- the Fold ---------- */
/* our own ship backwards, with the power, gravity and lights out, and a double of everyone we brought. A double does what its original last did, except for helping:
   it can only reach for something that isn't there. Each thing we put back takes something from all of them; then the Bridge will answer. */
const copyOf = m => { if (!m) return 'hold'; if (m.cat === 'heal' || m.cat === 'tool') return 'mime'; if (m.cat === 'power' || m.radius != null || m.shape) return 'power'; if (m.cat === 'move') return 'run'; if (m.cat === 'guard') return 'hold'; return 'shoot'; };
const CLOSE = new Set(['rush', 'pin', 'cuff', 'drag']);
const fold = {
  setup(B, su) {
    const X = B.x; B.D = Object.assign({}, B.D, { moves: Object.assign({}, B.D.moves, X.moves) }); for (const k of X.noMoves || []) if (B.D.moves[k]) B.D.moves[k] = Object.assign({}, B.D.moves[k], { off: true }); B.limit = X.limit; B.loot = [];
    // we come in at the far end from the Bridge
    { const O = B.M.outer.filter(i => B.main.has(i) && !B.gone[B.M.room[i]]).sort((a, b) => W.dist(B, b, B.goal.at) - W.dist(B, a, B.goal.at) || a - b), at = O[(B.seed >>> 4) % Math.min(4, O.length)], US = B.units.filter(u => u.side === 'us'); let n = 3, Z = W.near(B, at, n); while (Z.length < US.length * 4 + 4 && n < 20) Z = W.near(B, at, ++n); B.breach = at; B.open = [at]; B.zone = Z; for (const u of B.units) u.at = null; for (const u of US) u.at = Z.find(i => !W.who(B, i)); }
    // three places to put right: where the ship would keep them if it can, and well apart either way
    const RM = B.M.rooms.filter(r => r.c.length && B.main.has(W.roomCells(B, r.uid)[0]) && r.uid !== B.goal.room), mid = r => { const c = W.roomCells(B, r.uid); return c.find(i => c.length < 2 || i !== B.goal.at && !B.things.some(t => t.at === i) && B.M.vents[i] == null) || c[0]; }, S = [], farS = i => Math.min(W.dist(B, i, B.breach), ...S.map(q => W.dist(B, q.at, i)));
    for (const k of ['grav', 'dark', 'power']) { const L = RM.filter(r => !S.some(q => q.room === r.uid)), want = X.rooms[k] || [], sc = r => Math.min(6, farS(mid(r))) * 2 + (want.includes(r.t) ? 5 - want.indexOf(r.t) : 0) - Math.max(0, W.dist(B, mid(r), B.breach) - X.farthest[k]) * 3 + (k === 'power' ? W.dist(B, mid(r), B.breach) : 0), r = L.sort((a, b) => sc(b) - sc(a) || (a.uid < b.uid ? -1 : 1))[0]; if (!r) continue; S.push({ k, at: mid(r), room: r.uid, done: false, name: X.sys[k].name }); }
    X.S = S; B.things = B.things.filter(t => !S.some(q => q.at === t.at)); B.M.term = S.map(q => ({ at: q.at, room: q.room, own: null, x: q.k })); B.M.sec = B.M.room.map((x, i) => (B.M.walk(i) ? 0 : null)); B.sys = { 0: { dark: 99, grav: 99, air: 0 } };
    B.goal.lock = X.lock; X.last = {};
    // the doubles wait where they can see what we'll be coming for
    const posts = S.map(q => q.at).concat([B.goal.at]); B.units.filter(isDbl).forEach((u, n) => { const o = W.byId(B, u.of); u.init = o ? o.init - 0.5 : u.init; u.at = null; const c = W.near(B, posts[n % posts.length], 4).filter(i => !W.who(B, i) && W.dist(B, i, B.breach) >= X.apart && !posts.includes(i)); const far = c.length ? c : [...B.main].filter(i => !W.who(B, i) && W.dist(B, i, B.breach) >= 4); u.at = W.pick(B, far); u.guard = false; u.lit = false; }); },
  did(B, u, k, m) { if (u.side !== 'us' || u.wild) return; const c = k === 'watch' ? 'hold' : k === 'stalk' ? 'stalk' : CLOSE.has(k) ? 'rush' : copyOf(m || W.def(B, k)); B.x.last[u.id] = B.x.last.any = { c, k }; },
  copying(B, u) { const o = W.byId(B, u.of); return o && W.isUp(o) ? { who: o.name, L: B.x.last[u.of] || null } : { who: 'whoever moved last', L: B.x.last.any || null }; },
  think(B, u) {
    if (!isDbl(u)) {   // ours, for Suggest and the test fights: whoever is nearest to the next thing goes for it, the rest cover them
      if (u.side !== 'us' || u.wild || u.heldBy || u.carry || u.grip) return undefined; if (!W.can(B, u.id, 'mend') && (!u.turn || u.turn.act > 0)) return { k: 'mend', why: 'Put the ' + B.x.sys[consoleBy(B, u).k].name + ' back' }; if (!W.can(B, u.id, 'goal')) return undefined;
      const left = B.x.S.filter(s => !s.done), to = left.length ? left.slice(0, 2).map(s => s.at) : [B.goal.at], mine = to.find(a => upUs(B).filter(v => v.hp > 30 && !v.heldBy).sort((a1, b1) => W.dist(B, a1.at, a) - W.dist(B, b1.at, a) || (a1.id < b1.id ? -1 : 1))[0] === u), m = u.turn ? (u.turn.mem = u.turn.mem || {}) : {}; if (mine == null || W.beside(B, mine, u.at)) return undefined;
      if (!m.gone) { m.gone = 1; const c = toward(B, u, mine, 1); if (c != null) return { k: 'move', to: c, why: left.length ? 'Get to the ' + B.x.sys[left.find(s => s.at === mine).k].name : 'Get to the Bridge' }; } return undefined; }
    const q = fold.copying(B, u), L = q.L, c = L ? L.c : 'hold', T = u.turn, mem = T ? (T.mem = T.mem || {}) : {}, no = Object.keys(u.st).some(k => ((B.D.statuses || {})[k] || {}).noAct), act = T ? T.act > 0 : !no, F = W.foesOf(B, u), vis = F.filter(v => W.sees(B, u, v)), why = s => 'Copying ' + q.who + ': ' + s;
    if (u.heldBy) return act ? { k: 'breakfree', why: 'Fighting to get loose' } : null; if (!F.length) return null;
    const o = F.find(v => v.id === u.of), go = (v, near, s) => { const to = mem.went ? null : toward(B, u, v.at, near); mem.went = 1; return to == null ? null : { k: 'move', to, why: why(s) }; };
    if (c === 'hold') return null; if (c === 'mime') return act ? { k: 'mime', why: why('reaching for something that isn’t there') } : null;
    const prey = vis.length ? (vis.includes(o) ? o : nearest(B, u, vis)) : nearest(B, u, F);
    if (c === 'stalk') return go(prey, 3, 'moving up to keep watch');
    if (c === 'run') return go(prey, 2, 'running');
    if (c === 'rush') { if (act && !W.can(B, u.id, 'rush')) { const I = W.targets(B, u.id, 'rush').units; if (I.length) return { k: 'rush', unit: I.includes(u.of) ? u.of : I[0], why: why('coming in close') }; } return go(prey, 1, 'coming in close'); }
    if (c === 'power' && act && !B.x.S.some(s => s.k === 'power' && s.done)) { const b = W.bestCast(B, u, 'act'); if (b && b.w > 6) return Object.assign({ k: b.k, why: why(W.def(B, b.k).name.toLowerCase()) }, b.o); }
    if (act && !W.can(B, u.id, 'shoot')) { const S = vis.map(v => ({ v, p: W.odds(B, u, v).p + (v === o ? 8 : 0) })).filter(s => s.p >= 20).sort((a, b) => b.p - a.p)[0]; if (S) return { k: 'shoot', unit: S.v.id, why: why('a shot at ' + S.v.name) }; }
    return go(prey, 4, 'looking for a shot'); },
  aimFor(B, u) { const L = B.x.S.filter(s => !s.done); return L.length ? nearest(B, u, L.map(s => ({ at: s.at, id: s.k }))).at : B.goal.at; },
  /* while the power is out, a beaten one pulls itself together again, out of sight if it can */
  more: B => B.turn < B.x.fray && !B.x.S.some(s => s.k === 'power' && s.done),
  round(B) { const X = B.x, on = X.S.some(s => s.k === 'power' && s.done); for (const u of B.units.filter(q => isDbl(q) && q.out)) { if (on || B.turn >= X.fray) { u.back = 0; continue; } if (!u.back) { u.back = B.turn + X.back; continue; } if (B.turn < u.back) continue; const US = upUs(B), L = [...B.main].filter(i => !W.who(B, i) && !US.some(v => W.dist(B, v.at, i) < 4)), c = (L.filter(i => !US.some(v => W.line(B, v.at, i))).length ? L.filter(i => !US.some(v => W.line(B, v.at, i))) : L).sort((a, b) => W.dist(B, a, u.at) - W.dist(B, b, u.at) || a - b)[0]; if (c == null) continue; u.back = 0; u.out = null; u.hp = Math.round(u.max * X.backHp); u.at = c; u.prone = false; u.st = {}; u.done = false; W.say(B, u.name + X.text.back, 'bad', { t: 'reform', to: u.id, at: c }); }
    if (B.turn < X.fray) return; if (B.turn === X.fray) W.say(B, X.text.fray, 'good', { t: 'fray' }); for (const u of them(B).filter(isDbl)) W.hurt(B, u, X.frayDmg, null, 'fray'); },
  rows(B) { const X = B.x; return X.S.map(s => [X.sys[s.k].label, s.done ? '✓ back' : 'out, in ' + W.placeName(B, s.at)]).concat([['Doubles left', String(them(B).filter(isDbl).length)]]); },
  how: B => (B.goal.lock ? B.x.text.how : B.x.text.how2),
  line: B => B.x.S.map(s => B.x.sys[s.k].label + ' <b>' + (s.done ? '✓' : '✗') + '</b>').join(' · ') };
const consoleBy = (B, u) => (B.x && B.x.S || []).find(s => !s.done && W.beside(B, s.at, u.at));
W.own('mend', { why: (B, u) => (!B.x || B.x.id !== 'fold' ? 'Nothing here to put right.' : consoleBy(B, u) ? '' : 'Stand by the power, gravity or lights.'), run: (B, u) => { const X = B.x, s = consoleBy(B, u), q = X.sys[s.k]; s.done = true; B.M.term.find(t => t.x === s.k).own = 'us'; if (B.sys[0][s.k] != null) B.sys[0][s.k] = 0; W.say(B, u.name + ' ' + q.did, 'good', { t: 'hack', who: u.id, at: s.at }); weaken(B, s.k); W.say(B, q.them, 'good', { t: 'weak', at: s.at }); if (X.S.every(z => z.done)) { B.goal.lock = ''; W.say(B, X.text.open, 'good', { t: 'open', at: B.goal.at }); } } });
function weaken(B, k) { const q = B.x.sys[k]; for (const u of B.units.filter(isDbl)) { if (q.aim) u.sk.aim = (u.sk.aim || 0) + q.aim; if (q.fast) u.fast = (u.fast || 0) + q.fast; if (q.floaty === false) u.floaty = false; if (q.tough) u.tough = (u.tough || 1) * q.tough; } }
W.own('mime', { run: (B, u) => { const q = fold.copying(B, u); W.say(B, u.name + ' copies ' + q.who + ', reaching for something that isn’t there.', 'good', { t: 'mime', who: u.id }); } });
W.X.fold = fold;
/* a double for everyone going: their face, their skills, a little less of them, and one mutation each */
function doubles(T, P, seed, types) { return T.map((u, i) => ({ id: 'f' + i, of: u.id, kind: 'double', name: u.name + '?', job: 'Your double', hp: Math.round((u.hp || 100) * P.hp), nerve: 100, steel: true, floaty: true, tough: P.tough, style: 'shooter', fell: P.text.fell, like: { pid: u.pid || null, name: u.name, look: u.look || null }, sk: { aim: Math.max(0, Math.round((u.sk.aim || 0) * P.skill)), melee: Math.round((u.sk.melee || 0) * P.skill), move: 0 }, powers: [types[(seed + i * 3) % types.length]] })); }
function foldSetup(o, P, D) {   // o: { seed, level, map, team, goal }
  const F = P.fold, types = Object.keys(D.away.powers).filter(k => !(F.noPowers || []).includes(k)); return { seed: o.seed, mode: 'attack', level: o.level, map: Object.assign(mirror(o.map), { sys: null }), us: o.team, foes: doubles(o.team, F, o.seed >>> 3, types), second: null, stun: false, goal: { rooms: ['bridge', 'command'], say: F.text.say, btn: F.text.btn }, x: Object.assign(copy(F), { id: 'fold' }) }; }
const API = { X: W.X, mirror, foldSetup, toward, nearest };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.POCKETS = API;
})(typeof window !== 'undefined' ? window : globalThis);
