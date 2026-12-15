/* Fleet battle lab: a host and two joining players, talking only through check-in info and mail,
   must end up with exactly the same battle. Run: node tests/mp_test.js */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const load = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
const BT = require('../js/battle.js'), MPB = require('../js/mpbattle.js');
const rooms = load('rooms.json'), D = { battle: load('battle.json'), room: Object.fromEntries(rooms.map(r => [r.id, r])) };
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const gale = (name, o) => Object.assign({ name, hull: 300, shield: 60, guns: 16, sensors: 12, mass: 1500, speed: 1, rooms: { gun_pod: [{ mk: 1, out: 1, crew: true }], drone_bay: [{ mk: 1, out: 1, crew: true }] }, craft: [], ammo: { chaff: 2 } }, o || {});
const crew = { gun_crew: ['Dale'], drone_ops: ['Oscar'], bridge: ['Mara'], dock_crew: ['Sam'] };

function runFleetBattle(seed, opts) {
  opts = opts || {};
  const hooks = { D };
  const H = MPB.hostOpen({ me: { id: 'HOST', name: 'Virgin Gale' }, v: '1', cfg: { mission: opts.mission || 'skirmish', tier: 1 }, hooks });
  const names = ['Wandering Lark', 'Kestrel'], C = names.map((nm, i) => MPB.clientOpen({ me: { id: 'C' + i, name: nm }, v: '1', host: { id: 'HOST', name: 'Virgin Gale' }, lobby: H.id, hooks }));
  // joining: by mail
  C.forEach((c, i) => MPB.hostMail(H, c.me.id, c.me.name, { t: 'join', id: H.id, v: '1', name: c.me.name, gale: gale('the ' + c.me.name) }));
  ok(Object.keys(H.seats).length === 2, 'two players joined the lobby');
  const bad = MPB.hostMail(H, 'X', 'Old', { t: 'join', id: H.id, v: '0', name: 'Old', gale: gale('old') }); ok(bad && /different version/.test(bad.bt.why), 'a different version is turned away');
  const starts = MPB.hostStart(H, { seed, gale: gale('the Virgin Gale'), crew, tier: 1, mission: opts.mission || 'skirmish', system: { name: 'Test' } });
  ok(starts.length === 2 && H.B.np === 3 && BT.players(H.B).length === 3, 'the fight starts with three Gales');
  starts.forEach(s => MPB.clientMail(C.find(c => c.me.id === s.to), 'HOST', s.bt));
  ok(C.every(c => c.phase === 'live' && c.B && c.sid), 'both players get the start by mail');
  // the loop: everyone checks in, the host referees
  const infos = () => [{ id: 'HOST', ship: 'Virgin Gale', status: 'active', info: { bt: MPB.hostInfo(H) } }].concat(C.map(c => ({ id: c.me.id, ship: c.me.name, status: 'active', info: { bt: MPB.clientInfo(c) } })));
  const pick = (B, sid) => { const s = BT.shipById(B, sid), f = BT.foes(B, s)[0]; return f ? { move: 'point_guns', target: f.id } : { move: 'brace' }; };
  let guard = 0, helmed = 0;
  const hostRun = () => { let g = 0; while (!H.B.over && g++ < 400) { if (H.held) break; MPB.hostAuto(H, H.B); BT.step(H.B, 1); if (H.B.waiting && !H.B.queued[H.B.waiting]) break; } };
  const clientRun = c => { let g = 0; while (!c.B.over && g++ < 400) { BT.feed(c.B); if (c.B.waiting && !c.B.queued[c.B.waiting]) break; if ((c.B.acts || 0) >= c.at) { const cu = BT.current(c.B); if (!(cu && cu.you && !cu.lance && !c.B.queued[cu.id])) break; } BT.step(c.B, 1); } };
  while (!H.B.over && guard++ < 4000) {
    // the host acts for itself when it's its turn
    if (H.B.waiting === 'gale' && !H.B.queued.gale) BT.order(H.B, 'gale', pick(H.B, 'gale'));
    if (guard % 7 === 0) { const g = BT.shipById(H.B, 'gale'); if (g.helm.charges > 0 && BT.helm(H.B, 'gale', { kind: 'vent' }) === '') helmed++; }
    hostRun();
    // players read the host, catch up, and answer when it's their turn
    const M = infos();
    for (const c of C) { MPB.clientRead(c, M); clientRun(c);
      if (c.B.waiting === c.sid && !c.out.some(x => x[1] === 'o')) MPB.clientSend(c, 'o', pick(c.B, c.sid));
      if (guard % 11 === 0 && c.me.id === 'C1') MPB.clientSend(c, 'h', { kind: 'vent' }); }
    // the host reads the players' check-ins
    MPB.hostRead(H, infos());
  }
  // let the players catch up to the end
  for (let k = 0; k < 5; k++) { const M = infos(); for (const c of C) { MPB.clientRead(c, M); clientRun(c); } }
  return { H, C, helmed };
}

for (const seed of [5, 17, 29]) {
  const { H, C } = runFleetBattle(seed);
  ok(H.B.over, 'seed ' + seed + ': the fleet battle finishes (' + (H.B.over || {}).result + ' in ' + H.B.round + ' rounds)');
  for (const c of C) {
    ok(c.B.over && c.B.over.result === H.B.over.result, 'seed ' + seed + ': ' + c.me.name + ' sees the same ending');
    ok(c.B.log.length === H.B.log.length, 'seed ' + seed + ': ' + c.me.name + ' saw every event (' + c.B.log.length + ' of ' + H.B.log.length + ')');
    ok(JSON.stringify(c.B.ships.map(s => [s.id, Math.round(s.hull), !!s.down])) === JSON.stringify(H.B.ships.map(s => [s.id, Math.round(s.hull), !!s.down])), 'seed ' + seed + ': every ship ends the same for ' + c.me.name);
    const r = BT.result(c.B, c.sid); ok(r.me === c.sid && r.share > 0.3 && r.share < 0.34, 'seed ' + seed + ': ' + c.me.name + ' gets a third of the salvage');
  }
  ok(H.B.log.some(l => l.who === 'p1') && H.B.log.some(l => l.who === 'p2'), 'seed ' + seed + ': both fleet mates acted');
}
// a window gap (a player away too long) asks for the whole record
{ const H = MPB.hostOpen({ me: { id: 'HOST', name: 'G' }, v: '1', cfg: {}, hooks: { D } }); const c = MPB.clientOpen({ me: { id: 'C0', name: 'L' }, v: '1', host: { id: 'HOST', name: 'G' }, lobby: H.id, hooks: { D, resend: () => { asked = true; } } }); let asked = false;
  MPB.hostMail(H, 'C0', 'L', { t: 'join', id: H.id, v: '1', name: 'L', gale: gale('the L') }); const st = MPB.hostStart(H, { seed: 3, gale: gale('the G'), crew, tier: 1, system: { name: 'T' } }); MPB.clientMail(c, 'HOST', st[0].bt);
  for (let i = 0; i < 120; i++) H.B.rec.push({ n: 0, k: 'h', s: 'gale', o: { kind: 'vent' } });
  MPB.clientRead(c, [{ id: 'HOST', info: { bt: MPB.hostInfo(H) } }]); ok(asked && c.gap, 'a player who missed too much asks for the whole record');
  const reply = MPB.hostMail(H, 'C0', 'L', { t: 'resend', id: H.id }); MPB.clientMail(c, 'HOST', reply.bt); ok(!c.gap && c.log.length === H.B.rec.length, 'and gets it by mail'); }
// hold, autopilot, lobbies list
{ const H = MPB.hostOpen({ me: { id: 'HOST', name: 'G' }, v: '1', cfg: { mission: 'escort' }, hooks: { D } }); const L = MPB.lobbies([{ id: 'HOST', ship: 'G', status: 'active', info: { bt: MPB.hostInfo(H) } }], 'C0');
  ok(L.length === 1 && L[0].cfg.mission === 'escort' && L[0].id === H.id, 'fleet mates see the open lobby');
  MPB.hostMail(H, 'C0', 'L', { t: 'join', id: H.id, v: '1', name: 'L', gale: gale('the L') }); MPB.hostStart(H, { seed: 4, gale: gale('the G'), crew, tier: 1, system: { name: 'T' } });
  H.auto.p1 = true; let g = 0; while (!H.B.over && g++ < 2000) { if (H.B.waiting === 'gale' && !H.B.queued.gale) BT.order(H.B, 'gale', { move: 'brace' }); MPB.hostAuto(H, H.B); BT.step(H.B, 1); }
  ok(H.B.log.some(l => l.who === 'p1'), 'autopilot plays for a player who stepped away'); }
console.log((fails ? fails + ' FAILED' : 'ALL PASSED') + ' (' + n + ' checks)'); process.exit(fails ? 1 : 0);
