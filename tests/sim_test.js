/* Headless tests for the simulation. Run: node tests/sim_test.js
   Checks: data loads, a scripted playthrough runs, no broken numbers,
   same seed = same ship, save/load continues identically, safe offline mode. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const load = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
function data() {
  return {
    rooms: load('rooms.json'), skills: load('skills.json'), duties: load('duties.json'), missions: load('missions.json'),
    departments: load('departments.json'), config: load('game_config.json'), manifest: load('manifest_v01.json'),
    story: load('story.json'), resources: load('resources.json'), stats: load('stats.json'), ship: load('ship_modules.json'),
  };
}
function freshSim() { delete require.cache[require.resolve('../js/sim.js')]; const s = require('../js/sim.js'); s.setData(data()); return s; }
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };

function script(SIM, seed, days) {
  SIM.newGame(seed);
  SIM.createCaptain({ first: 'Test', last: 'Captain', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  const S = SIM.S;
  // wake CAM's suggestions three times, put people to work
  for (let i = 0; i < 3; i++) { const s = S.suggestion; ok(s, 'CAM has a suggestion'); if (s) ok(SIM.wake(s.id) === '', 'wake suggested ' + s.id); }
  SIM.advance(1440 * 8);
  const duties = ['construct', 'tend_crops', 'cook_meals', 'repair_rounds'];
  SIM.assign('CAPT', 'construct');
  SIM.working().filter(p => !p.isCaptain).forEach((p, i) => SIM.assign(p.id, duties[(i + 1) % duties.length]));
  ok(SIM.build('medbay', 17, 11) === '', 'start med bay');
  SIM.advance(1440 * 10);
  ok(SIM.hasRoom('medbay'), 'med bay finished');
  // train an heir
  const heir = SIM.working().find(p => !p.isCaptain);
  ok(SIM.setHeir(heir.id) === '', 'set heir');
  SIM.assign(heir.id, 'train', 'leadership');
  // a scan mission with the captain along
  const team = ['CAPT'];
  ok(SIM.launch('orbital_scan', team, { supplies: false }) === '', 'launch scan');
  ok(SIM.S.acting === heir.id, 'heir takes the bridge while captain is away');
  SIM.advance(1440 * days);
  return S;
}
function sane(S) {
  for (const k in S.res) ok(Number.isFinite(S.res[k]) && S.res[k] >= 0, 'resource ' + k + ' = ' + S.res[k]);
  for (const id of S.order) {
    const p = S.people[id];
    ok(['asleep', 'reviving', 'active', 'mission', 'dead'].includes(p.state), id + ' state ' + p.state);
    ok(Number.isFinite(p.health) && Number.isFinite(p.morale), id + ' numbers');
    ok(p.podCondition >= -1, id + ' pod');
  }
  ok(Number.isFinite(S.trust), 'trust');
  ok(S.captain === null || S.people[S.captain].isCaptain, 'captain flag');
}

const t0 = Date.now();
// 1. scripted run
let SIM = freshSim();
const A = script(SIM, 7, 60); sane(A);
const fpA = SIM.fingerprint();
console.log('run A: day', Math.floor(A.t / 1440), 'awake', SIM.awake().length, 'dead', A.stats.deaths, 'built', A.stats.built, 'trust', Math.round(A.trust), 'fp', fpA);
// 2. determinism
SIM = freshSim(); script(SIM, 7, 60);
ok(SIM.fingerprint() === fpA, 'same seed gives same ship');
SIM = freshSim(); script(SIM, 8, 60);
ok(SIM.fingerprint() !== fpA, 'different seed gives different ship');
// 3. save / load roundtrip
SIM = freshSim(); script(SIM, 11, 20);
const saved = SIM.serialize(); SIM.advance(1440 * 30); const fpCont = SIM.fingerprint();
SIM = freshSim(); SIM.load(saved); SIM.advance(1440 * 30);
ok(SIM.fingerprint() === fpCont, 'save/load continues identically');
// 4. neglect: nobody works for a long time -> pods fail, people suffer, game does not crash
SIM = freshSim(); SIM.newGame(3);
SIM.createCaptain({ first: 'Lazy', background: 'officer', stats: { might: 2, agility: 2, wit: 2, grit: 2, tech: 2, presence: 2 } });
for (const p of SIM.sleepers().slice(0, 3)) SIM.wake(p.id);
SIM.advance(1440 * 200); sane(SIM.S);
ok(SIM.S.stats.deaths > 0, 'neglect has consequences');
// 5. steward offline mode keeps people alive
SIM = freshSim(); SIM.newGame(5);
SIM.createCaptain({ first: 'Away', background: 'medic', stats: { might: 2, agility: 2, wit: 2, grit: 2, tech: 2, presence: 2 } });
for (const p of SIM.sleepers().slice(0, 4)) SIM.wake(p.id);
SIM.S.res.food = 0; const awakeBefore = SIM.awake().length;
SIM.S.cfg.switches.podDecay = false;
SIM.catchUp(12 * 3600000);
ok(SIM.awake().length === awakeBefore, 'nobody dies of hunger while away (steward mode)');
sane(SIM.S);
// 6. succession when the captain dies with no heir
SIM = freshSim(); SIM.newGame(9);
SIM.createCaptain({ first: 'Doomed', background: 'pilot', stats: { might: 2, agility: 2, wit: 2, grit: 2, tech: 2, presence: 2 } });
for (const p of SIM.sleepers().slice(0, 2)) SIM.wake(p.id);
SIM.advance(1440 * 8);
SIM.S.people.CAPT.health = 1; SIM.S.res.food = 0; SIM.S.res.air = 0;
SIM.advance(1440 * 2);
ok(SIM.S.people.CAPT.state === 'dead', 'captain can die');
ok(SIM.S.captain && SIM.S.people[SIM.S.captain].isCaptain, 'a new captain takes over');
ok(SIM.S.flags.aiPickedCaptain, 'CAM picked the successor');
// 7. off-role penalty
SIM = freshSim(); SIM.newGame(1);
SIM.createCaptain({ first: 'X', background: 'pilot', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
const c = SIM.S.people.CAPT;
ok(SIM.effSkill(c, 'piloting') > SIM.effSkill(c, 'surgery'), 'trained beats untrained');
ok(SIM.effSkill(c, 'astrogation') > SIM.effSkill(c, 'surgery'), 'related department beats unrelated');
// 8. hull, building checks, connection, size
ok(SIM.build('medbay', 19, 8).length > 0, 'cannot build on top of the bridge');
ok(SIM.build('medbay', 0, 0).length > 0, 'cannot build outside the hull');
ok(SIM.build('medbay', 2, 8).length > 0, 'cannot build in a sealed section');
SIM.S.res.metals = 900; SIM.S.res.parts = 200;
const m0 = SIM.mass().mass;
ok(SIM.addHull('straight', 6, 2, 0) === '', 'hull piece attaches above the hull');
ok(SIM.mass().mass > m0, 'a bigger hull is heavier');
ok(SIM.addHull('straight', 0, 0, 0).length > 0, 'a floating hull piece is refused');
ok(SIM.repairSection(2, 8) === '' && SIM.sealedSections().length === 1, 'repairing opens a sealed section');
const before = SIM.S.decks[0].corr.reduce((a, v) => a + v, 0);
ok(SIM.build('galley', 22, 10, { variant: 'kitchen' }) === '', 'build a galley over the corridor');
ok(SIM.S.decks[0].corr.reduce((a, v) => a + v, 0) === before - 2, 'the corridor under it is cleared');
SIM.S.act = 3; SIM.S.res.organics = 200;
ok(SIM.build('arboretum', 7, 3, { variant: 'pocket' }) === '' && SIM.setCorridor(7, 4, true) === '', 'pocket park with a stub of corridor');
SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
ok(!SIM.isLinked(SIM.S.rooms[SIM.S.rooms.length - 1]), "a corridor that doesn't reach the ship's core doesn't count");
ok(SIM.build('arboretum', 25, 7, { variant: 'pocket' }) === '', 'a pocket park off the corridor');
const park = SIM.S.rooms[SIM.S.rooms.length - 1];
SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
ok(!SIM.isLinked(park), 'a room with no corridor is not connected');
ok(SIM.setCorridor(25, 8, true) === '' && SIM.setCorridor(25, 9, true) === '', 'lay corridor up to the park');
ok(SIM.isLinked(park), 'corridor connects the park');
ok(SIM.build('quarters', 23, 6, { variant: 'block' }) === '', 'quarters beside the park');
SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
const q = SIM.S.rooms[SIM.S.rooms.length - 1];
ok(SIM.isLinked(q) && SIM.connInfo(q.uid).via === park.uid, 'quarters connect through the walk-through park');
ok(q.size === 2, 'a 4-cell bunk block counts double the base quarters (2 cells)');
const beds0 = SIM.beds(); ok(beds0 >= 12, 'bigger quarters give more beds (' + beds0 + ')');
ok(SIM.demolish(q.uid) === '' && SIM.beds() < beds0, 'taking a room apart works');
ok(SIM.demolish(SIM.S.rooms.find(r => r.type === 'bridge').uid).length > 0, "can't remove the only bridge");

// 9. v0.2: a second hydroponics bay adds food; staff slots; batteries; pre-assign while reviving; old saves load
SIM = freshSim(); SIM.newGame(21);
SIM.createCaptain({ first: 'Grow', background: 'quartermaster', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
SIM.powerStep(true); ok(!SIM.S.power.short, 'the starting ship is not short on power');
const food1 = SIM.flows().sum.food;
SIM.S.res.metals = 999; SIM.S.res.parts = 999; SIM.S.act = 3;
ok(SIM.build('hydroponics', 21, 11) === '', 'build second hydroponics');
SIM.S.rooms.forEach(r => { r.built = true; r.progress = 99; }); SIM.relink();
ok(SIM.flows().sum.food > food1 + 1, 'a second hydroponics bay adds food');
SIM.assign('CAPT', 'tend_crops');
const one = SIM.shiftOutput('tend_crops');
ok(SIM.slots('hydroponics') === 4, 'two bays give four crop slots');
const pod = SIM.sleepers()[0]; SIM.S.res.food += 10; SIM.S.res.medicine += 10; SIM.wake(pod.id);
ok(SIM.assign(pod.id, 'cook_meals') === '', 'can pre-assign a reviving sleeper');
SIM.advance(1440 * 10);
ok(SIM.S.people[pod.id].state === 'active' && SIM.S.people[pod.id].duty === 'cook_meals', 'pre-assigned duty starts after revival');
ok(SIM.build('power_storage', 24, 11) === '', 'build power storage');
SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
SIM.assign('CAPT', 'reactor_shift'); SIM.assign(pod.id, 'reactor_shift');
SIM.advance(1440 * 2);
ok(SIM.S.batteryCap === 30 && SIM.S.battery > 0, 'power storage charges from surplus');
const old = JSON.parse(SIM.serialize()); delete old.battery; delete old.batteryCap; old.version = '0.1.0';
SIM = freshSim(); SIM.load(old); SIM.advance(1440 * 3); sane(SIM.S);
ok(SIM.S.version === SIM.VERSION, 'a v0.1 save loads and keeps running');
// 10. a v0.3 save (rooms in rows) converts onto the deck plan
const v3 = JSON.parse(SIM.serialize()); delete v3.decks; v3.cols = 18;
v3.rooms = [['bridge',0,0],['ai_core',0,3],['quarters',0,5],['galley',0,7],['hydroponics',1,0],['air_scrubber',1,3],['water_reclaimer',1,5],['quartermaster',1,7],['cryo_bay',2,0],['reactor',2,4],['workshop',2,7],['medbay',0,9],['quarters',1,9]]
  .map(([type, deck, x], i) => ({ uid: 100 + i, type, deck, x, w: 2, built: true, progress: 0, cond: 80 }));
v3.rooms.push({ uid: 200, type: 'lab', deck: 2, x: 9, w: 2, built: false, progress: 3, cond: 100 });
SIM = freshSim(); SIM.load(v3);
ok(SIM.S.decks && SIM.S.rooms.length === 14, 'all 14 old rooms placed on the deck plan (' + SIM.S.rooms.length + ')');
ok(SIM.S.rooms.every(r => SIM.isLinked(r)), 'every converted room is connected');
ok(SIM.S.rooms.find(r => r.type === 'lab' && !r.built && r.progress === 3), 'construction progress carries over');
ok(SIM.beds() === 8, 'two quarters still give 8 bunks');
SIM.advance(1440 * 5); sane(SIM.S);

console.log((fails ? fails + ' FAILED' : 'ALL PASSED') + ' in ' + (Date.now() - t0) + ' ms');
process.exit(fails ? 1 : 0);
