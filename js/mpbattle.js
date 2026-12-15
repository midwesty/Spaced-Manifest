/* SPACED: Manifest — fleet battles (v0.135).
   Every player's game runs the same battle from the same start. Only the moves travel:
   - big one-off things (a joiner's Gale, the start of the fight) go by fleet mail;
   - the stream of moves goes in each ship's check-in info (no feed lines, no mail rows).
   The host is the referee: joiners send their moves to the host, the host puts every move
   in one order (the battle's own record of inputs, B.rec) and publishes it. Nobody's game
   runs past the point the host has published, so everyone sees the same fight.
   This file has no page code: ui.js gives it a transport (send mail, check in now) and hooks. */
(function (root) {
'use strict';
const BT = () => root.BATTLE || (typeof require === 'function' ? require('./battle.js') : null);
const WINDOW = 80;          // how many recent moves the host repeats in every check-in
const STALE_MS = 25000;     // a client that hears nothing new from the host for this long says so

function newId() { return 'fb' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

/* ---------- host ---------- */
function hostOpen(o) {   // o: { me: {id, name}, v, cfg: {mission, tier}, hooks }
  return { role: 'host', id: newId(), v: o.v, me: o.me, phase: 'lobby', cfg: Object.assign({}, o.cfg || {}), seats: {}, seen: {}, auto: {}, held: false, B: null, pid: {}, hooks: o.hooks || {}, rej: [] };
}
function hostInfo(H) {
  const out = { id: H.id, h: 1, t: Date.now(), ph: H.phase, v: H.v, hn: H.me.name, cfg: H.cfg, seats: {}, held: H.held ? 1 : 0, ack: Object.assign({}, H.seen) };
  for (const f in H.seats) out.seats[f] = { n: H.seats[f].name, r: H.seats[f].ready ? 1 : 0 };
  if (H.B) { const rec = H.B.rec || [], s0 = Math.max(0, rec.length - WINDOW); out.at = H.B.acts || 0; out.n = rec.length; out.s0 = s0; out.lg = rec.slice(s0).map(e => [e.n, e.k, e.s, e.o]); out.over = H.B.over ? 1 : 0; }
  if (H.rej.length) out.rj = H.rej.slice(-10);
  return out;
}
function hostMail(H, from, fromName, bt) {   // a join, or a request for the whole record
  if (!bt || bt.id !== H.id) return null;
  if (bt.t === 'join') {
    if (H.phase !== 'lobby') return { to: from, bt: { t: 'nope', id: H.id, why: 'That fight has already started.' } };
    if (bt.v !== H.v) return { to: from, bt: { t: 'nope', id: H.id, why: 'You are on a different version of the game (' + bt.v + ', the host has ' + H.v + '). Reload the page to update, then join again.' } };
    H.seats[from] = { name: bt.name || fromName, gale: bt.gale, ready: true }; if (H.hooks.lobby) H.hooks.lobby(); return null;
  }
  if (bt.t === 'leave') { delete H.seats[from]; if (H.hooks.lobby) H.hooks.lobby(); return null; }
  if (bt.t === 'resend' && H.B) return { to: from, bt: { t: 'log', id: H.id, lg: (H.B.rec || []).map(e => [e.n, e.k, e.s, e.o]) } };
  return null;
}
function hostStart(H, setup) {   // setup: our battleSetup(); the joiners' Gales are added as allies
  const ids = Object.keys(H.seats).filter(f => H.seats[f].ready && H.seats[f].gale);
  setup.allies = ids.map(f => Object.assign({}, H.seats[f].gale, { owner: f, ownerName: H.seats[f].name }));
  setup.gale = Object.assign({}, setup.gale, { owner: H.me.id, ownerName: H.me.name });
  H.pid = {}; ids.forEach((f, k) => { H.pid[f] = 'p' + (k + 1); });
  setup.home = H.cfg.home || null;   // v0.136: the home station for rewards travels with the start
  H.B = BT().start(setup, H.hooks.D); H.phase = 'live'; H.setup = setup;
  return ids.map(f => ({ to: f, bt: { t: 'start', id: H.id, setup, me: H.pid[f], hn: H.me.name } }));
}
function forceCharge(B, sid) { const s = BT().shipById(B, sid); if (s) s.helm.charges = Math.max(s.helm.charges, 1); }
function hostRead(H, members) {   // joiners' moves from their check-ins. Returns how many were applied.
  if (!H.B || H.phase !== 'live') return 0; let n = 0;
  for (const m of members || []) { const bt = m.info && m.info.bt; if (!bt || bt.id !== H.id || !bt.join) continue; const sid = H.pid[m.id]; if (!sid) continue;
    for (const [q, k, o] of bt.out || []) { if (q <= (H.seen[m.id] || 0)) continue; H.seen[m.id] = q;
      if (H.B.over) continue;
      const why = k === 'h' ? (forceCharge(H.B, sid), BT().helm(H.B, sid, o)) : BT().order(H.B, sid, o);
      if (why) H.rej.push([m.id, q, why]); else n++; } }
  return n;
}
function hostAuto(H, B) {   // autopilot for a player who stepped away: point guns at the nearest enemy, or brace
  const w = B.waiting; if (!w || B.queued[w] || !H.auto[w]) return;
  const s = BT().shipById(B, w), f = s && BT().foes(B, s)[0];
  if (!f || BT().order(B, w, { move: 'point_guns', target: f.id })) BT().order(B, w, { move: 'brace' });
}

/* ---------- joining player ---------- */
function clientOpen(o) {   // o: { me: {id, name}, v, host: {id, name}, lobby: id, hooks }
  return { role: 'client', id: o.lobby, v: o.v, me: o.me, host: o.host, phase: 'lobby', out: [], q: 0, log: [], at: 0, held: false, heard: Date.now(), B: null, sid: null, hooks: o.hooks || {}, gap: false };
}
function clientInfo(C) { return { id: C.id, join: 1, v: C.v, out: C.out.slice(-30), ph: C.phase }; }
function clientMail(C, from, bt) {
  if (!bt || bt.id !== C.id || from !== C.host.id) return null;
  if (bt.t === 'nope') { C.phase = 'refused'; if (C.hooks.refused) C.hooks.refused(bt.why); return null; }
  if (bt.t === 'start' && C.phase === 'lobby') {
    C.B = BT().start(bt.setup, C.hooks.D); C.B.playing = true; C.B.script = C.log; C.B.si = 0; C.sid = bt.me; C.phase = 'live'; C.setup = bt.setup; C.heard = Date.now();
    if (C.hooks.started) C.hooks.started(); return null; }
  if (bt.t === 'log') { const all = bt.lg || []; for (let i = C.log.length; i < all.length; i++) C.log.push(toEntry(all[i])); C.gap = false; if (C.hooks.moved) C.hooks.moved(); }
  return null;
}
const toEntry = a => ({ n: a[0], k: a[1], s: a[2], o: a[3] });
function clientRead(C, members) {   // the host's check-in: new moves, how far it has run, hold, what it has taken from us
  const h = (members || []).find(m => m.id === C.host.id), bt = h && h.info && h.info.bt; if (!bt || bt.id !== C.id) return { changed: false };
  let changed = false;
  if (bt.ack && bt.ack[C.me.id] != null) { const a = bt.ack[C.me.id], n0 = C.out.length; C.out = C.out.filter(x => x[0] > a); if (C.out.length !== n0) changed = true; }
  for (const r of bt.rj || []) if (r[0] === C.me.id && !(C.rejSeen || {})[r[1]]) { C.rejSeen = C.rejSeen || {}; C.rejSeen[r[1]] = 1; if (C.hooks.rejected) C.hooks.rejected(r[2]); }
  if (C.held !== !!bt.held) { C.held = !!bt.held; changed = true; }
  if (C.phase === 'live' && bt.lg) {
    if (bt.s0 > C.log.length) { if (!C.gap) { C.gap = true; if (C.hooks.resend) C.hooks.resend(); } }
    else for (let j = C.log.length - bt.s0; j < bt.lg.length; j++) { C.log.push(toEntry(bt.lg[j])); changed = true; }
    if (!C.gap && (bt.at || 0) !== C.at) { C.at = bt.at || 0; changed = true; }
  }
  if (bt.t && bt.t !== C.lastT) { C.lastT = bt.t; C.heard = Date.now(); }
  return { changed, phase: bt.ph };
}
function clientSend(C, k, o) { C.q++; C.out.push([C.q, k, o]); }
function clientStale(C) { return C.phase === 'live' && !C.held && Date.now() - C.heard > STALE_MS; }

/* ---------- reading the fleet for open lobbies ---------- */
function lobbies(members, meId) {
  return (members || []).filter(m => m.id !== meId && m.status === 'active' && m.info && m.info.bt && m.info.bt.h && m.info.bt.ph === 'lobby').map(m => ({ host: { id: m.id, name: m.ship }, id: m.info.bt.id, v: m.info.bt.v, cfg: m.info.bt.cfg || {}, seats: m.info.bt.seats || {}, hn: m.info.bt.hn }));
}

const API = { hostOpen, hostInfo, hostMail, hostStart, hostRead, hostAuto, clientOpen, clientInfo, clientMail, clientRead, clientSend, clientStale, lobbies, WINDOW };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.MPB = API;
})(typeof window !== 'undefined' ? window : globalThis);
