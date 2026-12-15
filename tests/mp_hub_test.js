/* Fleet battles through the real hub script (in memory): a host and a friend join a fleet, open a lobby,
   join by mail, and fight it out moving only through check-ins. Run: node tests/mp_hub_test.js */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const load = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
require('../js/fleet.js'); const FLEET = globalThis.FLEET;
const BT = require('../js/battle.js'), MPB = require('../js/mpbattle.js');
const rooms = load('rooms.json'), D = { battle: load('battle.json'), room: Object.fromEntries(rooms.map(r => [r.id, r])) };
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const hub = FLEET.hubFromSource(fs.readFileSync(path.join(ROOT, 'hub', 'Code.gs'), 'utf8'), 'pw');
const gale = name => ({ name, hull: 300, shield: 60, guns: 16, sensors: 12, mass: 1500, speed: 1, rooms: { gun_pod: [{ mk: 1, out: 1, crew: true }] }, craft: [], ammo: {}, crew: { gun_crew: ['A'] } });
const crew = { gun_crew: ['Dale'], drone_ops: [], bridge: ['Mara'], dock_crew: [] };
const me = (id, name) => ({ id, name, captain: 'Captain ' + name });
const A = me('shipA', 'Virgin Gale'), Bm = me('shipB', 'Wandering Lark');
for (const s of [A, Bm]) { const r = hub({ pass: 'pw', act: 'join', ship: s }); ok(r.ok, 'joined the fleet: ' + s.name); }
let mid = 0; const newMid = () => 'm' + (++mid) + 'x' + Date.now().toString(36);
const send = (from, to, bt) => { const r = hub({ pass: 'pw', act: 'send', ship: from, to, kind: 'gift', mid: newMid(), note: '⚔ fleet battle', payload: JSON.stringify({ v: 1, bt }) }); ok(r.ok, 'mail sent: ' + bt.t + (r.error ? ' (' + r.error + ')' : '')); };
const sync = (s, bt) => hub({ pass: 'pw', act: 'sync', ship: s, info: { day: 1, bt }, posts: [], since: 0 });
const takeMail = (s, r) => (r.inbox || []).filter(x => { try { return JSON.parse(x.payload).bt; } catch (e) { return false; } }).map(x => { const c = hub({ pass: 'pw', act: 'claim', ship: s, mid: x.id, accept: true }); ok(c.ok, 'claimed ' + x.id); return { from: x.from, fromName: x.fromName, bt: JSON.parse(c.payload).bt }; });
// lobby
const H = MPB.hostOpen({ me: { id: A.id, name: A.name }, v: '9', cfg: { mission: 'skirmish', tier: 1 }, hooks: { D } });
sync(A, MPB.hostInfo(H)); const rB = sync(Bm, null), ls = MPB.lobbies(rB.members, Bm.id); ok(ls.length === 1 && ls[0].id === H.id, 'the friend sees the lobby in the hub');
const C = MPB.clientOpen({ me: { id: Bm.id, name: Bm.name }, v: '9', host: ls[0].host, lobby: H.id, hooks: { D } });
send(Bm, A.id, { t: 'join', id: H.id, v: '9', name: Bm.name, gale: gale('the Wandering Lark') });
for (const m of takeMail(A, sync(A, MPB.hostInfo(H)))) MPB.hostMail(H, m.from, m.fromName, m.bt);
ok(Object.keys(H.seats).length === 1, 'the host has the friend in the lobby');
for (const x of MPB.hostStart(H, { seed: 21, gale: gale('the Virgin Gale'), crew, tier: 1, system: { name: 'T' } })) send(A, x.to, x.bt);
for (const m of takeMail(Bm, sync(Bm, MPB.clientInfo(C)))) MPB.clientMail(C, m.from, m.bt);
ok(C.phase === 'live' && C.sid === 'p1', 'the friend got the start');
// the fight, through check-ins only
const pick = (B, sid) => { const s = BT.shipById(B, sid), f = BT.foes(B, s)[0]; return f ? { move: 'point_guns', target: f.id } : { move: 'brace' }; };
let guard = 0, maxInfo = 0;
while (!H.B.over && guard++ < 3000) {
  if (H.B.waiting === 'gale' && !H.B.queued.gale) BT.order(H.B, 'gale', pick(H.B, 'gale'));
  let g = 0; while (!H.B.over && g++ < 400) { BT.step(H.B, 1); if (H.B.waiting && !H.B.queued[H.B.waiting]) break; }
  const hi = MPB.hostInfo(H); maxInfo = Math.max(maxInfo, JSON.stringify({ day: 1, bt: hi }).length); sync(A, hi);
  const rb = sync(Bm, MPB.clientInfo(C)); MPB.clientRead(C, rb.members);
  let k = 0; while (!C.B.over && k++ < 400) { BT.feed(C.B); if (C.B.waiting && !C.B.queued[C.B.waiting]) break; if ((C.B.acts || 0) >= C.at) { const cu = BT.current(C.B); if (!(cu && cu.you && !C.B.queued[cu.id])) break; } BT.step(C.B, 1); }
  if (C.B.waiting === 'p1' && !C.out.length) MPB.clientSend(C, 'o', pick(C.B, 'p1'));
  const r2 = sync(Bm, MPB.clientInfo(C)); MPB.hostRead(H, sync(A, MPB.hostInfo(H)).members);
}
for (let k = 0; k < 3; k++) { const rb = sync(Bm, MPB.clientInfo(C)); MPB.clientRead(C, rb.members); let q = 0; while (!C.B.over && q++ < 400) { BT.feed(C.B); if ((C.B.acts || 0) >= C.at) break; BT.step(C.B, 1); } }
ok(H.B.over && C.B.over && H.B.over.result === C.B.over.result, 'both ships see the same ending through the hub (' + (H.B.over || {}).result + ', ' + H.B.round + ' rounds)');
ok(JSON.stringify(C.B.ships.map(s => Math.round(s.hull))) === JSON.stringify(H.B.ships.map(s => Math.round(s.hull))), 'every ship ends the same');
ok(maxInfo < 15000, 'the battle check-in stays under the hub limit (' + maxInfo + ' characters)');
console.log((fails ? fails + ' FAILED' : 'ALL PASSED') + ' (' + n + ' checks)'); process.exit(fails ? 1 : 0);
