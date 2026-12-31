/* SPACED: Manifest — away fights with fleetmates (v0.374). No page code: js/ui/awayfriends.js gives it a transport and the screens.
   One fight, one record (AWAY's B.cmds). Whoever's turn it is holds the pen, and only they add to it; every other game reads on from what they've written, plays the
   same lines and gets the same fight. Raiders' turns, and anyone who has gone quiet, are written by the host. Small moves out of turn are asked for, and the pen
   holder writes them in. The record travels in each ship's check-in; only the start goes by mail, because it can be big. */
(function (root) {
'use strict';
const WD = () => root.AWAY || (typeof require === 'function' ? require('./away.js') : null), copy = x => (x == null ? x : JSON.parse(JSON.stringify(x)));
const WINDOW = 60, AWAY_MS = 45000, GONE_MS = 60000, newId = () => 'aw' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), now = X => (X.hooks.now ? X.hooks.now() : Date.now());
const base = o => ({ id: o.id || newId(), v: o.v, me: o.me, phase: 'lobby', cfg: copy(o.cfg) || {}, entry: null, heard: {}, stamp: {}, asks: [], q: 0, taken: {}, su: null, B: null, L: null, ready: {}, plan: null, plans: {}, hooks: o.hooks || {}, k: 0 });
function hostOpen(o) { return Object.assign(base(o), { role: 'host', seats: {} }); }                       // o: { me: {id,name}, v, cfg: { kind, title, place, max }, hooks }
function clientOpen(o) { return Object.assign(base(Object.assign({}, o, { id: o.lobby })), { role: 'client', host: o.host, seats: {} }); }
const size = n => (n >= 3 ? 2 : 3);   // two players bring three each, three bring two

/* ---------- the pen: who writes the next line. The same answer in every game with the same record ---------- */
const hostId = X => (X.role === 'host' ? X.me.id : X.host.id), autod = (X, id) => !!(X.B && X.B.auto && X.B.auto[id]);
function pen(X) { const B = X.B; if (!B || B.over || B.phase !== 'us') return hostId(X); const o = WD().turnOf(B); return !o || autod(X, o) ? hostId(X) : o; }
const mine = X => pen(X) === X.me.id;

/* ---------- what goes in our check-in ---------- */
function info(X) {
  X.k++; const o = { id: X.id, h: X.role === 'host' ? 1 : 0, v: X.v, k: X.k, n: X.me.name, ph: X.phase }; if (X.role === 'host') { o.cfg = X.cfg; o.st = {}; for (const f in X.seats) o.st[f] = [X.seats[f].name, X.seats[f].entry ? 1 : 0]; o.hr = X.entry ? 1 : 0; } else o.join = 1;
  if (X.phase === 'lobby') { if (X.role === 'client' && X.entry) o.en = X.entry; return o; }
  if (X.B) { const C = X.B.cmds, s0 = Math.max(0, C.length - WINDOW), b = begun(X); if (b) { o.at = C.length; o.s0 = s0; o.lg = C.slice(s0); } else { o.pl = X.plan; o.rd = X.ready[X.me.id] ? 1 : 0; } if (X.asks.length) o.ask = X.asks.slice(-6); if (Object.keys(X.taken).length) o.tk = X.taken; }
  return o; }
const begun = X => !!X.B && X.B.phase !== 'place';

/* ---------- lobby ---------- */
function hostStart(X, su) {   // su: a fight for js/away.js, everyone's people in it, each with .owner. Returns the mail to send
  X.su = copy(su); X.B = WD().create(copy(su), X.hooks.D); X.phase = 'live'; for (const f in X.seats) { X.heard[f] = now(X); } return Object.keys(X.seats).map(f => ({ to: f, bt: { aw: 1, t: 'start', id: X.id, su: X.su } })); }
function begin(X) {   // the host, once everyone's in place: put it all in the record and start
  const W = WD(), B = X.B, L = []; for (const f of B.owners || [X.me.id]) { const p = f === X.me.id ? X.plan : X.plans[f]; if (!p) continue; for (const id in p.at || {}) L.push(['place', id, p.at[id]]); for (const c of p.do || []) L.push(c); }
  rebuild(X, []); for (const c of L) W.apply(X.B, c); W.apply(X.B, ['begin']); return X.B.last || []; }
function rebuild(X, cmds) { const B = WD().create(copy(X.su), X.hooks.D); for (const c of cmds) WD().apply(B, c); B.auto = B.auto || {}; if (X.B && X.keepB) { const M = X.B.M; for (const k of Object.keys(X.B)) if (!(k in B)) delete X.B[k]; Object.assign(X.B, B); X.B.M = Object.assign(M, B.M); } else X.B = B; return X.B; }   // keepB: the screen is holding this one, so change it in place

/* ---------- mail ---------- */
function mail(X, from, bt) {
  if (!bt || bt.id !== X.id) return null; const W = WD();
  if (bt.t === 'start' && X.role === 'client' && from === X.host.id && X.phase === 'lobby') { X.su = bt.su; X.B = W.create(copy(bt.su), X.hooks.D); X.phase = 'live'; X.heard[from] = now(X); if (X.hooks.started) X.hooks.started(); return null; }
  if (bt.t === 'leave') { if (X.phase === 'lobby') delete X.seats[from]; else X.left = Object.assign(X.left || {}, { [from]: 1 }); return null; }
  if (bt.t === 'resend' && X.su) return { to: from, bt: { aw: 1, t: 'log', id: X.id, su: bt.all ? X.su : undefined, lg: begun(X) ? X.B.cmds : [] } };
  if (bt.t === 'log') { if (bt.su && !X.B) { X.su = bt.su; X.B = W.create(copy(bt.su), X.hooks.D); X.phase = 'live'; if (X.hooks.started) X.hooks.started(); } if (bt.lg && (!X.L || bt.lg.length > X.L.length)) X.L = bt.lg; X.askAt = 0; } return null; }

/* ---------- reading everyone's check-ins ---------- */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function read(X, members) {
  let ch = false; const T = now(X); for (const m of members || []) { const b = m.info && m.info.aw; if (!b || b.id !== X.id || m.id === X.me.id) continue; if (b.k !== X.stamp[m.id]) { X.stamp[m.id] = b.k; X.heard[m.id] = T; }
    if (X.role === 'host' && X.phase === 'lobby' && b.join) { if (b.v !== X.v) continue; const s = X.seats[m.id]; if (!s && Object.keys(X.seats).length >= (X.cfg.max || 3) - 1) continue; if (!s || !same(s.entry || null, b.en || null)) { X.seats[m.id] = { name: b.n || m.ship, entry: b.en || null }; ch = true; } }
    if (X.role === 'client' && m.id === X.host.id) { const s = JSON.stringify([b.cfg, b.st, b.ph, b.hr]); if (s !== X.s) { X.s = s; ch = true; } X.cfg = b.cfg || X.cfg; X.seats = b.st || X.seats; X.hostPh = b.ph; X.hostReady = b.hr; if (b.ph === 'live' && !X.B && X.seats[X.me.id]) { if (X.askAt && T - X.askAt > 9000 || !X.askAt) { if (X.askAt && X.hooks.resend) X.hooks.resend(true); X.askAt = T; } } }
    if (X.B) { if (b.pl && !begun(X)) { if (!same(X.plans[m.id], b.pl)) { X.plans[m.id] = b.pl; ch = true; } } if (!!b.rd !== !!X.ready[m.id] && !begun(X)) { X.ready[m.id] = b.rd ? 1 : 0; ch = true; }
      if (b.tk && b.tk[X.me.id]) { const n0 = X.asks.length; X.asks = X.asks.filter(a => a[0] > b.tk[X.me.id]); if (X.asks.length !== n0) ch = true; }
      if (b.lg && b.at > (X.L ? X.L.length : 0)) { const L = X.L || []; if (b.s0 <= L.length) { X.L = L.slice(0, b.s0).concat(b.lg); ch = true; } else if (!X.gapAt || T - X.gapAt > 6000) { X.gapAt = T; if (X.hooks.resend) X.hooks.resend(false, m.id); } }
      for (const a of b.ask || []) { if (a[0] > (X.seen && X.seen[m.id] || 0)) { (X.seen = X.seen || {})[m.id] = a[0]; (X.todo = X.todo || []).push([m.id, a[0], a[1]]); ch = true; } } } }
  if (X.role === 'host' && X.phase === 'lobby') for (const f in X.seats) if (T - (X.heard[f] || 0) > 12000) { delete X.seats[f]; ch = true; }
  return ch; }

/* ---------- catching up, and writing ---------- */
/* the next line to play on this screen: { c } a line; { fork: true } our copy went a different way (we were cut off): start again from theirs; null: up to date */
function next(X) { const L = X.L, C = X.B ? X.B.cmds : null; if (!L || !C || !L.length) return null; if (!begun(X)) return { start: true }; if (C.length < L.length) { const i = C.length - 1; if (i >= 0 && !same(C[i], L[i])) return { fork: true }; return { c: L[C.length] }; } return null; }
function catchUp(X, n) { const L = X.L.slice(0, n == null ? X.L.length : n); return rebuild(X, L); }
/* somebody else's small moves, for the pen holder to write in. Returns lines to play */
function asked(X) { const W = WD(), out = []; for (const [f, q, c] of X.todo || []) { X.taken[f] = Math.max(X.taken[f] || 0, q); if (!mine(X)) continue; const u = X.B && W.byId(X.B, c[1]), m = u && W.def(X.B, c[0]); if (!u || u.owner !== f || !m || m.kind !== 'small' || W.can(X.B, c[1], c[0], c[2] || {})) continue; out.push(c); } if (mine(X)) X.todo = []; return out; }
function ask(X, c) { X.q = Math.max(X.q + 1, Date.now() % 1e9); X.asks.push([X.q, c]); }
/* the host fills in for anyone who's gone quiet, and stops when they're back. Returns lines to write */
const quiet = (X, f) => f !== X.me.id && ((X.left || {})[f] || now(X) - (X.heard[f] || 0) > AWAY_MS);
function cover(X) { if (X.role !== 'host' || !begun(X) || X.B.over) return []; const out = [], o = WD().turnOf(X.B); for (const f of X.B.owners || []) { if (f === X.me.id) continue; const q = quiet(X, f) || (X.stepIn || {})[f], a = autod(X, f); if (q && !a && (o === f || pen(X) === X.me.id)) out.push(['auto', f, 1]); else if (!q && a && pen(X) === X.me.id) out.push(['auto', f, 0]); } return out; }
const hostGone = X => X.role === 'client' && X.phase === 'live' && !!X.B && ((X.left || {})[X.host.id] || now(X) - (X.heard[X.host.id] || 0) > GONE_MS);
const eager = X => X.phase === 'live' && !!X.B && !X.B.over && (!mine(X) || X.asks.length > 0 || !begun(X));
const allReady = X => (X.B.owners || [X.me.id]).every(f => X.ready[f] || quiet(X, f));
function lobbies(members, meId) { return (members || []).filter(m => m.id !== meId && m.status === 'active' && m.info && m.info.aw && m.info.aw.h && m.info.aw.ph === 'lobby').map(m => ({ host: { id: m.id, name: m.ship }, id: m.info.aw.id, v: m.info.aw.v, cfg: m.info.aw.cfg || {}, n: Object.keys(m.info.aw.st || {}).length + 1 })); }
const API = { hostOpen, clientOpen, size, pen, mine, info, begun, hostStart, begin, rebuild, mail, read, next, catchUp, asked, ask, cover, quiet, autod, hostGone, hostId, eager, allReady, lobbies };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.MPA = API;
})(typeof window !== 'undefined' ? window : globalThis);
