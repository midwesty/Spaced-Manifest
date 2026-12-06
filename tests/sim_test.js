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
    story: load('story.json'), resources: load('resources.json'), stats: load('stats.json'),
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
  ok(SIM.build('medbay', 0, 9) === '', 'start med bay');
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
// 8. hull expansion and building checks
ok(SIM.build('medbay', 0, 0).length > 0, 'cannot build on top of the bridge');
SIM.S.res.metals = 500; SIM.S.res.parts = 100;
const cols = SIM.S.cols; ok(SIM.expandHull() === '' && SIM.S.cols === cols + 4, 'hull expands');

console.log((fails ? fails + ' FAILED' : 'ALL PASSED') + ' in ' + (Date.now() - t0) + ' ms');
process.exit(fails ? 1 : 0);
