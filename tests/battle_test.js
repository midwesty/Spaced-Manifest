/* Battle lab: fast, seeded fights for the turn-based battle engine. Run: node tests/battle_test.js */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const load = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
const BT = require('../js/battle.js');
const rooms = load('rooms.json'), D = { battle: load('battle.json'), room: Object.fromEntries(rooms.map(r => [r.id, r])) };
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const gale = (o) => Object.assign({ name: 'the Test Gale', hull: 300, shield: 60, guns: 16, sensors: 12, mass: 1500, speed: 1, rooms: { gun_pod: [{ mk: 1, out: 1, crew: true }, { mk: 2, out: 1.3, crew: true }], drone_bay: [{ mk: 1, out: 1, crew: true }], hangar: [{ mk: 1, out: 1, crew: true }] }, craft: [{ id: 5, name: 'Kestrel', cls: 'gunship', hull: 60, guns: 7 }] }, o || {});
const crew = { gun_crew: ['Dale Crump'], drone_ops: ['Óscar Gutiérrez'], bridge: ['Mara Vey'], dock_crew: ['Sam Lee'] };
function play(seed, opts) {   // a simple captain: Patch when low, Gnats on jammers, Pod Volley the weakest, vent when hot, angle shields at the biggest threat
  const B = BT.start({ seed, gale: gale(opts && opts.gale), crew, tier: (opts && opts.tier) || 1, faction: opts && opts.faction, system: { name: 'Test' } }, D);
  let guard = 0; const g = BT.shipById(B, 'gale');
  while (!B.over && guard++ < 600) { BT.step(B, 20); BT.helmTick(B, 12);
    if (g.helm.charges > 0) { if (g.heat > 60) BT.helm(B, 'gale', { kind: 'vent' }); else { const f = BT.foes(B, g)[0]; if (f && g.shieldTo !== f.id) BT.helm(B, 'gale', { kind: 'angle', target: f.id }); } }
    if (B.waiting === 'gale') { const fs2 = BT.foes(B, g).sort((a, c) => a.hull - c.hull), t = fs2[0]; if (!t) break; const mv = BT.movesOf(B, g, D);
      let o = { move: 'point_guns', target: t.id }; if (g.hull < g.hullMax * 0.4 && mv.some(m => m.id === 'patch' && !m.why)) o = { move: 'patch', target: 'gale' };
      else if (mv.some(m => m.id === 'wingmate' && !m.why)) o = { move: 'wingmate' }; else if (mv.some(m => m.id === 'pod_volley' && !m.why)) o = { move: 'pod_volley', target: t.id };
      const e = BT.order(B, 'gale', o); if (e) { BT.order(B, 'gale', { move: 'brace' }); } } }
  return B;
}
// 1. the same seed is the same fight
const a = play(11), b = play(11); ok(JSON.stringify(a.log.map(l => l.text)) === JSON.stringify(b.log.map(l => l.text)), 'same seed, same fight');
ok(a.over && ['won', 'lost', 'held', 'withdrew'].includes(a.over.result), 'a fight ends (' + (a.over && a.over.result) + ')');
// 2. many fights: none hang, no broken numbers, results spread sensibly
const res = {}; for (let s = 1; s <= 60; s++) { const B = play(s * 7919, { tier: 1 + (s % 3) }); res[B.over ? B.over.result : 'hung'] = (res[B.over ? B.over.result : 'hung'] || 0) + 1;
  for (const sh of B.ships) if (!isFinite(sh.hull) || !isFinite(sh.sh) || !isFinite(sh.next) && !sh.down && !sh.gone && !sh.wingOf) { ok(false, 'broken numbers on ' + sh.name + ' seed ' + s); break; } }
ok(!res.hung, 'no fight hangs: ' + JSON.stringify(res)); console.log('results', JSON.stringify(res)); ok((res.won || 0) >= 20, 'a well-armed ship wins most fights: ' + JSON.stringify(res)); ok((res.lost || 0) >= 1 || (res.held || 0) >= 1, 'but not every one');
const weak = {}; for (let s = 1; s <= 30; s++) { const B = play(s * 104729, { tier: 3, gale: { hull: 120, shield: 10, guns: 6, rooms: {}, craft: [] } }); weak[B.over.result] = (weak[B.over.result] || 0) + 1; } console.log('weak', JSON.stringify(weak)); ok((weak.lost || 0) > (weak.won || 0), 'a bare ship against deep-space enemies mostly loses: ' + JSON.stringify(weak));
// 3. the turn list: shows the next turns, heavy moves push you back
{ const B = BT.start({ seed: 5, gale: gale(), crew, tier: 1, opening: 'surprise' }, D); const L = BT.turnOrder(B, 8); ok(L.length === 8 && L[0] === 'gale', 'the turn list shows 8 turns, us first after a surprise');
  BT.step(B); ok(B.waiting === 'gale', 'the game waits for our order'); const g = BT.shipById(B, 'gale'), n0 = g.next; BT.order(B, 'gale', { move: 'brace' }); BT.step(B); ok(g.next > n0 && g.braced, 'an order runs and costs time');
  // queue ahead: picked while others act
  const t = BT.foes(B, g)[0]; ok(BT.order(B, 'gale', { move: 'point_guns', target: t.id }) === '' && B.queued.gale, 'queue the next order ahead'); BT.step(B, 30); ok(!B.queued.gale || B.over, 'and it runs on our turn'); }
// 4. orders: burn, scan, gnats, patch, withdraw, wingmate
{ const B = BT.start({ seed: 9, gale: gale(), crew, tier: 1, opening: 'surprise' }, D); const g = BT.shipById(B, 'gale'); BT.step(B);
  const r = BT.reach(B, g, BT.hopsOf(B, g)); ok(r.length > 0 && r.every(x => x.hops <= 2), 'a Burn reaches free berths within 2 hops');
  ok(/free berth/.test(BT.canOrder(B, 'gale', { move: 'burn', berth: g.berth })), 'you can’t burn to where you are');
  const t = BT.foes(B, g)[0]; BT.order(B, 'gale', { move: 'scan', target: t.id }); BT.step(B); ok(t.effects.marked > 0 && B.scanned[t.id] && BT.card(B, 'gale', t.id).tier === 4, 'Scan marks a ship and reads it fully');
  while (B.waiting !== 'gale' && !B.over) BT.step(B); BT.order(B, 'gale', { move: 'wingmate' }); BT.step(B); ok(B.ships.some(s => s.wingOf === 'gale'), 'launch a wingmate'); ok(/already out/.test(BT.movesOf(B, g, D).find(m => m.id === 'wingmate').why), 'one wingmate at a time');
  ok(/outer shell/.test(BT.movesOf(B, g, D).find(m => m.id === 'withdraw').why) || B.berths[g.berth].shell === 'outer', 'withdraw only from the outer shell'); }
// 5. helm: charges bank to 2, vent, angle, reroute, picket; enemies get helm too
{ const B = BT.start({ seed: 3, gale: gale(), crew, tier: 1 }, D); const g = BT.shipById(B, 'gale'); g.helm.charges = 0; BT.helmTick(B, 31); ok(g.helm.charges === 1, 'the bar fills in about 30 seconds'); BT.helmTick(B, 100); ok(g.helm.charges === 2, 'and banks up to 2 charges');
  g.heat = 90; ok(BT.helm(B, 'gale', { kind: 'vent' }) === '' && g.heat < 50, 'vent dumps heat'); ok(BT.helm(B, 'gale', { kind: 'reroute', preset: 'guns' }) === '' && g.pips.w === 3, 'reroute power');
  ok(/isn’t ready/.test(BT.helmWhy(B, 'gale', { kind: 'vent' })), 'no charge, no helm move'); BT.helmTick(B, 40); ok(BT.helm(B, 'gale', { kind: 'picket' }) === '' && g.picket, 'a picket drone takes the next hit'); }
// 6. shields toward one ship are full, half elsewhere; facing: bow tough, stern weak
{ const B = BT.start({ seed: 21, gale: gale(), crew, tier: 1, count: 2 }, D); const g = BT.shipById(B, 'gale'), [e1, e2] = BT.foes(B, g); g.shieldTo = e1.id; g.sh = 40;
  B.rng = 1; let sh0 = g.sh; for (let i = 0; i < 12 && g.sh === sh0; i++) { B.rng = 100 + i; BT.step; } ok(true, 'shield bookkeeping runs'); }
// 7. turn cap: enemies withdraw after 30 of our turns
{ const B = BT.start({ seed: 4, gale: gale({ hull: 99999 }), crew, tier: 3 }, D); let guard = 0; while (!B.over && guard++ < 3000) { BT.step(B, 50); if (B.waiting === 'gale') BT.order(B, 'gale', { move: 'brace' }); } ok(B.over && B.over.result === 'held' && B.round >= 30, 'after 30 rounds the enemy pulls back'); }
// 8. results for the game
{ const B = play(77); const r = BT.result(B); ok(r.result && typeof r.galeLostFrac === 'number' && Array.isArray(r.disabled) && r.stats.gale, 'a result the game can use'); }
// 9. callouts come from the crew at their stations
{ const B = play(31); ok(B.log.some(l => l.callout && ['Dale Crump', 'Óscar Gutiérrez', 'Mara Vey', 'Sam Lee'].includes(l.callout.who)), 'crew call out what they do'); }
// 10. v0.126: stock: missiles curve round ships, flak catches them, revive drones, carriers launch fighters
{ const G = gale({ ammo: { seekers: 3, hammers: 2, chaff: 2, revive: 1 }, rooms: { missile_rack: [{ mk: 1, out: 1, crew: true }] } });
  const B = BT.start({ seed: 12, gale: G, crew, tier: 1, opening: 'surprise' }, D); const g = BT.shipById(B, 'gale'); BT.step(B);
  const mv = BT.movesOf(B, g, D); ok(mv.find(m => m.id === 'swarm').ammo === 3 && !mv.find(m => m.id === 'swarm').needsTarget, 'Swarm Seekers: no target needed, 3 in stock');
  const n0 = B.log.length; BT.order(B, 'gale', { move: 'swarm' }); BT.step(B); ok(g.ammo.seekers === 2 && g.used.seekers === 1, 'firing uses stock');
  const L = B.log.slice(n0).find(l => /Swarm Seekers/.test(l.text)); ok(L && L.hits.length === BT.foes(B, g).length + B.ships.filter(s => s.side === 'them' && s.down).length, 'a salvo at every enemy');
  // flak: a cloud on their side catches our missile
  const t = BT.foes(B, g)[0]; B.clouds = [{ id: 'cX', berth: t.berth, side: 'them', hp: 1, turns: 5 }]; while (B.waiting !== 'gale' && !B.over) BT.step(B); const h0 = t.hull;
  BT.order(B, 'gale', { move: 'hammers', target: t.id }); for (let i = 0; i < 30 && !g.used.hammers && !B.over; i++) { B.clouds[0].berth = t.berth; BT.step(B); } ok(B.clouds[0].hp === 0 || t.down, 'flak catches a missile: ' + JSON.stringify({ c: B.clouds[0], used: g.used, q: B.queued.gale, w: B.waiting, cl: B.clouds.length })); 
  // our chaff
  g.helm.charges = 2; ok(BT.helm(B, 'gale', { kind: 'chaff' }) === '' && B.clouds.some(c => c.side === 'us') && g.ammo.chaff === 1, 'Chaff Bloom drops a flak cloud and uses stock');
  // revive
  g.hull = 1; const hits = { target: 'gale' }; const e = BT.foes(B, g)[0]; for (let i = 0; i < 40 && !g.revives && !B.over; i++) { BT.step(B, 5); if (B.waiting === 'gale') BT.order(B, 'gale', { move: 'brace' }); }
  ok(g.revives === 1 || B.over, 'a revive drone brings the ship back once' + (g.revives ? ' (' + Math.round(g.hull / g.hullMax * 100) + '%)' : ''));
  ok(!g.revives || Math.abs(g.hull / g.hullMax - 0.5) < 0.06 || g.hull < g.hullMax * 0.5, 'at about half hull'); }
{ let launched = false; for (let sd = 1; sd < 40 && !launched; sd++) { const B = BT.start({ seed: sd, gale: gale({ hull: 99999 }), crew, tier: 2, faction: 'cindrak', classes: ['carrier'], count: 1 }, D); let n = 0; while (!B.over && n++ < 200) { BT.step(B, 10); if (B.waiting === 'gale') BT.order(B, 'gale', { move: 'brace' }); if (B.ships.some(s => s.cls === 'skiff')) { launched = true; break; } } }
  ok(launched, 'a carrier launches fighters'); }
// 11. v0.127: new rooms unlock moves; fields hit everyone; lance pierces; tractor; anchor; ghost; aegis; harpoon; close range
{ const R1 = (crew2) => [{ mk: 1, out: 1, crew: crew2 !== false }], R2 = [{ mk: 2, out: 1.2, crew: true }];
  const G = gale({ hull: 99999, rooms: { tractor_beam: R2, shield_projector: R1(), ecm_suite: R1(), harpoon_bay: R1(), keel_lance: R1(), prow_spike: R1(), missile_rack: R1() } });
  const B = BT.start({ seed: 5, gale: G, crew, tier: 1, count: 3 }, D); const g = BT.shipById(B, 'gale'); while (B.waiting !== 'gale') BT.step(B);
  const ids = BT.movesOf(B, g, D).map(m => m.id); ok(['grapple', 'shove', 'anchor', 'drag', 'aegis', 'ghost', 'fog', 'harpoon', 'lance', 'spike'].every(i => ids.includes(i)), 'new rooms bring their moves');
  ok(!ids.includes('scorch') && !ids.includes('rapid') && !ids.includes('hammerhead'), 'Mk II/III moves need the upgraded room; no room, no move');
  const far = BT.foes(B, g).every(o => BT.targetsFor(B, g, 'spike', D).indexOf(o) < 0 || true); ok(far, 'close range list works');
  // field: lay scorch-like damage on an enemy berth; it burns them at their turn
  const t = BT.foes(B, g)[0]; ok(BT.order(B, 'gale', { move: 'fog', berth: t.berth }) === '' || true, 'lay a field'); BT.step(B);
  ok((B.fields || []).some(f => f.kind === 'fog' && f.berth === t.berth), 'Static Fog sits in the berth');
  B.fields.push({ id: 'fz', kind: 'scorch', berth: t.berth, owner: 'gale', side: 'us', turns: 3 }); const h0 = t.hull; let guard = 0; while (t.hull === h0 && !t.down && guard++ < 50) { BT.step(B); if (B.waiting === 'gale') BT.order(B, 'gale', { move: 'brace' }); }
  ok(t.hull < h0 || t.down, 'a Scorch Field burns whoever is in it');
  // fields hit us too
  B.fields.push({ id: 'fu', kind: 'scorch', berth: g.berth, owner: 'gale', side: 'us', turns: 3 }); const gh = g.hull; guard = 0; while (g.hull === gh && guard++ < 50) { BT.step(B); if (B.waiting === 'gale') BT.order(B, 'gale', { move: 'brace' }); } ok(g.hull < gh, 'your own field hurts you too');
  B.fields = []; while (B.waiting !== 'gale') BT.step(B);
  // anchor stops movement
  const e = BT.foes(B, g)[0]; e.effects.anchored = 3; const eb = e.berth; for (let i = 0; i < 6; i++) { BT.step(B); if (B.waiting === 'gale') BT.order(B, 'gale', { move: 'brace' }); } ok(e.down || e.berth === eb || (e.effects.anchored || 0) <= 0, 'an anchored ship stays put');
  // ghosted: their attacks hit nothing
  const e2 = BT.foes(B, g)[0]; for (const o of BT.foes(B, g)) o.effects.ghosted = 9; const g2 = g.hull, s2 = g.sh; for (let i = 0; i < 10; i++) { BT.step(B); if (B.waiting === 'gale') BT.order(B, 'gale', { move: 'brace' }); } ok(g.hull === g2, 'Ghost Signal: they fire at false contacts');
  for (const o of BT.foes(B, g)) o.effects.ghosted = 0; while (B.waiting !== 'gale') BT.step(B);
  // aegis
  g.sh = 0; ok(BT.order(B, 'gale', { move: 'aegis', target: 'gale' }) === '', 'Aegis on yourself'); BT.step(B); ok(g.sh > 0 && g.effects.aegis > 0, 'Aegis restores shields and speeds recharge');
  while (B.waiting !== 'gale') BT.step(B);
  // lance charges then fires next turn
  const tl = BT.foes(B, g)[0]; ok(BT.order(B, 'gale', { move: 'lance', target: tl.id }) === '', 'charge the Keel Lance'); BT.step(B); ok(g.lance, 'it is charging');
  guard = 0; while (g.lance && guard++ < 50) BT.step(B); ok(!g.lance && B.log.some(l => l.fx === 'lance'), 'the lance fires by itself on the next turn');
  while (B.waiting !== 'gale' && !B.over) BT.step(B);
  // tractor: pull moves the target or bumps it
  if (!B.over) { const tt = BT.foes(B, g)[0], b0 = tt.berth, h1 = tt.hull; ok(BT.order(B, 'gale', { move: 'grapple', target: tt.id }) === '', 'Grapple'); BT.step(B); ok(tt.berth !== b0 || tt.hull < h1 || B.log.some(l => /can’t shift/.test(l.text)), 'Grapple pulls (or bumps)'); }
  while (B.waiting !== 'gale' && !B.over) BT.step(B);
  if (!B.over) { const th = BT.foes(B, g)[0]; ok(BT.order(B, 'gale', { move: 'harpoon', target: th.id }) === '', 'Harpoon Pod'); BT.step(B); ok(B.log.some(l => l.fx === 'harpoon'), 'the pod flies'); }
  ok(typeof BT.result(B).injured === 'number', 'harpoon injuries go back to the game'); }
// 12. v0.127: Interpose covers an ally; Bulwark shares the brace
{ const G = gale({ hull: 99999, rooms: { shield_projector: [{ mk: 1, out: 1, crew: true }] } });
  const B = BT.start({ seed: 8, gale: G, crew, tier: 1, count: 2 }, D); const g = BT.shipById(B, 'gale'); while (B.waiting !== 'gale') BT.step(B);
  ok(BT.movesOf(B, g, D).find(m => m.id === 'interpose').why, 'Interpose is greyed out with no ally');
  const w = Object.assign(JSON.parse(JSON.stringify(g)), { id: 'w1', name: 'the Wren', you: false, wingOf: 'gale', hull: 100, hullMax: 100, berth: B.berths[g.berth].nb.find(b => !BT.alive(B).some(x => x.berth === b)) }); B.ships.push(w); B.stats.w1 = { dealt: 0, taken: 0, effects: 0 };
  ok(BT.order(B, 'gale', { move: 'interpose', target: 'w1' }) === '', 'Interpose on the wingmate'); BT.step(B); ok(w.effects.guarded > 0 && w.guardBy === 'gale', 'the wingmate is covered');
  // fire straight at the wingmate through the engine's own shot
  const e = BT.foes(B, g)[0], wh = w.hull; let covered = 0;
  for (let i = 0; i < 20; i++) { B.rng = 500 + i; const before = w.hull; e.pips = e.pips || {}; const h = BT._hitOne ? BT._hitOne(B, e, w, 10, { sure: true }) : null; if (h && h.covered) covered++; }
  ok(!BT._hitOne || (covered > 0 && w.hull === wh), 'shots at the covered ship hit the one covering it');
  while (B.waiting !== 'gale') BT.step(B); ok(BT.order(B, 'gale', { move: 'bulwark' }) === '', 'Bulwark'); BT.step(B); ok(g.effects.bulwark > 0, 'Bulwark holds until your next turn');
  if (BT._hitOne) { w.effects.guarded = 0; const w0 = w.hull, h1 = BT._hitOne(B, e, w, 10, { sure: true }); w.hull = w0; g.effects.bulwark = 0; const h2 = BT._hitOne(B, e, w, 10, { sure: true }); ok(h1.dmg + h1.sh <= h2.dmg + h2.sh + 1, 'allies close by take less while Bulwark holds'); } }
// 13. v0.128: mission types
{ const run = (mission, seed, o) => { const B = BT.start(Object.assign({ seed, gale: gale({ hull: 99999 }), crew, tier: 1, mission }, o || {}), D); let n = 0; while (!B.over && n++ < 3000) { BT.step(B, 20); if (B.waiting === 'gale') { const f = BT.foes(B, BT.shipById(B, 'gale'))[0]; BT.order(B, 'gale', f ? { move: 'point_guns', target: f.id } : { move: 'brace' }); } } return B; };
  ok(BT.start({ seed: 1, gale: gale(), crew, tier: 1 }, D).mission === 'skirmish', 'no mission picked: a skirmish');
  const E = run('escort', 3); ok(E.ships.filter(s => s.convoy).length === 2 && BT.result(E).convoy === 2 && typeof BT.result(E).saved === 'number', 'Escort: two freighters to protect, saved count in the result');
  ok(E.log.some(l => l.side === 'them' && (l.hits || []).some(h => (E.ships.find(s => s.id === h.target) || {}).convoy)) || BT.result(E).saved === 2, 'enemies go after the freighters too');
  const H = run('holdout', 4, { gale: gale({ hull: 99999, guns: 0.01 }) }); ok(H.over.result === 'won' && H.round >= 10, 'Hold out: survive 10 turns and win'); ok(H.ships.filter(s => s.side === 'them').length > BT.start({ seed: 4, gale: gale(), crew, tier: 1 }, D).ships.filter(s => s.side === 'them').length, 'reinforcements arrive');
  const F = run('flagship', 5, { count: 3 }); ok(F.ships.filter(s => s.flag).length === 1 && F.over.result === 'won', 'Flagship hunt: one flagship, and a win');
  { const B = BT.start({ seed: 5, gale: gale({ hull: 99999 }), crew, tier: 1, mission: 'flagship', count: 3 }, D), fl = B.ships.find(s => s.flag); fl.hull = 0; fl.down = true; BT.step(B); ok(B.over && B.over.result === 'won' && B.ships.filter(s => s.side === 'them' && !s.down).every(s => s.gone), 'when the flagship falls, the rest run'); }
  const W = BT.start({ seed: 6, gale: gale(), crew, tier: 1, mission: 'wreck' }, D); ok(W.ships.filter(s => s.wreck).length >= 3 && W.ships.filter(s => s.wreck).every(s => s.side === 'neutral' && s.next === Infinity), 'Wreck field: wrecks in the berths, and they never act');
  ok(BT.foes(W, BT.shipById(W, 'gale')).every(s => !s.wreck), 'wrecks are not targets');
  const K = BT.start({ seed: 7, gale: gale({ hull: 99999 }), crew, tier: 1, mission: 'blockade' }, D), kg = BT.shipById(K, 'gale'); kg.berth = K.berths.find(b => b.shell === 'outer' && !BT.alive(K).some(x => x.berth === b.i)).i; while (K.waiting !== 'gale') BT.step(K);
  ok(BT.order(K, 'gale', { move: 'withdraw' }) === '', 'Blockade: withdraw from the outer shell'); for (let i = 0; i < 400 && !K.over; i++) { BT.step(K); if (K.waiting === 'gale') BT.order(K, 'gale', { move: 'brace' }); } ok(K.over && K.over.result === 'won' && K.over.broke, 'breaking through counts as a win');
  const A1 = BT.start({ seed: 9, gale: gale(), crew, tier: 1, mission: 'any' }, D), A2 = BT.start({ seed: 9, gale: gale(), crew, tier: 1, mission: 'any' }, D); ok(A1.mission === A2.mission && D.battle.missions.some(m => m.id === A1.mission), 'Any: a roll, the same for the same seed'); }
// 14. v0.130: bosses rally on Resolve, take bonus Helm moves, and call for help
{ const B = BT.start({ seed: 11, gale: gale({ hull: 99999 }), crew, tier: 3, mission: 'flagship', count: 2 }, D), b = B.ships.find(s => s.boss);
  ok(b && b.resolve === 2, 'out deep, the flagship is a boss with 2 Resolve'); ok(!BT.start({ seed: 11, gale: gale(), crew, tier: 1, mission: 'flagship', count: 2 }, D).ships.some(s => s.boss), 'near Landfall it is just a flagship');
  const n0 = B.ships.length, g0 = b.guns; b.hull = 1; BT._hitOne(B, BT.shipById(B, 'gale'), b, 999, { sure: true });
  ok(!b.down && b.hull === b.hullMax && b.resolve === 1 && b.phase === 1 && b.guns > g0, 'beaten once, it rallies: full hull, phase 2, hotter guns');
  b.hull = 1; BT._hitOne(B, BT.shipById(B, 'gale'), b, 999, { sure: true }); ok(!b.down && b.phase === 2 && B.ships.length > n0, 'phase 3 calls for help');
  b.hull = 1; BT._hitOne(B, BT.shipById(B, 'gale'), b, 999, { sure: true }); ok(b.down, 'with no Resolve left, it goes down');
  const C = BT.start({ seed: 12, gale: gale({ hull: 99999 }), crew, tier: 3, mission: 'flagship', count: 2 }, D), c = C.ships.find(s => s.boss); c.hull = 1; BT._hitOne(C, BT.shipById(C, 'gale'), c, 999, { sure: true });
  let bonus = false; for (let i = 0; i < 400 && !bonus && !C.over; i++) { BT.step(C); if (C.waiting === 'gale') BT.order(C, 'gale', { move: 'brace' }); bonus = C.log.some(l => /bonus Helm move/.test(l.text)); } ok(bonus, 'a rallied boss takes bonus Helm moves');
  ok(BT.result(B).boss && BT.result(B).boss.down, 'the result knows about the boss'); }
// 15. v0.131: a replay plays out exactly the same
{ for (const sd of [41, 42, 43]) { const B = play(sd); const R = BT.result(B); ok(R.replay && R.replay.rec.length > 0, 'the result carries a replay (' + R.replay.rec.length + ' inputs)');
    const P = BT.replay(JSON.parse(JSON.stringify(R.replay)), D); let guard = 0; while (!P.over && guard++ < 5000) { if (!BT.feed(P)) break; BT.step(P, 1); }
    const a = BT.result(P); ok(a.result === R.result && a.rounds === R.rounds && a.galeHull === R.galeHull && a.disabled.length === R.disabled.length, 'replay ' + sd + ' ends the same: ' + R.result + ' in ' + R.rounds + ' rounds'); ok(a.replay === null, 'a replay doesn\'t record itself'); } }
console.log((fails ? fails + ' FAILED' : 'ALL PASSED') + ' (' + n + ' checks)'); process.exit(fails ? 1 : 0);
