/* SPACED: Manifest — the Scrap Pit and Hull Running with fleetmates (v0.299). No page code: js/ui/fleetgames.js gives it a
   transport and the screens.
   Everyone plans at the same time. Each ship's check-in carries its own plan for the round; the host is the referee: once
   everyone's plan is in (or the computer has filled in for someone), its own copy of the game plays the round and publishes
   what everyone chose and the dice. Every screen, the host's too, then plays the same round from that. Same start + same
   choices = same fight, so nobody has to be sent the result.
   Joining, plans and results all ride in the check-ins; only the start goes by mail, because it can be big. */
(function (root) {
'use strict';
const need = (n, f) => root[n] || (typeof require === 'function' ? require(f) : null), PF = () => need('PITFIGHT', './pitfight.js'), HR = () => need('HULLRUN', './hullrun.js');
const SHOWN = 4;            // how many recent rounds the host repeats in every check-in
const AWAY_MS = 45000;      // nothing from someone for this long: the computer plans for them until they're back
const STALE_MS = 25000;     // nothing new from the host for this long: say so
const newId = () => 'fg' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
const copy = x => x == null ? x : JSON.parse(JSON.stringify(x));

/* ---------- the two games, as the referee sees them ---------- */
const GAMES = {
  pit: { create: (su, D) => PF().create(su, D.pitfight, D.automachs), rounds: G => G.rec.length, done: G => G.done,
    playing: (G, id) => { const f = G.fighters.find(x => x.id === id); return !!f && !f.out; },
    apply(G, inp) { for (const id of G.order.slice()) { const f = G.fighters.find(x => x.id === id); if (!f || f.out) continue; const x = inp[id]; if (x) { for (const m of x.minors || []) { if (typeof m !== 'string') continue; if (m.startsWith('item:')) PF().useItem(G, id, m.slice(5)); else PF().minor(G, id, m); } const p = x.plan || {}; PF().plan(G, id, { to: p.to || f.at, move: p.move || null, target: p.target || null, dest: p.dest || null }); } else { PF().autoMinors(G, f); PF().plan(G, id, 'auto'); } } PF().resolve(G); },
    winner: G => { const w = G.fighters.filter(f => String(f.team) === String(G.winner)); return { ids: w.map(f => f.id), text: w.map(f => f.name).join(' and ') }; } },
  race: { create: (su, D) => HR().create(su, D.hullrun), rounds: G => G.rec.length, done: G => G.done,
    playing: (G, id) => { const r = G.racers.find(x => x.id === id); return !!r && !r.finished; },
    apply(G, inp) { for (const r of HR().standings(G)) { if (r.finished) continue; const x = inp[r.id]; if (x) { for (const m of x.minors || []) HR().minor(G, r.id, m && m.id ? m.id : m); const p = x.plan || {}; HR().plan(G, r.id, { throttle: p.throttle, way: p.way, move: p.move || null }); } else { HR().autoMinors(G, r); HR().plan(G, r.id, 'auto'); } } HR().resolve(G); },
    winner: G => { const s = HR().standings(G)[0]; return { ids: [s.id], text: s.name }; } } };

/* ---------- host ---------- */
function hostOpen(o) {   // o: { me: {id, name}, v, cfg: { game, ... }, entry, hooks: { D, now?, changed? } }
  return { role: 'host', id: newId(), v: o.v, me: o.me, phase: 'lobby', cfg: copy(o.cfg) || {}, entry: copy(o.entry), seats: {}, gn: 0, G: null, setup: null, pid: {}, inp: {}, auto: {}, at: {}, heard: {}, opened: {}, go: {}, ct: {}, hooks: o.hooks || {} }; }
const now = X => X.hooks.now ? X.hooks.now() : Date.now();
/* v0.315: everyone starts each round's replay together. The referee stamps the round with a start time on the hub's own clock
   (every check-in brings it back), far enough ahead for the slowest check-in to have fetched it. */
const hubNow = X => X.hooks.hub ? X.hooks.hub() : now(X), HOLD_MAX = 12000;
function lead(H) { if (!H.hooks.ct) return 0; const them = Object.keys(H.pid).filter(f => f !== H.me.id && !H.auto[f] && !away(H, f)); if (!them.length) return 0;
  const own = H.hooks.ct() || 1500, slow = Math.max(...them.map(f => H.ct[f] || own)); return Math.round(Math.max(2500, Math.min(9000, own * 0.8 + slow * 1.5 + 600))); }
function startsIn(X, n) { const g = X.go && X.go[n], w = g ? g - hubNow(X) : 0; return w > 0 && w < HOLD_MAX ? w : 0; }
function eager(X) {   // our plan is in and we're waiting to hear: check in as often as we can
  if (X.role === 'client') return X.phase === 'live' && !!X.mine && X.mine.n >= X.log.length; return X.phase === 'live' && !!X.G && !!X.inp[X.me.id] && !GAMES[X.cfg.game].done(X.G); }
function info(X) {
  if (X.role === 'client') return { id: X.id, join: 1, v: X.v, n: X.me.name, gn: X.gn, en: X.phase === 'lobby' ? X.entry : undefined, got: X.setup ? X.setup.gn : 0, at: X.round, ct: X.hooks.ct ? X.hooks.ct() || undefined : undefined, pl: X.mine ? [X.mine.gn, X.mine.n, X.mine.inp] : undefined, k: X.k };
  const out = { id: X.id, h: 1, t: now(X), ph: X.phase, v: X.v, cfg: X.cfg, gn: X.gn, st: {} }; for (const f in X.seats) out.st[f] = X.seats[f].name;
  if (!X.G && X.old) out.rs = X.old.slice(-SHOWN).map((r, i, L) => [X.old.length - L.length + i, r]);   // someone may still be catching the end of the last one
  if (X.G) { const R = X.G.rec; out.n = R.length; out.rs = R.slice(-SHOWN).map((r, i, L) => { const k = R.length - L.length + i; return X.go[k] ? [k, r, X.go[k]] : [k, r]; }); out.w = waiting(X).map(w => [w.id, w.away ? 1 : 0]); out.au = Object.keys(X.pid).filter(f => X.auto[f] || away(X, f)); out.over = GAMES[X.cfg.game].done(X.G) ? 1 : 0; }
  return out; }
function away(H, f) { return f !== H.me.id && H.phase === 'live' && now(H) - (H.heard[f] || 0) > AWAY_MS; }
function waiting(H) {   // who the round is still waiting for
  if (!H.G || H.phase !== 'live' || GAMES[H.cfg.game].done(H.G)) return []; const g = GAMES[H.cfg.game], n = g.rounds(H.G);
  return Object.keys(H.pid).filter(f => g.playing(H.G, H.pid[f]) && !(H.inp[f] && H.inp[f].n === n) && !H.auto[f]).map(f => ({ id: f, name: f === H.me.id ? H.me.name : (H.seats[f] || {}).name || '?', away: away(H, f), here: (H.at[f] || 0) >= n })); }
function hostRead(H, members) {   // everyone's check-ins: who's in, their robots, their plans. True if anything changed.
  let ch = false; const seen = {};
  for (const m of members || []) { const b = m.info && m.info.gm; if (!b || b.id !== H.id || !b.join || m.id === H.me.id) continue; seen[m.id] = 1; if (b.k !== (H.k0 || {})[m.id]) { (H.k0 = H.k0 || {})[m.id] = b.k; H.heard[m.id] = now(H); } if (b.ct) H.ct[m.id] = +b.ct || 0;
    if (H.phase === 'lobby') { if (b.v !== H.v) { continue; } const s = JSON.stringify(b.en || null); if (!H.seats[m.id] ? Object.keys(H.seats).length < (H.cfg.max || 4) - 1 : H.seats[m.id].s !== s) { H.seats[m.id] = { name: b.n || m.ship, entry: b.en, s }; H.heard[m.id] = now(H); ch = true; } }
    else if (H.pid[m.id] && b.gn === H.gn) { if (b.at !== H.at[m.id]) { H.at[m.id] = b.at; H.opened[m.id] = now(H); ch = true; } const p = b.pl; if (p && p[0] === H.gn) { const o = H.inp[m.id], s = JSON.stringify(p[2]); if (p[1] === GAMES[H.cfg.game].rounds(H.G) && !(o && o.n === p[1] && o.s === s)) { H.inp[m.id] = { n: p[1], x: p[2], s }; ch = true; } } else if (H.inp[m.id] && H.inp[m.id].n === GAMES[H.cfg.game].rounds(H.G)) { delete H.inp[m.id]; ch = true; } } }
  if (H.phase === 'lobby') for (const f in H.seats) if (!seen[f] && members && now(H) - (H.heard[f] || 0) > 9000) { delete H.seats[f]; ch = true; }
  return step(H) || ch; }
function hostStart(H, setup) {   // setup: the game's own setup, its human seats named by pid. Returns the mail to send.
  H.gn++; H.pid = {}; H.inp = {}; H.go = {}; H.auto = {}; H.at = {}; H.opened = {}; H.pid[H.me.id] = 'p0'; Object.keys(H.seats).forEach((f, i) => { H.pid[f] = 'p' + (i + 1); H.heard[f] = now(H); });
  H.setup = { gn: H.gn, game: H.cfg.game, su: copy(setup), pid: copy(H.pid), cfg: copy(H.cfg) }; H.G = GAMES[H.cfg.game].create(copy(setup), H.hooks.D); H.phase = 'live'; H.old = null;
  return Object.keys(H.seats).map(f => ({ to: f, bt: { gm: 1, t: 'start', id: H.id, s: H.setup } })); }
function hostMail(H, from, bt) { if (!bt || bt.id !== H.id) return null; if (bt.t === 'leave') { if (H.phase === 'lobby') delete H.seats[from]; else H.auto[from] = true; step(H); return null; }
  if (bt.t === 'resend' && H.setup && H.pid[from]) return { to: from, bt: { gm: 1, t: 'log', id: H.id, s: bt.all ? H.setup : undefined, gn: H.gn, rs: copy(H.G ? H.G.rec : H.old || []) } }; return null; }
function step(H) {   // play the round if every plan is in
  if (!H.G || H.phase !== 'live') return false; const g = GAMES[H.cfg.game]; if (g.done(H.G)) return false; const n = g.rounds(H.G), T = +H.cfg.timer || 0;
  for (const w of waiting(H)) { if (w.away) continue; if (T && w.here && now(H) - (H.opened[w.id] || now(H)) > (T + 6) * 1000) continue; return false; }   // (six seconds' grace: a plan takes a moment to arrive)
  const inp = {}; for (const f in H.pid) if (!H.auto[f] && H.inp[f] && H.inp[f].n === n) inp[H.pid[f]] = H.inp[f].x; g.apply(H.G, inp); H.inp = {}; const w = lead(H); if (w) H.go[n] = hubNow(H) + w; for (const f in H.opened) H.opened[f] = now(H) + w; if (H.hooks.resolved) H.hooks.resolved(); return true; }
function again(H) { H.phase = 'lobby'; H.old = H.G ? H.G.rec : null; H.G = null; H.inp = {}; H.auto = {}; for (const f in H.seats) H.heard[f] = now(H); }

/* ---------- joining player ---------- */
function clientOpen(o) { return { role: 'client', id: o.lobby, v: o.v, me: o.me, host: o.host, phase: 'lobby', cfg: copy(o.cfg) || {}, entry: copy(o.entry), gn: 0, setup: null, log: [], go: {}, n: 0, round: 0, mine: null, waits: [], autos: [], heard: 0, k: 0, seats: {}, hooks: o.hooks || {} }; }
function clientRead(C, members) { const h = (members || []).find(m => m.id === C.host.id), b = h && h.info && h.info.gm; C.k++; if (!C.heard) C.heard = now(C); if (!b || b.id !== C.id) { if (now(C) - C.heard > 12000 && C.phase !== 'gone') { C.phase = 'gone'; return true; } return false; }
  let ch = false; if (b.t !== C.lastT) { C.lastT = b.t; C.heard = now(C); } C.hostPh = b.ph; const s = JSON.stringify([b.cfg, b.st, b.w, b.au, b.n, b.ph, b.over]); if (s !== C.s) { C.s = s; ch = true; } C.cfg = b.cfg || C.cfg; C.seats = b.st || {}; C.waits = b.w || []; C.autos = b.au || [];
  if (b.ph === 'lobby' && C.phase === 'live' && C.setup && b.gn >= C.setup.gn && !C.watching) { C.phase = 'lobby'; ch = true; }
  if (b.ph === 'live' && (!C.setup || C.setup.gn !== b.gn) && b.st && b.st[C.me.id]) { if (!C.askAt || now(C) - C.askAt > 9000) { if (C.askAt && C.hooks.resend) C.hooks.resend(true); C.askAt = now(C); } }
  if (C.setup && b.gn === C.setup.gn) { let gap = false; for (const [n, r, g] of b.rs || []) if (n === C.log.length) { if (g) C.go[n] = g; C.log.push(r); ch = true; } else if (n > C.log.length) gap = true; if (gap && (!C.gapAt || now(C) - C.gapAt > 9000)) { C.gapAt = now(C); if (C.hooks.resend) C.hooks.resend(false); } }
  return ch; }
function clientMail(C, from, bt) { if (!bt || bt.id !== C.id || from !== C.host.id) return false; const take = s => { if (C.setup && C.setup.gn >= s.gn) return false; C.setup = s; C.gn = s.gn; C.log = []; C.go = {}; C.round = 0; C.mine = null; C.askAt = 0; C.phase = 'live'; if (C.hooks.started) C.hooks.started(); return true; };
  if (bt.t === 'start') return take(bt.s); if (bt.t === 'log') { if (bt.s) take(bt.s); if (C.setup && bt.gn === C.setup.gn) for (let i = C.log.length; i < (bt.rs || []).length; i++) C.log.push(bt.rs[i]); return true; } return false; }

/* ---------- what a fight or race screen needs, the same for host and joiner ---------- */
function seat(X) {   // o.mp for js/pitview.js and js/hullrunview.js
  const H = X.role === 'host', su = X.setup, gn = su.gn, nameOf = f => f === X.me.id ? 'you' : H ? (X.seats[f] || {}).name || '?' : f === X.host.id ? X.host.name : X.seats[f] || '?';
  return { host: H, me: su.pid[X.me.id], timer: +(su.cfg || {}).timer || 0, setup: su,
    rec: n => H ? (X.gn === gn && X.G ? X.G.rec[n] : (X.old || [])[n]) : C0(X, gn, n),
    at: n => { if (H) { X.at[X.me.id] = n; X.opened[X.me.id] = now(X); } else { X.round = n; } if (X.hooks.poke) X.hooks.poke(); },
    submit: (n, inp) => { const x = copy(inp); if (H) { X.inp[X.me.id] = { n, x, s: '' }; if (step(X) && X.hooks.resolved) return; } else X.mine = { gn, n, inp: x }; if (X.hooks.poke) X.hooks.poke(); },
    played: n => { if (X.gn === gn) (X.played = X.played || {})[n] = hubNow(X); },   // when our replay of a round began, on the hub's clock
    startsIn: n => X.gn === gn || !H ? startsIn(X, n) : 0, signal: () => X.hooks.ct ? X.hooks.ct() || 0 : 0,
    unsubmit: n => { if (H) { if (X.inp[X.me.id] && X.inp[X.me.id].n === n) delete X.inp[X.me.id]; } else X.mine = null; if (X.hooks.poke) X.hooks.poke(); },
    tick: () => { if (H) step(X); },
    waits: () => H ? waiting(X).map(w => ({ id: w.id, name: nameOf(w.id), away: w.away })) : X.waits.map(w => ({ id: w[0], name: nameOf(w[0]), away: !!w[1] })),
    autos: () => (H ? Object.keys(X.pid).filter(f => X.auto[f]) : X.autos).map(f => ({ id: f, name: nameOf(f) })), others: () => Object.keys(su.pid).filter(f => f !== X.me.id).map(f => ({ id: f, pid: su.pid[f], name: nameOf(f), auto: H ? !!X.auto[f] : X.autos.includes(f) })),
    setAuto: (f, on) => { if (!H) return; if (on) X.auto[f] = true; else delete X.auto[f]; step(X); if (X.hooks.poke) X.hooks.poke(); },
    stale: () => !H && (X.phase === 'gone' || now(X) - X.heard > STALE_MS), gone: () => !H && X.phase === 'gone' }; }
function C0(C, gn, n) { return C.setup && C.setup.gn === gn ? C.log[n] : null; }
function lobbies(members, meId) { return (members || []).filter(m => m.id !== meId && m.status === 'active' && m.info && m.info.gm && m.info.gm.h && m.info.gm.ph === 'lobby').map(m => ({ host: { id: m.id, name: m.ship }, id: m.info.gm.id, v: m.info.gm.v, cfg: m.info.gm.cfg || {}, n: Object.keys(m.info.gm.st || {}).length + 1 })); }
const API = { GAMES, startsIn, eager, hostOpen, hostRead, hostStart, hostMail, waiting, step, again, clientOpen, clientRead, clientMail, info, seat, lobbies };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.MPG = API;
})(typeof window !== 'undefined' ? window : globalThis);
