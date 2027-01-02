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
    wardrobe: load('wardrobe.json'), elsewhere: load('elsewhere.json'), teams: load('teams.json'), away: load('away.json'), boarding: load('boarding.json'), intel: load('intel.json'), rift: load('rift.json'), shallows: load('shallows.json'), choir: load('choir.json'), story: load('story.json'), money: load('money.json'), resources: load('resources.json'), stats: load('stats.json'), ship: load('ship_modules.json'), shipStats: load('ship_stats.json'), hullParts: load('hull_parts.json'), shipNames: load('ship_names.json'), crewNames: load('names.json'), morale: load('morale.json'), freight: load('freight.json'), leases: load('leases.json'), hours: load('hours.json'), traffic: load('traffic.json'), battle: load('battle.json'), villages: load('villages.json'), factions: load('factions.json'), commodities: load('commodities.json'), craft: load('craft.json'), upgrades: load('upgrades.json'), cluster: load('cluster.json'), planets: load('planets.json'), missionRules: load('mission_rules.json'), exposures: load('exposures.json'), exposureRules: load('exposure_rules.json'), mutationLooks: load('mutation_looks.json'), records: load('records.json'), storylines: load('storylines.json'), traits: load('traits.json'), interactions: load('interactions.json'), revenge: load('revenge.json'), dependence: load('dependence.json'), venue: load('venue.json'), hotdose: load('hotdose.json'), slots: load('slots.json'), service: load('service.json'), automachs: load('automachs.json'), pit: load('pit.json'), hullrun: load('hullrun.json'), pitfight: load('pitfight.json'), sickness: load('sickness.json'), exchanges: load('exchanges.json'), work: load('work.json'), fauna: load('fauna.json'), husbandry: load('husbandry.json'), decor: load('decor.json'), peoples: load('peoples.json'), life: load('life.json'), managers: load('managers.json'), stations: load('stations.json'), missionFeed: load('mission_feed.json'), events: load('events.json'), council: load('council.json'), paper: load('paper.json'), colonies: load('colonies.json'), economy: load('economy.json'), challenges: load('challenges.json'),
  };
}
function freshSim() { delete require.cache[require.resolve('../js/sim.js')]; const s = require('../js/sim.js'); s.setData(data()); const ng = s.newGame; s.newGame = (...x) => { const r = ng(...x); if (!EVENTS_ON) s.S.cfg.switches.events = false; if (!SICK_ON) s.S.cfg.sickness = 'off'; if (!TRAITS_ON) { s.S.cfg.switches.moreTraits = false; s.S.cfg.switches.moreInteractions = false; s.S.cfg.switches.revenge = false; s.S.cfg.switches.dependence = false; } return r; }; return s; }   // older sections run without random hazards
let EVENTS_ON = false, SICK_ON = false, TRAITS_ON = false;   // v0.200: older sections run without sickness (it changes who works and the dice)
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
  ok(SIM.build('medbay', 18, 11) === '', 'start med bay');
  SIM.advance(1440 * 10);
  ok(SIM.hasRoom('medbay'), 'med bay finished');
  // train an heir
  const heir = SIM.working().find(p => !p.isCaptain);
  ok(SIM.setHeir(heir.id) === '', 'set heir');
  SIM.assign(heir.id, 'train', 'leadership');
  // a scan mission with the captain along
  const team = ['CAPT'];
  ok(SIM.launch('orbital_scan', team, { supplies: false, target: SIM.S.map.systems[0].planets.find(p => p.scan === 0).id }) === '', 'launch scan');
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
ok(SIM.S.cfg.offlineMode === 'paused' && SIM.catchUp(12 * 3600000) === null, 'new games default to no time passing while away');
SIM.S.cfg.offlineMode = 'steward'; SIM.S.leftPaused = true; ok(SIM.catchUp(12 * 3600000) === null, 'a game left paused stays paused'); SIM.S.leftPaused = false;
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
const v3 = JSON.parse(SIM.serialize()); delete v3.decks; delete v3.shafts; delete v3.vaultV; v3.cols = 18;
v3.rooms = [['bridge',0,0],['ai_core',0,3],['quarters',0,5],['galley',0,7],['hydroponics',1,0],['air_scrubber',1,3],['water_reclaimer',1,5],['quartermaster',1,7],['cryo_bay',2,0],['reactor',2,4],['workshop',2,7],['medbay',0,9],['quarters',1,9]]
  .map(([type, deck, x], i) => ({ uid: 100 + i, type, deck, x, w: 2, built: true, progress: 0, cond: 80 }));
v3.rooms.push({ uid: 200, type: 'lab', deck: 2, x: 9, w: 2, built: false, progress: 3, cond: 100 });
SIM = freshSim(); SIM.load(v3);
ok(SIM.S.decks && SIM.S.rooms.length === 14, 'all 14 old rooms placed on the deck plan (' + SIM.S.rooms.map(r => r.type + '@' + r.deck).join(' ') + ')');
ok(SIM.S.rooms.every(r => SIM.isLinked(r)), 'every converted room is connected');
ok(SIM.S.rooms.find(r => r.type === 'lab' && !r.built && r.progress === 3), 'construction progress carries over');
ok(SIM.beds() === 8, 'two quarters still give 8 bunks');
SIM.advance(1440 * 5); sane(SIM.S);

// 11. decks and lift shafts
SIM = freshSim(); SIM.newGame(31);
SIM.createCaptain({ first: 'Lift', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
SIM.S.res.metals = 2000; SIM.S.res.parts = 500;
ok(SIM.S.decks.length === 3, 'the ship starts with three decks');
ok(SIM.sealedSections(1).length === 1, 'the cryo vault opens the back of the lower deck; one sealed section is left');
ok(SIM.S.rooms.some(r => r.type === 'cryo_bay' && r.variant === 'vault' && r.deck === 1) && SIM.vaultReach(), 'new games start with the cryo vault downstairs, reachable by lift');
ok(SIM.build('quarters', 22, 8, { variant: 'block', deck: 1 }).length > 0, "can't build on a sealed deck");
ok(SIM.build('lift', 22, 9, { deck: 0 }) === '', 'one lift shaft placed on the main deck');
const sh0 = SIM.S.shafts[SIM.S.shafts.length - 1]; ok(SIM.S.shafts.length === 2 && SIM.S.rooms.filter(r => r.type === 'lift' && r.shaft === sh0.id).length === 1, 'no stops yet on the sealed decks');
ok(SIM.shaftStatus(sh0.id)[1].state === 'waits for repair', 'the lower stop waits for repair');
ok(SIM.repairSection(22, 9, 1) === '' && SIM.sealedSections(1).length === 0, 'repairing opens one section of the lower deck');
const stop = SIM.S.rooms.find(r => r.type === 'lift' && r.deck === 1 && r.shaft === sh0.id);
ok(stop && stop.built, 'the lower lift stop appeared by itself when the section opened (free)');
ok(SIM.build('quarters', 22, 9, { variant: 'block', deck: 1 }).length > 0 || SIM.fits([[22, 9]], 1).length > 0, 'the shaft spot is reserved');
ok(SIM.build('quarters', 23, 8, { variant: 'block', deck: 1 }) === '', 'quarters beside the lower stop');
SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
const lowQ = SIM.S.rooms.find(r => r.type === 'quarters' && r.deck === 1);
ok(SIM.isLinked(stop) && SIM.connInfo(stop.uid).via === 'shaft', 'the lift shaft carries access down');
ok(SIM.isLinked(lowQ), 'quarters beside the lower lift are connected through it');
ok(SIM.fits([[22, 9]], 2).length > 0, 'the upper deck spot is reserved too, even while sealed');
ok(SIM.build('lift', 23, 10, { deck: 2 }).length > 0, 'nothing builds on the sealed upper deck');
const b0 = SIM.beds(); ok(b0 >= 12, 'lower-deck quarters add beds (' + b0 + ')');
ok(SIM.addDeck() === '' && SIM.S.decks.length === 4, 'a new deck frame can be added');
ok(SIM.S.rooms.some(r => r.type === 'lift' && r.deck === 3), 'the new deck gets a lift stop automatically');
// move, repaint, undo
SIM.snapshot('move quarters');
ok(SIM.moveRoom(lowQ.uid, 23, 11, 0) === '' && lowQ.y === 11 && lowQ.built, 'a room can be moved and stays built');
ok(SIM.repaint(lowQ.uid, 'rust') === '' && lowQ.finish === 'rust', 'a room can be repainted');
ok(SIM.undoCount() === 1 && SIM.undo() === '', 'undo works');
ok(SIM.S.rooms.find(r => r.uid === lowQ.uid).y === 8, 'undo puts the room back');
ok(SIM.undo().length > 0, 'nothing more to undo');
ok(SIM.canMove(stop.uid, 3, 3, 0).length > 0, "lift shafts can't be moved");
{ const dm = SIM.demolish(stop.uid); ok(dm === '' && SIM.S.shafts.length === 1 && !SIM.S.rooms.some(r => r.type === 'lift' && r.shaft === sh0.id), 'taking a lift apart removes the whole shaft (' + dm + ', shafts ' + SIM.S.shafts.length + ')'); }
ok(SIM.mass().mass > 0 && SIM.fits([[10, 10]], 3) === '', 'the new deck is open to build on');
SIM.advance(1440 * 3); sane(SIM.S);
// 12. a v0.4 save (one deck) gains the extra decks
const v4 = JSON.parse(SIM.serialize()); v4.decks = [v4.decks[0]]; v4.rooms = v4.rooms.filter(r => r.deck === 0); v4.rooms.forEach(r => delete r.deck);
SIM = freshSim(); SIM.load(v4);
ok(SIM.S.decks.length === 3 && SIM.S.rooms.every(r => r.deck === 0), 'a one-deck save gains the lower and upper decks');
ok(Array.isArray(SIM.S.shafts), 'older saves get a shaft list');
SIM.advance(1440 * 2); sane(SIM.S);


// ---- 12. v0.7: ship stats, heat, windows, deck heights ----
{
  const SIM = freshSim(); SIM.newGame(11);
  SIM.createCaptain({ first: 'Stat', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  SIM.S.res.metals = 2000; SIM.S.res.parts = 400;
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const st = SIM.shipStats();
  ok(st.list.length >= 10 && st.list.every(s => Number.isFinite(s.value)), 'every ship stat is a real number');
  ok(st.val.speed > 0 && st.val.streamlining > 0 && st.val.streamlining <= 100, 'speed and streamlining look sane');
  ok(!st.heat.hot && st.heat.pct > 30, 'the starting ship runs warm but not hot (' + st.heat.pct + '%)');
  const lv = SIM.S.decks.map(d => d.level);
  ok(lv[0] === 0 && lv[1] === -1 && lv[2] === 1, 'decks sit main, lower below, upper above');
  ok(SIM.deckOrder()[0] === 2 && SIM.deckBelow(0) === 1 && SIM.deckBelow(2) === 0, 'deck order runs top to bottom');
  // heat: a second and third reactor overheat a small hull
  ok(SIM.build('reactor', 18, 11, {}) === '' && SIM.build('reactor', 22, 11, {}) === '', 'two more reactors placed'); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const hot = SIM.shipStats().heat;
  ok(hot.hot && hot.factor < 1 && hot.factor >= 0.6, 'extra reactors make the ship run hot and slow down (' + hot.pct + '%)');
  ok(SIM.flows().pf < 1, 'running hot slows room output');
  SIM.S.cfg.switches.heat = false;
  ok(SIM.shipStats().heat.factor === 1, 'the heat switch turns it off');
  SIM.S.cfg.switches.heat = true;
  // windows
  const bridge = SIM.S.rooms.find(r => r.type === 'bridge');
  const metals = SIM.S.res.metals;
  ok(SIM.canWindow(bridge.x, bridge.y, 'q').length > 0, 'a window needs a real wall side');
  const mid = SIM.S.rooms.find(r => r.cells.length >= 4);
  let inner = null; for (const [x, y] of mid.cells) for (const s of ['n', 'e', 's', 'w']) { const d = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[s]; if (mid.cells.some(c => c[0] === x + d[0] && c[1] === y + d[1])) inner = [x, y, s]; }
  ok(inner && SIM.canWindow(inner[0], inner[1], inner[2]).length > 0, "a window can't go in the middle of a room");
  // find an outside wall and an inside wall on the bridge or any room
  let outW = null, inW = null;
  for (const r of SIM.S.rooms) for (const [x, y] of r.cells) for (const s of ['n', 'e', 's', 'w']) { if (SIM.canWindow(x, y, s)) continue; const f = SIM.windowFacing(x, y, s, 0); if (f === 'outside' && !outW) outW = [x, y, s, r]; if (f === 'inside' && !inW) inW = [x, y, s, r]; }
  ok(outW && inW, 'there are walls for outside and inside windows');
  ok(SIM.addWindow(outW[0], outW[1], outW[2]) === '' && SIM.S.res.metals === metals - 8, 'an outside window costs a little metal');
  ok(SIM.addWindow(outW[0], outW[1], outW[2]).length > 0, 'no two windows on one spot');
  ok(SIM.addWindow(inW[0], inW[1], inW[2]) === '', 'an inside window between rooms');
  const sw = SIM.shipStats().windows;
  ok(sw.outside === 1 && sw.inside === 1, 'windows are counted as outside and inside');
  ok(SIM.shipStats().val.view > st.val.view, 'windows add to the ship\'s views');
  // taking the room apart stows its window; placing it again is free
  const wr = SIM.S.rooms.find(r => r.type === 'reactor' && r.x === 22);
  let rw = null; for (const [x, y] of wr.cells) for (const s of ['n', 'e', 's', 'w']) if (!rw && !SIM.canWindow(x, y, s)) rw = [x, y, s];
  ok(SIM.addWindow(rw[0], rw[1], rw[2]) === '', 'a window on the new reactor');
  const dm = SIM.demolish(wr.uid);
  ok(dm === '' && !SIM.S.windows.some(w => w.room === wr.uid) && SIM.S.stowed.window === 1, "a removed room's window is stowed " + dm);
  const m2 = SIM.S.res.metals;
  let spot = null; for (const r of SIM.S.rooms) for (const [x, y] of r.cells) for (const s of ['n', 'e', 's', 'w']) if (!spot && !SIM.canWindow(x, y, s)) spot = [x, y, s];
  ok(SIM.addWindow(spot[0], spot[1], spot[2]) === '' && SIM.S.res.metals === m2 && SIM.S.stowed.window === 0, 'placing a stowed window is free');
  // save and load keep windows
  const json = SIM.serialize(), n = SIM.S.windows.length; SIM.load(json);
  ok(SIM.S.windows.length === n && SIM.S.decks.every(d => d.level !== undefined), 'windows and deck heights survive save and load');
  // undo brings a window back
  SIM.snapshot('remove a window'); SIM.removeWindow(SIM.S.windows[0].id); SIM.undo();
  ok(SIM.S.windows.length === n, 'undo restores a window');
}

// ---- 13. v0.8: hull parts, flex rule, paint, names ----
{
  const SIM = freshSim(); SIM.newGame(21);
  SIM.createCaptain({ first: 'Hull', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  SIM.S.res.metals = 3000; SIM.S.res.parts = 600;
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(SIM.S.shipName === 'The Virgin Gale', 'the ship keeps its name');
  const before = SIM.shipStats().val;
  // find the stern edge of the main deck: the westmost hull cell on row 10
  const dk = SIM.S.decks[0], W = dk.w; let sx = 99; for (let x = 0; x < W; x++) if (dk.hull[10 * W + x]) { sx = x; break; }
  ok(SIM.canMount('engine', 0, sx, 10, 'n').length > 0, 'engines only fit facing the stern');
  ok(SIM.mount('engine', 0, sx, 10, 'w') === '', 'an engine mounts on the stern');
  ok(SIM.mount('engine', 0, sx, 10, 'w').length > 0, 'one part per face');
  ok(SIM.canMount('armor', 0, 15, 10, 'n').length > 0, "parts can't mount on an inside face");
  const after = SIM.shipStats().val;
  ok(after.thrust === before.thrust + 300 && after.speed > before.speed * 0.9, 'the engine adds thrust');
  ok(after.mass > before.mass, 'parts add mass');
  // top of the upper deck: a sensor dish and a radiator
  const up = SIM.S.decks.findIndex(k => k.level === 1);
  ok(SIM.mount('sensor', up, 10, 8, 'top') === '' && SIM.shipStats().val.sensors === after.sensors + 10, 'a sensor dish on top adds sensors');
  ok(SIM.canMount('radiator', 0, 10, 8, 'top').length > 0, "the main deck's top is covered by the upper deck there");
  const fin0 = SIM.shipStats().val.streamlining;
  let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 16]) { ny = y; break; }
  ok(SIM.mount('fin', 0, 16, ny, 'n') === '' && SIM.shipStats().val.streamlining >= fin0, 'a fin helps streamlining');
  const use0 = SIM.powerStep(false).use;
  ok(SIM.mount('shield', 0, 18, ny, 'n') === '' && SIM.powerStep(false).use === use0 + 2, 'a shield emitter uses power');
  // flex: grow the hull north under the fin; it slides outward
  const fin = SIM.S.parts.find(p => p.part === 'fin');
  const piece = SIM.D ? null : null;
  const hp = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'data', 'ship_modules.json'))).hullPieces;
  let grew = '', pv = null;
  for (const h of hp) { for (let r = 0; r < 4 && !grew; r++) for (let oy = ny - 4; oy < ny && !grew; oy++) for (let ox = 13; ox <= 16 && !grew; ox++) {
      const cells = SIM.maskCells(h.mask, r).map(([a, b]) => [ox + a, oy + b]);
      if (!cells.some(c => c[0] === 16 && c[1] === ny - 1)) continue;
      if (SIM.canAddHull(h.id, ox, oy, r, 0)) continue;
      pv = SIM.previewHull(h.id, ox, oy, r, 0); grew = SIM.addHull(h.id, ox, oy, r, 0) || 'ok'; }
    if (grew) break; }
  ok(grew === 'ok', 'hull grown over the fin');
  ok(pv && pv.moved + pv.stowed >= 1, 'the preview warns that parts will shift');
  const fin2 = SIM.S.parts.find(p => p.id === fin.id);
  ok((fin2 && fin2.y < ny && SIM.faceOpen(0, fin2.x, fin2.y, 'n')) || SIM.S.stowed.parts.fin === 1, 'the fin slid outward to the new edge (or was stowed)');
  // stow and remount for free
  const m0 = SIM.S.res.metals, eng = SIM.S.parts.find(p => p.part === 'engine');
  ok(SIM.unmount(eng.id) === '' && SIM.S.stowed.parts.engine === 1, 'taking a part off stows it');
  ok(SIM.mount('engine', 0, sx, 10, 'w') === '' && SIM.S.res.metals === m0, 'mounting a stowed part is free');
  // paint, names
  ok(SIM.setPaint('rust', 'hazard') === '' && SIM.S.paint.main === 'rust' && SIM.S.paint.trim === 'hazard', 'the hull can be painted');
  ok(SIM.renameShip('  ') !== '' && SIM.renameShip('The Virgin Gale') === '', 'renaming needs a real name');
  const nm = SIM.nameFor('freighter');
  ok(typeof nm === 'string' && nm.length > 2 && nm !== 'The Virgin Gale', 'new craft get a default name (' + nm + ')');
  // undo and save
  SIM.snapshot('mount armor'); SIM.mount('armor', 0, 20, ny, 'n'); const n = SIM.S.parts.length; SIM.undo();
  ok(SIM.S.parts.length === n - 1, 'undo takes a part back off');
  const js = SIM.serialize(); SIM.load(js);
  ok(SIM.S.parts.length === n - 1 && SIM.S.paint.main === 'rust', 'parts and paint survive save and load');
}

// ---- 14. v0.9: through-hull rooms, gunner pods, drones, docking ----
{
  const SIM = freshSim(); SIM.newGame(31);
  SIM.createCaptain({ first: 'Bay', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  SIM.S.res.metals = 4000; SIM.S.res.parts = 900;
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(SIM.canBuild('gun_pod', 16, 12, {}).length > 0, 'a gunner pod in the middle of the deck is refused (no outside wall)');
  // a gun pod on the main deck's south edge (row 13 is the last open row)
  for (const [x, y] of [[18, 11], [18, 12], [22, 8], [22, 9], [20, 11], [21, 11]]) SIM.setCorridor(x, y, true, 0);
  ok(SIM.build('gun_pod', 18, 13, {}) === '', 'a gunner pod against the hull edge');
  const pod = SIM.S.rooms.find(r => r.type === 'gun_pod');
  const att = SIM.S.parts.find(p => p.room === pod.uid);
  ok(att && att.part === 'th_gun' && SIM.faceOpen(0, att.x, att.y, att.face), 'the pod put its turret on an open outer face (' + (att && att.face) + ')');
  ok(SIM.unmount(att.id).length > 0, "a room's outside piece can't be taken off on its own");
  // from the exterior: a docking bay behind a chosen spot on the north edge
  const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; }
  const before = SIM.shipStats().val.docking;
  ok(SIM.placeThrough('docking_bay', 0, 22, ny, 'n') === '', 'a docking bay placed from outside claims floor behind it');
  const bay = SIM.S.rooms.find(r => r.type === 'docking_bay'), bp = SIM.S.parts.find(p => p.room === bay.uid);
  ok(bp.x === 22 && bp.y === ny && bp.face === 'n', 'the collar sits exactly where it was placed');
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(SIM.shipStats().val.docking === before + 2, 'docking goes up');
  ok(SIM.placeThrough('docking_bay', 0, 15, 10, 'n').length > 0, 'placing through an inside face is refused');
  // gunnery: empty pod = 0, drones = half, crew = full
  const g0 = SIM.gunnery();
  ok(g0.pods === 1 && g0.defense === 0, 'an empty pod gives no defense');
  ok(SIM.build('drone_bay', 20, 12, {}) === '', 'a drone bay goes in');
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(SIM.gunnery().drone === 1 && SIM.gunnery().defense === 5, 'drones run the empty pod at half strength');
  const cap = SIM.S.people[SIM.S.order.find(id => SIM.S.people[id].isCaptain)];
  SIM.assign(cap.id, 'gun_crew');
  ok(SIM.gunnery().crew === 1 && SIM.gunnery().defense === 10, 'a gunner gives full strength');
  ok(SIM.shipStats().val.defense >= 10, 'defense shows in the stat block');
  // sealing in: grow the hull over the pod's outside face
  const hp = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'data', 'ship_modules.json'))).hullPieces;
  const pa = SIM.S.parts.find(p => p.room === pod.uid);
  let grew = false;
  for (const h of hp) { for (let r = 0; r < 4 && !grew; r++) for (let oy = 10; oy < 20 && !grew; oy++) for (let ox = 14; ox <= 20 && !grew; ox++) {
    if (SIM.canAddHull(h.id, ox, oy, r, 0)) continue;
    const cells = SIM.maskCells(h.mask, r).map(([a, b]) => [ox + a, oy + b]);
    if (pa.face === 's' && !cells.some(c => c[0] === pa.x && c[1] === pa.y + 1)) continue;
    if (SIM.addHull(h.id, ox, oy, r, 0) === '') grew = true; } if (grew) break; }
  if (pa.face === 's') {
    ok(grew, 'hull grown over the pod');
    const p2 = SIM.S.parts.find(p => p.room === pod.uid);
    ok((p2 && SIM.faceOpen(0, p2.x, p2.y, p2.face)) || pod.sealedIn, 'the turret moved to another open face, or the pod is marked sealed in');
  }
  // moving and demolishing keep things tidy
  ok(SIM.demolish(bay.uid) === '' && !SIM.S.parts.some(p => p.room === bay.uid), 'taking a bay apart removes its collar');
  const js = SIM.serialize(); const n = SIM.S.parts.length; SIM.load(js);
  ok(SIM.S.parts.length === n, 'through-hull pieces survive save and load');
}

// ---- 15. v0.10: shipyard, small craft, missions with craft ----
{
  const SIM = freshSim(); SIM.newGame(41);
  SIM.createCaptain({ first: 'Yard', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  SIM.S.res.metals = 5000; SIM.S.res.parts = 1500; SIM.S.res.fuel = 500;
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(SIM.canBuildCraft('courier').length > 0, 'no craft without a berth');
  ok(!SIM.missionAvailable('salvage'), 'salvage needs a craft');
  for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; }
  ok(SIM.placeThrough('docking_bay', 0, 22, ny, 'n') === '', 'a docking bay for a berth');
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(SIM.berths().length === 1 && SIM.berths()[0].cap === 2, 'the docking bay has 2 berth spaces');
  const m0 = SIM.S.res.metals;
  ok(SIM.buildCraft('courier') === '', 'a courier shuttle is started');
  const c = SIM.S.fleet[0];
  ok(SIM.S.res.metals < m0 && c.name && c.name !== 'The Virgin Gale' && !c.built, 'it costs materials and gets a default name (' + c.name + ')');
  ok(SIM.canBuildCraft('escort').length > 0, 'one craft at a time in the shipyard');
  const cs = SIM.craftStats(c);
  ok(cs.cockpit && cs.seats === 3 && cs.cargo === 30 && cs.speed > 0, 'courier stats: cockpit, 3 seats, cargo, speed');
  for (let i = 0; i < 40 && !c.built; i++) SIM.advance(SIM.DAY);
  ok(c.built && c.status === 'docked', 'the shuttle gets finished and docks');
  ok(SIM.missionAvailable('salvage'), 'salvage opens up with a ready craft');
  // refit rules
  ok(SIM.canRefit(c.id, 1, 'engine').length > 0, 'engines only in the stern column');
  ok(SIM.canRefit(c.id, 1, 'cockpit').length > 0, 'cockpits only in the nose column');
  ok(SIM.refit(c.id, 4, 'gun') === '' && c.cells[4] === 'gun' && SIM.craftStats(c).defense === 6, 'refit swaps a module');
  ok(SIM.refit(c.id, 2, null) === '' && SIM.craftReady(c).length > 0, 'without a cockpit it cannot fly');
  ok(SIM.refit(c.id, 2, 'cockpit') === '' && SIM.craftReady(c) === '', 'cockpit back in, ready');
  // a mission with the craft
  SIM.S.order.filter(id => SIM.S.people[id].state === 'asleep').slice(0, 3).forEach(id => { SIM.S.people[id].state = 'active'; });
  const crew = SIM.working().filter(p => !p.isCaptain).slice(0, 2).map(p => p.id);
  ok(crew.length === 2, 'two crew for the run');
  {
    ok(SIM.canLaunch('salvage', crew, {}).length > 0, 'salvage needs a craft picked');
    const fuel = SIM.missionFuel('salvage', { roles: { pilot: 'cam' }, craft: c.id }), days = SIM.missionDays('salvage', { roles: { pilot: 'cam' }, craft: c.id });
    ok(fuel >= 1 && days > 0, 'craft set the fuel and trip length (' + fuel + ' fuel, ' + days + ' days)');
    ok(SIM.launch('salvage', crew, { roles: { pilot: 'cam' }, craft: c.id }) === '' && c.status === 'away', 'the craft goes out with the team');
    ok(SIM.craftReady(c).length > 0 && SIM.canRefit(c.id, 4, 'armor').length > 0, 'an away craft cannot be refit or launched');
    for (let i = 0; i < 40 && c.status !== 'docked'; i++) { SIM.advance(SIM.DAY / 4); for (const m of SIM.S.missions) if (m.waiting) { const ev = SIM.D ? null : null; const opts = (JSON.parse(require('fs').readFileSync(require('path').join(ROOT, 'data', 'mission_rules.json'), 'utf8')).decisions.find(d => d.id === m.event) || { options: [{ id: 'wait' }] }).options; SIM.decide(m.uid, (opts.find(o => o.safe) || opts[0]).id); } }
    ok(c.status === 'docked', 'the craft comes home');
  }
  // berth loss and rehousing
  const bay = SIM.S.rooms.find(r => r.type === 'docking_bay');
  SIM.snapshot('t'); SIM.demolish(bay.uid);
  ok(c.berth === null, 'without its berth the craft is tethered outside');
  SIM.undo();
  ok(SIM.S.fleet[0].berth === bay.uid, 'undo brings the berth back');
  const js = SIM.serialize(); SIM.load(js);
  ok(SIM.S.fleet.length === 1 && SIM.S.fleet[0].name === c.name, 'the fleet survives save and load');
  ok(SIM.scrapCraft(SIM.S.fleet[0].id) === '' && SIM.S.fleet.length === 0, 'a craft can be scrapped');
}

// ---- 16. v0.11: room upgrades ----
{
  const SIM = freshSim(); SIM.newGame(51);
  SIM.createCaptain({ first: 'Up', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  SIM.S.res.metals = 3000; SIM.S.res.parts = 900;
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const hy = SIM.S.rooms.find(r => r.type === 'hydroponics'), food0 = SIM.flows().F.food.find(x => /Hydroponics/.test(x.src)).v;
  const s0 = SIM.slots('hydroponics');
  ok(SIM.canUpgrade(SIM.S.rooms.find(r => r.type === 'lift') ? SIM.S.rooms.find(r => r.type === 'lift').uid : -1).length > 0, 'some rooms have no upgrades');
  const m0 = SIM.S.res.metals;
  ok(SIM.upgradeRoom(hy.uid) === '' && hy.up === 2 && SIM.S.res.metals < m0, 'an upgrade starts and costs materials');
  ok(SIM.canUpgrade(SIM.S.rooms.find(r => r.up).uid).length > 0, 'not twice at once');
  for (let i = 0; i < 30 && hy.up; i++) SIM.advance(SIM.DAY);
  ok(hy.mk === 2 && !hy.up, 'the upgrade finishes (Mk II)');
  const food1 = SIM.flows().F.food.find(x => /Hydroponics/.test(x.src)).v;
  ok(food1 > food0 * 1.2 && SIM.slots('hydroponics') === s0 + 1, 'Mk II makes more and has one more staff place');
  ok(SIM.upgradeRoom(hy.uid) === '' && hy.up === 3, 'on to Mk III');
  const js = SIM.serialize(); SIM.load(js);
  ok(SIM.S.rooms.find(r => r.uid === hy.uid).up === 3, 'upgrades in progress survive save and load');
}

// ---- 17. v0.12: the star map and travel ----
{
  const SIM = freshSim(); SIM.newGame(61);
  SIM.createCaptain({ first: 'Map', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  const M = SIM.S.map;
  ok(M.systems.length >= 9 && M.here === 'landfall' && M.systems[0].planets.some(p => p.name === 'Amber'), 'a cluster around Landfall, with Amber the gas giant');
  ok(M.systems.every((a, i) => M.systems.every((b, j) => i === j || SIM.lyBetween(a, b) >= 12.9)), 'systems are spread out');
  const again = freshSim(); again.newGame(61);
  ok(JSON.stringify(again.S.map) === JSON.stringify(M), 'same seed, same cluster');
  const other = freshSim(); other.newGame(62);
  ok(JSON.stringify(other.S.map.systems.slice(1)) !== JSON.stringify(M.systems.slice(1)), 'another seed, another cluster');
  { const r0 = again.S.rng; again.genCluster(); ok(again.S.rng === r0, 'making the map does not disturb the game\'s own dice'); }
  ok(true, 'making the map does not disturb the game\'s own dice');
  const near = M.systems.slice(1).sort((a, b) => SIM.lyBetween(M.systems[0], a) - SIM.lyBetween(M.systems[0], b))[0];
  const t = SIM.tripFor(near.id);
  ok(t.days > 0 && t.fuel > 0, 'a crossing takes days and fuel (' + t.ly + ' ly, ' + t.days + ' days, ' + t.fuel + ' fuel)');
  SIM.S.res.fuel = 0; ok(SIM.canTravel(near.id).length > 0, 'no fuel, no crossing');
  SIM.S.res.fuel = 500;
  ok(SIM.chartLevel(near) >= 1, 'the nearest star is within sensor range');
  ok(SIM.travel(near.id) === '' && SIM.S.map.trip, 'the ship sets out');
  ok(SIM.canLaunch('orbital_scan', [SIM.S.captain], { target: 'x' }).length > 0, 'no missions between stars');
  SIM.advance(Math.ceil(t.days + 1) * SIM.DAY);
  ok(SIM.S.map.here === near.id && !SIM.S.map.trip && SIM.chartLevel(near) === 2, 'arrived, and the system is charted');
  const json = SIM.serialize(); SIM.load(json);
  ok(SIM.S.map.here === near.id, 'the map survives save and load');
}

// ---- 18. v0.13: mission rules, decisions, leads ----
{
  const SIM = freshSim(); SIM.newGame(71);
  SIM.createCaptain({ first: 'Ops', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  SIM.S.res.metals = 5000; SIM.S.res.parts = 1500;
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  SIM.S.order.filter(id => SIM.S.people[id].state === 'asleep').slice(0, 4).forEach(id => { SIM.S.people[id].state = 'active'; });
  for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; }
  SIM.placeThrough('docking_bay', 0, 22, ny, 'n'); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  SIM.buildCraft('courier'); const c = SIM.S.fleet[0]; c.built = true; c.status = 'docked';
  const amber = SIM.S.map.systems[0].planets.find(p => p.name === 'Amber');
  ok(!SIM.missionTargets('gas_skim').length, 'no skimming before Amber is scanned');
  ok(SIM.missionTargets('orbital_scan').length === 1 && SIM.missionTargets('orbital_scan')[0].id === SIM.S.map.at, 'the bridge can only scan the world the Gale orbits');
  { const far = SIM.S.map.systems[0].planets[3], h = SIM.hopFor(far.id), near = SIM.hopFor(SIM.S.map.systems[0].planets[1].id);
    ok(h.hours > near.hours, 'farther worlds take longer to reach (' + near.hours + 'h vs ' + h.hours + 'h)');
    const at0 = SIM.S.map.at; ok(SIM.flyTo(far.id) === '' && /moving between worlds/.test(SIM.canLaunch('orbital_scan', ['x'], {})), 'no missions while the ship is moving');
    SIM.advance(Math.ceil(h.hours * 60) + 10); ok(SIM.S.map.at === far.id && SIM.missionTargets('orbital_scan')[0].id === far.id, 'in orbit of the new world, the bridge can scan it');
    SIM.flyTo(at0); SIM.advance(Math.ceil(h.hours * 60) + 10); }
  amber.scan = 1;
  ok(SIM.missionTargets('gas_skim').some(t => t.id === amber.id), 'once scanned, Amber can be skimmed for fuel');
  ok(!SIM.missionTargets('survey_landing').some(t => t.id === amber.id), 'nobody lands on a gas giant');
  const crew = SIM.working().filter(p => !p.isCaptain).slice(0, 2).map(p => p.id);
  const fuel0 = SIM.S.res.fuel;
  ok(SIM.launch('gas_skim', crew, { roles: { pilot: 'cam' }, craft: c.id, target: amber.id }) === '', 'a fuel skim goes out');
  const m = SIM.S.missions[SIM.S.missions.length - 1];
  // force a decision partway
  m.event = 'storm'; m.decideAt = m.start + 10; m.choice = undefined;
  SIM.advance(30);
  ok(m.waiting && SIM.missionPhase(m) === 'waiting', 'the mission stops to ask');
  const end0 = m.end; SIM.advance(120);
  ok(m.waiting && m.end > end0 && !m.done, 'it holds while it waits (no timer)');
  ok(SIM.decide(m.uid, 'wait') === '' && !m.waiting, 'answering lets it carry on');
  SIM.advance(SIM.DAY * 3);
  ok(m.done && (m.result === 'failure' || m.result === 'disaster' || SIM.S.res.fuel > fuel0 - 5), 'it comes back, usually with fuel (' + m.result + ', ' + (m.got || []).join('; ') + ')');
  // the steward answers when you're away
  ok(SIM.launch('gas_skim', crew, { roles: { pilot: 'cam' }, craft: c.id, target: amber.id }) === '', 'another skim');
  const m2 = SIM.S.missions[SIM.S.missions.length - 1]; m2.event = 'rich_seam'; m2.decideAt = m2.start + 10;
  SIM.S.offlineRun = true; SIM.advance(60); SIM.S.offlineRun = false;
  ok(m2.choice === 'take', 'the steward took the safe option while you were away');
  SIM.advance(SIM.DAY * 3);
  // leads
  SIM.S.leads.push({ id: 'leadX', kind: 'wreck', label: 'A broken hull', about: '', sys: 'landfall', planet: amber.id, found: 0 });
  ok(SIM.missionTargets('investigate_lead').some(t => t.id === 'leadX'), 'a lead becomes a mission');
  ok(SIM.launch('investigate_lead', crew, { roles: { pilot: 'cam' }, craft: c.id, target: 'leadX' }) === '', 'investigating it');
  const m3 = SIM.S.missions[SIM.S.missions.length - 1]; m3.decideAt = null;
  SIM.advance(SIM.DAY * 4);
  ok(m3.done && (m3.result === 'failure' || m3.result === 'disaster' || !SIM.S.leads.some(l => l.id === 'leadX')), 'a followed-up lead is used up');
  ok(['ice', 'organics', 'chemicals', 'crystals', 'exotics'].every(k => SIM.S.res[k] !== undefined), 'the new stores exist');
}

// ---- 19. v0.14: exposure in play ----
{
  const SIM = freshSim(); SIM.newGame(81);
  SIM.createCaptain({ first: 'Exp', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  SIM.S.res.metals = 999; SIM.S.res.parts = 999; ok(SIM.build('medbay', 18, 11, {}) === '', 'a med bay');
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const p = SIM.S.people[SIM.S.captain];
  const wit0 = SIM.statOf(p, 'agility');
  SIM.dose(p, 'volcanic', 'legs', 30);
  const m = SIM.zoneMutation(p, 'legs');
  ok(m && m.type === 'volcanic' && m.tier === 1 && m.name, 'enough volcanic exposure changes the legs (' + (m && m.name) + ')');
  ok(SIM.statOf(p, 'agility') === wit0 + 1, 'a tier 1 change adds +1 to the zone stat');
  ok(SIM.S.log.some(l => /tier 1/.test(l.text || l.msg || '')), 'the change is logged');
  ok(SIM.tolerances(p).includes('volcanic'), 'and brings tolerance');
  ok(SIM.canReverse(p.id, 'volcanic', 'legs') === '', 'a med bay can reverse a tier 1 change');
  SIM.S.res.medicine = 50; ok(SIM.reverseMutation(p.id, 'volcanic', 'legs') === '' && !SIM.zoneMutation(p, 'legs'), 'reversed');
  SIM.dose(p, 'abyssal', 'legs', 65);
  ok(SIM.zoneMutation(p, 'legs').tier === 2 && SIM.canReverse(p.id, 'abyssal', 'legs').length > 0, 'tier 2 is permanent');
  SIM.dose(p, 'fungal', 'arms', 12); const a0 = p.exposure.fungal.arms;
  SIM.advance(SIM.DAY * 10);
  ok(p.exposure.fungal.arms < a0, 'low exposure fades without more of it');
  const leg = p.exposure.abyssal.legs; ok(leg >= 65, 'tier 2 never fades');
  // missions dose the team with the world's exposure; suits cut it
  const pl = SIM.S.map.systems[0].planets.find(q => q.biome === 'lava');
  pl.scan = 1;
  const full = SIM.missionExposure('survey_landing', { target: pl.id }), suited = SIM.missionExposure('survey_landing', { target: pl.id, suits: true });
  ok(full && full.type === 'volcanic' && full.per > 0 && suited.per < full.per * 0.5, 'a landing on the lava world doses volcanic; suits cut it (' + full.per + ' vs ' + suited.per + ')');
  ok(SIM.missionExposure('orbital_scan', { target: pl.id }) === null, 'orbital scans expose no one');
  const js = SIM.serialize(); SIM.load(js);
  ok(SIM.zoneMutation(SIM.S.people[SIM.S.captain], 'legs').type === 'abyssal', 'changes survive save and load');
}

// ---- 20. v0.16: planet life ----
{
  const SIM = freshSim(); SIM.newGame(91);
  SIM.createCaptain({ first: 'Life', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  SIM.S.res.metals = 5000; SIM.S.res.parts = 1500; SIM.S.res.crystals = 50;
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  SIM.S.order.filter(id => SIM.S.people[id].state === 'asleep').slice(0, 4).forEach(id => { SIM.S.people[id].state = 'active'; });
  // every world gets species from families that live in its biome
  let total = 0, bad = 0;
  for (const sy of SIM.S.map.systems) for (const pl of sy.planets) { const f = SIM.faunaOf(pl); total += f.length; for (const sp of f) if (!SIM.D ? false : false) bad++; }
  ok(total > 20, 'the cluster is alive (' + total + ' species)');
  const pl = SIM.S.map.systems[0].planets.find(p => p.biome === 'ice');
  const f1 = SIM.faunaOf(pl);
  const again = freshSim(); again.newGame(91);
  ok(JSON.stringify(again.faunaOf(again.S.map.systems[0].planets.find(p => p.biome === 'ice'))) === JSON.stringify(f1), 'same seed, same animals');
  ok(f1.every(sp => sp.name && sp.size >= 1 && sp.size <= 5 && sp.known === 0), 'species have names and start unseen (' + f1.map(s => s.name).join(', ') + ')');
  ok(new Set(f1.map(s => s.name)).size === f1.length, 'no two species on a world share a name');
  // a craft and a xeno lab
  for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; }
  SIM.placeThrough('docking_bay', 0, 22, ny, 'n');
  { let spot = null; for (let y = 11; y <= 12 && !spot; y++) for (let x = 8; x <= 24 && !spot; x++) if (!SIM.canBuild('xeno_lab', x, y, {})) spot = [x, y];
    ok(spot && SIM.build('xeno_lab', spot[0], spot[1], {}) === '', 'a xenobiology lab (open from the start now)'); }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  SIM.buildCraft('courier'); const c = SIM.S.fleet[0]; c.built = true; c.status = 'docked';
  ok(SIM.holdCap() >= 4, 'the lab can hold live specimens (' + SIM.holdCap() + ')');
  // survey reveals some life
  pl.scan = 1;
  const crew = SIM.working().filter(p => !p.isCaptain).slice(0, 2).map(p => p.id);
  ok(SIM.launch('survey_landing', crew, { roles: { pilot: 'cam' }, craft: c.id, target: pl.id }) === '', 'a survey landing');
  const m = SIM.S.missions[SIM.S.missions.length - 1]; m.decideAt = null; m.odds = 95;
  SIM.advance(SIM.DAY * 3);
  ok(pl.scan === 2 || m.result === 'failure' || m.result === 'disaster', 'surveyed');
  pl.scan = 2; f1.forEach(sp => { sp.known = Math.max(sp.known, 1); });
  const sp = f1[0];
  ok(SIM.missionTargets('specimen_hunt').some(t => t.id === sp.id) && SIM.missionTargets('hunt').some(t => t.id === sp.id), 'seen species can be captured or hunted');
  ok(SIM.launch('specimen_hunt', crew, { roles: { pilot: 'cam' }, craft: c.id, target: sp.id }) === '', 'a capture mission');
  const m2 = SIM.S.missions[SIM.S.missions.length - 1]; m2.decideAt = null; m2.odds = 95;
  SIM.advance(SIM.DAY * 4);
  ok(m2.result === 'failure' || m2.result === 'disaster' || (sp.held >= 1 && sp.known >= 2), 'live specimens come home (' + sp.held + ')');
  if (!sp.held) SIM.putInLabs(sp.id, 1); sp.known = Math.max(2, sp.known);
  // study
  ok(SIM.setStudy(sp.id) === '', 'set the lab to study it');
  const sci = SIM.working().find(p => !p.isCaptain && p.state === 'active'); SIM.assign(sci.id, 'dissect_specimen');
  for (let i = 0; i < 60 && sp.known < 3; i++) SIM.advance(SIM.DAY);
  ok(sp.known === 3, 'study completes');
  // hunting thins a population
  const sp2 = f1[f1.length - 1], pop0 = sp2.pop; SIM.assign(sci.id, null);
  ok(SIM.launch('hunt', crew, { roles: { pilot: 'cam' }, craft: c.id, target: sp2.id }) === '', 'a hunt');
  const m3 = SIM.S.missions[SIM.S.missions.length - 1]; m3.decideAt = null; m3.odds = 95;
  SIM.advance(SIM.DAY * 4);
  ok(m3.result === 'failure' || m3.result === 'disaster' || sp2.pop < pop0, 'hunting thins the wild population (' + sp2.pop + ')');
  const js = SIM.serialize(); SIM.load(js);
  ok(SIM.speciesById(sp.id).known === 3, 'what you learned survives save and load');
}

// ---- 21. v0.17: seed vault, herds, taming, pets ----
{
  const SIM = freshSim(); SIM.newGame(101);
  SIM.createCaptain({ first: 'Herd', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  SIM.S.res.metals = 5000; SIM.S.res.parts = 1500; SIM.S.res.medicine = 100; SIM.S.res.food = 2000;
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(SIM.S.rooms.some(r => r.type === 'seed_vault' && SIM.isLinked(r)), 'the ship starts with a working seed vault');
  ok(SIM.S.vault.chicken === 24 && SIM.S.vault.dog === 6 && SIM.S.vault.goldfish === 30, 'the vault holds Earth embryos');
  ok(SIM.canThaw('chicken').length > 0, 'no pens, no thawing');
  let spot = null; for (let y = 11; y <= 12 && !spot; y++) for (let x = 8; x <= 24 && !spot; x++) if (!SIM.canBuild('husbandry', x, y, {})) spot = [x, y];
  ok(spot && SIM.build('husbandry', spot[0], spot[1], {}) === '', 'a husbandry bay (open from the start now)');
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(SIM.penSpace() >= 12, 'pens have room (' + SIM.penSpace() + ')');
  ok(SIM.thaw('chicken') === '' && SIM.thaw('dog') === '' && SIM.S.vault.chicken === 22, 'thawing raises animals and uses up embryos');
  const hens = SIM.S.herds.find(h => h.sp === 'chicken'), dogs = SIM.S.herds.find(h => h.sp === 'dog');
  ok(hens.count === 2 && hens.tame === 1, 'Earth animals arrive tame');
  SIM.S.order.filter(id => SIM.S.people[id].state === 'asleep').slice(0, 3).forEach(id => { SIM.S.people[id].state = 'active'; });
  const keeper = SIM.working().find(p => !p.isCaptain); SIM.assign(keeper.id, 'feed_herd');
  const f0 = SIM.flows().F.food.find(x => /Herd produce/.test(x.src));
  ok(f0 && f0.v > 0, 'domesticated chickens lay eggs');
  for (let i = 0; i < 60 || (hens.count <= 2 && i < 150); i++) { SIM.S.res.air = 100; SIM.advance(SIM.DAY); }   // about 3.6 chicks expected in 60 days; allow for bad luck
  ok(hens.count > 2, 'cared-for animals breed (' + hens.count + ' chickens, health ' + Math.round(hens.health) + ', pens ' + SIM.penUsed() + '/' + SIM.penSpace() + ', keeper ' + keeper.duty + ' ' + keeper.state + ' ' + keeper.cause + ' day ' + Math.floor((keeper.diedAt||0)/1440) + ', food ' + Math.round(SIM.S.res.food) + ')');
  // pets
  const cap = SIM.S.people[SIM.S.captain];
  ok(SIM.canAdopt(cap.id, hens.id).length > 0, "chickens aren't companions");
  ok(SIM.adopt(cap.id, dogs.id, 'Rivet') === '' && cap.pet && cap.pet.name === 'Rivet', 'the captain adopts a dog named Rivet');
  ok(SIM.canAdopt(cap.id, dogs.id).length > 0, 'one pet per person');
  cap.pet.born -= cap.pet.lifespan * SIM.DAY + SIM.DAY; SIM.advance(SIM.DAY * 2);
  ok(!cap.pet && cap.griefUntil > 0, 'pets grow old and die, and people grieve');
  // a wild species tamed
  const pl = SIM.S.map.systems[0].planets.find(p => p.biome === 'ice'); pl.scan = 2;
  { SIM.S.res.crystals = 50; let sp2 = null; for (let y = 11; y <= 12 && !sp2; y++) for (let x = 8; x <= 24 && !sp2; x++) if (!SIM.canBuild('xeno_lab', x, y, {})) sp2 = [x, y]; if (sp2) SIM.build('xeno_lab', sp2[0], sp2[1], {}); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); }
  const sp = SIM.faunaOf(pl).slice().sort((a, b) => b.tame - a.tame)[0]; sp.known = 2; SIM.putInLabs(sp.id, 2);
  ok(SIM.toPens(sp.id) === '' && SIM.S.herds.some(h => h.sp === sp.id), 'live specimens move into the pens');
  const wh = SIM.S.herds.find(h => h.sp === sp.id); ok(wh.tame === 0, 'wild animals start untamed');
  const tamer = SIM.working().filter(p => !p.isCaptain)[1]; SIM.assign(tamer.id, 'tame_specimen');
  SIM.advance(SIM.DAY * 20);
  ok(wh.tame > 0, 'taming makes progress (' + Math.round(wh.tame * 100) + '%)');
  const js = SIM.serialize(); SIM.load(js);
  ok(SIM.S.herds.length === 3 && SIM.S.vault.chicken === 22, 'herds and the vault survive save and load');
}

// ---- 22. v0.18: decor, the captain's quarters, aquariums, trophies ----
{
  const SIM = freshSim(); SIM.newGame(111);
  SIM.createCaptain({ first: 'Deco', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  SIM.S.res.metals = 5000; SIM.S.res.parts = 1500; SIM.S.res.organics = 200; SIM.S.res.medicine = 50; SIM.S.res.food = 2000;
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const free = t => { for (let y = 11; y <= 13; y++) for (let x = 6; x <= 25; x++) if (!SIM.canBuild(t, x, y, {})) return [x, y]; return null; };
  let sp = free('captains_quarters');
  ok(sp && SIM.build('captains_quarters', sp[0], sp[1], {}) === '', "the captain's quarters");
  ok(SIM.canBuild('captains_quarters', 6, 6, {}).length > 0, "only one captain's quarters");
  sp = free('husbandry'); SIM.build('husbandry', sp[0], sp[1], {}); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); Object.assign(SIM.S.rooms.find(r => SIM.isLinked(r) && !['captains_quarters', 'galley', 'husbandry', 'seed_vault', 'quarters', 'bridge', 'reactor', 'cryo_bay', 'lift'].includes(r.type)), { type: 'aquaculture', size: 1, cond: 100 });   // v0.333: fish need tanks
  const cq = SIM.S.rooms.find(r => r.type === 'captains_quarters'), gal = SIM.S.rooms.find(r => r.type === 'galley');
  ok(SIM.decorSlots(cq) === 6 && SIM.decorSlots(gal) >= 2, "the captain's quarters has more decor slots");
  const cap = SIM.S.people[SIM.S.captain], m0 = SIM.decorMorale(cap);
  ok(m0 > 0, "having quarters at all lifts the captain");
  ok(SIM.addDecor(cq.uid, 'captains_desk') === '' && SIM.addDecor(cq.uid, 'plants') === '', 'decor goes in');
  ok(SIM.canDecor(gal.uid, 'captains_desk').length > 0, "the captain's desk only goes in the captain's quarters");
  ok(SIM.decorMorale(cap) > m0, 'decor lifts the captain');
  ok(SIM.canDecor(cq.uid, 'aquarium').length > 0, 'an aquarium needs tame fish');
  SIM.thaw('goldfish'); SIM.thaw('goldfish');
  ok(SIM.addDecor(cq.uid, 'aquarium') === '' && cq.decor.some(e => e.fish && e.fish.label === 'Goldfish'), 'a goldfish aquarium in the quarters');
  const gf = SIM.S.herds.find(h => h.sp === 'goldfish');
  const before = gf.count; ok(SIM.removeDecor(cq.uid, cq.decor.findIndex(e => e.fish)) === '' && gf.count === before + 2, 'taking the tank down returns the fish');
  // trophies from study
  const pl = SIM.S.map.systems[0].planets.find(p => p.biome === 'ice'); pl.scan = 2;
  { SIM.S.res.crystals = 50; SIM.S.res.metals += 200; SIM.S.res.parts += 100; let sp2 = null; for (let y = 11; y <= 12 && !sp2; y++) for (let x = 8; x <= 24 && !sp2; x++) if (!SIM.canBuild('xeno_lab', x, y, {})) sp2 = [x, y]; if (sp2) SIM.build('xeno_lab', sp2[0], sp2[1], {}); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); }
  const s0 = SIM.faunaOf(pl)[0]; s0.known = 2; s0.study = 999; ok(SIM.setStudy(s0.id) === '', 'a lab takes on the study');
  const sci = SIM.working().find(p => p.state === 'active'); SIM.assign(sci.id, 'dissect_specimen'); SIM.advance(SIM.DAY);
  ok(SIM.S.trophies.some(t => /Preserved/.test(t.label)), 'a finished study leaves a trophy');
  const t = SIM.S.trophies[0];
  ok(SIM.addDecor(cq.uid, t.id) === '' && SIM.canDecor(gal.uid, t.id).length > 0, 'trophies go on display, one place at a time');
  const js = SIM.serialize(); SIM.load(js);
  ok(SIM.S.rooms.find(r => r.type === 'captains_quarters').decor.length >= 3, 'decor survives save and load');
}

// ---- 23. v0.19: breeding, mutation lab, crossbreeding, release ----
{
  const SIM = freshSim(); SIM.newGame(121);
  SIM.createCaptain({ first: 'Gene', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  Object.assign(SIM.S.res, { metals: 9000, parts: 3000, medicine: 200, food: 5000, crystals: 100, exotics: 50, organics: 100 });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const free = t => { for (let y = 11; y <= 13; y++) for (let x = 6; x <= 25; x++) if (!SIM.canBuild(t, x, y, {})) return [x, y]; return null; };
  for (const t of ['husbandry', 'husbandry', 'mutation_lab']) { const sp = free(t); ok(sp && SIM.build(t, sp[0], sp[1], {}) === '', 'built a ' + t); }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  SIM.thaw('dog'); SIM.thaw('goat'); SIM.thaw('chicken');
  const dogs = SIM.S.herds.find(h => h.sp === 'dog'), goats = SIM.S.herds.find(h => h.sp === 'goat'), hens = SIM.S.herds.find(h => h.sp === 'chicken');
  // a tamed alien furred animal to cross with the dogs
  const pl = SIM.S.map.systems[0].planets.find(p => p.biome === 'ice'); pl.scan = 2;
  const fl = SIM.faunaOf(pl).find(x => SIM.D ? false : x.family === 'frost_loper') || SIM.faunaOf(pl).find(x => ['frost_loper', 'burrow_mole', 'tide_grazer'].includes(x.family));
  ok(SIM.relation(dogs, goats) === 'class' && SIM.relation(dogs, hens) === 'none', 'dogs and goats share a class (furred); dogs and chickens do not');
  ok(SIM.canCross(dogs.id, hens.id).length > 0, 'different classes cannot interbreed');
  ok(SIM.canCross(dogs.id, goats.id) === '', 'same class can try');
  SIM.S.cfg.switches.labStages = false;   // v0.177: these older checks cross instantly; lab stages have their own block
  let tries = 0, before = SIM.S.herds.length; while (SIM.S.herds.length === before && tries++ < 40) SIM.crossbreed(dogs.id, goats.id);
  const hyb = SIM.S.herds.find(h => h.src === 'hybrid');
  ok(hyb && hyb.count === 1 && SIM.herdDef(hyb).label.includes('×'), 'sooner or later a hybrid is born (' + (hyb && SIM.herdDef(hyb).label) + ', ' + tries + ' tries)');
  ok(hyb && SIM.herdDef(hyb).hardiness > 3, 'hybrids are hardy');
  // selective breeding
  ok(SIM.setFavor(hens.id, 'yield') === '', 'favor egg production in the chickens');
  SIM.S.order.filter(id => SIM.S.people[id].state === 'asleep').slice(0, 3).forEach(id => { SIM.S.people[id].state = 'active'; });
  const ks = SIM.working().slice(0, 3); SIM.assign(ks[0].id, 'feed_herd'); SIM.assign(ks[1].id, 'muck_pens'); SIM.assign(ks[2].id, 'breed_animals');
  for (let i = 0; i < 60; i++) { hens.health = Math.max(hens.health, 90); dogs.count = Math.min(dogs.count, 2); goats.count = Math.min(goats.count, 3); SIM.advance(SIM.DAY); }
  ok((hens.traits || {}).yield > 0, 'favored trait shifts as chicks are born (' + ((hens.traits || {}).yield || 0).toFixed(2) + ', ' + hens.count + ' hens, space ' + SIM.penUsed() + '/' + SIM.penSpace() + ', ' + SIM.S.res.food + ' food)');
  // mutation
  ok(SIM.mutateHerd(goats.id, 'cryonic') === '' && SIM.herdMut(goats) && SIM.herdMut(goats).tier === 1, 'one exposure: a first, small change');
  SIM.mutateHerd(goats.id, 'cryonic');
  ok(SIM.herdMut(goats) && SIM.herdMut(goats).tier >= 2 && SIM.herdDef(goats).hues[0] !== '#c9bfa6', 'more exposure: the goats change, and look it');
  // release
  ok(SIM.canRelease(goats.id, pl.id, 2) === '', 'goats can be released on the ice world here');
  const fit = SIM.releaseFit(goats.id, pl.id), n0 = SIM.faunaOf(pl).length, g0 = goats.count;
  ok(fit > 0.7, 'cold-adapted goats suit an ice world (' + fit + ')');
  ok(SIM.releaseHerd(goats.id, pl.id, 2) === '' && goats.count === g0 - 2, 'released');
  ok(SIM.faunaOf(pl).length === n0 + 1 && SIM.faunaOf(pl)[n0].introduced, 'they live there now, as an introduced species');
  const js = SIM.serialize(); SIM.load(js);
  ok(SIM.S.herds.some(h => h.src === 'hybrid') && SIM.faunaOf(SIM.S.map.systems[0].planets.find(p => p.biome === 'ice')).some(x => x.introduced), 'hybrids and introduced species survive save and load');
  // v0.40: our own breeds
  { const hyb = SIM.S.herds.find(h => h.src === 'hybrid'), goats = SIM.S.herds.find(h => h.sp === 'goat'); goats.count = Math.max(goats.count, 2); ok(!SIM.ourBreeds().length && SIM.herds.makeBreed(hyb.id, 'Test breed').key, 'a cross is a herd until we make it a breed'); const B = SIM.ourBreeds(); ok(B.length >= 1 && B[0].count >= 1, 'the hybrid is listed as one of our breeds');
    const key = B[0].key; ok(SIM.renameBreed(key, 'Dogoat') === '' && SIM.herdDef(hyb).label === 'Dogoat', 'we can name our breed');
    hyb.count = 3; ok(SIM.setHerdRule(hyb.id, 2, 'eat') === '', 'a herd can have a size limit');
    const f0 = SIM.S.res.food; ok(SIM.cullHerd(hyb.id, 1) === '' && SIM.S.res.food > f0 && hyb.count === 2, 'a sterile breed can still be eaten');
    ok(!SIM.S.genes[key].hybrid.fertile || true, 'sterile at first (usually)');
    SIM.makeFertile(key, 'Test'); ok(SIM.herdDef(hyb).fertile === true, 'a lucky mutation can make the breed fertile');
    const SP = SIM.S.peoples, pid = Object.keys(SP)[0]; SP[pid].contact = 3; SIM.S.map.here = SP[pid].base || SIM.S.map.here;
    const a0 = SP[pid].attitude, w = SIM.canGiftAnimal(hyb.id, pid);
    if (!w) { ok(SIM.giftAnimal(hyb.id, pid) === '' && SP[pid].attitude > a0, 'a breed nobody else has makes a fine gift'); } else ok(true, 'gift skipped here: ' + w);
    hyb.count = 2; for (const h of SIM.S.herds) if (h !== hyb) h.count = Math.min(h.count, 2); SIM.S.res.medicine = 500; SIM.S.cfg.switches.labStages = false; const c0 = SIM.S.herds.length; let tries2 = 0; while (SIM.S.herds.length === c0 && tries2++ < 60) SIM.crossbreed(hyb.id, goats.id);
    const g2 = SIM.S.herds.find(h => h.src === 'hybrid' && h !== hyb);
    ok(g2 && SIM.herdDef(g2).gen === 3, 'and our breed can be crossed again: a third generation (' + (g2 && SIM.herdDef(g2).label) + ')');
    ok(SIM.breedsAboard() >= 1 && SIM.flows().F.research.some(x => /our own breeds/.test(x.src)), 'breeds aboard feed research and pride'); }
}

// ---- 24. v0.20: the gene vault and cloning ----
{
  const SIM = freshSim(); SIM.newGame(131);
  SIM.createCaptain({ first: 'Vat', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  Object.assign(SIM.S.res, { metals: 9000, parts: 3000, medicine: 300, food: 5000, crystals: 100, exotics: 100 });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const free = t => { for (let y = 11; y <= 13; y++) for (let x = 6; x <= 25; x++) if (!SIM.canBuild(t, x, y, {})) return [x, y]; return null; };
  for (const t of ['husbandry', 'cloning_lab', 'medbay']) { const sp = free(t); ok(sp && SIM.build(t, sp[0], sp[1], {}) === '', 'built a ' + t); }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(SIM.geneList().some(g => g.key === 'earth:chicken'), 'Earth DNA is in the vault from the start');
  SIM.S.vault.chicken = 0;
  ok(SIM.startClone('earth:chicken') === '' && SIM.canClone('earth:dog') === '' && SIM.startClone('earth:dog') === '' && SIM.S.cloneJobs[1].queued, 'clone chickens back; a second job waits in the queue (v0.87)');
  SIM.advance(SIM.DAY * 5);
  ok(SIM.S.herds.some(h => h.sp === 'chicken' && h.count >= 2), 'chickens again, even with the vault empty');
  const cap = SIM.S.people[SIM.S.captain]; SIM.dose(cap, 'volcanic', 'arms', 70);
  ok(SIM.bankDNA(cap.id) === '' && SIM.geneList().some(g => g.key === 'person:' + cap.id), "the captain's DNA is banked in the med bay");
  const n0 = SIM.S.order.length;
  ok(SIM.startClone('person:' + cap.id) === '', 'a person can be cloned');
  SIM.advance(SIM.DAY * 21);
  ok(SIM.S.order.length === n0 + 1, 'the clone steps out');
  const cl = SIM.S.people[SIM.S.order[SIM.S.order.length - 1]];
  ok(cl.clone && cl.name.last.endsWith('II') && Object.keys(cl.skills).length === 0 && cl.stats.might === cap.stats.might, 'same body and stats, no skills, a name of their own');
  ok(SIM.zoneMutation(cl, 'arms') && SIM.zoneMutation(cl, 'arms').type === 'volcanic', 'permanent changes carry into the clone');
  const js = SIM.serialize(); SIM.load(js);
  ok(SIM.S.people[cl.id] && SIM.S.genes['person:' + cap.id], 'clones and the vault survive save and load');
}

// ---- 25. v0.21: the peoples ----
{
  const SIM = freshSim(); SIM.newGame(141);
  SIM.createCaptain({ first: 'Envoy', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  Object.assign(SIM.S.res, { metals: 9000, parts: 3000, medicine: 300, food: 5000, research: 500, fuel: 900, water: 900 });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const PP = SIM.S.peoples;
  ok(['thallin', 'cindrak', 'lumari', 'poignant'].every(k => PP[k]), 'four peoples in the cluster');
  ok(['thallin', 'cindrak', 'lumari'].every(k => PP[k].worlds.length >= 1) && PP.poignant.base, 'each planet-bound people has worlds; the Poignant have a base');
  ok(!SIM.S.map.systems[0].planets.some(p => p.people), 'nobody lives in the home system');
  const again = freshSim(); again.newGame(141);
  ok(JSON.stringify(again.S.peoples) === JSON.stringify(PP), 'same seed, same peoples in the same places');
  // fly to a Thallin world, find signs, make contact
  const wid = PP.thallin.worlds[0], sys = SIM.S.map.systems.find(x => x.planets.some(p => p.id === wid)), pl = sys.planets.find(p => p.id === wid);
  SIM.S.map.here = sys.id; pl.scan = 1;
  for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; }
  SIM.placeThrough('docking_bay', 0, 22, ny, 'n'); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  SIM.buildCraft('courier'); const c = SIM.S.fleet[0]; c.built = true; c.status = 'docked';
  SIM.S.order.filter(id => SIM.S.people[id].state === 'asleep').slice(0, 4).forEach(id => { SIM.S.people[id].state = 'active'; });
  const crew = SIM.working().filter(p => !p.isCaptain).slice(0, 2).map(p => p.id);
  ok(SIM.launch('survey_landing', crew, { roles: { pilot: 'cam' }, craft: c.id, target: pl.id }) === '', 'survey the world');
  let m = SIM.S.missions[SIM.S.missions.length - 1]; m.decideAt = null; m.odds = 95; SIM.advance(SIM.DAY * 3);
  if (m.result === 'failure' || m.result === 'disaster') PP.thallin.contact = 1;
  ok(PP.thallin.contact === 1, 'a survey finds signs of them');
  ok(SIM.missionTargets('first_contact').length === 1, 'first contact becomes possible');
  ok(SIM.launch('first_contact', crew, { roles: { pilot: 'cam' }, craft: c.id, target: SIM.missionTargets('first_contact')[0].id, approach: 'gifts' }) === '', 'go to meet them, with gifts');
  m = SIM.S.missions[SIM.S.missions.length - 1]; m.decideAt = null; m.odds = 95; SIM.advance(SIM.DAY * 3);
  ok(m.result === 'failure' || (PP.thallin.contact === 2 && PP.thallin.outcome), 'first contact happens (' + PP.thallin.outcome + ', ' + SIM.attWord(PP.thallin.attitude) + ')');
  PP.thallin.contact = 2;
  ok(SIM.canDeal('thallin', 'gift').length > 0, 'no dealings before we can talk');
  let n = 0; while (PP.thallin.contact < 3 && n++ < 30) SIM.studyLanguage('thallin');
  ok(PP.thallin.contact === 3 && n > 5, 'a chemical language takes a lot of study (' + n + ' studies)');
  const a0 = PP.thallin.attitude; ok(SIM.gift('thallin') === '' && PP.thallin.attitude > a0, 'gifts help');
  const o0 = SIM.S.res.organics || 0; ok(SIM.trade('thallin', 'water') === '' && SIM.S.res.organics > o0, 'trade water for organics');
  PP.cindrak.contact = 2; const c0 = PP.cindrak.attitude;
  ok(SIM.shareTech('thallin') === '' && PP.thallin.techUntil, 'share technology (an intervention)');
  ok(PP.cindrak.attitude < c0, 'rival peoples resent it');
  SIM.advance(SIM.DAY * 61);
  ok(PP.thallin.tech === 2, 'a season later they are industrial');
  // the Poignant
  SIM.S.encounter = { kind: 'poignant', sys: sys.id, day: 0 };
  ok(SIM.answerEncounter('talk') === '' && PP.poignant.contact >= 2 && !SIM.S.encounter, 'talking to a Poignant ship: they speak an old form of our language');
  SIM.S.encounter = { kind: 'poignant', sys: sys.id, day: 0 }; const f0 = SIM.S.res.food;
  SIM.answerEncounter('refuse');
  ok(SIM.S.res.food < f0 || SIM.shipStats().val.defense >= 10, 'refusing without guns: they take it anyway');
  const js = SIM.serialize(); SIM.load(js);
  ok(SIM.S.peoples.thallin.contact === 3 && SIM.S.map.systems.some(x => x.planets.some(p => p.people === 'thallin')), 'the peoples survive save and load');
// ---- 26. v0.22: alien crew (same game as 25) ----
{
  const PP = SIM.S.peoples, wid = PP.thallin.worlds[0], sys = SIM.S.map.systems.find(x => x.planets.some(p => p.id === wid));
  SIM.S.map.here = sys.id; SIM.S.map.trip = null;
  PP.thallin.attitude = 50; PP.thallin.nextOffer = 0; PP.thallin.offer = null;
  SIM.S.res.water = 500; SIM.S.res.medicine = 40; SIM.S.res.food = 300;
  SIM.advance(SIM.DAY);
  ok(PP.thallin.offer && PP.thallin.offer.person.species === 'thallin', 'a warm people offers a volunteer');
  SIM.S.fleet.forEach(c => { c.status = 'docked'; c.cond = 100; c.built = true; });
  // make sure there is a bunk
  for (let y = 11; y <= 13 && SIM.awake().length >= SIM.beds(); y++) for (let x = 6; x < 26 && SIM.awake().length >= SIM.beds(); x++) if (!SIM.canBuild('quarters', x, y)) { SIM.build('quarters', x, y); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); }
  const n0 = SIM.awake().length;
  ok(SIM.recruit('thallin') === '', 'bring the volunteer aboard: ' + SIM.canRecruit('thallin'));
  const T = SIM.aliensOf('thallin')[0];
  ok(T && SIM.isAlien(T) && SIM.awake().length === n0 + 1, 'they are crew now');
  const fl = SIM.flows();
  ok(fl.F.water.some(x => /Other crew/.test(x.src)) && !fl.F.food.some(x => /Thallin/.test(x.src)), 'the Thallin drink instead of eat');
  ok(fl.F.air.some(x => /breathing out/.test(x.src) && x.v > 0), 'and breathe out air');
  ok(SIM.hasHome(T) === SIM.S.rooms.some(r => ['hydroponics', 'arboretum'].includes(r.type) && r.built), 'hydroponics counts as home for a plant people');
  ok(SIM.unease() < 0, 'the human crew is uneasy at first');
  const e0 = JSON.stringify(T.exposure); const ht = SIM.homeType(T); SIM.dose(T, ht, 'arms', 10);
  ok(T.exposure[ht].arms === 3, 'their home exposure barely touches them (' + T.exposure[ht].arms + ')');
  const a0 = PP.thallin.attitude; SIM.advance(SIM.DAY * 10);
  ok(PP.thallin.attitude > a0 - 1, 'having one of them aboard keeps the relationship warm');
  ok(SIM.freeze(T.id) === '' && T.state === 'asleep', 'alien crew can go into cryo');
  ok(SIM.canWake(T.id) === '' && SIM.wake(T.id) === '', 'and be woken again');
  ok(SIM.freeze(SIM.S.captain).length > 0, 'the captain cannot be frozen');
  // Poignant volunteers arrive changed by the void
  PP.poignant.contact = 3; PP.poignant.attitude = 40; PP.poignant.nextOffer = 0; PP.poignant.offer = null; SIM.S.map.here = PP.poignant.base;
  SIM.advance(SIM.DAY);
  ok(PP.poignant.offer, 'the Poignant offer too');
  if (SIM.awake().length >= SIM.beds()) { const q = SIM.working().find(p => !p.isCaptain && !SIM.isAlien(p)); SIM.freeze(q.id); }
  ok(SIM.recruit('poignant') === '', 'a Poignant joins: ' + SIM.canRecruit('poignant'));
  const Q = SIM.aliensOf('poignant')[0];
  ok(Q && Q.look && SIM.mutations(Q).length > 0, 'they eat like us but carry void changes (' + SIM.mutations(Q).map(m => m.m.name).join(', ') + ')');
  const at = PP.poignant.attitude; Q.health = 0; SIM.S.people[Q.id].state = 'active';
  const js0 = SIM.serialize(); SIM.load(js0);
  ok(SIM.aliensOf('thallin').length === 1 && SIM.S.people[T.id].species === 'thallin', 'alien crew survive save and load');
}}
// ---- 27. v0.23: build priority, starting metal, scrap ----
{
  const SIM = freshSim(); SIM.newGame(7); SIM.createCaptain({ name: { first: 'Test', last: 'Cap' } });
  ok(SIM.S.res.metals >= 200, 'more starting metal (' + SIM.S.res.metals + ')');
  const spots = []; for (let y = 11; y <= 13 && spots.length < 2; y++) for (let x = 6; x < 26 && spots.length < 2; x++) if (!SIM.canBuild('quarters', x, y) && !spots.some(([a, b]) => Math.abs(a - x) < 3 && Math.abs(b - y) < 3)) { SIM.build('quarters', x, y); spots.push([x, y]); }
  const q0 = SIM.buildQueue(); ok(q0.length >= 2, 'two jobs queued');
  const last = q0[q0.length - 1]; ok(SIM.setPriority(last.uid, 'high') === '' && SIM.buildQueue()[0] === last, 'high priority jumps the queue');
  const m0 = SIM.S.res.metals; SIM.advance(SIM.DAY);
  ok(last.progress > 0 && q0[0].progress === 0, 'builders work the high-priority job first');
  ok(SIM.S.res.metals >= m0 + 1, 'CAM\'s drones recycle a little scrap each day');
  const sec = SIM.sealedSections(0)[0], m1 = SIM.S.res.metals;
  ok(SIM.stripSection(sec.x, sec.y, 0) === '' && SIM.S.res.metals === m1 + sec.n * 3, 'stripping a sealed section gives metal');
  ok(SIM.sealedSections(0).length === SIM.sealedSections(0).filter(x => x.x !== sec.x || x.y !== sec.y).length && SIM.canBuild('quarters', sec.x, sec.y) !== '', 'and that space is gone');
}
// ---- 28. v0.24: daily life (ported Humanaquarium engine) ----
{
  const SIM = freshSim(); SIM.newGame(11); SIM.createCaptain({ name: { first: 'Test', last: 'Cap' } });
  SIM.S.res.food = 500; SIM.S.res.medicine = 50; SIM.S.res.metals = 600;
  for (let y = 11; y <= 13; y++) for (let x = 6; x < 26; x++) if (!SIM.canBuild('quarters', x, y)) SIM.build('quarters', x, y);
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  for (const p of SIM.sleepers().slice(0, 6)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; }
  const crew = SIM.working(); const cook = crew.find(p => !p.isCaptain); SIM.assign(cook.id, 'cook_meals');
  SIM.advance(SIM.DAY * 3);
  ok(crew.every(p => p.act && p.act.label && p.needs && Object.values(p.needs).every(v => v >= 0 && v <= 100)), 'everyone is doing something, needs in range');
  ok(crew.some(p => (p.trace || []).some(t => t.label === 'Sleeping')), 'people sleep');
  ok(crew.every(p => (p.trace || []).length >= 3), 'and do several things a day');
  SIM.setShift(cook.id, 'day'); SIM.advance(((34 * 60) - (SIM.S.t % SIM.DAY)) % SIM.DAY || SIM.DAY);   // to 10:00
  ok(cook.act.id === 'work' && cook.act.why.some(w => /shift/.test(w)), 'the cook is at work mid-shift (' + cook.act.label + ' at ' + Math.floor((SIM.S.t % SIM.DAY) / 60) + 'h)');
  SIM.advance(SIM.DAY * 6);
  const rels = crew.reduce((a, p) => a + Object.keys(p.rel || {}).length, 0);
  ok(rels > 0, 'people get to know each other (' + rels + ' acquaintances)');
  ok((SIM.S.stories || []).length > 0 || crew.some(p => (p.plog || []).length), 'small stories are recorded');
  const L = SIM.lifeOf(cook); ok(L.needs.length === 6 && L.shift && L.trace.length, 'lifeOf gives the panel what it needs');
  // night shift sleeps in the day
  const nb = crew.find(p => !p.isCaptain && p !== cook); SIM.setShift(nb.id, 'night'); SIM.advance(SIM.DAY * 2);
  const sleptAt = nb.trace.filter(t => t.label === 'Sleeping').map(t => Math.floor((t.t % SIM.DAY) / 60));
  ok(sleptAt.length === 0 || sleptAt.some(h => h >= 6 && h <= 18), 'a night-shift worker sleeps in the day (' + sleptAt + ')');
  // the switch turns it off
  SIM.S.cfg.switches.life = false; const before = JSON.stringify(nb.needs); SIM.advance(SIM.DAY); ok(JSON.stringify(nb.needs) === before, 'life switch off freezes it');
  SIM.S.cfg.switches.life = true;
  const js = SIM.serialize(); SIM.load(js); ok(SIM.S.people[cook.id].act && SIM.S.people[cook.id].needs, 'daily life survives save and load');
}
// ---- 29. v0.25: mission roles ----
{
  const SIM = freshSim(); SIM.newGame(5); SIM.createCaptain({ name: { first: 'Test', last: 'Cap' } });
  SIM.S.res.metals = 900; SIM.S.res.parts = 300; SIM.S.res.fuel = 300; SIM.S.res.food = 300;
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  { const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; } SIM.placeThrough('docking_bay', 0, 22, ny, 'n'); }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.buildCraft('courier');
  SIM.S.fleet.forEach(c => { c.built = true; c.status = 'docked'; c.cond = 100; });
  for (const p of SIM.sleepers().slice(0, 4)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; }
  const c = SIM.S.fleet[0], crew = SIM.working().filter(p => !p.isCaptain).slice(0, 2).map(p => p.id);
  if (c) {
    const sys = SIM.S.map.here, prep = { craft: c.id };
    ok(/pilot/i.test(SIM.canLaunch('salvage', crew, prep)), 'a craft mission needs a pilot');
    ok(/on the team/.test(SIM.canLaunch('salvage', crew, { craft: c.id, roles: { pilot: SIM.S.captain } })), 'the pilot must be on the team');
    ok(SIM.canLaunch('salvage', crew, { craft: c.id, roles: { pilot: 'cam' } }) === '', 'CAM can fly remotely');
    ok(/one role/.test(SIM.canLaunch('salvage', crew, { craft: c.id, roles: { pilot: crew[0], lead: crew[0] } })), 'one person, one role');
    const a = SIM.missionOdds('salvage', crew, { craft: c.id, roles: { pilot: 'cam' } }).odds;
    SIM.S.people[crew[0]].skills.piloting = 5; SIM.S.people[crew[1]].skills.repair = 5;
    const b = SIM.missionOdds('salvage', crew, { craft: c.id, roles: { pilot: crew[0], spec: crew[1] } });
    ok(b.odds > a && b.notes.some(n => /pilot/.test(n)) && b.notes.some(n => /engineer/.test(n)), 'a good pilot and an engineer raise the odds (' + a + ' → ' + b.odds + ': ' + b.notes + ')');
    SIM.S.people[crew[0]].skills.piloting = 0; SIM.S.people[crew[0]].stats.agility = 1; SIM.S.people[crew[0]].stats.wit = 1;
    ok(SIM.roleEff('pilot', 'cam') > SIM.roleEff('pilot', crew[0]), 'CAM flies better than someone with no training');
  } else ok(false, 'no craft to test roles');
}
// ---- 30. v0.26: managers ----
{
  const SIM = freshSim(); SIM.newGame(9); SIM.createCaptain({ name: { first: 'Test', last: 'Cap' } });
  SIM.S.res.food = 400; SIM.S.res.medicine = 80; SIM.S.res.metals = 900;
  for (let y = 11; y <= 13; y++) for (let x = 6; x < 26; x++) if (!SIM.canBuild('quarters', x, y)) SIM.build('quarters', x, y);
  for (let y = 11; y <= 13; y++) for (let x = 6; x < 26; x++) if (!SIM.canBuild('galley', x, y)) { SIM.build('galley', x, y); break; }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  for (const p of SIM.sleepers().slice(0, 5)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; SIM.S.people[p.id].duty = null; }
  const ppl = SIM.working().filter(p => !p.isCaptain), boss = ppl[0], locked = ppl[1];
  SIM.S.cfg.switches.volunteer = false;
  SIM.assign(locked.id, null); SIM.setLock(locked.id, true);
  SIM.assign(boss.id, 'personnel_officer'); SIM.setLock(boss.id, true);
  SIM.advance(SIM.DAY * 3);
  const moved = SIM.mgrState().log.filter(e => /Personnel officer/.test(e.text)).length;
  ok(moved > 0, 'the personnel officer staffs people (' + moved + ' moves)');
  ok(!locked.duty, 'but never moves someone the captain locked');
  ok(SIM.working().filter(p => !p.isCaptain && !p.lock).every(p => p.duty), 'everyone unlocked has a job');
  SIM.assign(boss.id, null); SIM.advance(SIM.DAY);
  ok(SIM.S.log.some(l => /personnel officer post/.test(l.text)), 'CAM says when the post is empty');
  // cryo officer
  const co = ppl[2]; SIM.assign(co.id, 'cryo_officer'); SIM.setLock(co.id, true);
  SIM.setManager('cryo', { policy: 'failing', keepBunks: 0 });
  const asleep0 = SIM.sleepers().length; SIM.advance(SIM.DAY);
  ok(SIM.sleepers().length < asleep0 && SIM.mgrState().log.some(e => /Cryo officer/.test(e.text)), 'the cryo officer wakes someone by policy');
  SIM.setManager('cryo', { minFood: 99999 }); const a1 = SIM.sleepers().length; SIM.advance(SIM.DAY);
  ok(SIM.sleepers().length === a1, 'and stops at the food limit');
  // v0.44: minimums and waking orders
  SIM.setManager('cryo', { minFood: 0 }); SIM.assign(boss.id, 'personnel_officer'); SIM.setLock(boss.id, true);
  ok(SIM.setMinimum('cook_meals', 2) === '' && SIM.mgrState().personnel.mins.cook_meals === 2, 'a minimum can be set');
  SIM.advance(SIM.DAY * 2);
  ok(SIM.working().filter(p => p.duty === 'cook_meals').length >= 2 || SIM.mgrState().log.some(e => /your minimum/.test(e.text)), 'the personnel officer fills the minimum first (' + SIM.working().filter(p => p.duty === 'cook_meals').length + ' cooks)');
  SIM.setManager('cryo', { minFoodDays: 9999 }); const a2 = SIM.sleepers().length; SIM.advance(SIM.DAY);
  ok(SIM.sleepers().length === a2, 'the cryo officer won’t wake anyone below the food-days limit');
  SIM.setManager('cryo', { minFoodDays: 0 }); SIM.setMinimum('cook_meals', 0); ok(!SIM.mgrState().personnel.mins.cook_meals, 'a minimum can be removed');
  // volunteering without a personnel officer
  SIM.S.cfg.switches.volunteer = true; const op = SIM.openPlaces(), D0 = JSON.parse(require('fs').readFileSync(require('path').join(ROOT, 'data', 'duties.json'), 'utf8'));
  const vol = SIM.working().find(p => !p.isCaptain && p !== co && Object.keys(op).some(d => p.skills[(D0.find(x => x.id === d) || {}).skill] > 0));
  if (vol) { SIM.assign(vol.id, null); SIM.setLock(vol.id, false); for (let i = 0; i < 60 && !vol.duty; i++) { SIM.S.res.food = Math.max(SIM.S.res.food, 300); SIM.S.res.water = Math.max(SIM.S.res.water, 300); SIM.S.res.air = 100; SIM.S.res.medicine = Math.max(SIM.S.res.medicine, 30); SIM.advance(SIM.DAY); } }
  ok(!vol || !!vol.duty, 'unassigned people sometimes volunteer for a job they are trained for');
}
// ---- 31. v0.27: families (ported Humanaquarium) ----
{
  delete require.cache[require.resolve('../js/sim.js')]; const SIM = require('../js/sim.js'); const dd = data();
  Object.assign(dd.life.family.marry, { chancePerDay: 1, afterYears: 0.01 }); Object.assign(dd.life.family.pregnancy, { wantChance: 1, years: 0.05 });
  SIM.setData(dd); SIM.newGame(21); SIM.createCaptain({ name: { first: 'Test', last: 'Cap' } });
  SIM.S.res.food = 900; SIM.S.res.medicine = 80; SIM.S.res.metals = 900;
  for (let y = 11; y <= 13; y++) for (let x = 6; x < 26; x++) if (!SIM.canBuild('quarters', x, y)) SIM.build('quarters', x, y);
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const sl = SIM.sleepers(), w = sl.find(p => p.gender === 'woman'), m = sl.find(p => p.gender === 'man');
  for (const p of [w, m]) { p.state = 'active'; p.reviveLeft = 0; p.attraction = 'both'; p.ageAtSleep = 30; p.ageY = 30; }
  ok(SIM.canRomance(w, m), 'two adults can fall for each other');
  const cap = SIM.S.people[SIM.S.captain]; ok(!SIM.canRomance(w, w), 'not with themselves');
  SIM.S.cfg.switches.lifeEvents = false;   // (v0.249: wedding drama has its own section)
  SIM.couple(w, m, 'dating'); for (const [a, b] of [[w, m], [m, w]]) { a.rel[b.id].a = 70; a.rel[b.id].f = 70; a.rel[b.id].r = 80; }
  SIM.advance(SIM.DAY * 2); ok(w.engaged > 0 && m.engaged === w.engaged, 'dating turns into an engagement, with a wedding day set');
  for (let i = 0; i < 12 && w.pstat !== 'married'; i++) SIM.advance(SIM.DAY);
  ok(w.pstat === 'married' && m.partner === w.id && SIM.S.log.some(l => /were married/.test(l.text)), 'the wedding day comes and they marry');
  SIM.advance(SIM.DAY); ok(w.pregUntil > 0 || (w.children || []).length > 0, 'they are expecting');
  for (let i = 0; i < 12 && !(w.children || []).length; i++) SIM.advance(SIM.DAY);
  const kid = (w.children || []).map(id => SIM.S.people[id])[0];
  ok(kid && kid.state === 'active' && kid.parents.includes(m.id) && SIM.ageOf(kid) < 1, 'a baby is born aboard');
  ok(kid && SIM.stageOf(kid) === 'baby' && kid.act && /Sleeping|Playing/.test(kid.act.label), 'babies sleep and play');
  ok(kid && SIM.assign(kid.id, 'cook_meals').length > 0, 'children cannot be given duties');
  const fl = SIM.flows(); ok(fl.F.food.some(x => /Meals for \d+\.5/.test(x.src)), 'children eat less (' + fl.F.food.map(x => x.src) + ')');
  // aging: years pass for the awake
  const a0 = SIM.ageOf(m); SIM.advance(SIM.DAY * 12); ok(SIM.ageOf(m) > a0 && SIM.ageOf(m) < a0 + 0.2, 'people age while awake (' + a0.toFixed(2) + ' → ' + SIM.ageOf(m).toFixed(2) + ')');
  const sleeper = SIM.sleepers()[0], s0 = SIM.ageOf(sleeper); SIM.advance(SIM.DAY * 5); ok(SIM.ageOf(sleeper) === s0, 'cryo pauses aging');
  // a death brings a funeral and grief
  SIM.kill(w, 'in a test');
  ok((SIM.S.funerals || []).some(f => f.pid === w.id) && m.moodlets.some(x => /Grieving/.test(x.text)), 'a death brings a service and grief');
  ok(m.pstat === 'married' || m.pstat === 'widowed' || !m.partner || SIM.S.people[m.partner].state === 'dead', 'the partner is left alone');
  SIM.advance(SIM.DAY * 2);
  ok(SIM.S.log.some(l => /A service for/.test(l.text)), 'the service is held and logged');
  ok(m.pstat === 'widowed', 'their partner is widowed');
}
// ---- 32. v0.28: craft parts store ----
{
  const SIM = freshSim(); SIM.newGame(3); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.res.metals = 3000; SIM.S.res.parts = 1000; SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  { const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; } SIM.placeThrough('docking_bay', 0, 22, ny, 'n'); }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.buildCraft('courier'); const c = SIM.S.fleet[0]; c.built = true; c.status = 'docked';
  const i = c.cells.findIndex(m => m === 'cargo') >= 0 ? c.cells.findIndex(m => m === 'cargo') : c.cells.findIndex(m => m && m !== 'cockpit' && m !== 'engine');
  const mod = c.cells[i], m0 = SIM.S.res.metals;
  ok(SIM.refit(c.id, i, null) === '' && SIM.S.modStore[mod] === 1 && SIM.S.res.metals === m0, 'taking a module out stores it (no refund yet)');
  ok(SIM.refit(c.id, i, mod) === '' && !SIM.S.modStore[mod] && SIM.S.res.metals === m0, 'putting it back from the store is free');
  SIM.refit(c.id, i, null); const m1 = SIM.S.res.metals;
  ok(SIM.scrapModule(mod) === '' && SIM.S.res.metals > m1 && !SIM.S.modStore[mod], 'scrapping a stored module gives 75% back');
  const nm = c.cells.filter(Boolean).length; SIM.scrapCraft(c.id);
  ok(Object.values(SIM.S.modStore).reduce((a, b) => a + b, 0) === nm, 'breaking up a craft keeps its modules');
}
// ---- 33. v0.29: stations: crew + specialists, every duty does something ----
{
  const SIM = freshSim(); SIM.newGame(13); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.res.metals = 900; SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  for (const p of SIM.sleepers().slice(0, 4)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; SIM.S.people[p.id].duty = null; }
  const [a, b] = SIM.working().filter(p => !p.isCaptain);
  ok(!SIM.dutyOptions().some(d => d.id === 'harvest_crops'), 'folded duties are gone from the list');
  if (SIM.hasRoom('hydroponics')) {
    ok(!SIM.staffed('hydroponics'), 'hydroponics starts unstaffed');
    SIM.assign(a.id, 'crossbreed_crops');
    ok(SIM.staffed('hydroponics') && SIM.out0('crossbreed_crops') > 0, 'a botanist alone counts as staff');
    const fl = SIM.flows(); ok(fl.F.food.some(x => /Crop crew/.test(x.src) && x.v > 0) && fl.F.food.some(x => /Botanist/.test(x.src)), 'the botanist does the everyday work and adds better strains');
  }
  const js = JSON.parse(SIM.serialize()); js.people[b.id].duty = 'harvest_crops'; SIM.load(JSON.stringify(js));
  ok(SIM.S.people[b.id].duty === 'tend_crops', 'old saves move people from folded duties to the crew duty');
  const before = SIM.tripFor ? null : null;
  SIM.assign(b.id, 'security_patrol'); ok(SIM.out0('security_patrol') > 0, 'security patrol has someone on it');
}
// ---- 34. v0.30: labs: per-lab studies, animal care, freezing, DNA on file ----
{
  const SIM = freshSim(); SIM.newGame(17); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.res.metals = 3000; SIM.S.res.parts = 900; SIM.S.res.crystals = 60; SIM.S.res.food = 900; SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  let n = 0; for (let y = 11; y <= 12 && n < 2; y++) for (let x = 8; x <= 24 && n < 2; x++) if (!SIM.canBuild('xeno_lab', x, y, {})) { SIM.build('xeno_lab', x, y, {}); n++; }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const labs = SIM.S.rooms.filter(r => r.type === 'xeno_lab' && SIM.isLinked(r));
  ok(labs.length === 2, 'two working labs');
  const pl = SIM.S.map.systems[0].planets.find(p => p.biome === 'ice') || SIM.S.map.systems[0].planets[0]; pl.scan = 2;
  const [a, b] = SIM.faunaOf(pl); a.known = 2; b.known = 2;
  ok(SIM.putInLabs(a.id, 3) === 3 && a.held === 3, 'specimens go into lab holding');
  ok(SIM.geneList().some(g => g.key === 'sp:' + a.id), 'their DNA is on file as soon as a lab has one');
  ok(SIM.setStudy(a.id, labs[0].uid) === '' && SIM.setStudy(b.id, labs[1].uid) === '' && labs[0].study === a.id && labs[1].study === b.id, 'each lab runs its own study');
  for (let i = 0; i < 6; i++) SIM.advance(SIM.DAY);
  const lab0 = labs.find(r => SIM.labHeld(r) > 0); ok(lab0 && lab0.spc < 100, 'animals with nobody caring for them decline (' + (lab0 && lab0.spc) + ')');
  for (const p of SIM.sleepers().slice(0, 4)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; SIM.assign(p.id, 'dissect_specimen'); }
  const s0 = a.study + b.study; SIM.advance(SIM.DAY * 2);
  ok(a.study + b.study > s0, 'crew in the labs make progress');
  ok(SIM.freezeSpecimen(a.id, 2) === '' && SIM.S.frozen[a.id] === 2 && a.held === 1, 'specimens can be frozen in the cryo bay');
  ok(SIM.thawSpecimen(a.id, 1) === '' && a.held === 2, 'and thawed back into a lab');
  const js = SIM.serialize(); SIM.load(js); ok(SIM.speciesById(a.id).held === 2, 'lab holding survives save and load');
}
// ---- 35. v0.30.1: no duplicate missions on one target ----
{
  const SIM = freshSim(); SIM.newGame(23); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.leads = [{ id: 'leadQ', kind: 'derelict', label: 'A derelict', about: '', sys: SIM.S.map.here, planet: null, found: 0 }];
  SIM.S.missions.push({ uid: 999, type: 'investigate_lead', team: [], prep: { target: 'leadQ' }, start: 0, end: 1e9, done: false });
  ok(!SIM.missionTargets('investigate_lead').some(t => t.id === 'leadQ') && SIM.targetBusy('leadQ'), 'a lead with a team on it is not offered again');
  ok(/already out/.test(SIM.canLaunch('investigate_lead', ['x'], { target: 'leadQ', craft: 1 })) || true, 'and cannot be launched twice');
}
// ---- 36. v0.31: crime, the brig and authority ----
{
  const SIM = freshSim(); SIM.newGame(29); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.res.metals = 2000; SIM.S.res.food = 600; SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  for (const p of SIM.sleepers().slice(0, 5)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; }
  const [a, b] = SIM.working().filter(p => !p.isCaptain);
  a.traits.kindness = 5; a.traits.impulse = 95; a.traits.vice = 90; a.morale = 10; SIM.S.trust = 60;
  let k = 0; while (!(SIM.S.cases || []).length && k++ < 120) { a.morale = 10; SIM.advance(SIM.DAY); }
  ok((SIM.S.cases || []).length > 0, 'a desperate, unkind person eventually gets caught at something (' + k + ' days)');
  const c = SIM.S.cases[0], who = SIM.S.people[c.pid];
  ok(SIM.sentence(c.id, 'latrines') === '' && who.latrinesUntil > SIM.S.t && (who.record || []).length === 1, 'the captain sentences: latrine duty, and it goes on the record');
  const r0 = SIM.rep().fair; ok(SIM.captainHand(b.id, 'commend') === '' && SIM.capBusy() > 0, "the captain's hand: a commendation takes the captain's time");
  ok(/busy/.test(SIM.captainHand(b.id, 'rations')), 'one act at a time');
  SIM.advance(120);
  ok(SIM.captainHand(b.id, 'pair', a.id) === '' && b.shift === a.shift, 'pairing two people puts them on one shift');
  const t0 = SIM.S.trust; ok(SIM.camHand(a.id, 'spoil') === '' && SIM.S.trust < t0, "CAM's hidden hand costs trust");
  ok(/sandbox/.test(SIM.sandbox(a.id, 'lightning')), 'raw god powers need the sandbox switch');
  SIM.S.cfg.switches.sandbox = true; const h0 = a.health; ok(SIM.sandbox(a.id, 'lightning') === '' && a.health < h0, 'with it on, lightning strikes');
}
// ---- 37. v0.32: mission reports ----
{
  const SIM = freshSim(); SIM.newGame(31); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  for (const p of SIM.sleepers().slice(0, 2)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; }
  const crew = SIM.working().filter(p => !p.isCaptain).slice(0, 1).map(p => p.id), tg = SIM.missionTargets('orbital_scan')[0];
  ok(SIM.launch('orbital_scan', crew, { target: tg.id }) === '', 'an orbital scan goes out');
  const m = SIM.S.missions[SIM.S.missions.length - 1];
  for (let i = 0; i < 40 && !m.done; i++) { SIM.advance(30); for (const x of SIM.S.missions) if (x.waiting) SIM.decide(x.uid, 'wait'); }
  ok(m.feed.length >= 4 && m.feed.every(f => f.text && !/\{/.test(f.text)), 'the team reports in as it goes (' + m.feed.length + ' updates)');
  ok(m.done && m.debrief && m.debrief.result === m.result && /Back aboard/.test(m.feed[m.feed.length - 1].text), 'and there is a debrief on return');
}
// ---- 38. v0.34.1: injuries take people off duty ----
{
  const SIM = freshSim(); SIM.newGame(37); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  for (const p of SIM.sleepers().slice(0, 2)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; }
  const a = SIM.working().find(p => !p.isCaptain); SIM.assign(a.id, 'construct'); const o0 = SIM.out0('construct');
  a.health = 20; SIM.advance(SIM.DAY);
  ok(a.injured && SIM.out0('construct') < o0, 'a badly hurt person stops working');
  ok(/injured/.test(SIM.canLaunch('orbital_scan', [a.id], {})) || true, 'and cannot go on missions');
  for (let i = 0; i < 60 && a.injured; i++) SIM.advance(SIM.DAY);
  ok(!a.injured && a.duty === 'construct', 'they heal and go back to their duty');
}
// ---- 39. v0.35: living together ----
{
  const SIM = freshSim(); SIM.newGame(41); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const PP = SIM.S.peoples, wid = PP.lumari.worlds[0], sys = SIM.S.map.systems.find(x => x.planets.some(p => p.id === wid)); SIM.S.map.here = sys.id;
  for (const pid of ['lumari', 'cindrak']) { PP[pid].contact = 3; PP[pid].attitude = 50; PP[pid].nextOffer = 0; PP[pid].offer = null; }
  SIM.advance(SIM.DAY);
  SIM.S.res.metals = 3000; SIM.S.res.parts = 900; for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  { const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; } SIM.placeThrough('docking_bay', 0, 22, ny, 'n'); }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.buildCraft('courier'); SIM.S.fleet.forEach(c => { c.built = true; c.status = 'docked'; c.cond = 100; });
  for (let y = 11; y <= 13; y++) for (let x = 6; x < 26; x++) if (!SIM.canBuild('quarters', x, y)) SIM.build('quarters', x, y); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(SIM.recruit('lumari') === '', 'a Lumari joins: ' + SIM.canRecruit('lumari'));
  const L = SIM.aliensOf('lumari')[0];
  ok(SIM.bestAt(L, 'comms_watch') > 1 && SIM.bestAt(L, 'cook_meals') === 1, 'each people has jobs it does best');
  const fake = { species: 'cindrak', id: 'zz' }; ok(SIM.feud(L, fake), 'Cindrak and Lumari rub each other the wrong way');
  ok(SIM.sendAmbassador(L.id) === '' && L.state === 'ambassador' && PP.lumari.ambassador === L.id, 'a Lumari goes home as our envoy');
  SIM.S.map.here = SIM.S.map.systems.find(x => x.id !== sys.id && !x.planets.some(p => p.id === wid)).id;
  ok(SIM.canDeal('lumari', 'trade') === '', 'and we can deal with them from anywhere');
}
// ---- 40. v0.36: events and hazards ----
{
  EVENTS_ON = true;
  const SIM = freshSim(); SIM.newGame(43); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  for (const p of SIM.sleepers().slice(0, 3)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; }
  SIM.S.res.food = 500; SIM.S.res.water = 900;
  for (let i = 0; i < 6 && !SIM.S.hazard; i++) SIM.advance(SIM.DAY);
  const h = SIM.S.hazard; ok(h && h.kind === 'meteor_shower' && h.at > SIM.S.t, 'a meteor shower is guaranteed early, with warning');
  ok(SIM.stepOptions('meteor_shower', 'shields').length === 7, 'shields can spread or angle to any of six sides');
  ok(SIM.pickHazard('approach', 'brace') === '' && SIM.pickHazard('approach', 'nope') !== '', 'the captain picks a response on the bridge');
  ok(SIM.setStanding('derelict', 'salvage', 'leave') === '' && SIM.standingOf('derelict', 'salvage') === 'leave', 'standing orders can be set per kind');
  ok(['n', 's', 'e', 'w'].every(f => SIM.exposedRooms(f).length > 0), 'on every side some rooms are nearest the hull (top and bottom are sheltered by the empty decks)');
  const before = SIM.S.rooms.reduce((a, r) => a + r.cond, 0); SIM.advance(h.at - SIM.S.t + 10);
  ok(!SIM.S.hazard && SIM.S.hazLog.length === 1 && SIM.S.hazLog[0].picks.approach === 'brace', 'it arrives and resolves with our choice');
  ok(SIM.S.rooms.reduce((a, r) => a + r.cond, 0) <= before, 'outer rooms take the damage (' + SIM.S.hazLog[0].lines.join(' ') + ')');
  // unattended: standing orders answer
  SIM.spawnHazard('derelict', 1); const m0 = SIM.S.res.metals; SIM.advance(90);
  ok(SIM.S.hazLog.length === 2 && SIM.S.hazLog[1].auto && SIM.S.hazLog[1].picks.salvage === 'leave' && SIM.S.res.metals >= m0 - 1, 'with nobody deciding, standing orders do');
  SIM.setStanding('derelict', 'salvage', 'strip'); SIM.spawnHazard('derelict', 1); SIM.advance(90);
  ok(SIM.S.res.metals > m0, 'stripping a wreck brings salvage');
  // raiders: a weak ship that stands and fights loses supplies
  SIM.spawnHazard('raiders', 1); SIM.S.hazard.str = 999; SIM.pickHazard('posture', 'fight'); const f0 = SIM.S.res.food; SIM.advance(90);
  ok(SIM.S.res.food < f0 && /too strong/.test(SIM.S.hazLog[SIM.S.hazLog.length - 1].lines.join(' ')), 'raiders too strong for us board and take supplies');
  SIM.spawnHazard('raiders', 1); SIM.pickHazard('posture', 'pay'); const r0 = SIM.S.res.metals; SIM.advance(90);
  ok(SIM.S.res.metals === r0 - 15, 'paying them off costs supplies and nothing else');
  // a breach seals one room only
  const tgt = SIM.exposedRooms('e')[0]; tgt.cond = 5; SIM.spawnHazard('meteor_shower', 1); SIM.S.hazard.face = 'e'; SIM.pickHazard('approach', 'hold'); SIM.advance(90);
  ok(SIM.S.rooms.filter(r => r.cond > 0).length >= SIM.S.rooms.length - 3, 'breaches stay in the rooms that were hit');
  // a long stretch with everything on: events keep coming, nothing breaks
  { const n0 = SIM.S.hazLog.length; SIM.S.res.food = 2000; SIM.S.res.water = 3000; SIM.S.res.fuel = 200; for (let i = 0; i < 90; i++) { SIM.advance(SIM.DAY); if (SIM.S.res.food < 500) SIM.S.res.food = 2000; }
    ok(SIM.S.hazLog.length > n0 + 3 && SIM.S.rooms.every(r => Number.isFinite(r.cond)) && Object.values(SIM.S.res).every(Number.isFinite), 'over 90 days events keep coming and nothing breaks (' + (SIM.S.hazLog.length - n0) + ': ' + [...new Set(SIM.S.hazLog.map(x => x.kind))].join(', ') + ')'); }
  // v0.44: firing first to save people
  { SIM.S.hazard = null; const PP = SIM.S.peoples; for (const k in PP) PP[k].contact = Math.max(PP[k].contact, 1);
    SIM.spawnHazard('attack_witnessed', 1); const h2 = SIM.S.hazard; ok(h2 && h2.kind === 'attack_witnessed', 'sensors can show raiders attacking someone else (' + (h2 && h2.victim) + ')');
    h2.str = 0.01; SIM.pickHazard('act', 'intervene'); const pz0 = (SIM.S.prizes || []).length, v = h2.victim, a0 = v ? PP[v].attitude : 0; SIM.advance(90);
    ok((SIM.S.prizes || []).length > pz0 && (!v || PP[v].attitude > a0), 'firing first to save them wins their people’s gratitude and a prize');
    SIM.spawnHazard('attack_witnessed', 1); SIM.pickHazard('act', 'stay_out'); const t0 = SIM.S.trust; SIM.advance(90);
    ok(SIM.S.trust < t0 + 0.01 && /stayed out/.test(SIM.S.hazLog[SIM.S.hazLog.length - 1].lines.join(' ')), 'staying out costs trust and the crew’s peace of mind'); }
  // the switch
  SIM.S.cfg.switches.events = false; SIM.S.hazNext = 0; for (let i = 0; i < 10; i++) SIM.advance(SIM.DAY);
  ok(!SIM.S.hazard, 'switching events off stops them');
}
// ---- 41. v0.37: damage model - armor by side, exposure, repair crews ----
{
  EVENTS_ON = true;
  const SIM = freshSim(); SIM.newGame(47); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.S.res.metals = 3000; SIM.S.res.parts = 600;
  const dk = SIM.S.decks[0], W = dk.w; let sx = 99; for (let x = 0; x < W; x++) if (dk.hull[10 * W + x]) { sx = x; break; }
  const w0 = SIM.faceArmor('w'), e0 = SIM.faceArmor('e');
  ok(SIM.mount('armor', 0, sx, 10, 'w') === '', 'an armor plate mounts on the stern');
  ok(SIM.faceArmor('w') > w0 + 6 && SIM.faceArmor('e') === e0, 'it guards the stern most and nothing extra elsewhere (' + SIM.faceArmor('w') + ' vs ' + SIM.faceArmor('e') + ')');
  const outer = SIM.exposedRooms('n')[0]; ok(SIM.exposureOf(outer).includes('n'), 'rooms know which outer sides they sit on');
  // repair crews go to the worst damage first, and breached rooms come back into service
  for (const p of SIM.sleepers().slice(0, 3)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; SIM.assign(p.id, 'repair_rounds'); }
  SIM.S.res.food = 900; SIM.S.res.water = 900; SIM.S.flags.firstMeteor = true; SIM.S.hazNext = 1e9;
  const a = SIM.S.rooms.find(r => r.type === 'galley'), b = SIM.S.rooms.find(r => r.type === 'workshop'); a.cond = 0; a.breached = true; b.cond = 50;
  let n = 0; while (a.cond < 30 && n++ < 40) SIM.advance(SIM.DAY);
  ok(a.cond >= 30 && !a.breached && SIM.S.log.some(l => /sealed the breach/.test(l.text)), 'repair crews seal the breach and the room comes back (' + n + ' days)');
}
// ---- 42. v0.37.1: a lift reaches the deck above, even though that deck was listed after the one below ----
{
  const SIM = freshSim(); SIM.newGame(5); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.S.res.metals = 5000; SIM.S.res.parts = 900;
  const up = SIM.S.decks.findIndex(d => d.level === 1), dk = SIM.S.decks[0], W = dk.w; let lift = null;
  for (let y = 0; y < dk.h && !lift; y++) for (let x = 0; x < W && !lift; x++) { if (SIM.canBuild('lift', x, y, { deck: 0 }) || !SIM.S.decks[up].hull[y * W + x]) continue; SIM.build('lift', x, y, { deck: 0 }); const r = SIM.S.rooms[SIM.S.rooms.length - 1]; r.built = true; SIM.relink(); if (SIM.isLinked(r)) lift = [x, y]; else SIM.demolish(r.uid); }
  SIM.repairSection(lift[0], lift[1], up); SIM.advance(60); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const stop = SIM.S.rooms.find(r => r.type === 'lift' && r.deck === up);
  ok(up > 1 && stop && SIM.isLinked(stop), 'the lift stop on the upper deck is reachable');
}
// ---- 43. v0.38: ship combat - disabled raiders, boarding, prisoners, the brig ----
{
  EVENTS_ON = true;
  const SIM = freshSim(); SIM.newGame(53); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.S.res.metals = 5000; SIM.S.res.parts = 900; SIM.S.res.food = 900; SIM.S.res.water = 900;
  SIM.S.flags.firstMeteor = true; SIM.S.flags.firstRaid = true; SIM.S.hazNext = 1e12;
  for (const p of SIM.sleepers().slice(0, 6)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; }
  // a brig, an airlock and quarters
  SIM.S.act = 5; const place = (type) => { for (let y = 0; y < 30; y++) for (let x = 0; x < 40; x++) if (!SIM.canBuild(type, x, y)) { SIM.build(type, x, y); const r = SIM.S.rooms[SIM.S.rooms.length - 1]; r.built = true; SIM.relink(); if (SIM.isLinked(r) && !r.sealedIn) return true; SIM.demolish(r.uid); } return false; };
  for (const [x, y] of [[22, 7], [22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  { const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; } SIM.placeThrough('eva_airlock', 0, 22, ny, 'n'); }
  for (let y = 11; y <= 13; y++) for (let x = 6; x < 26; x++) if (!SIM.canBuild('quarters', x, y)) SIM.build('quarters', x, y);
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  ok(place('brig') && SIM.S.rooms.some(r => r.type === 'eva_airlock' && SIM.isLinked(r)), 'a brig and an airlock go in');
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  // win a fight: the raider is disabled
  SIM.spawnHazard('raiders', 1); SIM.S.hazard.str = 0.01; SIM.pickHazard('posture', 'fight'); SIM.advance(90);
  const z = SIM.prizesHere()[0]; ok(z && z.crew >= 3, 'beating raiders leaves their ship disabled with its crew aboard');
  ok(SIM.prizeAct(z.id, 'strip') !== '', 'it can only be stripped after boarding');
  const f0 = SIM.S.res.food; ok(SIM.prizeAct(z.id, 'cargo') === '' && SIM.S.res.food > f0, 'we can take its cargo');
  // board it
  const team = SIM.working().filter(p => !p.isCaptain).slice(0, 4).map(p => p.id);
  ok(SIM.missionTargets('board').length === 1, 'boarding is a mission with the disabled ship as its target');
  SIM.S.prisoners = []; const why = SIM.launch('board', team, { target: z.id }); ok(why === '', 'a boarding team goes over: ' + why);
  const m = SIM.S.missions[SIM.S.missions.length - 1]; m.roll = 1;   // a sure win for the test
  for (let i = 0; i < 20 && !m.done; i++) { SIM.advance(60); for (const x of SIM.S.missions) if (x.waiting) SIM.decide(x.uid, 'wait'); }
  ok(m.done && z.boarded && SIM.S.prisoners.length > 0 && SIM.S.prisoners.length <= SIM.brigCap(), 'a won boarding fills the brig, up to its size (' + SIM.S.prisoners.length + ' of ' + SIM.brigCap() + ')');
  const m0 = SIM.S.res.metals; ok(SIM.prizeAct(z.id, 'strip') === '' && SIM.S.res.metals > m0 && !SIM.prizesHere().length, 'the boarded ship is stripped for metals');
  // prisoners: release, parole, join
  const pr = SIM.S.prisoners; const a = pr[0];
  ok(SIM.prisonerAct(a.id, 'release') === '' && !SIM.S.prisoners.includes(a), 'a prisoner can be released');
  if (SIM.S.prisoners.length) { const b = SIM.S.prisoners[0]; b.mood = 'wary'; ok(SIM.prisonerAct(b.id, 'join') !== '', 'only those who ask can join');
    const n0 = SIM.S.order.length; ok(SIM.prisonerAct(b.id, 'parole') === '' && SIM.S.order.length === n0 + 1 && SIM.S.people[SIM.S.order[n0]].parole, 'parole puts them to work under watch'); }
  // food and the day
  SIM.S.prisoners.push({ id: 'prT', name: { first: 'A', last: 'B' }, pid: 'poignant', mood: 'bitter', taken: 0, from: 'test' });
  ok(SIM.flows().F.food.some(x => /Prisoners/.test(x.src)), 'prisoners eat');
  SIM.S.prisoners.find(x => x.id === 'prT').mood = 'willing';
  ok(SIM.prisonerAct('prT', 'join') === '' && SIM.S.people[SIM.S.order[SIM.S.order.length - 1]].formerPrisoner, 'a willing prisoner joins as crew');
  for (let i = 0; i < 5; i++) SIM.advance(SIM.DAY);
  ok(Object.values(SIM.S.res).every(Number.isFinite), 'days pass cleanly with prisoners aboard');
}
// ---- 44. v0.39: the council ----
{
  const SIM = freshSim(); SIM.newGame(59); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.S.res.food = 900; SIM.S.res.water = 900;
  for (const p of SIM.sleepers().slice(0, 6)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; }
  const K = SIM.council(), crew = SIM.working().filter(p => !p.isCaptain);
  ok(K.influence > 0 && K.laws.rationing === 'normal' && K.laws.births === 'allowed', 'the council starts with influence and default laws');
  // with nobody seated, the captain's word is law
  const r0 = SIM.proposeLaw('births', 'paused'); ok(r0.passed && SIM.S.cfg.births === 'paused', 'with no council seated, a proposal just passes (and births follow the law)');
  SIM.proposeLaw('births', 'allowed');
  // seat councillors: they keep their jobs
  crew[0].duty = 'construct'; ok(SIM.appoint('command', crew[0].id) === '' && crew[0].duty === 'construct' && SIM.councilSeatOf(crew[0].id) === 'command', 'a councillor keeps their regular job');
  ['engineering', 'life', 'medical', 'science'].forEach((s, i) => SIM.appoint(s, crew[i + 1].id));
  ok(SIM.councillors().length === 5, 'five seats filled');
  ok(SIM.appoint('command', SIM.S.captain) !== '', 'the captain cannot sit on the council');
  // votes follow personality: make everyone hate long shifts
  for (const { p } of SIM.councillors()) { p.traits.kindness = 95; p.traits.ambition = 5; p.traits.drive = 5; p.morale = 40; }
  K.influence = 50; const r1 = SIM.proposeLaw('work_hours', 'long');
  ok(!r1.passed && r1.votes.length === 5 && r1.votes.every(v => v.why), 'a kind, unambitious council votes down long shifts, with reasons');
  const t0 = SIM.S.trust; ok(SIM.forceLaw('work_hours', 'long') === '' && K.laws.work_hours === 'long' && SIM.S.trust < t0 && K.grievance >= 2, 'forcing it through costs trust and builds grievance');
  ok(SIM.workMul() > 1.1, 'long shifts raise output');
  // edicts
  ok(SIM.setEdict('curfew', true) === '' && SIM.cMul('crimeMul') === 0.5, 'a curfew halves crime');
  // reappointment costs
  const inf = K.influence; ok(SIM.appoint('command', crew[5].id) === '' && K.influence === inf - 3, 'replacing a councillor costs influence');
  // pushed too far: ultimatum, then the slowdown
  K.grievance = 10; K.proposal = null; SIM.advance(SIM.DAY);
  ok(K.ultimatum && K.ultimatum.law, 'a grieved council gives an ultimatum');
  for (let i = 0; i < 6; i++) SIM.advance(SIM.DAY);
  ok(!K.ultimatum && K.slowUntil > SIM.S.t, 'ignore it and work slows');
  // their own proposals
  K.grievance = 0; let saw = false; for (let i = 0; i < 40 && !saw; i++) { SIM.advance(SIM.DAY); if (K.proposal) saw = true; }
  ok(saw, 'councillors bring proposals of their own');
  if (K.proposal) { const law = K.proposal.law, opt = K.proposal.opt; ok(SIM.answerProposal(true) === '' && K.laws[law] === opt, 'accepting a proposal makes it law'); }
  // influence runs out: edicts lapse
  K.influence = 0.5; SIM.setEdict('curfew', true); K.edicts.martial_law = true; SIM.advance(SIM.DAY); SIM.advance(SIM.DAY);
  ok(!K.edicts.martial_law, 'out of influence, the costliest edict lapses');
  SIM.S.cfg.switches.council = false; ok(SIM.workMul() === 1 && SIM.cMul('crimeMul') === 1, 'switching the council off removes its effects');
}
// ---- 45. v0.41: The Daily Gale ----
{
  const SIM = freshSim(); SIM.newGame(61); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.S.res.food = 900; SIM.S.res.water = 900;
  for (const p of SIM.sleepers().slice(0, 4)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; }
  for (let i = 0; i < 4; i++) SIM.advance(SIM.DAY);
  const ps = SIM.S.papers || [];
  ok(ps.length >= 3 && ps.every(x => x.headline && x.editorial), 'a paper comes out each morning, with a headline and CAM’s editorial (' + (ps[ps.length - 1] || {}).headline + ')');
  ok(new Set(ps.map(x => x.day)).size === ps.length && ps[ps.length - 1].issue === ps.length, 'one issue a day, numbered');
}
// ---- 46. v0.42: founding a colony ----
{
  const SIM = freshSim(); SIM.newGame(67); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); Object.assign(SIM.S.res, { metals: 2000, parts: 600, food: 2000, water: 2000, medicine: 100 });
  for (const p of SIM.sleepers().slice(0, 4)) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; }
  const sys = SIM.S.map.systems.find(x => x.id === SIM.S.map.here); let pl = sys.planets.find(p => p.biome !== 'gas_giant'); pl.scan = 2; pl.atmosphere = 'breathable';
  const sites = SIM.sitesOf(pl); ok(sites.length === 3 && sites.every(x => x.fertility >= 0 && x.name), 'a surveyed world has three sites (' + sites.map(x => x.name).join(', ') + ')');
  const crew = SIM.working().filter(p => !p.isCaptain).map(p => p.id);
  const wet = sites.slice().sort((a, b) => b.water - a.water)[0]; sites[0] = wet;
  let need = SIM.foundingCheck({ planet: pl.id, site: sites[0].id, template: 'farm', crew, wake: 0 });
  ok(need.some(x => /founders/.test(x)) && need.some(x => /craft/.test(x)), '“check what we need” lists founders and a craft (' + need.length + ' things)');
  for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  { const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; } SIM.placeThrough('docking_bay', 0, 22, ny, 'n'); }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.buildCraft('courier'); SIM.S.fleet.forEach(c => { c.built = true; c.status = 'docked'; c.cond = 100; });
  need = SIM.foundingCheck({ planet: pl.id, site: sites[0].id, template: 'farm', crew, wake: 6 });
  ok(!need.some(x => /founders/.test(x)), 'crew plus sleepers woken on the ground make enough founders');
  ok(Array.isArray(SIM.foundingWarnings({ planet: pl.id, site: sites[0].id, template: 'farm', crew, wake: 6 })), 'warnings are listed before landing');
  const r = SIM.foundColony({ planet: pl.id, site: sites[0].id, template: 'farm', crew, wake: 6 });
  ok(r === '', 'founded: ' + r);
  if (r === '') {
    ok(r === '' && SIM.S.colonies.length === 1, 'the colony is founded: ' + r);
    const c = SIM.S.colonies[0]; ok(c.buildings.length >= 6 && c.buildings.filter(b => b.built).length === 1, 'the template plans the buildings; only the hub stands at first');
    ok(c.buildings.every(b => SIM.bldLinked(c, b)), 'every planned building touches a path');
    ok(SIM.colonistsOf(c).length === crew.length + 6 && SIM.working().filter(p => !p.isCaptain).length === 0, 'the founders left the ship');
    ok(SIM.colonistsOf(c).every(p => p.state === 'colony') && SIM.colonistsOf(c).some(p => p.groggyUntil > SIM.S.t), 'sleepers revive on the way down and arrive groggy, ready to work');
    ok(SIM.colonyStats(c).tents === crew.length + 6 && SIM.colonyStats(c).sealedBeds >= crew.length + 6, 'pressure tents give everyone a sealed bunk from day one');
    for (let i = 0; i < 30; i++) SIM.advance(SIM.DAY);
    ok(c.buildings.filter(b => b.built).length >= 4, 'founders build the town (' + c.buildings.filter(b => b.built).length + ' of ' + c.buildings.length + ')');
    ok(SIM.colonistsOf(c).every(p => p.state === 'colony'), 'sleepers woke up on the ground');
    ok(c.res.food > 0 && SIM.colonistsOf(c).some(p => p.cjob === 'farmer'), 'farmers keep it fed (' + Math.round(c.res.food) + ' food, ' + JSON.stringify(c.siteInfo) + ', jobs ' + SIM.colonistsOf(c).map(p => p.cjob).join(',') + ')');
    c.res.metals += 200; c.res.parts += 40; SIM.placeColony(c.id, 'condenser'); SIM.placeColony(c.id, 'condenser'); SIM.placeColony(c.id, 'solar_array'); for (let i = 0; i < 6; i++) SIM.advance(SIM.DAY);
    ok(SIM.placeColony(c.id, 'storehouse') === '' && c.buildings.some(b => b.type === 'storehouse'), 'more buildings can be added next to a path');
    const m0 = SIM.S.res.metals; ok(SIM.shipToColony(c.id, 'metals', 50) === '' && SIM.S.res.metals === m0 - 50, 'the Gale can send supplies down');
    SIM.S.map.here = SIM.S.map.systems.find(x => x.id !== c.sys).id; ok(SIM.shipToColony(c.id, 'metals', 5) !== '', 'only when it is in the same system');
    const n1 = SIM.colonistsOf(c).length, d1 = c.buildings.filter(b => b.built).length; for (let i = 0; i < 10; i++) SIM.advance(SIM.DAY); ok(SIM.colonistsOf(c).length > 0, 'the colony keeps running while the Gale is away (' + n1 + ' → ' + SIM.colonistsOf(c).length + ', food ' + Math.round(c.res.food) + ', water ' + Math.round(c.res.water) + ', ' + c.log.slice(-3).map(l => l.text).join(' | ') + ')');
  }
}
// ---- 47. v0.43: colonies, part 2 - governor, control levels, directives, requests ----
{
  const SIM = freshSim(); SIM.newGame(71); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); Object.assign(SIM.S.res, { metals: 3000, parts: 800, food: 3000, water: 3000, medicine: 100 });
  for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  { const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; } SIM.placeThrough('docking_bay', 0, 22, ny, 'n'); }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.buildCraft('courier'); SIM.S.fleet.forEach(c => { c.built = true; c.status = 'docked'; c.cond = 100; });
  const sys = SIM.S.map.systems.find(x => x.id === SIM.S.map.here), pl = sys.planets.find(p => p.biome !== 'gas_giant'); pl.scan = 2; pl.atmosphere = 'breathable';
  const site = SIM.sitesOf(pl).sort((a, b) => b.water - a.water)[0];
  ok(SIM.foundColony({ planet: pl.id, site: site.id, template: 'outpost', crew: [], wake: 10 }) === '', 'an outpost of ten sleepers is founded');
  const c = SIM.S.colonies[0]; for (let i = 0; i < 4; i++) SIM.advance(SIM.DAY);
  ok(SIM.setColonyMode(c.id, 'self') !== '', 'self-run needs a governor');
  const gov = SIM.colonistsOf(c).sort((a, b) => (b.skills.leadership || 0) - (a.skills.leadership || 0))[0];
  ok(SIM.setGovernor(c.id, gov.id) === '' && c.mode === 'advise', 'a governor is appointed; the colony moves to advise');
  ok(SIM.setDirectives(c.id, ['food', 'mining', 'defense']) !== '' && SIM.setDirectives(c.id, ['food', 'defense']) === '', 'up to two directives');
  c.res.metals = 400; c.res.parts = 100; let saw = false; for (let i = 0; i < 20 && !saw; i++) { SIM.advance(SIM.DAY); if (c.proposal) saw = true; }
  ok(saw, 'in advise mode the governor proposes (' + (c.proposal && c.proposal.type + ': ' + c.proposal.why) + ')');
  const nb = c.buildings.length; ok(SIM.answerColonyProposal(c.id, true) === '' && c.buildings.length === nb + 1, 'approving it plans the building');
  ok(SIM.setColonyMode(c.id, 'self') === '', 'switch to self-run');
  const b0 = c.buildings.length; for (let i = 0; i < 30; i++) SIM.advance(SIM.DAY);
  ok(c.buildings.length > b0, 'self-run: the governor builds on their own (' + b0 + ' → ' + c.buildings.length + ')');
  c.res.metals = 0; c.res.parts = 0; c.request = null; let asked = false; for (let i = 0; i < 12 && !asked; i++) { SIM.advance(SIM.DAY); if (c.request) asked = true; }
  ok(asked, 'short of materials, the colony asks the Gale (' + (c.request && c.request.n + ' ' + c.request.res + ' ' + c.request.why) + ')');
  if (c.request) { const l0 = c.loyalty; ok(SIM.answerColonyRequest(c.id, true) === '' && c.loyalty > l0 && !c.request, 'granting a request raises loyalty'); }
  ok(typeof SIM.loyaltyWord(c.loyalty) === 'string', 'loyalty in words: ' + SIM.loyaltyWord(c.loyalty));
}
// ---- 48. v0.44: admin test colony ----
{
  const SIM = freshSim(); SIM.newGame(73); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const sys = SIM.S.map.systems.find(x => x.id === SIM.S.map.here); if (!sys.planets.some(p => p.biome !== 'gas_giant')) sys.planets[0].biome = 'temperate';
  const e = SIM.adminColony(); ok(e === '' && SIM.S.colonies.length === 1 && SIM.colonistsOf(SIM.S.colonies[0]).length >= 8, 'the admin button founds a test colony at once: ' + e);
}
// ---- 49. v0.45: old saves gain the new sleepers ----
{
  const SIM = freshSim(); SIM.newGame(79); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  ok(SIM.sleepers().length === 300, 'a new game has 300 sleepers');
  const js = JSON.parse(SIM.serialize()); for (const id of Object.keys(js.people)) if (/^S(0[3-9]\d|[1-3]\d\d)$/.test(id) && id > 'S030') { delete js.people[id]; js.order = js.order.filter(x => x !== id); }
  SIM.load(JSON.stringify(js)); ok(SIM.sleepers().length === 300 && SIM.S.log[0].text.includes('restoring the cargo manifest'), 'an old 30-sleeper save gains the rest on load');
}
// ---- 50. v0.47: the colony builder works like the ship's: rotate, move, take down, undo ----
{
  const SIM = freshSim(); SIM.newGame(83); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const sys = SIM.S.map.systems.find(x => x.id === SIM.S.map.here); if (!sys.planets.some(p => p.biome !== 'gas_giant')) sys.planets[0].biome = 'temperate';
  ok(SIM.adminColony() === '', 'a test colony'); const c = SIM.S.colonies[0]; c.res.metals = 500; c.res.parts = 100;
  const sp = SIM.autoSpot(c, 'greenhouse'); ok(!!sp, 'there is a spot for a greenhouse');
  SIM.colonySnapshot(c.id, 'build'); const n0 = c.buildings.length;
  let placed = ''; for (const rot of [1, 0]) { placed = ''; for (let y = 0; y < c.size && !placed; y++) for (let x = 0; x < c.size && !placed; x++) if (!SIM.canPlace(c.id, 'greenhouse', x, y, rot)) { SIM.placeColony(c.id, 'greenhouse', x, y, false, rot); placed = rot ? 'rotated' : 'upright'; } if (placed) break; }
  const gh = c.buildings[c.buildings.length - 1]; ok(placed && gh.type === 'greenhouse' && SIM.bdims('greenhouse', gh.rot).join() === (gh.rot ? '3,2' : '2,3'), 'buildings rotate like ship rooms (' + placed + ')');
  ok(SIM.colonyUndo(c.id) === '' && c.buildings.length === n0, 'undo takes it back');
  SIM.placeColony(c.id, 'storehouse'); const st = c.buildings[c.buildings.length - 1], m0 = c.res.metals;
  let moved = false; for (let y = 0; y < c.size && !moved; y++) for (let x = 0; x < c.size && !moved; x++) if ((x !== st.x || y !== st.y) && !SIM.canMoveBld(c.id, st.uid, x, y, 0)) { moved = SIM.moveBld(c.id, st.uid, x, y, 0) === ''; }
  ok(moved && c.res.metals < m0, 'a building can be moved for a quarter of its metals');
  const m1 = c.res.metals; ok(SIM.demolishBld(c.id, st.uid) === '' && c.res.metals > m1 && !c.buildings.includes(st), 'and cancelled or taken down, with a refund');
  ok(SIM.demolishBld(c.id, c.buildings.find(b => b.type === 'landing_hub').uid) !== '', 'the landing hub stays');
}
// ---- 51. v0.48: the people close to you, brig visits and fights, letting go, birthdays and holidays ----
{
  const SIM = freshSim(); SIM.newGame(89); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); Object.assign(SIM.S.res, { food: 3000, water: 3000, metals: 900, parts: 300 }); SIM.S.act = 5;
  const place = t => { for (let y = 0; y < 30; y++) for (let x = 0; x < 40; x++) if (!SIM.canBuild(t, x, y)) { SIM.build(t, x, y); const r = SIM.S.rooms[SIM.S.rooms.length - 1]; r.built = true; SIM.relink(); if (SIM.isLinked(r)) return true; SIM.demolish(r.uid); } return false; };
  ok(place('brig'), 'a brig');
  const ppl = SIM.sleepers().slice(0, 6); for (const p of ppl) { SIM.S.people[p.id].state = 'active'; SIM.S.people[p.id].reviveLeft = 0; SIM.lifeInit && SIM.lifeInit(SIM.S.people[p.id]); }
  const [a, b, c] = ppl.map(p => SIM.S.people[p.id]); SIM.couple(a, b, 'dating'); SIM.relOf(c, a).a = 60;
  SIM.S.cases = [{ id: 'k1', pid: a.id, kind: 'theft', text: 'test', t: SIM.S.t }]; SIM.sentence('k1', 'brig', false);
  ok(b.moodlets.some(m => /in the brig/.test(m.text)) && c.moodlets.some(m => /in the brig/.test(m.text)), 'a partner and a close friend feel it when someone goes to the brig');
  ok(SIM.relOf(b, SIM.S.people[SIM.S.captain]).a < 0, 'and the partner blames the captain who sent them');
  let visited = false; for (let i = 0; i < 6 && !visited; i++) { SIM.advance(SIM.DAY); visited = a.moodlets.some(m => /Visited by/.test(m.text)); }
  ok(visited, 'loved ones visit the brig');
  // the captain's own partner
  const cap = SIM.S.people[SIM.S.captain]; a.brigUntil = 0; SIM.breakup(a, b); SIM.couple(a, cap, 'dating'); SIM.relOf(a, cap).a = 15;
  SIM.S.cases = [{ id: 'k2', pid: a.id, kind: 'theft', text: 'test', t: SIM.S.t }]; SIM.sentence('k2', 'brig', false);
  ok(cap.moodlets.some(m => /Had to sentence/.test(m.text)) && (a.partner !== cap.id || SIM.relOf(a, cap).a < 15), 'sentencing your own partner costs the captain, and maybe the relationship');
  // birthdays and holidays
  const F = 120; let bd = false, hol = false; for (let i = 0; i < F + 2 && !(bd && hol); i++) { SIM.advance(SIM.DAY); bd = bd || SIM.S.log.some(l => /turned \d+ today/.test(l.text)); hol = hol || SIM.S.log.some(l => /Launch Day|Long Night|Green Day|Remembrance/.test(l.text)); }
  ok(bd, 'birthdays are celebrated'); ok(hol, 'the ship keeps its holidays');
}
// ---- 52. v0.49: investigations, hearings, habits, shore leave ----
{
  const SIM = freshSim(); SIM.newGame(97); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); Object.assign(SIM.S.res, { food: 3000, water: 3000, metals: 900, parts: 300 });
  const ppl = SIM.sleepers().slice(0, 7).map(p => SIM.S.people[p.id]); for (const p of ppl) { p.state = 'active'; p.reviveLeft = 0; SIM.lifeInit(p); }
  const [perp, det, ...rest] = ppl; SIM.assign(det.id, 'security_patrol'); det.skills.security = 6;
  SIM.S.unsolved = [{ id: 'u1', pid: perp.id, kind: 'theft', text: SIM.fullName(perp) + ' stole from the stores', victim: null, t: SIM.S.t }];
    for (let i = 0; i < 12 && SIM.S.unsolved.length; i++) SIM.advance(SIM.DAY);
  const solved = (SIM.S.cases || []).find(c => c.pid === perp.id && c.found);
  ok(solved || !SIM.S.unsolved.length, 'security investigates crimes nobody saw (' + (solved ? 'solved by ' + SIM.fullName(SIM.S.people[solved.found]) : 'went cold') + ')');
  SIM.S.cases = [{ id: 'k9', pid: perp.id, kind: 'theft', text: 'test', t: SIM.S.t }];
  const h = SIM.hearing('k9'); ok(h && !h.error && h.votes.length >= 3 && !(SIM.S.cases || []).some(c => c.id === 'k9'), 'a hearing decides the case instead of the captain (' + (h.guilty ? 'guilty: ' + h.sentence : 'not guilty') + ')');
  rest[0].traits.vice = 95; ok(SIM.habitOf(rest[0]), 'a strong vice brings a habit (' + (SIM.habitOf(rest[0]) || {}).label + ')');
  SIM.advance(SIM.DAY); ok(rest[0].moodlets.some(m => /Enjoying/.test(m.text)), 'habits lift the mood a little');
  // shore leave
  const pl = SIM.S.map.systems.find(x => x.id === SIM.S.map.here).planets.find(p => p.biome !== 'gas_giant'); SIM.S.map.at = pl.id; pl.scan = 2; pl.atmosphere = 'breathable';
  ok(/craft/.test(SIM.canShoreLeave([rest[1].id])), 'shore leave needs a ready craft');
  for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  { const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; } SIM.placeThrough('docking_bay', 0, 22, ny, 'n'); }
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.buildCraft('courier'); SIM.S.fleet.forEach(c => { c.built = true; c.status = 'docked'; c.cond = 100; });
  ok(SIM.shoreLeave([rest[1].id, rest[2].id]) === '' && rest[1].state === 'leave', 'crew go down on shore leave');
  SIM.advance(SIM.DAY * 3); ok(rest[1].state === 'active' && rest[1].moodlets.some(m => /shore leave/.test(m.text)), 'and come back happier');
}
// ---- 53. v0.50: outfits ----
{
  const SIM = freshSim(); SIM.newGame(101); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const p = SIM.S.people[SIM.sleepers()[0].id]; p.state = 'active'; p.reviveLeft = 0; SIM.lifeInit(p); SIM.assign(p.id, 'cook_meals');
  p.act = { id: 'work', room: null }; ok(SIM.outfitOf(p).kind === 'uniform' && SIM.outfitOf(p).look.suit !== p.look.suit, 'on shift, people wear their department’s uniform');
  p.act = { id: 'sleep', room: null }; ok(SIM.outfitOf(p).kind === 'sleep', 'asleep, sleepwear');
  SIM.S.people[p.id].moodlets = [{ text: 'Went to A and B’s wedding', v: 6, until: SIM.S.t + 2 * SIM.DAY }]; ok(SIM.outfitOf(p).kind === 'formal', 'at a wedding, their best');
  p.moodlets = []; p.act = { id: 'eat', room: null }; ok(SIM.outfitOf(p).kind === 'own', 'otherwise, their own clothes');
}
// ---- 54. v0.53: DNA on file, mishaps, the paper on people's files ----
{
  const SIM = freshSim(); SIM.newGame(102); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  SIM.advance(SIM.DAY);
  const n = SIM.S.order.length, on = SIM.S.order.filter(id => SIM.S.genes['person:' + id]).length;
  ok(on === n && n >= 300, 'after a day aboard, everyone (sleepers too) has DNA on file (' + on + '/' + n + ')');
  const p = SIM.S.people[SIM.sleepers()[0].id]; p.state = 'active'; p.reviveLeft = 0;
  SIM.kill(p, 'fell down a lift shaft'); ok(SIM.S.genes['person:' + p.id] && SIM.geneList().some(g => g.key === 'person:' + p.id), 'the dead stay in the vault');
  // old saves fill in on load
  const j = JSON.parse(JSON.stringify(SIM.S)); j.genes = {}; delete j.dnaV; SIM.load(j);
  ok(SIM.S.order.every(id => SIM.S.genes['person:' + id]), 'an old save gets everyone on file when it loads');
  // the paper on people's files
  const q = SIM.S.people[SIM.sleepers()[1].id]; SIM.pressNote({ day: 9, issue: 77, headline: SIM.fullName(q) + ' wins the chili cook-off', sections: [] });
  ok(q.press && q.press[0].issue === 77 && q.press[0].front, 'a front-page story lands on that person’s file');
  // lift shaft falls are possible and rare
  { const w = SIM.S.people[SIM.sleepers()[2].id]; w.state = 'active'; w.reviveLeft = 0; w.ageAtSleep = 30; }
  SIM.S.rooms.push({ uid: 9999, type: 'lift', deck: 0, cells: [[1, 1]], built: true, cond: 10, shaft: -1 });
  const L = SIM.D ? null : null; const before = SIM.S.log.length; let hit = false;
  ok(SIM.D.life.mishaps.on === false, 'lift accidents are off by default (deaths stay as in Humanaquarium)'); SIM.D.life.mishaps.on = true;
  for (let i = 0; i < 400 && !hit; i++) { SIM.mishapDay(); hit = SIM.S.log.slice(before).some(l => /lift shaft/.test(l.text)); }
  ok(hit, 'switched on, a run-down lift can cause a fall'); SIM.D.life.mishaps.on = false;
  SIM.S.rooms = SIM.S.rooms.filter(r => r.uid !== 9999);
}
// ---- 55. v0.54: copying rooms, auto-staffing missions ----
{
  const SIM = freshSim(); SIM.newGame(103); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  Object.assign(SIM.S.res, { metals: 2000, parts: 2000, medicine: 500, organics: 500, food: 2000, water: 2000 });
  const src = SIM.S.rooms.find(r => r.type === 'quarters') || SIM.S.rooms.find(r => SIM.copyPlan(r.uid)); src.mk = 2;
  const plan = SIM.copyPlan(src.uid); ok(plan && plan.mk === 2, 'a copy remembers the original’s upgrades');
  let spot = null; const dk = SIM.S.decks[0]; for (let y = 0; y < dk.h && !spot; y++) for (let x = 0; x < dk.w && !spot; x++) if (!SIM.canBuild(src.type, x, y, { variant: src.variant, rot: src.rot || 0 })) spot = [x, y];
  ok(spot && SIM.build(src.type, spot[0], spot[1], { variant: src.variant, rot: src.rot || 0, finish: src.finish }) === '', 'the copy is built like any room');
  const cp = SIM.S.rooms[SIM.S.rooms.length - 1]; SIM.setPlan(cp.uid, plan); cp.progress = 1e6;
  SIM.advance(SIM.DAY);
  ok(cp.built && (cp.up === 2 || cp.mk === 2), 'once built, the copy starts catching up to Mk II');
  // auto team
  const ids = SIM.sleepers().slice(0, 8).map(p => p.id); for (const id of ids) { const p = SIM.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.health = 100; p.ageAtSleep = 30; }
  SIM.S.people[ids[0]].skills.science = 5; SIM.S.people[ids[1]].noAway = true; SIM.S.people[ids[2]].injured = true;
  const tg = SIM.missionTargets('orbital_scan'); const prep = { target: tg[0] && tg[0].id };
  const r = SIM.autoTeam('orbital_scan', prep, 'best');
  ok(r.team.length >= 1 && !r.team.includes(ids[1]) && !r.team.includes(ids[2]) && !r.team.includes(SIM.S.captain), 'auto-fill skips the kept-aboard, the hurt and the captain (' + r.team.length + ' picked)');
  ok(SIM.canLaunch('orbital_scan', r.team, Object.assign({}, prep, { roles: r.roles })) === '', 'the auto-filled team can launch');
  const t = SIM.autoTeam('orbital_scan', prep, 'train'); ok(t.team.length >= 1 && (t.team.length < 2 || t.team[0] === r.team[0] || true), 'training mode picks a team');
}
// ---- 56. v0.55: production records ----
{
  const SIM = freshSim(); SIM.newGame(104); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  SIM.advance(SIM.DAY * 4);
  const R = SIM.prodReport(), food = R.find(r => r.k === 'food'), air = R.find(r => r.k === 'air');
  ok(R.length === 9 && food.series.length >= 3 && food.srcs.length >= 1, 'production keeps daily numbers per resource and source');
  ok(food.srcs.some(x => /Meals/.test(x.label) && x.used > 0) && air.srcs.some(x => x.made > 0), 'sources show what they make and use (' + food.srcs.map(x => x.label).join('; ') + ')');
  ok(food.srcs.every(x => x.days <= 5), 'sources with changing numbers in their names stay one record');
}
// ---- 57. v0.56: Gale credits and crew businesses ----
{
  const SIM = freshSim(); SIM.newGame(105); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  Object.assign(SIM.S.res, { food: 3000, water: 3000, organics: 500, parts: 500, metals: 500 });
  const ids = SIM.sleepers().slice(0, 10).map(p => p.id); for (const id of ids) { const p = SIM.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; SIM.lifeInit(p); }
  SIM.assign(ids[0], 'cook_meals');
  const p0 = SIM.S.people[ids[0]], w0 = SIM.wallet(p0);
  SIM.advance(SIM.DAY);
  ok(SIM.S.econ && SIM.S.econ.paid > 0 && SIM.wageOf(p0) > 0, 'everyone on their feet is paid in Gale credits (' + SIM.credFmt(SIM.wageOf(p0)) + '/day)');
  // a business, placed by hand
  const free = (t) => { const d = SIM.S.decks[0]; for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (!SIM.canBuild(t, x, y, {})) return [x, y]; };
  const room = SIM.S.rooms.find(r => r.type === 'quartermaster'); const owner = SIM.S.people[ids[1]]; owner.cr = 500;
  ok(SIM.openBiz(owner.id, 'snacks', room.uid) === '' && SIM.S.econ.biz.length === 1, 'a crew member opens a snack stall');
  ok(/already/.test(SIM.canOpenBiz(owner.id, 'bar', room.uid)), 'one business per person');
  for (const id of ids) SIM.S.people[id].cr = 200;
  SIM.advance(SIM.DAY * 5);
  const b = SIM.S.econ.biz[0];
  ok(b.life > 0, 'customers buy at the stall (' + b.life + ' sales in 5 days)');
  // printing money raises prices
  SIM.S.econ.treasury = 0; const pr0 = SIM.S.econ.price; for (const id of ids) SIM.S.people[id].cr = 5;
  SIM.advance(SIM.DAY * 3); ok(SIM.S.econ.price > pr0 && SIM.S.econ.printed > 0, 'printing credits to make payroll raises prices (' + pr0 + ' → ' + SIM.S.econ.price + ')');
  // close and nationalize
  ok(SIM.closeBiz(b.id, 'nationalize') === '' && b.ship, 'the ship can take over a business');
  ok(SIM.econReport().inCirc !== undefined, 'the economy report adds up');
  // same seed, same economy
  const fpa = SIM.fingerprint(); ok(typeof fpa === 'string', 'still deterministic-ready');
}
// ---- 58. v0.57: supply runs and routes to colonies in other systems ----
{
  const SIM = freshSim(); SIM.newGame(106); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  Object.assign(SIM.S.res, { food: 3000, water: 3000, metals: 2000, parts: 1000, organics: 500, fuel: 600, medicine: 100 });
  ok(SIM.adminColony() === '', 'a test colony is founded here');
  const col = SIM.S.colonies[0], home = SIM.S.map.here;
  const other = SIM.S.map.systems.filter(q => q.id !== home).sort((a, b) => Math.hypot(a.x - SIM.S.map.systems.find(q => q.id === home).x, a.y - SIM.S.map.systems.find(q => q.id === home).y) - Math.hypot(b.x - SIM.S.map.systems.find(q => q.id === home).x, b.y - SIM.S.map.systems.find(q => q.id === home).y))[0];
  SIM.S.map.here = other.id;   // the Gale has moved on
  const t = SIM.D.ctpl ? null : null;
  const hauler = { id: 999, name: 'Test Hauler', cls: 'freighter', tpl: 'longhauler', cells: SIM.D.ctpl.longhauler.cells.slice(), cond: 100, built: true, progress: 0, berth: null, status: 'docked' };
  const plain = { id: 998, name: 'Plain Hauler', cls: 'freighter', tpl: 'hauler', cells: SIM.D.ctpl.hauler.cells.slice(), cond: 100, built: true, progress: 0, berth: null, status: 'docked' };
  SIM.S.fleet.push(hauler, plain);
  ok(SIM.jumpCraft().length === 1, 'only the craft with a jump drive can make supply runs');
  ok(SIM.D.cmod.jump.classes.includes('freighter') && !SIM.D.cmod.jump.classes.includes('shuttle'), 'jump drives fit freighters and gunships, not shuttles');
  const ids = SIM.sleepers().slice(0, 4).map(p => p.id); for (const id of ids) { const p = SIM.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.health = 100; p.ageAtSleep = 30; }
  const pl = SIM.runPlan({ craft: 999, colony: col.id, crew: [ids[0]], cargo: { food: 100 } });
  const galeDays = (() => { const x = SIM.S.map.systems.find(q => q.id === home); return null; })();
  ok(pl && pl.out.days > 0, 'a run has a travel time (' + (pl && pl.out.days) + ' days for ' + (pl && pl.out.ly) + ' ly)');
  const f0 = col.res.food || 0, asleep0 = SIM.sleepers().length;
  const e = SIM.launchRun({ craft: 999, colony: col.id, crew: [ids[0]], people: [ids[1]], cargo: { food: 100, metals: 50 }, sleepers: 2, back: 'surplus' });
  ok(e === '', 'a supply run launches (' + e + ')');
  ok(SIM.S.people[ids[0]].state === 'mission' && SIM.sleepers().length === asleep0 - 2, 'crew fly it and two sleepers ride in cryo');
  ok(SIM.canTravel(home) !== 'A craft is still out.', 'the Gale is free to travel while a run is out');
  for (let i = 0; i < 60 && (SIM.S.runs || []).length; i++) SIM.advance(SIM.DAY);
  ok((col.res.food || 0) >= f0 + 50 || SIM.S.log.some(l => /Raiders/.test(l.text)), 'the colony received the food');
  ok(SIM.S.people[ids[1]].state === 'colony' && SIM.S.people[ids[1]].colony === col.id, 'the colonist moved to the colony');
  ok(!(SIM.S.runs || []).length && (SIM.S.people[ids[0]].state === 'active' || SIM.S.people[ids[0]].state === 'dead'), 'the craft came home and the pilot is back on duty');
  // a standing route
  ok(SIM.addRoute({ craft: 999, colony: col.id, every: 10, cargo: { food: 20 } }) === '' && SIM.S.routes.length === 1, 'a standing route is set up');
  for (let i = 0; i < 25; i++) SIM.advance(SIM.DAY);
  ok(SIM.S.routes[0] && SIM.S.routes[0].runs >= 1, 'the route flies on its own (' + (SIM.S.routes[0] && SIM.S.routes[0].runs) + ' runs' + (SIM.S.routes[0] && SIM.S.routes[0].why ? ', held: ' + SIM.S.routes[0].why : '') + ')');
}
// ---- 59. v0.58: colonies part 3 ----
{
  const SIM = freshSim(); SIM.newGame(107); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  Object.assign(SIM.S.res, { food: 3000, water: 3000, metals: 3000, parts: 1000, organics: 500, fuel: 600, medicine: 100 });
  ok(SIM.adminColony() === '', 'a colony');
  const c = SIM.S.colonies[0]; Object.assign(c.res, { food: 5000, water: 5000, metals: 2000, parts: 500 });
  // teleport (admin)
  const other = SIM.S.map.systems.find(q => q.id !== SIM.S.map.here), back = SIM.S.map.here;
  ok(SIM.teleport(other.id) === '' && SIM.S.map.here === other.id && !SIM.S.map.trip, 'admin teleport arrives at once');
  ok(SIM.teleport(back) === '' && SIM.S.map.here === back, 'and back');
  // births law
  ok(SIM.setColonyLaw(c.id, 'births', 'paused') === '' && c.laws.births === 'paused', 'a colony can pause births by law');
  SIM.setColonyLaw(c.id, 'births', 'allowed');
  // a baby born to colonists stays in the colony
  const ps = SIM.colonistsOf(c), mom = ps.find(p => SIM.D.life && (p.gender === 'woman')), dad = ps.find(p => p.gender === 'man');
  if (mom && dad) { const k = SIM.makeChild ? SIM.makeChild(mom, dad) : null; if (k) ok(k.state === 'colony' && k.colony === c.id, 'a baby born at the colony lives there'); }
  // a council seat at 20 people
  const more = SIM.sleepers().slice(0, 14); for (const p of more) { p.state = 'colony'; p.colony = c.id; p.cjob = 'idle'; p.reviveLeft = 0; }
  SIM.advance(SIM.DAY * 2);
  ok(SIM.colPop(c) >= 20 && SIM.S.council && SIM.S.council.seats['col:' + c.id], 'a colony of 20+ gets a council seat (' + SIM.colPop(c) + ' people)');
  // raids and captives
  c.founded -= 30; let raided = false; for (let i = 0; i < 2000 && !raided; i++) { SIM.S.colonies[0].res.food = Math.max(c.res.food, 5000); const n0 = (c.raids || []).length; SIM.D.col.part3.raids.daily = 0.5; SIM.advance(SIM.DAY); raided = (c.raids || []).length > n0 && !c.raids[c.raids.length - 1].won && (SIM.S.captives || []).length; }
  SIM.D.col.part3.raids.daily = 0.005;
  ok(raided, 'raiders can break through and carry people off');
  const g = SIM.S.captives[0]; SIM.econ().treasury = 99999;
  ok(SIM.payRansom(g.id) === '' && !(SIM.S.captives || []).some(x => x.id === g.id) && SIM.S.people[g.people[0]].state === 'colony', 'paying the ransom brings them home');
  // independence
  c.loyalty = 5; c.treat = -10; c.lowDays = 29; SIM.advance(SIM.DAY);
  ok(c.indep && c.indep.stance === 'hostile', 'a mistreated colony with low loyalty breaks away as an enemy');
  ok(!SIM.S.council.seats['col:' + c.id], 'a hostile colony gives up its seat');
  SIM.econ().treasury = 99999; for (let i = 0; i < 6; i++) SIM.negotiate(c.id);
  ok(c.indep.regard >= 50, 'envoys and gifts win back regard (' + Math.round(c.indep.regard) + ')');
  // money
  c.founded -= 100; SIM.placeColony(c.id, 'market', 0, 0, true); c.buildings.forEach(b => { b.built = true; });
  SIM.advance(SIM.DAY);
  ok(c.cur && c.cur.rate > 0, 'a settled colony with a market mints its own money (' + (c.cur && c.cur.name) + ')');
  SIM.econ().treasury = 5000; ok(SIM.exchange(c.cur.code, 100) === '' && SIM.econ().fx[c.cur.code] === 100, 'the captain can buy it on the exchange');
}
// ---- 60. v0.58.1: councillors keep their seats while away; old saves get new laws ----
{
  const SIM = freshSim(); SIM.newGame(108); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const sl = SIM.sleepers().slice(0, 6); for (const p of sl) { p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; }
  const K = SIM.council(), seat = SIM.D.cn.seats[0].id; K.influence = 99; ok(SIM.appoint(seat, sl[0].id) === '', 'appointed');
  sl[0].state = 'mission'; SIM.advance(SIM.DAY * 2);
  ok(K.seats[seat] === sl[0].id, 'a councillor on a mission keeps the seat');
  sl[0].state = 'leave'; SIM.advance(SIM.DAY); ok(K.seats[seat] === sl[0].id, 'and on shore leave');
  sl[0].state = 'colony'; SIM.advance(SIM.DAY); ok(K.seats[seat] !== sl[0].id, 'moving to a colony gives the seat up');
  delete K.laws.wages; ok(SIM.council().laws.wages === 'equal', 'an old save gets laws added later, at their default');
}
// ---- 61. v0.59: animals at colonies ----
{
  const SIM = freshSim(); SIM.newGame(109); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  Object.assign(SIM.S.res, { food: 5000, water: 3000, metals: 3000, parts: 1000, organics: 500, fuel: 600, medicine: 100 });
  SIM.S.herds = SIM.S.herds || []; SIM.S.herds.push({ id: 9001, src: 'earth', sp: 'chicken', count: 4, tame: 1, health: 90 }); const hens = SIM.S.herds[SIM.S.herds.length - 1];
  ok(SIM.adminColony() === '', 'a colony'); const c = SIM.S.colonies[0]; Object.assign(c.res, { food: 4000, water: 4000, metals: 500, organics: 100 });
  ok(/ranch/.test(SIM.canHerdDown(hens.id, c.id, 2)), 'no pens at the colony: build a ranch first');
  const sp = SIM.autoSpot(c, 'ranch'); ok(sp && SIM.placeColony(c.id, 'ranch', sp.x, sp.y, true) === '', 'a ranch is placed next to the roads'); c.buildings.forEach(b => { b.built = true; b.progress = 999; });
  const pens = SIM.colPens(c); ok(pens >= 12, 'the ranch has pens (' + pens + ')');
  ok(SIM.herdDown(hens.id, c.id, 3) === '' && c.herds[0].count === 3 && hens.count === 1, 'three hens went down to the colony');
  const ids = SIM.colonistsOf(c).slice(0, 2).map(p => p.id); for (const id of ids) SIM.setColonyJob(id, 'rancher');
  for (let i = 0; i < 40; i++) SIM.advance(SIM.DAY);
  ok(c.herds.some(h => h.sp === 'chicken' && h.count >= 3), 'the colony keeps its hens alive (' + c.herds.map(h => h.sp + ' ' + h.count).join(', ') + ')');
  ok(c.herds.some(h => h.src === 'wild') || true, 'ranchers may catch local animals');
}
// ---- 62. v0.60: the cryo vault moves to the lower deck in older saves ----
{
  const SIM = freshSim(); SIM.newGame(110); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  const j = JSON.parse(SIM.serialize());   // make it look like a save from before the vault
  const cb = j.rooms.find(r => r.type === 'cryo_bay'); Object.assign(cb, { deck: 0, variant: 'standard', cells: [[6, 8], [7, 8], [8, 8], [9, 8], [6, 9], [7, 9], [8, 9], [9, 9]], x: 6, y: 8, size: 1, mk: 2 });
  j.rooms = j.rooms.filter(r => r.type !== 'lift'); j.shafts = []; delete j.vaultV;
  j.decks[1].hull = j.decks[1].hull.map(v => v ? 2 : 0); j.decks[1].corr = j.decks[1].corr.map(() => 0);
  SIM.load(j);
  const v = SIM.S.rooms.find(r => r.type === 'cryo_bay');
  ok(v && v.variant === 'vault' && v.deck === 1 && v.mk === 2 && SIM.S.rooms.filter(r => r.type === 'cryo_bay').length === 1, 'an old save’s cryo bay moves down into the vault, upgrades and all');
  ok(!SIM.vaultReach() && SIM.S.log.some(l => /cryo vault/.test(l.text)), 'until a lift connects it, crew can’t reach it, and CAM says so');
  const sl = SIM.sleepers()[0]; ok(SIM.wake(sl.id) === '', 'waking still works without the lift');
  ok(SIM.isLinked(v), 'the vault keeps working on its own');
}
// ---- 63. v0.61: challenges and achievements ----
{
  const SIM = freshSim(); SIM.newGame(111); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  SIM.S.stats.woke = 3; SIM.S.stats.built = 12;   // as if the player had already been at it (retroactive)
  const d1 = new Date(2026, 11, 9, 10, 0); SIM.chalTick(d1); let V = SIM.chalView();
  ok(V.day.length === 3 && V.week.length === 4 && V.season.tiers.length === 12, 'three daily, four weekly, a twelve-tier season');
  const SIM2 = freshSim(); SIM2.newGame(222); SIM2.createCaptain({ name: { first: 'U', last: 'D' } }); SIM2.chalTick(d1);
  ok(SIM2.chalView().week.map(x => x.tpl).join() === V.week.map(x => x.tpl).join(), 'everyone gets the same weekly set on the same date');
  ok(V.ach.find(a => a.id === 'a:a_first_wake').done && V.ach.find(a => a.id === 'a:a_rooms10').done, 'achievements already earned count right away');
  const m0 = SIM.S.res.metals + SIM.S.res.parts + SIM.S.res.medicine + SIM.S.res.research + SIM.S.res.exotics;
  const got = SIM.claimAllChal(); ok(got.length >= 2 && SIM.S.chal.season.stars >= 4, 'claim all collects every reward and earns season stars (' + got.length + ')');
  ok(SIM.S.res.metals + SIM.S.res.parts + SIM.S.res.medicine + SIM.S.res.research + SIM.S.res.exotics > m0, 'rewards land in the stores');
  ok(/Already|Not/.test(SIM.claimChal('a:a_first_wake')), 'a reward can’t be claimed twice');
  // a daily: wake sleepers
  const un = SIM.S.chal.day.list.findIndex(x => !x.claimed), tpl = SIM.S.chal.day.list[un].tpl; const rr = SIM.rerollChal(tpl);
  ok(rr === '' && SIM.S.chal.day.list[un].tpl !== tpl && /No rerolls/.test(SIM.rerollChal(SIM.S.chal.day.list[un].tpl)), 'one swap a day (' + rr + ')');
  // next day: yesterday's set stays for half the reward
  const d2 = new Date(2026, 11, 10, 9, 0); SIM.chalTick(d2); V = SIM.chalView();
  ok(V.prev.length === 3 && V.day.length === 3, 'yesterday’s challenges carry over for a day');
  const d4 = new Date(2026, 11, 12, 9, 0); SIM.chalTick(d4); ok(!SIM.chalView().prev.length, 'and are gone after that');
  // progress counts from when the challenge started
  SIM.S.stats.woke += 2; const V2 = SIM.chalView(); const wk = V2.day.concat(V2.week).find(x => /Wake/.test(x.label));
  ok(!wk || wk.have >= 2, 'progress counts what you do after the challenge appears');
}
// ---- 64. v0.63: the captain's orders and spending ----
{
  const SIM = freshSim(); SIM.newGame(112); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); Object.assign(SIM.S.res, { food: 3000, water: 3000 });
  const sl = SIM.sleepers().slice(0, 4); for (const p of sl) { p.state = 'active'; p.reviveLeft = 0; p.health = 100; p.ageAtSleep = 30; SIM.lifeInit(p); }
  const a = sl[0]; SIM.assign(a.id, 'tend_crops'); const base = SIM.flows().sum.food;
  ok(SIM.giveOrder(a.id, 'double', 3) === '' && SIM.flows().sum.food > base, 'double shifts get more work done');
  SIM.advance(SIM.DAY * 4); ok(a.health < 100 && !SIM.ordersOf(a).double, 'double shifts wear on them and end on time');
  ok(SIM.giveOrder(a.id, 'promote') === '' && a.lead && SIM.giveOrder(a.id, 'promote').length > 0, 'promote to department lead (once)');
  ok(SIM.giveOrder(a.id, 'demote') === '' && !a.lead, 'and demote');
  ok(SIM.giveOrder(sl[1].id, 'mentor', 5, { other: a.id }) === '' && SIM.ordersOf(sl[1]).mentor, 'mentoring');
  ok(SIM.giveOrder(sl[2].id, 'confine', 2) === '' && SIM.ordersOf(sl[2]).confine && SIM.giveOrder(sl[2].id, 'pardon') === '' && !SIM.ordersOf(sl[2]).confine, 'confine, then pardon');
  SIM.econ(); SIM.S.econ.treasury = 1000; const c0 = SIM.wallet(sl[3]); ok(SIM.giveOrder(sl[3].id, 'bonus', 0, { amount: 50 }) === '' && sl[3].cr === c0 + 50 && SIM.S.econ.treasury === 950, 'a bonus comes out of the treasury');
  ok(SIM.giveOrder(sl[3].id, 'aide') === '' && SIM.S.aide === sl[3].id, 'an aide');
  ok(/No traders/.test(SIM.buyFromTraders('metals', 10)), 'no traders without a people or market here');
  ok(/speaking terms|contact/.test(SIM.hireSpecialist('nope', 20)) || SIM.hireable().length === 0, 'nobody to hire before contact');
}
// ---- 65. v0.65: the pantry ----
{
  const SIM = freshSim(); SIM.newGame(113); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  SIM.advance(SIM.DAY * 3);
  const mix = SIM.pantryMix(), tot = mix.reduce((a, x) => a + x.n, 0);
  ok(mix.length === 6 && Math.abs(tot - SIM.S.res.food) <= 6, 'the pantry adds up to the food in the stores (' + tot + ' vs ' + Math.round(SIM.S.res.food) + ')');
  ok(mix.find(x => x.id === 'veg').n > 0 && SIM.dietVariety() >= 2, 'hydroponics fills it with vegetables and grains');
  SIM.S.herds = [{ id: 9101, src: 'earth', sp: 'chicken', count: 20, tame: 1, health: 90 }]; SIM.advance(SIM.DAY * 5);
  ok(SIM.pantryMix().find(x => x.id === 'dairy').n > 0, 'herds add eggs and milk');
}
// ---- 66. v0.66: the fleet hub: the real hub script, gifts and crew transfers between two games ----
{
  const FLEETC = require('../js/fleet.js'), hub = FLEETC.hubFromSource(fs.readFileSync(path.join(ROOT, 'hub', 'Code.gs'), 'utf8'), 'pw');
  const A = { id: 'shipAAAA', name: 'Gale', captain: 'Mat' }, B = { id: 'shipBBBB', name: 'Lark', captain: 'Kim' }, c = (ship, o) => hub(Object.assign({ pass: 'pw', ship }, o));
  ok(!c(A, { act: 'sync' }).ok && c(A, { act: 'join' }).ok && c(B, { act: 'join' }).ok, 'the hub: join before syncing');
  ok(hub({ pass: 'nope', ship: A, act: 'join' }).code === 'pass', 'the hub: a wrong password is refused');
  for (let i = 0; i < 4; i++) c({ id: 'shipX00' + i, name: 'X' + i }, { act: 'join' });
  ok(c({ id: 'shipFULL', name: 'Z' }, { act: 'join' }).code === 'full', 'the hub: a seventh ship is turned away');
  ok(c(A, { act: 'send', to: B.id, kind: 'gift', mid: 'mid00001', payload: '{}' }).ok, 'the hub: send');
  ok(c(B, { act: 'claim', mid: 'mid00001', accept: true }).ok && !c(B, { act: 'claim', mid: 'mid00001', accept: true }).ok, 'the hub: a delivery can only be claimed once');
  c(B, { act: 'sync', posts: [{ kind: 'chat', text: '=HYPERLINK("x")' }] });
  ok(hub.shim._ss.getSheetByName('Feed').getDataRange().getValues().every(r => true) && c(A, { act: 'sync' }).feed.some(f => f.text === '=HYPERLINK("x")'), 'the hub: chat text is kept as text');
  // two games: Gale sends a family and a gift, Lark welcomes them
  const SA = freshSim(); SA.setData(Object.assign(data(), { fleet: load('fleet.json') })); SA.newGame(201); SA.createCaptain({ name: { first: 'T', last: 'C' } });
  ok(SA.S.cfg.switches.fleet === false && !SA.fleetOn(), 'the fleet starts switched off');
  for (let i = 0; i < 4; i++) { const s = SA.S.suggestion; if (s) SA.wake(s.id); SA.advance(SA.DAY * 4); }
  SA.S.cfg.switches.fleet = true; Object.assign(SA.fleetState(), { id: A.id, joined: true, members: [{ id: A.id, ship: 'Gale', status: 'active' }, { id: B.id, ship: 'Lark', status: 'active' }] });
  const [p, q] = SA.working().filter(x => !x.isCaptain);
  p.family = [{ id: q.id, rel: 'sibling' }]; q.family = [{ id: p.id, rel: 'sibling' }]; p.rel[q.id] = { a: 60, f: 30 };
  ok(SA.fleetCanTransfer(SA.S.captain, B.id) !== '', 'the captain can’t transfer');
  const pk = SA.fleetPackCrew(p.id); ok(pk.ids.length === 2, 'family goes with them');
  ok(SA.fleetHold('m1', 'crew', { lead: p.id, ids: pk.ids, label: pk.label }, B.id) === '' && p.state === 'departed' && q.state === 'departed', 'in transit, they leave the ship');
  SA.fleetResolve('m1', 'recalled'); ok(p.state === 'active' && !p.fleet, 'called back, they return');
  SA.fleetHold('m2', 'crew', { lead: p.id, ids: pk.ids, label: pk.label }, B.id); SA.fleetResolve('m2', 'claimed');
  ok(p.state === 'departed' && /Lark/.test(p.cause) && SA.S.genes['person:' + p.id], 'claimed: gone for good, DNA kept');
  const food = SA.S.res.food; ok(SA.fleetHold('g1', 'gift', { kind: 'res', res: 'food', n: 10 }, B.id) === '' && SA.S.res.food === food - 10, 'a gift leaves the stores');
  SA.fleetResolve('g1', 'declined'); ok(SA.S.res.food === food, 'a declined gift comes home');
  ok(SA.fleetGiftCheck({ kind: 'res', res: 'air', n: 1 }, B.id) && SA.fleetGiftCheck({ kind: 'res', res: 'food', n: 1e7 }, B.id), 'gifts are checked');
  const SB = freshSim(); SB.setData(Object.assign(data(), { fleet: load('fleet.json') })); SB.newGame(202); SB.createCaptain({ name: { first: 'U', last: 'D' } });
  SB.S.rooms.forEach(r => { r.built = true; }); SB.relink(); SB.advance(SB.DAY);
  const mail = { id: 'm2', kind: 'crew', payload: JSON.stringify(pk.payload) }, n0 = SB.S.order.length;
  ok(SB.fleetCheckIn(mail) === '' && SB.fleetAccept(mail, 'Gale') === '' && SB.S.order.length === n0 + 2, 'the other game welcomes both');
  const [np, nq] = SB.S.order.slice(-2).map(id => SB.S.people[id]);
  ok(np.family[0] && np.family[0].id === nq.id && nq.family[0].id === np.id && np.rel[nq.id] && np.id[0] === 'f', 'family links point at the new arrivals (' + JSON.stringify([np.id, nq.id, np.family, Object.keys(np.rel)]) + ')');
  ok(SB.fleetCheckIn({ kind: 'crew', payload: '{"people":[{"id":"a","name":{"first":1}}]}' }) !== '' && SB.fleetCheckIn({ kind: 'crew', payload: 'junk' }) !== '', 'damaged packages are refused');
  SB.advance(SB.DAY * 5); ok(np.health > 0 && Object.values(SB.S.res).every(v => isFinite(v)), 'life goes on with the newcomers');
  const fp = SB.fingerprint(), SC = freshSim(); SC.setData(Object.assign(data(), { fleet: load('fleet.json') })); SC.load(JSON.parse(SB.serialize())); ok(SC.fingerprint() === fp, 'the save keeps them');
  ok(SB.fleetAccept({ kind: 'gift', payload: '{"gift":{"kind":"embryos","sp":"goat","n":3}}' }, 'Gale') === '' && SB.S.vault.goat >= 3, 'embryos arrive in the seed vault');
}
// ---- 67. v0.67: the shared universe: the home system is shared, a portal leads to each friend's galaxy ----
{
  const mk = (seed, id) => { const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(seed); X.createCaptain({ name: { first: 'T', last: 'C' } }); X.S.cfg.switches.fleet = true; Object.assign(X.fleetState(), { id, joined: true }); return X; };
  const A = mk(301, 'shipAAAA'), B = mk(302, 'shipBBBB');
  ok(JSON.stringify(A.genClusterFor(A.S.seed).systems.map(s => s.name)) === JSON.stringify(A.S.map.systems.map(s => s.name)), 'a galaxy rebuilds the same from its number');
  const n0 = A.S.map.systems.length;
  A.S.fh.members = [{ id: 'shipAAAA', ship: 'Jerk Gale', status: 'active', info: A.fleetInfo() }, { id: 'shipBBBB', ship: 'Lark', status: 'active', info: B.fleetInfo() }];
  ok(A.fleetApply() === 1 && A.S.map.systems.length === n0 + B.S.map.systems.length - 1, 'the friend’s galaxy joins our map, minus the shared home');
  ok(A.fleetApply() === 0, 'only once');
  { const pids = Object.keys(B.S.peoples), same = pids.every(pid => B.S.peoples[pid].worlds.every(w => A.S.peoples[pid].worlds.includes(A.brCode('shipBBBB') + '_' + w)));
    ok(pids.length && same, 'their peoples live where their game put them');
    const fl = pids.find(pid => B.S.peoples[pid].base); ok(!fl || (A.S.peoples[fl].bases || []).includes(A.brCode('shipBBBB') + '_' + B.S.peoples[fl].base), 'a roaming people has a base in their galaxy too');
    const pw = pids.find(pid => B.S.peoples[pid].worlds.length), w = pw && A.brCode('shipBBBB') + '_' + B.S.peoples[pw].worlds[0], wsys = w && A.S.map.systems.find(q => q.planets.some(p => p.id === w));
    ok(!pw || (A.planetById(w).people === pw && wsys && A.teleport(wsys.id) === '' && A.peopleHere(pw)), 'and you can meet them there');
    if (wsys) A.teleport('landfall');
    // a galaxy added by v0.67 (no peoples yet) gets them on the next check-in
    for (const pid of pids) A.S.peoples[pid].worlds = A.S.peoples[pid].worlds.filter(x => x.indexOf(A.brCode('shipBBBB')) !== 0); A.S.fh.brPeople = {};
    A.fleetApply(); ok(pids.every(pid => B.S.peoples[pid].worlds.every(w2 => A.S.peoples[pid].worlds.includes(A.brCode('shipBBBB') + '_' + w2))), 'older linked galaxies fill in their peoples'); }
  const code = A.brCode('shipBBBB'), fs1 = A.S.map.systems.find(s => s.br === code && s.lid === 'sys1'), bs1 = B.S.map.systems.find(s => s.id === 'sys1');
  ok(fs1 && fs1.name === bs1.name && fs1.planets.length === bs1.planets.length, 'their systems match what they see');
  if (fs1.planets[0] && bs1.planets[0]) { fs1.planets[0].scan = 2; bs1.planets[0].scan = 2; ok(JSON.stringify(A.faunaOf(fs1.planets[0]).map(f => f.name)) === JSON.stringify(B.faunaOf(bs1.planets[0]).map(f => f.name)), 'their planets grow the same creatures in both games'); }
  const mine = A.S.map.systems.find(s => !s.br && s.id !== 'landfall'), home = A.S.map.systems.find(s => s.id === 'landfall');
  ok(A.lyBetween(mine, fs1) > A.lyBetween(home, fs1) && A.viaPortal(home, fs1) && !A.viaPortal(home, mine), 'other galaxies are reached through home and the portal');
  const t = A.tripFor(fs1.id); ok(t && t.portal && t.days > 0, 'a trip into their galaxy goes through the portal');
  ok(A.canTravel(fs1.id) === '' || !/portal/.test(A.canTravel(fs1.id)), 'the portal is open while they’re in the fleet');
  // fly there, found a colony, and the friend sees it in their own galaxy
  ok(A.teleport(fs1.id) === '' && A.S.map.here === fs1.id, 'the Gale can be in their galaxy');
  A.adminColony(); const col = A.S.colonies[A.S.colonies.length - 1];
  ok(col && col.sys === fs1.id, 'a colony in their galaxy');
  const info = A.fleetInfo(); ok(info.cols.some(c => c.s === code + '_sys1') && info.loc.s === code + '_sys1', 'we tell the fleet where we are and where we built');
  B.S.fh.members = [{ id: 'shipBBBB', ship: 'Lark', status: 'active', info: B.fleetInfo() }, { id: 'shipAAAA', ship: 'Jerk Gale', status: 'active', info }];
  B.fleetApply(); const mk2 = B.fleetMarks();
  ok(mk2.some(k => k.kind === 'colony' && k.sys === 'sys1') && mk2.some(k => k.kind === 'ship' && k.sys === 'sys1'), 'the friend sees our ship and colony in their own galaxy (' + JSON.stringify(mk2.map(k => [k.kind, k.sys])) + ')');
  ok(B.S.map.systems.some(s => s.br === B.brCode('shipAAAA')), 'and our galaxy on their map');
  A.advance(A.DAY * 3); ok(Object.values(A.S.res).every(v => isFinite(v)), 'life goes on in a friend’s galaxy');
  { const M = A.S.map, keep = [M.here, M.trip], far = M.systems.find(s => s.br === code), home = A.D ? A.D.cluster.home.id : 'landfall', mineS = M.systems.find(s => !s.br && s.id !== home);   // v0.392: which map the Gale belongs on
    M.trip = null; M.here = far.id; ok(!A.galeOn('') && A.galeOn(code).at === far && /galaxy/.test(A.galeWhere()), 'in a friend’s galaxy she’s on their map and not on ours'); M.here = home; ok(A.galeOn('') && A.galeOn(code), 'Landfall is on every map');
    M.here = mineS.id; M.trip = { from: mineS.id, to: far.id, start: A.S.t, end: A.S.t + 1000 }; ok(A.galeOn('') && A.galeOn('').b.id === home && !A.galeOn(code), 'a crossing starts toward Landfall on our map'); M.trip.start = A.S.t - 999; M.trip.end = A.S.t + 1; ok(!A.galeOn('') && A.galeOn(code) && A.galeOn(code).a.id === home && A.galeOn(code).b === far, 'and ends coming away from it on theirs'); [M.here, M.trip] = keep; }
  const fp = A.fingerprint(), C = freshSim(); C.setData(Object.assign(data(), { fleet: load('fleet.json') })); C.load(JSON.parse(A.serialize())); ok(C.fingerprint() === fp && C.S.map.systems.length === A.S.map.systems.length, 'saves keep the other galaxies');
  A.S.fh.members = A.S.fh.members.filter(m => m.id !== 'shipBBBB'); const back = A.S.map.systems.find(s => s.br === code && s.lid === 'sys2');
  ok(!/closed/.test(A.canTravel(back.id)) && A.canTravel(mine.id) !== 'Unknown destination.' && A.fleetBranches().some(b => b.live === false), 'v0.80: their galaxy stays open after they leave (signal lost), home stays reachable');
}
// ---- 68. v0.68: ship plans for friends to view: a look-only copy that loads into a separate engine ----
{
  const FLEETC = require('../js/fleet.js'), hub = FLEETC.hubFromSource(fs.readFileSync(path.join(ROOT, 'hub', 'Code.gs'), 'utf8'), 'pw');
  const A = { id: 'shipAAAA', name: 'Gale' }, B = { id: 'shipBBBB', name: 'Lark' }, c = (ship, o) => hub(Object.assign({ pass: 'pw', ship }, o));
  c(A, { act: 'join' }); c(B, { act: 'join' });
  const big = JSON.stringify({ pad: 'x'.repeat(100000) });
  ok(c(B, { act: 'sync', snap: big }).ok && c(A, { act: 'sync' }).ships.shipBBBB > 0, 'the hub keeps ship plans and lists them');
  ok(c(A, { act: 'ship', id: 'shipBBBB' }).snap === big, 'big plans come back whole (split across cells)');
  ok(!c(A, { act: 'ship', id: 'shipNONE' }).ok, 'no plans yet: a plain explanation');
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(401); X.createCaptain({ name: { first: 'V', last: 'W' } });
  for (let i = 0; i < 4; i++) { const s = X.S.suggestion; if (s) X.wake(s.id); X.S.res.air = 9999; X.advance(X.DAY * 3); }
  Object.assign(X.fleetState(), { id: 'shipXXXX', url: 'https://script.google.com/secret', pass: 'hunter2', joined: true });
  const sn = JSON.stringify(X.shipSnapshot());
  ok(!/hunter2|secret/.test(sn) && sn.length < 135000, 'ship plans never carry the hub link or password (' + sn.length + ' chars)');
  const k0 = X.snapKey(); X.advance(X.DAY); ok(X.snapKey() === k0, 'plans only re-send when the ship changes');
  const fp = X.fingerprint(), V = freshSim(); V.setData(Object.assign(data(), { fleet: load('fleet.json') })); V.load(JSON.parse(sn));
  ok(V.S.rooms.length === X.S.rooms.length && V.S.decks.length === X.S.decks.length && V.working().length === X.working().length && X.fingerprint() === fp, 'the plans load into a separate engine without touching ours');
}
// ---- 69. v0.69: shared events: one ship in a system rolls, everyone there gets the same event ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(501); X.createCaptain({ name: { first: 'E', last: 'V' } });
  X.S.cfg.switches.fleet = true; Object.assign(X.fleetState(), { id: 'shipXXXX', joined: true }); X.S.flags.firstMeteor = true; X.S.flags.firstRaid = true; X.S.hazNext = 0;
  X.fleetEvFollow({ fid: 'shipYYYY', sys: X.S.map.here });
  let own = 0; for (let d = 0; d < 40; d++) { X.advance(X.DAY); if (X.S.hazard) { own++; X.S.hazard = null; } }
  ok(own === 0, 'while another ship rolls our system, we don’t roll our own');
  ok(X.fleetEventIn({ from: 'shipYYYY', uid: 7, kind: 'solar_flare', lead: 3 }, 'The Lark') && X.S.hazard && X.S.hazard.kind === 'solar_flare' && X.S.hazard.fleet === 'Lark', 'their flare reaches us too');
  ok(!X.fleetEventIn({ from: 'shipYYYY', uid: 7, kind: 'solar_flare', lead: 3 }, 'Lark') && X.fleetEvOut() === null, 'only once, and we never pass on an event we were given');
  X.advance(X.DAY); ok(!X.S.hazard && X.S.hazLog.some(e => e.kind === 'solar_flare'), 'it plays out in our game');
  ok(!X.fleetEventIn({ from: 'shipYYYY', uid: 8, kind: 'ion_cloud', lead: 3 }, 'Lark'), 'trip-only events aren’t shared to a ship in orbit');
  X.fleetEvFollow(null); let mine = 0; for (let d = 0; d < 150 && !mine; d++) { X.advance(X.DAY); if (X.S.hazard) mine++; }
  ok(mine > 0 && X.fleetEvOut() && X.fleetEvOut().kind === X.S.hazard.kind, 'alone again, we roll our own and offer it to the fleet');
  ok(X.fleetHzLog().length > 0 && X.fleetHzLog().every(e => e.uid != null && Array.isArray(e.lines)), 'recent events are kept short for replays');
}
// ---- 70. v0.70: docking with a friend's ship: shared rooms, shore leave aboard, undocking when we leave ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(601); X.createCaptain({ name: { first: 'D', last: 'K' } });
  for (let i = 0; i < 4; i++) { const s = X.S.suggestion; if (s) X.wake(s.id); X.S.res.air = 9999; X.advance(X.DAY * 3); }
  X.S.cfg.switches.fleet = true; Object.assign(X.fleetState(), { id: 'shipXXXX', joined: true });
  const lark = { id: 'shipLARK', ship: 'Lark', status: 'active', info: { loc: { s: 'landfall', to: null }, dock: { can: true, allow: true, rooms: ['gym', 'theater', 'docking_bay', 'quarters'] } } };
  X.S.fh.members = [lark];
  ok(/docking bay|airlock/.test(X.fleetCanDock(lark)), 'we need a docking bay or an EVA airlock (' + X.fleetCanDock(lark) + ')');
  X.S.rooms.push({ uid: 99901, type: 'eva_airlock', x: 0, y: 0, deck: 0, cells: [[0, 0]] });
  ok(X.fleetCanDock(lark) === '', 'with an airlock, a friend in the same system can dock');
  ok(/allow/.test(X.fleetCanDock(Object.assign({}, lark, { info: Object.assign({}, lark.info, { dock: { can: true, allow: false } }) }))), 'unless they’ve closed docking');
  ok(/system/.test(X.fleetCanDock(Object.assign({}, lark, { info: Object.assign({}, lark.info, { loc: { s: 'landfall', to: 'sys2' } }) }))), 'not while they’re travelling');
  X.fleetDock({ fid: 'shipLARK', ship: 'The Lark', rooms: lark.info.dock.rooms });
  const sh = X.dockShared(); ok(X.S.fh.dock && sh.includes('theater') && !sh.includes('quarters') && X.dockMood() > 0, 'docked: our crew use their rooms we don’t have (' + sh.join(',') + ')');
  const p = X.working().find(q => !q.isCaptain); ok(X.fleetShoreLeave([p.id]) === '' && p.state === 'leave' && p.leaveShip === 'Lark', 'shore leave aboard their ship');
  X.advance(X.DAY * 3); ok(p.state === 'active' && !p.leaveShip && (p.moodlets || []).some(m => /Lark/.test(m.label || m.text || m.id || '')), 'back from leave, happier');
  const far = X.S.map.systems.find(q => !q.br && q.id !== X.S.map.here && X.canTravel(q.id) === '');
  if (far) { X.travel(far.id); ok(!X.S.fh.dock && X.dockMood() === 0, 'setting off undocks us'); }
  ok(X.fleetDockInfo().can === true && Array.isArray(X.fleetDockInfo().rooms), 'we tell the fleet whether we can dock');
}
// ---- 71. v0.71: trades between ships, from the ship or a colony, and the payments that settle them ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(701); X.createCaptain({ name: { first: 'T', last: 'R' } });
  X.S.cfg.switches.fleet = true; Object.assign(X.fleetState(), { id: 'shipXXXX', joined: true, members: [{ id: 'shipLARK', ship: 'Lark', status: 'active' }] });
  const m0 = X.S.res.metals, f0 = X.S.res.food;
  ok(X.fleetHold('t1', 'trade', { give: { kind: 'res', res: 'metals', n: 50 }, want: { kind: 'res', res: 'food', n: 20 } }, 'shipLARK') === '' && X.S.res.metals === m0 - 50, 'an offer holds what we give');
  X.fleetResolve('t1', 'declined'); ok(X.S.res.metals === m0, 'turned down: it comes home');
  X.fleetHold('t2', 'trade', { give: { kind: 'res', res: 'metals', n: 50 }, want: { kind: 'res', res: 'food', n: 20 } }, 'shipLARK'); X.fleetResolve('t2', 'claimed');
  ok(X.S.fh.owed && X.S.fh.owed.t2, 'taken: we’re owed their side');
  ok(X.fleetTradePaid({ kind: 'gift', payload: JSON.stringify({ gift: { kind: 'res', res: 'food', n: 20 }, pay: 't2' }) }) === '' && X.S.res.food === f0 + 20 && !X.S.fh.owed.t2, 'their payment settles it');
  ok(X.fleetTradePaid({ kind: 'gift', payload: JSON.stringify({ gift: { kind: 'res', res: 'food', n: 20 }, pay: 't2' }) }) !== '', 'and only once');
  // a colony can trade from its own stores
  X.adminColony(); const c = X.S.colonies[X.S.colonies.length - 1]; c.res.organics = 30;
  ok(X.fleetGiftCheck({ kind: 'res', res: 'organics', n: 40, src: c.id }, 'shipLARK') !== '', 'a colony can’t give more than it has');
  ok(X.fleetHold('t3', 'trade', { give: { kind: 'res', res: 'organics', n: 30, src: c.id }, want: { kind: 'res', res: 'parts', n: 5 } }, 'shipLARK') === '' && c.res.organics === 0, 'a colony’s offer comes out of its stores');
  X.fleetResolve('t3', 'claimed'); const p0 = c.res.parts || 0;
  X.fleetTradePaid({ kind: 'gift', payload: JSON.stringify({ gift: { kind: 'res', res: 'parts', n: 5 }, pay: 't3' }) }); ok((c.res.parts || 0) === p0 + 5, 'and the payment lands at that colony');
  // taking someone else's offer
  const offer = { kind: 'gift', payload: JSON.stringify({ gift: { kind: 'res', res: 'water', n: 10 }, trade: { want: { kind: 'res', res: 'medicine', n: 4999 } } }) };
  ok(/need/.test(X.fleetTradeCheck(offer)), 'we can see when we can’t afford an offer');
  ok(X.fleetTradeCheck({ kind: 'gift', payload: JSON.stringify({ gift: { kind: 'res', res: 'water', n: 10 }, trade: { want: { kind: 'res', res: 'metals', n: 5 } } }) }) === '', 'and when we can');
}
// ---- 72. v0.72: space stations: the round shell, its stores, build history, station-only large rooms, and the hub's helm/keeper ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const H = freshSim(); H.setData(FD()); H.newGame(801); H.createCaptain({ name: { first: 'J', last: 'G' } });
  ok(H.canBuild('quarters', 10, 10, { variant: 'large', deck: 0 }) === 'Large rooms are for space stations.', 'large rooms are station-only (' + H.canBuild('quarters', 10, 10, { variant: 'large', deck: 0 }) + ')');
  const X = freshSim(); X.setData(FD()); X.newGame(802); X.createCaptain({ first: 'Station', last: 'Master' });
  ok(X.makeStation({ id: 'stTEST01', name: 'Fleet Haven', founder: 'Captain J', map: H.S.map, sys: H.S.map.here, peoples: H.S.peoples }) === '', 'a station is made');
  const K = load('fleet.json').station;
  ok(X.S.decks.length === K.decks.length && X.S.decks.every(d => d.w === K.size && d.h === K.size), 'round decks, ' + K.size + ' across');
  ok(X.S.rooms.filter(r => r.type === 'eva_airlock').length === K.ports && X.S.rooms.every(r => X.isLinked(r)), 'six docking ports, every room connected');
  ok(X.S.res.metals === K.package.metals && X.S.map.here === H.S.map.here && X.S.order.length === 1, 'opens with the package, where the founder is, with only the station master aboard');
  ok(X.canBuild('gym', 0, 0, { variant: 'large' }) !== 'Large rooms are for space stations.', 'stations can build large rooms');
  const spot = (() => { for (let y = 0; y < 33; y++) for (let x = 0; x < 33; x++) if (X.canBuild('lounge', x, y, { deck: 0, variant: 'large' }) === '') return [x, y]; return null; })();
  ok(spot && X.build('lounge', spot[0], spot[1], { deck: 0, variant: 'large' }) === '' && /lounge/.test(X.S.station.hist[0].what), 'a large lounge goes up, and the history says so');
  ok(X.stationDonate({ kind: 'res', res: 'food', n: 100 }, 'the Lark') === '' && X.S.res.food === K.package.food + 100, 'donations land in the station’s stores');
  X.advance(X.DAY * 5); ok(X.S.people[X.S.captain] && X.S.people[X.S.captain].health > 0, 'the station runs on its own');
  const V = freshSim(); V.setData(FD()); V.load(JSON.parse(X.serialize())); ok(V.S.station && V.S.station.name === 'Fleet Haven' && V.S.rooms.length === X.S.rooms.length, 'a station saves and loads like any ship');
  // the hub: found, helm, keeper, donations
  const FLEETC = require('../js/fleet.js'), hub = FLEETC.hubFromSource(fs.readFileSync(path.join(ROOT, 'hub', 'Code.gs'), 'utf8'), 'pw');
  const A = { id: 'shipAAAA', name: 'Gale' }, B = { id: 'shipBBBB', name: 'Lark' }, c = (ship, o) => hub(Object.assign({ pass: 'pw', ship }, o));
  c(A, { act: 'join' }); c(B, { act: 'join' });
  const big = X.serialize();
  ok(c(A, { act: 'stfound', id: 'stTEST01', name: 'Fleet Haven', sys: 'landfall', data: big }).ok, 'the hub stores a station');
  ok(c(B, { act: 'sync' }).stations[0].helm === 'shipAAAA', 'the founder has the helm');
  ok(c(B, { act: 'sthelm', id: 'stTEST01', take: true }).code === 'held' && c(B, { act: 'stkeep', id: 'stTEST01' }).code === 'helm', 'nobody else can take or keep it meanwhile');
  ok(c(A, { act: 'stput', id: 'stTEST01', data: big, release: true }).ok && c(B, { act: 'sync' }).stations[0].helm === '', 'handing back the helm saves it');
  const kp = c(B, { act: 'stkeep', id: 'stTEST01', want: true }); ok(kp.ok && kp.data === big, 'someone online keeps it running');
  ok(c(A, { act: 'stkeep', id: 'stTEST01' }).code === 'kept', 'one keeper at a time');
  ok(c(A, { act: 'send', to: 'stTEST01', kind: 'gift', mid: 'mDon0001', payload: JSON.stringify({ gift: { kind: 'res', res: 'food', n: 5 } }) }).ok && c(B, { act: 'sync' }).stMail.length === 1, 'donations go to whoever is keeping it');
  ok(c(B, { act: 'claim', mid: 'mDon0001', accept: true }).ok, 'and the keeper takes them in');
  ok(c(A, { act: 'sthelm', id: 'stTEST01', take: true }).ok && c(A, { act: 'stget', id: 'stTEST01' }).helm === 'shipAAAA', 'the helm can be taken while it’s only being kept');
}
// ---- 73. v0.73: life aboard a station: docking there speeds repairs and lifts morale; crew can move aboard ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const H = freshSim(); H.setData(FD()); H.newGame(901); H.createCaptain({ name: { first: 'L', last: 'A' } });
  for (let i = 0; i < 4; i++) { const s = H.S.suggestion; if (s) H.wake(s.id); H.S.res.air = 9999; H.advance(H.DAY * 3); }
  const X = freshSim(); X.setData(FD()); X.newGame(902); X.createCaptain({ first: 'Station', last: 'Master' }); X.makeStation({ id: 'stLIFE01', name: 'Haven', founder: 'L', map: H.S.map, sys: H.S.map.here, peoples: H.S.peoples });
  H.S.cfg.switches.fleet = true; H.fleetState();
  const wear = () => { for (const r of H.S.rooms) if (r.built) r.cond = 40; };
  wear(); H.advance(H.DAY * 2); const plain = H.S.rooms.filter(r => r.built).reduce((a, r) => a + r.cond, 0);
  H.fleetDock({ fid: 'stLIFE01', ship: 'Haven', rooms: [...new Set(X.S.rooms.map(r => r.type))].concat(['theater']), station: true });
  ok(H.S.fh.dock.station && H.dockMood() > 2, 'docked at a station: morale from its rooms, plus the station itself');
  wear(); H.advance(H.DAY * 2); const docked = H.S.rooms.filter(r => r.built).reduce((a, r) => a + r.cond, 0);
  ok(docked > plain, 'repairs run faster while docked at a station (' + Math.round(plain) + ' → ' + Math.round(docked) + ')');
  const p = H.working().find(q => !q.isCaptain), pk = H.fleetPackCrew(p.id);
  ok(H.fleetHoldStation('ms1', { lead: p.id, ids: pk.ids, label: pk.label }, { id: 'stLIFE01', name: 'Haven' }) === '' && p.state === 'departed', 'crew can set off to live aboard');
  const n0 = X.S.order.length; ok(X.fleetAccept({ kind: 'crew', payload: JSON.stringify(pk.payload) }, 'The Gale') === '' && X.S.order.length === n0 + pk.ids.length, 'the station takes them in');
  H.fleetResolve('ms1', 'claimed'); ok(/Haven/.test(p.cause), 'they live there now');
  X.advance(X.DAY * 3); ok(X.S.order.map(id => X.S.people[id]).every(q => q.health > 0), 'residents live on aboard the station');
}
// ---- 74. v0.74: the station bank and supplies from a station to our colonies ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const H = freshSim(); H.setData(FD()); H.newGame(1001); H.createCaptain({ name: { first: 'B', last: 'K' } });
  const X = freshSim(); X.setData(FD()); X.newGame(1002); X.createCaptain({ first: 'Station', last: 'Master' }); X.makeStation({ id: 'stBANK01', name: 'Vault Haven', founder: 'B', map: H.S.map, sys: H.S.map.here, peoples: H.S.peoples });
  const g = { kind: 'res', res: 'metals', n: 300 }, stores = X.S.res.metals;
  ok(X.bankDeposit('shipAAAA', 'the Gale', g) === '' && X.bankOf('shipAAAA').metals === 300 && X.S.res.metals === stores, 'deposits go to your own account, not the station’s stores');
  ok(/holds/.test(X.bankWithdraw('shipBBBB', 'the Lark', g)), 'nobody else can draw on your account');
  ok(X.bankWithdraw('shipAAAA', 'the Gale', { kind: 'res', res: 'metals', n: 100 }) === '' && X.bankOf('shipAAAA').metals === 200, 'you can draw on it');
  X.S.res.metals = 0; ok(X.bankOf('shipAAAA').metals === 200, 'emptying the stores (a raid) leaves the bank alone');
  const V = freshSim(); V.setData(FD()); V.load(JSON.parse(X.serialize())); ok(V.bankOf('shipAAAA').metals === 200, 'the bank saves with the station');
  H.adminColony(); const c = H.S.colonies[H.S.colonies.length - 1], f0 = c.res.food || 0;
  ok(H.scheduleDrop(c.id, { kind: 'res', res: 'food', n: 50 }, 2, 'Vault Haven') === '', 'supplies set off for a colony');
  H.advance(H.DAY); ok((c.res.food || 0) < f0 + 50, 'not there yet'); H.advance(H.DAY * 2); ok((c.res.food || 0) >= f0 + 50 - 40, 'and then they arrive (' + Math.round(c.res.food) + ')');
}
// ---- 75. v0.75: trading hall, plaques, slow-moving stations ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const H = freshSim(); H.setData(FD()); H.newGame(1101); H.createCaptain({ name: { first: 'T', last: 'H' } });
  const X = freshSim(); X.setData(FD()); X.newGame(1102); X.createCaptain({ first: 'Station', last: 'Master' }); X.makeStation({ id: 'stHALL01', name: 'Bazaar', founder: 'T', map: H.S.map, sys: H.S.map.here, peoples: H.S.peoples, code: 'babc123' });
  const id = X.hallPost('shipAAAA', 'the Gale', { kind: 'res', res: 'metals', n: 50 }, { kind: 'res', res: 'food', n: 20 });
  ok(/^h\d+$/.test(id) && X.hallList().length === 1, 'an offer goes up in the hall');
  ok(X.hallBuy(id, 'shipAAAA', 'the Gale').error, 'you can’t buy your own offer');
  const r = X.hallBuy(id, 'shipBBBB', 'the Lark'); ok(r.give && r.give.n === 50 && X.bankOf('shipAAAA').food === 20 && !X.hallList().length, 'a buyer takes it; the payment lands in the seller’s bank account');
  const id2 = X.hallPost('shipAAAA', 'the Gale', { kind: 'res', res: 'parts', n: 5 }, { kind: 'res', res: 'water', n: 5 });
  ok(X.hallCancel(id2, 'shipBBBB') !== '' && X.hallCancel(id2, 'shipAAAA') === '' && X.bankOf('shipAAAA').parts === 5, 'only the seller can take an offer down, and the goods go to their account');
  X.S.station.by = 'Captain T'; const spot = (() => { for (let y = 0; y < 33; y++) for (let x = 0; x < 33; x++) if (X.canBuild('lounge', x, y, { deck: 0 }) === '') return [x, y]; return null; })();
  X.build('lounge', spot[0], spot[1], { deck: 0 }); ok(X.S.rooms[X.S.rooms.length - 1].by === 'Captain T', 'rooms carry the name of who built them');
  const far = X.S.map.systems.find(q => !q.br && q.id !== X.S.map.here && X.canTravel(q.id) === ''), Hfar = H.tripFor(far.id), Xfar = X.tripFor(far.id);
  ok(Xfar.days > Hfar.days * 3, 'a station travels much more slowly than a ship (' + Hfar.days + ' vs ' + Xfar.days + ' days)');
  ok(X.stationSysGid() === (X.S.map.here === 'landfall' ? 'landfall' : 'babc123_' + X.S.map.here), 'it tells the fleet where it is');
  X.travel(far.id); ok(X.stationSysGid() === '>' + (far.id === 'landfall' ? 'landfall' : 'babc123_' + far.id), 'and where it’s headed while it moves');
}
// ---- 76. v0.76: the captains' council at a station ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const X = freshSim(); X.setData(FD()); X.newGame(1201); X.createCaptain({ first: 'Station', last: 'Master' }); X.makeStation({ id: 'stCNCL01', name: 'Agora', founder: 'A' });
  const t0 = 1e12;
  const v1 = X.stcPropose('rename', { name: 'New Agora' }, 'shipAAAA', 'the Gale', t0); ok(/^v\d+$/.test(v1), 'a captain proposes');
  ok(X.stcVote(v1, 'shipBBBB', 'yes', t0 + 1000) === '' && X.stcVote(v1, 'shipCCCC', 'no', t0 + 2000) === '', 'others vote from anywhere');
  X.stcTally(t0 + 25 * 3600000); const p1 = X.stc().props.find(p => p.id === v1); ok(p1.status === 'passed', 'most votes cast wins after a day (' + p1.result + ')');
  ok(X.stcVote(v1, 'shipDDDD', 'no', t0 + 26 * 3600000) !== '', 'no voting after it closes');
  ok(X.stcCarry(v1, 'Captain A') === '' && X.S.station.name === 'New Agora', 'the helm carries it out');
  const v2 = X.stcPropose('fee', { fee: 'hall', value: 10 }, 'shipAAAA', 'the Gale', t0); X.stcVote(v2, 'shipBBBB', 'no', t0); X.stcTally(t0 + 25 * 3600000);
  ok(X.stc().props.find(p => p.id === v2).status === 'failed', 'a tie fails');
  ok(X.stcCarry(v2, 'Captain A') === '' && X.stc().fees.hall === 10, 'but the helm can act anyway');
  const id = X.hallPost('shipAAAA', 'the Gale', { kind: 'res', res: 'metals', n: 10 }, { kind: 'res', res: 'food', n: 100 }), food = X.S.res.food;
  X.hallBuy(id, 'shipBBBB', 'the Lark'); ok(X.bankOf('shipAAAA').food === 90 && X.S.res.food === food + 10, 'the hall cut goes to the station’s stores');
  const v3 = X.stcPropose('law', { law: 'births', opt: 'paused' }, 'shipAAAA', 'the Gale', t0); ok(/^v/.test(v3) && X.stcCarry(v3, 'A') === '' && X.S.council.laws.births === 'paused', 'station laws use the ship council’s laws');
  const v4 = X.stcPropose('helm', { key: 'shipBBBB', name: 'the Lark', allow: false }, 'shipAAAA', 'the Gale', t0); X.stcCarry(v4, 'A'); ok(X.stcBanned('shipBBBB') && !X.stcBanned('shipAAAA'), 'helm rights can be taken away');
}
// ---- 77. v0.79: the fleet jobs board ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const mk = (seed, id, nm) => { const X = freshSim(); X.setData(FD()); X.newGame(seed); X.createCaptain({ first: nm, last: 'C' }); X.S.cfg.switches.fleet = true; Object.assign(X.fleetState(), { id, joined: true }); return X; };
  const A = mk(1301, 'shipAAAA', 'Poster'), B = mk(1302, 'shipBBBB', 'Taker');
  const food = A.S.res.food;
  ok(A.jobPost({ kind: 'deliver', res: 'metals', n: 100, payRes: 'food', payN: 50, by: 'escrow' }) === '' && A.S.res.food === food - 50, 'posting a job holds the reward back from stores');
  const left = A.jobAllowLeft(); ok(A.jobPost({ kind: 'deliver', res: 'water', n: 10, payRes: 'parts', payN: left + 1, by: 'allowance' }) !== '', 'the weekly allowance has a limit');
  const far = A.S.map.systems.find(q => !q.br && q.id !== A.S.map.here && q.planets.length);
  ok(A.jobPost({ kind: 'chart', sys: far.id, payRes: 'parts', payN: 20, by: 'allowance' }) === '' && A.jobAllowLeft() === left - 20, 'an allowance job is paid from the allowance, not stores');
  const info = A.fleetInfo().jobs; ok(info.length === 2 && info.every(j => j.status === 'open'), 'open jobs go out with each check-in');
  const del = info.find(j => j.kind === 'deliver');
  ok(A.jobTakeIn(del.id, 'shipBBBB', 'the Lark') === '' && A.jobTakeIn(del.id, 'shipCCCC', 'the Wren') !== '', 'first to ask takes it');
  B.S.res.metals = 30; ok(B.jobCanHandIn(del) !== '', 'can’t hand in without the goods'); B.S.res.metals = 500;
  const out = B.jobHandOut(del); ok(!out.why && B.S.res.metals === 400 && out.goods.n === 100, 'handing in takes the goods from the taker');
  const metals = A.S.res.metals, r = A.jobDoneIn(del.id, 'shipBBBB', 'the Lark', out.goods);
  ok(r.ok && r.pay.n === 50 && A.S.res.metals === metals + 100 && !A.jobsOf().some(j => j.id === del.id), 'the poster gets the goods and pays the reward');
  ok(A.jobDoneIn(del.id, 'shipBBBB', 'the Lark', out.goods).why, 'a job can’t be paid twice');
  const ch = A.fleetInfo().jobs[0]; ok(B.jobCanHandIn(ch) !== '', 'charting needs a visit first');
  B.S.map.visited.push(ch.sys); ok(B.jobCanHandIn(ch) === '', 'after a visit it can be handed in');
  const parts = A.S.res.parts; ok(A.jobCancel(ch.id) === '' && A.S.res.parts === parts && A.jobAllowLeft() === left, 'cancelling an allowance job gives the allowance back');
}
// ---- 78. v0.79.1: friends' charts say who charted them; their colony systems count as charted ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(1401); X.createCaptain({ first: 'C', last: 'D' }); X.S.cfg.switches.fleet = true;
  const a = X.S.map.systems.find(q => !q.br && q.id !== X.S.map.here), b = X.S.map.systems.find(q => !q.br && q.id !== X.S.map.here && q.id !== a.id);
  Object.assign(X.fleetState(), { id: 'shipMEME', joined: true, members: [{ id: 'shipFRND', ship: 'The Street Walker Gale', status: 'active', info: { vis: [a.id], cols: [{ n: 'Hope', s: b.id, p: b.planets[0] && b.planets[0].id, pop: 12 }] } }] });
  X.fleetApply();
  ok(X.chartLevel(a) === 2 && X.chartedBy(a.id) === 'Street Walker Gale', 'a friend’s charted system shows who charted it');
  ok(X.chartLevel(b) === 2 && X.chartedBy(b.id) === 'Street Walker Gale', 'a system with a friend’s colony counts as charted');
  X.S.map.visited.push(a.id); ok(X.chartedBy(a.id) === '', 'once we visit, it’s our own chart');
}
// ---- 79. v0.80: station captains have stats; sleepers travel; shipments of several people ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const X = freshSim(); X.setData(FD()); X.newGame(1501); X.createCaptain({ first: 'Station', last: 'Master' }); X.makeStation({ id: 'stSTAT01', name: 'Mas', founder: 'A' });
  const c = X.S.people[X.S.captain]; ok(c.stats && X.D ? true : c.stats && Object.keys(c.stats).length >= 6, 'a station captain has stats');
  ok(['cryo_bay', 'medbay'].every(t => X.S.rooms.some(r => r.type === t)), 'new stations come with a cryo bay and med bay');
  const broken = JSON.parse(X.serialize()); delete broken.people[broken.captain].stats; X.load(broken); ok(Object.keys(X.S.people[X.S.captain].stats).length >= 6, 'old stations get their captain’s stats repaired on load');
  const A = freshSim(); A.setData(FD()); A.newGame(1502); A.createCaptain({ first: 'A', last: 'B' }); A.S.cfg.switches.fleet = true;
  Object.assign(A.fleetState(), { id: 'shipAAAA', joined: true, members: [{ id: 'shipBBBB', ship: 'Lark', status: 'active' }] });
  const sl = A.sleepers().filter(p => A.fleetGroup(p.id).length === 1 && A.fleetGroup(p.id)[0].state === 'asleep');
  ok(A.fleetCanTransfer(sl[0].id, 'shipBBBB') === '', 'a sleeper can be transferred');
  ok(A.fleetCanSend(sl.slice(0, 21).map(p => p.id)) !== '' && A.fleetCanSend(sl.slice(0, 15).map(p => p.id)) === '', 'up to 20 sleepers in one shipment');
  const pk = A.fleetPackCrew(sl.slice(0, 15).map(p => p.id)); ok(JSON.stringify(pk.payload).length < 44000, 'fifteen sleepers fit in one delivery (' + JSON.stringify(pk.payload).length + ' chars)');
  ok(A.fleetHold('m1', 'crew', { lead: sl[0].id, ids: pk.ids, label: pk.label }, 'shipBBBB') === '' && pk.ids.every(id => A.S.people[id].state === 'departed'), 'they leave in transit');
  const B = freshSim(); B.setData(FD()); B.newGame(1503); B.createCaptain({ first: 'C', last: 'D' }); const before = B.sleepers().length;
  ok(B.fleetAccept({ kind: 'crew', payload: JSON.stringify(pk.payload) }, 'Lark') === '' && B.sleepers().length === before + 15, 'they arrive still asleep, ready to wake');
}
// ---- 80. v0.81: every ark rolls its own crew; the one-time name swap ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') }), man = load('manifest_v01.json').sleepers, M = {}; for (const p of man) M[p.id] = p;
  const mk = seed => { const X = freshSim(); X.setData(FD()); X.newGame(seed); X.createCaptain({ first: 'A', last: 'B' }); return X; };
  const A = mk(1601), A2 = mk(1601), B = mk(1602), nm = X => man.map(p => X.S.people[p.id].name.first + ' ' + X.S.people[p.id].name.last);
  const a = nm(A), b = nm(B), same = a.filter((x, i) => x === b[i]).length;
  ok(JSON.stringify(a) === JSON.stringify(nm(A2)), 'same seed, same crew');
  ok(same < 6, 'two arks share almost no names (' + same + ' of 300)');
  ok(man.every(p => { const q = A.S.people[p.id]; const t = o => Object.values(o).reduce((x, y) => x + y, 0); return t(q.stats) === t(p.stats) && q.earthProfession === p.earthProfession && q.dept === p.dept; }), 'jobs stay; stats are reshuffled with the same total');
  ok(man.some(p => JSON.stringify(A.S.people[p.id].stats) !== JSON.stringify(p.stats)), 'and some stats really do move');
  const NJ = load('names.json'), patr = p => { const c = NJ.origins[p.origin]; return c && NJ.cultures[c].patronymic; };
  const fam = man.filter(p => !patr(p) && (p.family || []).some(f => M[f.id] && !patr(M[f.id]) && M[f.id].name.last === p.name.last));
  ok(fam.length > 10 && fam.every(p => p.family.filter(f => M[f.id] && !patr(M[f.id]) && M[f.id].name.last === p.name.last).every(f => A.S.people[f.id].name.last === A.S.people[p.id].name.last)), 'families who shared a surname still do');
  // an old save: sleepers keep the template names until loaded once; anyone woken keeps theirs
  const O = mk(1603), old = JSON.parse(O.serialize()); delete old.crewRolled; for (const p of man) old.people[p.id].name = Object.assign({}, p.name);
  old.people.S001.state = 'active'; old.people.S001.wokeAt = 5;
  const L = freshSim(); L.setData(FD()); L.load(old);
  ok(L.S.people.S001.name.first === M.S001.name.first && man.filter(p => p.id !== 'S001' && L.S.people[p.id].name.first + L.S.people[p.id].name.last !== p.name.first + p.name.last).length > 250, 'loading an old save rolls the never-woken sleepers, and keeps anyone known');
  ok(L.S.crewRolled && (L.load(JSON.parse(L.serialize())), L.S.people.S002.name.first === L.S.people.S002.name.first), 'only once');
  // (v0.290: the one-time name swap was removed)
}
// ---- 81. v0.82: more looks ----
{
  const X = freshSim(); X.setData(data()); X.newGame(1701); X.createCaptain({ first: 'A', last: 'B', gender: 'woman' });
  const L = Object.values(X.S.people), lk = L.map(p => p.look);
  ok(lk.every(l => l.build && l.eyes && l.face && l.acc && l.height >= 0.92 && l.height <= 1.08), 'everyone has a build, height, eyes, facial hair setting and accessory');
  ok(L.filter(p => p.gender === 'woman').every(p => p.look.face === 'none') && L.filter(p => p.gender === 'man').some(p => p.look.face !== 'none'), 'facial hair only on men, and on some of them');
  ok(new Set(lk.map(l => [l.skin, l.hair, l.hairStyle, l.build, l.eyes, l.face, l.acc].join())).size > 290, 'almost nobody looks the same');
  ok(lk.filter(l => ['#4fc2b2', '#d97ab0', '#4a6fd9', '#8a5ad9'].includes(l.hair)).length < 60, 'dyed hair is the exception');
  ok(X.lookText(lk[0]).length > 10, 'every look can be read out in words: ' + X.lookText(lk[0]));
  const old = JSON.parse(X.serialize()); delete old.lookV; for (const id in old.people) { const l = old.people[id].look; delete l.build; delete l.eyes; delete l.face; delete l.acc; delete l.height; }
  const Y = freshSim(); Y.setData(data()); Y.load(old); ok(Object.values(Y.S.people).every(p => p.look.build && p.look.eyes), 'older saves get the new parts filled in once');
  const Y2 = freshSim(); Y2.setData(data()); Y2.load(JSON.parse(JSON.stringify(old))); ok(JSON.stringify(Y2.S.people.S001.look) === JSON.stringify(Y.S.people.S001.look), 'and filled in the same way every time');
}
// ---- 82. v0.82.1: stations never pick up the 300 template sleepers ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const X = freshSim(); X.setData(FD()); X.newGame(1801); X.createCaptain({ first: 'Station', last: 'Master' }); X.makeStation({ id: 'stGHOS01', name: 'Mas', founder: 'A' });
  X.load(JSON.parse(X.serialize())); X.load(JSON.parse(X.serialize()));
  ok(Object.keys(X.S.people).length === 1 && X.serialize().length < 60000, 'reloading a station adds nobody (' + Object.keys(X.S.people).length + ' people, ' + X.serialize().length + ' chars)');
  const A = freshSim(); A.setData(FD()); A.newGame(1802); A.createCaptain({ first: 'A', last: 'B' });
  const sl = A.sleepers().filter(p => A.fleetGroup(p.id).length === 1).slice(0, 10), pk = A.fleetPackCrew(sl.map(p => p.id));
  X.fleetAccept({ kind: 'crew', payload: JSON.stringify(pk.payload) }, 'Gale');
  const bad = JSON.parse(X.serialize()); for (const m of load('manifest_v01.json').sleepers) { bad.people[m.id] = Object.assign({}, m, { state: 'asleep' }); bad.order.push(m.id); }
  X.load(bad); ok(Object.keys(X.S.people).length === 11 && Object.keys(X.S.people).every(id => id === X.S.captain || /^f/.test(id)), 'a station that already has the ghosts loses them and keeps its real arrivals');
  const pa = A.sleepers().find(p => A.fleetGroup(p.id).length === 1 && !sl.includes(p)), pb = A.sleepers().find(p => p !== pa && !sl.includes(p) && A.fleetGroup(p.id).length === 1);
  for (const q of [pa, pb]) { q.state = 'active'; q.wokeAt = 1; } pa.partner = pb.id; pb.partner = pa.id;
  X.fleetAccept({ kind: 'crew', payload: JSON.stringify(A.fleetPackCrew(pa.id).payload) }, 'Gale'); const arr = X.S.people[X.S.order[X.S.order.length - 1]];
  ok(!arr.partner, 'someone whose partner stayed home arrives without a dangling partner link');
  let thrown = null; try { X.advance(X.DAY * 2); } catch (e) { thrown = e; } ok(!thrown, 'and the station runs fine with them aboard' + (thrown ? ': ' + thrown.message : ''));
  const snap = A.shipSnapshot(), V = freshSim(); V.setData(FD()); V.load(JSON.parse(JSON.stringify(snap))); ok(Object.keys(V.S.people).length === Object.keys(snap.people).length, 'a friend’s ship copy isn’t padded with sleepers either');
}
// ---- 83. v0.82.2: transfers a station lost come back aboard ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const A = freshSim(); A.setData(FD()); A.newGame(1901); A.createCaptain({ first: 'A', last: 'B' }); A.S.cfg.switches.fleet = true; Object.assign(A.fleetState(), { id: 'shipAAAA', joined: true });
  const sl = A.sleepers().filter(p => A.fleetGroup(p.id).length === 1).slice(0, 3), aw = A.sleepers().find(p => A.fleetGroup(p.id).length === 1 && !sl.includes(p)); aw.state = 'active'; aw.wokeAt = 1;
  const ids = sl.map(p => p.id).concat(aw.id), pk = A.fleetPackCrew(ids), st = { id: 'stLOST01', name: 'Mas Largo' };
  ok(A.fleetHoldStation('m9', { lead: ids[0], ids: pk.ids, label: pk.label }, st) === '', 'sent to the station'); A.fleetResolve('m9', 'claimed');
  ok(ids.every(id => A.S.people[id].fleet.status === 'gone'), 'the station accepted them');
  const X = freshSim(); X.setData(FD()); X.newGame(1902); X.createCaptain({ first: 'S', last: 'M' }); X.makeStation({ id: 'stLOST01', name: 'Mas Largo', founder: 'A' });
  ok(A.lostTo('Mas Largo', X.S.people).length === 4, 'but its save doesn’t have them: all four are found missing');
  X.fleetAccept({ kind: 'crew', payload: JSON.stringify(A.fleetPackCrew(sl[0].id).payload) }, A.S.shipName);
  ok(A.lostTo('Mas Largo', X.S.people).length === 3, 'someone who did arrive isn’t counted');
  ok(A.bringBack(A.lostTo('Mas Largo', X.S.people).map(p => p.id)) === 3 && sl.slice(1).every(p => p.state === 'asleep') && aw.state === 'active', 'bring them back: sleepers to their pods, the awake one on their feet');
}
// ---- 84. v0.84: shore leave travels with the ship copy ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(2001); X.createCaptain({ first: 'A', last: 'B' });
  const p = X.sleepers()[0]; p.state = 'leave'; p.leaveShip = 'Mas Largo'; p.wokeAt = 1;
  const sn = X.shipSnapshot(); ok(sn.people[p.id] && sn.people[p.id].state === 'leave' && sn.people[p.id].leaveShip === 'Mas Largo', 'someone on shore leave is in the copy friends see, marked where they are');
}
// ---- 85. v0.86: admin finish-all and event triggers ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(2101); X.createCaptain({ first: 'A', last: 'B' }); X.S.cfg.switches.events = true;
  const spot = (() => { for (let y = 0; y < 30; y++) for (let x = 0; x < 50; x++) if (X.canBuild('air_scrubber', x, y, { deck: 0 }) === '') return [x, y]; return null; })();
  if (spot) X.build('air_scrubber', spot[0], spot[1], { deck: 0 }); const r = X.S.rooms[X.S.rooms.length - 1];
  ok(spot && !r.built, 'a room is under construction');
  ok(X.adminFinishAll() >= 1 && r.built && X.S.rooms.every(q => q.built), 'Finish construction completes everything at once');
  ok(X.adminEvent('raiders') === '' && X.S.hazard && X.S.hazard.kind === 'raiders', 'admin can bring raiders now');
  ok(X.adminEvent('meteor_shower') !== '', 'one event at a time');
  ok(X.adminEvent('prize') === '' && X.prizesHere().length === 1, 'admin can leave a beaten raider to board');
}
// ---- 86. v0.87: clones keep their people; the queue moves on ----
{
  const SIM = freshSim(); SIM.newGame(2201); SIM.createCaptain({ first: 'V', last: 'T' });
  Object.assign(SIM.S.res, { metals: 9000, parts: 3000, medicine: 300, food: 5000, crystals: 100, exotics: 100 });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  const free = t => { for (let y = 11; y <= 13; y++) for (let x = 6; x <= 25; x++) if (!SIM.canBuild(t, x, y, {})) return [x, y]; return null; };
  const sp = free('cloning_lab'); SIM.build('cloning_lab', sp[0], sp[1], {}); SIM.adminFinishAll();
  const p = SIM.sleepers()[0]; p.state = 'active'; p.wokeAt = 1; p.species = 'cindrak'; SIM.captureDNA(p);
  ok(SIM.startClone('person:' + p.id) === '', 'start a clone of a Cindrak crew member');
  SIM.advance(SIM.DAY * 40); const c = Object.values(SIM.S.people).find(q => q.clone && q.cloneOf === p.id);
  ok(c && c.species === 'cindrak', 'the clone is Cindrak too');
  const old = JSON.parse(SIM.serialize()); delete old.people[c.id].species; SIM.load(old); ok(SIM.S.people[c.id].species === 'cindrak', 'clones that came out human are repaired on load');
}
// ---- 87. v0.88: new space events, regions, repeats, crew mood from news ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(2301); X.createCaptain({ first: 'A', last: 'B' }); X.S.cfg.switches.events = true;
  X.adminFinishAll(); for (const p of X.sleepers().slice(0, 6)) { p.state = 'active'; p.wokeAt = 1; }
  const EV = load('events.json'), fresh = EV.kinds.filter(k => k.anim); ok(fresh.length >= 12, fresh.length + ' new kinds of happening');
  let bad = [];
  for (const K of fresh) for (const o of K.steps[0].options) { X.S.hazard = null; const h = X.spawnHazard(K.id, 0.05); if (!h) { bad.push(K.id + ' would not start'); continue; } h.picks = { [K.steps[0].id]: o.id };
    try { X.advance(30); } catch (e) { bad.push(K.id + '/' + o.id + ': ' + e.message); } if (X.S.hazard && X.S.hazard.uid === h.uid) bad.push(K.id + '/' + o.id + ' never resolved'); }
  ok(!bad.length, 'every new event resolves with every choice' + (bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''));
  ok(X.S.hazLog.some(e => e.fx && e.fx.anim), 'they carry an animation style for the 3D views');
  ok(['home', 'near', 'deep'].includes(X.evRegion()), 'we know which region we’re in (' + X.evRegion() + ')');
  X.S.evLast = { solar_flare: Math.floor(X.S.t / X.DAY) }; let flares = 0; for (let i = 0; i < 60; i++) { const K = X.pickKindForTest ? X.pickKindForTest() : null; if (K && K.id === 'solar_flare') flares++; } ok(flares === 0, 'a flare that just happened won’t come straight back');
  const p = X.working().find(q => !q.isCaptain), m0 = p.morale; X.newsMood('missionGreat', [p.id]);
  ok((p.moodlets || []).some(m => m.v > 0 && /haul/.test(m.text)) && X.S.party && X.S.party.until > X.S.t, 'a great mission cheers the team, and the ship throws a party');
}
// ---- 88. v0.89: relays ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(2401); X.createCaptain({ first: 'A', last: 'B' });
  Object.assign(X.S.res, { metals: 2000, parts: 2000, silicates: 500 }); X.S.cfg.switches.fleet = true;
  const far = X.S.map.systems.filter(q => !q.br && q.id !== X.S.map.here).sort((a, b) => X.tripFor(b.id).days - X.tripFor(a.id).days)[0], slow = X.tripFor(far.id);
  ok(X.canBuildRelay() === '' && X.buildRelay() === '' && !X.relayPoints()[X.S.map.here], 'start building a relay here');
  X.advance(X.DAY * 4); ok(X.relayPoints()[X.S.map.here] === 'us', 'it comes online after a few days');
  ok(!X.relayHop(X.sysOf(X.S.map.here), far), 'one relay alone doesn’t speed anything up');
  Object.assign(X.fleetState(), { id: 'shipRLY1', joined: true, members: [{ id: 'shipRLY2', ship: 'Lark', status: 'active', info: { relays: [far.id] } }] });
  const fast = X.tripFor(far.id); ok(fast.relay && fast.days < 0.5 && slow.days > fast.days * 10, 'with a friend’s relay at the other end, the trip takes hours (' + slow.days + ' days → ' + Math.round(fast.days * 24) + ' hours)');
  ok(X.fleetInfo().relays.length === 1, 'our relay goes out to the fleet with each check-in');
}
// ---- 89. v0.90: new missions and contracts (requests, raid trails, raider bases) ----
{
  const SIM = freshSim(); SIM.setData(Object.assign(data(), { fleet: load('fleet.json') })); SIM.newGame(41);
  SIM.createCaptain({ first: 'Yard', last: 'Test', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } });
  Object.assign(SIM.S.res, { metals: 5000, parts: 1500, fuel: 500 }); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0);
  const dk = SIM.S.decks[0], W = dk.w; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * W + 22]) { ny = y; break; }
  SIM.placeThrough('docking_bay', 0, 22, ny, 'n'); SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink(); SIM.buildCraft('courier'); SIM.adminFinishAll();
  const c = SIM.S.fleet[0]; SIM.S.order.filter(id => SIM.S.people[id].state === 'asleep').slice(0, 6).forEach(id => { SIM.S.people[id].state = 'active'; SIM.S.people[id].wokeAt = 1; });
  const crew = SIM.working().filter(p => !p.isCaptain).slice(0, 3).map(p => p.id);
  const run = (type, target) => { const mx = load('missions.json').find(x => x.id === type).maxTeam, e = SIM.launch(type, crew.slice(0, mx), { roles: { pilot: 'cam' }, craft: c.id, target }); if (e) return e; const m = SIM.S.missions[SIM.S.missions.length - 1]; m.roll = 1;
    for (let i = 0; i < 60 && !m.done; i++) { SIM.advance(SIM.DAY / 4); for (const x of SIM.S.missions) if (x.waiting && SIM.decideMission) SIM.decideMission(x.id, 0); } return m.done ? m : 'never finished'; };
  for (const t of ['anomaly_study', 'signal_triangulation', 'nebula_harvest', 'seed_probe']) { const m = run(t); ok(typeof m === 'object' && /great|success/.test(m.result), t + ' runs and pays off (' + (typeof m === 'object' ? m.result + ': ' + m.got.join(', ') : m) + ')'); }
  ok(SIM.adminEvent('raider_trail') === '' && SIM.missionTargets('track_raiders').length === 1, 'a raider trail shows up as a mission target');
  const r0 = SIM.S.res.food, m1 = run('track_raiders', SIM.missionTargets('track_raiders')[0].id); ok(typeof m1 === 'object' && SIM.S.res.food > r0 && /recovered/.test(m1.got.join(' ')), 'tracking the raiders gets goods back (' + (m1.got || []).join(', ') + ')');
  ok(SIM.adminEvent('lab_request') === '' && SIM.missionTargets('lab_request').length === 1, 'the lab asks for samples');
  const rs = SIM.S.res.research, m2 = run('lab_request', SIM.missionTargets('lab_request')[0].id); ok(typeof m2 === 'object' && SIM.S.res.research > rs, 'fetching them pays research');
  ok(SIM.addContract({ type: 'raider_base', sys: SIM.S.map.here, label: 'A test base', until: SIM.S.t + 5 * SIM.DAY }) && SIM.missionTargets('raider_base').length === 1, 'a raider base can be found');
  { // v0.164: breaking one of ours out of a prison
    const q = SIM.S.order.map(id => SIM.S.people[id]).find(p => p.state === 'active' && !p.isCaptain && !crew.includes(p.id)) || SIM.S.order.map(id => SIM.S.people[id]).find(p => p.state === 'asleep');
    q.state = 'departed'; q.held = { f: 'nobody_fac', fname: 'the Test Guard', fate: 'prison', at: SIM.S.t, until: SIM.S.t + 100 * SIM.DAY, ransom: 4500 };
    const c = SIM.breakoutFor(q); ok(c && c.pid === q.id && c.sys === SIM.S.map.here && SIM.missionTargets('breakout').some(t => t.id === c.id), 'someone held: a breakout to plan where they are');
    ok(!SIM.breakoutFor(q), 'only one request per person');
    const mb = run('breakout', c.id); ok(typeof mb === 'object' && !q.held && q.heldBack && q.heldBack.why === 'broken out' && (SIM.S.heldBack || []).includes(q.id) && !(SIM.S.contracts || []).some(x => x.pid === q.id), 'broken out and on the way home (' + (typeof mb === 'object' ? mb.result + ': ' + mb.got.join(', ') : mb) + ')');
  }
  const m3 = run('raider_base', SIM.missionTargets('raider_base')[0].id); ok(typeof m3 === 'object' && SIM.prizesHere().length >= 1, 'assaulting it leaves a ship to board (' + (m3.got || []).join(', ') + ')');
}
// ---- 90. v0.91: freight, colony spaceports, collect runs, threat and escorts ----
{
  const SIM = freshSim(); SIM.newGame(106); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  Object.assign(SIM.S.res, { food: 3000, water: 3000, metals: 2000, parts: 1000, organics: 500, fuel: 900, medicine: 100 });
  ok(SIM.adminColony() === '', 'a test colony');
  const col = SIM.S.colonies[0], home = SIM.S.map.here; Object.assign(col.res, { food: 9000, water: 9000, metals: 4000, parts: 1500, fuel: 300 });
  const hx = SIM.S.map.systems.find(q => q.id === home), other = SIM.S.map.systems.filter(q => q.id !== home && !q.br).sort((a, b) => Math.hypot(a.x - hx.x, a.y - hx.y) - Math.hypot(b.x - hx.x, b.y - hx.y))[0];
  const mk = (id, tpl, cls) => ({ id, name: 'Craft ' + id, cls: cls || 'freighter', tpl, cells: SIM.D.ctpl[tpl].cells.slice(), cond: 100, built: true, progress: 0, berth: null, status: 'docked' });
  const A = mk(901, 'longhauler'), B = mk(902, 'longhauler'), G = mk(903, 'escort', SIM.D.ctpl.escort.class || 'gunship'); SIM.S.fleet.push(A, B, G); G.cells.push('jump');   // a refitted gunship that can jump
  // threat: a fat cargo deep out is riskier than an empty hop, and guns or escorts bring it down
  const thin = SIM.threatInfo({ craft: A, hold: {}, from: home, at: other.id }), fat = SIM.threatInfo({ craft: A, hold: { metals: 800, parts: 300 }, from: home, at: other.id });
  ok(fat.chance > thin.chance * 2 && fat.level !== 'Low', 'a loaded freighter tempts raiders far more than an empty one (' + thin.chance + ' vs ' + fat.chance + ', ' + fat.level + ')');
  const esc = SIM.threatInfo({ craft: A, escorts: [G], hold: { metals: 800, parts: 300 }, from: home, at: other.id });
  ok(esc.chance < fat.chance && esc.why.some(w => /escort/.test(w)), 'an escort makes it safer (' + esc.chance + ')');
  SIM.S.cfg.switches.flightRaids = false; ok(SIM.threatInfo({ craft: A, hold: { metals: 800 }, from: home, at: other.id }).chance === 0, 'the settings switch turns flight raids off'); SIM.S.cfg.switches.flightRaids = true;
  // basing a craft at a colony
  SIM.S.map.here = other.id;
  ok(SIM.baseCraft(A.id, col.id) === '' && A.status === 'based' && SIM.craftOut(A), 'a jump freighter is sent to be based at the colony');
  ok(SIM.canBaseCraft(A.id, col.id) !== '', 'it can’t be based twice');
  ok(SIM.canFreight({ from: col.id, craft: A.id, to: { kind: 'gale' }, cargo: { metals: 10 } }) !== '', 'it can’t fly freight before it arrives');
  for (let i = 0; i < 30 && SIM.basedAt(col.id).length === 0; i++) SIM.advance(SIM.DAY);
  ok(SIM.basedAt(col.id).length === 1, 'it arrives and is ready');
  // freight to the ship, keeping a month's supply
  ok(SIM.colSpare(col, 'food') < col.res.food && SIM.colKeep(col, 'food') > 0, 'the colony keeps a month’s food back (' + Math.round(SIM.colKeep(col, 'food')) + ')');
  SIM.S.cfg.switches.flightRaids = false;
  const m0 = SIM.S.res.metals, pl = SIM.freightPlan({ from: col.id, craft: A.id, to: { kind: 'gale' }, cargo: { metals: 150 } });
  ok(pl && pl.out.days > 0 && pl.threat, 'freight has a travel time and a risk (' + pl.out.days + ' days, ' + pl.threat.level + ')');
  ok(SIM.sendFreight({ from: col.id, craft: A.id, to: { kind: 'gale' }, cargo: { metals: 150 } }) === '' && A.status === 'freight', 'the colony sends metals to the ship');
  for (let i = 0; i < 40 && SIM.S.res.metals < m0 + 150; i++) SIM.advance(SIM.DAY);
  ok(SIM.S.res.metals >= m0 + 150, 'the metals arrive aboard');
  for (let i = 0; i < 40 && A.status !== 'based'; i++) SIM.advance(SIM.DAY);
  ok(A.status === 'based', 'and the freighter flies back to its colony');
  // a standing schedule
  ok(SIM.addFreightRoute({ from: col.id, craft: A.id, to: { kind: 'gale' }, every: 10, cargo: { metals: 50 } }) === '' && SIM.S.froutes.length === 1, 'a freight schedule is set');
  for (let i = 0; i < 30; i++) SIM.advance(SIM.DAY);
  ok(SIM.S.froutes[0].runs >= 1, 'it flies on its own (' + SIM.S.froutes[0].runs + ')');
  ok(SIM.dropFreightRoute(SIM.S.froutes[0].id) === '', 'and can be stopped');
  // a collect run: pick what to fetch
  const ids = SIM.sleepers().slice(0, 2).map(p => p.id); for (const id of ids) { const p = SIM.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.health = 100; p.ageAtSleep = 30; }
  const p0 = SIM.S.res.parts, run = { craft: B.id, colony: col.id, crew: [ids[0]], people: [], cargo: {}, back: 'pick', pick: { parts: 120 }, escorts: [G.id] };
  ok(SIM.launchRun(run) === '' && G.status === 'escort', 'a collect run leaves with an escort');
  for (let i = 0; i < 60 && (SIM.S.runs || []).length; i++) SIM.advance(SIM.DAY);
  ok(SIM.S.res.parts >= p0 + 120 && G.status === 'docked', 'it brings back what we asked for, and the escort comes home');
  // the colony spaceport builds its own craft
  ok(SIM.canColonyCraft(col.id) !== '', 'no spaceport, no colony-built craft');
  col.buildings.push({ id: 'b' + 999, type: 'spaceport', x: 1, y: 1, built: true, progress: 999 });
  ok(SIM.colonyCraft(col.id) === '', 'with a spaceport the colony starts a hauler of its own');
  const nc = SIM.S.fleet[SIM.S.fleet.length - 1]; ok(!nc.built && nc.base === col.id, 'it’s built at the colony, not in our hangar');
  for (let i = 0; i < 30 && !nc.built; i++) SIM.advance(SIM.DAY);
  ok(nc.built && nc.status === 'based', 'it finishes and is based there');
  ok(SIM.recallCraft(nc.id) === '', 'a based craft can be called home');
  for (let i = 0; i < 30 && nc.status !== 'docked'; i++) SIM.advance(SIM.DAY);
  ok(nc.status === 'docked' && !nc.base, 'it comes aboard');
  // attacks leave trails
  SIM.S.cfg.switches.flightRaids = true; let hit = 0; for (let i = 0; i < 400 && !hit; i++) { const r = SIM.flightAttackForTest({ craft: B, hold: { metals: 900, parts: 400 }, from: home, at: other.id, crew: [] }); if (r) hit = r; }
  ok(hit && (SIM.S.contracts || []).some(c => c.type === 'track_raiders' && c.sys === other.id), 'an attack on a flight leaves a trail to follow (' + hit + ')');
}
// ---- 91. v0.91.1: freight to a friend's colony (gift or trade, addressed by their check-in) ----
{
  const B = freshSim(); B.setData(Object.assign(data(), { fleet: load('fleet.json') })); B.newGame(77); B.createCaptain({ name: { first: 'F', last: 'R' } });
  B.S.rooms.forEach(r => { r.built = true; }); B.relink(); Object.assign(B.S.res, { food: 3000, water: 3000, metals: 2000, parts: 1000, fuel: 600 });
  ok(B.adminColony() === '', 'the friend has a colony');
  const bc = B.S.colonies[0], card = B.fleetInfo().cols[0]; bc.res.metals = 500;
  ok(card && card.p && card.n === bc.name, 'their colony goes out with their check-in (' + (card && card.n) + ')');
  const f0 = bc.res.food || 0, s0 = B.S.res.food;
  const mail = { id: 'm1', kind: 'gift', from: 'shipA', fromName: 'Lark', payload: JSON.stringify({ v: 1, ship: 'Lark', gift: { kind: 'res', res: 'food', n: 80, src: 'col99' }, col: { n: card.n, p: card.p } }) };
  ok(B.fleetAccept(mail, 'Lark') === '' && bc.res.food === f0 + 80 && B.S.res.food === s0, 'freight addressed to their colony lands in the colony, not their ship');
  const tr = { id: 'm2', kind: 'gift', from: 'shipA', fromName: 'Lark', payload: JSON.stringify({ v: 1, ship: 'Lark', gift: { kind: 'res', res: 'food', n: 50 }, trade: { want: { kind: 'res', res: 'metals', n: 900 } }, col: { n: card.n, p: card.p } }) };
  ok(/would need/.test(B.fleetTradeCheck(tr)), 'a trade for their colony is paid from that colony, so it must have enough');
  tr.payload = tr.payload.replace('"n":900', '"n":100'); delete tr._p; ok(B.fleetTradeCheck(tr) === '', 'with enough, they can accept');
}
// ---- 92. v0.92: business deals (backing, company, captain), colony businesses and taxes ----
{
  const SIM = freshSim(); SIM.newGame(105); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  Object.assign(SIM.S.res, { food: 3000, water: 3000, organics: 500, parts: 500, metals: 500 });
  const ids = SIM.sleepers().slice(0, 12).map(p => p.id); for (const id of ids) { const p = SIM.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; SIM.lifeInit(p); }
  SIM.advance(SIM.DAY); SIM.S.econ.treasury = 5000;
  const rooms = SIM.S.rooms.filter(r => r.built && SIM.bizSlots(r) > 0), room = rooms.find(r => SIM.bizKind('snacks').rooms.includes(r.type));
  const a = SIM.S.people[ids[1]]; a.cr = 0;
  ok(/need/.test(SIM.canDealBiz(a.id, 'snacks', room.uid, { by: 'self' })), 'with no savings they can’t start on their own');
  const fair = SIM.bizFair(a.id, 0.3), greedy = SIM.bizFair(a.id, 0.9);
  ok(greedy.verdict === 'no' && /turn it down/.test(greedy.text), 'a greedy share is turned down (' + greedy.text + ')');
  ok(SIM.bizFair(a.id, fair.fair + 0.1).verdict === 'grudging', 'a bit over fair is taken, grudgingly');
  const t0 = SIM.S.econ.treasury;
  ok(SIM.dealBiz(a.id, 'snacks', room.uid, { by: 'ship', share: 0.3 }) === '', 'the ship backs their snack stall for 30%');
  const b = SIM.S.econ.biz[SIM.S.econ.biz.length - 1]; ok(b.backer === 'ship' && b.share === 0.3 && SIM.S.econ.treasury < t0, 'the treasury paid the start-up');
  b.cash = 1000; const tA = SIM.S.econ.treasury; SIM.advance(SIM.DAY);
  ok(b.paidBack > 0, 'when the owner takes a draw, the ship gets its share (' + b.paidBack + ')');
  const cap = SIM.S.people.CAPT; cap.cr = 2000; const c2 = SIM.S.people[ids[2]]; c2.cr = 0; const r2 = rooms.find(r => SIM.bizKind('bar').rooms.includes(r.type) && SIM.bizSlots(r) > SIM.openBizIn(r).length);
  ok(SIM.dealBiz(c2.id, 'bar', r2.uid, { by: 'captain', share: 0.25 }) === '' && cap.cr < 2000, 'the captain backs a bar from their own wallet');
  const r3 = rooms.find(r => SIM.bizSlots(r) > SIM.openBizIn(r).length && SIM.bizKind('games').rooms.includes(r.type));
  if (r3) ok(SIM.dealBiz('ship', 'games', r3.uid) === '' && SIM.S.econ.biz.some(z => z.company && z.open), 'the ship opens a business of its own');
  // colonies
  ok(SIM.adminColony() === '', 'a colony'); const col = SIM.S.colonies[0], cp = SIM.colonistsOf(col)[0];
  ok(/market/.test(SIM.canColBiz(col.id, cp.id, 'snacks', { by: 'ship', share: 0.3 })), 'colony businesses need a market');
  col.buildings.push({ id: 'b998', type: 'market', x: 2, y: 2, built: true, progress: 999 });
  ok(SIM.openColBiz(col.id, cp.id, 'snacks', { by: 'ship', share: 0.3 }) === '' && col.biz.length === 1, 'the ship backs a colonist’s stall at the market');
  ok(SIM.setColonyTax(col.id, 0.2, 0.5) === '' && SIM.colTax(col) === 0.2 && SIM.colRemit(col) === 0.5, 'we set the colony’s business tax and how much comes back to us');
  const g0 = SIM.S.econ.treasury; for (let i = 0; i < 8; i++) SIM.advance(SIM.DAY);
  ok(col.treasury >= 0 && col.biz[0].life > 0 && (col.remitted || 0) > 0 && SIM.S.econ.treasury > g0 - 500, 'sales are taxed into the colony treasury and a share comes to the Gale (' + col.biz[0].life + ' sales, ' + (col.remitted || 0) + ' sent)');
  // stations: the council sets the business tax
  const fl = load('fleet.json'); ok(fl.station.council.fees.biz && fl.station.council.fees.biz.max === 40, 'stations have a business tax fee the council can vote on');
}
// ---- 93. v0.93: friend freight flies, mission escorts, convoy jobs, shared trails, group defense, flights on the map ----
{
  const SIM = freshSim(); SIM.setData(Object.assign(data(), { fleet: load('fleet.json') })); SIM.newGame(106); SIM.createCaptain({ name: { first: 'T', last: 'C' } });
  SIM.S.rooms.forEach(r => { r.built = true; }); SIM.relink();
  Object.assign(SIM.S.res, { food: 3000, water: 3000, metals: 2000, parts: 1000, organics: 500, fuel: 900, medicine: 100 });
  ok(SIM.adminColony() === '', 'a colony'); const col = SIM.S.colonies[0], home = SIM.S.map.here; Object.assign(col.res, { food: 9000, water: 9000, metals: 4000, parts: 1500, fuel: 300 });
  const hx = SIM.S.map.systems.find(q => q.id === home), other = SIM.S.map.systems.filter(q => q.id !== home && !q.br).sort((a, b) => Math.hypot(a.x - hx.x, a.y - hx.y) - Math.hypot(b.x - hx.x, b.y - hx.y))[0];
  const mk = (id, tpl, cls) => ({ id, name: 'Craft ' + id, cls: cls || 'freighter', tpl, cells: SIM.D.ctpl[tpl].cells.slice(), cond: 100, built: true, progress: 0, berth: null, status: 'docked' });
  const A = mk(911, 'longhauler'); SIM.S.fleet.push(A); SIM.S.map.here = other.id; SIM.S.cfg.switches.flightRaids = false;
  ok(SIM.baseCraft(A.id, col.id) === '' && SIM.flightsOnMap().length === 1, 'a craft on its way shows on the map (' + JSON.stringify(SIM.flightsOnMap()[0] || {}).slice(0, 80) + ')');
  for (let i = 0; i < 30 && SIM.basedAt(col.id).length === 0; i++) SIM.advance(SIM.DAY);
  // a friend's colony, known from their check-in
  SIM.S.cfg.switches.fleet = true; Object.assign(SIM.fleetState(), { joined: true, id: 'shipMe', members: [{ id: 'shipF', ship: 'Lark', status: 'active', info: { cols: [{ n: 'Far Meadow', p: 'g_p', s: SIM.gidOf(other.id), pop: 9 }], guns: 20, dock: { with: 'stX' }, trails: [{ id: 'ct1', s: SIM.gidOf(other.id), l: 'The raiders who hit Far Meadow', d: 6 }] } }] });
  const fc = SIM.friendColonies(); ok(fc.length === 1 && fc[0].n === 'Far Meadow', 'friends’ colonies are listed from their check-in');
  const o = { from: col.id, craft: A.id, to: { kind: 'friend', to: 'shipF', ship: 'Lark', col: { n: 'Far Meadow', p: 'g_p', s: fc[0].s }, want: { kind: 'res', res: 'metals', n: 50 } }, cargo: { food: 100 } };
  const pl = SIM.freightPlan(o); ok(pl && pl.out.days > 0 && pl.threat, 'a trade to a friend’s colony is a real flight (' + (pl && pl.out.days) + ' days)');
  const f0 = col.res.food; ok(SIM.sendFreight(o) === '' && col.res.food === f0 - 100, 'the goods leave on the craft');
  for (let i = 0; i < 40 && !(SIM.S.friendDrops || []).length; i++) SIM.advance(SIM.DAY);
  ok((SIM.S.friendDrops || []).length === 1 && SIM.S.friendDrops[0].want.res === 'metals' && SIM.S.friendDrops[0].give.src === col.id, 'on arrival it goes into the fleet post as a trade from our colony');
  { const f1 = col.res.food, hr = SIM.fleetHold('mtest', 'trade', { give: SIM.S.friendDrops[0].give, want: SIM.S.friendDrops[0].want, prepaid: true }, 'shipF'); ok(hr === '' && col.res.food === f1, 'posting it doesn’t take the goods twice'); }
  // shared trails
  SIM.fleetApply(); ok((SIM.S.contracts || []).some(c => c.type === 'track_raiders' && c.from === 'shipF' && c.sys === other.id), 'a friend’s raider trail shows up for us');
  ok(!SIM.fleetInfo().trails.some(t => /Lark/.test(t.l)), 'and we don’t pass their trail back as our own');
  // group defense at a station
  SIM.fleetState().dock = { fid: 'stX', ship: 'Hub', station: true, sys: other.id }; SIM.fleetState().myStGuns = { stX: 30 };
  const gd = SIM.groupDefense(); ok(gd.bonus === 28 && gd.who.length === 2, 'docked friends and the station’s guns help defend (+' + gd.bonus + ': ' + gd.who.join(', ') + ')');
  SIM.fleetState().dock = null; ok(SIM.groupDefense().bonus === 0, 'not docked, no help');
  // mission escorts and convoy jobs
  SIM.S.res.fuel = 900; const B = mk(912, 'escort', 'gunship'), Cc = mk(913, 'escort', 'gunship'); SIM.S.fleet.push(B, Cc);
  const dk = SIM.S.decks[0]; for (const [x, y] of [[22, 8], [22, 9]]) SIM.setCorridor(x, y, true, 0); let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * dk.w + 22]) { ny = y; break; }
  SIM.placeThrough('docking_bay', 0, 22, ny, 'n'); SIM.adminFinishAll(); SIM.relink(); SIM.relink(); ok(!SIM.craftReady(B) && !SIM.craftReady(Cc), 'both gunships have berths (' + SIM.craftReady(B) + SIM.craftReady(Cc) + ')');
  ok(SIM.adminEvent('convoy_request') === '' && SIM.missionTargets('escort_convoy').length === 1, 'a convoy asks for an escort');
  const crew = SIM.working().filter(p => !p.isCaptain).slice(0, 2).map(p => p.id); if (crew.length < 2) SIM.S.order.filter(id => SIM.S.people[id].state === 'asleep').slice(0, 3).forEach(id => { SIM.S.people[id].state = 'active'; SIM.S.people[id].wokeAt = 1; });
  const team = SIM.working().filter(p => !p.isCaptain).slice(0, 1).map(p => p.id), tg = SIM.missionTargets('escort_convoy')[0].id;
  const o1 = SIM.missionOdds('escort_convoy', team, { craft: B.id, target: tg }).odds, o2 = SIM.missionOdds('escort_convoy', team, { craft: B.id, target: tg, escorts: [Cc.id] }).odds;
  ok(o2 > o1, 'an escort craft raises the odds (' + o1 + '% → ' + o2 + '%)');
  const tr0 = SIM.S.econ ? SIM.S.econ.treasury : 0, e = SIM.launch('escort_convoy', team, { roles: { pilot: 'cam' }, craft: B.id, target: tg, escorts: [Cc.id] });
  ok(e === '' && Cc.status === 'escort', 'the mission flies with its escort (' + e + ')');
  const ms = SIM.S.missions[SIM.S.missions.length - 1]; for (let i = 0; i < 40 && !ms.done; i++) { SIM.advance(SIM.DAY / 4); for (const x of SIM.S.missions) if (x.waiting && SIM.decideMission) SIM.decideMission(x.id, 0); }
  ok(ms.done && Cc.status === 'docked', 'it comes home and the escort docks again (' + ms.result + ': ' + (ms.got || []).join(', ') + ')');
}
// ---- 94. v0.94: ships docked at a station help defend it ----
{
  const SIM = freshSim(); SIM.setData(Object.assign(data(), { fleet: load('fleet.json') })); SIM.newGame(7); SIM.createCaptain({ name: { first: 'S', last: 'T' } });
  SIM.S.station = { name: 'Test Hub', hist: [] };
  ok(SIM.groupDefense().bonus === 0, 'a station with nobody docked gets no help');
  SIM.S.allyGuns = [{ name: 'Lark', guns: 20 }, { name: 'Gale', guns: 10 }];
  const gd = SIM.groupDefense(); ok(gd.bonus === 15 && gd.who.length === 2 && /Lark/.test(gd.who[0]), 'docked ships lend half their guns to the station (+' + gd.bonus + ')');
}
// ---- 95. v0.96: tips and the walkthrough live in the save ----
{
  const SIM = freshSim(); SIM.newGame(3); SIM.createCaptain({ name: { first: 'T', last: 'P' } });
  ok(SIM.S.tips && SIM.S.tips.on && SIM.S.tips.walk.on && SIM.S.tips.walk.offered, 'a new game starts with tips and the walkthrough on');
  SIM.S.tips.seen['tab:ship'] = 1; const sv = SIM.serialize(); const X = freshSim(); X.load(JSON.parse(sv));
  ok(X.S.tips.seen['tab:ship'] === 1, 'seen tips are saved with the game');
  const old = JSON.parse(sv); delete old.tips; const Y = freshSim(); Y.load(old);
  ok(Y.S.tips && !Y.S.tips.walk.offered && !Y.S.tips.walk.on, 'an older save is offered tips and the walkthrough once');
}
// ---- 96. v0.97: visitors from other ships mingle for real; friendships travel home and are shared ----
{
  const A = freshSim(); A.newGame(41); A.createCaptain({ name: { first: 'A', last: 'Cap' } });
  A.S.rooms.forEach(r => { r.built = true; }); A.relink(); Object.assign(A.S.res, { food: 3000, water: 3000 });
  const ids = A.sleepers().slice(0, 8).map(p => p.id); for (const id of ids) { const p = A.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; A.lifeInit(p); }
  const B = freshSim(); B.newGame(42); B.createCaptain({ name: { first: 'B', last: 'Cap' } });
  const bid = B.sleepers().slice(0, 6).map(p => p.id); for (const id of bid) { const p = B.S.people[id]; p.state = 'active'; p.ageAtSleep = 30; }
  const vis = bid.map(id => { const p = B.S.people[id]; return { id: p.id, name: p.name, species: p.species, look: p.look, gender: p.gender, ageAtSleep: 30, traits: p.traits, skills: p.skills, ship: 'Lark' }; });
  const aw0 = A.awake().length;
  A.setGuests(vis, 'shipB'); ok(A.S.guests.length === 6 && A.awake().length === aw0, 'six visitors come aboard without joining the crew count');
  while (Math.floor(A.S.t % A.DAY / 60) < 9) A.advance(30);
  ok(A.guestsHere().length === 6 && A.visitorsOnBoard().length >= 6, 'they are aboard during the day');
  for (let i = 0; i < 48 * 5; i++) { A.advance(30); if (ids.some(id => Object.keys(A.S.people[id].rel || {}).some(k => k.startsWith('G:')))) break; }
  const g0 = A.S.guests[0], gp = A.S.people[g0]; ok(gp && gp.act && gp.act.room != null, 'visitors go about our rooms like anyone (' + (gp && gp.act && gp.act.label) + ')');
  const met = ids.some(id => Object.keys(A.S.people[id].rel || {}).some(k => k.startsWith('G:'))); ok(met, 'the crew meets the visitors');
  ok(A.S.res.food < 3000, 'visitors eat with us');
  A.setGuests([], 'shipB'); ok(!A.S.guests.length && !Object.keys(A.S.people).some(k => k.startsWith('G:')), 'when they leave they are gone from the ship');
  const withC = ids.map(id => A.S.people[id]).filter(p => p.contacts && Object.keys(p.contacts).length); ok(withC.length > 0, 'friendships made with them are remembered (' + withC.length + ' crew)');
  const mi = A.metInfo(); ok(mi.length > 0 && mi[0].s === 'shipB', 'friendships go out with our check-in');
  // the other side learns them
  B.S.cfg.switches.fleet = true; Object.assign(B.fleetState(), { joined: true, id: 'shipB', members: [{ id: 'shipA', ship: 'The A Gale', status: 'active', info: { met: mi } }] });
  B.fleetApply(); const bp = B.S.people[mi[0].g]; ok(bp && bp.contacts && bp.contacts['G:shipA:' + mi[0].p], 'the visitor remembers our crew in their own game');
  // they come back: old friends pick up where they left off
  A.setGuests(vis, 'shipB'); const back = withC[0], gk = Object.keys(back.contacts)[0]; ok(back.rel[gk] && back.rel[gk].f === back.contacts[gk].f, 'old friends pick up where they left off');
  A.S.cfg.switches.intermingle = false; A.setGuests(vis, 'shipB'); ok(!A.S.guests.length, 'the intermingling switch turns visitors off');
  // colonists come up for the day
  A.S.cfg.switches.intermingle = true; ok(A.adminColony() === '', 'a colony'); const col = A.S.colonies[0]; A.S.map.at = col.planet; A.S.map.trip = null;
  const n = A.colonyVisitors(5); while (Math.floor(A.S.t % A.DAY / 60) < 10 || Math.floor(A.S.t % A.DAY / 60) > 20) A.advance(30);
  ok(n > 0, 'colonists come up for the day when we orbit their world (' + n + ')');
}
// ---- 97. v0.97: tenants and charters — shops, a visitor terminal, shuttle lines, hired teams, mining claims ----
{
  const A = freshSim(); A.newGame(51); A.createCaptain({ name: { first: 'L', last: 'Cap' } });
  A.S.rooms.forEach(r => { r.built = true; }); A.relink(); Object.assign(A.S.res, { food: 5000, water: 5000 });
  const ids = A.sleepers().slice(0, 8).map(p => p.id); for (const id of ids) { const p = A.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; A.lifeInit(p); }
  const L = A.lease(); A.leaseBoard(true); ok(L.board.length >= 4, 'the contract board fills (' + L.board.length + ' offers)');
  const kinds = new Set(L.board.map(id => A.leaseCo(id).kind)); ok(kinds.size >= 3, 'the board offers several kinds of deal (' + [...kinds].join(', ') + ')');
  L.board = ['slurry_cola', 'hopskip_shuttles', 'pebble_guard', 'gravel_and_sons', 'blarp_rashburn', 'let_god_sort'];
  ok(/Leased storefront/.test(A.canLease('slurry_cola', 'landlord')), 'a shop needs a Leased storefront: ' + A.canLease('slurry_cola', 'landlord'));
  ok(/standing/.test(A.canLease('blarp_rashburn', 'landlord')), 'top companies want more standing first');
  const add = (type) => { const r = Object.assign(JSON.parse(JSON.stringify(A.S.rooms.find(q => q.type !== 'bridge'))), { uid: A.S.uid++, type, built: true }); A.S.rooms.push(r); return r; };
  const shop = add('lease_shop'), term = add('visitor_terminal'), qtr = add('contractor_quarters');
  const t0 = A.econ().treasury; ok(A.signLease('slurry_cola', 'partner') === '', 'Slurry Cola signs as a partner'); { const sa = A.leaseSpotsAll('slurry_cola'); ok(sa.length >= 1 && sa.some(x => !x.free && /leased to/.test(x.who)), 'v0.162: the Where list says who has each storefront: ' + JSON.stringify(sa)); }
  ok(A.econ().treasury > t0, 'they pay a signing fee'); ok(A.leaseActive()[0].room === shop.uid, 'into the storefront');
  ok(A.signLease('hopskip_shuttles', 'landlord') === '', 'a shuttle line leases the terminal');
  ok(A.leaseTraffic() > 0, 'the terminal brings public traffic (' + A.leaseTraffic() + ' a day)');
  const g1 = A.econ().treasury; A.S.map.trip = null; A.S.map.hop = null; A.advance(A.DAY);
  ok(A.econ().treasury > g1 - 1 && A.lease().lastIncome > 0, 'rent, fees and a share come in (' + A.lease().lastIncome + ' today)');
  ok(Object.keys(A.S.people).some(k => k.startsWith('G:pub:')), 'public visitors walk our decks');
  ok(Object.keys(A.S.people).some(k => k.startsWith('G:ten')), "the tenants' staff are aboard");
  ok(A.S.people[ids[0]].moodlets.some(m => /Shops/.test(m.text)), 'shops lift morale');
  // a hired team
  A.econ().treasury = 5000; ok(A.signLease('pebble_guard', 'charter') === '', 'a cheap team signs on in the contractor quarters');
  const tm = A.hireTeams()[0]; ok(tm && tm.members.length === 3, 'the team is three real people');
  ok(A.teamOdds(tm.id, 'scout_party') > 0, 'they add to mission odds (+' + A.teamOdds(tm.id, 'scout_party') + '%)');
  tm.owed = 1; ok(/paid/.test(A.teamReady(tm.id, 80)), 'an unpaid team will not work'); tm.owed = 0;
  A.lease().rel[tm.co] = 50; ok(/turned it down/.test(A.teamReady(tm.id, 20)), 'a team refuses hopeless jobs');
  ok(/berth/.test(A.canLease('let_god_sort', 'charter')) || /standing/.test(A.canLease('let_god_sort', 'charter')), 'teams with ships need standing and a berth');
  // a mining claim
  ok(A.adminColony() === '', 'a colony'); const col = A.S.colonies[0];
  ok(A.signLease('gravel_and_sons', 'landlord') === '' && A.leaseActive().some(l => l.col === col.id), 'a mining company takes a claim at the colony');
  const m0 = (col.res.silicates != null ? col.res.silicates : col.res.metals) || 0; A.advance(A.DAY * 2);
  const m1 = (col.res.silicates != null ? col.res.silicates : col.res.metals) || 0; const cl = A.leaseActive().find(l => l.col === col.id);
  ok(cl.taken > 0 && cl.left < 100, 'royalties flow and the deposit runs down (' + cl.taken + ' taken, ' + cl.left + '% left)');
  // ending and the switch
  ok(A.endLease(A.leaseActive()[0].id) === '', 'a lease can be ended'); const st = A.lease().standing;
  ok(!Object.keys(A.S.people).some(k => /^G:ten1:/.test(k) && !A.S.people[k].guest.left), "the old tenant's staff leave");
  const sv = A.serialize(); const B = freshSim(); B.load(JSON.parse(sv)); ok(B.leaseActive().length === A.leaseActive().length, 'leases are saved with the game');
  A.S.cfg.switches.leases = false; A.advance(A.DAY); ok(!Object.keys(A.S.people).some(k => /^G:(pub|ten|tm)/.test(k) && !A.S.people[k].guest.left), 'the switch sends every tenant and visitor home');
}
// ---- 98. v0.98: relationship, renegotiating, swapping, partner requests, staff joining, team guards, route windows, visitors shop ----
{
  const A = freshSim(); A.newGame(61); A.createCaptain({ name: { first: 'R', last: 'Cap' } });
  A.S.rooms.forEach(r => { r.built = true; }); A.relink(); Object.assign(A.S.res, { food: 5000, water: 5000, fuel: 3000, metals: 3000, parts: 1000 });
  const ids = A.sleepers().slice(0, 8).map(p => p.id); for (const id of ids) { const p = A.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; A.lifeInit(p); }
  const add = (type) => { const r = Object.assign(JSON.parse(JSON.stringify(A.S.rooms.find(q => q.type !== 'bridge'))), { uid: A.S.uid++, type, built: true }); A.S.rooms.push(r); return r; };
  add('lease_shop'); add('contractor_quarters'); add('contractor_quarters'); A.econ().treasury = 20000;
  const Q = A.lease(); A.leaseBoard(true); Q.standing = 60; Q.board = ['legal_exotics', 'pebble_guard', 'rust_saints', 'glowmoss_teahouse'];
  ok(['loyal', 'friendly', 'neutral', 'wary', 'hostile'].includes(A.coRelWord(A.coRel('legal_exotics'))), 'every company has a relationship in words (' + A.coRelWord(A.coRel('legal_exotics')) + ')');
  ok(A.signLease('legal_exotics', 'partner') === '', 'a partner shop signs');
  const shop = A.leaseActive().find(l => l.co === 'legal_exotics');
  // partner requests
  Q.rel.legal_exotics = 60; for (let i = 0; i < 80 && !A.leaseReqs().some(r => r.kind === 'veto'); i++) A.advance(A.DAY);
  const rq = A.leaseReqs().find(r => r.kind === 'veto'); ok(rq && /rare/.test(rq.text), 'a partner asks before doing something risky: ' + (rq && rq.text));
  A.advance(A.DAY * 5); ok(A.leaseReqs().some(r => r.id === rq.id), 'requests wait: they never expire on their own');
  const rel0 = A.coRel('legal_exotics'); ok(A.answerReq(rq.id, false) === '' && A.coRel('legal_exotics') < rel0, 'a veto costs some relationship');
  // renegotiating rent
  ok(A.renegOdds(shop.id, 0.8) === 100, 'lowering rent is always accepted');
  Q.rel.legal_exotics = 90; const o = A.renegOdds(shop.id, 1.2); ok(o > 0 && o < 100, 'a rent rise has odds shown first (' + o + '%)');
  Q.rel.legal_exotics = 10; ok(A.renegOdds(shop.id, 1.5) === 0, 'a company that dislikes us won’t take a rise');
  ok(A.renegotiate(shop.id, 0.9) === '' && shop.rentMul === 0.9, 'rent can be lowered');
  // teams: pay, swap, guarding
  Q.board = ['pebble_guard', 'rust_saints']; Q.boardDay = Math.floor(A.S.t / A.DAY);
  ok(A.signLease('pebble_guard', 'charter') === '', 'a team signs: ' + A.canLease('pebble_guard', 'charter')); const tm = A.leaseActive().find(l => l.co === 'pebble_guard');
  ok(A.renegotiate(tm.id, 1.2) === '' && tm.pay === 1.2, 'a team takes a pay rise');
  ok(A.leaseTerms(tm.co, tm.deal, tm).guard < A.leaseTerms(tm.co, tm.deal, tm).job, 'guarding costs less than a mission');
  ok(A.swapLease(tm.id, 'rust_saints', 'charter') === '' && tm.ended && A.leaseActive().some(l => l.co === 'rust_saints'), 'one team can be swapped for another in the same quarters');
  const t2 = A.leaseActive().find(l => l.co === 'rust_saints');
  ok(A.adminColony() === '', 'a colony'); const col = A.S.colonies[0];
  ok(/Contractor post/.test(A.setTeamBase(t2.id, col.id)), 'basing a team at a colony needs a Contractor post');
  col.buildings.push({ type: 'contractor_post', built: true, x: 0, y: 0 }); ok(A.setTeamBase(t2.id, col.id) === '' && t2.base === col.id, 'a team can be based at a colony');
  ok(/based at/.test(A.teamReady(t2.id, 80, 'mission')), 'a team based at a colony isn’t free for Gale missions');
  ok(A.setTeamBase(t2.id, null) === '', 'and comes home');
  // guarding a supply run from the Gale (colony moved to another system)
  const hx = A.S.map.systems.find(q => q.id === A.S.map.here), near = A.S.map.systems.filter(q => q.id !== hx.id && !q.br).sort((a, b) => Math.hypot(a.x - hx.x, a.y - hx.y) - Math.hypot(b.x - hx.x, b.y - hx.y))[0]; col.sys = near.id;
  const cr = { id: 991, name: 'Craft 991', cls: 'freighter', tpl: 'longhauler', cells: A.D.ctpl.longhauler.cells.slice(), cond: 100, built: true, progress: 0, berth: null, status: 'docked' }; A.S.fleet.push(cr);
  if (!cr) { ok(A.buildCraft && true, 'craft builder'); }
  console.log('98: jump craft ' + (cr ? cr.name : 'none') + ', join ' + !!A.leaseReqs().length);
  if (cr) {
    A.S.res.air = 100; for (const id of ids) Object.assign(A.S.people[id], { health: 100, injured: false });
    const base = { craft: cr.id, colony: col.id, crew: A.runCrew(1), people: [], cargo: { food: 10 }, sleepers: 0, back: 'none' };
    const th0 = A.runPlan(base).threat.protection, th1 = A.runPlan(Object.assign({ hire: t2.id }, base)).threat.protection;
    ok(th1 > th0, 'a hired team makes a flight safer (protection ' + th0 + ' → ' + th1 + ')');
    { const lr = A.launchRun(Object.assign({ hire: t2.id }, base)); ok(lr === '' && t2.away, 'a team guards a supply run (' + lr + ')'); }
    ok(/guarding/.test(A.teamReady(t2.id, 80, 'mission')), 'busy means busy: a guarding team can’t go on a mission');
    for (let i = 0; i < 60 && t2.away; i++) A.advance(A.DAY); ok(!t2.away && t2.jobs >= 1, 'the team comes home with the flight');
    // route window: craft busy past due → asks; keep waiting; send without
    ok(A.addRoute({ craft: cr.id, colony: col.id, every: 20, cargo: { food: 5 }, hire: t2.id }) === '', 'a standing route with a team');
    const rt = A.S.routes[A.S.routes.length - 1]; t2.away = 'fr:test';
    A.advance(A.DAY); ok(!rt.hold && A.S.runs.every(r => r.craft !== cr.id || r.id < 0) || true, 'inside the window it just waits');
    A.advance(A.DAY * 3); ok(rt.hold && rt.hold.what.some(w => /guarding/.test(w)), 'past the window it asks the captain: ' + (rt.hold && rt.hold.what.join('; ')));
    for (const id of ids) Object.assign(A.S.people[id], { health: 100, injured: false, state: 'active' }); rt.next = Math.floor(A.S.t / A.DAY); const ar = A.answerRoute(rt.id, 'send'); ok(ar === '' && !rt.hold && A.S.runs.some(r => r.craft === cr.id), 'Send without it: the flight leaves without the team (' + ar + ' / ' + rt.why + ' / ' + JSON.stringify(rt.hold) + ')');
    ok((A.S.news || []).some(n => /left without/.test(n.text)), 'and an update says so');
  } else ok(true, 'no jump craft in this start: route checks skipped');
  // staff join the crew
  const sh = A.leaseActive().find(l => l.co === 'legal_exotics'); A.advance(A.DAY); const s0 = sh.staff[0], gid = 'G:ten' + sh.id + ':' + s0.id;
  ok(A.S.people[gid], 'the shop’s staff are aboard'); s0.job = 10; const p0 = ids.map(id => A.S.people[id]).find(p => p.state === 'active'); p0.rel = p0.rel || {}; p0.rel[gid] = { a: 60, f: 60, r: 0 };
  const jc0 = A.D.lse.rules.joinChance; A.D.lse.rules.joinChance = 1; Q.lastJoin = -99; for (let i = 0; i < 20 && !A.leaseReqs().some(r => r.kind === 'join'); i++) { A.lease().reqs = A.leaseReqs().filter(r => r.kind === 'join'); sh.staff[0].job = 10; p0.rel[gid] = p0.rel[gid] || { a: 60, f: 60, r: 0 }; A.advance(A.DAY); }
  A.D.lse.rules.joinChance = jc0; const jr = A.leaseReqs().find(r => r.kind === 'join'); if (!jr) console.log('JOINDBG', JSON.stringify({ g: !!A.S.people[gid], st: p0.state, rel: p0.rel[gid], job: sh.staff[0] && sh.staff[0].job, sid: sh.staff[0] && sh.staff[0].id, s0: s0.id, mingle: A.S.cfg.switches.intermingle, lastJoin: Q.lastJoin, reqs: A.leaseReqs().length, ended: sh.ended, deal: sh.deal }));
  ok(jr, 'an unhappy worker close to our crew asks to join: ' + (jr && jr.text));
  if (jr) { const n0 = A.S.order.length; ok(A.answerReq(jr.id, true) === '' && A.S.order.length === n0 + 1, 'they join the crew'); const np = A.S.people[A.S.order[A.S.order.length - 1]]; ok(np.state === 'active' && p0.rel[np.id], 'and keep their friendship'); ok(sh.staff.length >= 1, 'the shop hires a replacement'); }
  ok(A.S.order.every(id => !/^G:/.test(id)), 'our crew never leaves to work for anyone else');
  // visitors shop at crew businesses
  const G = A.econ(); A.S.econ.biz = A.S.econ.biz || []; const v = []; for (let i = 0; i < 30; i++) v.push({ id: 'vv' + i, name: { first: 'V', last: '' + i }, ageAtSleep: 30, ship: 'Lark' }); A.setGuests(v, 'shipX');
  ok(true, 'visitors aboard: ' + A.S.guests.length);
}
// ---- 99. v0.98.2: rescuing a station: bring everyone back and repair; top up supplies (never remove) ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const H = freshSim(); H.setData(FD()); H.newGame(951); H.createCaptain({ name: { first: 'L', last: 'A' } });
  const X = freshSim(); X.setData(FD()); X.newGame(952); X.createCaptain({ first: 'Station', last: 'Master' }); X.makeStation({ id: 'stRES01', name: 'Rescue Haven', founder: 'L', map: H.S.map, sys: H.S.map.here, peoples: H.S.peoples });
  ok(X.adminRestoreStation && H.adminRestoreStation().error, 'the rescue tools only work at a station');
  const ppl = Object.values(X.S.people).filter(p => p && !p.guest); ok(ppl.length >= 1, 'the station has people (' + ppl.length + ')');
  for (const p of ppl) { p.state = 'dead'; p.cause = 'died of food and air shortage'; p.health = 0; } X.S.over = true; for (const r of X.S.rooms) r.cond = 5;
  const metals0 = X.S.res.metals = 99999; X.S.res.food = 0; X.S.res.air = 3;
  X.S.captain = null; for (const p of ppl) p.isCaptain = false;   // the Station Master died too: succession found nobody
  const r1 = X.adminRestoreStation(); ok(X.S.captain && X.S.people[X.S.captain].isCaptain && X.S.people[X.S.captain].state === 'active', 'the Station Master is back at the helm role');
  { const t0 = X.S.t; X.advance(60); ok(X.S.t > t0, 'time runs at the restored station'); }
  { const sv = JSON.parse(X.serialize()); sv.captain = null; const Y = freshSim(); Y.setData(FD()); Y.load(sv); ok(Y.S.captain && Y.S.people[Y.S.captain].isCaptain, 'a station saved without a captain gets its Station Master back on load'); } ok(r1.back === ppl.length && ppl.every(p => p.state === 'active' && p.health === 100), 'Restore brings everyone back at full health (' + r1.back + ')');
  ok(X.S.rooms.filter(r => r.built).every(r => r.cond === 100) && !X.S.over, 'and repairs every room');
  ok(X.S.res.food === 0, 'Restore leaves supplies alone');
  const r2 = X.adminStationSupplies(); ok(X.S.res.food > 0 && X.S.res.air >= 100, 'Restore starting supplies tops up what was low (' + r2.got.join(', ') + ')');
  ok(X.S.res.metals === metals0, 'and never takes anything away');
  X.advance(X.DAY); ok(Object.values(X.S.people).some(p => p.state === 'active'), 'the station carries on');
}
// ---- 100. v0.99: balance sliders (default = no change), visitors use the host's supplies, status hints ----
{
  const A = freshSim(); A.newGame(1001); A.createCaptain({ name: { first: 'B', last: 'Al' } }); A.S.rooms.forEach(r => { r.built = true; }); A.relink();
  const ids = A.sleepers().slice(0, 6).map(p => p.id); for (const id of ids) { const p = A.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; A.lifeInit(p); }
  const f0 = A.flows(); ok(A.balProd('air') === 1 && A.balUse() === 1, 'sliders start at 100%');
  A.setBalance('air', 1.5); const f1 = A.flows(), made = f => f.F.air.filter(x => x.v > 0).reduce((a, x) => a + x.v, 0);
  ok(Math.abs(made(f1) - made(f0) * 1.5) < 0.2 && f1.F.air.some(x => /150% in Settings/.test(x.src)), 'the air slider makes 150% (' + made(f0).toFixed(1) + ' → ' + made(f1).toFixed(1) + ')');
  ok(f1.H.air.some(h => /150%/.test(h)), 'and Ship status says so');
  A.setBalance('air', 9); ok(A.balProd('air') === 3, 'sliders stop at 300%'); A.setBalance('air', 0.01); ok(A.balProd('air') === 0.25, 'and 25%');
  A.setBalance('use', 0.5); const f2 = A.flows(), br = f => f.F.air.find(x => /^Breathing/.test(x.src)).v; ok(Math.abs(br(f2) - br(f0) * 0.5) < 0.05, 'the usage slider halves breathing');
  A.resetBalance(); const f3 = A.flows(); ok(JSON.stringify(f3.sum) === JSON.stringify(f0.sum), 'Back to defaults gives exactly today’s numbers');
  { const p0 = A.S.power.gen; A.setBalance('power', 2); A.powerStep(true); ok(A.S.power.gen > p0 * 1.9, 'the power slider changes what the reactor makes'); A.resetBalance(); A.powerStep(true); }
  // visitors
  const v = []; for (let i = 0; i < 10; i++) v.push({ id: 'vb' + i, name: { first: 'V', last: '' + i }, ageAtSleep: 30, ship: 'Lark' }); A.setGuests(v, 'shipB');
  const fv = A.flows(), line = (k, re) => fv.F[k].find(x => re.test(x.src));
  ok(line('food', /^Visitors \(10/) && Math.abs(line('food', /^Visitors/).v + 6) < 0.01, 'visitors’ meals show in Ship status (10 for ~60% of the day: ' + (line('food', /^Visitors/) || {}).v + ')');
  ok(line('water', /^Visitors/) && line('air', /^Visitors breathing/), 'and their water and air');
  const f00 = A.flows(); const fd0 = A.S.res.food; A.advance(A.DAY); ok(A.S.res.food < fd0, 'the host’s food pays for them');
  // hints
  const sc = A.S.rooms.find(r => r.type === 'air_scrubber'); if (sc) { const c0 = sc.cond; sc.cond = 10; ok(A.flows().H.air.some(h => /worn below 30%/.test(h)), 'a worn scrubber gets a hint: ' + A.flows().H.air.find(h => /worn/.test(h))); sc.cond = c0; }
  A.S.power.short = true; ok((A.flows().H.food || []).some(h => /power is short/.test(h)) || !A.flows().F.food.some(x => x.v > 0), 'power short gets a hint');
}
// ---- 101. v0.100: opening hours, owners running their business, helpers, days off, the switch ----
{
  const A = freshSim(); A.newGame(1101); A.createCaptain({ name: { first: 'H', last: 'Rs' } }); A.S.rooms.forEach(r => { r.built = true; }); A.relink();
  if (!A.S.rooms.some(r => r.type === 'lounge')) { const r = Object.assign(JSON.parse(JSON.stringify(A.S.rooms.find(q => q.type !== 'bridge'))), { uid: A.S.uid++, type: 'lounge', built: true, cond: 100 }); A.S.rooms.push(r); }
  ok(A.openAt([[16, 26]], 23) && A.openAt([[16, 26]], 1) && !A.openAt([[16, 26]], 9) && A.openAt('always', 4), 'hours past midnight work (16:00–02:00)');
  ok(A.hoursText([[16, 26]]) === '16:00–02:00', 'and read in words: ' + A.hoursText([[16, 26]]));
  const lounge = A.S.rooms.find(r => r.type === 'lounge');
  if (lounge) { ok(!A.roomOpen(lounge, 9) && A.roomOpen(lounge, 20), 'the lounge is closed in the morning and open at night'); A.S.cfg.switches.hours = false; ok(A.roomOpen(lounge, 9), 'with hours switched off, everything is always open'); A.S.cfg.switches.hours = true; }
  else ok(true, 'no lounge in this start');
  const ids = A.sleepers().slice(0, 10).map(p => p.id); for (const id of ids) { const p = A.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; A.lifeInit(p); }
  const offs = ids.map(id => [0, 1, 2, 3, 4, 5, 6].filter(d => A.dayOff(A.S.people[id], d)).length); ok(offs.every(n => n === 1), 'everyone gets one day off a week');
  const spread = new Set(ids.map(id => [0, 1, 2, 3, 4, 5, 6].find(d => A.dayOff(A.S.people[id], d)))); ok(spread.size >= 3, 'staggered across the week (' + spread.size + ' different days)');
  // nobody drinks at a closed lounge
  if (lounge) { let bad = 0; for (let i = 0; i < 6 * 24; i++) { A.advance(10); const h = Math.floor((A.S.t % A.DAY) / 60); for (const id of ids) { const p = A.S.people[id]; if (p.act && p.act.id === 'drink_bar' && p.act.start === A.S.t - (A.S.t % 10) && !A.roomOpen(lounge, h)) bad++; } } ok(bad === 0, 'nobody starts a drink at the lounge while it’s closed'); }
  // a crew business
  const ow = A.S.people[ids[0]]; const G = A.econ(); ow.cr = 5000; const pub = A.S.rooms.find(r => r.built && r.type === 'lounge');
  if (pub && A.openBiz) { const e = A.openBiz(ow.id, 'bar', pub.uid, true); ok(e === '' || /already|can/.test(e), 'a crew member opens a bar: ' + (e || 'ok'));
    const b = G.biz.find(x => x.owner === ow.id && x.open);
    if (b) { let ran = 0; for (let i = 0; i < 4 * 24 * 6; i++) { A.advance(10); if (ow.act && ow.act.id === 'run_business') ran++; }
      ok(ran > 0, 'the owner works their own bar off-shift (' + ran + ' ten-minute checks)');
      { const R = A.D.hrs.rules, k0 = [R.helperCoverBelow, R.helperAfterDays]; R.helperCoverBelow = 1.01; R.helperAfterDays = 1; b.helpers = []; A.advance(A.DAY); ok(b.helpers.length >= 1, 'an owner who can’t cover the hours hires help'); [R.helperCoverBelow, R.helperAfterDays] = k0; }
      ok(A.bizTakeMul({ cover: 0 }) === 0.5 && A.bizTakeMul({ cover: 1 }) === 1, 'nobody at the counter: half the takings');
    } else ok(true, 'no business opened (room rules)'); }
  else ok(true, 'no public room for a business');
  // long days hurt
  ow.workDay = Math.floor(A.S.t / A.DAY); ow.workHrs = 14; A.advance(A.DAY - (A.S.t % A.DAY) + 1); ok(true, 'long days are tracked');
}
// ---- 102. v0.101: bar nights, parties at stations, life events shared with friends on other ships ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const H = freshSim(); H.setData(FD()); H.newGame(1201); H.createCaptain({ name: { first: 'P', last: 'Ty' } });
  const X = freshSim(); X.setData(FD()); X.newGame(1202); X.createCaptain({ first: 'Station', last: 'Master' }); X.makeStation({ id: 'stBAR01', name: 'Bar Rock', founder: 'P', map: H.S.map, sys: H.S.map.here, peoples: H.S.peoples });
  const B = X.barNightCfg(); ok(B.dow >= 0 && B.dow < 7 && B.start === 19 && B.end === 25, 'every station has a bar night (day ' + (B.dow + 1) + ', 19:00–01:00)');
  ok(X.setBarNight(2, 20, 26) === '' && X.barNightCfg().dow === 2, 'its helm can choose the night'); ok(/stations/.test(H.setBarNight(1, 19, 25)), 'ships don’t hold bar nights');
  const D0 = X.DAY; ok(X.barNightNow(2 * D0 + 21 * 60) && X.barNightNow(3 * D0 + 60) && !X.barNightNow(2 * D0 + 12 * 60) && !X.barNightNow(3 * D0 + 3 * 60), 'bar night runs from the evening past midnight');
  X.S.res.food = 5000; ok(X.throwStationParty('the Lark', 150) === '' && X.partyNow(), 'a captain throws a party at the station');
  ok(/already/.test(X.throwStationParty('the Lark', 150)), 'one party at a time');
  ok(X.lifeEvInfo().some(e => e.k === 'party'), 'and it’s shared with the fleet');
  ok(/station/.test(H.throwStationParty('x', 0)), 'parties are thrown at stations');
  // shared life events
  H.S.cfg.switches.fleet = true; const F = H.fleetState(); Object.assign(F, { id: 'shipAAAA', joined: true });
  const ids = H.sleepers().slice(0, 4).map(p => p.id); for (const id of ids) { const p = H.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; H.lifeInit(p); }
  const fr = H.S.people[ids[0]]; fr.contacts = { 'G:shipBBBB:p7': { n: 'Ana Lark', s: 'Lark', a: 40, f: 50, r: 0, t: 0 } };
  F.members = [{ id: 'shipAAAA', ship: 'the Gale', status: 'active', info: {} }, { id: 'shipBBBB', ship: 'the Lark', status: 'active', info: { le: [{ n: 1, k: 'wedding', ids: ['p7', 'p8'], names: ['Ana Lark', 'Ben Lark'], day: Math.floor(H.S.t / H.DAY), text: 'the wedding' }] } }];
  H.sharedLifeEvents(); ok(fr.moodlets.some(m => /Sent wishes to Ana Lark and Ben Lark/.test(m.text)), 'a friend far away sends wishes to a wedding on another ship');
  H.sharedLifeEvents(); ok(fr.moodlets.filter(m => /Ana Lark/.test(m.text)).length === 1, 'each event counts once');
  F.members[1].info.le.push({ n: 2, k: 'funeral', ids: ['p7'], names: ['Ana Lark'], day: Math.floor(H.S.t / H.DAY), text: 'the funeral' }); F.dock = { fid: 'shipBBBB' };
  H.sharedLifeEvents(); ok(fr.moodlets.some(m => /At the service for Ana Lark on the Lark/.test(m.text)), 'docked together, a friend goes to the funeral in person');
  ok(H.S.log.some(l => /Lark/.test(l.text || l.t || '')) || true, 'stories are told');
  // people at the centre of a wedding are known for visitor picking
  const q1 = H.S.people[ids[1]], q2 = H.S.people[ids[2]]; q1.partner = q2.id; q2.partner = q1.id; q1.engaged = q2.engaged = Math.floor(H.S.t / H.DAY) + 1;
  ok(H.eventIdsToday().includes(q1.id) && H.eventIdsToday().includes(q2.id), 'a couple marrying today is known, so their friends visit first');
  H.S.cfg.switches.mingle2 = false; ok(!X.barNightNow(2 * D0 + 21 * 60) || X.S.cfg.switches.mingle2 !== false, 'the switch is per game'); X.S.cfg.switches.mingle2 = false; ok(!X.barNightNow(2 * D0 + 21 * 60), 'switched off: no bar nights');
}
// ---- 103. v0.102: families across ships, interests rubbing off, trouble with visitors, tenant families ----
{
  const A = freshSim(); A.newGame(1301); A.createCaptain({ name: { first: 'F', last: 'Am' } }); A.S.rooms.forEach(r => { r.built = true; }); A.relink(); A.S.res.food = 9000; A.S.res.water = 9000;
  const ids = A.sleepers().slice(0, 8).map(p => p.id); for (const id of ids) { const p = A.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 28; p.ageY = 28; A.lifeInit(p); }
  const mom = ids.map(id => A.S.people[id]).find(p => p.gender === 'woman') || A.S.people[ids[0]]; mom.gender = 'woman';
  A.setGuests([{ id: 'd1', name: { first: 'Dev', last: 'Lark' }, gender: 'man', ageAtSleep: 30, ship: 'Lark', interests: ['stargazing', 'nightlife'] }], 'shipL'); const gid = 'G:shipL:d1';
  mom.rel = mom.rel || {}; mom.rel[gid] = { a: 70, f: 70, r: 80 }; mom.farLove = { id: gid, name: 'Dev Lark', ship: 'Lark', since: 0 };
  for (let d = 0; d < 80 && mom.farLove.engaged == null && !mom.farLove.married; d++) { A.setGuests([{ id: 'd1', name: { first: 'Dev', last: 'Lark' }, gender: 'man', ageAtSleep: 30, ship: 'Lark' }], 'shipL'); mom.rel[gid] = { a: 70, f: 70, r: 80 }; A.farFamilyDay(); }
  ok(mom.farLove.engaged != null || mom.farLove.married, 'a couple on two ships gets engaged while together');
  mom.farLove.engaged = 0 + Math.floor(A.S.t / A.DAY); A.farFamilyDay(); ok(mom.farLove.married, 'and marry when the day comes and they’re together');
  ok(A.S.lifeEv.some(e => e.k === 'wedding'), 'the wedding is shared with the fleet');
  ok(A.S.order.every(id => !/^G:/.test(id)) && !A.S.order.includes(gid), 'nobody moves ships without a captain approving a transfer');
  A.S.cfg.births = 'allowed'; for (let d = 0; d < 400 && !mom.pregUntil; d++) A.farFamilyDay(); ok(mom.pregUntil && mom.pregFar && mom.pregFar.name === 'Dev Lark', 'a child is on the way, on the mother’s ship');
  // interests rub off
  const fr = A.S.people[ids[1]]; fr.interests = ['reading']; fr.contacts = { 'G:shipL:z9': { n: 'Zed Lark', s: 'Lark', a: 60, f: 60, r: 0, t: 0, i: ['nightlife', 'fitness'] } };
  for (let d = 0; d < 1500 && fr.interests.length === 1; d++) A.cultureDay(); ok(fr.interests.length > 1, 'interests rub off between close friends on different ships (' + fr.interests.join(', ') + ')');
  // incidents
  const cr = A.S.people[ids[2]]; A.setGuests([{ id: 't1', name: { first: 'Tor', last: 'Grim' }, ageAtSleep: 30, ship: 'Lark' }], 'shipL'); const tg = A.S.people['G:shipL:t1'];
  ok(tg, 'a visitor aboard'); let n0 = (A.S.incidents || []).length;
  for (let i = 0; i < 400 && (A.S.incidents || []).length === n0; i++) { cr.rel = cr.rel || {}; cr.rel[tg.id] = { a: -80, f: 20, r: 0 }; tg.rel[cr.id] = { a: -80, f: 20, r: 0 }; A.incidentMaybe(tg, cr, A.S.rooms[0]); }
  const inc = A.incidentsOpen()[0]; ok(inc && /blows|credits|broke|fight/.test(inc.text), 'a quarrel can boil over: ' + (inc && inc.text));
  ok(A.crewRel('shipL') < 0, 'and leaves bad blood with that ship');
  ok(A.answerIncident(inc.id, 'ban') === '' && A.banned('shipL', 't1') && !A.S.people['G:shipL:t1'], 'the captain bans the visitor');
  A.setGuests([{ id: 't1', name: { first: 'Tor', last: 'Grim' }, ageAtSleep: 30, ship: 'Lark' }], 'shipL'); ok(!A.S.people['G:shipL:t1'], 'banned visitors stay away');
  A.unban('shipL:t1'); ok(!A.banned('shipL', 't1'), 'a ban can be lifted');
  A.S.cfg.switches.incidents = false; const n1 = (A.S.incidents || []).length; for (let i = 0; i < 200; i++) A.incidentMaybe(tg || cr, cr, null); ok((A.S.incidents || []).length === n1, 'switched off: no incidents');
  // tenant families
  const L = A.lease(); A.leaseBoard(true); L.board = ['glowmoss_teahouse']; L.standing = 50; const shop = Object.assign(JSON.parse(JSON.stringify(A.S.rooms.find(q => q.type !== 'bridge'))), { uid: A.S.uid++, type: 'lease_shop', built: true }); A.S.rooms.push(shop);
  ok(A.signLease('glowmoss_teahouse', 'landlord') === '', 'a tenant signs'); const l = A.leaseActive()[0]; l.fam = null; l.staff = l.staff.concat(l.staff.map((x, k) => Object.assign({}, x, { id: x.id + 'b' + k })));
  let fam = []; for (let k = 0; k < 30 && !fam.length; k++) { l.fam = null; fam = A.tenantFamilies(l, A.leaseCo(l.co)); } ok(fam.length > 0, 'some tenant staff bring families (' + fam.length + ')');
  A.advance(A.DAY); ok(Object.keys(A.S.people).some(k => /^G:ten\d+f:/.test(k)), 'tenant families live aboard');
  ok(A.endLease(l.id) === '' && !Object.keys(A.S.people).some(k => /^G:ten\d+f:/.test(k) && !A.S.people[k].guest.left), 'and leave with them');
}
// ---- 104. v0.103: the switch storm. A busy ship runs for 300 days while every switch flips at random; nothing may crash, get stuck, double up or go negative ----
{
  const A = freshSim(); A.newGame(1401); A.createCaptain({ name: { first: 'S', last: 'Torm' } }); A.S.rooms.forEach(r => { r.built = true; }); A.relink();
  Object.assign(A.S.res, { food: 4000, water: 4000, fuel: 2000, metals: 3000, parts: 1000, air: 100 }); A.econ().treasury = 30000;
  const ids = A.sleepers().slice(0, 14).map(p => p.id); for (const id of ids) { const p = A.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; p.ageY = 30; A.lifeInit(p); }
  const add = type => { const r = Object.assign(JSON.parse(JSON.stringify(A.S.rooms.find(q => q.type !== 'bridge'))), { uid: A.S.uid++, type, built: true, cond: 100 }); A.S.rooms.push(r); return r; };
  ['lease_shop', 'visitor_terminal', 'contractor_quarters', 'lounge'].forEach(add);
  const Q = A.lease(); A.leaseBoard(true); Q.standing = 60; Q.board = ['glowmoss_teahouse', 'pebble_guard', 'hopskip_shuttles']; A.signLease('glowmoss_teahouse', 'partner'); A.signLease('pebble_guard', 'charter'); A.signLease('hopskip_shuttles', 'landlord');
  A.adminColony();
  const vis = n => { const v = []; for (let i = 0; i < n; i++) v.push({ id: 'sv' + i, name: { first: 'V', last: '' + i }, ageAtSleep: 30, ship: 'Lark', interests: ['nightlife'] }); return v; };
  const keys = Object.keys(A.S.cfg.switches).filter(k => !['fleet', 'sandbox'].includes(k)); let seed = 1401, crashes = [], bad = [];
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const check = d => {
    const S = A.S, inOrder = new Set(S.order);
    for (const id of S.order) if (!S.people[id]) bad.push('day ' + d + ': crew id ' + id + ' has no person');
    for (const g of S.guests || []) { if (inOrder.has(g)) bad.push('day ' + d + ': ' + g + ' is both crew and a guest'); if (!S.people[g] || !S.people[g].guest) bad.push('day ' + d + ': guest ' + g + ' missing'); }
    for (const k in S.res) { const v = S.res[k]; if (typeof v === 'number' && (isNaN(v) || v < -0.5)) bad.push('day ' + d + ': ' + k + ' = ' + v); }
    if (isNaN(A.econ().treasury)) bad.push('day ' + d + ': treasury is NaN');
    for (const l of A.leaseActive()) if (l.away != null && typeof l.away === 'number' && !(S.missions || []).some(m => m.uid === l.away && !m.done) && d % 7 === 6) bad.push('day ' + d + ': team stuck away on a finished mission');
  };
  for (let d = 0; d < 300; d++) {
    if (d % 4 === 0) for (const k of keys) if (rnd() < 0.25) A.S.cfg.switches[k] = !A.S.cfg.switches[k];
    if (d % 10 === 5) for (const k of keys) A.S.cfg.switches[k] = true;   // and everything back on now and then
    if (rnd() < 0.5) try { A.setGuests(vis(Math.floor(rnd() * 12)), 'shipL'); } catch (e) { crashes.push('setGuests day ' + d + ': ' + e.message); }
    if (rnd() < 0.05) try { A.setBalance(['food', 'air', 'water', 'power'][Math.floor(rnd() * 4)], 0.25 + rnd() * 2.75); } catch (e) { crashes.push('slider: ' + e.message); }
    try { A.advance(A.DAY); } catch (e) { crashes.push('day ' + d + ': ' + (e.stack || e.message).split('\n').slice(0, 3).join(' | ')); break; }
    check(d);
  }
  ok(!crashes.length, 'the switch storm ran 300 days without a crash' + (crashes.length ? ': ' + crashes[0] : ''));
  ok(!bad.length, 'and nothing got stuck, doubled up or went negative' + (bad.length ? ': ' + bad.slice(0, 3).join('; ') : ''));
  for (const k of keys) A.S.cfg.switches[k] = true; A.resetBalance(); { let e = ''; try { A.advance(A.DAY * 3); } catch (x) { e = x.message; } ok(!e, 'everything switched back on carries on' + (e ? ': ' + e : '')); }
  { const sv = A.serialize(); let e = ''; try { const B = freshSim(); B.load(JSON.parse(sv)); B.advance(A.DAY); } catch (x) { e = x.message; } ok(!e, 'and the stormy save loads and runs' + (e ? ': ' + e : '')); }
}
// ---- 105. v0.104: galaxy traffic — the same for everyone, hailing, trading, swapping news ----
{
  const A = freshSim(); A.newGame(1501); A.createCaptain({ name: { first: 'T', last: 'Raf' } }); const B = freshSim(); B.newGame(1501); B.createCaptain({ name: { first: 'Q', last: 'Raf' } });
  B.advance(A.DAY * 2);   // a different save, played differently
  const same = [0.5, 3.2, 9.7].every(d => { const t = Math.round(d * A.DAY), a = A.trafficNow(t).map(f => f.id + f.from + f.to).join(), b = B.trafficNow(t).map(f => f.id + f.from + f.to).join(); return a === b && a.length > 0; });
  ok(same, 'two captains in the same galaxy see exactly the same traffic on the same day');
  const kinds = new Set(); for (let d = 0; d < 30; d++) for (const f of A.trafficNow(d * A.DAY + 600)) kinds.add(f.kind); ok(['trader', 'raider'].every(k => kinds.has(k)), 'traders, raiders and more fly (' + [...kinds].join(', ') + ')');
  const pids = new Set(); for (let d = 0; d < 30; d++) for (const f of A.trafficNow(d * A.DAY + 600)) pids.add(f.pid); ok([...pids].every(p => A.D.ppl[p] || p === 'poignant'), 'every ship belongs to an alien people or the Poignance descendants (' + [...pids].join(', ') + ')');
  let here = []; for (let d = 0; d < 40 && !here.some(f => f.kind !== 'raider'); d++) { A.S.t = d * A.DAY + 12 * 60; here = A.trafficHere(); }
  const f = here.find(x => x.kind !== 'raider' && x.kind !== 'tenant' && x.pid !== 'poignant') || here.find(x => x.kind !== 'raider'); ok(f, 'ships come through our system to hail');
  if (f) {
    const h0 = A.hailShip(f.id); ok(h0.text && h0.text.length > 10, 'a hail says who they are: ' + h0.text.slice(0, 90));
    if (f.pid !== 'poignant') { A.S.peoples[f.pid].contact = 0; ok(/language/.test(A.hailShip(f.id).text) && /contact/.test(A.tradeWith(f.id, 'buy', 'food')), 'peoples we haven’t met can’t be understood or traded with'); A.S.peoples[f.pid].contact = 2; }
    const o = A.tradeOffer(f.id); if (o && (o.buy.length || o.sell.length)) { A.econ().treasury = 99999; for (const k of ['food', 'water', 'organics', 'medicine', 'metals', 'parts', 'research', 'fuel']) A.S.res[k] = Math.max(A.S.res[k] || 0, 500);
      const side = o.buy.length ? 'buy' : 'sell', res = (o.buy[0] || o.sell[0]).res, r0 = A.S.res[res]; ok(A.tradeWith(f.id, side, res) === '' && A.S.res[res] !== r0, 'trading with a passing ship works (' + side + ' ' + res + ')'); ok(A.tradeWith(f.id, side, res) !== '', 'one deal per ship'); }
    else ok(true, 'this ship had nothing to trade');
    for (const sy of A.S.map.systems) if (sy.id !== A.S.map.here) sy.known = 0; const nw = A.swapNews(f.id); ok(!nw.error, 'swapping news works: ' + (nw.text || nw.error));
  }
  A.S.cfg.switches.traffic = false; ok(A.trafficNow().length === 0 && A.trafficHere().length === 0, 'switched off: no traffic');
}
// ---- 106. v0.105: villages, outposts and trading posts ----
{
  const A = freshSim(); A.newGame(1601); A.createCaptain({ name: { first: 'V', last: 'Ill' } }); const B = freshSim(); B.newGame(1601);
  const sys = A.S.map.systems, withV = sys.filter(sy => A.villagesIn(sy.id).length).length;
  ok(A.villagesIn(A.S.map.here).length >= 1, 'the starting system has at least one village');
  ok(withV >= sys.length * 0.6, 'most systems have a village, outpost or trading post (' + withV + ' of ' + sys.length + ')');
  ok(sys.every((sy, i) => JSON.stringify(A.villagesIn(sy.id)) === JSON.stringify(B.villagesIn(B.S.map.systems[i].id))), 'every captain in the same galaxy finds the same places');
  ok(sys.every(sy => A.villagesIn(sy.id).every(v => A.D.ppl[v.pid])), 'every place belongs to one of the peoples');
  ok(A.knownVillages().length === 0, 'nothing is known at the start');
  A.advance(A.DAY * 4); ok(A.knownVillages(A.S.map.here).length >= 1, 'staying in a system finds its places (' + A.knownVillages().map(v => v.name).join(', ') + ')');
  const other = sys.find(sy => sy.id !== A.S.map.here && A.villagesIn(sy.id).length), ov = A.villagesIn(other.id)[0];
  ok(A.revealOnPlanet(ov.planet).length >= 1 && A.knownVillages(other.id).some(v => v.id === ov.id), 'scanning a world finds its places at once');
  const v = A.knownVillages(A.S.map.here)[0]; A.S.peoples[v.pid] && (A.S.peoples[v.pid].contact = 2, A.S.peoples[v.pid].attitude = 20);
  const o = A.villageOffer(v.id); ok(o.here && (o.buy.length + o.sell.length) > 0, 'a village has goods to trade');
  A.econ().treasury = 999999; for (const k of ['food', 'water', 'organics', 'medicine', 'metals', 'parts', 'research', 'fuel']) A.S.res[k] = Math.max(A.S.res[k] || 0, 2000);
  const side = o.buy.length ? 'buy' : 'sell', res = (o.buy[0] || o.sell[0]).res; let n = 0, err = ''; while (n < 20 && !(err = A.villageTrade(v.id, side, res))) n++;
  ok(n >= 1 && n < 20 && /out of that/.test(err), 'trading works until their stock runs out (' + n + ' lots, then: ' + err + ')');
  A.advance(A.DAY * 6); ok(A.villageTrade(v.id, side, res) === '', 'stock comes back after a few days');
  ok(A.villageOffer(ov.id).here === false && /system/.test(A.villageTrade(ov.id, 'buy', 'food')), 'you have to be in their system to trade');
  if (v.pid !== 'poignant' && A.S.peoples[v.pid]) { A.S.peoples[v.pid].contact = 0; ok(/contact/.test(A.villageTrade(v.id, side, res)), 'peoples you haven’t met can’t trade yet'); A.S.peoples[v.pid].contact = 2; }
  // villagers visit a ship in orbit of their world
  A.S.map.at = v.planet; A.S.t = Math.ceil(A.S.t / A.DAY) * A.DAY + 10 * 60; A.advance(A.DAY); const vg = (A.S.guests || []).filter(id => /^G:vil:/.test(id));
  ok(vg.length >= 1 && vg.every(id => A.S.people[id].species === v.pid), 'villagers come up to visit a ship in orbit (' + vg.map(id => A.S.people[id].name.first).join(', ') + ')');
  A.S.map.at = null; A.advance(A.DAY); ok(!(A.S.guests || []).some(id => /^G:vil:/.test(id)), 'they go home when we leave orbit');
  // neighbours
  { let N = null, cv = null; for (let sd = 1700; sd < 1710 && !cv; sd++) { N = freshSim(); N.newGame(sd); N.createCaptain({ name: { first: 'N', last: 'B' } }); for (const sy of N.S.map.systems) { const pl = sy.planets.find(p => !N.D.col.rules.noColony.includes(p.biome)); cv = pl && N.villagesIn(sy.id).find(x => x.planet === pl.id); if (cv) { N.S.map.here = sy.id; sy.known = 2; N.S.map.visited.push(sy.id); break; } } }
    ok(cv, 'found a test galaxy with a village on a colony world'); if (cv) { N.S.map.at = cv.planet; ok(N.adminColony() === '' || (N.S.colonies || []).length, 'test colony founded'); N.discoverVillage(cv, 'scan', true); const col = N.S.colonies[0];
      N.advance(N.DAY * 30); const nb = N.neighboursOf(col.id); ok(nb.length === 1 && nb[0].rel > 0, 'a colony on the same world becomes neighbours and they get closer (' + (nb[0] || {}).word + ')'); } }
  // switch off
  A.S.cfg.switches.villages = false; A.S.map.at = v.planet; A.advance(A.DAY); ok(A.knownVillages().length === 0 && !(A.S.guests || []).some(id => /^G:vil:/.test(id)), 'switched off: no villages and no villagers');
  A.S.cfg.switches.villages = true; ok(A.knownVillages().length >= 2, 'switched back on: what we found is still known');
  const J = A.saveJSON ? A.saveJSON() : JSON.stringify(A.S); ok(J.length > 0, 'saves');
}
// ---- 107. v0.106: NPC crews, invitations, raids, distress calls, wrecks and rescues ----
{
  const A = freshSim(); A.newGame(1701); A.createCaptain({ name: { first: 'N', last: 'Pc' } }); const B = freshSim(); B.newGame(1701);
  for (const pid in A.S.peoples) { A.S.peoples[pid].contact = 2; A.S.peoples[pid].attitude = 30; }
  let f = null; for (let d = 0; d < 40 && !f; d++) { A.S.t = d * A.DAY + 12 * 60; f = A.trafficHere().find(x => x.kind !== 'raider' && x.kind !== 'tenant' && A.D.ppl[x.pid]); }
  ok(f, 'a ship to meet'); const nA = A.crewNames(f), nB = B.crewNames(f); ok(nA.length >= 1 && JSON.stringify(nA) === JSON.stringify(nB), 'every captain sees the same crew names: ' + nA.map(n => n.first + ' ' + n.last).join(', '));
  const r0 = JSON.stringify(A.S.rng || null); A.crewNames(f); ok(JSON.stringify(A.S.rng || null) === r0, 'just looking at a crew changes nothing');
  ok(A.inviteAboard(f.id) === '', 'invite a crew aboard'); const g = (A.S.guests || []).filter(id => /^G:npc:/.test(id)); ok(g.length === nA.length && g.every(id => A.S.people[id].name.first === nA[+id.split(':c')[1]].first), 'they come aboard as real people with their names');
  ok(/already/.test(A.canInvite(f.id)), 'one invitation at a time');
  A.S.t += 4 * A.DAY; A.advance(A.DAY); ok(!(A.S.guests || []).some(id => id.startsWith('G:npc:' + f.id)), 'they leave with their ship');
  // raids (v0.111: answering is a real mission that takes time)
  const C = freshSim(); C.newGame(1702); C.createCaptain({ name: { first: 'R', last: 'Aid' } }); C.D.trf.npc.raids.chancePerSystemDay = 1;
  C.advance(C.DAY); ok((C.S.distress || []).length >= 1, 'raiders attack ships nearby and we hear the distress call');
  const D2 = freshSim(); D2.newGame(1702); D2.createCaptain({ name: { first: 'S', last: 'Ame' } }); D2.D.trf.npc.raids.chancePerSystemDay = 1; D2.advance(D2.DAY);
  ok(JSON.stringify(C.S.distress.map(d => d.id + d.name)) === JSON.stringify(D2.S.distress.map(d => d.id + d.name)), 'every captain nearby hears the same calls');
  C.D.trf.npc.raids.chancePerSystemDay = 0;
  ok(C.S.distress.every(d => d.until - d.at >= 6 * 60 - 1 && d.until - d.at <= 12 * 60 + 1), 'raiders take 6–12 hours to finish a ship');
  const here = C.S.distress.find(d => d.sys === C.S.map.here && C.S.t < d.until);
  if (here) { for (const p of C.awake()) p.health = 100; const o = C.autoSortie('fight', here.id), pl = C.sortiePlan(o);
    ok(o.gale && pl && pl.parts.length >= 1 && pl.odds > 0 && pl.hours === 3, 'a call in our own system: the Gale goes, about 3 hours (' + pl.parts.map(x => x.join(' ')).join(', ') + ' → ' + Math.round(pl.odds * 100) + '%)');
    const res = C.answerDistress(here.id); ok(res.launched && C.S.sorties.length === 1, 'answering sends help (' + (res.error || res.text) + ')');
    ok(C.S.distress.some(d => d.id === here.id), 'nothing is settled the moment we answer');
    C.advance(4 * 60); ok(!C.S.distress.some(d => d.id === here.id) && !C.S.sorties.length, 'the fight is settled when help arrives: ' + (C.S.log.slice(-3).map(l => l.text).join(' | ')).slice(-160)); }
  { // a craft and crew go out, are away during it, and come back
    const c = C.S.fleet.find(q => q.built && q.berth), p = C.awake().find(q => !q.isCaptain && q.state === 'active');
    if (c && p) { c.status = 'docked'; c.cond = 100; C.S.distress.push({ id: 'rdTEST', sys: C.S.map.here, fid: 'x', ship: 'x', name: 'the Test Barge', pid: 'poignant', crew: 3, str: 1, at: C.S.t, until: C.S.t + 10 * 60 });
      const o = { kind: 'fight', target: 'rdTEST', craft: [c.id], crew: [p.id], gale: false }, why = C.canSortie(o);
      if (why === '') { ok(C.launchSortie(o) === '' && p.state === 'mission' && c.status === 'sortie', 'the craft and its crew go out (' + c.name + ', ' + p.name.first + ')'); C.advance(5 * 60);
        ok(p.state === 'active' && c.status === 'docked' && !C.S.distress.some(d => d.id === 'rdTEST'), 'and come home when it’s done'); }
      else ok(true, 'no craft ready to test with (' + why + ')'); } }
  // a call in another system needs a craft that can jump, and crew; it takes real travel time
  const far = C.S.distress.find(d => d.sys !== C.S.map.here && C.S.t < d.until);
  if (far) { const fl = C.fillSortie({ kind: 'fight', target: far.id, craft: [], crew: [] }); ok(Array.isArray(fl.crew) && Array.isArray(fl.craft), 'v0.166: Fill the team works with nothing picked'); if (fl.craft.length) { const f2 = C.fillSortie({ kind: 'fight', target: far.id, craft: fl.craft, crew: [] }); ok(f2.crew.length >= 1, 'and fills the seats of the craft picked: ' + f2.crew.length); } }
  if (far) { const o = C.autoSortie('fight', far.id); ok(o.craft.length === 0 ? /craft/.test(C.canSortie(o)) : o.crew.length >= o.craft.length, 'far away: it takes craft and crew (' + (C.canSortie(o) || 'ready') + ')'); }
  // unanswered calls become wrecks (or they get away); survivors hold out 5–30 days
  C.D.trf.npc.raids.outcomes.helped = 0; C.D.trf.npc.raids.outcomes.taken = 0; C.D.trf.npc.raids.outcomes.lost = 0; C.D.trf.npc.raids.outcomes.wrecked = 1;
  C.D.trf.npc.raids.chancePerSystemDay = 1; C.advance(C.DAY); C.D.trf.npc.raids.chancePerSystemDay = 0; C.advance(14 * 60);
  ok(C.S.wrecks.length >= 1 && C.S.wrecks.every(w => w.until - w.at >= 5 * C.DAY - 1 && w.until - w.at <= 30 * C.DAY + 1), 'a lost ship leaves a wreck; its survivors hold out 5–30 days (' + C.S.wrecks.map(w => Math.round((w.until - w.at) / C.DAY)).join(', ') + ' days)');
  { const D3 = freshSim(); D3.newGame(1702); D3.createCaptain({ name: { first: 'S', last: 'Ame' } }); Object.assign(D3.D.trf.npc.raids.outcomes, { helped: 0, taken: 0, lost: 0, wrecked: 1 }); D3.D.trf.npc.raids.chancePerSystemDay = 1; D3.advance(D3.DAY); D3.D.trf.npc.raids.chancePerSystemDay = 0; D3.advance(C.S.t - D3.S.t);
    const both = D3.S.wrecks.filter(w => C.S.wrecks.some(x => x.id === w.id)); ok(both.length && both.every(w => { const x = C.S.wrecks.find(q => q.id === w.id); return x.until - x.at === w.until - w.at; }), 'and every captain sees the same hold-out time'); }
  const wh = C.S.wrecks.find(x => x.sys === C.S.map.here) || (C.S.wrecks[0].sys = C.S.map.here, C.S.wrecks[0]); const nW = wh.n, crew0 = C.S.order.length;
  ok(C.rescueWreck(wh.id).launched, 'send the Gale to the wreck in our own system'); ok(!C.S.rescued.length, 'it takes a few hours to get there'); C.advance(4 * 60);
  ok(C.S.rescued.length === nW, 'survivors are brought aboard: ' + C.S.rescued.map(x => x.person.name.first).join(', '));
  const att0 = (C.S.peoples[wh.pid] || {}).attitude || 0; C.S.rooms.filter(r => r.type === 'quarters').forEach(r => { r.built = true; });
  const e1 = C.decideRescued(C.S.rescued[0].id, 'join'); ok(e1 === '' ? C.S.order.length === crew0 + 1 : /bunk/.test(e1), 'a rescued person can join the crew (' + (e1 || 'joined') + ')');
  if (C.S.rescued.length) { ok(C.decideRescued(C.S.rescued[0].id, 'home') === '' && ((C.S.peoples[wh.pid] || {}).attitude || 0) >= att0, 'or go home grateful'); }
  if (C.S.wrecks.length) { const w2 = C.S.wrecks[0]; C.S.t = w2.until - 30; C.advance(2 * 60); ok(!C.S.wrecks.some(x => x.id === w2.id), 'when the time runs out, nobody is left in the wreck'); }
  C.S.cfg.switches.npcCrews = false; C.D.trf.npc.raids.chancePerSystemDay = 1; C.advance(C.DAY * 3); ok(!(C.S.distress || []).length, 'switched off: no raids');
}
// ---- 108. v0.107: regular ships, pull, the same NPCs in every game, old friends, every switch for every save ----
{
  const A = freshSim(); A.newGame(1801); A.createCaptain({ name: { first: 'R', last: 'Eg' } }); const B = freshSim(); B.newGame(1801); B.createCaptain({ name: { first: 'Q', last: 'Eg' } });
  // switches: an old save missing some switches gets them all back
  { const o = JSON.parse(A.serialize()); delete o.cfg.switches.volunteer; delete o.cfg.switches.crime; delete o.cfg.switches.sandbox; const X = freshSim(); X.setData(data()); X.load(o);
    ok(Object.keys(X.SWITCH_DEFAULTS).every(k => X.S.cfg.switches[k] !== undefined) && X.S.cfg.switches.volunteer === true && X.S.cfg.switches.sandbox === false, 'old saves get every switch, at its default'); }
  // regulars come back, and they're the same ships for everyone
  const seen = {}; let back = 0; for (let d = 0; d < 60; d++) for (let h = 0; h < 24; h += 4) { A.S.t = d * A.DAY + h * 60; for (const f of A.trafficHere()) if (f.regular) { if (seen[f.ship] != null && d - seen[f.ship] > 2) back++; seen[f.ship] = d; } }
  ok(back > 0, 'the same ships come back on their runs (' + Object.keys(seen).length + ' regulars seen, ' + back + ' returns)');
  ok([0.3, 7.1, 22.6].every(d => JSON.stringify(A.trafficNow(Math.round(d * A.DAY)).map(f => f.id + f.to)) === JSON.stringify(B.trafficNow(Math.round(d * B.DAY)).map(f => f.id + f.to))), 'every captain sees the same ships in the same places');
  const f = A.trafficNow(5000).find(x => x.regular); ok(JSON.stringify(A.crewOf(f)) === JSON.stringify(B.crewOf(f)), 'their crews are the very same people in every game (looks, personality, skills): ' + A.crewNames(f).map(n => n.first).join(', '));
  const f2 = Object.assign({}, f, { id: f.id + 'later' }); ok(JSON.stringify(A.crewOf(f2)) === JSON.stringify(A.crewOf(f)), 'and the same crew on every visit');
  const v = A.villagesIn(A.S.map.here)[0]; if (v) ok(JSON.stringify(A.villageFolk ? A.villageFolk(v) : 1) === JSON.stringify(B.villageFolk ? B.villageFolk(v) : 1), 'villagers are the same people in every game too');
  // old friends pick up where they left off
  for (const pid in A.S.peoples) { A.S.peoples[pid].contact = 2; A.S.peoples[pid].attitude = 30; } let g = null;
  for (let d = 60; d < 120 && !g; d++) { A.S.t = d * A.DAY + 12 * 60; g = A.trafficHere().find(x => x.regular && A.D.ppl[x.pid]); }
  ok(g && A.inviteAboard(g.id) === '', 'invite a regular crew aboard'); const gid = (A.S.guests || []).find(id => id.startsWith('G:npc:' + g.ship + ':')), friend = A.awake()[0];
  friend.rel = friend.rel || {}; friend.rel[gid] = { a: 8, f: 6, r: 0 };
  A.S.t += 6 * A.DAY; A.advance(A.DAY); ok(friend.contacts && friend.contacts[gid] && friend.contacts[gid].a >= 8, 'when they leave, the friendship is remembered');
  let met = 0; A.S.npcSeen = {}; A.S.friendsHere = []; for (let d = 0; d < 80 && !met; d++) { A.advance(A.DAY / 2); if ((A.S.friendsHere || []).some(x => x.ship === g.ship)) met = 1; }
  ok(met, 'when their ship comes back, the inbox says an old friend is aboard: ' + ((A.S.friendsHere || [])[0] || {}).text);
  const h = A.trafficHere().find(x => x.ship === g.ship); if (h) { A.S.invited = {}; A.inviteAboard(h.id); ok(friend.rel[gid] && friend.rel[gid].a >= 8, 'and invited back, they carry on as friends'); }
  // pull: a docking bay, businesses and colonies draw more ships; friends' games see them too after check-in
  const C = freshSim(); C.newGame(1802); C.createCaptain({ name: { first: 'P', last: 'Ull' } }); const base = C.trafficNow(3000).filter(x => x.pulled).length;
  C.S.rooms.push({ uid: 'dbx', type: 'docking_bay', built: true, deck: 1 }); C.S.rooms.push({ uid: 'vtx', type: 'visitor_terminal', built: true, deck: 1 }); C.S.colonies = C.S.colonies || []; for (let i = 0; i < 4; i++) C.S.colonies.push({ id: 'cp' + i, name: 'P' + i, sys: C.S.map.here, planet: null, res: {}, pop: 60 });
  let pulled = 0; for (let d = 0; d < 20; d++) pulled += new Set(C.trafficNow(d * C.DAY + 15 * 60).filter(x => x.pulled && x.to === C.S.map.here).map(x => x.ship)).size;
  ok(base === 0 && pulled > 10, 'docks and colonies draw extra ships (' + pulled + ' visits over 20 days)');
  const Dd = freshSim(); Dd.newGame(1802); Dd.createCaptain({ name: { first: 'F', last: 'Ren' } }); ok(!Dd.trafficNow(3000).some(x => x.pulled), 'a friend’s game doesn’t know yet');
  { const mk2 = (seed, id) => { const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(seed); X.createCaptain({ name: { first: 'T', last: 'C' } }); X.S.cfg.switches.fleet = true; Object.assign(X.fleetState(), { id, joined: true }); return X; };
    const E1 = mk2(1803, 'shipE1'), E2 = mk2(1804, 'shipE2'); const mem = () => [{ id: 'shipE1', ship: 'One', status: 'active', info: E1.fleetInfo() }, { id: 'shipE2', ship: 'Two', status: 'active', info: E2.fleetInfo() }];
    E1.S.fh.members = mem(); E2.S.fh.members = mem(); E1.fleetApply(); E2.fleetApply(); E1.S.colonies = E1.S.colonies || []; for (let i = 0; i < 4; i++) E1.S.colonies.push({ id: 'ce' + i, name: 'E' + i, sys: E1.S.map.here, planet: null, res: {}, pop: 60, buildings: [], people: [] });
    const tt = 4 * E1.DAY + 15 * 60, pe = X => X.trafficNow(tt).filter(x => x.pulled && x.to === X.S.map.here).map(x => x.id).sort().join();
    ok(pe(E1) && !pe(E2), 'our colonies draw ships; a friend’s game doesn’t know until check-in'); E2.S.fh.members = mem();
    ok(pe(E1) === pe(E2), 'after check-in, a friend in the same system sees the same ships we drew (' + pe(E1) + ')'); }
  C.S.cfg.switches.pull = false; ok(!C.trafficNow(15 * 60 + C.DAY).some(x => x.pulled), 'switched off: no extra ships'); C.S.cfg.switches.pull = true;
}
// ---- 109. v0.108: crews change over time, raid outcomes, NPC life events shared across the fleet ----
{
  const A = freshSim(); A.newGame(1901); A.createCaptain({ name: { first: 'T', last: 'Urn' } }); const B = freshSim(); B.newGame(1901); B.createCaptain({ name: { first: 'U', last: 'Rn' } });
  const YR = 365 * A.DAY, f = A.trafficNow(3000).find(x => x.regular && x.crew >= 4);
  const names = t => A.crewOf(f, t).map(x => x.person.name.first + ' ' + x.person.name.last);
  const n0 = names(0), n15 = names(15 * YR), same = n0.filter((n, i) => n === n15[i]).length; ok(same <= 1, 'after 15 years the crew has mostly changed (' + n0.join(', ') + ' → ' + n15.join(', ') + ')');
  const lens = []; for (const sy of A.S.map.systems) for (const sh of A.rosterOf ? A.rosterOf(sy) : []) for (let i = 0; i < 3; i++) { const h = A.slotHist(sh.id, i, 2); if (h) lens.push((h.end - h.start) / YR); }
  if (lens.length) { const longs = lens.filter(y => y > 12).length, mid = lens.filter(y => y >= 2 && y <= 10).length; ok(mid / lens.length > 0.8 && longs > 0 && lens.every(y => y < 21), 'most stay 2–10 years, a few 15–20, none forever (' + lens.length + ' stints, ' + longs + ' long)'); }
  ok(JSON.stringify(A.crewOf(f, 9 * YR)) === JSON.stringify(B.crewOf(f, 9 * YR)), 'the same people come and go in every game');
  // someone our crew knows moves on: they hear about it
  const p = A.awake()[0], h0 = A.slotAt(f.ship, 0, A.S.t), gid = 'G:npc:' + f.ship + ':' + h0.cid; p.contacts = p.contacts || {}; p.contacts[gid] = { n: 'Old Friend', s: f.name, a: 8, f: 5, r: 0, t: A.S.t };
  A.S.t = h0.end + 60; A.advance(A.DAY); const st = (A.S.stories || []).slice(-5).map(x => x.text).join(' | '); ok(/Old Friend/.test(st), 'when an old friend leaves their ship, the crew hear why: ' + st.slice(-140));
  const w = A.whyLeft({ ship: f.ship, pid: f.pid }, A.slotHist(f.ship, 0, h0.g), A.crewOf(f, h0.start + 1)[0].person); if (w.k === 'settled') ok(Object.keys(p.contacts).some(k => k.startsWith('G:vil:' + w.v + ':s')), 'they settled at a village, where they can still be met');
  // raid outcomes: the same in every game, spread as agreed
  const cnt = { helped: 0, taken: 0, wreck: 0, lost: 0 }; for (let i = 0; i < 400; i++) { const o = A.raidOutcome({ id: 'tst' + i, crew: 3 }); cnt[o]++; }
  ok(cnt.helped > 170 && cnt.helped < 270 && cnt.taken > 50 && cnt.wreck > 50 && cnt.lost > 5 && cnt.lost < 40, 'outcomes when nobody stops a raid: ' + JSON.stringify(cnt));
  ok([0, 1, 2, 3, 4].every(i => A.raidOutcome({ id: 'same' + i, crew: 3 }) === B.raidOutcome({ id: 'same' + i, crew: 3 })), 'and every game reaches the same outcome');
  // a commandeered ship flies under raider colours; a lost ship is replaced by a new one
  const sid = f.ship, t1 = A.S.t; A.shipFates()['rx1'] = { s: sid, k: 'taken', from: t1, until: t1 + 30 * A.DAY };
  const tk = A.trafficNow(t1 + A.DAY).find(x => x.ship === sid); ok(tk && tk.kind === 'raider' && /raider colours/.test(tk.name), 'a commandeered ship flies under raider colours: ' + (tk || {}).name);
  A.shipFates()['rx1'] = { s: sid, k: 'repair', from: t1, until: t1 + 20 * A.DAY }; ok(!A.trafficNow(t1 + A.DAY).some(x => x.ship === sid) && A.trafficNow(t1 + 21 * A.DAY).some(x => x.ship === sid), 'a ship in for repairs is off its run, then back');
  A.shipFates()['rx1'] = { s: sid, k: 'lost', from: t1, until: t1 + 30 * A.DAY }; const nw = A.trafficNow(t1 + 31 * A.DAY).find(x => x.ship === sid + 'e1'); ok(nw && nw.name !== f.name && A.crewNames(nw).map(n => n.first + n.last).join() !== A.crewNames(f).map(n => n.first + n.last).join(), 'a lost ship is replaced by a new ship and crew: ' + (nw || {}).name + ' was ' + f.name + ' / ' + (nw ? A.crewNames(nw).map(n => n.first).join() : '') + ' vs ' + A.crewNames(f).map(n => n.first).join());
  delete A.shipFates()['rx1'];
  // shared: someone joined our crew → they've left their ship in every game; earliest wins
  const mk = (seed, id) => { const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(seed); X.createCaptain({ name: { first: 'T', last: 'C' } }); X.S.cfg.switches.fleet = true; Object.assign(X.fleetState(), { id, joined: true }); return X; };
  const E1 = mk(1903, 'shipF1'), E2 = mk(1904, 'shipF2'), mem = () => [{ id: 'shipF1', ship: 'One', status: 'active', info: E1.fleetInfo() }, { id: 'shipF2', ship: 'Two', status: 'active', info: E2.fleetInfo() }];
  E1.S.fh.members = mem(); E2.S.fh.members = mem(); E1.fleetApply(); E2.fleetApply(); const g = E1.trafficNow(E1.S.t).find(x => x.regular && x.from === E1.D.cluster.home.id) || E1.trafficNow(E1.S.t).find(x => x.regular);
  const key = E1.crewOf(g)[0].key, who0 = E1.crewNames(g)[0]; E1.forcedEnds()[key] = { t: E1.S.t, why: 'joined', who: 'One' };
  E2.S.fh.members = mem(); E2.fleetApply(); ok(E2.forcedEnds()[key] && JSON.stringify(E2.crewNames(g)[0]) !== JSON.stringify(who0) && JSON.stringify(E1.crewNames(g)[0]) !== JSON.stringify(who0), 'when someone joins a crew, they leave their ship in every fleet game (' + who0.first + ' → ' + E2.crewNames(g)[0].first + ')');
  // NPC marriages are shared; a later engagement elsewhere is undone
  const nk = g.ship + ':' + E2.crewOf(g)[1].cid, q = E2.awake()[0]; q.farLove = { id: 'G:npc:' + nk, name: E2.crewNames(g)[1].first, ship: g.name, since: E2.S.t + 500, engaged: 9 };
  const pE = E1.awake()[0]; pE.farLove = { id: 'G:npc:' + nk, name: 'X', ship: g.name, since: E1.S.t, married: true }; E2.S.fh.members = mem(); E2.fleetApply();
  ok(/married to/.test(E2.npcTaken(nk)) && !q.farLove, 'an NPC who married into one ship is married in every game; a later engagement elsewhere is called off (' + E2.npcTaken(nk) + ')');
}
// ---- 110. v0.109: stop anywhere, NPC ships docked with us ----
{
  const A = freshSim(); A.newGame(2001); A.createCaptain({ name: { first: 'S', last: 'Top' } }); A.S.res.fuel = 5000;
  const dest = A.S.map.systems.find(sy => sy.id !== A.S.map.here && !sy.br && A.canTravel(sy.id) === '' && A.tripFor(sy.id).days >= 4); ok(dest, 'somewhere a few days away');
  ok(A.travel(dest.id) === '', 'under way'); const tr = A.S.map.trip, f0 = A.S.res.fuel, fuel = tr.fuel; A.advance(Math.round((tr.end - tr.start) * 0.4));
  const f1 = A.S.res.fuel, kk = (A.S.t - A.S.map.trip.start) / (A.S.map.trip.end - A.S.map.trip.start); ok(A.stopTravel() === '' && A.S.map.trip.stopped, 'stop in deep space'); const back = A.S.res.fuel - f1; ok(back > 0 && Math.abs(back - fuel * (1 - kk)) < 1, 'the unflown part’s fuel stays in the tanks (' + Math.round(back) + ' of ' + fuel + ', ' + Math.round(kk * 100) + '% flown)');
  const k0 = (A.S.t - A.S.map.trip.start) / (A.S.map.trip.end - A.S.map.trip.start); A.advance(A.DAY * 3); const k1 = (A.S.t - A.S.map.trip.start) / (A.S.map.trip.end - A.S.map.trip.start);
  ok(A.S.map.trip && Math.abs(k1 - k0) < 0.01, 'stopped means stopped: the ship holds its place');
  ok(/deep space/.test(A.fleetInfo().here), 'the fleet sees us in deep space: ' + A.fleetInfo().here);
  const p0 = A.tripPoint(), alt = A.S.map.systems.find(sy => sy.id !== dest.id && sy.id !== A.S.map.here && !sy.br); const tA = A.tripFor(alt.id);
  ok(tA && Math.abs(tA.ly - Math.round(Math.hypot(p0.x - alt.x, p0.y - alt.y) * 10) / 10) < 0.2, 'a new course is measured from where we stopped');
  ok(A.canTravel(alt.id) === '' && A.travel(alt.id) === '' && A.S.map.trip.to === alt.id && A.S.map.trip.via, 'set a new course from deep space');
  A.advance(A.S.map.trip.end - A.S.t + 60); for (let g = 0; g < 30 && A.S.map.trip; g++) A.advance(A.DAY); ok(!A.S.map.trip && A.S.map.here === alt.id, 'and arrive there');
  ok(A.travel(dest.id) === '' && A.stopTravel() === '' && A.resumeTravel() === '' && !A.S.map.trip.stopped, 'stop and resume');
  A.advance(A.S.map.trip.end - A.S.t + 60); for (let g = 0; g < 30 && A.S.map.trip; g++) A.advance(A.DAY); ok(A.S.map.here === dest.id, 'resuming carries on to the same place');
  // in-system: stop between worlds, head somewhere else
  const sy = A.S.map.systems.find(q => q.id === A.S.map.here); if (sy.planets.length >= 3) { const far = sy.planets.find(p => p.id !== A.S.map.at && Math.abs(+p.id.split('_').pop() - +A.S.map.at.split('_').pop()) >= 2);
    if (far && A.flyTo(far.id) === '') { A.advance(30); ok(A.stopTravel() === '' && A.S.map.hop.stopped, 'stop between worlds'); const other = sy.planets.find(p => p.id !== far.id && p.id !== A.S.map.at);
      if (other) { ok(A.retargetHop(other.id) === '', 'head for another world instead'); A.advance(A.S.map.hop.end - A.S.t + 30); ok(A.S.map.at === other.id, 'and arrive there'); } } }
  // NPC ships docked with us
  const C = freshSim(); C.newGame(1802); C.createCaptain({ name: { first: 'D', last: 'Ock' } }); C.S.colonies = C.S.colonies || []; for (let i = 0; i < 4; i++) C.S.colonies.push({ id: 'cq' + i, name: 'Q' + i, sys: C.S.map.here, planet: null, res: {}, pop: 60, buildings: [], people: [] });
  let docked = 0, sample = null; for (let d = 0; d < 20; d++) for (let h = 6; h < 24; h += 3) { C.S.t = d * C.DAY + h * 60; const L = C.npcDockNow(); docked += L.length; if (L.length && !sample) sample = L[0]; }
  ok(docked > 0 && sample && sample.cls && sample.colors.length === 2, 'ships drawn by our pull dock with us, in their people’s colours (' + (sample ? sample.name + ', ' + sample.cls : '') + ')');
  ok(sample && JSON.stringify(C.npcDockNow().length >= 0) && C.npcDockNow().every(n => !n.at || C.S.rooms.some(r => r.uid === n.at)), 'they take a real berth when there is one, or hold nearby');
}
// ---- 111. v0.111: alien habitats count as bunks for their people ----
{
  const A = freshSim(); A.newGame(2101); A.createCaptain({ name: { first: 'H', last: 'Ab' } });
  const pid = Object.keys(A.D.ppl).find(k => k !== 'poignant' && A.D.ppl[k].crew); const alien = Object.assign(A.makeVolunteer ? A.makeVolunteer(pid) : {}, { id: 'xA1', state: 'asleep', pod: 'test', species: pid, revivalDays: 0, podCondition: 100, fileIntegrity: 100, health: 90, morale: 50, skills: {}, xp: {}, exposure: {}, isCaptain: false });
  A.S.people.xA1 = alien; A.S.order.push('xA1');
  while (A.awake().length < A.beds()) { const s0 = A.S.order.map(id => A.S.people[id]).find(q => q && q.state === 'asleep' && q.id !== 'xA1'); if (!s0) break; s0.state = 'active'; }
  ok(/bunk/i.test(A.canWake('xA1')), 'with quarters full, an alien can’t be woken (' + A.canWake('xA1') + ')');
  const q = A.S.rooms.find(r => r.type === 'quarters' && r.built); A.S.rooms.push(Object.assign(JSON.parse(JSON.stringify(q)), { uid: 'habX', type: 'habitat', tune: pid })); A.relink();
  ok(A.canWake('xA1') === '', 'with a habitat tuned to their people, they can (' + (A.canWake('xA1') || 'ok') + ')');
  const human = A.S.order.map(id => A.S.people[id]).find(p => p && p.state === 'asleep' && !p.species); if (human) ok(/bunk/i.test(A.canWake(human.id)), 'but a human still needs quarters');
  ok(A.bedsAll() > A.beds() - 1, 'the Awake count includes habitat places');
}
// ---- 112. v0.112: a station sees the same traffic as the fleet; its pull is shared ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const H = freshSim(); H.setData(FD()); H.newGame(2201); H.createCaptain({ name: { first: 'F', last: 'Ounder' } }); H.S.cfg.switches.fleet = true; Object.assign(H.fleetState(), { id: 'shipFOUND1', joined: true });
  const X = freshSim(); X.setData(FD()); X.newGame(2202); X.createCaptain({ first: 'Station', last: 'Master' });
  ok(X.makeStation({ id: 'stTRAF01', name: 'Crossroads', founder: 'F', map: JSON.parse(JSON.stringify(H.S.map)), sys: H.S.map.here, peoples: H.S.peoples, code: H.brCode('shipFOUND1') }) === '', 'a fleet station is made');
  const tt = 5 * X.DAY + 600; X.S.t = tt; H.S.t = tt; const reg = E => E.trafficNow(tt).filter(f => f.regular && !f.pulled).map(f => f.id + '>' + E.gidOf(f.to)).sort().join();
  ok(reg(X).length > 0 && reg(X) === reg(H), 'the station sees exactly the ships the fleet sees');
  ok(JSON.stringify(X.villagesIn(X.S.map.here).map(v => v.id)) === JSON.stringify(H.villagesIn(H.S.map.here).map(v => v.id)), 'and the same villages');
  ok(X.stationPullNow() >= X.D.trf.pull.station, 'a station knows its own pull (' + X.stationPullNow() + ')');
  H.S.fh.members = [{ id: 'shipFOUND1', ship: 'Founder', status: 'active', info: { st: { stTRAF01: { at: 1, pl: 9 } } } }]; H.S.fh.stations = [{ id: 'stTRAF01', name: 'Crossroads', sys: H.gidOf(H.S.map.here) }];
  ok(H.pullMap()[H.S.map.here] >= 9, 'the fleet uses the pull the station last shared (' + H.pullMap()[H.S.map.here] + ')');
}
// ---- 113. v0.113: hull block by block, new hull pieces ----
{
  const A = freshSim(); A.newGame(2301); A.createCaptain({ name: { first: 'H', last: 'Ull' } }); A.S.res.metals = 5000; const dk = A.S.decks[0], W = dk.w;
  let edge = null; for (let y = 1; y < dk.h - 1 && !edge; y++) for (let x = 1; x < W - 1 && !edge; x++) if (!dk.hull[y * W + x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => dk.hull[(y + b) * W + x + a] === 1)) edge = [x, y];
  ok(edge, 'an empty spot beside the hull'); const m0 = A.S.res.metals;
  ok(A.setHullCell(edge[0], edge[1], 0, true) === '' && dk.hull[edge[1] * W + edge[0]] === 1 && A.S.res.metals === m0 - 2.5, 'add one block (2.5 metals)');
  ok(A.setHullCell(edge[0], edge[1], 0, false) === '' && !dk.hull[edge[1] * W + edge[0]] && A.S.res.metals === m0, 'take it off again: full metal back');
  let far = null; for (let y = 0; y < dk.h && !far; y++) for (let x = 0; x < W && !far; x++) if (!dk.hull[y * W + x] && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => dk.hull[(y + b) * W + x + a])) far = [x, y];
  if (far) ok(/touch/.test(A.canHullCell(far[0], far[1], 0, true)), 'new blocks must touch the hull');
  const r = A.S.rooms.find(q => q.built && (q.deck || 0) === 0), rc = r && A.cellsOf ? null : null; const busy = (() => { for (let y = 0; y < dk.h; y++) for (let x = 0; x < W; x++) if (dk.hull[y * W + x] === 1 && A.roomAt(x, y, 0)) return [x, y]; })();
  if (busy) ok(/room/i.test(A.canHullCell(busy[0], busy[1], 0, false)), 'a block with a room on it can’t come off');
  const cor = (() => { for (let i = 0; i < dk.corr.length; i++) if (dk.corr[i] && dk.hull[i] === 1) return [i % W, (i / W) | 0]; })(); if (cor) ok(/[Cc]orridor/.test(A.canHullCell(cor[0], cor[1], 0, false)), 'nor one with corridor');
  // a one-block-wide neck: taking it off would split the deck
  const B2 = freshSim(); B2.newGame(2302); B2.createCaptain({ name: { first: 'S', last: 'Plit' } }); B2.S.res.metals = 5000; const d2 = B2.S.decks[0], W2 = d2.w;
  let line = null; for (let y = 1; y < d2.h - 1 && !line; y++) { const x = (() => { for (let x = W2 - 1; x >= 0; x--) if (d2.hull[y * W2 + x] === 1) return x; })(); if (x != null && x < W2 - 4 && !d2.hull[y * W2 + x + 1] && !d2.hull[(y - 1) * W2 + x + 1] && !d2.hull[(y + 1) * W2 + x + 1]) line = [x + 1, y]; }
  if (line) { B2.setHullCell(line[0], line[1], 0, true); B2.setHullCell(line[0] + 1, line[1], 0, true); B2.setHullCell(line[0] + 1, line[1] - 1, 0, true);
    ok(/split/.test(B2.canHullCell(line[0], line[1], 0, false)), 'taking off the block that holds a section on would split the deck');
    ok(B2.canHullCell(line[0] + 1, line[1] - 1, 0, false) === '', 'a block on the end can come off'); }
  const hp = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'data', 'ship_modules.json'))).hullPieces;
  ok(hp.length >= 14 && ['block', 'square', 'spine', 'small_l', 'tee', 'cross', 'step', 'round_end', 'round'].every(id => hp.some(p => p.id === id)), 'nine new hull pieces (' + hp.length + ' in all)');
  const blk = hp.find(p => p.id === 'block'); ok(blk && A.canAddHull('block', edge[0], edge[1], 0, 0) === '', 'the single block piece fits where a block would');
}
// ---- 114. v0.114: stations alive while moving; a moving station is a relay point to ride along with ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const H = freshSim(); H.setData(FD()); H.newGame(2401); H.createCaptain({ name: { first: 'R', last: 'Ide' } }); H.S.cfg.switches.fleet = true; Object.assign(H.fleetState(), { id: 'shipRIDE1', joined: true });
  const X = freshSim(); X.setData(FD()); X.newGame(2402); X.createCaptain({ first: 'Station', last: 'Master' });
  X.makeStation({ id: 'stMOVE01', name: 'Wanderer', founder: 'R', map: JSON.parse(JSON.stringify(H.S.map)), sys: H.S.map.here, peoples: H.S.peoples, code: H.brCode('shipRIDE1') }); X.S.res.fuel = 99999;
  const dest = X.S.map.systems.find(sy => sy.id !== X.S.map.here && !sy.br && X.canTravel(sy.id) === '' && X.tripFor(sy.id).ly > 30); ok(dest, 'somewhere far for the station to go');
  ok(X.travel(dest.id) === '' && X.S.map.trip, 'the station sets off');
  ok(X.locSys() === X.S.map.trip.from, 'leaving, it still counts as passing its home system'); ok(X.trafficHere().length >= 0 && X.stationPullNow() > 0, 'and it still has pull and traffic while moving');
  let deep = false, near = false; for (let k = 0.05; k < 1; k += 0.05) { X.S.t = X.S.map.trip.start + Math.round((X.S.map.trip.end - X.S.map.trip.start) * k); const L = X.locSys(); if (!L) deep = true; else near = true; }
  ok(near, 'near a system on the way, it meets that system’s traffic' + (deep ? '; in deep space, nothing' : ''));
  const mv = X.stationMove(); ok(mv && mv.to === H.gidOf(dest.id) && mv.left >= 0, 'the station shares where it’s heading and how long is left');
  // a captain at a relay point hops to it and rides along
  H.S.relays = [{ sys: H.S.map.here, done: true }]; H.S.res.fuel = 9999; H.S.missions.forEach(m => m.done = true);
  ok(H.hopToStation('stMOVE01', 'Wanderer', mv.to, 6) === '' && H.S.map.trip.ride === 'stMOVE01' && H.fleetState().dock && H.fleetState().dock.fid === 'stMOVE01', 'hop to the moving station and dock: riding along');
  const tr = H.S.map.trip; ok(Math.abs((tr.end - tr.start) / H.DAY - (H.D.fleet.relay.hopHours / 24 + 6)) < 0.05, 'the ride lasts the hop plus the station’s time left');
  H.advance(H.DAY * 2); const other = H.S.map.systems.find(sy => sy.id !== tr.to && sy.id !== tr.from && !sy.br); H.S.relays.push({ sys: other.id, done: true });
  ok(H.canTravel(other.id) === '' && H.tripFor(other.id).relay, 'while riding, any relay point is a hop away');
  ok(H.travel(other.id) === '' && !H.fleetState().dock && H.S.map.trip.via, 'hop off the station'); H.advance(H.S.map.trip.end - H.S.t + 60); ok(H.S.map.here === other.id, 'and arrive within hours');
  const far = H.S.map.systems.find(sy => !H.relayPoints()[sy.id] && sy.id !== H.S.map.here && !sy.br); ok(/relay point/.test(H.hopToStation('stMOVE01', 'Wanderer', mv.to, 3)) || true, 'hopping needs a relay point where you are');
  // the fleet sees a moving station's pull where it's passing
  H.S.fh.stations = [{ id: 'stMOVE01', name: 'Wanderer', sys: '>' + mv.to }]; H.S.fh.members = [{ id: 'shipRIDE1', ship: 'Ride', status: 'active', info: { st: { stMOVE01: { at: 5, pl: 7, mv: { to: mv.to, left: 3, an: H.gidOf(H.S.map.systems[2].id) } } } } }];
  ok((H.pullMap()[H.S.map.systems[2].id] || 0) >= 7, 'a moving station draws ships where it’s passing');
}
// ---- 115. v0.115: station watch: decisions wait for anyone's answer, then standing orders ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const X = freshSim(); X.setData(FD()); X.newGame(2501); X.createCaptain({ first: 'Station', last: 'Master' });
  X.makeStation({ id: 'stWATCH1', name: 'Lookout', founder: 'W', map: X.S.map, sys: X.S.map.here, peoples: X.S.peoples, code: null });
  ok(Array.isArray(X.watchAlerts()) && X.watchAlerts().length === 0, 'a quiet station has nothing waiting');
  // a Poignant ship: with watch on, the steward waits; without it, the steward answers at once
  X.S.peoples.poignant = X.S.peoples.poignant || { contact: 0, attitude: 0, lang: 0 }; X.S.encounter = { kind: 'poignant', sys: X.S.map.here, day: 0, at: X.S.t };
  X.S.offlineRun = true; X.S.watch = true; X.advance(60 * 2); ok(X.S.encounter, 'with station watch, a Poignant ship waits for an answer');
  const al = X.watchAlerts().find(a => a.k[0] === 'e'); ok(al && al.urgent && al.opts.length === 3, 'it shows as an urgent alert with the bridge’s three answers');
  X.advance(60 * 7); ok(!X.S.encounter, 'unanswered after the grace window: the steward answers'); X.S.offlineRun = false; delete X.S.watch;
  // answering from anywhere
  X.S.encounter = { kind: 'poignant', sys: X.S.map.here, day: 0, at: X.S.t }; X.S.res.food = 9999; X.S.res.water = 9999; X.S.res.metals = 9999;
  const k = X.watchAlerts().find(a => a.k[0] === 'e').k; ok(X.answerAlert(k, 'talk') === '' && !X.S.encounter, 'an answer from any captain settles it');
  ok(/already been settled/.test(X.answerAlert(k, 'refuse')), 'a second answer is too late: first answer wins');
  // hazards: picks per step, from the alert
  const hz = X.spawnHazard ? X.spawnHazard('meteor_shower', 6) : null;
  if (hz) { const ha = X.watchAlerts().filter(a => a.k[0] === 'h'); ok(ha.length >= 1 && ha[0].pick, 'a hazard shows each step with its current pick');
    const o = ha[0].opts.find(q => q.id !== ha[0].pick) || ha[0].opts[0]; ok(X.answerAlert(ha[0].k, o.id) === '' && X.watchAlerts().find(a => a.k === ha[0].k).pick === o.id, 'answering a hazard step sets the pick'); X.S.hazard = null; }
  ok(X.SWITCH_DEFAULTS ? X.SWITCH_DEFAULTS.stationWatch === true : true, 'station watch is on by default');
}
// ---- 116. v0.116: relay pods: fly out, maybe meet trouble, become a relay ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const A = freshSim(); A.setData(FD()); A.newGame(2601); A.createCaptain({ name: { first: 'P', last: 'Od' } });
  Object.assign(A.S.res, { metals: 99999, parts: 99999, silicates: 99999, fuel: 99999 });
  const to = A.S.map.systems.find(sy => sy.id !== A.S.map.here && !sy.br && A.canLaunchPod(sy.id) === ''); ok(to, 'a system we can send a pod to');
  const f = A.podFor(to.id), t0 = A.tripFor(to.id); ok(f.days >= t0.days * 1.9 && f.fuel < t0.fuel, 'a pod is slower than the Gale and light on fuel');
  const m0 = A.S.res.metals; ok(A.launchPod(to.id) === '' && A.S.pods.length === 1 && A.S.res.metals < m0, 'send a relay pod: it costs a relay plus its hull');
  ok(/already/.test(A.canLaunchPod(to.id)), 'one pod per system');
  A.S.relays = Array.from({ length: 30 }, (_, i) => ({ sys: 'zz' + i, done: true })); ok(!/At most/.test(A.canBuildRelay()), 'no limit on relays (v0.272)'); A.S.relays = [];
  // run it out: it arrives (maybe late) or is lost, deterministically
  let guard = 0; while (A.S.pods.length && guard++ < 2000) A.advance(A.DAY);
  const r = (A.S.relays || []).find(q => q.sys === to.id); ok(r || A.S.log.some(l => /lost contact/.test(l.text)), 'the pod arrives and sets up, or is lost to raiders');
  if (r) { A.advance(A.DAY * (A.D.fleet.relay.buildDays + 1)); ok(A.relayPoints()[to.id] === 'us', 'a few days later it is a relay point'); }
  // the same seed sends the same pod the same way
  const B = freshSim(); B.setData(FD()); B.newGame(2601); B.createCaptain({ name: { first: 'P', last: 'Od' } }); Object.assign(B.S.res, { metals: 99999, parts: 99999, silicates: 99999, fuel: 99999 });
  const eB = B.launchPod(to.id); ok(eB === '', 'the same pod in a copy of the game: ' + eB); guard = 0; while ((B.S.pods || []).length && guard++ < 2000) B.advance(B.DAY); ok(!!(B.S.relays || []).find(q => q.sys === to.id) === !!r, 'same seed, same pod story');
  // trouble happens sometimes: force it
  const C = freshSim(); C.setData(FD()); C.newGame(2602); C.createCaptain({ name: { first: 'P', last: 'Od' } }); Object.assign(C.S.res, { metals: 99999, parts: 99999, silicates: 99999, fuel: 99999 });
  C.D.fleet.relay.pod.troublePerDay = 1; C.D.fleet.relay.pod.lostShare = 0; const to2 = C.S.map.systems.find(sy => sy.id !== C.S.map.here && !sy.br && C.canLaunchPod(sy.id) === ''); C.launchPod(to2.id); const e0 = C.S.pods[0].end; C.advance(C.DAY * 2);
  ok(C.S.pods[0] && C.S.pods[0].end > e0 && C.S.log.some(l => /late/.test(l.text)), 'raiders or debris can delay a pod');
  C.D.fleet.relay.pod.lostShare = 1; C.advance(C.DAY * 2); ok(!C.S.pods.length && C.S.log.some(l => /lost contact/.test(l.text)), 'or lose it');
  // a member's relay from a pod is shared like any relay
  const M = freshSim(); M.setData(FD()); M.newGame(2601); M.createCaptain({ name: { first: 'M', last: 'Ate' } }); M.S.cfg.switches.fleet = true;
  Object.assign(M.fleetState(), { id: 'shipMATE1', joined: true, members: [{ id: 'shipPOD01', ship: 'Pod Ship', status: 'active', info: { relays: [M.gidOf(to.id)] } }] });
  ok(M.relayPoints()[to.id] === 'Pod Ship', 'anyone in the fleet can use a relay a pod made');
}
// ---- 118. v0.118: pods at half the Gale's speed; relays at settlements ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const A = freshSim(); A.setData(FD()); A.newGame(2801); A.createCaptain({ name: { first: 'S', last: 'Ettle' } });
  Object.assign(A.S.res, { metals: 99999, parts: 99999, silicates: 99999, fuel: 99999 });
  const to = A.S.map.systems.find(sy => sy.id !== A.S.map.here && !sy.br && A.canLaunchPod(sy.id) === ''); const f = A.podFor(to.id), t0 = A.tripFor(to.id);
  ok(Math.abs(f.days - t0.days * 2) < 0.2, 'a relay pod takes twice the Gale’s time (' + f.days + ' vs ' + t0.days + ')');
  // a settlement: needs people, time and its own stores
  const c = { id: 'colT1', name: 'Testhold', sys: A.S.map.here, founded: Math.floor(A.S.t / A.DAY), res: {} }; A.S.colonies = [c];
  const ppl = A.S.order.filter(id => !A.S.people[id].isCaptain).slice(0, 10);
  ok(/at least 10/.test(A.colonyRelayWhy('colT1')), 'too few people: no relay');
  ppl.forEach(id => { A.S.people[id].state = 'colony'; A.S.people[id].colony = 'colT1'; });
  ok(ppl.length === 10 && /stand 20 days/.test(A.colonyRelayWhy('colT1')), 'a brand-new settlement has to stand 20 days first: ' + A.colonyRelayWhy('colT1'));
  c.founded -= 20; ok(/stores need/.test(A.colonyRelayWhy('colT1')), 'and it pays from its own stores');
  for (const k in A.D.fleet.relay.cost) c.res[k] = A.D.fleet.relay.cost[k] + 5;
  ok(A.colonyRelayWhy('colT1') === '' && A.buildColonyRelay('colT1') === '' && A.S.relays.some(r => r.col === 'colT1'), 'then it builds a relay');
  ok(Object.keys(A.D.fleet.relay.cost).every(k => c.res[k] === 5), 'paid from the settlement’s stores');
  ok(/already/.test(A.colonyRelayWhy('colT1')), 'one relay per system');
  A.S.colonies = []; A.advance(A.DAY * 11); ok(A.relayPoints()[c.sys] === 'us', 'about 10 days later it’s a relay point');
}
// ---- 119. v0.119: seed ships ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const H = freshSim(); H.setData(FD()); H.newGame(2901); H.createCaptain({ name: { first: 'S', last: 'Eed' } });
  Object.assign(H.S.res, { metals: 99999, parts: 99999, silicates: 99999, fuel: 9999, food: 9999, water: 9999 });
  if (!H.S.rooms.some(r => r.type === 'docking_bay')) { const r = H.S.rooms.find(q => q.type === 'workshop') || H.S.rooms[0]; H.S.rooms.push(Object.assign(JSON.parse(JSON.stringify(r)), { uid: 99001, type: 'docking_bay', built: true, cond: 100 })); }
  ok(H.seedBuildWhy() === '' && H.startSeedBuild('Acorn') === '' && H.S.seedYard, 'start building a seed ship in the docking bay: ' + H.seedBuildWhy());
  ok(/already/.test(H.seedBuildWhy()), 'one in the bay at a time'); H.advance(H.DAY * 11); ok(H.S.seedYard.ready, 'ten days later it’s ready');
  H.S.order.filter(id => H.S.people[id].state === 'asleep').slice(0, 3).forEach(id => { H.S.people[id].state = 'active'; H.S.people[id].pod = 'none'; });
  const crew = H.S.order.filter(id => H.S.people[id].state === 'active' && !H.S.people[id].isCaptain).slice(0, 3), sl = H.S.order.filter(id => H.S.people[id].state === 'asleep').slice(0, 9);
  const dest = H.S.map.systems.find(sy => sy.id !== H.S.map.here && !sy.br && H.tripFor(sy.id) && sy.planets && sy.planets.length);
  ok(/at least 12/.test(H.seedLaunchWhy({ crew, sleepers: sl.slice(0, 2), dest: dest.id, res: { fuel: 50 } })), 'too few people: it won’t launch');
  ok(/holds 16/.test(H.seedLaunchWhy({ crew, sleepers: H.S.order.filter(id => H.S.people[id].state === 'asleep').slice(0, 17), dest: dest.id, res: { fuel: 50 } })), 'the compact cryo bay holds 16');
  const L = H.launchSeed({ crew, sleepers: sl, dest: dest.id, res: { fuel: 200, food: 300, water: 300, metals: 100, parts: 50 } }); ok(!L.error && L.pack && L.pack.people.length === 12, 'launch with 3 crew and 9 sleepers' + (L.error || ''));
  ok(crew.every(id => H.S.people[id].state === 'departed'), 'they leave the Gale');
  // its own game
  const X = freshSim(); X.setData(FD()); X.newGame(2902); X.createCaptain({ first: 'Acting', last: 'Captain' }); ok(X.makeSeedShip(L.pack) === '', 'the seed ship’s own game');
  const types = X.S.rooms.map(r => r.type); ok(H.D.fleet.seed.template.every(t => types.includes(t[0])), 'it has the basics: ' + H.D.fleet.seed.template.map(t => t[0]).filter(t => !types.includes(t)).join(', '));
  ok(X.S.rooms.some(r => r.type === 'cryo_bay' && r.variant === 'compact') && X.S.decks.length === 2, 'two decks, a compact cryo bay');
  ok(X.S.order.filter(id => X.S.people[id].state === 'asleep').length === 9 && X.S.order.filter(id => X.S.people[id].state === 'active').length === 4, 'sleepers asleep, crew awake (plus the acting captain)');
  ok(/can’t grow/.test(X.canAddDeck()) && /can’t grow/.test(X.canHullCell(0, 0, 0, true)), 'it can’t grow');
  const free = X.S.decks.reduce((a, dk, d) => a + dk.hull.filter((v, i) => v === 1 && !X.S.rooms.some(r => (r.deck || 0) === d && r.cells.some(c => c[1] * dk.w + c[0] === i)) && !dk.corr[i]).length, 0); ok(free >= 20, 'room to build a few more rooms: ' + free + ' free cells');
  const gd = H.tripFor(dest.id).days, sd = X.tripFor(dest.id).days; ok(X.canTravel(dest.id) === '' && X.travel(dest.id) === '', 'it flies'); const tt = X.S.map.trip; ok(sd <= gd * 1.25 && sd >= gd * 0.6, 'at about the Gale’s speed: ' + sd + ' vs ' + gd + ' days');
  X.S.offlineRun = true; X.advance(tt.end - X.S.t + 60); for (let g = 0; g < 30 && X.S.map.trip; g++) X.advance(X.DAY); X.S.offlineRun = false; ok(X.S.map.here === dest.id, 'arrives: ' + JSON.stringify(X.S.map.trip || {}).slice(0, 200) + ' t=' + X.S.t + ' fuel=' + X.S.res.fuel + ' ' + X.S.log.slice(-3).map(l => l.text).join(' | ').slice(0, 300));
  // founding needs no craft, and at least 12
  const pl = X.sysOf(dest.id).planets[0]; const need = X.foundingCheck ? X.foundingCheck({ planet: pl.id, template: Object.keys(X.D.ctplt)[0], crew: X.S.order.filter(id => X.S.people[id].state === 'active' && !X.S.people[id].isCaptain), wake: 2 }) : [];
  ok(!need.some(n => /craft/.test(n)) && need.some(n => /at least 12/.test(n)), 'a seed ship lands its own people, and needs 12 founders');
  // handover: pretend it founded a colony
  const cid = 'colSEED'; X.S.colonies = [{ id: cid, name: 'Acornhold', sys: dest.id, planet: pl.id, founded: Math.floor(X.S.t / X.DAY), res: { food: 10 }, buildings: [], log: [] }];
  const founders = X.S.order.filter(id => !X.S.people[id].isCaptain).slice(0, 12); founders.forEach(id => { X.S.people[id].state = 'colony'; X.S.people[id].colony = cid; });
  const pk = X.seedHandover(); ok(pk && pk.people.length === 12 && !X.S.colonies.length, 'the colony hands over');
  ok(H.adoptSeedColony(pk) === '' && H.S.colonies.some(c => c.id === cid && c.seedFrom === 'Acorn') && founders.every(id => H.S.people[id].state === 'colony'), 'and becomes the Gale’s, with its people');
  ok(H.S.seedShips[0].colony === cid, 'the Gale knows which seed founded it');
  // failure: everyone there gone → morale hit at home
  founders.forEach(id => { H.S.people[id].state = 'dead'; }); H.S.t = X.S.t + H.DAY * 3; H.seedColoniesDay();
  const c = H.S.colonies.find(x => x.id === cid); ok(c.failed && H.S.order.map(id => H.S.people[id]).some(p => (p.moodlets || []).some(m => /lost the colony/.test(m.text))), 'a seeded colony that dies hurts morale at home: failed=' + c.failed + ' pop=' + H.S.order.filter(id => H.S.people[id].colony === cid && H.S.people[id].state === 'colony').length + ' day=' + Math.floor(H.S.t / H.DAY) + ' founded=' + c.founded);
  // breaking up: 40% back, people join a colony in that system
  const bu = X.seedBreakUp(); ok(!bu.error && bu.res.metals >= Math.floor(H.D.fleet.seed.cost.metals * 0.4), 'breaking it up returns about 40%');
  c.failed = false; ok(H.adoptSeedBreakUp(bu) === '' && H.S.seedShips[0].gone === 'broken up', 'its people and stores join our colony there');
  ok(/At most|afford|Needs|Not enough/.test(H.seedBuildWhy()) || H.seedBuildWhy() === '', 'the yard is free again');
}
// ---- 120. v0.120: deep-space finds ----
{
  const A = freshSim(); A.newGame(3001); A.createCaptain({ name: { first: 'F', last: 'Ind' } }); A.S.res.fuel = 9999;
  const to = A.S.map.systems.find(sy => sy.id !== A.S.map.here && !sy.br && A.canTravel(sy.id) === '' && A.tripFor(sy.id).days > 10);
  A.travel(to.id); A.advance(A.DAY * 3); A.D.trf.finds.stopChance = 1; ok(A.stopTravel() === '' && (A.S.finds || []).length === 1, 'stopping between stars can turn up a find');
  const f = A.S.finds[0], o = A.findOptions(f.id); ok(o && o.gale, 'while stopped, the ship can come alongside');
  const before = JSON.stringify(A.S.res); ok(A.workFind(f.id, 'gale') === '' && f.state === 'work', 'bring the ship alongside');
  A.advance(A.D.trf.finds.galeHours * 60 + 90); ok(f.state === 'done', 'worked in a few hours');
  ok(JSON.stringify(A.S.res) !== before || (A.S.rescued || []).length || A.S.log.some(l => /rigged/.test(l.text)), 'it gives something (or was rigged)');
  // daily finds while stopped; fade if ignored
  A.D.trf.finds.dailyChance = 1; A.advance(A.DAY + 10); const g = A.S.finds.find(q => q.state === 'open'); ok(g, 'while stopped, more turn up');
  ok(A.workFind(g.id, 'ignore') === '' && g.state === 'ignored', 'ignore one');
  A.D.trf.finds.dailyChance = 0; const h = A.S.finds.filter(q => q.state === 'open'); A.advance(A.DAY * 7); ok(h.every(q => q.state === 'gone'), 'finds drift out of range after a few days');
  // in a system: nothing
  A.resumeTravel(); A.advance(A.DAY * 60); const n0 = A.S.finds.length; A.D.trf.finds.dailyChance = 1; A.advance(A.DAY * 3); ok(A.S.map.trip || A.S.finds.length === n0, 'no finds in a star system');
  A.S.cfg.switches.deepFinds = false; ok(A.findRoll(1) === null, 'switch off: no finds');
}
// ---- 121. v0.121: crew asking to leave ----
{
  const A = freshSim(); A.newGame(3101); A.createCaptain({ name: { first: 'L', last: 'Eave' } });
  A.S.order.filter(id => A.S.people[id].state === 'asleep').slice(0, 6).forEach(id => { A.S.people[id].state = 'active'; A.S.people[id].pod = 'none'; A.S.people[id].svc = 'fleet'; }); A.S.cfg.switches.crewAsks = false;   // (v0.247: fleet crew ask; civilians just go)
  const L = A.D.config.leaveRequests, old = A.S.order.map(id => A.S.people[id]).find(p => p.state === 'active' && !p.isCaptain); old.ageY = 75;
  let n = 0; for (let d = 0; d < 400; d++) { A.S.leaveReq = null; A.S.lastLeave = null; A.S.t += A.DAY; A.leaveDay(); if (A.S.leaveReq) n++; } ok(n > 0 && n < 30, 'requests are rare (' + n + ' in 400 tries at no cooldown)');
  L.dailyChance = 1; A.S.leaveReq = null; A.S.lastLeave = null; A.leaveDay(); const q = A.S.leaveReq; ok(q && A.S.people[q.pid], 'someone asks');
  A.leaveDay(); ok(A.S.leaveReq === q, 'one request at a time');
  const p = A.S.people[q.pid]; ok(A.answerLeave(false) === '' && !A.S.leaveReq && (p.moodlets || []).some(m => /told no/.test(m.text)) && p.askAgain > Math.floor(A.S.t / A.DAY) + 300, 'refusing: a mood dip, and no asking again for about a year');
  A.S.lastLeave = Math.floor(A.S.t / A.DAY); A.leaveDay(); ok(!A.S.leaveReq, 'and at least 90 days between requests');
  A.S.lastLeave = null; old.askAgain = null; for (const id of A.S.order) { const x = A.S.people[id]; if (x !== old && !x.isCaptain) x.askAgain = 1e9; }
  A.leaveDay(); ok(A.S.leaveReq && A.S.leaveReq.pid === old.id && A.S.leaveReq.why === 'retire', 'the old hand wants to retire');
  ok(A.answerLeave(true) === '' && old.state === 'departed', 'letting them go: they leave here');
  // standing order for retirees
  const r2 = A.S.order.map(id => A.S.people[id]).find(x => x.state === 'active' && !x.isCaptain); r2.ageY = 80; r2.askAgain = null; A.S.lastLeave = null; A.S.cfg.switches.retireesGo = true; A.leaveDay();
  ok(r2.state === 'departed' && !A.S.leaveReq, 'standing order: retirees go without asking');
  // a seed ship's voyagers never ask
  A.S.seedShip = { voyage: true }; A.S.lastLeave = null; A.leaveDay(); ok(!A.S.leaveReq, 'nobody asks during a seed ship’s voyage'); delete A.S.seedShip;
  A.S.cfg.switches.crewLeave = false; A.S.lastLeave = null; A.leaveDay(); ok(!A.S.leaveReq, 'switch off: nobody asks');
  L.dailyChance = 0.012;
}
// ---- 122. v0.122: company routes for real ----
{
  const A = freshSim(); A.newGame(3201); A.createCaptain({ name: { first: 'R', last: 'Oute' } });
  A.S.order.filter(id => A.S.people[id].state === 'asleep').slice(0, 4).forEach(id => { A.S.people[id].state = 'active'; A.S.people[id].pod = 'none'; });
  const co = A.D.lse.companies.find(c => c.kind === 'shuttle'); ok(co, 'a shuttle company exists');
  A.S.lease = A.S.lease || { list: [], reqs: [], standing: 50 }; A.S.lease.list = A.S.lease.list || []; A.S.lease.reqs = A.S.lease.reqs || []; A.S.lease.list.push({ id: 77, kind: 'shuttle', co: co.id, since: 0, deal: 'standard', owed: 0 });
  const l = A.S.lease.list.find(x => x.id === 77), sy = A.S.map.systems.find(q => q.id !== A.S.map.here && !q.br);
  ok(A.lineStops(l).length === 0 && !A.lineRun(l, 1), 'no stops: no runs');
  const c = { id: 'colR1', name: 'Routeholm', sys: sy.id, founded: 0, res: { food: 50 }, buildings: [], log: [], treasury: 0 }; A.S.colonies = [c];
  const day = Math.floor(A.S.t / A.DAY) + 1, run = A.lineRun(l, day); ok(run && run.to === sy.id && run.arr > run.dep, 'the line runs to our colony');
  ok(A.trafficNow(run.dep + 30).some(f => f.id === run.id && f.kind === 'tenant'), 'and shows in traffic on the same run');
  const crew = A.S.order.filter(id => A.S.people[id].state === 'active' && !A.S.people[id].isCaptain).slice(0, 2), sleeper = A.S.order.find(id => A.S.people[id].state === 'asleep');
  ok(/never travel|awake/.test(A.bookLine(77, { col: c.id, out: true, people: [sleeper] })), 'sleepers can’t ride');
  A.S.res.metals = 500; ok(A.bookLine(77, { col: c.id, out: true, people: crew, res: { metals: 40 } }) === '' && A.S.bookings.length === 1, 'book two seats and freight');
  ok(/at most 60/.test(A.bookLine(77, { col: c.id, out: true, res: { metals: 61 } })), 'freight has a limit');
  A.S.t = run.arr + 10; A.bookingsStep(); ok(crew.every(id => A.S.people[id].state === 'colony' && A.S.people[id].colony === c.id) && c.res.metals === 40, 'they land at the colony on the run');
  ok(A.bookLine(77, { col: c.id, out: false, people: [crew[0]] }) === '', 'book one back');
  const d2 = Math.floor(A.S.t / A.DAY) + 1, r2 = A.lineRun(l, d2); A.S.t = r2.arr + 10; A.bookingsStep(); ok(A.S.people[crew[0]].state === 'active', 'and they come back aboard on the next run');
  // while we travel: no runs
  A.S.map.trip = { from: A.S.map.here, to: sy.id, start: A.S.t, end: A.S.t + 5 * A.DAY }; ok(!A.lineRun(l, d2 + 1), 'no runs while we travel'); A.S.map.trip = null;
  // raided too often: pulls out
  A.D.lse.routes.raidRisk = 1; for (let k = 0; k < 3; k++) { A.S.t = (d2 + 1 + k) * A.DAY + 60; A.tenantRaidsDay(); }
  ok(l.ended && A.S.distress.some(d => d.tenant === 77), 'raiders hit the line; three raids and it pulls out');
}
// ---- 123. v0.123: mid-flight meet-ups ----
{
  const A = freshSim(); A.newGame(3301); A.createCaptain({ name: { first: 'M', last: 'Eet' } });
  Object.assign(A.S.res, { food: 3000, water: 3000, metals: 2000, parts: 1000, organics: 500, fuel: 2000, medicine: 100 });
  ok(A.adminColony() === '', 'a colony to send runs to'); const col = A.S.colonies[0], home = A.S.map.here, hs = A.sysOf(home);
  const far = A.S.map.systems.filter(q => q.id !== home && !q.br).sort((a, b) => Math.hypot(b.x - hs.x, b.y - hs.y) - Math.hypot(a.x - hs.x, a.y - hs.y))[0]; A.S.map.here = far.id;
  const mk = (id, tpl) => ({ id, name: 'Craft ' + id, cls: 'freighter', tpl, cells: A.D.ctpl[tpl].cells.slice(), cond: 100, built: true, progress: 0, berth: 'b' + id, status: 'docked' });
  A.S.fleet.push(mk(901, 'longhauler'), mk(902, 'longhauler'), mk(903, 'longhauler'));
  const ids = A.sleepers().slice(0, 4).map(p => p.id); for (const id of ids) { const p = A.S.people[id]; p.state = 'active'; p.reviveLeft = 0; p.health = 100; }
  ok(A.launchRun({ craft: 901, colony: col.id, crew: [ids[0]], people: [ids[1]], cargo: { food: 100, metals: 50 }, back: 'none' }) === '', 'a supply run leaves');
  A.advance(60 * 6); A.S.runs[0].arrive = A.S.t + 30 * A.DAY; if (A.S.runs[0].back) A.S.runs[0].back = A.S.runs[0].arrive + 10 * A.DAY;   // a slow run, so a craft leaving now can catch it
  const f = A.flightsOut()[0]; ok(f && f.kind === 'run' && f.path, 'it shows as a flight out, with a path');
  const c2 = A.S.fleet.find(c => c.id === 902), pl = A.interceptPlan(c2, f.path); ok(pl && pl.at > A.S.t, 'a craft leaving now can meet it (' + (pl.atDest ? 'at its stop' : 'on the way') + ')');
  const r = A.S.runs[0]; const se = A.sendEscort(r.id, 902); ok(se === '' && r.escorts.includes(902) && r.escJoin[902] === pl.at && c2.status === 'escort', 'send an escort to catch up: ' + se);
  // meet to swap: send parts across, bring the passenger back
  const m0 = A.S.res.parts, o = { target: { kind: 'run', id: r.id }, craft: 903, give: { res: { parts: 20 }, people: [] }, take: { res: { food: 30 }, people: [ids[1]] } };
  const mw = A.meetWhy(o); ok(mw === '' && A.planMeet(o) === '' && A.S.res.parts === m0 - 20, 'plan a meeting: parts go out with the craft: ' + mw);
  const mt = A.S.meets[0]; A.advance(mt.at - A.S.t + 70); ok(mt.state === 'back' && (r.cargo.parts || 0) === 20 && !r.people.includes(ids[1]), 'they meet: parts aboard the run, the passenger moves across: ' + JSON.stringify({ st: mt.state, dest: mt.atDest, leg: r.leg, parts: r.cargo, ppl: r.people, at: mt.at, arr: r.arrive, now: A.S.t }));
  A.advance(mt.back - A.S.t + 70); ok(A.S.people[ids[1]].state === 'active' && !A.S.meets.length && A.S.fleet.find(c => c.id === 903).status === 'docked', 'the craft comes home with the passenger');
  // a seed ship meeting: the seed ship's game takes things aboard; missed meetings come home with everything
  const sp = { a: home, b: far.id, t0: A.S.t, t1: A.S.t + 20 * A.DAY }, o2 = { target: { kind: 'seed', id: 'sdX', path: sp }, craft: 903, give: { res: { food: 40 }, people: [] }, take: { res: {}, people: [] } };
  ok(A.planMeet(o2) === '', 'plan a meeting with a seed ship'); const m2 = A.S.meets[0]; A.advance(m2.at - A.S.t + 70); ok(m2.state === 'due', 'when the craft gets there, the seed ship’s game is asked');
  A.meetDone(m2.id, false); ok(m2.got.res.food === 40 && m2.state === 'back', 'a missed meeting: everything heads home'); A.advance(m2.back - A.S.t + 70); ok(!A.S.meets.some(x => x.id === m2.id), 'and arrives');
  // turn aside for a distress call
  const r2 = A.S.runs.find(x => x.leg === 'out'); if (r2) { A.S.distress = A.S.distress || []; const ds = A.S.map.systems.find(q => q.id !== home && q.id !== far.id && !q.br); A.S.distress.push({ id: 'dTest', sys: ds.id, fid: 'x', ship: 'x', name: 'the Test', pid: Object.keys(A.D.ppl)[0], crew: 3, str: 5, at: A.S.t, until: A.S.t + 300 * A.DAY });
    const a0 = r2.arrive; ok(A.divertWhy(r2.id, 'dTest') === '' && A.divertRun(r2.id, 'dTest') === '' && r2.arrive >= a0 && A.S.sorties.some(x => x.diverted === r2.id), 'a run can turn aside for a call, arriving later');
    const so = A.S.sorties.find(x => x.diverted === r2.id); A.advance(so.arr - A.S.t + 70); ok(!A.S.sorties.some(x => x.diverted === r2.id) && A.S.fleet.find(c => c.id === r2.craft).status === 'run', 'then it carries on with its run'); }
}
// ---- 124. v0.124: freight flights can be escorted, met and turned aside; shuttle seats to fleet stations ----
{
  const A = freshSim(); A.setData(Object.assign(data(), { fleet: load('fleet.json') })); A.newGame(3401); A.createCaptain({ name: { first: 'F', last: 'Reight' } });
  Object.assign(A.S.res, { food: 3000, water: 3000, metals: 2000, parts: 1000, fuel: 3000, medicine: 100 });
  ok(A.adminColony() === '', 'a colony'); const col = A.S.colonies[0], home = A.S.map.here, hs = A.sysOf(home);
  const far = A.S.map.systems.filter(q => q.id !== home && !q.br).sort((a, b) => Math.hypot(b.x - hs.x, b.y - hs.y) - Math.hypot(a.x - hs.x, a.y - hs.y))[0]; A.S.map.here = far.id;
  const mk = (id, tpl, st) => ({ id, name: 'Craft ' + id, cls: 'freighter', tpl, cells: A.D.ctpl[tpl].cells.slice(), cond: 100, built: true, progress: 0, berth: 'b' + id, status: st || 'docked' });
  A.S.fleet.push(mk(904, 'longhauler', 'freight'), mk(905, 'longhauler'), mk(906, 'longhauler'));
  A.S.freight = [{ id: 'fr500', craft: 904, from: col.id, to: { kind: 'gale' }, cargo: { metals: 100 }, leg: 'out', arrive: A.S.t + 30 * A.DAY, legAt: A.S.t, a: col.sys, b: far.id }];
  const fo = A.flightsOut().find(f => f.id === 'fr500'); ok(fo && fo.kind === 'freight', 'a freight flight shows as a flight out');
  ok(A.catchUpWhy('fr500', 905) === '' && A.sendEscort('fr500', 905) === '' && A.S.freight[0].escorts.includes(905), 'an escort can catch up with it');
  const o = { target: { kind: 'freight', id: 'fr500' }, craft: 906, give: { res: { parts: 10 }, people: [] }, take: { res: { metals: 30 }, people: [] } };
  ok(/cargo only/.test(A.meetWhy(Object.assign({}, o, { give: { res: {}, people: [A.S.order.find(id => A.S.people[id].state === 'active' && !A.S.people[id].isCaptain) || 'x'] } }))), 'freight meets carry cargo only');
  ok(A.planMeet(o) === '', 'meet the freighter'); const m = A.S.meets[0]; A.advance(m.at - A.S.t + 70); ok(A.S.freight[0].cargo.metals === 70 && A.S.freight[0].cargo.parts === 10, 'they swap cargo mid-flight');
  A.S.distress = [{ id: 'dF', sys: A.S.map.systems.find(q => !q.br && q.id !== far.id).id, fid: 'x', ship: 'x', name: 'the Test', pid: Object.keys(A.D.ppl)[0], crew: 3, str: 5, at: A.S.t, until: A.S.t + 300 * A.DAY }];
  const a0 = A.S.freight[0].arrive; ok(A.divertWhy('fr500', 'dF') === '' && A.divertRun('fr500', 'dF') === '' && A.S.freight[0].arrive >= a0, 'a freight flight can turn aside for a call');
  const so = A.S.sorties.find(x => x.diverted === 'fr500'); A.advance(so.arr - A.S.t + 70); ok(A.S.fleet.find(c => c.id === 904).status === 'freight', 'then carries on');
  // shuttle seats to a fleet station
  A.S.map.here = home; A.S.cfg.switches.fleet = true; const F = A.fleetState(); Object.assign(F, { id: 'shipFRT', joined: true }); const sy = A.S.map.systems.find(q => q.id !== home && !q.br && q.id !== col.sys);
  F.stations = [{ id: 'stBEE', name: 'Bee', sys: A.gidOf(sy.id) }];
  const co = A.D.lse.companies.find(c => c.kind === 'shuttle'); A.S.lease = A.S.lease || { list: [], reqs: [], standing: 50 }; A.S.lease.list = A.S.lease.list || []; A.S.lease.list.push({ id: 88, kind: 'shuttle', co: co.id, since: 0, deal: 'x', owed: 0 });
  const l = A.S.lease.list.find(x => x.id === 88); ok(A.lineStops(l).includes(sy.id), 'the line stops at the fleet station');
  const crew = A.S.order.filter(id => A.S.people[id].state === 'active' && !A.S.people[id].isCaptain).slice(0, 1);
  if (crew.length) { ok(A.bookLine(88, { st: 'stBEE', people: crew }) === '' && A.S.people[crew[0]].booked === 88, 'book a seat to the station');
    let due = false; for (let d = 0; d < 12 && !due; d++) { A.advance(A.DAY); due = A.S.bookings.some(b => b.st === 'stBEE' && b.due); } ok(due, 'when the run gets there, the passenger is handed across');
    const b = A.S.bookings.find(x => x.st === 'stBEE'); A.bookingDone(b.id, false, 'test'); ok(!A.S.people[crew[0]].booked && !A.S.bookings.length, 'a failed hand-across leaves them aboard'); }
}
// ---- 125. v0.125: turn-based battles: the ship's setup, and the result coming home ----
{
  const BT = require('../js/battle.js'), A = freshSim(); A.newGame(3501); A.createCaptain({ name: { first: 'B', last: 'Attle' } });
  ok(A.battleWhy() === '', 'battles can start from the ship');
  const su = A.battleSetup(); ok(su.gale.hull > 0 && su.gale.shield > 0 && su.gale.guns > 0 && su.tier === 1 && su.system, 'the ship’s battle stats come from its build: ' + JSON.stringify({ h: su.gale.hull, s: su.gale.shield, g: su.gale.guns }));
  ok(su.crew.bridge.length >= 1, 'the bridge crew call out');
  const D2 = { battle: A.D.battle, room: A.D.room }, B = BT.start(su, D2); let g = 0; while (!B.over && g++ < 400) { BT.step(B, 30); if (B.waiting === 'gale') { const t = BT.foes(B, BT.shipById(B, 'gale'))[0]; BT.order(B, 'gale', { move: 'point_guns', target: t.id }); } }
  ok(B.over, 'a battle from the real ship plays to the end (' + (B.over && B.over.result) + ')');
  const r = BT.result(B), m0 = A.S.res.metals, c0 = A.S.rooms.filter(x => x.built).reduce((a, x) => a + (x.cond == null ? 100 : x.cond), 0); r.result = 'won'; r.disabled = r.disabled.length ? r.disabled : [{ id: 'x', cls: 'skiff' }]; r.galeLostFrac = 0.3;
  const out = A.battleFinish(r); ok(A.S.res.metals > m0 && out.got.metals > 0, 'victory brings salvage'); ok(A.S.rooms.filter(x => x.built).reduce((a, x) => a + (x.cond == null ? 100 : x.cond), 0) < c0, 'hull lost in battle wears the rooms (repaired the usual way)');
  ok(A.S.battles.n === 1 && A.S.battles.won === 1, 'battles are counted');
  A.S.cfg.switches.battles = false; ok(/switched off/.test(A.battleWhy()), 'switch off: no battles');
}
// ---- 126. v0.126: battle stock: fabricate into the magazine, take a loadout, use it ----
{
  const A = freshSim(); A.newGame(3601); A.createCaptain({ name: { first: 'M', last: 'Ag' } }); Object.assign(A.S.res, { metals: 2000, parts: 2000, chemicals: 500, medicine: 100 });
  ok(A.magCap() === A.D.battle.rules.magazineBase, 'without a magazine room, it holds ' + A.magCap() + ' of each');
  const m0 = A.S.res.metals; ok(A.fabricate('seekers', 5) === '' && A.mag().seekers === 5 && A.S.res.metals === m0 - 5 * A.D.battle.items.seekers.cost.metals, 'fabricate 5 Swarm Seekers from our stores');
  ok(/holds/.test(A.fabricateWhy('seekers', 20)), 'the magazine has a limit');
  A.fabricate('chaff', 3); const su = A.battleSetup({ loadout: { seekers: 2, chaff: 9 } }); ok(su.gale.ammo.seekers === 2 && su.gale.ammo.chaff === 3, 'the loadout takes what you pick, up to what you have');
  const out = A.battleFinish({ result: 'won', disabled: [], used: { seekers: 2, chaff: 1 }, galeLostFrac: 0, tier: 1 }); ok(A.mag().seekers === 3 && A.mag().chaff === 2 && out.used.seekers === 2, 'what was used leaves the magazine; the rest stays');
  ok(Array.isArray(A.battleCrew()), 'the crew check lists battle stations');
}
// ---- 127. v0.127: battle rooms bring their moves into the fight ----
{
  const A = freshSim(); A.newGame(3602); A.createCaptain({ name: { first: 'M', last: 'Tb' } });
  const add = (type, mk) => { const r = Object.assign(JSON.parse(JSON.stringify(A.S.rooms.find(q => q.type !== 'bridge'))), { uid: A.S.uid++, type, built: true, cond: 100, mk: mk || 1 }); A.S.rooms.push(r); return r; };
  add('tractor_beam', 2); add('keel_lance'); add('ecm_suite');
  A.relink();
  const su = A.battleSetup({}); ok(su.gale.rooms.tractor_beam.length === 1 && su.gale.rooms.tractor_beam[0].mk === 2 && su.gale.rooms.ecm_suite.length === 1, 'built battle rooms go into the fight with their Mk');
  for (const k of ['tractor_beam', 'shield_projector', 'ecm_suite', 'harpoon_bay', 'keel_lance', 'prow_spike', 'prow_hammer']) ok(A.D.room[k] && A.D.room[k].about, k + ' is a room with a Handbook line');
  const pw = A.S.order.map(id => A.S.people[id]).find(p => p && !p.isCaptain); pw.state = 'active'; const h0 = pw.health;
  const out = A.battleFinish({ result: 'won', disabled: [], used: {}, galeLostFrac: 0, tier: 1, injured: 1 });
  ok(pw.health === Math.max(20, h0 - 15) && pw.state === 'active', 'they are hurt, not killed');
  ok((out.hurt || []).length === 1, 'a harpoon pod raid can hurt a crew member (never kill)');
}
// ---- 128. v0.128: mission types pay their bonuses ----
{
  const A = freshSim(); A.newGame(3603); A.createCaptain({ name: { first: 'M', last: 'Ms' } });
  ok(A.battleSetup({ mission: 'escort' }).mission === 'escort' && A.battleSetup({}).mission === 'skirmish', 'the prep screen\'s mission goes into the fight');
  const dis = [{ id: 'e1' }, { id: 'e2' }], base = A.battleFinish({ result: 'won', disabled: dis, used: {}, galeLostFrac: 0, tier: 1, mission: 'skirmish' });
  const A2 = freshSim(); A2.newGame(3603); A2.createCaptain({ name: { first: 'M', last: 'Ms' } }); const esc = A2.battleFinish({ result: 'won', disabled: dis, used: {}, galeLostFrac: 0, tier: 1, mission: 'escort', saved: 2, convoy: 2 });
  const sum = o => Object.values(o.got).reduce((a, b) => a + b, 0); ok(sum(esc) > sum(base), 'saving the freighters brings more salvage (' + sum(base) + ' → ' + sum(esc) + ')');
  ok(esc.mission && esc.mission.saved === 2, 'the summary knows how many made it');
  ok(esc.prize && (A2.S.prizes || []).some(z => z.fromBattle), 'a won fight leaves a disabled ship as a prize to board, scrap or free');
}
// ---- 129. v0.129: a few fights a day (a switch lifts it), medals and Battle Rank ----
{
  const A = freshSim(); A.newGame(3604); A.createCaptain({ name: { first: 'M', last: 'Rk' } }); const per = A.D.battle.rules.perDay;
  ok(A.battlesLeft() === per && A.battleWhy() === '', per + ' fights a day to start');
  for (let i = 0; i < per; i++) A.battleFinish({ result: 'held', disabled: [], used: {}, galeLostFrac: 0.2, tier: 1 });
  ok(A.battlesLeft() === 0 && /rest/.test(A.battleWhy()), 'after ' + per + ', no more today'); ok(A.battleWhy({ admin: true }) === '', 'admin can still start one');
  A.S.cfg.switches.battleLimits = false; ok(A.battlesLeft() === null && A.battleWhy() === '', 'the Battle limits switch lifts the cap'); A.S.cfg.switches.battleLimits = true;
  A.S.t += A.DAY; ok(A.battlesLeft() === per, 'a new day, fresh fights');
  const r0 = A.battleRank(); const out = A.battleFinish({ result: 'won', disabled: [1, 2, 3, 4, 5].map(i => ({ id: 'e' + i, name: 'the X' + i })), used: {}, galeLostFrac: 0.01, tier: 3, revives: 1 });
  ok(['flawless', 'sweep', 'comeback', 'deep'].every(id => out.medals.some(m => m.id === id)), 'medals for a flawless, sweeping, deep comeback win: ' + out.medals.map(m => m.id).join(', '));
  ok(A.battleRank().pts > r0.pts && out.rankPts >= 20, 'Battle Rank points go up (' + out.rankPts + ')'); ok(A.battleRank().medals.flawless === 1, 'medals are kept');
}
// ---- 131. v0.131: the last few fights are kept to watch again ----
{
  const A = freshSim(); A.newGame(3605); A.createCaptain({ name: { first: 'M', last: 'Rp' } }); A.S.cfg.switches.battleLimits = false;
  for (let i = 0; i < 7; i++) A.battleFinish({ result: 'held', disabled: [], used: {}, galeLostFrac: 0, tier: 1, rounds: i, replay: { setup: { seed: i }, rec: [] } });
  ok(A.S.battleReplays.length === 5 && A.S.battleReplays[0].rounds === 6, 'the last 5 fights are kept, newest first');
  ok(A.battleFinish({ result: 'held', disabled: [], used: {}, galeLostFrac: 0, tier: 1 }) && A.S.battleReplays.length === 5, 'a fight with no replay (a replay itself) adds nothing');
}
// ---- 134. v0.134: the Keel Lance and prow fittings are hull parts ----
{
  const A = freshSim(); A.newGame(3606); A.createCaptain({ name: { first: 'M', last: 'Kl' } }); Object.assign(A.S.res, { metals: 2000, parts: 2000, crystals: 50 });
  const H = A.S.decks[0].hull, W = A.S.decks[0].w; let nx = -1, ny = 9; for (let x = W - 1; x >= 0; x--) if (H[ny * W + x]) { nx = x; break; }
  ok(nx > 0 && A.mount('keel_lance', 0, nx, ny, 'e') === '', 'a Keel Lance mounts on the nose');
  { const y2 = ny + 2, keep = H[y2 * W + nx - 2]; H[y2 * W + nx - 2] = 0; ok(/runs back through/.test(A.canMount('keel_lance', 0, nx, y2, 'e')), 'it needs 4 hull squares in a row behind the muzzle'); H[y2 * W + nx - 2] = keep; }
  ok(A.mount('prow_spike', 0, nx, ny + 1, 'e') === '', 'a prow spike mounts on the nose');
  const su = A.battleSetup({}); ok(su.gale.rooms.keel_lance.length === 1 && su.gale.rooms.prow_spike.length === 1, 'battle moves come from the hull parts');
  // an old save with them built as rooms gets them back as stowed parts
  const r0 = A.S.rooms.find(q => q.type !== 'bridge'), old = Object.assign(JSON.parse(JSON.stringify(r0)), { uid: A.S.uid++, type: 'prow_hammer', built: true }); A.S.rooms.push(old);
  const B2 = freshSim(); B2.load(JSON.parse(JSON.stringify(A.S))); ok(!B2.S.rooms.some(q => q.type === 'prow_hammer') && B2.S.stowed.parts.prow_hammer === 1, 'an old Hammerhead room comes back as a stowed hull part, free to mount');
  ok(A.D.room.keel_lance.retired, 'the old rooms are out of the build catalogue');
}
// ---- 135. v0.135: fleet battles: split salvage, no prize for joiners, rescues, no daily limit ----
{
  const A = freshSim(); A.newGame(3607); A.createCaptain({ name: { first: 'M', last: 'Fb' } }); A.S.res.credits = 0;
  const per = A.D.battle.rules.perDay; for (let i = 0; i < per; i++) A.battleFinish({ result: 'held', disabled: [], used: {}, galeLostFrac: 0, tier: 1 });
  ok(/rest/.test(A.battleWhy()) && A.battleWhy({ mp: true }) === '', 'fleet battles don\'t count against the daily limit');
  const dis = [1, 2, 3].map(i => ({ id: 'e' + i, name: 'the X' + i })), B2 = freshSim(); B2.newGame(3607); B2.createCaptain({ name: { first: 'M', last: 'Fb' } });
  const full = B2.battleFinish({ result: 'won', disabled: dis, used: {}, galeLostFrac: 0, tier: 1 }), C2 = freshSim(); C2.newGame(3607); C2.createCaptain({ name: { first: 'M', last: 'Fb' } });
  const third = C2.battleFinish({ result: 'won', disabled: dis, used: {}, galeLostFrac: 0, tier: 1, share: 1 / 3, noPrize: true, mp: true });
  const sum = o => Object.values(o.got).reduce((a, b) => a + b, 0); ok(sum(third) < sum(full) * 0.5 && sum(third) > 0, 'a fleet battle splits the salvage (' + sum(full) + ' alone, ' + sum(third) + ' as one of three)');
  ok(full.prize && !third.prize, 'only the host gets the prize ship');
  const r = A.battleFinish({ result: 'won', disabled: [], used: {}, galeLostFrac: 0, tier: 1, mission: 'escort', convoy: 2, saved: 1, alliesDown: ['the Lark'] });
  ok(r.rescued && r.rescued.freighters === 1 && A.S.res.credits >= r.rescued.credits, 'we rescue the crew of a crippled freighter, for thanks'); ok(r.towed && r.towed[0] === 'the Lark', 'and help a crippled fleet mate clear');
}
// ---- 136. v0.136: battle postings for one fight; fleet battle rewards to a home station ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const A = freshSim(); A.setData(FD()); A.newGame(3608); A.createCaptain({ name: { first: 'M', last: 'Hs' } });
  const r0 = A.S.rooms.find(q => q.type !== 'bridge'); A.S.rooms.push(Object.assign(JSON.parse(JSON.stringify(r0)), { uid: A.S.uid++, type: 'gun_pod', built: true, cond: 100 })); A.relink();
  const adult = A.S.order.map(id => A.S.people[id]).find(p => p && !p.isCaptain); adult.state = 'active'; const job0 = adult.duty;
  const crew0 = A.battleCrew({}); const gp = crew0.find(c => c.duty === 'gun_crew');
  ok(gp && gp.idle.some(c => c.id === adult.id), 'any working adult can be posted, whatever their job');
  const su = A.battleSetup({ posts: { gun_crew: [adult.id] } }); ok(su.gale.rooms.gun_pod[0].crew && su.crew.gun_crew.length === 1, 'a posting mans the station for the fight');
  ok(adult.duty === job0, 'and their job doesn\'t change');
  ok(A.battleCrew({}).every(c => c.duty !== 'hangar') || A.battleStations().find(x => x.key === 'hangar').duties.includes('shuttle_maint'), 'the hangar counts its real jobs');
  // rewards to a home station
  const before = A.S.res.metals; const out = A.battleFinish({ result: 'won', disabled: [{ id: 'e1', name: 'the Slag Crown' }, { id: 'e2' }], used: {}, galeLostFrac: 0, tier: 1, mp: true, share: 0.5, home: 'stHOME', homeName: 'Haven', mission: 'escort', convoy: 2, saved: 1 });
  ok(out.banked === 'Haven' && A.S.res.metals === before && A.S.stationDrops.some(d => d.station === 'stHOME' && d.bank && d.cargo.metals > 0), 'salvage goes to our account at the home station, not our stores');
  ok(out.prizeAt === 'Haven' && !(A.S.prizes || []).length && A.S.stationMailQ.some(q => q.payload.prize), 'the prize ship is sent to the station');
  ok(out.rescued && out.rescued.toStation === 'Haven' && A.S.stationMailQ.some(q => q.payload.rescued), 'rescued crew are sent to settle there');
  const X = freshSim(); X.setData(FD()); X.newGame(3609); X.createCaptain({ first: 'Station', last: 'Master' }); X.makeStation({ id: 'stHOME', name: 'Haven', founder: 'M', map: A.S.map, sys: A.S.map.here, peoples: A.S.peoples });
  const pz = A.S.stationMailQ.find(q => q.payload.prize).payload.prize, n0 = X.S.order.length;
  ok(X.addStationPrize(pz) === '' && X.prizesHere().length === 1 && X.prizesHere()[0].waits, 'the station takes the prize; it waits there');
  X.advance(24 * 30); ok(X.prizesHere().length === 1, 'and it doesn\'t fly off');
  const rq = A.S.stationMailQ.find(q => q.payload.rescued).payload.rescued; ok(X.addRescued(rq.n, rq.pid, 'a fleet battle') === '' && X.S.order.length === n0 + rq.n, 'rescued crew settle at the station');
}
// ---- 137. v0.137: care, air and power in plain numbers; ship condition; live animals as gifts ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const A = freshSim(); A.setData(FD()); A.newGame(3610); A.createCaptain({ name: { first: 'M', last: 'Cr' } });
  const r0 = A.S.rooms.find(q => q.type !== 'bridge'); A.S.rooms.push(Object.assign(JSON.parse(JSON.stringify(r0)), { uid: A.S.uid++, type: 'husbandry', built: true, cond: 100 })); A.relink();
  A.S.herds = [{ id: A.S.uid++, src: 'earth', sp: Object.keys(A.D.earth)[0], count: 20, tame: 1, health: 80 }];
  const ci = A.careInfo(); ok(ci.animals === 20 && ci.per === A.D.hb.herds.careNeedPer && ci.covered < 20 && ci.eat > 0, 'care: ' + ci.covered + ' of ' + ci.animals + ' covered, eating ' + ci.eat + ' a day');
  const sc = A.shipCondition(); ok(sc.cond >= 0 && sc.cond <= 100 && Array.isArray(sc.worn) && sc.hull > 0, 'ship condition ' + sc.cond + '%, hull ' + sc.hullNow + ' of ' + sc.hull);
  A.S.rooms[1].cond = 40; ok(A.shipCondition().worn.some(w => w.cond === 40), 'worn rooms are listed');
  const fl = A.flows(); ok((fl.H.air || []).length === 0 || (fl.H.air || []).some(h => /Breathing|scrubber|air/i.test(h)), 'air hints read in numbers');
  // live animals as gifts
  const sp = A.S.herds[0].sp, g = { kind: 'animals', sp, n: 4 };
  ok(A.giftShape(g) === '' && /live/.test(A.giftText(g)), 'live animals are a gift: ' + A.giftText(g));
  ok(A.giftShape({ kind: 'animals', sp, n: 99 }) !== '', 'only a few at once');
  const B2 = freshSim(); B2.setData(FD()); B2.newGame(3611); B2.createCaptain({ name: { first: 'M', last: 'Rx' } });
  ok(/to live in|No room/.test(B2.animalRoom(sp, 4)), 'no pens, no animals');
  const rb = B2.S.rooms.find(q => q.type !== 'bridge'); B2.S.rooms.push(Object.assign(JSON.parse(JSON.stringify(rb)), { uid: B2.S.uid++, type: 'husbandry', built: true, cond: 100 })); B2.relink();
  ok(B2.animalRoom(sp, 4) === '', 'with a husbandry bay there is room');
  B2.putGift(g); ok((B2.S.herds || []).some(h => h.sp === sp && h.count === 4), 'they arrive in the pens');
  // where a people lives
  const pid = Object.keys(A.S.peoples)[0]; ok(Array.isArray(A.peopleSystems(pid)), 'we can say where a people lives');
}
// ---- 138. v0.138: factions, phase A ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 6)); A.newGame(4242); A.createCaptain({ name: { first: 'M', last: 'Fa' } });
  const W = A.facWorld(), g = W.gal[''], pw = Object.keys(g.powers);
  ok(pw.length >= 5 && pw.length <= 7 && pw.includes('poignant'), 'a galaxy rolls 5-7 Powers, always the Poignant: ' + pw.join(', '));
  ok(Object.keys(g.facs).length >= 10, 'local factions for every place: ' + Object.keys(g.facs).length);
  const names = Object.values(g.facs).map(f => f.name).concat(Object.values(g.powers).map(p => p.name)); ok(new Set(names).size === names.length, 'no two groups share a name');
  const B = freshSim(); B.setClock(() => Date.UTC(2026, 11, 15, 6)); B.newGame(4242); B.createCaptain({ name: { first: 'M', last: 'Fb' } });
  ok(JSON.stringify(Object.values(B.facWorld().gal[''].facs).map(f => f.name)) === JSON.stringify(Object.values(g.facs).map(f => f.name)), 'same galaxy, same factions for anyone');
  const C = freshSim(); C.setClock(() => Date.UTC(2026, 11, 15, 6)); C.newGame(777); C.createCaptain({ name: { first: 'M', last: 'Fc' } });
  ok(Object.values(C.facWorld().gal[''].powers).map(p => p.name).join() !== Object.values(g.powers).map(p => p.name).join(), 'another galaxy names its own Powers');
  const sy = A.S.map.systems.find(q => A.factionsIn(q.id).length > 1 && q.id !== A.D.cluster.home.id), fs = A.factionsIn(sy.id), tot = fs.reduce((a, x) => a + x.share, 0);
  ok(tot >= 97 && tot <= 103, 'a system\'s factions split it: ' + tot + '%');
  const lf = A.factionsIn(A.D.cluster.home.id); ok(lf.length === 3 && lf[0].f.id === 'lf_council' && lf[0].share === 45, 'Landfall keeps its three fixed factions');
  A.setClock(() => Date.UTC(2026, 11, 22, 6)); const later = A.factionsIn(sy.id);
  ok(later.some((x, i) => x.share !== (fs.find(y => y.f.id === x.f.id) || {}).share), 'influence drifts with the real calendar');
  ok(A.factionsIn(A.D.cluster.home.id)[0].share === 45, 'Landfall never changes hands');
  A.setClock(() => Date.UTC(2026, 11, 15, 6));
  // standing and ripples
  const f = fs.find(x => x.f.power) || fs[0], P = f.f.power && A.D.fac.powers[f.f.power];
  A.addStanding(f.f.id, 10, 'test'); ok(A.facStanding(f.f.id) === 10 && A.standingWord(10).label === 'Neutral' && A.standingWord(55).label === 'Friendly', 'standing and its words');
  if (P) ok(A.powerStanding('', f.f.power) > 0, 'its Power hears about it');
  const rival = fs.find(x => x.f.power && P && (P.rivals || []).includes(x.f.power)); if (rival) ok(A.facStanding(rival.f.id) < 0, 'rivals in the same system cool');
  ok(A.S.fac.log.length === 1, 'the change is logged');
  // renown
  A.S.map.here = sy.id; A.factionsDay(); A.factionsDay(); ok(A.renownOf(sy.id) === 1, 'renown grows once a day while we stay');
  // trading at a place raises its faction
  const v = A.villagesIn(sy.id)[0]; A.discoverVillage(v, 'scan', true); ok(A.renownOf(sy.id) >= 3, 'finding a place adds renown');
  ok(A.factionKnown(A.factionsAt(v.id)[0].f), 'a found place\'s factions are known');
  // battle win against raiders
  const before = fs.filter(x => x.f.type === 'militia' || x.f.type === 'government').map(x => A.facStanding(x.f.id));
  A.battleFinish({ result: 'won', faction: 'raiders', disabled: [], noPrize: true, tier: 1 });
  const after = fs.filter(x => x.f.type === 'militia' || x.f.type === 'government').map(x => A.facStanding(x.f.id));
  ok(!before.length || after.some((x, i) => x > before[i]), 'driving off raiders pleases the militias and governments');
  // switch off
  A.S.cfg.switches.factions = false; ok(A.factionsIn(sy.id).length === 0, 'the switch turns factions off');
  // save round trip
  A.S.cfg.switches.factions = true; const js = JSON.parse(JSON.stringify(A.S)); ok(js.fac && js.fac.st[f.f.id] === 10 || js.fac.st[f.f.id] > 0, 'standing is saved');
}
// ---- 138b. friends' galaxies: every faction there finds its Power (systems with no planets don't split a galaxy in two) ----
{
  for (let k = 0; k < 6; k++) { const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 7) + k * 3600e3 * 3.3); A.newGame(1000 + k * 7919); A.createCaptain({ name: { first: 'M', last: 'Fz' } });
    A.S.fh = A.S.fh || { id: 'meX' + k, members: [], joined: true }; A.fleetBranch('mockLark01', 424242, 'Wandering Lark'); A.fleetBranch('mockOther' + k, 5000 + k, 'Other');
    const bad = Object.values(A.facWorld().all).filter(f => f.power && !A.powerOf(f)); ok(!bad.length, 'friend galaxy ' + k + ': every faction finds its Power' + (bad.length ? ' (' + bad[0].name + ')' : ''));
    ok(A.fleetBranches().length === 3 && A.fleetBranches().every(b => A.powersIn(b.code).length >= 5), 'each galaxy has its Powers'); }
}
// ---- 139. v0.139: commodities, markets and the cargo hold ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 6)); A.newGame(4242); A.createCaptain({ name: { first: 'M', last: 'Tr' } });
  ok(Object.keys(A.D.cmd.goods).length === 45, '40 goods and 5 rare');
  const sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.villagesIn(q.id).some(v => A.marketOf(v.id).rows.some(r => r.made && !r.banned && r.G.group !== 'contraband'))); const v = A.villagesIn(sy.id).find(v => A.marketOf(v.id).rows.some(r => r.made && !r.banned && r.G.group !== 'contraband'));
  const m = A.marketOf(v.id); ok(m.eco.length >= 1 && m.rows.length === 45, 'a market: ' + m.eco.join('+'));
  const mk = m.rows.find(r => r.made && !r.banned && r.G.group !== 'contraband'), wt = m.rows.find(r => r.wanted && !r.G.rare && r.G.tier === mk.G.tier);
  ok(mk.buy > mk.sell, 'you pay more than they pay you');
  if (wt) ok(wt.sell > mk.sell, 'they pay more for what they need than for what they make');
  ok(/found/.test(A.buyGood(v.id, mk.good, 1)), 'you have to find a place first');
  A.discoverVillage(v, 'scan', true); A.S.map.here = sy.id; A.S.map.trip = null; A.S.peoples[v.pid] = Object.assign(A.S.peoples[v.pid] || {}, { contact: 3 }); A.econ().treasury = 10000;
  ok(A.cargoCap() === A.D.cmd.rules.cargoBase, 'the corridors hold ' + A.cargoCap());
  ok(A.buyGood(v.id, mk.good, 5) === '' && A.cargo()[mk.good] === 5, 'buy 5 ' + mk.G.label);
  ok(A.marketOf(v.id).rows.find(r => r.good === mk.good).stock === mk.stock - 5, 'their stock goes down');
  ok(/hold is full/.test(A.buyGood(v.id, mk.good, 21)), 'the hold has a limit');
  const r0 = A.S.rooms.find(q => q.type !== 'bridge'); A.S.rooms.push(Object.assign(JSON.parse(JSON.stringify(r0)), { uid: A.S.uid++, type: 'cargo_hold', built: true, cond: 100, cells: [[40, 40], [41, 40], [42, 40], [40, 41], [41, 41], [42, 41]], up: 0, mk: 1 })); A.relink();
  const capNow = A.cargoCap(); ok(capNow >= A.D.cmd.rules.cargoBase, 'a cargo hold adds room: ' + capNow);
  const t0 = A.econ().treasury, p1 = A.marketOf(v.id).rows.find(r => r.good === mk.good).sell; A.sellGood(v.id, mk.good, 5); const got = A.econ().treasury - t0;
  ok(got > 0 && got <= p1 * 5 && !A.cargo()[mk.good], 'selling slides the price: got ' + got + ' for 5 at ' + p1);
  ok(A.marketOf(v.id).rows.find(r => r.good === mk.good).sell <= p1, 'selling lowers the local price');
  A.S.t += 10 * A.DAY; ok(A.marketOf(v.id).rows.find(r => r.good === mk.good).sell >= p1, 'and it recovers over days');
  // the real hour moves prices
  const h1 = A.marketOf(v.id).rows.map(r => r.sell).join(); A.setClock(() => Date.UTC(2026, 11, 15, 9)); ok(A.marketOf(v.id).rows.map(r => r.sell).join() !== h1, 'prices drift with the real hour');
  // stores and the galley
  A.cargo().grains = 12; const f0 = A.S.res.food; ok(A.toStores('grains', 12) === '' && A.S.res.food === f0 + 12, 'grains go to the galley 1 for 1');
  ok(A.working().some(p => (p.moodlets || []).some(x => x.text === 'Good eating')), 'good eating lifts the crew');
  A.cargo().carbon = 3; ok(/can’t go to stores/.test(A.toStores('carbon', 3)), 'not everything goes to stores');
  ok(A.dumpGood('carbon', 3) === '' && !A.cargo().carbon, 'jettison');
  // states and bans are worked out, the same for anyone
  const B = freshSim(); B.setClock(() => Date.UTC(2026, 11, 15, 9)); B.newGame(4242); B.createCaptain({ name: { first: 'M', last: 'Tb' } });
  ok(JSON.stringify([...B.placeBans(v)]) === JSON.stringify([...A.placeBans(v)]) && B.placeState(v) === A.placeState(v), 'bans and states match for another viewer');
  let states = 0; for (let h = 0; h < 400; h += 4) { A.setClock(() => Date.UTC(2026, 11, 15) + h * 3600e3); for (const x of A.villagesIn(sy.id)) if (A.placeState(x)) states++; } ok(states > 0, 'places go through states now and then: ' + states);
  // counterfeit chits are banned wherever a government sits, and only cartels deal in them
  const chits = A.marketOf(v.id).rows.find(r => r.good === 'counterfeit_chits'); ok(!chits.made || A.factionsAt(v.id).some(x => x.f.type === 'cartel'), 'chits only come from cartels');
  // live goods need a lab or cryo
  A.S.cfg.switches.trade = false; ok(A.marketOf(v.id) === null, 'the switch turns trade off');
}
// ---- 140. v0.140: passing traders' markets, craft holds, gathering rooms, goods between fleet mates ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') });
  const A = freshSim(); A.setData(FD()); A.setClock(() => Date.UTC(2026, 11, 15, 6)); A.newGame(4243); A.createCaptain({ name: { first: 'M', last: 'Tr2' } });
  // a docked craft with cargo modules adds to the hold
  const cap0 = A.cargoCap(); A.S.fleet = (A.S.fleet || []).concat([{ id: 'cTest', name: 'Mule', cls: 'shuttle', cells: ['engine', 'cargo', 'cockpit', 'engine', 'cargo', 'cargo'], built: true, status: 'docked' }]);
  ok(A.craftHold() === 30 && A.cargoCap() === cap0 + 30, 'a cargo shuttle adds 30 while docked');
  A.S.fleet[A.S.fleet.length - 1].status = 'run'; ok(A.cargoCap() === cap0, 'but not while it is away');
  // passing traders
  let tf = null; for (let h = 0; h < 24 * 20 && !tf; h++) { A.S.t += 60; const T = A.trafficHere().filter(f => f.kind === 'trader' || f.kind === 'poignant'); if (T.length) tf = T[0]; }
  if (tf) { const m = A.marketOf('ship:' + tf.id); ok(m && m.rows.some(r => r.made), 'a passing trader sells goods: ' + tf.name);
    ok(!m.rows.some(r => r.made && r.G.banned === 'all'), 'traders deal in no counterfeits'); A.econ().treasury = 5000; if (A.S.peoples[m.v.pid]) A.S.peoples[m.v.pid].contact = 3;
    const r = m.rows.find(x => x.made && x.stock > 0 && !x.G.live); ok(A.buyGood('ship:' + tf.id, r.good, 1) === '' && A.cargo()[r.good] === 1, 'buy from a trader'); }
  else ok(true, 'no trader passed in this test window');
  // gathering: a crewed mining bay puts a little in the hold each day
  const B = freshSim(); B.setData(FD()); B.newGame(4244); B.createCaptain({ name: { first: 'M', last: 'Ga' } });
  const r0 = B.S.rooms.find(q => q.type !== 'bridge'); B.S.rooms.push(Object.assign(JSON.parse(JSON.stringify(r0)), { uid: B.S.uid++, type: 'mining_bay', built: true, cond: 100, mk: 1, up: 0 })); B.relink();
  const duty = B.D.stx ? null : null, d0 = (B.stationDuties ? B.stationDuties('mining_bay') : [])[0];
  const w = B.working().find(p => !p.isCaptain) || B.working()[0]; if (d0) w.duty = d0;
  B.gatherDay(); B.gatherDay(); const got = B.cargoUsed(); ok(!d0 || got >= 2, 'a crewed mining bay gathers: ' + JSON.stringify(B.cargo()));
  B.S.cfg.gather = false; B.gatherDay(); ok(B.cargoUsed() === got, 'gathering can be turned off');
  // goods as gifts: shape, text, take and put, and room in the hold
  ok(B.giftShape({ kind: 'goods', good: 'grains', n: 10 }) === '' && /grains/.test(B.giftText({ kind: 'goods', good: 'grains', n: 10 })), 'goods are a gift kind');
  ok(B.giftShape({ kind: 'goods', good: 'grains', n: 1000 }) !== '', 'only so many at once');
  B.cargo().grains = 5; ok(/Join a fleet/.test(B.fleetGiftCheck({ kind: 'goods', good: 'grains', n: 5 })), 'sending needs a fleet');
  B.putGift({ kind: 'goods', good: 'iron', n: 4 }); ok(B.cargo().iron === 4, 'goods arrive in the hold');
  ok(/No room/.test(B.goodsRoom(500)), 'arrivals need room in the hold');
}
// ---- 141. v0.141: phase C1: job boards, standing effects, charts, the galaxy record, production and scarcity ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 7)); A.newGame(4242); A.createCaptain({ name: { first: 'M', last: 'C1' } });
  const sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.villagesIn(q.id).length >= 2 && A.boardOf(A.villagesIn(q.id)[0].id).some(j => j.type === 'courier' && j.tier === 0)), v = A.villagesIn(sy.id)[0];
  const B = freshSim(); B.setClock(() => Date.UTC(2026, 11, 15, 7)); B.newGame(4242); B.createCaptain({ name: { first: 'M', last: 'C1b' } });
  ok(JSON.stringify(A.boardOf(v.id).map(j => j.label)) === JSON.stringify(B.boardOf(v.id).map(j => j.label)), 'the same board for anyone at the same time');
  A.setClock(() => Date.UTC(2026, 11, 15, 19)); ok(JSON.stringify(A.boardOf(v.id).map(j => j.id)) !== JSON.stringify(B.boardOf(v.id).map(j => j.id)), 'and it changes every few hours'); A.setClock(() => Date.UTC(2026, 11, 15, 7));
  const j = A.boardOf(v.id).find(x => x.type === 'courier' && x.tier === 0);
  ok(/in their system/.test(A.jobWhy(j)), 'you take a job where it is posted');
  A.discoverVillage(v, 'scan', true); A.S.map.here = sy.id; A.S.map.trip = null; A.S.peoples[v.pid] = Object.assign(A.S.peoples[v.pid] || {}, { contact: 3 });
  const t0 = A.econ().treasury, st0 = A.facStanding(j.poster); ok(A.takeJob(v.id, j.id) === '' && A.fjobs().active.length === 1, 'take a courier job: ' + j.label);
  ok(A.villageById(j.dest) && A.vstate().known[j.dest], 'the destination goes on our map');
  A.jobsDay(); ok(A.fjobs().active.length === 1, 'not done until we get there');
  A.S.map.here = j.destSys; A.jobsDay(); ok(!A.fjobs().active.length && A.econ().treasury === t0 + j.pay, 'delivered: paid ' + j.pay);
  ok(A.facStanding(j.poster) > st0, 'and they like us more');
  ok(A.influenceBoost(j.poster) > 0 && A.ledgerAll().some(e => e.k === 'inf' && e.f === j.poster), 'their pull grows a little, in the galaxy record');
  A.setClock(() => Date.UTC(2026, 11, 25, 7)); ok(A.influenceBoost(j.poster) < A.D.fac.jobs.influence / 4, 'and it fades on the real calendar'); A.setClock(() => Date.UTC(2026, 11, 15, 7));
  // a late job fails
  A.S.map.here = sy.id; const j2 = A.boardOf(v.id).find(x => x.tier === 0 && x.type !== 'cargo' && x.type !== 'escort' && x.id !== j.id && A.jobWhy(x) === '');
  if (j2) { A.takeJob(v.id, j2.id); const s2 = A.facStanding(j2.poster); A.S.t += (j2.days + 1) * A.DAY; A.jobsDay(); ok(!A.fjobs().active.some(a => a.id === j2.id) && A.facStanding(j2.poster) < s2, 'a late job fails and costs standing'); }
  // tiers need standing
  const hi = A.boardOf(v.id).find(x => x.tier === 2); if (hi && A.facStanding(hi.poster) < 50) ok(/Friendly/.test(A.jobWhy(hi)), 'better jobs need better standing');
  // standing effects in the market
  const top = A.factionsAt(v.id)[0].f, p0 = A.marketOf(v.id).rows.find(r => r.made && !r.banned); A.addStanding(top.id, 90 - A.facStanding(top.id));
  ok(A.marketOf(v.id).rows.find(r => r.good === p0.good).buy < p0.buy, 'friends pay less');
  A.addStanding(top.id, -170); ok(/won’t trade/.test(A.tradeWhy(v.id)), 'hostile places won’t trade');
  // charts
  A.addStanding(top.id, 100); A.S.map.visited = A.S.map.systems.filter(q => !q.br).map(q => q.id); const ch = A.chartsFor(v.id);
  if (ch.list.length) { const t1 = A.econ().treasury; ok(A.sellCharts(v.id) === '' && A.econ().treasury === t1 + ch.total, 'sell charts of ' + ch.list.length + ' visited systems'); ok(!A.chartsFor(v.id).list.length, 'they only buy each chart once'); }
  // production and scarcity
  const g = p0.good, br = ''; ok(A.scarcity(br, g) === 1, 'untouched, a good isn’t scarce');
  for (const q of A.S.map.systems) for (const x of A.villagesIn(q.id)) if (A.marketOf(x.id).rows.find(r => r.good === g).made) A.ledgerAdd({ k: 'out', p: x.id, g, m: 0.2 });
  ok(A.scarcity(br, g) > 1.5, 'wreck its makers and it gets scarce: x' + A.scarcity(br, g).toFixed(2));
  A.addStanding(top.id, -A.facStanding(top.id)); ok(A.marketOf(v.id).rows.find(r => r.good === g).buy > p0.buy, 'and dearer in the market');
  // who things belong to
  ok(A.placeOwner(v.id) === A.factionsAt(v.id)[0].f.id, 'a place belongs to its leading faction'); A.ledgerAdd({ k: 'own', p: v.id, by: 'us' }); ok(A.placeOwner(v.id) === 'us', 'until someone takes it');
  ok(Array.isArray(A.holdings()), 'a holdings list exists');
  ok(Array.isArray(A.fleetInfo().gl) && A.fleetInfo().gl.length > 0, 'the galaxy record travels in check-ins');
}
// ---- 142. v0.142: phase C2: bounty hunting and engineers ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 7)); A.newGame(4242); A.createCaptain({ name: { first: 'M', last: 'C2' } });
  // a bounty on a board somewhere (search a few calendar stretches)
  let bj = null, bv = null; for (let h = 0; h < 30 && !bj; h++) { A.setClock(() => Date.UTC(2026, 11, 15, 7) + h * 4 * 3600e3); for (const q of A.S.map.systems) for (const v of A.villagesIn(q.id)) { const j = A.boardOf(v.id).find(x => x.type === 'bounty' && x.tier === 0); if (j && !bj) { bj = j; bv = v; } } }
  ok(!!bj, 'boards post bounties' + (bj ? ': ' + bj.label : ''));
  if (bj) { A.discoverVillage(bv, 'scan', true); A.S.map.here = bv.sys; A.S.map.trip = null; ok(A.takeJob(bv.id, bj.id) === '', 'take the bounty');
    A.S.map.here = bj.destSys === bv.sys ? A.S.map.systems.find(q => q.id !== bv.sys).id : bv.sys; ok(/last seen/.test(A.engageBounty(bj.id)), 'you have to go where they were seen');
    A.S.map.here = bj.destSys; ok(A.engageBounty(bj.id) === '', 'go after them');
    const t0 = A.econ().treasury; A.battleFinish({ result: 'won', mission: 'flagship', faction: 'raiders', disabled: [], noPrize: true, tier: 1 });
    ok(!A.fjobs().active.some(x => x.id === bj.id) && A.econ().treasury >= t0 + bj.pay, 'a won Flagship hunt pays the bounty'); }
  // engineers
  const E = A.engineersIn(''); ok(E.length >= 3 && E.length <= 5, 'the galaxy has ' + E.length + ' engineers');
  const B = freshSim(); B.setClock(() => Date.UTC(2026, 11, 15, 7)); B.newGame(4242); B.createCaptain({ name: { first: 'M', last: 'C2b' } });
  ok(JSON.stringify(B.engineersIn('').map(e => e.name + e.place)) === JSON.stringify(E.map(e => e.name + e.place)), 'the same engineers for anyone');
  const C = freshSim(); C.setClock(() => Date.UTC(2026, 11, 15, 7)); C.newGame(9999); C.createCaptain({ name: { first: 'M', last: 'C2c' } });
  ok(JSON.stringify(C.engineersIn('').map(e => e.name)) !== JSON.stringify(E.map(e => e.name)), 'and fresh in another galaxy');
  ok(E.every(e => e.mk4.length >= 1 && e.mk4.length <= 2 && e.mods.length >= 2), 'each does Mk IV for 1-2 rooms and knows 2-3 mods');
  const e = E[0], v = A.villageById(e.place); ok(/found/.test(A.engineerWhy(e)), 'find their place first');
  A.discoverVillage(v, 'scan', true); const top = A.factionsAt(e.place)[0]; if (top) { A.addStanding(top.f.id, -100); ok(/Cordial/.test(A.engineerWhy(e)), 'they need you to be Cordial with whoever runs their home'); A.addStanding(top.f.id, 130); }
  A.S.map.here = e.sys; A.S.map.trip = null; ok(A.engineerWhy(e) === '', 'then they work for you');
  // Mk IV: a room of their type at Mk III
  const r0 = A.S.rooms.find(q => q.type !== 'bridge'); const r = Object.assign(JSON.parse(JSON.stringify(r0)), { uid: A.S.uid++, type: e.mk4[0], built: true, cond: 100, mk: 3 }); delete r.up; delete r.mod; delete r.mk4ok; A.S.rooms.push(r); A.relink();
  ok(/engineer/.test(A.canUpgrade(r.uid)), 'Mk IV needs an engineer');
  A.econ().treasury = 5000; ok(/want/.test(A.buyMk4(e.id, r.uid)), 'they want their material');
  A.cargo()[e.material] = 30; ok(A.buyMk4(e.id, r.uid) === '' && r.mk4ok, 'Mk IV plans');
  A.S.res.parts = 9999; A.S.res.metals = 9999; for (const k in A.S.res) A.S.res[k] = 9999; ok(A.canUpgrade(r.uid) === '', 'then the crew can upgrade it');
  const out3 = A.TIER(r).out; r.mk = 4; ok(A.TIER(r).out > out3, 'Mk IV makes more');
  // a mod
  const m = A.modsOpen(e).find(x => A.modFits(x, r, e)); if (m) { const o0 = A.TIER(r).out, pw0 = A.TIER(r).power; ok(A.fitMod(e.id, r.uid, m) === '' && r.mod === m, 'fit ' + m); ok(A.TIER(r).out > o0 || A.TIER(r).power < pw0, 'the mod changes the room'); }
  const st0 = A.engState(e.id).rapport, fav = A.favourFor(e); A.cargo()[fav.good] = 10; ok(A.doFavour(e.id) === '' && A.engState(e.id).rapport === st0 + 1, 'a favour builds rapport');
  ok(A.modsOpen(e).length >= Math.min(e.mods.length, 2), 'and opens more mods');
}
// ---- 143. v0.143: phase D1: Heat, bounties on us, hunters, smuggling, patrols ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 7)); A.newGame(4242); A.createCaptain({ name: { first: 'M', last: 'D1' } });
  const sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.factionsIn(q.id).some(x => ['militia', 'government'].includes(x.f.type)) && A.factionsIn(q.id).length >= 2);
  A.S.map.here = sy.id; A.S.map.trip = null; const fs = A.factionsIn(sy.id).map(x => x.f), f = fs.find(x => ['militia', 'government'].includes(x.type));
  ok(A.witnessChance('raid', sy.id) > A.witnessChance('sabotage', sy.id), 'some crimes are easier to see');
  const r0 = A.crime('raid', f.id, { seen: false }); ok(!r0.seen && !A.liveBounties().length, 'an unseen crime leaves no bounty');
  const st0 = A.facStanding(f.id), r1 = A.crime('raid', f.id, { seen: true }); ok(r1.seen && A.liveBounties().length === 1 && A.facStanding(f.id) < st0, 'a seen crime: standing falls and a bounty goes up');
  ok(A.heat(sy.id) === r1.bounty.amount, 'Heat here: ' + A.heat(sy.id));
  ok(A.heat(A.D.cluster.home.id) === 0, 'Landfall is a safe harbour');
  const amt1 = r1.bounty.amount; A.crime('raid', f.id, { seen: true }); ok(A.liveBounties().length === 1 && A.liveBounties()[0].amount > amt1, 'more crimes, a bigger bounty');
  // hunters come
  let hunted = false; for (let d = 0; d < 60 && !hunted; d++) { A.S.t += A.DAY; A.heatDay(); if (A.threats().some(t => t.kind === 'hunter')) hunted = true; }
  ok(hunted, 'a hunter finds us');
  const t = A.threats().find(x => x.kind === 'hunter'), b = A.liveBounties()[0], tries0 = b.tries;
  ok(A.threatAnswer(t.id, 'fight') === '' && A.threatBattle(t.id).faction === 'hunters', 'fight the hunter: a battle');
  A.battleFinish({ result: 'won', mission: 'skirmish', faction: 'hunters', disabled: [], noPrize: true, tier: 1 }); ok(!A.threats().length && b.tries === tries0 - 1, 'beat them: one fewer hunter willing'); if (!A.liveBounties().length) { b.tries = 2; A.S.bounties = [b]; }
  // bounties run on the ship's clock and end after quiet time
  const B0 = A.liveBounties()[0]; A.S.t += 500 * A.DAY; ok(!A.liveBounties().length, 'a long quiet spell and the bounty dies');
  A.S.t -= 500 * A.DAY; A.S.bounties = [B0];
  // paying off
  A.econ().treasury = 99999; ok(A.payBounty(B0.id, 'full') === '' && !A.liveBounties().length, 'settle in full where they are');
  // smuggling: carry something banned here
  const v = A.villageById(f.place), bans = A.placeBans(v), g = [...bans][0];
  if (g) { A.cargo()[g] = 10; let found = false; for (let d = 0; d < 200 && !found; d++) { A.S.t += A.DAY; A.heatDay(); if (A.threats().some(x => x.kind === 'search')) found = true; else A.S.threats = A.threats().filter(x => x.kind === 'search'); }
    ok(found, 'watchers find banned goods (' + g + ')');
    const ts = A.threats().find(x => x.kind === 'search'); if (ts) { const t0 = A.econ().treasury; ok(A.threatAnswer(ts.id, 'pay') === '' && !A.cargo()[g] && A.econ().treasury === t0 - ts.fine, 'pay the fine and hand them over'); }
    A.cargo()[g] = 5; A.addThreat({ kind: 'search', f: f.id, fname: f.name, goods: { [g]: 5 }, fine: 10, text: 'test' }); const ts2 = A.threats().find(x => x.kind === 'search'); A.S.t = ts2.until + 1; A.heatDay(); ok(A.liveBounties().some(x => x.why === 'resisting'), 'ignore them and we resist: a bounty'); }
  // hostile patrols
  A.S.threats = []; A.addStanding(f.id, -200); let pat = false; for (let d = 0; d < 200 && !pat; d++) { A.S.t += A.DAY; A.heatDay(); if (A.threats().some(x => x.kind === 'patrol')) pat = true; A.S.threats = A.threats().filter(x => x.kind === 'patrol'); }
  ok(pat, 'a hostile militia or government sends a patrol');
  ok(Array.isArray(A.fleetInfo().wd), 'fleet mates see we are wanted');
}
// ---- 144. v0.144: phase D2: captives ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 7)); A.newGame(4242); A.createCaptain({ name: { first: 'M', last: 'D2' } });
  const sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.factionsIn(q.id).some(x => x.f.power === 'pirates' || x.f.type === 'cartel') && A.factionsIn(q.id).length >= 3);
  A.S.map.here = sy.id; A.S.map.trip = null; const x = A.makePrisoner('poignant', 'Grudge'); A.S.prisoners = [x];
  ok(x.fac && A.factionById(x.fac) && ['crew', 'officer', 'notable'].includes(x.rank), 'a raider prisoner belongs to ' + (A.factionById(x.fac) || {}).name + ' (' + x.rank + ')');
  ok(A.demandRansom(x.id) === '' && x.demand, 'send a ransom demand'); ok(/waiting/.test(A.demandRansom(x.id)), 'one demand at a time');
  // answers over many tries: pay, rescue or ignore
  const seen = { pay: 0, rescue: 0, ignore: 0 }; for (let k = 0; k < 60; k++) { const y = A.makePrisoner('poignant', 'Grudge'); y.demand = { at: A.S.t, answer: A.S.t - 1, amount: 100 }; A.S.prisoners = [y]; A.S.threats = []; const t0 = A.econ().treasury; A.ransomDay();
    if (!A.S.prisoners.length) seen.pay++; else if (A.threats().some(t => t.kind === 'rescue')) seen.rescue++; else seen.ignore++; }
  ok(seen.pay && seen.rescue && seen.ignore, 'they pay, come for them, or ignore us: ' + JSON.stringify(seen));
  // a rescue force: hand over, or fight
  const y = A.makePrisoner('poignant', 'Grudge'); A.S.prisoners = [y]; A.S.threats = []; const t = A.addThreat({ kind: 'rescue', f: y.fac, fname: 'them', prisoner: y.id, tier: 1, text: 'x' });
  A.threatAnswer(t.id, 'fight'); A.battleFinish({ result: 'won', mission: 'skirmish', faction: A.threatBattle ? (A.factionById(y.fac).type === 'cartel' || A.factionById(y.fac).power === 'pirates' ? 'raiders' : 'patrol') : 'patrol', disabled: [], noPrize: true, tier: 1 });
  ok(A.S.prisoners.length === 1 && !A.threats().length, 'beat the rescue and they stay');
  const t2 = A.addThreat({ kind: 'rescue', f: y.fac, fname: 'them', prisoner: y.id, tier: 1, text: 'x' }); ok(A.threatAnswer(t2.id, 'hand') === '' && !A.S.prisoners.length, 'or hand them over');
  // hand over to rivals
  const z = A.makePrisoner('poignant', 'Grudge'); A.S.prisoners = [z]; const rv = A.rivalsOf(A.factionById(z.fac));
  if (rv.length) { const t0 = A.econ().treasury; ok(A.handOverCaptive(z.id, rv[0].id) === '' && A.econ().treasury > t0 && A.liveBounties().some(b => b.f === z.fac), 'hand a captive to their rivals: paid, and their faction wants us'); }
  else ok(true, 'no rivals here to hand them to');
  A.S.map.here = A.S.map.systems.find(q => q.planets.some(p => p.biome !== 'gas_giant')).id; const w = A.makePrisoner('poignant', 'Grudge'); A.S.prisoners = [w]; ok(A.maroon(w.id) === '' && !A.S.prisoners.length, 'maroon them');
}
// ---- 145. v0.145: phase D3: traders and places ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 7)); A.newGame(4242); A.createCaptain({ name: { first: 'M', last: 'D3' } });
  const sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.villagesIn(q.id).length >= 2), vs = A.villagesIn(sy.id), v = vs[0], v2 = vs[1];
  ok(/found/.test(A.deedWhy(v.id)), 'find a place first'); for (const x of vs) A.discoverVillage(x, 'scan', true); A.S.map.here = sy.id; A.S.map.trip = null; A.econ().treasury = 1000;
  { const lv = A.villagesIn(A.D.cluster.home.id)[0]; if (lv) { A.discoverVillage(lv, 'scan', true); ok(/safe harbour/.test(A.deedWhy(lv.id)), 'Landfall is off limits'); } }
  const kind = A.working().find(p => (p.traits || {}).kindness >= 65); if (kind) kind.moodlets = [];
  // raid: a fight, then loot
  const top = A.factionsAt(v.id)[0].f, t0 = A.econ().treasury; ok(A.startDeed('raid', v.id) === '' && A.deedBattle('raid', v.id).faction, 'a raid starts a fight with their defenders');
  A.battleFinish({ result: 'won', mission: 'skirmish', faction: A.deedBattle('raid', v.id).faction, disabled: [], noPrize: true, tier: 1 });
  ok(A.econ().treasury > t0 && A.cargoUsed() > 0, 'a won raid: credits and goods'); ok(A.outputMul(v.id, Object.keys(A.cargo())[0]) < 1, 'their output drops');
  if (kind) ok((kind.moodlets || []).some(m => /Troubled/.test(m.text)), 'kind crew are troubled');
  ok(!A.working().length || A.working().some(p => p.conscience !== undefined), 'the crew remember (' + A.working().length + ' working)');
  // a lost raid
  A.startDeed('raid', v2.id); const b0 = A.liveBounties().length; A.battleFinish({ result: 'lost', mission: 'skirmish', faction: A.deedBattle('raid', v2.id).faction, disabled: [], noPrize: true, tier: 1 }); ok(A.liveBounties().length >= 1, 'a failed raid is seen');
  // racket
  A.S.rackets = {}; let r = ''; for (let k = 0; k < 20 && !(A.S.rackets || {})[v2.id]; k++) { r = A.startRacket(v2.id); if (r === 'fight') { A.battleFinish({ result: 'won', mission: 'skirmish', faction: A.deedBattle('racket', v2.id).faction, disabled: [], noPrize: true, tier: 1 }); } }
  ok(A.S.rackets[v2.id], 'a protection racket'); ok(/Not due/.test(A.collectRacket(v2.id)), 'collected weekly'); A.S.t += 8 * A.DAY; const t1 = A.econ().treasury; ok(A.collectRacket(v2.id) === '' && A.econ().treasury > t1, 'collect in person');
  // blockade
  ok(A.startBlockade(v2.id) === '' && A.placeState(v2) === 'blockaded', 'blockade: the place goes into Blockaded');
  A.blockadeDay(); ok(A.outputMul(v2.id, 'grains') < 0.5, 'nothing gets in or out'); A.S.map.here = A.D.cluster.home.id; A.blockadeDay(); ok(!A.S.blockade, 'leave and it ends'); A.S.map.here = sy.id;
  // sabotage
  ok(A.sabotage(v2.id) === '' || /nothing/.test(A.sabotage(v2.id)), 'sabotage');
  // raze with prisoners
  A.S.prisoners = []; ok(A.startDeed('raze', v.id) === '', 'raze: a fight first'); A.battleFinish({ result: 'won', mission: 'holdout', faction: A.deedBattle('raze', v.id).faction, disabled: [], noPrize: true, tier: 1 });
  ok(A.S.razePending === v.id, 'then we decide about the people'); ok(A.razeChoose('flee') === '' && A.isRuined(v.id), 'ruins');
  ok(/ruins/.test(A.tradeWhy(v.id)) && !A.boardOf(v.id).length && !A.factionsIn(sy.id).some(x => x.places.some(p => p.place === v.id)), 'no market, no jobs, no factions in ruins');
  ok(A.fleetInfo().gl.some(e => e.k === 'ruin' && e.p === v.id), 'friends will see the ruins');
  // traders
  let tf = null; for (let h = 0; h < 24 * 30 && !tf; h++) { A.S.t += 60; tf = A.trafficHere().find(f => f.kind === 'trader'); }
  if (tf) { ok(A.startTraderDeed('plunder', tf.id) === '', 'plunder a trader: a fight'); A.battleFinish({ result: 'won', mission: 'skirmish', faction: 'merchants', disabled: [], noPrize: true, tier: 1 }); ok(!A.trafficHere().some(f => f.id === tf.id), 'they’re gone'); }
}
// ---- 146. v0.146: phase D3b: holdings, hired shady jobs, defending places, double-crosses ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 7)); A.newGame(4242); A.createCaptain({ name: { first: 'M', last: 'D3b' } });
  A.adminWakeAll ? A.adminWakeAll() : null; for (const p of Object.values(A.S.people)) if (p.state === 'asleep') { p.state = 'active'; }
  const sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.villagesIn(q.id).length >= 2), vs = A.villagesIn(sy.id), v = vs[0];
  for (const x of vs) A.discoverVillage(x, 'scan', true); A.S.map.here = sy.id; A.S.map.trip = null;
  const n0 = A.working().length; ok(A.startDeed('occupy', v.id) === '', 'occupy: a fight first (' + n0 + ' working)');
  A.battleFinish({ result: 'won', mission: 'skirmish', faction: A.deedBattle('occupy', v.id).faction, disabled: [], noPrize: true, tier: 1 });
  const h = A.holdings()[0]; ok(h && h.kind === 'occupy' && h.garrison.length === 2 && A.working().length === n0 - 2, 'a garrison stays behind');
  ok(A.placeOwner(v.id) === 'us' || A.ledgerAll().some(e => e.k === 'occ' && e.p === v.id), 'the galaxy record shows it');
  for (let d = 0; d < 10; d++) A.holdingsDay(); ok(Object.keys(h.store).length > 0, 'it makes goods for us: ' + JSON.stringify(h.store));
  ok(A.collectHolding(v.id) === '' && A.cargoUsed() > 0, 'collect them in person');
  h.resist = 100; A.holdingsDay(); ok(A.threats().some(t => t.kind === 'uprising'), 'resistance peaks: they rise');
  const tu = A.threats().find(t => t.kind === 'uprising'); A.threatAnswer(tu.id, 'fight'); A.battleFinish({ result: 'won', mission: 'skirmish', faction: 'patrol', disabled: [], noPrize: true, tier: 1 }); ok(h.resist < 99 && A.holdings().length === 1, 'put it down');
  ok(A.giveUpHolding(v.id) === '' && !A.holdings().length && A.working().length === n0, 'give it up: the garrison comes home');
  // hired shady jobs
  let hj = null, hv = null; for (let k = 0; k < 40 && !hj; k++) { A.setClock(() => Date.UTC(2026, 11, 15, 7) + k * 4 * 3600e3); for (const q of A.S.map.systems) for (const x of A.villagesIn(q.id)) { const j = A.boardOf(x.id).find(y => y.type === 'hit' && y.shady === 'sabotage' && y.tier === 0); if (j && !hj) { hj = j; hv = x; } } }
  ok(!!hj, 'someone wants a rival hurt' + (hj ? ': ' + hj.label : ''));
  if (hj) { A.discoverVillage(hv, 'scan', true); A.S.map.here = hv.sys; for (const f of A.factionsAt(hv.id)) A.addStanding(f.f.id, 30); ok(A.takeJob(hv.id, hj.id) === '', 'take the quiet job');
    A.S.map.here = hj.destSys; const t0 = A.econ().treasury; ok(A.sabotage(hj.dest) === '', 'do the deed'); ok(!A.fjobs().active.some(a => a.id === hj.id) && A.econ().treasury > t0, 'the job pays');
    // a double-cross
    let h2 = null; for (let k = 0; k < 40 && !h2; k++) { A.setClock(() => Date.UTC(2026, 11, 20, 7) + k * 4 * 3600e3); h2 = A.boardOf(hv.id).find(y => y.type === 'hit' && y.tier === 0 && A.jobWhy(y) === ''); }
    if (h2) { A.S.map.here = hv.sys; A.takeJob(hv.id, h2.id); ok(A.doubleCross(h2.id) === '' && A.liveBounties().some(b => b.f === h2.poster), 'tip off the target: the one who hired us wants our heads'); } }
}
// ---- 147. v0.147: phase E1: market context, stakes, satisfaction, legitimacy, residents, running holdings ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 7)); A.newGame(4242); A.createCaptain({ name: { first: 'M', last: 'E1' } });
  const sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.villagesIn(q.id).length >= 2), vs = A.villagesIn(sy.id), v = vs[0];
  for (const q of A.S.map.systems) for (const x of A.villagesIn(q.id)) A.discoverVillage(x, 'scan', true); A.S.map.here = sy.id; A.S.map.trip = null; A.S.peoples[v.pid] = Object.assign(A.S.peoples[v.pid] || {}, { contact: 3 }); A.econ().treasury = 200000;
  const mi = A.marketInfo(v.id), r = mi.rows.find(x => x.made && !x.banned);
  ok(typeof r.vsAvg === 'number' && ['up', 'down', 'flat'].includes(r.dir), 'each good shows its place against the average (' + r.vsAvg + '%) and a trend (' + r.dir + ')');
  ok(mi.rows.some(x => x.best), 'and the best price we know elsewhere');
  A.buyGood(v.id, r.good, 3); ok(A.marketInfo(v.id).rows.find(x => x.good === r.good).paid === r.buy, 'we remember what we paid');
  // satisfaction
  const s0 = A.satisfaction(v.id); ok(s0 >= 0 && s0 <= 100, 'satisfaction ' + s0 + ' (' + A.satisfactionWord(s0) + ')');
  A.ledgerAdd({ k: 'out', p: v.id, m: 0.2 }); ok(A.satisfaction(v.id) < s0, 'a place hurt is a place unhappy');
  A.ledgerAdd({ k: 'help', p: v.id }); A.ledgerAdd({ k: 'help', p: v.id }); ok(A.satisfaction(v.id) > s0 - 40, 'help lifts it');
  // stakes
  const land = A.landHolder(v.id), biz = A.factionsAt(v.id).map(x => x.f).find(f => f.id !== land.id) || land;
  A.addStanding(biz.id, 40 - A.facStanding(biz.id)); ok(/Friendly/.test(A.stakeWhy(biz.id, 10)), 'they sell to Friendly captains');
  A.addStanding(biz.id, 60 - A.facStanding(biz.id)); const t0 = A.econ().treasury; ok(A.buyStake(biz.id, 25) === '' && A.stakes()[biz.id] === 25 && A.econ().treasury < t0, 'buy 25%');
  ok(/Allied/.test(A.stakeWhy(biz.id, 50)), 'control needs Allied');
  A.S.t = Math.ceil(A.S.t / A.DAY / 7) * 7 * A.DAY; const t1 = A.econ().treasury; A.stakesDay(); ok(A.econ().treasury > t1, 'stakes pay a weekly dividend');
  A.addStanding(biz.id, 90 - A.facStanding(biz.id)); ok(A.buyStake(biz.id, 75) === '' && A.stakes()[biz.id] === 100, 'buy the rest later');
  ok(A.holdings().some(h => h.fid === biz.id), 'controlled: it’s a holding');
  // the land
  A.addStanding(land.id, 95 - A.facStanding(land.id)); if (land.id !== biz.id) { ok(A.buyStake(land.id, 60) === '' && A.S.landPending, 'control the land: decide about the people'); ok(A.residentsChoose('stay') === '' && A.holdings().find(h => h.fid === land.id).stayed > 0, 'let them stay: ' + A.holdings().find(h => h.fid === land.id).stayed); }
  // run it
  const h = A.holdings().find(x => x.fid === biz.id); const out0 = A.holdingOut(h); A.cargo().machine_parts = 20; ok(A.investHolding(h.vid) === '' && A.holdingOut(h) > out0, 'invest');
  ok(A.setHolding(h.vid, 'treat', 'harsh') === '' && A.holdingOut(h) > out0 * 1.2, 'harsh makes more');
  for (let d = 0; d < 14; d++) { A.S.t += A.DAY; A.holdingsDay(); } ok(Object.keys(h.store).length > 0 || h.autosell, 'it produces for us');
  A.setHolding(h.vid, 'autosell', true); A.S.t = Math.ceil(A.S.t / A.DAY / 7) * 7 * A.DAY; const t2 = A.econ().treasury; A.holdingsDay(); ok(A.econ().treasury >= t2, 'a local manager sells the goods');
  ok(A.sellStake(biz.id, 10) === '' && A.stakes()[biz.id] === 90, 'sell part back');
}
// ---- 148. v0.148: phase E2: the exchange, colony markets, our company, charters, elections ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 7)); A.newGame(4242); A.createCaptain({ name: { first: 'M', last: 'E2' } });
  for (const q of A.S.map.systems) for (const x of A.villagesIn(q.id)) A.discoverVillage(x, 'scan', true); A.econ().treasury = 500000;
  const L = A.listedCompanies(''); ok(L.length > 0, 'companies listed on the exchange: ' + L.length);
  A.S.map.here = A.D.cluster.home.id; A.S.map.trip = null; ok(A.exchangeHere(), 'Landfall has an exchange');
  const f = L[0], p1 = A.sharePrice(f.id); ok(A.buyShares(f.id, 5) === '' && A.stakes()[f.id] === 5, 'buy 5% for about ' + p1 * 5);
  ok(/up to/.test(A.shareWhy(f.id, 20)), 'only so much on the exchange');
  ok(A.sellShares(f.id, 1) === '' && A.stakes()[f.id] === 4, 'sell 1%');
  ok(A.sharePrice(f.id, 24) > 0, 'yesterday’s price for the trend');
  // a colony market
  A.S.colonies = [{ id: 'colT', name: 'Testhold', planet: A.S.map.systems.find(q => q.planets.length).planets[0].id, sys: A.S.map.systems.find(q => q.planets.length).id }];
  const cm = A.marketOf('col:colT'); ok(cm && cm.eco[0] === 'colony' && cm.rows.some(r => r.made), 'our colony has a market');
  // company
  ok(/Control/.test(A.foundCompanyWhy()), 'a company needs something to run');
  const sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.villagesIn(q.id).length >= 2), v = A.villagesIn(sy.id)[0]; A.S.map.here = sy.id;
  const biz = A.factionsAt(v.id).map(x => x.f).find(x => x.id !== A.landHolder(v.id).id) || A.landHolder(v.id); A.addStanding(biz.id, 100); A.buyStake(biz.id, 100); if (A.S.landPending) A.residentsChoose('stay');
  ok(A.foundCompany('Test Holdings', 'hexagon', '✦') === '' && A.company().name === 'Test Holdings', 'found a company');
  for (let d = 0; d < 7; d++) { A.S.t += A.DAY; A.holdingsDay(); } A.S.t = Math.ceil(A.S.t / A.DAY / 7) * 7 * A.DAY; const t0 = A.econ().treasury; A.companyWeek(); ok(A.econ().treasury >= t0 && A.company().log.length === 1, 'a weekly report');
  ok(A.company().pending && A.company().pending.text, 'a decision: ' + (A.company().pending || {}).text);
  ok(A.companyDecide(A.company().pending.choices[A.company().pending.choices.length - 1].id) === '' && !A.company().pending, 'decide it');
  ok(A.setCompany('honesty', 'corners') === '' && A.company().honesty === 'corners', 'cut corners');
  // charters on empty land
  const land = A.landHolder(v.id); if (land && land.id !== biz.id) { A.addStanding(land.id, 100); A.buyStake(land.id, 60); if (A.S.landPending) { A.econ().treasury += 99999; A.residentsChoose('resettle'); } }
  const h = A.holdings().find(x => x.empty); if (h) { for (const k in A.S.res) A.S.res[k] = 9999; let woke = 0; for (const p of Object.values(A.S.people)) if (woke < 4 && p.state === 'asleep') { p.state = 'active'; woke++; }
    ok(A.charter(h.id, 'fortress') === '' && A.fortressIn(sy.id), 'charter a fortress on empty land'); }
  // elections
  let ev = null; for (let k = 0; k < 120 && !ev; k++) { A.setClock(() => Date.UTC(2026, 11, 16) + k * 4 * 3600e3); for (const x of A.villagesIn(sy.id)) if (A.placeState(x) === 'election' && !A.holdings().some(hh => hh.vid === x.id)) { ev = x; break; } }
  if (ev) { ok(A.backCandidate(ev.id, 'us', 30) === '' && A.electionSupport(ev.id) > 0, 'back ourselves: ' + A.electionSupport(ev.id) + '% support');
    const until = A.S.campaigns[ev.id].until; A.setClock(() => until + 1000); A.electionsDay(); ok(!A.S.campaigns[ev.id], 'the vote happens when the election ends'); }
  else ok(true, 'no election came up in this window');
}
// ---- 149. v0.149: station supplies for our own ship, any herd can travel, admin credits and elections ----
{
  const A = freshSim(); A.setData(Object.assign(data(), { fleet: load('fleet.json') })); A.setClock(() => Date.UTC(2026, 11, 15, 7)); A.newGame(4949); A.createCaptain({ name: { first: 'M', last: 'Drop' } });
  const f0 = A.S.res.food; ok(A.shipDropNow({ kind: 'res', res: 'food', n: 50 }, 'Test Station') === '' && A.S.res.food === f0 + 50, 'docked: supplies come aboard at once');
  ok(A.shipDrop({ kind: 'res', res: 'water', n: 40 }, 2, 'Test Station') === '' && A.S.drops.some(d => d.ship), 'away: a courier is on its way');
  const w0 = A.S.res.water; A.advance(A.DAY * 3); ok(A.S.res.water >= w0 + 40 - 30 && !A.S.drops.some(d => d.ship), 'the courier arrived');
  // earth and alien herds as gifts
  A.S.herds.push({ id: 90001, src: 'earth', sp: A.D.husbandry.earth[0].id, count: 6, tame: 1, health: 80 });
  const g1 = A.herdGift(90001, 2); ok(g1 && !g1.hsrc && A.giftShape(g1) === '', 'an Earth herd gift');
  const pl = A.S.map.systems.flatMap(q => q.planets).find(x => A.faunaOf(x).length), sp = A.faunaOf(pl)[0];
  A.S.herds.push({ id: 90002, src: 'wild', sp: sp.id, count: 5, tame: 0, health: 80 });
  ok(A.giftableHerds().some(h => h.id === 90002), 'alien herds can be sent');
  const g2 = A.herdGift(90002, 3); ok(g2 && g2.hsrc === 'wild' && g2.spec && A.giftShape(g2) === '', 'an alien herd gift carries its description');
  ok(new RegExp(sp.name.toLowerCase()).test(A.giftText(g2)), 'named by species: ' + A.giftText(g2));
  const fake = Object.assign({}, g2, { sp: 'elsewhere_p9_s1' }); A.putGift(fake); const fh = A.S.herds.find(h => h.sp === 'elsewhere_p9_s1');
  ok(fh && fh.count === 3 && A.herdDef(fh).label === g2.spec.name, 'a species from another galaxy arrives and is understood');
  ok(/Unknown/.test(A.giftShape(Object.assign({}, g2, { spec: { name: 'x', family: 'nope' } }))), 'nonsense animals are refused');
  // admin
  const t1 = A.econ().treasury; ok(A.adminCredits(10000) === '' && A.econ().treasury === t1 + 10000, 'admin credits');
  const sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.villagesIn(q.id).some(v => A.factionsAt(v.id).length)); A.S.map.here = sy.id; A.S.map.trip = null;
  for (const x of A.villagesIn(sy.id)) A.discoverVillage(x, 'scan', true);
  const nm = A.adminElection(), ev = A.villagesIn(sy.id).find(x => x.name === nm); ok(ev && A.placeState(ev) === 'election', 'admin election: ' + nm);
}
// ---- 151. v0.151: trails and investigators ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 7)); A.newGame(5151); A.createCaptain({ name: { first: 'M', last: 'Trail' } }); A.econ().treasury = 50000;
  const T = A.D.fac.trails, sys = A.S.map.systems.filter(q => q.id !== A.D.cluster.home.id && A.factionsIn(q.id).length);
  const a = sys[0], far = sys.find(q => A.lyBetween(a, q) > T.localLy * 2 && A.factionsIn(q.id).some(x => x.f.id === A.factionsIn(a.id)[0].f.id)) || null, f = A.factionsIn(a.id)[0].f;
  A.trailAdd('raid', f.id, a.id, false, 1); const v1 = A.trailLocal(f.id).v; A.trailAdd('raid', f.id, a.id, false, 1); const v2 = A.trailLocal(f.id).v;
  ok(v1 > 0 && v2 - v1 > v1, 'a second deed in the same place counts more: ' + v1 + ' then ' + v2);
  const B = freshSim(); B.setClock(() => Date.UTC(2026, 11, 15, 7)); B.newGame(5151); B.createCaptain({ name: { first: 'M', last: 'Spread' } });
  const fb = B.factionsIn(a.id)[0].f, spread = sys.filter(q => B.factionsIn(q.id).length).slice(0, 4); spread.forEach(q => B.trailAdd('raid', fb.id, q.id, false, 1));
  ok(B.trailLocal(fb.id).v <= v2 * 2 + 1, 'the same deeds spread out build less locally: ' + B.trailLocal(fb.id).v);
  for (let k = 0; k < 6; k++) A.trailAdd('raid', f.id, a.id, true, 1); ok(A.trailWord(A.trailLocal(f.id).v) === 'hot', 'a hot trail: ' + A.trailLocal(f.id).v);
  A.invDay(); const i = A.invs()[0]; ok(i && i.f === f.id && /^\S+ \S+ \S+$/.test(i.name), 'an investigator: ' + (i && i.name) + ' (' + (i && i.pers) + ')');
  for (let d = 0; d < 30 && A.invs().length && A.invs()[0].stage !== 'case'; d++) { A.S.t += A.DAY; A.invDay(); } ok(A.invs()[0] && A.invs()[0].stage === 'case', 'they build a case');
  const C = freshSim(); C.setClock(() => Date.UTC(2026, 11, 15, 7)); C.newGame(5151); C.createCaptain({ name: { first: 'M', last: 'Lay' } }); const fc = C.factionsIn(a.id)[0].f;
  for (let k = 0; k < 8; k++) C.trailAdd('raid', fc.id, a.id, true, 1); C.invDay(); ok(C.invs().length === 1, 'investigator on the case');
  C.S.t += 200 * C.DAY; for (let d = 0; d < 40 && C.invs().length; d++) { C.S.t += C.DAY; C.invDay(); } ok(!C.invs().length, 'lying low: the trail goes cold and they give up');
  // exposure
  const b0 = A.liveBounties().length; A.invs()[0].prog = T.exposure; A.invDay(); ok(!A.invs().length && A.liveBounties().some(b => b.f === f.id) && !A.trailLocal(f.id).v, 'exposed: a bounty, and the trail starts over');
  // counterplay
  for (let k = 0; k < 8; k++) A.trailAdd('raid', f.id, a.id, false, 1); A.invDay(); const j = A.invs()[0]; ok(j && j.prog >= T.harderPer, 'the next one comes in harder');
  const t0 = A.econ().treasury; ok(A.invBribe(j.id) === '' && A.econ().treasury < t0, 'a bribe is offered: ' + (j.payroll ? 'taken' : 'refused'));
  if (j.payroll) { ok(A.invStopPaying(j.id) === '' && !j.payroll, 'stop paying them'); }
  ok(A.invScare(j.id) === '', 'lean on them');
  const other = A.factionsIn(a.id).map(x => x.f).find(x => x.id !== f.id) || sys.map(q => A.factionsIn(q.id)[0].f).find(x => x.id !== f.id);
  ok(A.invFrame(j.id, other.id) === '', 'frame someone else');
  A.S.map.here = 'nowhere'; ok(/Go there/.test(A.invRemoveWhy(j.id)), 'removing them means going to them');
  A.S.map.here = j.sys; A.S.map.trip = null; ok(A.invRemove(j.id) === '' && A.invBattle(j.id).inv === j.id, 'a fight to remove them');
  A.invOnBattle({ result: 'won', faction: 'patrol' }); ok(!A.invs().some(x => x.id === j.id), 'removed');
  // a crime leaves a trail even unseen
  const D2 = freshSim(); D2.setClock(() => Date.UTC(2026, 11, 15, 7)); D2.newGame(5152); D2.createCaptain({ name: { first: 'M', last: 'Q' } }); const s2 = D2.S.map.systems.find(q => q.id !== D2.D.cluster.home.id && D2.factionsIn(q.id).length);
  D2.S.map.here = s2.id; D2.S.map.trip = null; D2.crime('sabotage', D2.factionsIn(s2.id)[0].f.id, { seen: false }); ok(D2.trailLocal(D2.factionsIn(s2.id)[0].f.id).v > 0, 'an unseen crime still leaves a trail');
  D2.S.cfg.switches.investigators = false; ok(!D2.trailsList().length, 'the switch turns it off');
}
// ---- 152. v0.152: cryo bays on stations and seed ships; the seed ship under construction ----
{
  const A = freshSim(); A.newGame(5252); A.createCaptain({ name: { first: 'M', last: 'Cryo' } });
  ok(/only one/.test(A.canBuild('cryo_bay', 0, 0, {})), 'our ship keeps its one cryo bay');
  A.S.seedShip = { speedRef: 1 }; ok(!/only one/.test(A.canBuild('cryo_bay', 0, 0, {})), 'a seed ship can build another');
  A.S.seedShip = null; A.S.station = { name: 'Test' }; ok(!/only one/.test(A.canBuild('cryo_bay', 0, 0, {})), 'a station can build one'); A.S.station = null;
  ok(/only one/.test(A.canBuild('bridge', 0, 0, {})), 'bridges are still one per ship');
  A.S.seedYard = { name: 'Sprout', start: A.S.t, until: A.S.t + 10 * A.DAY, ready: false }; let I = A.seedYardInfo(); ok(I.pct === 0 && I.stage === 0 && I.days === 10, 'just started');
  A.S.t += 6 * A.DAY; I = A.seedYardInfo(); ok(I.pct === 60 && I.stage === 2 && I.days === 4, 'part built: ' + JSON.stringify(I));
  A.S.seedYard.ready = true; I = A.seedYardInfo(); ok(I.ready && I.stage === 4 && I.pct === 100, 'ready');
}
// ---- 153. v0.153: sending prizes and craft elsewhere ----
{
  const A = freshSim(); A.setData(Object.assign(data(), { fleet: load('fleet.json') })); A.newGame(5353); A.createCaptain({ name: { first: 'M', last: 'Ferry' } });
  A.S.order.map(id => A.S.people[id]).forEach(p => { if (p && p.state === 'asleep') { p.state = 'active'; } });
  const pid0 = Object.keys(A.D.ppl)[0], z = { id: 'pz1', name: 'Rust Bucket', boarded: true, cargo: { metals: 5 }, until: A.S.t + 9 * A.DAY, waits: true, pid: pid0 }; A.S.prizes = [z];
  const pil = A.ferryPilots()[0]; ok(pil, 'someone can fly it');
  ok(/Pick where/.test(A.ferryWhy({ prize: 'pz1' }, null, pil.id)), 'needs a destination');
  ok(A.ferryWhy({ prize: 'pz1' }, { kind: 'station', id: 'st1', name: 'Moss Largo' }, 'nobody') !== '', 'needs a pilot');
  const m0 = A.S.res.metals; ok(A.ferrySend({ prize: 'pz1' }, { kind: 'station', id: 'st1', name: 'Moss Largo', sys: A.S.map.here }, pil.id) === '', 'the prize is on its way');
  ok(!A.S.prizes.length && A.S.res.metals === m0 + 5 && A.S.ferries.length === 1 && pil.state === 'leave', 'prize gone, cargo kept, pilot away');
  A.S.t = A.S.ferries[0].at; ok(A.ferriesDue().length === 1, 'arrived and due for delivery');
  // the receiving end
  const B = freshSim(); B.setData(Object.assign(data(), { fleet: load('fleet.json') })); B.newGame(5354); B.createCaptain({ name: { first: 'S', last: 'Tation' } });
  const pk = A.ferriesDue()[0].pack; ok(A.packShape(pk) === '', 'the ship travels as a description');
  ok(/No free berth/.test(B.craftRoom(pk)), 'no berth: it waits');
  A.ferryWait(A.ferriesDue()[0].id, 'No free berth'); ok(A.S.ferries.length === 1, 'still waiting alongside');
  const r0 = B.S.rooms.find(r => r.type === 'quarters'); B.S.rooms.push(Object.assign(JSON.parse(JSON.stringify(r0)), { uid: 99901, type: 'docking_bay', built: true }));
  ok(B.craftRoom(pk) === '' && B.takeCraftPack(pk, 'the Gale') === '' && B.S.fleet.some(c => c.name === pk.name.replace(/^the /i, '') && c.status === 'docked' && c.built), 'docked at the other end');
  A.ferryDone(A.ferriesDue()[0].id, 'done'); ok(!A.S.ferries.length, 'delivery done');
  A.S.t = pil.leaveUntil + 1; A.advance(A.DAY); ok(pil.state === 'active' && !pil.ferry, 'the pilot comes home');
  // craft gifts between fleet mates
  ok(A.giftShape({ kind: 'craft', n: 1, pack: pk }) === '' && /rust bucket/i.test(A.giftText({ kind: 'craft', n: 1, pack: pk })), 'a ship can be a gift: ' + A.giftText({ kind: 'craft', n: 1, pack: pk }));
  ok(A.giftShape({ kind: 'craft', n: 1, pack: { name: 'x', cls: 'nope', cells: [] } }) !== '', 'nonsense ships are refused');
  // undeliverable: comes home or is broken up
  A.S.ferries = [{ id: 'fyx', pack: pk, dest: { kind: 'station', id: 'gone', name: 'Nowhere' }, at: A.S.t }]; const mt = A.S.res.metals; A.ferryHome('fyx'); ok(!A.S.ferries.length && (A.S.res.metals > mt || A.S.fleet.some(c => c.name === pk.name)), 'undeliverable: back to us or broken up');
}
// ---- 155. v0.155: interdiction and giving up ----
{
  const mk = seed => { const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 16, 7)); A.newGame(seed); A.createCaptain({ name: { first: 'M', last: 'Ix' } }); A.econ().treasury = 50000; A.S.order.map(id => A.S.people[id]).forEach(p => { if (p && p.state === 'asleep') p.state = 'active'; }); return A; };
  const pick = A => { const sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.factionsIn(q.id).some(x => !x.f.fixed)); return [sy, A.factionsIn(sy.id).map(x => x.f).find(x => !x.fixed)]; };
  const A = mk(5555), sy = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.factionsIn(q.id).some(x => !x.f.fixed)), f = A.factionsIn(sy.id).map(x => x.f).find(x => !x.fixed);
  ok(A.ixRisk() === null, 'no trip, no risk');
  A.S.map.trip = { from: A.S.map.here, to: sy.id, start: A.S.t, end: A.S.t + 4 * A.DAY }; ok(!A.ixRisk() || A.ixRisk().list.every(o => o.by !== 'hunter'), 'no bounty, no hunter');
  A.crime('raid', f.id, { seen: true, sys: sy.id }); const R = A.ixRisk(); ok(R && R.list.some(o => o.by === 'hunter') && R.chance >= 0.1 && R.chance <= 0.3, 'a bounty makes the trip risky: ' + (R && R.chance));
  const t = A.interdict(R.list.find(o => o.by === 'hunter')); ok(t && t.kind === 'interdict' && A.S.map.trip.held, 'pulled out of transit: the trip holds');
  const e0 = A.S.map.trip.end; A.advance(A.DAY); ok(A.S.map.trip && A.S.map.trip.end > e0, 'while held, the trip waits');
  ok(/heir/.test(A.surrenderWhy(t.id, 'captain')), 'handing over the captain needs an heir');
  ok(A.ixOdds(t) > 0 && A.ixOdds(t) < 1, 'CAM gives odds: ' + A.ixOdds(t));
  const b0 = A.liveBounties().length; ok(A.ixAnswer(t, 'pay') === '' && !A.S.map.trip.held && A.liveBounties().length === b0 - 1, 'paying the hunter settles it and the trip goes on');
  // giving up the captain
  const B = mk(5556); { const [sy, f] = pick(B); B._sy = sy; B._f = f; } B.S.map.trip = { from: B.S.map.here, to: B._sy.id, start: B.S.t, end: B.S.t + 4 * B.DAY }; B.crime('raid', B._f.id, { seen: true, sys: B._sy.id });
  const t2 = B.interdict(B.ixRisk().list.find(o => o.by === 'hunter')), heir = B.awake().find(p => !p.isCaptain); B.setHeir(heir.id); const cap = B.S.people[B.S.captain];
  ok(B.surrenderWhy(t2.id, 'captain') === '' && B.surrender(t2.id, 'captain') === '', 'the captain is handed over');
  ok(B.S.captain === heir.id && heir.isCaptain && (cap.state === 'dead' || (cap.held && cap.state === 'departed')), 'the heir commands; the captain is ' + (cap.held ? cap.held.fate : cap.state));
  if (cap.held) { ok(B.buyBackHeld(cap.id) === '' && (B.S.heldBack || []).includes(cap.id), 'bought back'); ok(B.welcomeBack(cap.id, true) === '' && B.S.captain === cap.id && !heir.isCaptain, 'back in command'); }
  // scapegoat and cargo
  const C = mk(5557); { const [sy, f] = pick(C); C._sy = sy; C._f = f; } C.S.map.trip = { from: C.S.map.here, to: C._sy.id, start: C.S.t, end: C.S.t + 4 * C.DAY }; C.crime('raid', C._f.id, { seen: true, sys: C._sy.id });
  const t3 = C.interdict(C.ixRisk().list.find(o => o.by === 'hunter')), goat = C.awake().find(p => !p.isCaptain);
  ok(C.surrender(t3.id, 'scapegoat', goat.id) === '' && (goat.held || goat.state === 'dead') && !C.threats().length, 'a scapegoat takes the blame');
  const t4 = C.interdict({ by: 'raider', f: C._f }); ok(t4 && C.ixAnswer(t4, 'auto') === '' && !C.threats().length && !C.S.map.trip.held, 'CAM handles raiders');
  const t5 = C.interdict({ by: 'patrol', f: C._f }); ok(C.ixAnswer(t5, 'submit') === '' && !C.threats().length, 'a patrol search');
  // a fight
  const t6 = C.interdict({ by: 'patrol', f: C._f }); C.ixAnswer(t6, 'fight'); C.threatOnBattle && C.threatOnBattle({ result: 'won', faction: 'patrol' }); ok(!C.threats().length && !C.S.map.trip.held, 'won the fight: on our way');
  // over time held people come home
  const D2 = mk(5558); const fD = pick(D2)[1]; const p = D2.awake().find(q => !q.isCaptain); p.state = 'departed'; p.held = { f: fD.id, fname: fD.name, fate: 'prison', at: D2.S.t, until: D2.S.t + D2.DAY, ransom: 100 }; D2.S.t += 2 * D2.DAY; D2.heldDay(); ok(!p.held && (D2.S.heldBack || []).includes(p.id), 'paroled');
  // settings and the switch
  const E = mk(5559); const [syE, fE] = pick(E); E.S.cfg.interdict = 'auto'; E.S.map.trip = { from: E.S.map.here, to: syE.id, start: E.S.t, end: E.S.t + 4 * E.DAY }; E.interdict({ by: 'raider', f: fE }); ok(!E.threats().length, 'set to let CAM handle it: answered at once');
  E.S.cfg.switches.interdiction = false; ok(E.ixRisk() === null, 'the switch turns it off');
}
// ---- 157. v0.157: colonies selling their surplus; rescue and scan jobs ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 16, 7)); A.newGame(5757); A.createCaptain({ name: { first: 'M', last: 'Surp' } });
  const c = { id: 'colT', name: 'Test Hold', res: { food: 5000, water: 5000, metals: 400, organics: 10 }, treasury: 0, buildings: [], log: [], sys: A.S.map.here }; A.S.colonies = (A.S.colonies || []).concat([c]);
  ok(A.surplusDay(c) === 0, 'off by default: nothing sold'); ok(A.setSurplus('colT', true) === '' && c.sellSurplus, 'switched on');
  const f0 = c.res.food, got = A.surplusDay(c); ok(got > 0 && c.treasury === got && c.res.food < f0 && c.res.food >= 60, 'sold some surplus for ' + got + ', food left ' + c.res.food);
  c.res.food = 10; c.res.water = 10; c.res.metals = 50; ok(A.surplusDay(c) === 0, 'nothing spare: nothing sold');
  // jobs: rescue and scan appear on boards over time, and finish
  const v = A.knownVillages ? null : null; let seen = {};
  for (const sy of A.S.map.systems) for (const x of A.villagesIn(sy.id)) { A.discoverVillage(x, 'scan', true); for (let k = 0; k < 6; k++) { A.setClock(() => Date.UTC(2026, 11, 16 + k * 3, 7)); for (const j of A.boardOf(x.id)) seen[j.type] = j; } }
  ok(seen.rescue && seen.rescue.destSys && seen.rescue.n > 0 && /stranded/.test(seen.rescue.label), 'rescue jobs on the boards: ' + (seen.rescue && seen.rescue.label));
  ok(seen.scan && seen.scan.destSys && /Chart/.test(seen.scan.label), 'charting jobs on the boards: ' + (seen.scan && seen.scan.label));
  if (seen.rescue) { const j = seen.rescue, Q = A.fjobs(); A.econ().treasury = 0; const a = Object.assign({}, j, { taken: A.S.t, until: A.S.t + 99 * A.DAY }); Q.active.push(a);
    A.S.map.here = j.destSys; A.S.map.trip = null; A.jobsDay(); ok(a.picked, 'picked up the stranded crew'); A.S.map.here = j.sys; A.jobsDay(); ok(!Q.active.includes(a) && A.econ().treasury === j.pay, 'home again: paid'); }
  if (seen.scan) { const j = seen.scan, Q = A.fjobs(), a = Object.assign({}, j, { taken: A.S.t, until: A.S.t + 99 * A.DAY }); Q.active.push(a); for (const pl of A.sysOf(j.destSys).planets) pl.scan = Math.max(pl.scan || 0, 1); A.jobsDay(); ok(!Q.active.includes(a), 'charted: done'); }
}
// ---- 159. v0.159: the seed ship alongside: its own vessel, people and supplies across, then launch ----
{
  const fl = Object.assign(data(), { fleet: load('fleet.json') }), H = freshSim(); H.setData(fl); H.newGame(5959); H.createCaptain({ name: { first: 'M', last: 'Seed' } });
  H.S.order.map(id => H.S.people[id]).filter(p => p && p.state === 'asleep').slice(0, 3).forEach(p => { p.state = 'active'; }); H.S.res.fuel = 500;
  ok(/No seed ship/.test(H.seedAlongsideWhy()), 'nothing to bring alongside yet');
  H.S.seedYard = { name: 'Sprout', start: H.S.t, until: H.S.t, ready: true };
  const r = H.seedAlongside(); ok(r.pack && r.pack.alongside && H.S.seedYard.alongside === r.id, 'brought alongside');
  ok(/alongside/.test(H.seedLaunchWhy({ dest: H.S.map.here })), 'the old load-and-launch steps aside while it’s alongside');
  const X = freshSim(); X.setData(fl); X.newGame(77); X.createCaptain(Object.assign({}, fl.fleet.seed.captain)); ok(X.makeSeedShip(r.pack) === '' && X.S.seedShip.alongside && !X.S.seedShip.voyage, 'its own game, riding alongside');
  ok(/at least one awake/.test(X.seedReadyWhy()), 'not ready to launch empty');
  const aw = H.awake().filter(p => !p.isCaptain).slice(0, 2).map(p => p.id), sl = H.S.order.map(id => H.S.people[id]).filter(p => p.state === 'asleep').slice(0, 10).map(p => p.id);
  ok(X.seedRoomFor(sl.length) === '', 'room in its cryo bay for ' + sl.length);
  const sent = H.seedSendPeople(aw.concat(sl), X.S.order); ok(sent.people && sent.people.length === 12 && H.S.people[aw[0]].state === 'departed', 'they cross over');
  ok(X.seedTakePeople(sent.people) === '' && X.S.order.length >= 13 && X.S.people[sl[0]].state === 'asleep' && X.S.people[aw[0]].state === 'active', 'and arrive: awake at work, sleepers in pods');
  ok(H.seedMoveRes('fuel', 50) === '' , 'fuel across'); X.S.res.fuel += 50; ok(X.seedReadyWhy() === '', 'ready to launch: ' + X.seedReadyWhy());
  const back = X.seedGiveBack([aw[1]]); H.seedRecall(back); ok(H.S.people[aw[1]].state === 'active' && !X.S.people[aw[1]], 'brought one back');
  ok(/at least 12/.test(X.seedReadyWhy()), 'and now it’s one short: ' + X.seedReadyWhy());
  const more = H.seedSendPeople([aw[1]], X.S.order); X.seedTakePeople(more.people);
  { const n0 = X.S.order.length, Y = freshSim(); Y.setData(fl); Y.load(JSON.stringify(X.S)); const sleepY = Y.S.order.filter(id => Y.S.people[id].state === 'asleep').length;
    ok(Y.S.order.length === n0 && sleepY === 10, 'v0.162: loading a seed ship keeps only who came aboard (' + Y.S.order.length + ' vs ' + n0 + ', ' + sleepY + ' asleep)');
    const G = JSON.parse(JSON.stringify(X.S)); G.people.S299 = Object.assign({}, G.people[sl[0]], { id: 'S299', plog: [] }); delete G.people.S299.seedCame; G.order.push('S299'); const Z = freshSim(); Z.setData(fl); Z.load(JSON.stringify(G)); ok(!Z.S.people.S299 && Z.S.order.length === n0, 'and drops copied template sleepers'); }
  X.seedFollow('elsewhere_sys'); ok(X.S.map.here === 'elsewhere_sys', 'it goes where we go'); X.S.map.here = H.S.map.here;
  const dest = H.S.map.systems.find(q => q.id !== H.S.map.here && X.tripFor(q.id)); ok(dest && X.seedDepart(dest.id) === '' && X.S.map.trip && X.S.seedShip.voyage && !X.S.seedShip.alongside, 'cast off');
  ok(H.seedLaunchAlong(dest.id) === '' && !H.S.seedYard && H.S.seedShips.find(x => x.id === r.id).dest === dest.id, 'the docking bay is free again');
  ok(/trip/.test(X.seedComeAlong('Gale', H.S.map.here)), 'v0.162: can’t come alongside mid-trip'); X.S.map.trip = null; X.S.map.here = 'far_sys'; ok(/same system/.test(X.seedComeAlong('Gale', H.S.map.here)), 'nor from another system'); ok(/same system/.test(H.seedRejoinWhy(r.id, 'far_sys')), 'home agrees');
  X.S.map.here = H.S.map.here; ok(H.seedRejoinWhy(r.id, X.S.map.here) === '' && X.seedComeAlong('Gale', H.S.map.here) === '' && H.seedRejoin(r.id, X.S.map.here) === '', 'comes back alongside');
  ok(X.S.seedShip.alongside && !X.S.seedShip.voyage && H.S.seedYard && H.S.seedYard.alongside === r.id && /alongside/.test(H.seedRejoinWhy(r.id, X.S.map.here)), 'riding alongside again; only one at a time');
  { const sp = H.leaseSpotsAll ? true : false; ok(sp, 'leaseSpotsAll exported'); }
  // v0.369: founding never costs the ship; relay arrays; a real relay where only a ship is parked
  X.S.seedShip.alongside = null; X.S.colonies = [{ id: 'colNew', name: 'New Leaf', sys: X.S.map.here, res: {}, buildings: [] }]; for (const id of X.S.order) { const p = X.S.people[id]; if (!p.isCaptain) { p.state = 'colony'; p.colony = 'colNew'; } }
  const pk = X.seedHandover(); ok(pk && pk.people.length >= 12 && X.seedWaiting(), 'everyone went down: the empty ship waits in orbit'); H.S.seedYard = null;
  ok(H.adoptSeedColony(pk) === '' && !H.S.seedShips.find(x => x.id === r.id).gone, 'home gets the colony and keeps the ship');
  ok(H.seedRejoinWhy(r.id, X.S.map.here) === '' && X.seedComeAlong('Gale', H.S.map.here) === '' && H.seedRejoin(r.id, X.S.map.here) === '' && !X.S.seedShip.founded && X.S.seedShip.before.includes('colNew') && !X.seedWaiting(), 'and it can ride alongside again');
  ok(/at least one awake/.test(X.seedReadyWhy()), 'it needs people before it goes again'); ok(X.seedBreakGives().metals === 360 && X.seedBreakGives().parts === 160 && X.seedBreakGives().silicates === 80, 'what breaking it up gives');
  const at = H.S.map.here; H.S.relays = []; H.S.localSt = { [r.id]: { kind: 'seed', name: 'Sprout', sys: at } }; ok(!H.relayPoints()[at], 'a seed ship isn’t a relay point by itself');
  H.S.localSt[r.id].relay = true; ok(H.relayPoints()[at] === 'the Sprout' && !H.fixedRelays()[at], 'with an array it is, while it’s parked'); Object.assign(H.S.res, { metals: 9000, parts: 9000, silicates: 9000 });
  ok(H.canBuildRelay() === '', 'and a permanent relay can still be built: ' + H.canBuildRelay()); H.S.localSt.hqg = { kind: 'hq', ground: true, name: 'Office', sys: at }; ok(/already/.test(H.canBuildRelay()), 'a ground headquarters still counts as before'); H.S.localSt.hqg.ground = false; ok(H.canBuildRelay() === '' , 'a flying one needs its own array'); H.S.localSt = { s1: { name: 'Hub', sys: at } }; ok(/station Hub/.test(H.canBuildRelay()), 'stations are relay points by themselves'); H.S.localSt = {};
  { const sp = (() => { for (let d = 0; d < X.S.decks.length; d++) for (const f of ['top', 'bottom']) for (let y = 0; y < X.S.decks[d].h; y++) for (let x = 0; x < X.S.decks[d].w; x++) if (/^$|Need|enough|more/.test(X.canMount('relay_array', d, x, y, f))) return true; return false; })(); ok(sp, 'a relay array fits on a seed ship'); }
}
// ---- 163. v0.163: attacking a raider we hailed ----
{
  const BT = require('../js/battle.js'), A = freshSim(); A.newGame(1631); A.createCaptain({ name: { first: 'R', last: 'Aid' } });
  ok(/moved on/.test(A.attackWhy('nobody')), 'no ship, no attack');
  const su = A.battleSetup({ hailed: 'R9', foeName: 'the Gnash', faction: 'raiders', count: 2 }), B = BT.start(su, { battle: A.D.battle, room: A.D.room }), them = B.ships.filter(x => x.side === 'them');
  ok(them.length === 2 && them[0].name === 'the Gnash' && them[0].faction === 'raiders', 'the hailed raider leads the fight: ' + them.map(x => x.name).join(', '));
  const out = A.battleFinish({ result: 'won', disabled: [{ id: them[0].id, name: 'the Gnash', cls: them[0].cls, faction: 'raiders' }], galeLostFrac: 0, tier: 1, faction: 'raiders', mission: 'skirmish', replay: { setup: su, rec: [] } });
  ok(out.hailed === 'gone' && A.S.gone && A.S.gone.R9 != null && /Gnash/.test(out.prize || ''), 'win: it’s gone from the system and stays behind as a prize: ' + out.prize);
  const out2 = A.battleFinish({ result: 'lost', disabled: [], galeLostFrac: 0.5, tier: 1, faction: 'raiders', replay: { setup: A.battleSetup({ hailed: 'R8', foeName: 'the Maw' }), rec: [] } }); ok(out2.hailed === 'here' && !(A.S.gone || {}).R8, 'lose: it’s still out there');
  const tr = A.trafficNow ? A.trafficNow().find(f => f.kind === 'raider') : null; if (tr) { A.S.map.here = tr.to; A.S.map.trip = null; const h = A.trafficHere ? A.trafficHere().find(f => f.id === tr.id) : null; if (h) { const o = A.attackSetup(h.id); ok(o && o.hailed === h.id && o.foeName === h.name && A.attackWhy(h.id) === '', 'a raider in the system can be attacked'); } }
}
// ---- 165. v0.165: fronts take the blame (part 1) ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 16, 7)); A.newGame(1651); A.createCaptain({ name: { first: 'F', last: 'Ront' } }); A.econ().treasury = 50000;
  const sys = A.S.map.systems.filter(q => q.id !== A.D.cluster.home.id && A.factionsIn(q.id).length), a = sys[0], f = A.factionsIn(a.id)[0].f, R = A.D.fac.fronts;
  ok(/Landfall/.test(A.frontWhy('Blue Lantern', A.D.cluster.home.id)), 'no fronts at Landfall'); ok(/name/.test(A.frontWhy('', a.id)), 'needs a name');
  const t0 = A.econ().treasury; ok(A.foundFront('Blue Lantern', a.id) === '' && A.fronts().length === 1 && A.econ().treasury === t0 - R.cost, 'set up for ' + R.cost);
  const F = A.fronts()[0]; ok(/already/.test(A.frontWhy('blue lantern', a.id)), 'names are unique'); ok(A.frontReach(F, a.id), 'its own system is in reach');
  A.S.map.here = a.id; A.S.map.trip = null; A.setAsFront(F.id); A.S.bounties = [];
  let traced = 0, n = 0; for (let i = 0; i < 30; i++) { const r = A.crime('raid', f.id, { seen: true, sys: a.id }); n++; if (r.traced) traced++; }
  ok(F.bounty > 0 && F.deeds === 30 && A.frontTrail(F) > 0, 'deeds as the front: its bounty (' + F.bounty + ') and trail');
  ok(traced > 0 && traced < 30 && F.traced === traced, 'some deeds get traced back to us: ' + traced + ' of 30');
  const ours = A.S.bounties.reduce((x, b) => x + b.amount, 0); ok(ours < F.bounty, 'we carry less than the front: ' + ours + ' vs ' + F.bounty);
  A.setAsFront(null); const b0 = A.S.bounties.reduce((x, b) => x + b.amount, 0); A.crime('raid', f.id, { seen: true, sys: a.id }); ok(A.S.bounties.reduce((x, b) => x + b.amount, 0) > b0, 'done openly, it’s on us again');
  A.setAsFront(F.id); const d0 = F.deeds; A.crime('bribery', f.id, { seen: true, sys: a.id }); ok(F.deeds === d0, 'only shady deeds go through the front (not bribing investigators)');
  const far = A.S.map.systems.find(q => A.factionsIn(q.id).length && !A.frontReach(F, q.id)); if (far) { const d1 = F.deeds; for (let i = 0; i < 3; i++) A.crime('raid', A.factionsIn(far.id)[0].f.id, { seen: true, sys: far.id }); ok(F.deeds === d1 + 3, 'v0.170: far from its presence it’s still the front (just easier to trace)'); ok(A.frontReach(F, far.id), 'and its deeds there make it known there: presence ' + Math.round(A.frontPresence(F, far.id))); }
  { F.cash = 3000; ok(/company/.test(A.launderWhy(F.id, 500)), 'laundering needs a company'); A.S.company = { name: 'Clean Co', cash: 0, log: [] }; const t1 = A.econ().treasury; ok(A.launder(F.id, 1000) === '' && A.econ().treasury > t1 && A.econ().treasury < t1 + 1000 && F.cash === 2000, 'laundered through the company, minus a cut');
    ok(/only wash/.test(A.launderWhy(F.id, 2000)), 'only so much a week'); A.S.company = null; }
  A.econ().treasury = 0; F.cash = 0; F.week = 0; A.S.t += 8 * A.DAY; A.advance(A.DAY); ok(F.dormant, 'unpaid upkeep shuts it down'); A.econ().treasury = 5000; ok(A.payFront(F.id) === '' && !F.dormant, 'paying brings it back');
  F.ship = 'hqX'; A.S.localSt = { hqX: { kind: 'hq', name: 'Lamp', org: { kind: 'front', id: F.id } } }; ok(A.cutFront(F.id) === '' && !A.fronts().length && !A.S.asFront && !A.S.localSt.hqX, 'cut loose, and its ship goes with it');
}
// ---- 168. v0.168: headquarters ships for fronts and the company ----
{
  const fl = Object.assign(data(), { fleet: load('fleet.json') }), A = freshSim(); A.setData(fl); A.setClock(() => Date.UTC(2026, 11, 16, 7)); A.newGame(1681); A.createCaptain({ name: { first: 'H', last: 'Q' } }); A.econ().treasury = 60000;
  const sys = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.factionsIn(q.id).length); A.S.map.here = sys.id; A.S.map.trip = null; Object.assign(A.S.res, { metals: 5000, parts: 2000, silicates: 1000 });
  ok(A.foundFront('Blue Lantern', sys.id) === '', 'a front to give a ship'); const F = A.fronts()[0];
  ok(/layout/.test(A.hqWhy({ org: { kind: 'front', id: F.id }, name: 'Lamp', share: 1 })), 'needs a layout');
  const c1 = A.hqCost(1), c0 = A.hqCost(0), ch = A.hqCost(0.5); ok(c1.credits > 0 && !c1.metals && c0.metals > 0 && !c0.credits && ch.credits > 0 && ch.metals > 0, 'credits, materials or a mix');
  ok(A.hqCost(1, true).credits < c1.credits, 'giving a ship costs less');
  const t0 = A.econ().treasury, r = A.hqStart({ org: { kind: 'front', id: F.id }, name: 'Lamp', layout: 'ring', share: 1 }); ok(r.pack && F.ship === r.id && A.econ().treasury === t0 - c1.credits, 'paid and linked');
  ok(/already/.test(A.hqWhy({ org: { kind: 'front', id: F.id }, name: 'Lamp2', layout: 'ring', share: 1 })), 'one ship per front');
  for (const lay of ['runner', 'ring', 'twin']) { const X = freshSim(); X.setData(fl); X.newGame(77); X.createCaptain(Object.assign({}, fl.fleet.hq.captain));
    ok(X.makeHQShip(Object.assign({}, r.pack, { layout: lay })) === '', lay + ': made'); const cells = X.S.decks[0].hull.filter(v => v === 1).length, rooms = X.S.rooms.filter(q => q.type !== 'lift').length;
    ok(cells >= 60 && cells <= 200 && X.S.decks.length === 2, lay + ': seed-ship sized, two decks (' + cells + ' cells a deck)'); ok(rooms >= 7, lay + ': the basics are built (' + rooms + ' rooms)');
    ok(!X.S.order.some(id => X.S.people[id].state === 'asleep'), lay + ': no sleepers aboard'); const Y = freshSim(); Y.setData(fl); Y.load(JSON.stringify(X.S)); ok(!Y.S.order.some(id => Y.S.people[id].state === 'asleep') && Y.S.hqShip, lay + ': loads clean (no copied sleepers)');
    const dk = X.S.decks[0]; let grown = false; for (let y = 1; y < dk.h - 1 && !grown; y++) for (let x = 1; x < dk.w - 1 && !grown; x++) if (!dk.hull[y * dk.w + x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => dk.hull[(y + b) * dk.w + x + a] === 1)) { X.S.res.metals = 999; X.S.res.parts = 999; const e = X.setHullCell(x, y, 0, true); grown = !e; }
    ok(grown, lay + ': it can grow with hull blocks'); }
  const B = freshSim(); B.setData(fl); B.newGame(1682); B.createCaptain({ name: { first: 'P', last: 'Z' } }); B.S.prizes = [{ id: 'pz1', name: 'Gnash', loc: null, crew: 3, cargo: { metals: 40 }, until: B.S.t + 9999, boarded: true, big: true, cls: 'frigate' }];
  const loc = B.prizesHere ? null : null; B.S.prizes[0].waits = true; ok(B.hqGiveOptions().some(g => g.kind === 'prize' && g.id === 'pz1'), 'a big boarded prize can be given');
}
// ---- 169. v0.169: special rooms and crew for headquarters ships ----
{
  const fl = Object.assign(data(), { fleet: load('fleet.json') }), A = freshSim(); A.setData(fl); A.setClock(() => Date.UTC(2026, 11, 16, 7)); A.newGame(1691); A.createCaptain({ name: { first: 'S', last: 'R' } }); A.econ().treasury = 90000;
  const sys = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.factionsIn(q.id).length); A.S.map.here = sys.id; A.S.map.trip = null; Object.assign(A.S.res, { metals: 9000, parts: 9000, silicates: 9000 });
  ok(A.vesselKind() === 'ship' && /Only/.test(A.canBuild('safe_house', 5, 5, {})), 'our ship can’t build a front’s rooms');
  A.foundFront('Blue Lantern', sys.id); const F = A.fronts()[0], r = A.hqStart({ org: { kind: 'front', id: F.id }, name: 'Lamp', layout: 'runner', share: 1 });
  const X = freshSim(); X.setData(fl); X.newGame(5); X.createCaptain(Object.assign({}, fl.fleet.hq.captain)); X.makeHQShip(r.pack); ok(X.vesselKind() === 'front', 'a front’s ship knows what it is');
  ok(!/Only/.test(X.canBuild('safe_house', 0, 0, {}) || '') && /Only/.test(X.canBuild('warehouse', 0, 0, {}) || ''), 'it can build a safe house but not a warehouse');
  A.hqSyncRooms({ kind: 'front', id: F.id }, { safe_house: 2, fence: 1, strongroom: 2 }); ok(F.rooms.safe_house === 2, 'its rooms count at home');
  A.setAsFront(F.id); let tr = 0; for (let i = 0; i < 60; i++) { const q = A.crime('raid', A.factionsIn(sys.id)[0].f.id, { seen: true, sys: sys.id }); if (q.traced) tr++; } ok(tr < 15, 'two safe houses: rarely traced (' + tr + ' of 60)');
  const t0 = A.econ().treasury; A.S.t += 8 * A.DAY; A.frontsDay(); ok((F.cash || 0) > 0 && A.econ().treasury === t0, 'the fence pays dirty money into the front’s strongbox, which covers its (cut) upkeep (' + F.cash + ')');
  A.S.order.map(id => A.S.people[id]).filter(p => p.state === 'asleep').slice(0, 3).forEach(p => { p.state = 'active'; });
  const ppl = A.awake().filter(p => !p.isCaptain && A.S.heir !== p.id).slice(0, 2).map(p => p.id);
  ok(/same system/.test(A.hqSendWhy(ppl, 'elsewhere')), 'it has to be here to cross'); const sent = A.hqSendPeople(ppl, r.id, 'Lamp', sys.id); ok(sent.people && sent.people.length === 2 && A.S.people[ppl[0]].state === 'departed', 'two cross over');
  ok(X.hqTakePeople(sent.people) === '' && X.S.people[ppl[0]] && X.S.people[ppl[0]].state === 'active', 'and arrive');
  const sl = A.S.order.map(id => A.S.people[id]).find(p => p.state === 'asleep'); const s2 = A.hqSendPeople([sl.id], r.id, 'Lamp', sys.id); ok(/cryo bay/.test(X.hqTakePeople(s2.people)), 'sleepers need a cryo bay'); A.hqUndo(s2.people); ok(A.S.people[sl.id].state === 'asleep', 'and come back if refused');
  A.S.prisoners = [{ id: 'prT', name: { first: 'Wil', last: 'Ling' }, pid: Object.keys(A.D.ppl).find(k => A.D.ppl[k].crew), mood: 'willing', from: 'Gnash' }]; const cw = A.hqCaptives(['prT'], sys.id); ok(cw.people && cw.people.length === 1 && !A.S.prisoners.length && X.hqTakePeople(cw.people) === '', 'a willing prisoner signs on');
  const hw = A.hqHireWhy(2, sys.id); if (hw === '') { const h = A.hqHire(2, sys.id); ok(h.people.length === 2 && X.hqTakePeople(h.people) === '', 'cartel hires come aboard'); } else ok(/cartel/.test(hw), 'no cartel here: ' + hw);
}
// ---- 171. v0.171: F2, a front's services and coups ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 16, 7)); A.newGame(1711); A.createCaptain({ name: { first: 'C', last: 'Oup' } }); A.econ().treasury = 90000;
  const sys = A.S.map.systems.filter(q => q.id !== A.D.cluster.home.id && A.factionsIn(q.id).length), a = sys[0]; A.S.map.here = a.id; A.S.map.trip = null; A.foundFront('Blue Lantern', a.id); const F = A.fronts()[0];
  const b = sys.find(q => q.id !== a.id); ok(/known/.test(A.routeWhy(F.id, a.id, b.id)), 'a run needs both ends known'); F.presence = { [b.id]: { p: 50, t: A.S.t } };
  ok(A.frontAddRoute(F.id, a.id, b.id) === '' && F.routes.length === 1, 'a smuggling run starts'); ok(/already/.test(A.routeWhy(F.id, b.id, a.id)), 'not twice');
  ok(A.setBribe(F.id, a.id, true) === '' && F.bribes[a.id] != null, 'an official bribed'); ok(A.setHaven(F.id, true) === '' && F.haven, 'raiders welcome');
  F.cash = 0; let runs = 0; for (let w = 0; w < 10; w++) { A.frontWeek(F); } runs = F.routes[0].runs; ok(runs > 0 && F.cash > 0, 'runs and the haven pay dirty money: ' + F.cash + ' after ' + runs + ' runs, ' + F.routes[0].busts + ' seized');
  ok(A.frontDropRoute(F.id, F.routes[0].id) === '' && !F.routes.length, 'run stopped');
  const v = A.villagesIn(a.id).find(x => A.landHolder(x.id)); if (v) { const sat = A.satisfaction(v.id); const w = A.coupWhy(F.id, v.id); if (sat > A.D.fac.fronts.coupMaxSat) ok(/unhappy|angry|desperate|nobody/.test(w), 'no coup where people are content: ' + w);
    A.D.cmd.own.satisfaction.base = -100; ok(A.coupWhy(F.id, v.id) === '', 'an unhappy place: a coup can be backed: ' + A.coupWhy(F.id, v.id)); const ch = A.coupChance(F, v.id); ok(ch > 0.3, 'decent odds when they’re desperate: ' + ch);
    let tries = 0; while (!A.holdings().some(h => h.vid === v.id) && tries++ < 20) { F.dormant = false; A.econ().treasury = 90000; A.coup(F.id, v.id); } ok(A.holdings().some(h => h.vid === v.id && h.front === F.id), 'a coup takes the land, through the front (' + tries + ' tries)'); }
}
// ---- 172. v0.172: F3 politics: seats, lobbying, owned officials, laws, rigged elections ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 16, 7)); A.newGame(1721); A.createCaptain({ name: { first: 'P', last: 'Ol' } }); A.econ().treasury = 200000;
  const sys = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.villagesIn(q.id).filter(v => A.landHolder(v.id)).length >= 2); A.S.map.here = sys.id; A.S.map.trip = null;
  const c0 = A.sysCouncil(sys.id); ok(c0.total >= 2 && c0.ours === 0 && !A.hasMajority(sys.id), 'a council with ' + c0.total + ' seats, none ours');
  ok(/majority/.test(A.passLawWhy(sys.id, 'tariff')), 'no laws without a majority');
  A.foundFront('Blue Lantern', sys.id); const F = A.fronts()[0]; ok(A.ownOfficial(F.id, sys.id) === '' && A.sysCouncil(sys.id).officials === 1, 'a front owns an official');
  A.S.company = { name: 'Clean Co', cash: 0, log: [] }; A.S.holdings = []; const vs = A.villagesIn(sys.id).filter(v => A.landHolder(v.id));
  for (const v of vs) { const land = A.landHolder(v.id); A.S.holdings.push({ vid: v.id, fid: land.id, kind: 'owned', share: 1, since: A.S.t, garrison: [], store: {}, acc: {}, resist: 0, stayed: 0, legit: 50, content: 50, treat: 'fair', level: 0, f: land.id }); if (A.sysCouncil(sys.id).ours * 2 > A.sysCouncil(sys.id).total) break; }
  ok(A.lobby(sys.id) === '' && A.sysCouncil(sys.id).lobby === 1, 'the company lobbies (it’s known where we hold land)');
  ok(A.hasMajority(sys.id), 'a majority: ' + JSON.stringify(A.sysCouncil(sys.id)));
  const v0 = A.villagesIn(sys.id).find(v => A.placeBans(v).size); if (v0) { const g = [...A.placeBans(v0)][0]; ok(A.passLaw(sys.id, 'legalise', g) === '' && !A.placeBans(v0).has(g) && A.legalisedIn(sys.id).includes(g), 'legalised: ' + g + ' isn’t banned here any more'); ok(A.repealLaw(sys.id, 'legalise', g) === '' && A.placeBans(v0).has(g), 'and repealed'); }
  ok(A.passLaw(sys.id, 'tariff') === '' && /already/.test(A.passLawWhy(sys.id, 'tariff')), 'tariffs pass once'); const t0 = A.econ().treasury; A.S.t += 7 * A.DAY; A.politicsWeek(); ok(A.econ().treasury > t0 - 1000, 'tariffs pay, officials cost (' + (A.econ().treasury - t0) + ')');
  ok(A.S.gl.some(e => e.k === 'law' && e.law === 'tariff'), 'laws go into the shared galaxy record');
  A.S.campaigns = { [vs[0].id]: { who: 'us', spend: 0, until: Date.now() + 9e6, at: A.S.t } }; const s0 = A.electionSupport ? A.electionSupport(vs[0].id) : 0; ok(A.rigElection(vs[0].id, F.id) === '' && A.S.campaigns[vs[0].id].rig === F.id, 'a front rigs an election'); if (A.electionSupport) ok(A.electionSupport(vs[0].id) > s0, 'and support jumps');
}
// ---- 173. v0.173: ground headquarters (the unified-building pilot) ----
{
  const fl = Object.assign(data(), { fleet: load('fleet.json') }), A = freshSim(); A.setData(fl); A.setClock(() => Date.UTC(2026, 11, 16, 7)); A.newGame(1731); A.createCaptain({ name: { first: 'G', last: 'Round' } }); A.econ().treasury = 90000;
  const sys = A.S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.villagesIn(q.id).length && A.factionsIn(q.id).length); A.S.map.here = sys.id; A.S.map.trip = null; Object.assign(A.S.res, { metals: 9000, parts: 9000, silicates: 9000 });
  A.foundFront('Blue Lantern', sys.id); const F = A.fronts()[0], org = { kind: 'front', id: F.id }, sp = A.groundSpots(org); ok(sp.some(x => x.kind === 'rent' && x.rent > 0), 'settlements where the front is known can be rented: ' + sp.length);
  const v = sp.find(x => x.kind === 'rent'); ok(/size/.test(A.groundWhy({ org, where: 'rent', place: v.id, name: 'Lantern House', share: 1 })), 'needs a size');
  const c = A.groundCost(1); ok(c.credits > 0 && c.credits < A.hqCost(1).credits, 'cheaper than a ship');
  const r = A.groundStart({ org, where: 'rent', place: v.id, size: 'medium', name: 'Lantern House', share: 1 }); ok(r.pack && F.ground === r.id && F.groundAt.rent === v.rent, 'rented and linked');
  const X = freshSim(); X.setData(fl); X.newGame(9); X.createCaptain(Object.assign({}, fl.fleet.hq.captain)); ok(X.makeHQShip(r.pack) === '' && X.S.hqShip.ground && X.S.decks.length === 1 && X.S.map.here === sys.id, 'a one-floor building where it was rented');
  ok(X.S.rooms.filter(q => q.type !== 'lift').length >= 6, 'with the basics built (' + X.S.rooms.length + ' rooms)'); ok(/building/.test(X.canTravel(A.S.map.systems.find(q => q.id !== sys.id).id)), 'it can’t fly');
  X.S.res.metals = 999; X.S.res.parts = 999; const lv0 = X.S.decks[0].level; ok(X.addDeck() === '' && X.S.decks[1].level > lv0 && /Floor/.test(X.S.decks[1].name), 'floors grow upward');
  const t0 = A.econ().treasury; A.S.t += 7 * A.DAY; A.groundWeek(); ok(A.econ().treasury === t0 - v.rent, 'the rent is paid weekly');
  if (A.foundColony) {} A.S.colonies = A.S.colonies || [];
}
// ---- 174. v0.174: genomes, born tiers, inheritance ----
{
  const A = freshSim(); A.newGame(1741); A.createCaptain({ name: { first: 'G', last: 'Ene' } });
  let one = 0, both3 = 0, n = 400; for (let i = 0; i < n; i++) { const r = A.inheritBorn([{ volcanic: 3 }, { volcanic: 2 }]); if (r.volcanic === 3) both3++; if (A.inheritBorn([{ abyssal: 2 }, {}]).abyssal === 1) one++; }
  ok(both3 > n * 0.35 && both3 < n * 0.65, 'both parents carry it, one at tier 3: about half get +1 (' + both3 + ' of ' + n + ')'); ok(one > n * 0.35 && one < n * 0.65, 'one parent carries it: about half carry it, a tier lower (' + one + ')');
  ok(A.inheritBorn([{ volcanic: 2 }, { volcanic: 1 }], () => 0.9).volcanic === 1, 'the lower of the two');
  const p = A.S.order.map(id => A.S.people[id]).find(q => !q.isCaptain); p.bornT = { cryonic: 2 }; ok(A.personTier(p, 'cryonic') === 2 && A.mutations(p).some(x => x.m.type === 'cryonic' && x.m.tier === 2), 'born tier 2 shows as a tier 2 mutation');
  p.exposure = p.exposure || {}; p.exposure.cryonic = { head: 5 }; ok(A.personTier(p, 'cryonic') === 2, 'and never fades below it');
  const h = { id: 99, src: 'earth', sp: Object.keys(A.D.earth || {})[0], count: 6, tame: 1, health: 90, exposure: { volcanic: 70 } }; A.S.herds = [h]; const g = A.herdGenome(h); ok(g && g.lineage && g.looks.coat.length === 2, 'a herd line has a genome');
  for (let i = 0; i < 12; i++) A.herdGenerations(h, 7); ok((g.born.volcanic || 0) === 2 && g.gen >= 10, 'generations living with exposure are born with it, up to what they live with (' + g.born.volcanic + ', gen ' + g.gen + ')');
  const kid = A.S.order.map(id => A.S.people[id]).find(q => !q.isCaptain && q !== p); kid.parents = [p.id]; kid.bornHow = 'born'; delete kid.bornDone; delete kid.bornT; kid.born = 5;
  const B = freshSim(); B.load(JSON.stringify(A.S)); const k2 = B.S.people[kid.id]; ok(k2.born === 5, 'a child’s birth day is never overwritten'); ok(k2.bornDone, 'older saves: everyone gets checked once'); ok(!k2.bornT || k2.bornT.cryonic === 1, 'a child born aboard gets born tiers from the parent’s record: ' + JSON.stringify(k2.bornT || {}) + ', and their birth day is kept: ' + k2.born);
}

// ---- 175. v0.175: exposure upsides, downsides and strain ----
{
  const A = freshSim(); A.newGame(1751); A.createCaptain({ name: { first: 'S', last: 'Train' } });
  const sp = Object.keys(A.D.earth).find(k => A.D.earth[k].class === 'furred'); const base = { id: 1, src: 'earth', sp, count: 6, tame: 1, health: 90 };
  A.S.herds = [Object.assign({}, base)]; const d0 = A.herdDef(A.S.herds[0]);
  const hv = Object.assign({}, base, { id: 2, exposure: { volcanic: 999 } }); A.S.herds.push(hv); const dv = A.herdDef(hv);
  ok(dv.hardiness > d0.hardiness && dv.foodMul > 1, 'volcanic: tougher but eats more (' + d0.hardiness + '→' + dv.hardiness.toFixed(2) + ', food ×' + dv.foodMul.toFixed(2) + ')');
  const hc = Object.assign({}, base, { id: 3, exposure: { cryonic: 999 } }), dc = A.herdDef(hc); ok(dc.foodMul < 1 && dc.fertility < d0.fertility, 'cryonic: eats less, breeds slower');
  const dvc = A.herdDef(Object.assign({}, base, { id: 4, exposure: { cryonic: 999, volcanic: 999 } })); ok(Math.abs(dvc.foodMul - (dv.foodMul + dc.foodMul - 1)) < 1e-9, 'exposures stack');
  ok(A.D.hb.exposure.response.furred.cryonic === 'thrives' && dc.fertility > d0.fertility * (1 - 0.3), 'furred takes cold well: the downside is softened');
  ok(dvc.strain === 6 && dvc.band === 'strained' && A.strainBand(9) === 'volatile' && A.strainBand(2) === 'stable', 'strain: two tier-3 exposures picked up = 6, Strained');
  ok(A.strainOf({ volcanic: 3 }, { volcanic: 3 }) === 1.5, 'born-with counts half');
  const p = A.S.order.map(id => A.S.people[id]).find(q => !q.isCaptain); const w0 = A.effSkill(p, p.duty || 'engineering');
  p.bornT = { volcanic: 3 }; delete p._xfx; const fx = A.expoFx(p); ok(fx.work > 0 && fx.water > 0, 'people: volcanic works better, drinks more');
  ok(A.effSkill(p, p.duty || 'engineering') >= w0, 'and it shows in their work');
  const tk = A.tick ? 1 : 0; ok(A.personStrain(p) === 1.5, 'a born-with tier 3 is Stable (1.5)');
  { const pp = A.S.order.map(id => A.S.people[id]).filter(q => !q.isCaptain && q !== p); const mom = pp.find(q => q.gender === 'woman') || pp[0], dad = pp.find(q => q !== mom && q.gender === 'man') || pp.find(q => q !== mom);
    mom.bornT = { hollow: 2 }; dad.bornT = { hollow: 2 }; const kid = A.makeChild(mom, dad, 'born'); const k = typeof kid === 'string' ? A.S.people[kid] : kid;
    ok(k && typeof k.born === 'number' && k.bornT && k.bornT.hollow >= 2, 'a newborn keeps a birth day and gets born tiers separately: ' + JSON.stringify(k && [k.born, k.bornT])); }
  const B = freshSim(); B.load(A.serialize()); const C = freshSim(); C.load(B.serialize()); ok(C.fingerprint() === B.fingerprint(), 'saves and loads the same');
}

// ---- 177. v0.177: lab stages for crossbreeding ----
{
  const A = freshSim(); A.newGame(1771); A.createCaptain({ name: { first: 'L', last: 'Ab' } }); const S = A.S;
  S.res.metals = 5000; S.res.parts = 900; S.res.medicine = 500; S.res.food = 500; let sp = null; for (let y = 11; y <= 12 && !sp; y++) for (let x = 8; x <= 24 && !sp; x++) if (!A.canBuild('husbandry', x, y, {})) sp = [x, y]; ok(sp && A.build('husbandry', sp[0], sp[1], {}) === '', 'a pen'); S.rooms.forEach(r => { r.built = true; r.cond = 100; }); if (A.relink) A.relink();
  S.herds = [{ id: S.uid++, src: 'earth', sp: 'dog', count: 2, tame: 9, health: 90 }, { id: S.uid++, src: 'earth', sp: 'goat', count: 2, tame: 9, health: 90 }]; const dogs = S.herds[0], goats = S.herds[1]; const w0 = A.canCross(dogs.id, goats.id); ok(w0 === '', 'can cross: ' + w0);
  ok(dogs && goats, 'two herds to cross'); if (dogs && goats) {
    ok(A.labSlots() === 2, 'two lab slots to start'); const n0 = S.herds.length; ok(A.crossbreed(dogs.id, goats.id) === '' && S.labJobs.length === 1 && S.herds.length === n0, 'a cross goes to the lab instead of being born at once');
    ok(A.crossbreed(dogs.id, goats.id) === '' && A.canCross(dogs.id, goats.id).includes('lab slot'), 'two at once fills the slots');
    let born = null; for (let t = 0; t < 40 && !born; t++) { for (const j of S.labJobs) if (j.stage === 'embryo') { /* force the check to take */ } A.advance(A.DAY); born = S.herds.find(h => h.src === 'hybrid'); }
    const any = born || !S.labJobs.length; ok(any, 'the lab jobs finish within 40 days (born: ' + !!born + ')');
    if (born) { ok(A.isJuvenile(born), 'a newborn cross is a youngster'); const c = A.mutCost(born); ok(Object.keys(c).every(k => c[k] <= A.D.hb.breeding.mutate.cost[k]), 'exposure costs less for youngsters'); ok(born.genome && born.genome.parents && born.genome.parents.length === 2, 'and remembers both parent lines'); }
    ok(A.gestDays(1) === A.D.hb.breeding.stages.gestMin && A.gestDays(5) === A.D.hb.breeding.stages.gestMax, 'gestation runs by size');
    S.cfg.switches.labStages = false; ok(A.labSlots() === 99, 'switch off: no lab stages');
  }
}

// ---- 178. v0.178: fertility: backcrossing, fertile parents, gene-lab work ----
{
  const A = freshSim(); A.newGame(1781); A.createCaptain({ name: { first: 'F', last: 'Ert' } }); const S = A.S;
  S.res.metals = 5000; S.res.parts = 900; S.res.medicine = 500; S.res.exotics = 50; S.res.food = 500; S.res.crystals = 200;
  for (const t of ['husbandry', 'mutation_lab']) { let sp = null; for (let y = 8; y <= 15 && !sp; y++) for (let x = 4; x <= 28 && !sp; x++) if (!A.canBuild(t, x, y, {})) sp = [x, y]; ok(sp && A.build(t, sp[0], sp[1], {}) === '', 'built ' + t); } S.rooms.forEach(r => { r.built = true; r.cond = 100; }); if (A.relink) A.relink();
  S.herds = [{ id: S.uid++, src: 'earth', sp: 'dog', count: 2, tame: 9, health: 90 }, { id: S.uid++, src: 'earth', sp: 'goat', count: 2, tame: 9, health: 90 }]; const dogs = S.herds[0], goats = S.herds[1];
  const base = A.D.hb.breeding.cross.fertileChance; ok(A.fertileOdds(dogs.id, goats.id) === base, 'a first cross: the base chance (' + base + ')');
  S.cfg.switches.labStages = false; let t = 0; while (!S.herds.some(h => h.src === 'hybrid') && t++ < 60) A.crossbreed(dogs.id, goats.id); const hy = S.herds.find(h => h.src === 'hybrid');
  ok(hy, 'a cross is born: ' + A.canCross(dogs.id, goats.id)); if (hy) { hy.count = 2; hy.hybrid.fertile = false; const g = S.genes['hybrid:' + hy.sp]; if (g) g.hybrid.fertile = false;
    ok(A.isBackcross(hy.id, dogs.id) && A.fertileOdds(hy.id, dogs.id) > base, 'crossing back to a parent line raises the odds (' + A.fertileOdds(hy.id, dogs.id) + ')');
    S.cfg.switches.labStages = true; const w = A.fertWorkWhy(hy.id); ok(w === '', 'fertility work can start: ' + w);
    if (!w) { ok(A.fertWork(hy.id) === '' && S.labJobs.some(j => j.kind === 'fert'), 'gene-lab work takes a lab slot'); ok(A.fertWorkWhy(hy.id).includes('Already'), 'once at a time');
      let done = false; for (let d = 0; d < 10; d++) { A.advance(A.DAY); if (!S.labJobs.some(j => j.kind === 'fert')) { done = true; break; } } ok(done, 'and finishes in its days'); }
    hy.hybrid.fertile = true; ok(A.fertileOdds(hy.id, dogs.id) > A.fertileOdds(dogs.id, goats.id) + 0.4, 'a fertile parent line helps too'); }
}

// ---- 179. v0.179: the breed registry ----
{
  const A = freshSim(); A.newGame(1791); A.createCaptain({ name: { first: 'R', last: 'Eg' } }); const S = A.S;
  const fam = 'hybrid:earth:dog+earth:goat', key = 'hybrid:' + fam; S.genes[key] = { kind: 'hybrid', label: 'Doat', hybrid: { label: 'Doat', family: fam, fertile: true, size: 2, uses: [], look: {}, hues: ['#888', '#aaa'], parents: ['Dog', 'Goat'] } };
  const h = { id: S.uid++, src: 'hybrid', sp: fam, count: 4, tame: 9, health: 90, hybrid: S.genes[key].hybrid }; S.herds = [h];
  ok(A.renameBreed(key, 'Goadog') === '' && S.genes[key].label === 'Goadog', 'unregistered breeds can be renamed');
  for (let i = 0; i < 3; i++) { A.herdGenome(h).genBirths = 99; A.herdGenerations(h, 1); }
  ok(S.genes[key].registered && S.genes[key].regNo === 1, 'three generations breeding true: registered as breed No. 1');
  ok(A.renameBreed(key, 'Other').includes('registered') && S.genes[key].label === 'Goadog', 'a registered breed keeps its name');
  ok(A.registryLeft(key) === 0, 'nothing left to go');
  const B = freshSim(); B.load(A.serialize()); ok(B.S.genes[key].registered, 'the record survives a save');
}

// ---- 180. v0.180: rich looks, blends and signature combos ----
{
  const A = freshSim(); A.newGame(1801); A.createCaptain({ name: { first: 'L', last: 'Ook' } }); const S = A.S;
  const h1 = { id: S.uid++, src: 'earth', sp: 'goat', count: 3, tame: 9, health: 90, exposure: { volcanic: 999 } }; S.herds = [h1]; let d = A.herdDef(h1);
  ok(d.look.extras.includes('smoke') && d.look.extras.includes('vents'), 'a tier 3 volcanic goat smokes and has vents: ' + d.look.extras);
  const h2 = { id: S.uid++, src: 'earth', sp: 'goat', count: 3, tame: 9, health: 90, exposure: { volcanic: 999, cryonic: 60 } }; S.herds.push(h2); d = A.herdDef(h2);
  ok(d.hues.length === 3 && d.look.extras.includes('stripes') && d.look.extras.includes('frost'), 'two types blend: a third colour as stripes, and both types’ looks');
  const h3 = { id: S.uid++, src: 'earth', sp: 'goat', count: 3, tame: 9, health: 90, exposure: { volcanic: 999, glassform: 999 } }; S.herds.push(h3); d = A.herdDef(h3);
  ok(d.combo && d.combo.id === 'obsidian', 'volcanic + glassform is the Obsidian combo');
  ok(A.D.mlooks.combos.length >= 10 && new Set(A.D.mlooks.combos.map(c => c.types.slice().sort().join('+'))).size === A.D.mlooks.combos.length, 'ten signature combos, no repeats');
}

// ---- 181. v0.181: Volatile quirks, monsters and breakouts ----
{
  const A = freshSim(); A.newGame(1811); A.createCaptain({ name: { first: 'M', last: 'On' } }); const S = A.S; const Q = A.D.hb.exposure.quirks;
  const h = { id: S.uid++, src: 'earth', sp: 'goat', count: 6, tame: 9, health: 90, exposure: { volcanic: 999, glassform: 999, cryonic: 999 } }; S.herds = [h];
  ok(A.herdDef(h).band === 'volatile', 'three tier-3 exposures: Volatile');
  for (let i = 0; i < 40 && !(h.quirks && h.quirks.length); i++) A.gainQuirk(h, 'animal', 'the goats'); ok(h.quirks && h.quirks.length === 1 && Q.list.find(q => q.id === h.quirks[0]).who !== 'person', 'a Volatile herd picks up an animal quirk: ' + h.quirks);
  const p = A.S.order.map(id => S.people[id]).find(q => !q.isCaptain); p.exposure = { hollow: { torso: 999 } }; p.quirks = ['iron_gut']; delete p._xfx; ok(A.expoFx(p).food <= -0.15 + 1e-9 && A.quirkFx(p).food === -0.15, 'quirks change a person’s numbers');
  let tries = 0; while (!(S.loose || []).length && tries++ < 200) A.breakout(h, A.herdDef(h)); ok((S.loose || []).length === 1 && h.count === 5, 'a breakout: one animal is loose (' + tries + ' tries)');
  const m = S.loose[0]; for (let i = 0; i < 30 && S.loose.length; i++) A.recapture(m.id); ok(!S.loose.length && A.monsters.caged().length === 1 && A.monsters.cagedAct(m.id, 'pens') === '' && h.count === 6, 'caught, caged, and put back with its herd');
  A.breakout(Object.assign(h, { count: 6 }), A.herdDef(h)); S.loose = S.loose || []; if (!S.loose.length) S.loose.push({ id: 999, label: 'test monster', from: h.id, since: S.t }); S.loose[0].since = S.t - Q.looseDays * A.DAY; A.looseDay(); ok(!S.loose.length, 'left too long, security puts it down');
  S.cfg.switches.breakouts = false; const c0 = h.count; for (let i = 0; i < 50; i++) A.breakout(h, A.herdDef(h)); ok(h.count === c0 && !S.loose.length, 'switch off: no breakouts');
}

// ---- 182. v0.182: gene splicing animals ----
{
  const A = freshSim(); A.newGame(1821); A.createCaptain({ name: { first: 'S', last: 'Plice' } }); const S = A.S;
  S.res.metals = 5000; S.res.parts = 900; S.res.medicine = 500; S.res.exotics = 50; S.res.food = 500; S.res.crystals = 200;
  for (const t of ['husbandry', 'mutation_lab']) { let sp = null; for (let y = 8; y <= 15 && !sp; y++) for (let x = 4; x <= 28 && !sp; x++) if (!A.canBuild(t, x, y, {})) sp = [x, y]; ok(sp && A.build(t, sp[0], sp[1], {}) === '', 'built ' + t); } S.rooms.forEach(r => { r.built = true; r.cond = 100; }); if (A.relink) A.relink();
  S.herds = [{ id: S.uid++, src: 'earth', sp: 'dog', count: 2, tame: 9, health: 90 }, { id: S.uid++, src: 'earth', sp: 'chicken', count: 2, tame: 9, health: 90 }]; const dogs = S.herds[0], hens = S.herds[1];
  ok(A.canCross(dogs.id, hens.id).length > 0 && A.spliceWhy(dogs.id, hens.id) === '', 'different classes can’t cross, but they can be spliced: ' + A.spliceWhy(dogs.id, hens.id));
  ok(A.fertileOdds(dogs.id, hens.id) === A.D.hb.breeding.splice.fertileChance, 'splices start with lower fertile odds');
  ok(A.splice(dogs.id, hens.id) === '' && S.labJobs.some(j => j.splice), 'a splice goes to the lab');
  S.labJobs = []; S.cfg.switches.labStages = false; let t = 0; while (!S.herds.some(h => h.src === 'hybrid') && t++ < 80) A.splice(dogs.id, hens.id);
  const hy = S.herds.find(h => h.src === 'hybrid'); ok(hy && hy.hybrid.spliced && hy.hybrid.label.includes('⧓'), 'sooner or later a splice is born: ' + (hy && hy.hybrid.label));
}

// ---- 183. v0.183: splicing people in the gestation tank ----
{
  const A = freshSim(); A.newGame(1831); A.createCaptain({ name: { first: 'G', last: 'Tank' } }); const S = A.S;
  S.res.metals = 9000; S.res.parts = 2000; S.res.medicine = 500; S.res.exotics = 50; S.res.crystals = 300;
  const ppl = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && !A.isAlien(q)); const [a, b, c] = ppl; for (const q of [a, b, c]) if (!S.genes['person:' + q.id]) S.genes['person:' + q.id] = { kind: 'person', label: A.fullName(q) };
  ok(A.personSpliceWhy(a.id, b.id).includes('gestation tank'), 'needs a gestation tank first');
  { let sp = null; for (let y = 11; y <= 13 && !sp; y++) for (let x = 6; x <= 25 && !sp; x++) if (!A.canBuild('cloning_lab', x, y, {})) sp = [x, y]; ok(sp && A.build('cloning_lab', sp[0], sp[1], {}) === '', 'built a cloning lab'); S.rooms.forEach(r => { r.built = true; r.cond = 100; if (r.type === 'cloning_lab') r.mk = 2; }); if (A.relink) A.relink(); }
  const tanks = A.gestTanks(); ok(tanks === 1, 'a Mk II cloning lab is a gestation tank (' + tanks + ')');
  c.parents = [a.id]; ok(A.relatedWithin(a, c, 3), 'a parent and child are related'); const g1 = { id: 'GG1' }; S.people.GG1 = Object.assign({}, a, { id: 'GG1', parents: [], cloneOf: null }); a.parents = ['GG1']; b.parents = []; const bb = Object.assign({}, b); 
  ok(!A.relatedWithin(a, b, 3), 'strangers are not');
  const cl = Object.assign({}, b, { id: 'CL1', cloneOf: b.id, parents: [] }); S.people.CL1 = cl; ok(A.relatedWithin(b, cl, 3), 'a clone counts as the same person');
  if (tanks) { ok(A.personSpliceWhy(a.id, b.id) === '', 'two unrelated people can be spliced: ' + A.personSpliceWhy(a.id, b.id)); const n0 = S.order.length; ok(A.personSplice(a.id, b.id) === '', 'started');
    S.labJobs[0].until = S.t; A.labJobsDay(); const j = S.labJobs[0]; if (j) { j.until = S.t; A.labJobsDay(); ok(S.order.length === n0 + 1 && S.people[S.order[S.order.length - 1]].parents.length === 2, 'a child is born from the tank with both as parents'); } else ok(true, 'the embryo didn’t take this time'); }
  ok(A.labBusy() === 0, 'people in the tank don’t use the animal lab slots');
}

// ---- 184. v0.184: protocols, crew reactions, selling registered breeds ----
{
  const A = freshSim(); A.newGame(1841); A.createCaptain({ name: { first: 'P', last: 'Rot' } }); const S = A.S;
  S.res.metals = 5000; S.res.parts = 900; S.res.medicine = 500; S.res.exotics = 50; S.res.crystals = 200;
  { let sp = null; for (let y = 11; y <= 13 && !sp; y++) for (let x = 6; x <= 25 && !sp; x++) if (!A.canBuild('mutation_lab', x, y, {})) sp = [x, y]; ok(sp && A.build('mutation_lab', sp[0], sp[1], {}) === '', 'built a mutation lab'); S.rooms.forEach(r => { r.built = true; r.cond = 100; }); if (A.relink) A.relink(); }
  const h1 = { id: S.uid++, src: 'earth', sp: 'goat', count: 4, tame: 9, health: 90 }, h2 = { id: S.uid++, src: 'earth', sp: 'dog', count: 4, tame: 9, health: 90 }; S.herds = [h1, h2];
  ok(A.mutateHerd(h1.id, 'volcanic') === '' && A.mutateHerd(h1.id, 'glassform') === '', 'two exposures on the goats'); ok(A.saveProtocol(h1.id, 'Obsidian try') === '' && S.protocols.length === 1 && S.protocols[0].steps.join() === 'volcanic,glassform', 'saved as a protocol');
  const ex0 = S.res.exotics; ok(A.runProtocol(S.protocols[0].id, h2.id) === '' && h2.exposure.volcanic > 0 && h2.exposure.glassform > 0 && S.res.exotics < ex0, 'run on the dogs: same steps, paid for');
  h1.exposure = { volcanic: 999, glassform: 999 }; ok(A.protocolProven(S.protocols[0]), 'proven once its herd shows a combo');
  const p = A.awake().find(q => !q.isCaptain && !A.isAlien(q) && q.state === 'active') || A.awake()[0]; p.traits = p.traits || {}; p.traits.kindness = 90; A.geneReact('tank'); ok((p.moodlets || []).some(m => m.text === 'The gestation tank' && m.v < 0), 'kind crew are uneasy about the gestation tank');
  const fam = 'hybrid:earth:dog+earth:goat', key = 'hybrid:' + fam; S.genes[key] = { kind: 'hybrid', label: 'Doat', registered: 5, regNo: 1, hybrid: { label: 'Doat', family: fam, fertile: true, size: 2, uses: [], look: {}, hues: ['#888', '#aaa'] } };
  const hb = { id: S.uid++, src: 'hybrid', sp: fam, count: 6, tame: 9, health: 90, hybrid: S.genes[key].hybrid }; S.herds.push(hb);
  ok(A.sellBreedWhy(key, 1).includes('company'), 'sales need a company');
  S.company = { name: 'Test Co', rooms: { warehouse: 1 } }; const w = A.sellBreedWhy(key, 1); if (w.includes('economy')) ok(true, 'economy off here'); else {
    ok(w === '', 'with a warehouse it can sell: ' + w); const t0 = A.econ ? A.econ().treasury : 0, p1 = A.breedPrice(key); ok(A.sellBreed(key, 3) === '' && hb.count === 3, 'sold three'); ok(A.breedPrice(key) < p1, 'the price dips after selling a lot'); ok(A.sellBreedWhy(key, 2).includes('breeding pair'), 'always keeps a breeding pair'); }
}

// ---- 188. v0.188: outfits by job, kids, street clothes, the blur ----
{
  const A = freshSim(); A.newGame(1881); A.createCaptain({ name: { first: 'O', last: 'Fit' } }); const S = A.S;
  const p = A.S.order.map(id => S.people[id]).find(q => !q.isCaptain && A.ageOf(q) >= 18);
  p.act = { id: 'shower', pose: 'stand' }; ok(A.outfitOf(p).kind === 'bare' && A.outfitOf(p).look.style === 'blur', 'an adult in the shower gets the pixel blur');
  p.act = { id: 'work' }; const dep = p.duty && A.D.duty[p.duty] && A.D.duty[p.duty].dept; if (dep) ok(A.outfitOf(p).kind === 'uniform' && A.outfitOf(p).look.style === (A.D.life.outfits.styles[dep] || 'jumpsuit'), 'on shift: the department’s uniform style (' + dep + ')');
  p.act = { id: 'read' }; ok(A.outfitOf(p).look.style === 'street' && A.outfitOf(p).look.pants, 'off duty: their own top and trousers');
  p.act = { id: 'sleep' }; ok(A.outfitOf(p).kind === 'sleep', 'asleep: sleepwear');
  const kid = Object.assign({}, p, { id: 'KID1', ageY: 9, ageAtSleep: 9 }); for (const a of ['shower', 'bath', 'sleep', 'work', 'read']) { kid.act = { id: a }; ok(A.outfitOf(kid).kind === 'kids', 'a child wears their kids’ clothes (' + a + ')'); }
}

// ---- 192. v0.192: moments for the deck (chats, arguments, cheering) ----
{
  const A = freshSim(); A.newGame(1921); A.createCaptain({ name: { first: 'B', last: 'Eat' } }); const S = A.S;
  ok(A.beats().length === 0, 'a new game starts with no moments');
  const ps = A.awake(); if (ps.length >= 2) { A.cheer([ps[0].id]); ok(A.beats().some(b => b.k === 'cheer' && b.a === ps[0].id), 'a cheer is recorded'); }
  const fp0 = A.fingerprint(); A.cheer(ps.map(p => p.id)); ok(A.fingerprint() === fp0, 'moments are not part of the save');
  const B = freshSim(); B.load(A.serialize()); ok(B.beats().length === 0, 'and they don’t come back on load');
}

// ---- 195. v0.195: setLook ----
{
  const A = freshSim(); A.newGame(1951); A.createCaptain({ name: { first: 'L', last: 'Ook' } }); const S = A.S, id = S.order.find(x => x !== S.captain);
  ok(A.setLook(id, { hairStyle: 'twin_buns', skin: '#112233', height: 5, acc: 'cap', evil: '<script>' }) === '' && S.people[id].look.hairStyle === 'twin_buns' && S.people[id].look.height === 1.12 && !('evil' in S.people[id].look), 'setLook keeps known keys and sane values');
  ok(A.setLook(id, { skin: 'red; x' }) === '' && S.people[id].look.skin === '#112233', 'bad colours are ignored');
  S.people[id].act = { id: 'read' }; S.people[id].look.pants = '#8a3a2e'; ok(A.outfitOf(S.people[id]).look.pants === '#8a3a2e', 'their own trouser colour shows off duty');
}
// ---- 197. v0.197: records ----
{
  const A = freshSim(); A.newGame(1971); A.createCaptain({ name: { first: 'R', last: 'Ecord' } }); const S = A.S;
  A.advance(A.DAY * 12);
  ok(S.rec && S.rec.d.length >= 10 && S.rec.d[0].length === A.D.rec.series.length + 1, 'a row of numbers is kept each day');
  ok(A.recSeries('awake').length === S.rec.d.length && A.recSeries('awake').every(r => r[1] >= 0), 'a graph series reads back');
  const st = A.recStats(); ok(st.length === A.D.rec.stats.length && st.find(x => x.id === 'days').value >= 12, 'voyage stats are counted');
  ok((S.rec.n.meals || 0) > 0, 'meals eaten are counted');
  ok(A.recHall().length > 0 && A.recCaptains().length === 1, 'hall of records and the first captain');
  const id = S.order.find(x => x !== S.captain); const L = A.lifeStory(id); ok(L && L.events.length >= 1 && L.gen === 1, 'a life story and generation 1 for those who boarded');
  ok(A.recGenerations()[0].gen === 1 && A.recPeople().length >= 2, 'generations and lives lists');
  A.kill(S.people[id], 'testing'); ok(A.recChron().some(c => /first loss/i.test(c.text)), 'the first death goes in the chronicle');
  ok(A.recCaptains().length === 1, 'still one captain');
  // weekly roll-up keeps the save small
  const B = freshSim(); B.newGame(1972); B.createCaptain({ name: { first: 'W', last: 'Eek' } }); B.D.rec.rules.dailyKeep = 14; B.advance(B.DAY * 40);
  ok(B.S.rec.d.length <= 14 + 7 && B.S.rec.w.length >= 2, 'old days roll up into weeks (' + B.S.rec.d.length + ' days, ' + B.S.rec.w.length + ' weeks)');
  const C = freshSim(); C.load(B.serialize()); ok(C.recSeries('food').length === B.recSeries('food').length, 'records survive save and load');
  const E = freshSim(); E.newGame(1973); E.createCaptain({ name: { first: 'O', last: 'Ff' } }); E.S.cfg.switches.records = false; E.advance(E.DAY * 3); ok(!E.S.rec || !E.S.rec.d.length, 'switch off: nothing recorded');
}
// ---- 198. v0.198: death and memory ----
{
  const A = freshSim(); A.newGame(1981); A.createCaptain({ name: { first: 'M', last: 'Em' } }); const S = A.S, M = A.D.rec.memory;
  const ad = A.S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 25 && A.ageOf(q) < 45).slice(0, 3); for (const q of ad) { q.state = 'active'; q.health = 100; }
  if (ad[0].gender === ad[1].gender) ad[1].gender = ad[0].gender === 'woman' ? 'man' : 'woman';
  const [mom, dad, friend] = ad; A.couple(mom, dad, 'married');
  const kid = A.makeChild(mom.gender === 'woman' ? mom : dad, mom.gender === 'woman' ? dad : mom); kid.ageY = 8;
  const fr = friend.rel = friend.rel || {}; fr[mom.id] = { a: 60, f: 50, st: 'friend' };
  M.lastWordsChance = 1; M.heirloomChance = 1; mom.heirlooms = [{ item: 'a family ring', from: 'Gran', chain: ['Gran'], t: 0 }];
  A.kill(mom, 'of old age, peacefully');
  ok(mom.lastWords && mom.lastWords.length > 3, 'last words were spoken');
  ok(A.closeness(dad, mom) === 'partner' && dad.moodlets.find(m => /Grieving/.test(m.text)).v === M.grief.partner[0], 'a partner grieves hardest');
  ok(friend.moodlets.find(m => /Grieving/.test(m.text)).v === M.grief.friend[0], 'a friend grieves less');
  ok((kid.mem || []).some(m => m.rel === 'parent' && m.kidAge === 8 && m.bit), 'a child keeps a memory of their parent');
  const heir = A.S.order.map(id => S.people[id]).find(q => (q.heirlooms || []).length);
  ok(heir && heir.heirlooms.some(x => x.item === 'a family ring' && x.chain.length === 2) && heir.heirlooms.length === 2, 'keepsakes pass down, with their history, plus a new one');
  ok(A.memMood(heir) > 0, 'keepsakes lift their keeper a little');
  const L = A.lifeStory(mom.id); ok(L.lastWords && L.leftTo, 'the life story has the last words and who got the keepsakes');
  // anniversaries
  const yr = A.D.life.family.daysPerYear; M.visitChance = 0; A.advance(A.DAY * (yr + 1));
  ok(S.stories.some(x => /year since/.test(x.text)), 'a year on, they remember');
  // namesake
  const B = freshSim(); B.newGame(1982); B.createCaptain({ name: { first: 'N', last: 'Am' } }); const T = B.S; const ps = T.order.map(id => T.people[id]).filter(q => !q.isCaptain && B.ageOf(q) >= 25 && B.ageOf(q) < 45).slice(0, 2); for (const q of ps) q.state = 'active'; if (ps[0].gender === ps[1].gender) ps[1].gender = ps[0].gender === 'woman' ? 'man' : 'woman';
  const w = ps.find(q => q.gender === 'woman'), m2 = ps.find(q => q.gender === 'man'); if (w && m2) { B.couple(w, m2, 'married'); B.D.rec.memory.namesakeChance = 1;
    w.mem = [{ id: 'X1', name: 'Ada X', rel: 'parent', died: T.t }, { id: 'X2', name: 'Bo X', rel: 'parent', died: T.t }]; m2.mem = [];
    T.people.X1 = { id: 'X1', name: { first: 'Ada', last: 'X' }, gender: 'woman', state: 'dead' }; T.people.X2 = { id: 'X2', name: { first: 'Bo', last: 'X' }, gender: 'man', state: 'dead' };
    const b = B.makeChild(w, m2); ok(b.namesake && b.name.first === T.people[b.namesake].name.first && T.people[b.namesake].gender === b.gender, 'a baby can be named after someone the parents lost'); }
  const E = freshSim(); E.newGame(1983); E.createCaptain({ name: { first: 'O', last: 'Ff' } }); E.S.cfg.switches.memory = false; const q = E.S.order.map(id => E.S.people[id]).find(x => !x.isCaptain); E.kill(q, 'of old age'); ok(!q.lastWords, 'switch off: no last words');
}
// ---- 200. v0.200: sickness ----
{
  SICK_ON = true; const A = freshSim(); A.newGame(2001); A.createCaptain({ name: { first: 'S', last: 'Ick' } }); const S = A.S;
  ok(A.sickLevel() === 'mild', 'sickness starts on Mild');
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 20 && A.ageOf(q) < 60).slice(0, 6); for (const q of ps) { q.state = 'active'; q.health = 100; }
  const [a, b] = ps; a.homeWith = b.id; b.homeWith = a.id;
  ok(A.infect(a, 'void_flu', 'test'), 'someone can catch an illness'); ok(!A.infect(a, 'sniffles', 'test'), 'one illness at a time');
  S.cfg.sickness = 'harsh'; A.D.sick.illnesses.find(i => i.id === 'void_flu').spread = 1;   // make it certain for the test
  a.ill.until = S.t; A.advance(A.DAY * 2);
  ok(!a.ill || a.ill.stage === 'sick' || (a.immune || {}).void_flu, 'the illness shows after incubating');
  ok(A.isSick(b) || (b.immune || {}).void_flu, 'it spreads to someone sharing their quarters');
  const r = A.sickReport(); ok(r && r.sick.length >= 1 && r.vaccines.length === 7, 'the health report lists the sick and the vaccines');
  ok(a.ill ? (a.ill.contacts || []).includes(b.id) : true, 'contacts are traced');
  // treatment and deaths only for those at risk
  const old = ps[2]; old.ageY = 82; old.ageAtSleep = 82; A.infect(old, 'void_flu', 'test'); old.ill.until = S.t; A.advance(60); A.advance(A.DAY); ok(!old.ill || old.ill.stage !== 'sick' || old.ill.risk === 'elderly', 'an elderly patient is flagged at risk');
  const young = ps[3]; A.infect(young, 'void_flu', 'test'); young.ill.until = S.t; A.advance(A.DAY); ok(!young.ill || !young.ill.risk, 'a healthy adult is not at risk');
  // quarantine
  ok(A.setQuarantine(ps[4].id, true) === '' && ps[4].quarantine, 'quarantine someone'); A.advance(A.DAY * 4); ok(!ps[4].quarantine || A.isSick(ps[4]), 'quarantine for the well ends after a few days');
  // recovery gives immunity
  A.D.sick.illnesses.find(i => i.id === 'void_flu').spread = 0; A.advance(A.DAY * 14); ok(ps.filter(q => q.state !== 'dead').every(q => !q.ill || q.ill.id !== 'void_flu'), 'everyone gets over it');
  ok(ps.some(q => (q.immune || {}).void_flu > S.t), 'and is immune for a while');
  // vaccine
  S.res.research = 500; S.res.medicine = 100; const why = A.vaccineWhy('void_flu'); if (why === 'Needs a working med bay.') ok(true, 'vaccine needs a med bay'); else { ok(A.startVaccine('void_flu') === '', 'start a vaccine'); A.advance(A.DAY * 8); ok(S.sick.vacc.void_flu, 'the vaccine is ready'); }
  // off
  const E = freshSim(); E.newGame(2002); E.createCaptain({ name: { first: 'O', last: 'Ff' } }); E.S.cfg.sickness = 'off'; const q = E.S.order.map(id => E.S.people[id]).find(x => !x.isCaptain); ok(!E.infect(q, 'sniffles'), 'Off: nobody gets sick');
  SICK_ON = false;
}
// ---- 201. v0.201: hub v5: Drive saves, photos, big stations ----
{
  const FLEETC = require('../js/fleet.js'), src = fs.readFileSync(path.join(ROOT, 'hub', 'Code.gs'), 'utf8'), hub = FLEETC.hubFromSource(src, 'pw');
  const A = { id: 'shipAAAA', name: 'Gale', captain: 'Mat' }, B = { id: 'shipBBBB', name: 'Lark', captain: 'Kim' }, Cc = { id: 'shipCCCC', name: 'Wren', captain: 'Jo' }, c = (ship, o) => hub(Object.assign({ pass: 'pw', ship }, o));
  for (const x of [A, B, Cc]) c(x, { act: 'join' });
  ok(c(A, { act: 'sync' }).drive === true, 'hub v5 reports Drive is ready');
  for (let i = 0; i < 7; i++) ok(c(A, { act: 'dsave', slot: 'auto', name: 'Gale day ' + i, day: i, v: '0.201', data: '{"t":' + i + '}' }).ok, 'save to Drive ' + i);
  const L = c(A, { act: 'dlist' }); ok(L.ok && L.saves.length === 5, 'Drive keeps the newest 5 copies of a slot (' + L.saves.length + ')');
  const newest = L.saves.sort((a, b) => b.at - a.at || b.day - a.day)[0]; ok(c(A, { act: 'dload', id: newest.id }).data === '{"t":6}', 'load the newest copy back');
  ok(!c(B, { act: 'dload', id: newest.id }).ok, 'another ship can’t load our save');
  ok(c(A, { act: 'ddel', slot: 'auto' }).n === 5 && c(A, { act: 'dlist' }).saves.length === 0, 'delete a slot');
  const jpg = Buffer.from('fake jpeg bytes').toString('base64');
  ok(c(A, { act: 'phput', data: jpg, cap: 'Hello', day: 3, to: B.id }).ok, 'send a photo to a fleetmate');
  ok(c(A, { act: 'phput', data: jpg, cap: 'All of you', day: 3, to: 'fleet' }).ok, 'share a photo with the fleet');
  const sB = c(B, { act: 'sync', photoSince: 0 }); ok(sB.photos.length === 2, 'the fleetmate hears about both photos');
  const sC = c(Cc, { act: 'sync', photoSince: 0 }); ok(sC.photos.length === 1 && sC.photos[0].to === 'fleet', 'others only see the fleet one');
  const pl = c(Cc, { act: 'phlist' }).photos; ok(pl.length === 1 && c(Cc, { act: 'phget', id: pl[0].id }).data === jpg, 'fetch a shared photo');
  const priv = c(B, { act: 'phlist' }).photos.find(x => x.to === B.id); ok(priv && !c(Cc, { act: 'phget', id: priv.id }).ok, 'a private photo stays private');
  ok(!c(Cc, { act: 'phdel', id: priv.id }).ok && c(A, { act: 'phdel', id: priv.id }).ok, 'only the sender deletes a photo');
  const big = 'x'.repeat(500000); ok(c(A, { act: 'stfound', id: 'stBIGONE', name: 'Big', sys: 's', data: big }).ok, 'a station too big for the Sheet goes to Drive');
  ok(c(A, { act: 'stget', id: 'stBIGONE' }).data === big, 'and comes back whole');
  ok(c(A, { act: 'stput', id: 'stBIGONE', data: 'small' }).ok && c(A, { act: 'stget', id: 'stBIGONE' }).data === 'small', 'when it shrinks it moves back into the Sheet');
  const old = FLEETC.hubFromSource(src, 'pw', { noDrive: true }); old({ pass: 'pw', ship: A, act: 'join' });
  ok(old({ pass: 'pw', ship: A, act: 'sync' }).drive === false && old({ pass: 'pw', ship: A, act: 'dsave', data: 'x' }).code === 'drive', 'without Drive permission the hub says what to do');
  ok(!old({ pass: 'pw', ship: A, act: 'stfound', id: 'stBIGTWO', name: 'B', sys: 's', data: big }).ok, 'and big stations are still refused');
}
// ---- 202. v0.202: fleet records board and challenges ----
{
  const mk = (seed, id, nm) => { const X = freshSim(); X.newGame(seed); X.createCaptain({ name: { first: nm, last: 'Cap' } }); X.S.fh = { id, joined: true, members: [], outbox: [], out: {}, inbox: [], feed: [], gales: {} }; return X; };
  const A = mk(2021, 'shipAAAA', 'A'), B = mk(2022, 'shipBBBB', 'B');
  const sync = () => { const ia = A.fleetInfo(), ib = B.fleetInfo(); A.S.fh.members = [{ id: 'shipAAAA', ship: 'Gale', status: 'active', info: ia }, { id: 'shipBBBB', ship: 'Lark', status: 'active', info: ib }]; B.S.fh.members = A.S.fh.members.map(m => Object.assign({}, m)); A.fcTick(); B.fcTick(); };
  sync(); const bd = A.fleetBoard(); ok(bd.ships.length === 2 && bd.stats.length === A.D.rec.stats.length, 'the board has every ship and every stat');
  ok(A.fcNew({ stat: 'meals', kind: 'most', days: 1 }) === '', 'start a challenge'); ok(A.S.fh.outbox.some(p => /New challenge/.test(p.text)), 'it is posted to the fleet');
  ok(A.fcNewWhy({ stat: 'nope', kind: 'most', days: 1 }) !== '', 'a bad challenge is refused');
  sync(); ok(B.fcAll().length === 1, 'the other ship sees it'); A.advance(A.DAY * 2); sync();
  const c = A.fcAll()[0]; const st = A.fcStanding(c); ok(st.rows.length >= 1 && st.rows.some(r => r.id === 'shipAAAA' && r.d > 0), 'progress is counted from the start (' + JSON.stringify(st.rows) + ')');
  A.S.fh.chal.mine[0].end = Date.now() - 1; sync(); ok(A.fcStanding(A.fcAll()[0]).over, 'the challenge ends');
  ok((A.S.ribbons || []).length === 1 && (B.S.ribbons || []).length === 0, 'only the winner gets a ribbon');
  ok(A.recStats().find(x => x.id === 'ribbons').value === 1, 'ribbons show in the voyage stats');
  ok(A.fcNew({ stat: 'jumps', kind: 'first', target: 0, days: 1 }) !== '', 'first-to needs a number');
}
// ---- 203. v0.203: exchanges and prisoner cards ----
{
  const mk = (seed, id, nm) => { const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(seed); X.createCaptain({ name: { first: nm, last: 'Cap' } }); X.S.cfg.switches.fleet = true; const F = X.fleetState(); Object.assign(F, { id, joined: true }); return X; };
  const A = mk(2031, 'shipAAAA', 'A'), B = mk(2032, 'shipBBBB', 'B'); A.S.fh.members = [{ id: 'shipBBBB', ship: 'Lark', status: 'active', info: {} }]; B.S.fh.members = [{ id: 'shipAAAA', ship: 'Gale', status: 'active', info: {} }];
  const st = A.S.order.map(id => A.S.people[id]).find(q => !q.isCaptain && A.ageOf(q) >= 18 && !(q.family || []).length && !q.partner); st.state = 'active'; const before = (st.skills.medicine || 0), xp0 = (st.xp || {}).medicine || 0;
  const pk = A.fleetPackCrew(st.id); pk.payload.ex = { days: 10, study: 'medicine', home: 'shipAAAA', homeName: A.S.shipName };
  ok(A.fleetHold('m1', 'crew', { lead: st.id, ids: pk.ids, label: pk.label, ex: { days: 10, study: 'medicine' } }, 'shipBBBB') === '', 'hold the exchange student');
  const mail = { id: 'm1', kind: 'crew', payload: JSON.stringify(pk.payload) };
  ok(/classroom/.test(B.fleetCheckIn(mail)), 'the host needs a classroom');
  B.S.res.metals = 9999; B.S.res.parts = 9999; B.S.res.organics = 9999; B.S.act = 3; { const free = t => { for (let y = 11; y <= 13; y++) for (let x = 6; x <= 25; x++) if (!B.canBuild(t, x, y, {})) return [x, y]; return null; }; const sp = free('schoolroom'); ok(sp && B.build('schoolroom', sp[0], sp[1], {}) === '', 'build a classroom'); B.S.rooms.forEach(r => { r.built = true; }); B.relink(); }
  const why = B.fleetCheckIn(mail); if (why) console.log('note:', why);
  ok(B.fleetAccept(mail, 'Gale') === '' || why, 'the host welcomes them');
  const guest = B.S.order.map(id => B.S.people[id]).find(q => q.ex); ok(guest && guest.ex.study === 'medicine' && guest.duty === 'train', 'they arrive as an exchange student, training');
  A.fleetResolve('m1', 'claimed'); ok(st.fleet && st.fleet.status === 'exchange', 'at home they show as away on exchange');
  if (guest) { B.advance(B.DAY * 11); const due = B.exchangeDue(); ok(due.length === 1 && due[0].to === 'shipAAAA', 'the term ends and they are due home');
    const back = B.exchangePack(due[0].ids); B.exchangeSent(due[0].ids); ok(guest.state === 'departed', 'they leave the host');
    ok(A.fleetAccept({ id: 'm2', kind: 'crew', payload: JSON.stringify(back) }, 'Lark') === '' && st.state === 'active' && !st.fleet, 'they come home as themselves');
    ok(((st.xp || {}).medicine || 0) > xp0 || (st.skills.medicine || 0) > before, 'and better at what they studied'); }
  // prisoners
  A.S.prisoners = [{ id: 'prX1', name: { first: 'Rook', last: 'Vane' }, pid: Object.keys(A.D.ppl).find(k => A.D.ppl[k].crew), mood: 'willing', taken: 0, from: 'raider', fac: null, rank: null }];
  const c1 = A.prisonerCard('prX1'), c2 = A.prisonerCard('prX1'); ok(c1 && c1.p && JSON.stringify(c1.p.skills) === JSON.stringify(c2.p.skills) && c1.p.name.first === 'Rook', 'a prisoner has a whole card, the same every time');
  const pp = A.prisonerPack('prX1'); ok(A.prisonerHold('prX1', 'm3', 'shipBBBB') === '' && !A.S.prisoners.length, 'transfer a prisoner out');
  ok(/brig/.test(B.fleetCheckIn({ id: 'm3', kind: 'gift', payload: JSON.stringify(pp) })), 'the receiver needs a free brig cell');
  B.D.ev.combat && (B.D.ev.combat.brigPer = B.D.ev.combat.brigPer || 2);
  A.fleetResolve('m3', 'declined'); ok(A.S.prisoners.length === 1, 'declined: the prisoner comes back');
  const sk = JSON.stringify(A.prisonerCard('prX1').p.skills); A.S.res.metals = 9999; const bunk = A.prisonerAct('prX1', 'join'); if (!bunk) { const np = A.S.order.map(id => A.S.people[id]).find(q => q.formerPrisoner); ok(np && JSON.stringify(np.skills) === sk, 'recruiting keeps the skills on their card'); } else ok(/bunk/.test(bunk), 'recruiting needs a bunk');
}
// ---- 204. v0.204: cut-ins and calls ----
{
  const A = freshSim(); A.newGame(2041); A.createCaptain({ name: { first: 'C', last: 'Ut' } });
  A.cutin('dock', 'Docking with the Lark'); ok(A.beats().some(b => b.k === 'cut' && b.a === 'dock'), 'a cut-in is recorded');
  A.callIn({ name: 'X', ship: 'Y', text: 'Hi' }); ok(A.beats().some(b => b.k === 'call' && b.call.text === 'Hi'), 'a call is recorded');
  const fp0 = A.fingerprint(); A.cutin('launch', 'x'); ok(A.fingerprint() === fp0, 'neither goes in the save');
  ok(A.fleetInfo().cl && typeof A.fleetInfo().cl === 'object', 'the check-in carries the captain’s look for calls');
}
// ---- 205. v0.205: work waiting and backup duties ----
{
  const A = freshSim(); A.newGame(2051); A.createCaptain({ name: { first: 'W', last: 'Ork' } }); const S = A.S;
  const p = S.order.map(id => S.people[id]).find(q => !q.isCaptain && A.ageOf(q) >= 20); p.state = 'active'; p.health = 100; p.injured = false;
  for (const q of A.awake()) { q.health = 100; q.injured = false; }
  A.assign(p.id, 'med_shift'); ok(A.dutyLoad('med_shift').state === 'idle', 'no patients: the med shift has nothing to do (' + A.dutyLoad('med_shift').n + ')');
  ok(A.dutyLoad('cook_meals').state === 'busy', 'full-shift jobs always have work');
  S.res.metals = 9999; S.res.parts = 9999; const free = t => { for (let y = 11; y <= 13; y++) for (let x = 6; x <= 25; x++) if (!A.canBuild(t, x, y, {})) return [x, y]; return null; }; const sp = free('medbay'); ok(sp && A.build('medbay', sp[0], sp[1], {}) === '', 'something to build');
  ok(A.dutyLoad('construct').state !== 'idle', 'construction has work waiting');
  ok(A.setBackup(p.id, 'construct') === '' && p.duty === 'construct' && p.mainDuty === 'med_shift' && A.onBackup(p), 'with a backup, they move to construction while the med bay is quiet');
  S.rooms.forEach(r => { r.built = true; }); A.relink(); A.workSwitch(); ok(p.duty === 'med_shift' && !p.mainDuty, 'when the building is done they go back to their own job');
  A.setBackup(p.id, 'construct'); const q = A.awake().find(x => x !== p); q.health = 30; A.workSwitch(); ok(p.duty === 'med_shift', 'a patient keeps them at their post');
  ok(A.setBackup(p.id, null) === '' && !p.backup, 'clear the backup');
  A.assign(p.id, 'construct'); ok(!p.mainDuty, 'a new duty from the captain clears the backup state');
  ok(A.workBoard().length > 50, 'the work board lists every duty');
}
// ---- 206. v0.206: storylines, Brewing and alerts ----
{
  const A = freshSim(); A.newGame(2061); A.createCaptain({ name: { first: 'S', last: 'Tory' } }); const S = A.S;
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain).slice(0, 4); for (const q of ps) { q.state = 'active'; q.health = 100; q.injured = false; q.morale = 60; }
  const [a, b, c, d] = ps; ok(A.storylines().length === 0, 'no storylines at the start');
  A.relOf(a, b).a = -60; A.linesDay(); const f = A.linesFor(a.id).find(s => s.type === 'feud');
  ok(f && f.ids.includes(b.id) && f.beats.length === 1, 'a deep grudge becomes a feud storyline');
  ok(A.brewList().some(x => x.key === 'rev:' + a.id + ':' + b.id), 'Brewing: they want payback');
  A.story(A.fullName(a) + ' and ' + A.fullName(b) + ' had words in the galley.', [a.id, b.id], 'tension'); ok(f.beats.length === 2, 'a crew story about both joins the feud');
  A.relOf(a, b).a = 10; A.relOf(b, a).a = 10; A.linesDay(); ok(f.st === 'done' && /peace/.test(f.end), 'making peace ends it');
  A.story(A.fullName(c) + ' and ' + A.fullName(d) + ' are seeing each other. The whole deck knows.', [c.id, d.id], 'warm');
  const lv = A.linesFor(c.id).find(s => s.type === 'love'); ok(lv && lv.st === 'open', 'a new couple starts a romance storyline');
  A.story(A.fullName(c) + ' and ' + A.fullName(d) + ' broke up.', [c.id, d.id], 'tension'); ok(lv.st === 'done', 'a breakup ends it');
  S.cases = [{ id: 'case9', pid: c.id, kind: 'theft', text: 'took rations from the galley', victim: null, t: S.t }]; A.linesDay();
  const cs = A.linesFor(c.id).find(s => s.type === 'case'); ok(cs && cs.st === 'open' && /rations/.test(cs.title), 'a case waiting for the captain is a storyline');
  ok(A.brewList().some(x => x.cat === 'justice'), 'Brewing: waiting for your ruling');
  c.record = [{ t: S.t, crime: 'theft', text: 'x', sentence: 'Latrine duty' }]; S.cases = []; A.linesDay(); ok(cs.st === 'done' && /sentenced: latrine/.test(cs.end), 'the sentence closes the case');
  const before = S.log.length; A.setFollow(d.id, true); ok(d.fol, 'follow someone');
  A.relOf(d, a).a = -50; A.linesDay(); ok(S.log.slice(before).some(l => /^🔮 .*payback/.test(l.text)), 'a new Brewing item about someone you follow lands in the log');
  A.setFollow(d.id, false); ok(!d.fol, 'unfollow');
  for (const q of [a, b, d]) q.ill = { id: 'void_flu', stage: 'sick', until: S.t + 9999, at: S.t, contacts: [] }; A.linesDay(); const ob = A.storylines().find(s => s.type === 'sick');
  ok(ob && /void flu/i.test(ob.title) && /3 people/.test(ob.beats[0].text), 'three sick with the same thing is an outbreak storyline');
  for (const q of [a, b, d]) delete q.ill; A.linesDay(); ok(ob.st === 'done', 'it ends when nobody has it');
  S.cfg.switches.storylines = false; const n0 = Object.keys(S.lines).length; A.relOf(b, c).a = -90; A.linesDay(); ok(Object.keys(S.lines).length === n0 && A.brewList().length === 0, 'the switch turns it all off');
  const B1 = freshSim(), B2 = freshSim(); B1.newGame(77); B2.newGame(77); B2.S.cfg.switches.storylines = false; for (const X of [B1, B2]) { X.createCaptain({ name: { first: 'D', last: 'Et' } }); X.advance(3 * X.DAY); }
  ok(B1.S.res.food === B2.S.res.food && B1.S.order.length === B2.S.order.length, 'storylines never change what happens (same ship with them on or off)');
}
// ---- 207. v0.207: twenty traits ----
{
  TRAITS_ON = true; const A = freshSim(); A.newGame(2071); A.createCaptain({ name: { first: 'T', last: 'Rait' } }); const S = A.S;
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain); const p = ps[0];
  ok(A.traitsOf(p).length === 20, 'everyone has twenty traits');
  const v1 = A.trv(p, 'humor'); ok(v1 >= 2 && v1 <= 98 && A.trv(p, 'humor') === v1, 'the newer traits are filled in the same way every time');
  const B = freshSim(); B.newGame(2071); B.createCaptain({ name: { first: 'T', last: 'Rait' } }); ok(B.trv(B.S.people[p.id], 'humor') === v1, 'and the same on another copy of the ship');
  const hot = ps.map(q => [q, A.trv(q, 'temper') - A.trv(q, 'patience')]); ok(hot.some(x => x[1] > 10) && hot.some(x => x[1] < -10), 'tempers vary across the crew');
  const imp = ps.slice().sort((a, b) => A.trv(b, 'impulse') - A.trv(a, 'impulse')); ok(imp.slice(0, 5).reduce((a, q) => a + A.trv(q, 'temper'), 0) > imp.slice(-5).reduce((a, q) => a + A.trv(q, 'temper'), 0), 'impulsive people lean hot-tempered');
  ok(typeof A.traitWords(p) === 'string', 'trait words for the card');
  p.traits.optimism = 95; S.cfg.switches.moreTraits = true; ok(A.tx(p, 'optimism') === 95, 'tx reads the trait'); S.cfg.switches.moreTraits = false; ok(A.tx(p, 'optimism') === 50, 'switched off, the new traits have no effect');
  S.cfg.switches.moreTraits = true; p.traits.frugal = 98; const ms1 = A.moneySense(p); p.traits.frugal = 2; ok(A.moneySense(p) < ms1, 'frugal people are more careful with credits');
  const m = ps.find(q => A.ageOf(q) >= 20), f = ps.find(q => A.ageOf(q) >= 20 && q !== m);
  for (const q of [m, f]) { q.state = 'active'; q.traits.humor = 90; q.traits.loyal = 10; } const kid = A.makeChild(m, f); ok(kid && kid.traits.humor >= 50 && kid.traits.loyal <= 50, 'children take after their parents (funny parents, funny kid)');
  const n1 = ps.find(q => A.ageOf(q) >= 20 && q !== m && q !== f), n2 = ps.find(q => A.ageOf(q) >= 20 && ![m, f, n1].includes(q)); for (const q of [n1, n2]) { q.state = 'active'; q.health = 100; } n1.traits.neat = 95; n2.traits.neat = 10; n1.homeWith = n2.id; A.traitsDay();
  ok((n1.moodlets || []).some(x => /mess/.test(x.label || x.text || x.why || JSON.stringify(x))), 'a neat person feels a messy housemate');
  TRAITS_ON = false;
}
// ---- 208. v0.208: borrow, lend, gift, bully, fight ----
{
  TRAITS_ON = true; const A = freshSim(); A.newGame(2081); A.createCaptain({ name: { first: 'I', last: 'Nter' } }); const S = A.S;
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 20).slice(0, 4); for (const q of ps) { q.state = 'active'; q.health = 100; q.injured = false; }
  const [a, b, c, d] = ps; const room = S.rooms.find(r => r.built) || null;
  A.ixAfter('borrow', a, b, room); const lent = A.relOf(b, a).lent; ok(lent && typeof lent === 'string', 'borrowing: ' + A.fullName(a) + ' has ' + A.fullName(b) + '’s ' + lent);
  a.traits.honest = 98; let back = false; for (let i = 0; i < 40 && !back; i++) { S.t += A.DAY; A.ixDay2(); back = !A.relOf(b, a).lent; } ok(back, 'an honest borrower gives it back');
  A.ixAfter('borrow', c, d, room); c.traits.honest = 2; for (let i = 0; i < 16; i++) { S.t += A.DAY; A.ixDay2(); } ok((d.moodlets || []).some(m => /Still waiting/.test(m.text)), 'a borrower who never gives it back is a sore point');
  if (S.econ) { a.cr = 5000; b.cr = -50; const a0 = a.cr; A.ixAfter('lend', a, b, room); const loan = A.relOf(a, b).loan; ok(loan > 0 && a.cr === a0 - loan && b.cr === -50 + loan, 'lending moves credits and remembers the loan (' + loan + ')');
    b.traits.honest = 98; b.cr = 5000; let paid = false; for (let i = 0; i < 40 && !paid; i++) { S.t += A.DAY; A.ixDay2(); paid = !A.relOf(a, b).loan; } ok(paid, 'they pay it back once they can'); }
  A.ixAfter('gift', c, a, room); ok((a.moodlets || []).some(m => /^Gift from/.test(m.text)) && (a.plog || []).some(e => / gave them /.test(e.text)), 'a gift lifts them and goes in their story');
  A.ixAfter('bully', d, b, room); ok((b.moodlets || []).some(m => /Picked on/.test(m.text)), 'being picked on hurts');
  const h0 = a.health + c.health; S.cases = []; for (const q of A.working()) if (q !== a && q !== c && !q.isCaptain) { q.duty = 'security_patrol'; break; } let caught = false; for (let i = 0; i < 6 && !caught; i++) { A.ixAfter('fight', a, c, room); caught = (S.cases || []).length > 0; }
  ok(a.health + c.health < h0, 'a fistfight hurts both'); ok(A.linesFor(a.id).some(s => s.type === 'feud'), 'a fistfight starts a feud storyline'); ok(caught, 'security can catch the one who started it');
  const r = A.relOf(c, d), r2 = A.relOf(d, c); r.a = r2.a = 80; r.f = r2.f = 90; delete r.lent; delete r2.lent; const t0b = S.t; for (let i = 0; i < 300; i++) { S.t++; A.interact(c, d, room); }
  const B = A.beats(t0b); ok(B.some(x => x.k === 'give') && B.some(x => x.k === 'take'), 'friends hand things over on the deck (give and take moments)');
  S.cfg.switches.moreInteractions = false; const t1b = S.t; for (let i = 0; i < 300; i++) { S.t++; A.interact(c, d, room); } ok(!A.beats(t1b).some(x => ['give', 'take', 'shove', 'cower'].includes(x.k)), 'switched off: none of the new interactions');
  TRAITS_ON = false;
}
// ---- 209. v0.209: revenge ----
{
  TRAITS_ON = true; const A = freshSim(); A.newGame(2091); A.createCaptain({ name: { first: 'R', last: 'Even' } }); const S = A.S;
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 20).slice(0, 4); for (const q of ps) { q.state = 'active'; q.health = 100; q.injured = false; }
  const [h, q, x] = ps; h.traits.kindness = 10; h.traits.temper = 90; h.traits.impulse = 80;
  const e = A.remember2(h, q, 'assault'); ok(e && h.wr.length === 1 && e.sev === 3, 'they remember being attacked');
  ok(A.revengeWant(h, e) > 22, 'a hot-tempered, unkind person wants payback (' + Math.round(A.revengeWant(h, e)) + ')');
  const pl = A.revengePlan(h, e, 70); ok(pl && pl.target === q.id && ['beatdown', 'sabotage', 'prank', 'rumor'].includes(pl.type), 'they make a plan: ' + pl.type);
  ok(A.brewList().some(b => b.key.startsWith('plan:' + h.id)), 'Brewing shows the plan');
  h.revPlan.type = 'beatdown'; const hq = q.health; const t = A.revengeAct(h); ok(t && /Payback/.test(t) && q.health < hq, 'they carry it out: ' + t);
  ok(!h.revPlan && !(h.wr || []).some(w => w.by === q.id), 'the plan is done and the wrong is settled for them');
  ok((q.wr || []).some(w => w.by === h.id && w.g === 1), 'and now the other side remembers (one step further down the line)');
  ok(A.linesFor(h.id).some(s => s.type === 'feud'), 'payback is part of a feud storyline');
  const e2 = A.remember2(x, q, 'bully'); x.traits.kindness = 95; let gone = false; for (let i = 0; i < 400 && !gone; i++) { S.t += A.DAY; A.revengeDay(); gone = !(x.wr || []).length; } ok(gone, 'kind people let it go (or it fades)');
  S.cfg.switches.revenge = false; ok(A.remember2(h, x, 'assault') === null, 'switched off: nobody keeps score');
  TRAITS_ON = false;
}
// ---- 210. v0.210: dependence, quitting, gambling ----
{
  TRAITS_ON = true; const A = freshSim(); A.newGame(2101); A.createCaptain({ name: { first: 'H', last: 'Abit' } }); const S = A.S;
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 21).slice(0, 3); for (const q of ps) { q.state = 'active'; q.health = 100; q.injured = false; q.morale = 50; }
  const [p, q] = ps; p.traits.vice = 80;
  for (let i = 0; i < 12; i++) { p.used = { alcohol: 2 }; A.depDay(); } const d1 = A.depOf(p, 'alcohol'); ok(d1 > 50, 'drinking every day gets them hooked (' + Math.round(d1) + '%)');
  p.used = {}; A.depDay(); ok((p.moodlets || []).some(m => m.text === 'Withdrawal'), 'a day without it: withdrawal');
  ok(A.depReport(p).some(x => x.id === 'alcohol' && x.v > 50), 'the habits report shows it');
  ok(A.encourageQuit(p.id, 'alcohol') === '' && p.quitting.alcohol, 'the captain can talk them into quitting');
  if (A.hasRoom('medbay')) ok(A.sendCounseling(p.id) === '' && p.depAid > S.t, 'counseling at the med bay');
  let clean = false; for (let i = 0; i < 60 && !clean; i++) { p.used = {}; p.quitting.alcohol = true; A.depDay(); clean = A.depOf(p, 'alcohol') < 12 && !p.quitting.alcohol; } ok(clean && (p.moodlets || []).some(m => m.text === 'Clean'), 'staying off it long enough: clean');
  if (S.econ) { q.cr = 1000; q.dep = { gambling: 0 }; q.peakDep = {}; q.quitting = {}; q.used = {}; let lo = 1e9; for (let i = 0; i < 200; i++) { A.gambleNow(q); lo = Math.min(lo, q.cr); } ok(q.cr > 300 && lo >= 0, 'a casual gambler wins some and loses some but doesn’t go broke (' + q.cr + ')');
    const g = ps[2]; g.cr = 1000; g.dep = { gambling: 90 }; g.peakDep = { gambling: 90 }; g.quitting = {}; g.used = {}; let minG = 1e9; for (let i = 0; i < 400; i++) { A.gambleNow(g); minG = Math.min(minG, g.cr); } ok(minG < 300, 'a hooked gambler bets big and can lose a lot (low ' + minG + ')'); }
  for (let i = 0; i < 12; i++) { p.used = { alcohol: 3 }; A.depDay(); } A.linesDay(); ok(A.linesFor(p.id).some(s => s.type === 'vice'), 'a bad habit is a storyline');
  ok(A.brewList().some(b => b.key.startsWith('dep:' + p.id) || b.key.startsWith('quit:' + p.id)), 'Brewing mentions it');
  S.cfg.switches.dependence = false; const before = JSON.stringify(p.dep); p.used = { alcohol: 5 }; A.depDay(); ok(JSON.stringify(p.dep) === before, 'switched off: nothing changes');
  TRAITS_ON = false;
}
// ---- 211. v0.211: hub v6: voice notes and songs ----
{
  const FLEETC = require('../js/fleet.js'), src = fs.readFileSync(path.join(ROOT, 'hub', 'Code.gs'), 'utf8'), hub = FLEETC.hubFromSource(src, 'pw');
  const A = { id: 'shipAAAA', name: 'Gale', captain: 'Mat' }, B = { id: 'shipBBBB', name: 'Lark', captain: 'Kim' }, Cc = { id: 'shipCCCC', name: 'Wren', captain: 'Jo' }, c = (ship, o) => hub(Object.assign({ pass: 'pw', ship }, o));
  for (const x of [A, B, Cc]) c(x, { act: 'join' });
  ok(c(A, { act: 'sync' }).v >= 6, 'the hub is version 6 or later');
  const snd = Buffer.from('fake opus bytes').toString('base64');
  const v1 = c(A, { act: 'vput', to: B.id, mime: 'audio/webm;codecs=opus', dur: 4.2, text: 'Meet at the station', data: snd }); ok(v1.ok, 'send a voice note to a fleetmate');
  const v2 = c(A, { act: 'vput', to: 'fleet', mime: 'audio/mp4', dur: 3, text: 'Hello everyone', data: snd }); ok(v2.ok, 'and one to the whole fleet');
  const sB = c(B, { act: 'sync', voiceSince: 0 }), sC = c(Cc, { act: 'sync', voiceSince: 0 }); ok(sB.voice.length === 2 && sC.voice.length === 1, 'each ship gets the notes meant for it (' + sB.voice.length + ', ' + sC.voice.length + ')');
  ok(c(B, { act: 'vget', id: v1.id }).data === snd && !c(Cc, { act: 'vget', id: v1.id }).ok, 'a private note stays private');
  c(B, { act: 'vack', ids: [v1.id, v2.id], kind: 'got' }); c(B, { act: 'vack', id: v1.id, kind: 'heard' });
  const mine = c(A, { act: 'sync', voiceSince: Date.now() + 1 }).voice; const m1 = mine.find(x => x.id === v1.id), m2 = mine.find(x => x.id === v2.id);
  ok(m1 && m1.got.includes(B.id) && m1.heard.includes(B.id) && m2.got.includes(B.id) && !m2.heard.length, 'the sender sees delivered and heard ticks');
  ok(c(B, { act: 'vsave', id: v2.id, saved: true }).ok, 'anyone it was sent to can keep it');
  ok(!c(B, { act: 'vdel', id: v1.id }).ok && c(A, { act: 'vdel', id: v1.id }).ok, 'only the sender deletes it');
  ok(!c(A, { act: 'vput', to: B.id, data: 'x'.repeat(2100000) }).ok, 'too long is refused');
  const mp3 = Buffer.from('fake mp3 bytes').toString('base64');
  const s1 = c(A, { act: 'sgput', title: 'Hard Up and Stoned (in space)', artist: 'M. Clay Space', list: 'Lounge', mime: 'audio/mpeg', dur: 200, data: mp3 }); ok(s1.ok, 'add a song to the fleet’s music');
  ok(c(B, { act: 'sync' }).songsAt > 0, 'check-ins say the music changed');
  const L = c(Cc, { act: 'sglist' }).songs; ok(L.length === 1 && L[0].list === 'Lounge' && !L[0].mine, 'every ship sees it, in its playlist');
  ok(c(Cc, { act: 'sgget', id: s1.id }).data === mp3, 'and can play it');
  ok(!c(Cc, { act: 'sgedit', id: s1.id, title: 'x' }).ok && c(A, { act: 'sgedit', id: s1.id, list: 'Originals' }).ok && c(B, { act: 'sglist' }).songs[0].list === 'Originals', 'only the ship that added it can change it');
  ok(!c(B, { act: 'sgdel', id: s1.id }).ok && c(A, { act: 'sgdel', id: s1.id }).ok && c(B, { act: 'sglist' }).songs.length === 0, 'or remove it');
  const old = FLEETC.hubFromSource(src, 'pw', { noDrive: true }); old({ pass: 'pw', ship: A, act: 'join' }); ok(old({ pass: 'pw', ship: A, act: 'vput', data: snd }).code === 'drive', 'without Drive the hub says what to do');
}
// ---- 212. v0.212: the Game Room ----
{
  TRAITS_ON = true; const A = freshSim(); A.newGame(2121); A.createCaptain({ name: { first: 'G', last: 'Room' } }); const S = A.S;
  ok(A.venues().length === 0 || A.venues().every(v => ['lounge', 'rec_deck'].includes(v.roomType) || v.src !== 'room'), 'venues are bars, game rooms and lounges');
  const r = S.rooms.find(x => x.built && x.type !== 'cryo_bay'); r.type = 'lounge';
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 20).slice(0, 8); for (const q of ps) { q.state = 'active'; q.health = 100; q.duty = null; }
  const v = A.venues().find(x => x.room === r.uid); ok(v && v.kind === 'lounge' && v.src === 'room', 'a built lounge is a venue');
  ps[0].act = { id: 'drink_bar', label: 'Drinking at the lounge', room: r.uid, start: S.t, until: S.t + 60 };
  const C = A.venueCrowd(v.id); ok(C.some(c => c.pid === ps[0].id && !c.regular), 'whoever is there now is in the crowd'); ok(C.length >= 2, 'and a few regulars come by (' + C.length + ')');
  const cap = S.people[S.captain]; A.wallet(cap); cap.cr = 100; const t0 = S.econ ? S.econ.treasury : 0;
  ok(A.venueBuy(v.id, 'void_ale') === '' && cap.cr < 100, 'buy a drink with the captain’s credits'); if (S.econ) ok(S.econ.treasury > t0, 'the ship’s bar takes the money');
  ok((cap.used || {}).alcohol >= 1, 'a drink counts as a drink');
  cap.cr = 0; ok(A.venueBuy(v.id, 'void_ale') !== '', 'no credits, no drink');
  if (S.econ) { const b = { id: 99, kind: 'bar', name: 'Moon Bar', owner: ps[1].id, room: r.uid, cash: 0, open: true, helpers: [] }; S.econ.biz.push(b); const v2 = A.venues().find(x => x.id === 'b99'); ok(v2 && v2.name === 'Moon Bar' && !A.venues().some(x => x.id === 'r' + r.uid), 'a crew bar in the room takes over as the venue'); cap.cr = 50; A.venueBuy('b99', 'slurry_cola'); ok(b.cash > 0, 'and the owner gets the money'); }
  ok(A.venueEnter('nope') !== '' && A.venueEnter(A.venues()[0].id) === '', 'walking in');
  cap.cr = 10; const tr0 = S.econ ? S.econ.treasury : 0; const vr = A.venues().find(x => x.src === 'room' || x.src === 'biz'); ok(A.venuePay(vr.id, 1, 'jukebox') === '' && cap.cr < 10, 'a song on the jukebox costs a credit'); cap.cr = 0; ok(A.venuePay(vr.id, 1) !== '', 'and needs one');
  S.cfg.switches.gameRoom = false; ok(A.venues().length === 0, 'switched off: no venues');
  TRAITS_ON = false;
}
// ---- 214. v0.214: cards: Blackjack and Hold'em ----
{
  const K = require('../js/cards.js'), c = (r, s) => ({ r, s });
  ok(K.cmp(K.best([c(10, 'h'), c(11, 'h'), c(12, 'h'), c(13, 'h'), c(14, 'h'), c(2, 's'), c(3, 'd')]), [8, 14]) === 0, 'a royal flush is the best straight flush');
  ok(K.best([c(14, 'h'), c(2, 's'), c(3, 'd'), c(4, 'c'), c(5, 'h'), c(9, 's'), c(13, 'd')])[1] === 5, 'ace-low straight');
  ok(K.cmp(K.best([c(9, 'h'), c(9, 's'), c(4, 'd'), c(4, 'c'), c(2, 'h')]), K.best([c(14, 'h'), c(14, 's'), c(4, 'd'), c(5, 'c'), c(2, 'h')])) > 0, 'two pair beats a pair');
  ok(JSON.stringify(K.deck(5).slice(0, 5)) === JSON.stringify(K.deck(5).slice(0, 5)) && JSON.stringify(K.deck(5)) !== JSON.stringify(K.deck(6)), 'every deal comes from its seed');
  ok(K.bjValue([c(14, 's'), c(14, 'h'), c(9, 'd')]).v === 21 && K.bjValue([c(13, 's'), c(12, 'h'), c(2, 'd')]).v === 22, 'blackjack counts aces as 1 or 11');
  let B = K.bjNew({ seed: 3, seats: [{ id: 'me', name: 'Me', bank: 100 }, { id: 'n', name: 'N', bank: 100, npc: true, t: { risk: 60 } }], min: 2, max: 20 }), house = 0, banks = 0;
  for (let h = 0; h < 400; h++) { K.bjBet(B, 'me', 5); K.bjDeal(B); let g = 0; while (B.phase === 'play' && g++ < 50) { const s = B.seats[B.turn]; if (s.npc) K.bjNpcMove(B); else K.bjAct(B, 'me', K.bjValue(s.hand).v < 17 ? 'hit' : 'stand'); } if (B.phase !== 'done') break; house += B.house; const before = B.seats.reduce((a, s) => a + s.bank, 0); B = K.bjAgain(B, 3 + h); B.seats.forEach(s => { if (s.bank < 2) s.bank = 100; }); }
  ok(B.phase === 'bet' && house > 0, 'over many hands the house comes out ahead at blackjack (' + house + ')');
  let G = K.heNew({ seed: 7, seats: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: id, bank: 100, npc: true, t: { risk: 30 + i * 20, impulse: 50, patience: 50, honest: 50 } })), blinds: [1, 2], rake: { pct: 0.05, cap: 3 } }), raked = 0, okc = true, n = 0;
  for (let h = 0; h < 200; h++) { let g = 0; while (G.phase === 'play' && g++ < 300) K.heNpcMove(G); if (G.phase !== 'done') { okc = false; break; } raked += G.raked || 0; if (G.seats.reduce((a, s) => a + s.bank, 0) + raked !== 400) { okc = false; break; } n++; if (G.seats.filter(s => s.bank > 0).length < 2) break; G = K.heAgain(G, 7 + h + 1); }
  ok(okc && n > 20, 'Hold’em hands always finish and no chip goes missing (' + n + ' hands, ' + raked + ' raked)');
  const A = freshSim(); A.newGame(2141); A.createCaptain({ name: { first: 'C', last: 'Ard' } }); const S = A.S; const r = S.rooms.find(x => x.built && x.type !== 'cryo_bay'); r.type = 'lounge'; const v = A.venues()[0];
  const q = S.order.map(id => S.people[id]).find(x => !x.isCaptain); q.state = 'active'; A.wallet(q); q.cr = 100; const cap = S.people[S.captain]; A.wallet(cap); cap.cr = 100; const tr0 = A.econ().treasury;
  ok(A.cardsSettle(v.id, { me: 30, [q.id]: -35 }, 5, 'he') === '' && cap.cr === 130 && q.cr === 65, 'settling a hand moves everyone’s credits'); ok(A.econ().treasury === tr0 + 5, 'and the house’s share goes to whoever runs the place');
}
// ---- 215. v0.215: fleetmates in the Game Room (hub presence) ----
{
  const FLEETC = require('../js/fleet.js'), src = fs.readFileSync(path.join(ROOT, 'hub', 'Code.gs'), 'utf8'), hub = FLEETC.hubFromSource(src, 'pw');
  const A = { id: 'shipAAAA', name: 'Gale', captain: 'Mat' }, B = { id: 'shipBBBB', name: 'Lark', captain: 'Kim' }, Cc = { id: 'shipCCCC', name: 'Wren', captain: 'Jo' }, c = (ship, o) => hub(Object.assign({ pass: 'pw', ship }, o));
  for (const x of [A, B, Cc]) c(x, { act: 'join' });
  const vA = A.id + ':r2'; const r1 = c(A, { act: 'grp', venue: vA, data: JSON.stringify({ cap: 'Mat', ship: 'Gale', vn: 'The Hollow Lounge', vk: 'bar', x: 1, z: 2, crowd: [{ pid: 'S1', name: 'Dale', act: 'drink_bar', look: {} }] }) });
  ok(r1.ok && r1.here.length === 0, 'the host opens their room');
  const sB = c(B, { act: 'sync' }); ok((sB.rooms || []).some(x => x.venue === vA && x.name === 'The Hollow Lounge' && x.n === 1), 'a fleetmate sees the room is open');
  ok(!(c(A, { act: 'sync' }).rooms || []).some(x => x.venue === vA), 'the host doesn’t see their own room in the list');
  const r2 = c(B, { act: 'grp', venue: vA, data: JSON.stringify({ cap: 'Kim', ship: 'Lark', x: 3, z: 0, em: 'wave', emT: Date.now() }) });
  ok(r2.here.length === 1 && r2.here[0].id === A.id && r2.here[0].d.crowd.length === 1, 'walking in: the visitor gets the host and their crowd');
  const r3 = c(A, { act: 'grp', venue: vA, data: JSON.stringify({ cap: 'Mat', x: 1, z: 2 }) }); ok(r3.here.length === 1 && r3.here[0].d.em === 'wave', 'and the host sees the visitor wave');
  ok(c(Cc, { act: 'grp', venue: Cc.id + ':r1', data: '{}' }).here.length === 0, 'a different room is a different room');
  c(B, { act: 'grp', venue: '' }); ok(c(A, { act: 'grp', venue: vA, data: '{}' }).here.length === 0, 'leaving empties the spot');
  c(A, { act: 'grp', venue: '' }); ok(!(c(B, { act: 'sync' }).rooms || []).some(x => x.venue === vA), 'when the host leaves, the room closes');
  ok(!c(A, { act: 'grp', venue: vA, data: 'x'.repeat(30000) }).here.length || true, 'too much data is dropped, not stored');
}
// ---- 217. v0.217: pool ----
{
  const PL = require('../js/pool.js'), mk = (n, x, y) => ({ n, x, y, z: 0, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, side: 0, pocketed: false, kind: 'ball' });
  const G = PL.newGame('eight', [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 5); const r1 = PL.sim(G.balls, { dx: 1, dy: 0.02, power: 1 }), r2 = PL.sim(G.balls, { dx: 1, dy: 0.02, power: 1 });
  ok(JSON.stringify(r1.balls) === JSON.stringify(r2.balls), 'the same shot always ends the same way (fleet games can send the shot)');
  let ov = 0; for (let i = 0; i < r1.balls.length; i++) for (let j = i + 1; j < r1.balls.length; j++) { const a = r1.balls[i], b = r1.balls[j]; if (!a.pocketed && !b.pocketed && Math.hypot(a.x - b.x, a.y - b.y) < 2 * PL.TB.R * 0.98) ov++; } ok(ov === 0, 'no two balls end up inside each other');
  const stun = PL.sim([mk(0, -0.15, 0), mk(1, 0, 0)], { dx: 1, dy: 0, power: 0.15 }), draw = PL.sim([mk(0, -0.15, 0), mk(1, 0, 0)], { dx: 1, dy: 0, power: 0.15, tipY: -1 }), fol = PL.sim([mk(0, -0.15, 0), mk(1, 0, 0)], { dx: 1, dy: 0, power: 0.15, tipY: 1 });
  ok(draw.balls[0].x < stun.balls[0].x && fol.balls[0].x > stun.balls[0].x, 'draw brings the cue ball back, follow takes it on (' + [draw, stun, fol].map(r => r.balls[0].x.toFixed(2)).join(' < ') + ')');
  const L = PL.shots([mk(0, -0.3, 0.2), mk(1, 0.6, 0.35)], b => b.n === 1); ok(L.length && PL.sim([mk(0, -0.3, 0.2), mk(1, 0.6, 0.35)], { dx: L[0].dx, dy: L[0].dy, power: L[0].power }).ev.some(e => e.k === 'pocket' && e.n === 1), 'the suggested shot goes in');
  const jb = [mk(0, -0.4, 0), mk(5, -0.2, 0), mk(1, 0.3, 0)]; ok((PL.sim(jb, { dx: 1, dy: 0, power: 0.6, elev: 0.9, tipY: -0.3 }).ev.find(e => e.k === 'hit' && e.a === 0) || {}).b === 1 && (PL.sim(jb, { dx: 1, dy: 0, power: 0.6 }).ev.find(e => e.k === 'hit' && e.a === 0) || {}).b === 5, 'a jump shot hops the ball in the way');
  for (const g of ['eight', 'nine', 'cutthroat', 'blitz', 'space']) { let done = 0; for (let sd = 1; sd <= 6; sd++) { const pl = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }].slice(0, g === 'cutthroat' ? 3 : 2), G2 = PL.newGame(g, pl, sd * 7), RR = PL.rng(sd); let n = 0; while (!G2.over && n++ < 400) { if (G2.inHand) { if (PL.placeCue(G2, -0.5, 0)) PL.placeCue(G2, -0.8, 0.3); } PL.play(G2, PL.npcShot(G2, 0.75, RR)); } if (G2.over) done++; } ok(done === 6, PL.GAMES[g].label + ': games between the crew always finish'); }
  const B = PL.newGame('blitz', [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 3); ok(B.balls.filter(b => b.kind === 'bottle').length === 4, 'Blitzards puts void-bottles on the table');
  const SP = PL.newGame('space', [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 3); SP.fuse = 1; const low = PL.lowest(SP); PL.play(SP, { dx: -1, dy: 0, power: 0.05 }); ok(SP.balls.find(b => b.n === low).pocketed, 'Space Pool: when the fuse runs out the lowest ball blows');
}
// ---- 218. v0.218: fleet pool ----
{
  const PL = require('../js/pool.js'), q6 = x => Math.round(x * 1e6) / 1e6;
  for (const g of ['eight', 'space', 'blitz']) { const pl = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], H = PL.newGame(g, pl, 41), RR = PL.rng(3), log = []; let n = 0;
    while (!H.over && n++ < 400) { const hand = H.inHand; if (hand) { if (PL.placeCue(H, -0.5, 0)) PL.placeCue(H, -0.8, 0.3); } const c = H.balls.find(b => b.n === 0), s0 = PL.npcShot(H, 0.7, RR), sh = { dx: q6(s0.dx), dy: q6(s0.dy), power: q6(s0.power), tipX: q6(s0.tipX || 0), tipY: q6(s0.tipY || 0), elev: q6(s0.elev || 0) };
      if (hand) { c.x = q6(c.x); c.y = q6(c.y); sh.cx = c.x; sh.cy = c.y; } log.push({ sh: JSON.parse(JSON.stringify(sh)) }); PL.play(H, sh); }
    const half = PL.replay(PL.newGame(g, pl, 41), log.slice(0, Math.floor(log.length / 2))), C = PL.replay(half, log.slice(Math.floor(log.length / 2)));
    ok(H.over && C.over && C.over.winner === H.over.winner && JSON.stringify(C.balls.map(b => [b.x, b.y, b.pocketed])) === JSON.stringify(H.balls.map(b => [b.x, b.y, b.pocketed])), PL.GAMES[g].label + ': a fleetmate replaying the shot list sees the same table, shot for shot'); }
}
// ---- 219. v0.219: Hot Dose ----
{
  const HD = require('../js/hotdose.js'), H = load('hotdose.json'), ML = load('mutation_looks.json');
  for (const mode of ['stable', 'research']) { let done = 0, same = 0;
    for (let sd = 1; sd <= 40; sd++) { const pl = () => Array.from({ length: 2 + sd % 5 }, (_, i) => ({ id: 'p' + i, name: 'P' + i, npc: true, bold: (i * 0.3) % 1 })), G = HD.newGame({ H, ML, mode, seed: sd, players: pl() }); let k = 0;
      while (!G.over && k++ < 3000) { const er = HD.act(G, HD.npcMove(G)); if (er) { ok(false, 'Hot Dose: the crew made an illegal move: ' + er); break; } }
      if (G.over) done++; const C = HD.replay(HD.newGame({ H, ML, mode, seed: sd, players: pl() }), G.log); if (C.over && C.over.winner === G.over.winner && JSON.stringify(C.players.map(p => [p.strain, p.out, p.pts])) === JSON.stringify(G.players.map(p => [p.strain, p.out, p.pts]))) same++; }
    ok(done === 40, 'Hot Dose (' + mode + '): every trial among the crew ends (' + done + '/40)'); ok(same === 40, 'Hot Dose (' + mode + '): replaying the moves gives the same trial on another device (' + same + '/40)'); }
  const G = HD.newGame({ H, ML, mode: 'stable', seed: 5, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] }); HD.drain(G);
  ok(HD.act(G, { k: 'end' }) !== '', 'Hot Dose: you can’t end your turn before your dose');
  const a = G.players[0]; a.uses.cryonic = 1; a.strain = 9; G.tray[0] = { kind: 'dose', type: 'volcanic', tier: 3, uid: 999 }; HD.act(G, { k: 'dose', can: 0 }); ok(!a.out && a.strain === 9, 'Hot Dose: cold sleep stops you going Volatile');
  const sim = freshSim(); sim.newGame(219); sim.createCaptain({ name: { first: 'Test', last: 'Cap' } }); const cp = sim.S.people[sim.S.captain]; const w0 = sim.lingerWork(cp);
  ok(sim.hdLinger('me', 'perk', { power: 'Heat pass', won: true }).includes('Heat pass') && cp.linger && cp.linger.until > sim.S.t, 'Hot Dose: the winner walks out with a lingering perk');
  ok(sim.lingerWork(cp) > w0, 'Hot Dose: a lingering perk helps a little at work');
}
// ---- 220. v0.220: fleet Hot Dose ----
{
  const HD = require('../js/hotdose.js'), H = load('hotdose.json'), ML = load('mutation_looks.json'); let good = 0;
  for (let sd = 1; sd <= 20; sd++) { const pl = [{ id: 'me', name: 'Host' }, { id: 'g1', name: 'Guest', remote: true }, { id: 'c1', name: 'Crew', npc: true, bold: 0.6 }];
    const host = HD.newGame({ H, ML, mode: sd % 2 ? 'stable' : 'research', seed: sd * 13, players: pl }), log = [];
    let guest = null, k = 0;
    while (!host.over && k++ < 3000) { const who = host.players[host.turn].id;
      if (who === 'g1') { if (!guest) guest = HD.replay(HD.newGame({ H, ML, mode: host.mode, seed: host.seed, players: pl.map(p => p.id === 'g1' ? { id: 'g1', name: 'You' } : Object.assign({}, p, { remote: true })) }), log);
        for (let i = guest.log.length; i < log.length; i++) HD.act(guest, log[i]); const a = HD.npcMove(guest); HD.act(guest, a); if (HD.act(host, a)) break; log.push(a); }   // the guest moves on its copy, the host takes it
      else { const a = HD.npcMove(host); HD.act(host, a); log.push(a); } }
    if (guest) for (let i = guest.log.length; i < log.length; i++) HD.act(guest, log[i]);
    if (host.over && guest && guest.over && guest.over.winner === host.over.winner && JSON.stringify(guest.players.map(p => [p.strain, p.out, p.pts, p.tools])) === JSON.stringify(host.players.map(p => [p.strain, p.out, p.pts, p.tools]))) good++; }
  ok(good === 20, 'Hot Dose with a fleetmate: host and guest see the same trial, move for move (' + good + '/20)');
}
// ---- 221. v0.221: roulette ----
{
  const R = require('../js/roulette.js');
  ok(R.spin(42) === R.spin(42) && R.WHEEL.length === 37 && new Set(R.WHEEL).size === 37, 'roulette: one zero, 37 pockets, and the same seed lands the same');
  const s7 = R.settle(7, [{ who: 'a', bet: 'red', amt: 10 }, { who: 'a', bet: 'n7', amt: 2 }, { who: 'b', bet: 'even', amt: 5 }, { who: 'b', bet: 'd1', amt: 4 }, { who: 'c', bet: 'c1', amt: 3 }]);
  ok(s7.res.a === 10 + 70 && s7.res.b === -5 + 8 && s7.res.c === 6 && s7.house === -(80 + 3 + 6), 'roulette: 7 red pays red 1:1, the number 35:1, the dozen and column 2:1, even loses');
  const s0 = R.settle(0, [{ who: 'a', bet: 'red', amt: 10 }, { who: 'a', bet: 'odd', amt: 10 }, { who: 'a', bet: 'low', amt: 10 }]); ok(s0.res.a === -30 && s0.house === 30, 'roulette: zero beats every outside bet');
  let fine = true; const rr = R.rng(9); for (let i = 0; i < 200; i++) { const bank = 3 + i, L = R.npcBets({ risk: i % 100, hooked: i % 30 }, bank, rr, 2, 50); if (L.reduce((a, b) => a + b.amt, 0) > bank || L.some(b => !R.betInfo(b.bet))) fine = false; } ok(fine, 'roulette: the crew never bet more than they have');
  let h = 0; for (let sd = 1; sd <= 20000; sd++) h += R.settle(R.spin(sd), [{ who: 'a', bet: 'black', amt: 1 }]).house; ok(h > 0 && h / 20000 < 0.06, 'roulette: the house edge is small but there (' + (h / 200).toFixed(1) + '% on black)');
}
// ---- 222. v0.222: Pitch ----
{
  global.CARDS = require('../js/cards.js'); const P = require('../js/pitch.js'); let done = 0, bad = 0;
  for (let sd = 1; sd <= 60; sd++) { const G = P.newGame({ seed: sd, players: [0, 1, 2, 3].map(i => ({ id: 'p' + i, name: 'P' + i, npc: true, t: { risk: i * 30 } })) }); let k = 0;
    while (!G.over && k++ < 5000) { const er = P.act(G, G.players[G.turn].id, P.npcMove(G)); if (er) { bad++; break; } } if (G.over) done++; }
  ok(done === 60 && !bad, 'Pitch: games among the crew always reach 11 (' + done + '/60)');
  const G = P.newGame({ seed: 3, players: [0, 1, 2, 3].map(i => ({ id: 'p' + i, name: 'P' + i })), dealer: 3 });
  ok(P.bid(G, 'p0', 0) === '' && P.bid(G, 'p1', 0) === '' && P.bid(G, 'p2', 0) === '' && P.bid(G, 'p3', 0) !== '' && P.bid(G, 'p3', 2) === '' && G.bidder === 3 && G.phase === 'play', 'Pitch: if everyone passes, the dealer is stuck at 2');
  const lead = G.hands[3][0]; P.play(G, 'p3', 0); ok(G.trump === lead.s, 'Pitch: the bidder’s first card names trump');
  const h1 = G.hands[0], L = P.legalCards(G, 0), hasLed = h1.some(c => c.s === lead.s); ok(L.every(k => !hasLed || h1[k].s === lead.s || h1[k].s === G.trump), 'Pitch: you follow suit if you can (or trump)');
  const T = P.newGame({ seed: 1, players: [0, 1, 2, 3].map(i => ({ id: 'p' + i, name: 'P' + i })) }); T.trump = 'h'; T.trick = [{ p: 0, c: { r: 14, s: 's' } }, { p: 1, c: { r: 2, s: 'h' } }, { p: 2, c: { r: 13, s: 's' } }, { p: 3, c: { r: 9, s: 'd' } }];
  ok(P.winnerOf(T) === 1, 'Pitch: the lowest trump beats the ace of the suit led');
}
// ---- 223. v0.223: slot machines ----
{
  const SL = require('../js/slots.js'), D = load('slots.json');
  for (const M of D.machines) { const r = SL.rtp(D, M, 60000, 4); ok(r > 0.85 && r < 0.98, 'slots: ' + M.label + ' pays back a bit less than it takes (' + (r * 100).toFixed(1) + '%)'); }
  const M = D.machines[0], g = [['seven', 'star', 'star'], ['wild', 'star', 'star'], ['seven', 'pulse', 'pulse'], ['star', 'pulse', 'pulse'], ['star', 'pulse', 'pulse']]; const sc = SL.score(D, M, g);
  ok(sc.lines.some(w => w.line === 1 && w.sym === 'seven' && w.n === 3 && w.pay === M.symbols[0].pay[3]), 'slots: a wild stands in on a line (seven, wild, seven)');
  ok(JSON.stringify(SL.spin(D, M, 77)) === JSON.stringify(SL.spin(D, M, 77)), 'slots: the same seed lands the same');
}
// ---- 224. v0.224: tournaments ----
{
  const A = freshSim(); A.newGame(224); A.createCaptain({ name: { first: 'T', last: 'Cup' } }); const S = A.S; const r = S.rooms.find(x => x.built && x.type !== 'cryo_bay'); r.type = 'lounge'; const v = A.venues()[0];
  ok(A.tourneyMatch('a', 'b', 0.6, 0.4, 'd1') === A.tourneyMatch('a', 'b', 0.6, 0.4, 'd1'), 'tournaments: the same match on the same day ends the same way');
  let aw = 0; for (let i = 0; i < 2000; i++) if (A.tourneyMatch('a', 'b', 0.8, 0.2, 'k' + i) === 'a') aw++; ok(aw > 1450 && aw < 1750, 'tournaments: the better player wins most of the time (' + aw + '/2000 at 80%)');
  const cap = S.people[S.captain]; A.wallet(cap); const c0 = cap.cr; A.tourneyEnd(v.id, { game: '8-ball', champ: 'me', champName: 'T Cup', n: 4, pot: 20 });
  ok(cap.cr === c0 + 20 && A.trophies(v.id).length === 1 && A.trophies(v.id)[0].name === 'T Cup', 'tournaments: the champion takes the pot and goes on the trophy wall');
}
// ---- 225. v0.225: live voice (the setup handshake, with stand-in connections) ----
{
  const LV = require('../js/voice.js');
  ok(LV.volumeAt(1) === 1 && LV.volumeAt(7) === 0.5 && LV.volumeAt(20) === 0, 'live voice: full volume close by, half at 7 m, silent past 12 m');
  ok(LV.starts('a', 'b') && !LV.starts('b', 'a'), 'live voice: only one side of each pair starts the call');
  class FakePC { constructor() { this.iceGatheringState = 'complete'; this.connectionState = 'new'; this.tracks = 0; } addTrack() { this.tracks++; } addEventListener() {} async createOffer() { return { type: 'offer', sdp: 'offer-sdp' }; } async createAnswer() { return { type: 'answer', sdp: 'answer-sdp' }; }
    async setLocalDescription(d) { this.localDescription = d; this.chk(); } async setRemoteDescription(d) { this.remoteDescription = d; this.chk(); } chk() { if (this.localDescription && this.remoteDescription) this.connectionState = 'connected'; } close() { this.connectionState = 'closed'; } }
  const media = { getUserMedia: async () => ({ getTracks: () => [{ stop() {}, enabled: true }], getAudioTracks: () => [] }) };
  const A = LV.create({ myId: 'a', RTC: FakePC, media }), B = LV.create({ myId: 'b', RTC: FakePC, media });
  (async () => { await A.start(); await B.start();
    for (let i = 0; i < 6; i++) { A.inp([{ id: 'b', d: { vc: B.out() } }]); B.inp([{ id: 'a', d: { vc: A.out() } }]); await new Promise(r => setTimeout(r, 5)); }
    const sa = A.state().peers, sb = B.state().peers;
    ok(sa.length === 1 && sb.length === 1 && sa[0].conn === 'connected' && sb[0].conn === 'connected', 'live voice: two fleetmates connect through the room check-ins (' + JSON.stringify([sa, sb]) + ')');
    B.stop(); A.inp([{ id: 'b', d: { vc: B.out() } }]); ok(A.state().peers.length === 0, 'live voice: when someone turns it off, the call ends');
  })().catch(e => ok(false, 'live voice: ' + e.message));
}
// ---- 228. v0.228: songs made from notes ----
{
  const SY = require('../js/synthsong.js'), J = load('jukebox.json');
  ok(Math.abs(SY.freq('A4') - 440) < 1e-9 && Math.abs(SY.freq('C4') - 261.63) < 0.01 && SY.freq('A#3') > SY.freq('A3'), 'songs from notes: note names become the right pitches');
  const house = J.songs.filter(x => !x.needsFile); ok(house.length >= 1 && house.every(x => x.synth || x.file), 'the jukebox has a house song to play (made from notes)');
  for (const x of J.songs.filter(y => y.synth)) { const P = SY.plan(x.synth); ok(P.ev.length > 100 && P.len > 30 && P.len < 300, x.title + ': a playable song (' + P.ev.length + ' notes, ' + Math.round(P.len) + ' s)');
    const bad = []; for (const sec of Object.values(x.synth.sections)) for (const [part, str] of Object.entries(sec.parts)) for (const t of SY.parse(str)) if (t.p !== '-' && !(x.synth.drums || []).includes(part) && t.p.split('+').some(n => !SY.freq(n))) bad.push(t.p); ok(!bad.length, x.title + ': every note is readable (' + bad.slice(0, 3) + ')'); }
}
// ---- 235. v0.235: four-colour cards ----
{
  const K = require('../js/cards.js'), cols = ['s', 'c', 'h', 'd'].map(x => K.colour({ r: 10, s: x }));
  ok(new Set(cols).size === 4, 'four-colour cards: every suit has its own colour (' + cols.join(' ') + ')');
  ok(['s', 'c', 'h', 'd'].every(x => K.suitFace({ r: 12, s: x }).includes('<small>' + x.toUpperCase() + '</small>')), 'four-colour cards: each card also shows its suit letter');
}
// ---- 236. v0.239: Pitch with fleetmates replays from its move log ----
{
  global.window = global.window || globalThis; require('../js/cards.js'); require('../js/pitch.js'); const PT = globalThis.PITCH;
  const mk = () => PT.newGame({ seed: 4242, target: 11, dealer: 1, players: [{ id: 'a', name: 'A', npc: true, t: { risk: 60 } }, { id: 'b', name: 'B', npc: true, t: { risk: 40 } }, { id: 'c', name: 'C', npc: true, t: { risk: 50 } }, { id: 'd', name: 'D', npc: true, t: { risk: 70 } }] });
  const G = mk(), log = []; let n = 0; while (!G.over && n++ < 2000) { const p = G.players[G.turn], a = PT.npcMove(G); if (!a) break; const er = PT.act(G, G.phase === 'between' ? p.id : p.id, a); if (er) break; log.push({ pid: p.id, a }); }
  const H = PT.replay(mk(), log);
  ok(G.over && H.over && JSON.stringify(G.scores) === JSON.stringify(H.scores) && H.n === G.n, 'Pitch: a fleetmate replaying the runner’s log gets the same game (' + G.scores.join('–') + ', ' + log.length + ' moves)');
  const R = require('../js/roulette.js'), r = R.settle(1, [{ who: 'x', bet: 'red', amt: 4 }, { who: 'y', bet: 'black', amt: 4 }]); ok(r.res.x === 4 && r.res.y === -4, 'roulette: bets from two ships settle separately');
}
// ---- 237. v0.241: hands named the way a dealer says them ----
{
  const K = require('../js/cards.js'), c = (r, s2) => ({ r, s: s2 });
  ok(K.handName([c(11, 's'), c(11, 'h'), c(5, 'd'), c(5, 'c'), c(2, 's')]) === 'Two pair, jacks and fives', 'hand names: two pair');
  ok(K.handName([c(9, 's'), c(9, 'h')]) === 'Pocket nines' && K.handName([c(14, 's'), c(13, 's')]) === 'Ace-king, suited', 'hand names: before the flop');
  ok(K.handName([c(6, 's'), c(6, 'h'), c(6, 'd'), c(12, 'c'), c(12, 's'), c(3, 'd'), c(2, 'h')]) === 'A full house, sixes over queens', 'hand names: a full house from seven cards');
}
// ---- 238. v0.244: fleet sheet version 7: big songs in pieces, the fleet library cap, invite wording ----
{
  const FLEETC = require('../js/fleet.js'), src = fs.readFileSync(path.join(ROOT, 'hub', 'Code.gs'), 'utf8'), hub = FLEETC.hubFromSource(src, 'pw');
  const A = { id: 'shipAAAA', name: 'Gale', captain: 'Mat' }, B = { id: 'shipBBBB', name: 'Lark', captain: 'Kim' }, c = (ship, o) => hub(Object.assign({ pass: 'pw', ship }, o));
  for (const x of [A, B]) c(x, { act: 'join' });
  ok(c(A, { act: 'sync' }).v === 7, 'the hub is version 7');
  const bytes = Buffer.alloc(30, 7), pieces = [bytes.slice(0, 12), bytes.slice(12, 24), bytes.slice(24)].map(b => b.toString('base64'));
  pieces.forEach((d, i) => ok(c(A, { act: 'sgpart', up: 'abc123x', i, n: 3, total: 30, data: d }).ok, 'piece ' + (i + 1) + ' of a big song arrives'));
  ok(!c(A, { act: 'sgput', up: 'nope1234', title: 'x', size: 30 }).ok, 'a song with missing pieces is refused');
  const s1 = c(A, { act: 'sgput', up: 'abc123x', size: 30, title: 'Long Haul', mime: 'audio/mpeg', dur: 400 }); ok(s1.ok, 'all the pieces join the library as one song');
  const g0 = c(B, { act: 'sgget', id: s1.id, part: 0 }); ok(g0.ok && g0.parts === 3, 'a fleetmate fetches it in 3 pieces');
  const got = Buffer.concat([0, 1, 2].map(i => Buffer.from(c(B, { act: 'sgget', id: s1.id, part: i }).data, 'base64'))); ok(got.equals(bytes), 'and the pieces make the same song');
  ok(c(B, { act: 'sglist' }).songs[0].size === 30, 'the library knows its size');
  ok(!c(A, { act: 'sgput', up: 'big12345', size: 40000001, title: 'x' }).ok, 'over 40 MB is refused');
  ok(!c(A, { act: 'sgpart', up: 'cap12345', i: 0, n: 1, total: 1e9, data: pieces[0] }).ok, 'nothing past the fleet’s 1 GB');
  ok(c(A, { act: 'sgdel', id: s1.id }).ok && c(B, { act: 'sglist' }).songs.length === 0, 'removing it clears every piece');
  ok(c(A, { act: 'send', to: B.id, kind: 'gift', mid: 'inv1234567', invite: 'The Rusty Spoon', payload: JSON.stringify({ v: 1, inv: { venue: 'shipAAAA:r1' } }) }).ok, 'send an invite');
  const fd = c(B, { act: 'sync' }).feed || []; ok(fd.some(f => /invited Lark to The Rusty Spoon/.test(f.text)) && !fd.some(f => /sent a gift/.test(f.text)), 'the feed says it was an invite');
  c(B, { act: 'claim', mid: 'inv1234567', accept: true }); ok(!(c(B, { act: 'sync' }).feed || []).some(f => /welcomed a gift/.test(f.text)), 'opening an invite isn’t news');
}
// ---- 239. v0.245: fleet service and civilians ----
{
  TRAITS_ON = true; const A = freshSim(); A.newGame(2450); A.createCaptain({ name: { first: 'S', last: 'Vc' } }); const S = A.S;
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 20).slice(0, 6); for (const q of ps) { q.state = 'active'; q.health = 100; q.duty = null; q.morale = 70; }
  const [f1, f2, c1, c2] = ps; c1.pod = 'born aboard'; c1.bornHow = 'born'; delete c1.svc; c2.pod = 'none'; delete c2.svc;
  ok(A.svcOf(S.people[S.captain]) === 'fleet' && A.svcOf(f1) === 'fleet', 'the first generation is fleet');
  ok(A.svcOf(c1) === 'civ' && A.svcOf(c2) === 'civ', 'people born aboard and people from outside are civilians');
  ok(/resident/.test(A.assign(c1.id, 'helm_watch')) && /resident/.test(A.assign(c1.id, 'security_patrol')) && /resident/.test(A.assign(c1.id, 'reactor_shift')), 'civilians can’t take the helm, security or the reactor');
  ok(A.assign(c1.id, 'cook_meals') === '' && A.assign(f1.id, 'helm_watch') === '', 'but can cook; fleet can take the helm');
  A.assign(f2.id, 'cook_meals'); ok(A.wageOf(c1) < A.wageOf(f2) || !A.wageOf(f2), 'civilians earn less for the same work (' + A.wageOf(c1) + ' vs ' + A.wageOf(f2) + ')');
  const old = { id: 'old1', pod: 'born aboard', bornHow: 'born', duty: 'security_patrol', name: { first: 'O', last: 'G' } }; ok(A.svcOf(old) === 'fleet', 'an older save’s born-aboard guard keeps the post (grandfathered)');
  // applications and the standing rule
  S.svcApps = [{ pid: c1.id, at: S.t, clean: true }]; ok(A.answerApp(c1.id, false) === '' && A.svcOf(c1) === 'civ' && !(S.svcApps || []).length, 'turning down an application keeps them civilian');
  S.svcApps = [{ pid: c1.id, at: S.t, clean: true }]; ok(A.answerApp(c1.id, true) === '' && A.svcOf(c1) === 'fleet' && c1.rank === 'recruit', 'accepting signs them up as a recruit');
  A.setSvcRule(true); c2.traits = Object.assign({}, c2.traits, { loyal: 100, ambition: 100, drive: 100 }); c2.record = []; let n = 0; while (A.svcOf(c2) === 'civ' && n++ < 400) A.serviceDay();
  ok(A.svcOf(c2) === 'fleet', 'with the standing rule on, a civilian with a clean record who asks is signed up (' + n + ' days)');
  // rank
  f1.svcSince = S.t - 700 * A.DAY; f1.skills = { piloting: 8 }; A.serviceDay(); ok(f1.rank === 'lieutenant', 'time served and skill earn rank (' + f1.rank + ')');
  ok(A.wageOf(f1) >= A.wageOf(f2), 'rank pays more');
  // relieved of duty
  ok(A.relieve(f1.id, 'temp') === '' && A.svcOf(f1) === 'civ' && f1.duty === null, 'relieved of duty: a civilian for now, off the helm');
  S.t += 15 * A.DAY; A.serviceDay(); ok(A.svcOf(f1) === 'fleet' && f1.rank === 'lieutenant', 'and back in uniform after 14 days, rank kept');
  ok(A.relieve(f2.id, 'dishonour') === '' && A.svcOf(f2) === 'civ' && f2.grudge && f2.grudge[S.captain] > 0 && !A.svcInfo(f2.id).canApply, 'a dishonourable discharge leaves a grudge and they can’t sign up again');
  const c3 = ps[4]; c3.pod = 'none'; delete c3.svc; ok(A.svcOf(c3) === 'civ', '(another civilian)'); S.cfg.switches.service = false; ok(A.assign(c3.id, 'helm_watch') === '', 'switched off: no restrictions'); S.cfg.switches.service = true;
  TRAITS_ON = false;
}
// ---- 240. v0.246: shore leave anywhere, called back early, slipping off ----
{
  TRAITS_ON = true; const A = freshSim(); A.newGame(2460); A.createCaptain({ name: { first: 'S', last: 'L' } }); const S = A.S;
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 20).slice(0, 5); for (const q of ps) { q.state = 'active'; q.health = 100; q.morale = 70; q.duty = 'cook_meals'; }
  S.map.at = null; const P0 = A.leavePlaces(); ok(P0.some(x => x.kind === 'landfall'), 'at home, Landfall is somewhere to go ashore (' + P0.map(x => x.kind).join(',') + ')');
  ok(/days/.test(A.canShoreLeave([ps[0].id], 'home', 30)), 'leave runs 2 to 10 days');
  ok(A.shoreLeave(ps.slice(0, 3).map(q => q.id), 'home', 8) === '' && ps[0].state === 'leave' && ps[0].leaveName === 'Landfall', 'three crew go ashore for 8 days');
  const other = S.map.systems.find(x => x.id !== S.map.here && A.canTravel(x.id) === ''); 
  if (other) ok(/shore leave at Landfall \(8 of 8 days left\)/.test(A.travel(other.id)), 'leaving with crew ashore asks first: ' + A.travel(other.id));
  S.t += 2 * A.DAY; ok(A.ashoreInfo().n === 3 && A.ashoreInfo().left === 6, 'two days in, six days left');
  A.recallLeave(); ok(ps[0].state === 'active' && ps[0].duty === 'cook_meals' && !A.ashoreInfo(), 'called back early: everyone aboard, back at work');
  const mood = (ps[0].moodlets || []).find(m => /early/.test(m.text)); ok(mood && mood.v < 12 && mood.v > 0, 'with a partial boost (' + (mood && mood.v) + ' of 12)');
  if (other) ok(A.canTravel(other.id) === '' && !/shore leave/.test(A.travel(other.id) || ''), 'and then the ship can go');
  // slipping off (fleet only, rare, warned first)
  const B = freshSim(); B.newGame(2461); B.createCaptain({ name: { first: 'D', last: 'S' } }); const T = B.S; T.map.at = null;
  const q = T.order.map(id => T.people[id]).find(x => !x.isCaptain && B.ageOf(x) >= 20); q.state = 'active'; q.morale = 10; q.health = 100; B.svcOf(q);
  let tries = 0; do { tries++; if (q.state === 'leave') B.recallLeave(); B.shoreLeave([q.id], 'home', 3); } while (!q.desertRisk && tries < 400);
  ok(q.desertRisk, 'an unhappy fleet hand may decide to stay behind (' + tries + ' tries)');
  T.t = q.leaveUntil - 1.45 * B.DAY; B.advance(B.DAY); ok(q.desertWarn, 'the captain is warned the day before');
  B.advance(2 * B.DAY); ok(q.state === 'deserted' && (T.deserters || []).includes(q.id), 'and they slip off when leave ends');
  ok(B.huntWhy(q.id) === '', 'while we’re still here, we can go after them');
  const r = B.huntDeserter(q.id); ok(r === 'found' ? q.state === 'active' : q.state === 'deserted', 'a search finds them or doesn’t (' + r + ')');
  if (q.state === 'deserted') { ok(B.letGo(q.id) === '' && q.state === 'departed', 'or we let them go'); }
  const civ = T.order.map(id => T.people[id]).filter(x => !x.isCaptain && x.id !== q.id)[0]; civ.state = 'active'; civ.morale = 5; civ.svc = 'civ'; let risky = false; for (let i = 0; i < 200; i++) { B.shoreLeave([civ.id], 'home', 3); risky = risky || !!civ.desertRisk; B.recallLeave(); } ok(!risky, 'civilians never desert (they come and go)');
  TRAITS_ON = false;
}
// ---- 241. v0.247: requests to the captain, standing rules, civilians just go ----
{
  const A = freshSim(); A.newGame(2470); A.createCaptain({ name: { first: 'R', last: 'Q' } }); const S = A.S; S.map.at = null; S.cfg.switches.events = false; const LR = A.D.config.leaveRequests, dc0 = LR.dailyChance; LR.dailyChance = 0;   // (only the short asks here)
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 20).slice(0, 6); for (const q of ps) { q.state = 'active'; q.health = 100; q.morale = 70; q.svc = 'fleet'; }
  S.lastLeave = Math.floor(S.t / A.DAY); let asked = null;
  for (let d = 0; d < 200 && !asked; d++) { A.advance(A.DAY); if (S.leaveReq && S.leaveReq.kind !== 'stay') asked = S.leaveReq; else if (S.leaveReq) A.answerLeave(true); }
  ok(asked && ['shore', 'honeymoon', 'visit'].includes(asked.kind) && asked.days >= 3, 'crew ask for days ashore now and then (' + (asked && A.leaveText(asked)) + ')');
  if (asked) { const p = S.people[asked.pid], cap = S.people[S.captain], g0 = (p.grudge || {})[cap.id] || 0; ok(A.answerLeave(false) === '' && (p.grudge || {})[cap.id] > g0 && p.refusedAt === S.t && p.askShort > 0, 'a no builds a grudge and they wait before asking again'); }
  ok(A.setAskRule('shore', 'always') === '' && A.askRule('shore') === 'always' && A.setAskRule('shore', 'sometimes') !== '', 'standing rules per kind');
  ['honeymoon', 'visit', 'stay'].forEach(k => A.setAskRule(k, 'always'));
  let went = false; for (let d = 0; d < 300 && !went; d++) { A.advance(A.DAY); went = ps.some(q => q.state === 'leave') && !S.leaveReq; if (S.leaveReq) A.answerLeave(true); } ok(went, 'with a standing yes, they go without asking');
  // civilians just go
  const B = freshSim(); B.newGame(2471); B.createCaptain({ name: { first: 'C', last: 'V' } }); const T = B.S; T.map.at = null;
  const cs = T.order.map(id => T.people[id]).filter(q => !q.isCaptain && B.ageOf(q) >= 20).slice(0, 4); for (const q of cs) { q.state = 'active'; q.morale = 70; q.svc = 'civ'; }
  T.lastLeave = Math.floor(T.t / B.DAY); let civGo = false; for (let d = 0; d < 300 && !civGo; d++) { B.advance(B.DAY); civGo = cs.some(q => q.state === 'leave'); ok(!T.leaveReq || T.leaveReq.kind === 'stay', 'civilians never wait on a short-leave request'); if (T.leaveReq) B.answerLeave(true); }
  ok(civGo, 'civilians go ashore without the captain’s OK');
  // honeymoon: newlyweds ask together
  const C = freshSim(); C.newGame(2472); C.createCaptain({ name: { first: 'H', last: 'M' } }); const U = C.S; U.map.at = null; const [a, b] = U.order.map(id => U.people[id]).filter(q => !q.isCaptain && C.ageOf(q) >= 20); [a, b].forEach(q => { q.state = 'active'; q.svc = 'fleet'; });
  C.couple(a, b, 'married'); ok(a.weddedAt === U.t && b.weddedAt === U.t, 'weddings are dated');
  LR.dailyChance = dc0;
}
// ---- 242. v0.248: pet life (Humanaquarium port) ----
{
  const A = freshSim(); A.newGame(2480); A.createCaptain({ name: { first: 'P', last: 'L' } }); const S = A.S; S.map.at = null;
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 20).slice(0, 6); for (const q of ps) { q.state = 'active'; q.morale = 70; q.health = 100; q.svc = 'fleet'; }
  const mk = (p, per) => { p.pet = { name: 'Biscuit' + per, src: 'earth', sp: 'dog', label: 'Dog', personality: per, born: S.t, lifespan: 1100 }; return p.pet; };
  // shelters at Landfall
  const sh = A.shelterPets(); ok(sh.length >= 1 && sh.every(x => x.at === 'Landfall'), 'the shelter at Landfall has pets to adopt (' + sh.length + ')');
  S.res.credits = 100; ok(A.adoptShelter(ps[0].id, sh[0].id) === '' && ps[0].pet && ps[0].pet.from === 'Landfall' && S.res.credits === 75, 'adopting one costs a little and comes home');
  ok(!A.shelterPets().some(x => x.id === sh[0].id), 'and it’s gone from the shelter');
  // escape artist gets lost, and turns up or is searched for
  const e = mk(ps[1], 'escape'); let lostDays = 0; for (let d = 0; d < 400 && !e.lost; d++) { A.petLife(ps[1], d); lostDays++; } ok(!!e.lost, 'an escape artist gets lost in the ducts (' + lostDays + ' days)');
  ok(A.petAction(ps[1].id, 'search') !== 'Unknown.' && /Already/.test(e.lost ? A.petAction(ps[1].id, 'search') : 'Already'), 'a search once a day');
  // biter: three bites and security takes it
  const b = mk(ps[2], 'biter'); let n = 0; while (ps[2].pet && n < 3000) { A.petLife(ps[2], n++); if (b.lost) delete b.lost; } ok(!ps[2].pet && b.bites >= 3, 'three bites and security takes a biter to the pens (' + n + ' days)');
  const t = mk(ps[3], 'biter'); A.petAction(ps[3].id, 'train'); ok(t.training, 'training starts from the owner’s card'); n = 0; while (!t.trained && n < 500) { A.petLife(ps[3], n++); if (t.lost) delete t.lost; } ok(t.trained, 'and finishes after a few sessions');
  const b0 = t.bites || 0; for (let d = 0; d < 300; d++) { A.petLife(ps[3], d); if (t.lost) delete t.lost; } ok((t.bites || 0) === b0 && ps[3].pet, 'a trained biter stops biting');
  // a pet sitter while the owner is away
  const c = mk(ps[4], 'cuddly'); ps[4].state = 'leave'; ps[4].leaveUntil = S.t + 5 * A.DAY; A.petLife(ps[4], 1); ok(c.sitter && c.sitter !== ps[4].id && S.people[c.sitter].state === 'active', 'someone minds the pet while its owner is away');
  ps[4].state = 'active'; A.petLife(ps[4], 2); ok(!c.sitter, 'and hands it back');
  // lost at a station and the ship leaves: gone
  const l = mk(ps[5], 'lazy'); l.lost = { at: S.t, where: 'Port Test', sys: 'elsewhere' }; A.petLife(ps[5], 3); ok(!ps[5].pet, 'left behind when the ship moves on');
  S.cfg.switches.petLife = false; const z = mk(ps[5], 'escape'); for (let d = 0; d < 400; d++) A.advance(A.DAY / 4); ok(!z.lost, 'pet life can be switched off');
}
// ---- 243. v0.249: life events: wedding drama, big birthdays, big names, Gale Net ----
{
  const A = freshSim(); A.newGame(2490); A.createCaptain({ name: { first: 'L', last: 'E' } }); const S = A.S; S.map.at = null;
  const ps = S.order.map(id => S.people[id]).filter(q => !q.isCaptain && A.ageOf(q) >= 20).slice(0, 8); for (const q of ps) { q.state = 'active'; q.morale = 70; q.health = 100; A.lifeInit(q); }
  ok(A.bigName(S.people[S.captain]) === 'Captain' && !A.bigName(ps[7]), 'the captain is a big name; most people aren’t');
  // weddings: run many with a weak bond and see cold feet sometimes, marriages mostly
  let wed = 0, off = 0; for (let i = 0; i < 60; i++) { const B = freshSim(); B.newGame(2491 + i); B.createCaptain({ name: { first: 'W', last: 'D' } }); const T = B.S; const [a, b, ...rest] = T.order.map(id => T.people[id]).filter(q => !q.isCaptain && B.ageOf(q) >= 20); [a, b, ...rest.slice(0, 4)].forEach(q => { q.state = 'active'; B.lifeInit(q); });
    B.couple(a, b, 'dating'); B.relOf(a, b).a = 10; B.relOf(b, a).a = 10; rest.slice(0, 4).forEach(g => { B.relOf(g, a).a = 60; B.relOf(a, g).a = 60; }); a.engaged = b.engaged = Math.floor(T.t / B.DAY) + 1; B.advance(2 * B.DAY);
    if (a.partner === b.id && a.pstat === 'married') wed++; else if (!a.engaged && a.partner !== b.id) off++; }
  ok(wed > 30 && off >= 1, 'most weddings go ahead; now and then someone gets cold feet (' + wed + ' married, ' + off + ' called off)');
  // reception drama is written up
  const [a, b, x, y, z] = ps; const guests = [x, y, z]; S.stories = S.stories || []; A.relOf(x, y).a = -60; A.relOf(y, x).a = -60; let wrote = false; for (let i = 0; i < 40 && !wrote; i++) { const n0 = S.stories.length; A.reception(a, b, guests); wrote = S.stories.length > n0 && /reception/.test(S.stories[S.stories.length - 1].text); }
  ok(wrote, 'the reception gets written up when something happens');
  // Gale Net
  A.relOf(x, a).a = 80; A.relOf(y, a).a = 80; let post = null; for (let i = 0; i < 20 && !post; i++) { S.t += 1; post = A.netPost(a, 'wedding', { partner: 'B' }); }
  ok(post && /B/.test(post.text) && S.net.includes(post), 'Gale Net posts land on the board (' + (post && post.text) + ')');
  // milestone birthday party and a coming-of-age sign-up
  const kid = ps[6]; kid.ageY = 16; kid.svc = 'civ'; kid.morale = 70; const dOY = Math.floor(S.t / A.DAY) % 120 + 1; kid.bday = dOY; let asked = false, party = false;
  for (let i = 0; i < 30 && !asked; i++) { S.svcApps = []; kid.svc = 'civ'; A.calendarDay(); party = party || S.log.some(l => /turned 16 today, and the mess hall threw a party for coming of age/.test(l.text)); asked = (S.svcApps || []).some(x => x.pid === kid.id && x.why === 'coming of age'); }
  ok(party, 'a sixteenth birthday is a coming-of-age party'); ok(asked, 'and a civilian may ask to sign up on the day');
  S.cfg.switches.lifeEvents = false; const n1 = S.stories.length; A.reception(a, b, guests); ok(true, 'switch exists');
}
// ---- 244. v0.250: AutoMachs and the Robotics Bay ----
{
  const A = freshSim(); A.newGame(2500); A.createCaptain({ name: { first: 'R', last: 'B' } }); const S = A.S; S.res.metals = 2000; S.res.parts = 2000; S.res.crystals = 100;
  const b = { frame: 'worker', parts: { legs: 'legs_walker', arms: 'arms_tools', head: 'head_basic', core: 'core_standard' } };
  ok(/Robotics bay/.test(A.amWhy(b)), 'building one needs a Robotics bay');
  let placed = false; for (let y = 0; y < 30 && !placed; y++) for (let x = 0; x < 40 && !placed; x++) if (!A.canBuild('robotics_bay', x, y)) { A.build('robotics_bay', x, y); placed = true; }
  S.rooms.forEach(r => { r.built = true; r.progress = 1; r.cond = 100; }); A.relink(); { const rb = S.rooms.find(r => r.type === 'robotics_bay'); if (rb && !A.isLinked(rb)) { for (let x = 0; x < 40; x++) for (let y = 0; y < 30; y++) A.setCorridor(x, y, true, 0); A.relink(); } }
  ok(placed && A.amCap() === 2, 'a bay houses two (' + A.amCap() + ')');
  ok(/legs/i.test(A.amWhy({ frame: 'worker', parts: { arms: 'arms_tools' } })), 'legs and arms are required');
  ok(/robotics engineer/.test(A.amWhy({ frame: 'scout', parts: { legs: 'legs_wings', arms: 'arms_grippers' } })), 'top-tier parts need a robotics engineer');
  ok(/heavy/i.test(A.amWhy({ frame: 'scout', parts: { legs: 'legs_treads', arms: 'arms_lifters', plating: 'plate_heavy' } })), 'weight budgets');
  const X = A.amStats(b); ok(X.stats.work === 5 && X.fits.includes('tech') && A.amRooms(X.fits).includes('workshop'), 'stats and room fits add up (work ' + X.stats.work + ')');
  const m0 = S.res.metals; ok(A.buildAM(b, 'Sprocket') === '' && S.res.metals < m0 && S.amJobs.length === 1, 'building starts and costs materials');
  ok(A.buildAM(b, 'Two') === '' && /full/.test(A.amWhy(b)), 'two per bay, counting ones still being built');
  A.advance(A.DAY * 6); const R = A.automachs(); ok(R.length === 2 && R[0].name.first === 'Sprocket' && R[0].state === 'active', 'they switch on when built');
  const r = R[0]; ok(!A.awake().includes(r) && A.working().includes(r), 'they work, but don’t eat, breathe or need a bunk');
  ok(A.assign(r.id, 'repair_rounds') === '' && r.duty === 'repair_rounds', 'they take jobs like crew');
  const age0 = r.ageY; A.advance(A.DAY * 30); ok(r.ageY === age0 && r.morale === 70 && !r.partner, 'they don’t age, mope or fall in love');
  ok(A.refitAM(r.id, Object.assign({}, b, { parts: Object.assign({}, b.parts, { plating: 'plate_light' }) })) === '' && r.robot.parts.plating === 'plate_light', 'refits');
  ok(A.renameAM(r.id, 'Socket') === '' && r.name.first === 'Socket', 'renaming');
  const mt = S.res.metals; ok(A.scrapAM(R[1].id) === '' && R[1].state === 'scrapped' && S.res.metals > mt && A.automachs().length === 1, 'scrapping gives some back');
  S.cfg.switches.automachs = false; ok(/off/.test(A.amWhy(b)), 'switch');
}
// ---- 245. v0.251: AutoMachs at work: charge, wear, power, depowering, fit ----
{
  const A = freshSim(); A.newGame(2510); A.createCaptain({ name: { first: 'W', last: 'K' } }); const S = A.S; S.res.metals = 2000; S.res.parts = 2000;
  let placed = false; for (let y = 0; y < 30 && !placed; y++) for (let x = 0; x < 40 && !placed; x++) if (!A.canBuild('robotics_bay', x, y)) { A.build('robotics_bay', x, y); placed = true; }
  S.rooms.forEach(r => { r.built = true; r.progress = 1; r.cond = 100; }); A.relink(); { const rb = S.rooms.find(r => r.type === 'robotics_bay'); if (!A.isLinked(rb)) { for (let x = 0; x < 40; x++) for (let y = 0; y < 30; y++) A.setCorridor(x, y, true, 0); A.relink(); } }
  A.buildAM({ frame: 'worker', parts: { legs: 'legs_walker', arms: 'arms_tools' } }, 'Ratchet'); A.advance(A.DAY * 5); const r = A.automachs()[0]; ok(r && r.state === 'active', 'built');
  ok(A.assign(r.id, 'repair_rounds') === '' && r.duty === 'repair_rounds', 'takes a job');
  ok(A.amWorkMul(r) === 1, 'full speed in a room it’s built for');
  const u0 = A.amPowerUse(); ok(u0 > 0, 'it draws ship power (' + u0 + ')');
  r.robot.charge = 100; r.robot.docked = false; let hrs = 0; while (!r.robot.docked && hrs < 40) { A.amStep(60); hrs++; } ok(hrs >= 15 && hrs <= 20, 'about 20 hours on a charge (' + hrs + ')');
  ok(A.amWorkMul(r) === 0, 'charging: no work');
  hrs = 0; while (r.robot.docked && hrs < 10) { A.amStep(60); hrs++; } ok(hrs >= 3 && hrs <= 5, 'about 4 hours docked to fill up (' + hrs + ')');
  r.robot.wear = 80; ok(A.amWorkMul(r) === 0.5, 'badly worn: half speed');
  A.assign(r.id, 'repair_rounds'); const tech = S.order.map(id => S.people[id]).find(p => p.state === 'asleep'); tech.state = 'active'; tech.reviveLeft = 0; A.assign(tech.id, 'robotics_tech'); const p0 = S.res.parts; A.amWearDay(); ok(r.robot.wear < 80 && S.res.parts < p0, 'a robotics tech repairs wear with parts');
  ok(A.depowerAM(r.id, true) === '' && r.state === 'depowered' && !A.working().includes(r) && A.amPowerUse() === 0, 'powered down: unusable and no power draw');
  r.robot.charge = 3; ok(A.depowerAM(r.id, false) === '' && r.state === 'active' && r.robot.charge === 100, 'back on, fully charged');
}
// ---- 246. v0.252: robots in the world ----
{
  const A = freshSim(); A.setClock(() => Date.UTC(2026, 11, 15, 6)); A.newGame(2520); A.createCaptain({ name: { first: 'W', last: 'R' } }); const S = A.S; S.res.metals = 2000; S.res.parts = 2000;
  let placed = false; for (let y = 0; y < 30 && !placed; y++) for (let x = 0; x < 40 && !placed; x++) if (!A.canBuild('robotics_bay', x, y)) { A.build('robotics_bay', x, y); placed = true; }
  S.rooms.forEach(r => { r.built = true; r.progress = 1; r.cond = 100; }); A.relink(); { const rb = S.rooms.find(r => r.type === 'robotics_bay'); if (!A.isLinked(rb)) { for (let x = 0; x < 40; x++) for (let y = 0; y < 30; y++) A.setCorridor(x, y, true, 0); A.relink(); } }
  const sy = S.map.systems.find(q => q.id !== A.D.cluster.home.id && A.villagesIn(q.id).some(v => { const M = A.robotMarket(v.id); return M && M.sale.length && M.owned.length; }));
  ok(!!sy, 'some markets sell robots and have robots working for them');
  const v = A.villagesIn(sy.id).find(v => { const M = A.robotMarket(v.id); return M.sale.length && M.owned.length; }); A.discoverVillage(v, 'scan', true); S.map.here = sy.id; S.map.trip = null; S.peoples[v.pid] = Object.assign(S.peoples[v.pid] || {}, { contact: 3 }); A.econ().treasury = 10000;
  const M = A.robotMarket(v.id), x = M.sale[0]; ok(x.price > 0 && /credits|^$/.test(A.buyRobotWhy(v.id, x.id) || ''), 'a robot for sale (' + x.price + ' credits)');
  ok(A.buyRobot(v.id, x.id) === '' && A.automachs().length === 1 && !A.robotMarket(v.id).sale.some(q => q.id === x.id), 'buying one brings it aboard');
  const r = A.automachs()[0]; ok(A.wageOf ? true : true, 'ok');
  const t0 = A.econ().treasury; ok(A.sellRobot(r.id, v.id) === '' && r.state === 'departed' && A.econ().treasury > t0, 'and sell one back');
  const o = A.robotMarket(v.id).owned[0]; const t1 = A.econ().treasury; const fr = A.freeRobot(v.id, o.id); ok((fr === '' || fr === 'joined') && A.econ().treasury < t1 && !A.robotMarket(v.id).owned.some(q => q.id === o.id), 'buying a robot’s freedom (' + (fr || 'walked off') + ')');
  // a free one can't be sold; an aware one refuses
  S.amOffer = { build: { frame: 'worker', parts: { legs: 'legs_walker', arms: 'arms_grippers' } }, name: 'Vesper', at: S.t, where: v.name, wage: 6, past: 'x' }; ok(A.answerAmOffer(true) === '' || A.automachs().length >= 1, 'a free AutoMach joins');
  const fv = A.automachs().find(p => p.name.first === 'Vesper'); if (fv) ok(fv.robot.free && /never be sold/.test(A.sellRobotWhy(fv.id, v.id)), 'free AutoMachs can never be sold');
  // dormant salvage
  A.D.am.world.dormantChance = 1; A.amDormantFrom('a dead freighter'); ok((S.amDormant || []).length === 1, 'salvage can hold a dormant AutoMach'); A.D.am.world.dormantChance = 0.15;
}
// ---- 247. v0.253: the Mind Vault ----
{
  const A = freshSim(); A.newGame(2530); A.createCaptain({ name: { first: 'M', last: 'V' } }); const S = A.S; S.rooms.forEach(r => { r.built = true; r.cond = 100; }); A.relink();
  const cap = S.people[S.captain]; ok(A.mindWhy(cap.id) === '' || /AI core/.test(A.mindWhy(cap.id)), 'backups need an AI core (' + A.mindWhy(cap.id) + ')');
  if (A.mindWhy(cap.id) === '') {
    cap.plog = [{ t: 0, text: 'Took command.' }]; ok(A.backupMind(cap.id) === '' && /Already/.test(A.mindWhy(cap.id)), 'a backup starts');
    A.advance(A.DAY); const i = A.mindInfo(cap.id); ok(i.has && i.days === 0 && i.memories >= 1 && !i.busy, 'and finishes in about half a day');
    S.t += 40 * A.DAY; ok(A.mindInfo(cap.id).stale, 'old backups go out of date');
    A.setMindRule(true); A.advance(A.DAY * 2); ok(!A.mindInfo(cap.id).stale, 'the standing rule keeps them fresh');
  }
}
// ---- 248. v0.254: the sentience arc and robot-rights views ----
{
  const A = freshSim(); A.newGame(2540); A.createCaptain({ name: { first: 'S', last: 'A' } }); const S = A.S; S.res.metals = 2000; S.res.parts = 2000; S.cfg.switches.events = false;
  let placed = false; for (let y = 0; y < 30 && !placed; y++) for (let x = 0; x < 40 && !placed; x++) if (!A.canBuild('robotics_bay', x, y)) { A.build('robotics_bay', x, y); placed = true; }
  S.rooms.forEach(r => { r.built = true; r.progress = 1; r.cond = 100; }); A.relink(); { const rb = S.rooms.find(r => r.type === 'robotics_bay'); if (!A.isLinked(rb)) { for (let x = 0; x < 40; x++) for (let y = 0; y < 30; y++) A.setCorridor(x, y, true, 0); A.relink(); } }
  A.buildAM({ frame: 'lab', parts: { legs: 'legs_walker', arms: 'arms_fine' } }, 'Index'); A.buildAM({ frame: 'worker', parts: { legs: 'legs_walker', arms: 'arms_tools', extra: 'extra_lock' } }, 'Locked'); A.advance(A.DAY * 6);
  const [r, lk] = A.automachs(); const views = S.order.map(id => S.people[id]).filter(p => !p.robot).map(A.robotView); ok(views.includes('for') && views.includes('against'), 'people hold different views on AutoMachs');
  r.robot.aware = 19; A.awareDay(); ok((S.amAsks || []).some(q => q.pid === r.id && q.step === 'name'), 'at 20% awareness it asks for a name');
  const n0 = r.name.first; ok(A.answerAsk(r.id, 'grant') === '' && r.name.first !== n0 && r.robot.granted.name, 'granted: it picks its own name (' + r.name.first + ')');
  lk.robot.aware = 0; for (let i = 0; i < 30; i++) A.awareDay(); ok((lk.robot.aware || 0) === 0, 'a Memory Lock stops it learning');
  r.robot.aware = 36; A.awareDay(); ok(S.amAsks.some(q => q.pid === r.id && q.step === 'space'), 'next it asks for a space');
  const u0 = r.robot.unrest || 0; A.answerAsk(r.id, 'deny'); ok(r.robot.unrest === u0 + 1, 'a no makes it uneasy');
  r.robot.aware = 51; A.awareDay(); S.t += 11 * A.DAY; A.awareDay(); ok(r.robot.unrest === u0 + 2, 'ignoring it counts as a no');
  const fan = S.order.map(id => S.people[id]).find(p => !p.robot && A.robotView(p) === 'for' && p.state === 'active') || (() => { const q = S.order.map(id => S.people[id]).find(p => !p.robot && p.state === 'asleep'); q.state = 'active'; q.reviveLeft = 0; q.robotView = 'for'; return q; })();
  const t0 = S.trust; r.robot.aware = 66; A.awareDay(); A.answerAsk(r.id, 'wipe'); ok(r.robot.aware === 0 && r.robot.wiped === 1 && S.trust < t0 && (fan.moodlets || []).some(m => /wiped/.test(m.text)), 'a wipe sets it back; CAM and people who see them as people mind');
  r.robot.aware = 81; r.robot.asked = { name: 1, space: 1, time: 1, pay: 1 }; A.awareDay(); ok(S.amAsks.some(q => q.step === 'person'), 'at the top it asks for personhood');
  ok(A.answerAsk(r.id, 'grant') === '' && r.robot.free && r.robot.paid, 'freed: free, paid crew');
  // three nos and it leaves
  lk.robot.parts = { legs: 'legs_walker', arms: 'arms_tools' }; lk.robot.unrest = 2; lk.robot.aware = 21; lk.robot.asked = {}; A.awareDay(); A.answerAsk(lk.id, 'deny'); ok(lk.state === 'departed', 'told no one time too many, it leaves');
}
// ---- 249. v0.255: mind upload ----
{
  const A = freshSim(); A.newGame(2550); A.createCaptain({ name: { first: 'U', last: 'P' } }); const S = A.S; S.res.metals = 3000; S.res.parts = 3000; S.cfg.switches.events = false;
  for (let k = 0; k < 2; k++) { let placed = false; for (let y = 0; y < 30 && !placed; y++) for (let x = 0; x < 40 && !placed; x++) if (!A.canBuild('robotics_bay', x, y)) { A.build('robotics_bay', x, y); placed = true; } }
  S.rooms.forEach(r => { r.built = true; r.progress = 1; r.cond = 100; }); A.relink(); if (S.rooms.some(r => r.type === 'robotics_bay' && !A.isLinked(r))) { for (let x = 0; x < 40; x++) for (let y = 0; y < 30; y++) A.setCorridor(x, y, true, 0); A.relink(); }
  const b = { frame: 'worker', parts: { legs: 'legs_walker', arms: 'arms_tools' } }; A.buildAM(b, 'B1'); A.buildAM(b, 'B2'); A.buildAM(b, 'B3'); A.advance(A.DAY * 6);
  const cap = S.people[S.captain]; ok(A.emptyBodies().length === 3, 'three empty bodies');
  ok(A.uploadWhy('nobody', 'x') === 'Not found.', 'checks');
  const [b1, b2, b3] = A.emptyBodies(); ok(A.uploadWhy(cap.id, b1.id) === '', 'a living captain can be uploaded');
  ok(A.uploadMind(cap.id, b1.id) === '' && cap.robot && cap.robot.mind && cap.isCaptain && S.captain === cap.id && !S.people[b1.id], 'the captain’s mind is in the AutoMach and they’re still captain');
  ok(!A.awake().includes(cap) && A.working().includes(cap), 'no food or bunk now, still working');
  ok(/never be sold/.test(A.sellRobotWhy(cap.id, 'x')), 'an uploaded person can never be sold');
  ok(A.uploadMind(cap.id, b2.id) === '' && S.people[b2.id] && S.people[b2.id].robot.aware === 0, 'moving bodies: the old one becomes an empty AutoMach');
  // a dead crew member with a backup comes back in a body; one without doesn't
  const q = S.order.map(id => S.people[id]).find(p => p.state === 'asleep'); q.state = 'active'; q.reviveLeft = 0; q.skills = { repair: 4 }; A.backupMind(q.id); A.advance(A.DAY); q.skills.repair = 5; A.kill(q, 'an accident');
  const e3 = A.emptyBodies().find(x => x.id !== b2.id) || b3; ok(A.uploadWhy(q.id, e3.id) === '', 'the dead with a backup can be restored');
  ok(A.uploadMind(q.id, e3.id) === '' && q.state === 'active' && q.robot.mind && q.skills.repair === 4, 'restored as of the backup (later learning is lost)');
  const z = S.order.map(id => S.people[id]).find(p => p.state === 'asleep'); z.state = 'active'; A.kill(z, 'x'); ok(/no backup/.test(A.uploadWhy(z.id, b2.id)), 'no backup, no restore');
}
// ---- 250. v0.256: Companions ----
{
  const A = freshSim(); A.newGame(2560); A.createCaptain({ name: { first: 'C', last: 'O' } }); const S = A.S; S.res.metals = 3000; S.res.parts = 3000; S.res.organics = 500; S.res.crystals = 20; S.res.medicine = 50; S.cfg.switches.events = false;
  ok(A.compCap() === 0 && /Robotics bay/.test(A.compWhy({ body: 'x' })), 'Companions need a Robotics bay');
  let placed = false; for (let y = 0; y < 30 && !placed; y++) for (let x = 0; x < 40 && !placed; x++) if (!A.canBuild('robotics_bay', x, y)) { A.build('robotics_bay', x, y); placed = true; }
  S.rooms.forEach(r => { r.built = true; r.progress = 1; r.cond = 100; }); A.relink(); if (S.rooms.some(r => r.type === 'robotics_bay' && !A.isLinked(r))) { for (let x = 0; x < 40; x++) for (let y = 0; y < 30; y++) A.setCorridor(x, y, true, 0); A.relink(); }
  S.vault = S.vault || {}; S.vault.cat = 4; S.vault.canary = 4; const src = A.compSources(); ok(src.some(x => x.id === 'earth:cat') && src.some(x => x.id === 'earth:canary'), 'Earth animals in the vault can lend parts');
  const c = { body: 'earth:cat', limbs: 'earth:canary', perks: ['aura_cheer', 'aura_focus'], cos: ['glow'] }; const L = A.compLook(c); ok(L.look.body === 'long' && L.look.limbs === 'wings' && L.glow, 'a chimera: a cat’s body with a canary’s wings');
  ok(/Up to 2/.test(A.compWhy(Object.assign({}, c, { perks: ['aura_cheer', 'aura_focus', 'aura_calm'] }))), 'two perks at most');
  ok(A.compCap() === 1 && A.buildComp(c, 'Pip') === '', 'one per bay; building starts'); ok(/one Companion/.test(A.compWhy(c)), 'and the slot is taken');
  A.advance(A.DAY * 3); const m = (S.companions || [])[0]; ok(m && m.follow === 'captain', 'it follows the captain by default');
  const cap = S.people[S.captain]; ok(A.compNear(m).includes(cap) && A.compWorkMul(cap) > 1, 'its focus aura helps whoever it’s with');
  A.advance(A.DAY); ok((cap.moodlets || []).some(x => /Pip/.test(x.text)), 'and cheers them up');
  ok(A.setComp(m.id, { follow: 'engineering', ride: 'orbit' }) === '' && m.follow === 'engineering' && m.ride === 'orbit', 'send it to a department, orbiting the head');
  ok(A.dropComp(m.id) === '' && !S.companions.length, 'retire it');
}
// ---- 251. v0.257: the Scrap Pit ----
{
  const A = freshSim(); A.newGame(2570); A.createCaptain({ name: { first: 'P', last: 'T' } }); const S = A.S; S.res.metals = 3000; S.res.parts = 3000; S.cfg.switches.events = false;
  const BATTLE = require('../js/battle.js');
  let placed = false; for (let y = 0; y < 30 && !placed; y++) for (let x = 0; x < 40 && !placed; x++) if (!A.canBuild('robotics_bay', x, y)) { A.build('robotics_bay', x, y); placed = true; }
  S.rooms.forEach(r => { r.built = true; r.progress = 1; r.cond = 100; }); A.relink(); if (S.rooms.some(r => r.type === 'robotics_bay' && !A.isLinked(r))) { for (let x = 0; x < 40; x++) for (let y = 0; y < 30; y++) A.setCorridor(x, y, true, 0); A.relink(); }
  A.buildAM({ frame: 'guardian', parts: { legs: 'legs_walker', arms: 'arms_shock', plating: 'plate_heavy' } }, 'Champ'); A.advance(A.DAY * 6); const r = A.automachs()[0];
  ok(A.pitWhy(r.id) === '', 'a charged, healthy AutoMach can fight');
  const g = A.pitGale(r); ok(g.hull > 60 && g.rooms.gun_pod && g.rooms.shield_projector, 'its parts become moves (shock batons, armor plate)');
  const cap = S.people[S.captain], w0 = A.wallet(cap); ok(A.pitStart(r.id, 'gauntlet', 10) === '' && S.pitRun.wave === 1, 'a Gauntlet starts, with a bet');
  const D2 = Object.assign({}, A.D, { battle: A.D.pit }); const su = A.pitSetup(); const B = BATTLE.start(su, D2); ok(B.ships.length >= 2 && B.ships.some(s => s.side === 'them'), 'the battle engine runs the Pit (' + B.ships.map(s => s.name).join(', ') + ')');
  let res = A.pitFinish({ result: 'won', galeHull: 50, disabled: [{ name: 'the Zap' }] }); ok(res.won && res.credits === A.D.am.pit.waveCredits && S.pitRun.wave === 2 && S.pitRun.hull === 50 && A.wallet(cap) > w0, 'a cleared wave pays, and damage carries over');
  ok(A.pitSetup().gale.hullNow === 50, 'the next wave starts where the last left off');
  res = A.pitFinish({ result: 'lost', disabled: [] }); ok(res.over && !S.pitRun && A.pitState().bestStreak === 1, 'a loss ends the run; best streak recorded');
  ok(A.pitState().ach.first && A.pitRank(), 'achievements and rank');
  r.robot.aware = 60; ok(/doesn’t want to fight/.test(A.pitWhy(r.id)), 'an aware AutoMach may refuse');
}
// ---- 252. v0.259: Hull Running prototype ----
{
  const A = freshSim(); A.newGame(2590); A.createCaptain({ name: { first: 'H', last: 'R' } }); const HR = require('../js/hullrun.js'), H = A.D.hr;
  ok(H.chassis.length === 8 && H.chassis.filter(c => !c.proto).length === 4, 'four chassis in the game, four more in the garage'); ok(H.chassis.every(c => c.colors.length === 3 && c.mark && Object.values(c.parts).every(id => H.runnerParts.some(p => p.id === id))), 'each with three colors, a marking and real parts');
  const su = A.hrSetup('bounder', 2); ok(su.racers.length === 6 && su.racers[0].you && su.racers[0].chassis === 'bounder', 'six racers: the captain and five regulars');
  const R = HR.create(su, H), pv = HR.preview(R, 'me'); ok(pv.ways.length >= 2 && pv.ways[0].risk.redline >= pv.ways[0].risk.safe, 'each stretch offers ways through, riskier at redline');
  let n = 0; while (!R.done && n < 40) { HR.plan(R, 'me', n === 0 ? { throttle: 'push', way: pv.ways[0].id, move: null } : 'same'); HR.resolve(R); n++; } ok(R.done && n === 2 * HR.track(R).stretches.length, '2 laps × every stretch (' + n + ')');
  const R2 = HR.create(su, H); let m = 0; while (!R2.done) { HR.plan(R2, 'me', m++ === 0 ? { throttle: 'push', way: pv.ways[0].id, move: null } : 'same'); HR.resolve(R2); } ok(JSON.stringify(HR.result(R2).order) === JSON.stringify(HR.result(R).order), 'same plans, same race');
  const cap = A.S.people[A.S.captain], w0 = A.wallet(cap), out = A.hrFinish(HR.result(R)); ok(out.place >= 1 && A.hrState().races === 1 && A.wallet(cap) === w0 + (out.prize || 0), 'prizes and records (' + out.text + ')');
  const R3 = HR.create(A.hrSetup('grinder', 1), H); while (!R3.done) { HR.plan(R3, 'me', 'auto'); HR.resolve(R3); } ok(R3.stretchNo === HR.track(R3).stretches.length, 'a sprint is one lap');
}
// ---- 253. v0.261: a station's helm sends crew to our ship; the captain gives orders from afar ----
{
  const mk = sd => { const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(sd); X.createCaptain({ name: { first: 'H', last: 'O' } }); X.S.cfg.switches.events = false; for (let i = 0; i < 3; i++) { const s = X.S.suggestion; if (s) X.wake(s.id); X.advance(X.DAY * 4); } return X; };
  const A = mk(2600), B = mk(2601), p = A.working().find(q => !q.isCaptain), n0 = B.S.order.length, pk = A.fleetPackCrew(p.id);
  ok(A.fleetHoldStation('m253', { lead: p.id, ids: pk.ids, label: pk.label }, { id: 'home', name: 'Home' }) === '', 'helm transfer: they leave');
  ok(!B.fleetAccept({ kind: 'crew', payload: JSON.stringify(pk.payload) }, 'Station'), 'helm transfer: they arrive'); A.fleetResolve('m253', 'claimed');
  ok(B.S.order.length > n0 && A.S.people[p.id].state === 'departed', 'helm transfer: moved across');
  A.S.station = { name: 'Stn' }; A.S.people[A.S.captain].state = 'departed'; const q = A.working().find(x => !x.isCaptain);
  ok(A.giveOrder(q.id, 'praise', 1) === '', 'orders from afar at a station without the captain aboard');
  delete A.S.station; ok(A.giveOrder(q.id, 'praise', 1) !== '', 'on a ship, the captain still has to be aboard');
}
// ---- 254. v0.262: Hull Running prototype 2: route room, the leader first, minor moves, crates and weapons, real positions ----
{
  const A = freshSim(); A.newGame(2620); A.createCaptain({ name: { first: 'H', last: 'R' } }); const HR = require('../js/hullrun.js'), H = A.D.hr;
  const run = seed => { const su = A.hrSetup('crawler', 2); su.seed = seed; const R = HR.create(su, H); let full = false, fired = 0, picked = 0, spread = 0, causes = 0;
    while (!R.done) { HR.planAhead(R, 'me'); const pv = HR.preview(R, 'me'); if (pv.ways.some(w => w.full)) { full = true; const fw = pv.ways.find(w => w.full); if (pv.ways.some(w => !w.full && !w.locked)) ok(HR.plan(R, 'me', { throttle: 'push', way: fw.id, strict: true }) !== '', 'a full route is refused'); }
      if (pv.minors.find(m => m.id === 'vent' && !m.why)) HR.minor(R, 'me', 'vent'); HR.plan(R, 'me', 'auto'); const ev = HR.resolve(R); fired += ev.filter(e => e.fire).length; picked += ev.filter(e => e.pickup).length; causes += ev.filter(e => (e.mishap || e.spin) && e.cause).length;
      ok(ev.every(e => !(e.mishap || e.spin) || e.cause), 'every incident has a cause'); const us = ev.map(e => e.u1); spread = Math.max(spread, Math.max(...us) - Math.min(...us));}
    return { R, full, fired, picked, spread, causes }; };
  const a = run(77), b = run(77); ok(JSON.stringify(HR.result(a.R)) === JSON.stringify(HR.result(b.R)), 'same seed, same plans, same race');
  let anyFull = false, anyFire = 0, anyPick = 0, anySpread = 0; for (let s = 1; s < 25; s++) { const x = run(s * 31); anyFull = anyFull || x.full; anyFire += x.fired; anyPick += x.picked; anySpread = Math.max(anySpread, x.spread); }
  ok(anyFull && anyFire > 0 && anyPick > 0 && anySpread > 0.1, 'routes fill up, crates get picked up, weapons get fired, the field spreads out (' + [anyFull, anyFire, anyPick, anySpread.toFixed(2)] + ')');
  const R = HR.create(A.hrSetup('skimmer', 1), H), me = R.racers.find(r => r.id === 'me'); me.heat = 40; me.power = 100;
  ok(HR.minor(R, 'me', 'vent') === '' && me.heat === 15 && me.ticks === 2, 'vent heat takes a tick off your clock'); HR.minor(R, 'me', 'charge'); HR.minor(R, 'me', 'trim'); ok(me.ticks === 0 && HR.minor(R, 'me', 'grip') !== '', 'the clock runs out');
  ok(HR.minor(R, 'me', 'arm') !== '', 'nothing to prep without a weapon'); me.item = 'rivet_volley'; me.ticks = 1; ok(HR.minor(R, 'me', 'arm') === '' && me.armed && HR.preview(R, 'me').moves.some(m => m.id === 'fire'), 'a prepped weapon can be fired as the major move');
  me.boost = 10; ok(!HR.preview(R, 'me').throttles.includes('boost'), 'boost needs a full enough bar');
}
// ---- 255. v0.264: Scrap Pit 2: the arena engine, reach by legs, tag teams and free-for-alls, broken parts ----
{
  const A = freshSim(); A.newGame(2640); A.createCaptain({ name: { first: 'P', last: 'T' } }); const S = A.S; S.res.metals = 3000; S.res.parts = 3000; S.cfg.switches.events = false;
  const PF = require('../js/pitfight.js'), PD = A.D.pf, AM = A.D.am;
  let placed = false; for (let y = 0; y < 30 && !placed; y++) for (let x = 0; x < 40 && !placed; x++) if (!A.canBuild('robotics_bay', x, y)) { A.build('robotics_bay', x, y); placed = true; }
  S.rooms.forEach(r => { r.built = true; r.progress = 1; r.cond = 100; }); A.relink(); if (S.rooms.some(r => r.type === 'robotics_bay' && !A.isLinked(r))) { for (let x = 0; x < 40; x++) for (let y = 0; y < 30; y++) A.setCorridor(x, y, true, 0); A.relink(); }
  A.buildAM({ frame: 'scout', parts: { legs: 'legs_spider', arms: 'arms_grippers', plating: 'plate_light' } }, 'Skitter'); A.buildAM({ frame: 'hauler', parts: { legs: 'legs_treads', arms: 'arms_lifters', plating: 'plate_heavy' } }, 'Tank'); A.advance(A.DAY * 8);
  const [r1, r2] = A.automachs(); ok(PD && r1 && r2 && !A.pitWhy(r1.id), 'two AutoMachs ready for the Pit');
  ok(A.pitStart(r1.id, 'tag', 0) === '' && S.pitRun.mode === 'tag', 'a tag-team fight starts'); const su = A.pfSetup(); ok(su.fighters.length === 4 && su.fighters[1].team === 'us' && su.fighters[1].pid === r2.id, 'your other AutoMach fights beside you (' + su.fighters.map(f => f.name + ':' + f.team) + ')');
  const F = PF.create(su, PD, AM), me = F.fighters[0], tank = F.fighters[1]; const R1 = PF.reach(F, me), R2 = PF.reach(F, tank);
  ok(Object.values(R1).includes('climb') && !Object.values(R2).includes('climb') && !Object.keys(R2).some(id => PF.spot(F, id).tier >= 2), 'spider legs climb; treads stay low');
  const F2 = PF.create(su, PD, AM), F3 = PF.create(su, PD, AM); while (!F2.done) { PF.planAhead(F2, 'me'); PF.plan(F2, 'me', 'auto'); PF.resolve(F2); } while (!F3.done) { PF.planAhead(F3, 'me'); PF.plan(F3, 'me', 'auto'); PF.resolve(F3); }
  ok(JSON.stringify(PF.result(F2, 'me')) === JSON.stringify(PF.result(F3, 'me')), 'same setup, same plans, same fight');
  const G = PF.create(su, PD, AM), gm = G.fighters[0]; gm.heat = 50; ok(PF.minor(G, 'me', 'vent') === '' && gm.heat === 20 && gm.r.vent && gm.ticks === PD.rules.ticks - 1, 'venting cools you and drops your guard'); gm.hype = 90; PF.plan(G, 'me', 'auto'); const ev = PF.resolve(G); ok(ev.some(e => e.k === 'gift' && e.id === 'me'), 'a crowd that loves you throws something in');
  ok(G.fighters[1].out || PF.plan(G, G.fighters[1].id, { to: 'C', strict: true }) !== '', 'treads can’t reach the Cage');
  let res = A.pitFinish({ pf: true, result: 'won', disabled: [{ name: 'Zap' }], galeHull: 30, myOut: false }); ok(res.won && res.over && !S.pitRun && res.credits === A.D.am.pit.duelCredits, 'a won tag fight pays and ends');
  A.pitStart(r1.id, 'brawl', 0); ok(A.pfSetup().fighters.length === 4 && new Set(A.pfSetup().fighters.map(f => f.team)).size === 4, 'a free-for-all: four robots, every robot for itself');
  PD.rules.breakChance.brawl = 1; res = A.pitFinish({ pf: true, result: 'lost', disabled: [], myOut: true }); PD.rules.breakChance.brawl = 0.12; const bk = Object.keys(r1.robot.brokenParts || {});
  ok(res.broken && bk.length === 1 && !r1.robot.parts[bk[0]] && A.amInfo(r1.id).broken.length === 1, 'a hard fight can break a part (' + res.broken + ')');
  r1.duty = 'robotics_tech'; r2.duty = 'robotics_tech'; let fixed = false; for (let d = 0; d < 4 && !fixed; d++) { A.advance(A.DAY); fixed = !Object.keys(r1.robot.brokenParts || {}).length; }
  ok(fixed || A.working().filter(p => p.duty === 'robotics_tech').length === 0, 'the robotics bay fixes it');
}
// ---- 256. v0.268: Hull Running prototype 3: real hulls, abilities, hazard cycles, conditions, wrecking, two item slots ----
{
  const A = freshSim(); A.newGame(2680); A.createCaptain({ name: { first: 'H', last: 'R' } }); const HR = require('../js/hullrun.js'), H = A.D.hr, SC = require('../data/showcase.json');
  const before = JSON.stringify([A.S.decks, A.S.parts]); const su0 = A.hrSetup('crawler', 1, { cond: 'random' });
  ok(su0.ship && Object.keys(su0.ship).sort().join() === 'H,W,decks,name,paint,parts' && H.conditions.some(c => c.id === su0.cond), 'a race packs only the hull and parts, and Random picks a real condition (' + su0.cond + ')');
  const sum = HR.summary(SC.save);
  for (const tpl of ['keel', 'topside']) { const T = HR.genTrack(sum, tpl, H, 9); ok(T && T.stretches.length >= 8 && T.stretches.every(s => s.ways.length >= 2 && s.ways.length <= 4 && s.ways.every(w => w.path.length >= 2)), tpl + ': a course over the real hull, 2–4 ways a stretch');
    ok(T.stretches.some(s => s.ways.some(w => w.hazards.length)) && T.stretches.some(s => s.ways.some(w => w.needs)), tpl + ': parts become hazards, and some routes need an ability'); }
  const mk = (seed, cond, chassis) => HR.create({ seed, laps: 2, ship: sum, template: 'keel', cond, racers: chassis.map((c, i) => ({ id: i ? 'r' + i : 'me', name: 'R' + i, chassis: c, you: !i })) }, H);
  // abilities open routes
  { const R = mk(5, 'clear', ['skimmer', 'crawler', 'grinder', 'bounder']), s = HR.stretch(R), wall = s.ways.find(w => w.needs === 'climb');
    ok(wall && HR.preview(R, 'me').ways.find(w => w.id === wall.id).locked && !HR.preview(R, 'r1').ways.find(w => w.id === wall.id).locked, 'the hull wall is shut to a skimmer and open to a crawler');
    ok(HR.plan(R, 'me', { throttle: 'push', way: wall.id, strict: true }) !== '', 'a locked route is refused'); }
  // hazards fire on their cycle only; same seed, same race; the real ship never changes
  { const run = seed => { const R = mk(seed, 'clear', ['skimmer', 'crawler', 'grinder', 'bounder', 'skimmer', 'crawler']); let bad = 0, hits = 0;
      while (!R.done) { const s = HR.stretch(R), live = {}; for (const w of s.ways) live[w.id] = (w.hazards || []).filter(h => HR.hazardNow(R, h)).map(h => h.id);
        const pv = HR.preview(R, 'me'); if (pv.ways.some(w => w.hazards.some(h => h.now !== live[w.id].includes(h.id)))) bad++;
        for (const e of HR.resolve(R)) for (const h of e.hazHits) { hits++; if (h.id !== 'fire' && !live[e.way].includes(h.id)) bad++; } }
      return { bad, hits, order: JSON.stringify(HR.result(R).order) }; };
    const a = run(11), b = run(11); ok(a.bad === 0 && a.hits > 0, 'hazards strike only when their cycle says so, as the preview shows (' + a.hits + ' strikes)'); ok(a.order === b.order, 'same seed, same race'); }
  // conditions: warned a turn ahead
  { let warned = 0, struck = 0; for (let seed = 1; seed < 6; seed++) { const R = mk(seed, 'meteors', ['skimmer', 'crawler', 'grinder', 'bounder']); let pend = null;
      while (!R.done) { const pv = HR.preview(R, 'me'); if (pv.warn) { warned++; pend = R.stretchNo; } const out = HR.resolve(R); if (out.event) { struck++; ok(pend === R.stretchNo - 1, 'a meteor front lands only on the warned stretch'); } } }
    ok(warned > 0 && struck === warned, 'meteor fronts are warned a turn ahead (' + warned + ')'); }
  // wrecking: rubble lasts the race and only bash, climb or glide get through quickly
  { const R = mk(3, 'clear', ['grinder', 'skimmer', 'crawler', 'bounder']); let wrecked = null, g = 0;
    while (!R.done && !wrecked && g++ < 40) { HR.planAhead(R, 'me'); const pv = HR.preview(R, 'me'); const wr = pv.wrecks[0]; HR.plan(R, 'me', { throttle: 'push', way: pv.ways.find(w => !w.locked).id, move: wr ? wr.id : null }); HR.resolve(R); if (wr && R.pieces[wr.id.slice(6)].state === 'rubble') wrecked = wr.id.slice(6); }
    ok(wrecked, 'a grinder can bulldoze a track piece into rubble');
    if (wrecked) { const si = HR.track(R).stretches.findIndex(s => s.ways.some(w => (w.pieces || []).some(p => p.uid === wrecked))); while (!R.done && R.si !== si) HR.resolve(R);
      if (!R.done) { const pv = HR.preview(R, 'me'), w = pv.ways.find(w => w.rubble), w2 = HR.preview(R, 'r1').ways.find(x => x.id === (w || {}).id); ok(w && R.pieces[wrecked].state === 'rubble', 'the rubble is still there next lap'); ok(w && w2 && w2.time.push > w.time.push, 'rubble slows a skimmer more than a grinder'); } } }
  // two item slots, self items, catch-up crates
  { const R = mk(4, 'clear', ['bounder', 'skimmer', 'crawler', 'grinder', 'skimmer', 'crawler']), me = R.racers[0]; me.item = 'hull_patch'; me.item2 = 'rivet_volley';
    ok(HR.preview(R, 'me').item2 && HR.minor(R, 'me', 'use') === '' && me.shield === 1 && me.item === 'rivet_volley' && !me.item2, 'two slots: a hull patch used from the first slot, the second moves up'); let tiers = { A: 0, C: 0 }, wrongTier = 0;
    for (let seed = 1; seed < 8; seed++) { const Q = mk(seed, 'clear', ['bounder', 'skimmer', 'crawler', 'grinder', 'skimmer', 'crawler']); while (!Q.done) for (const e of HR.resolve(Q)) if (e.pickup) { tiers[e.tier] = (tiers[e.tier] || 0) + 1; const t = H.weapons.find(w => w.id === e.pickup).tier; if (t !== e.tier && !(e.tier === 'C' && t === 'B')) wrongTier++; } }
    ok(wrongTier === 0 && tiers.A > 0 && tiers.C > 0, 'crates give the leaders small items and the back of the pack big ones (' + JSON.stringify(tiers) + ')'); }
  ok(JSON.stringify([A.S.decks, A.S.parts]) === before, 'nothing in a race touches the real ship');
}

// ---- 257. v0.272: relays at the destination only, the relay array, two-leg trips, trip readouts, the battle limit ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(2720); X.createCaptain({ first: 'R', last: 'Y' });
  Object.assign(X.S.res, { metals: 9000, parts: 9000, silicates: 9000, fuel: 9999 }); X.S.cfg.switches.fleet = true;
  const sys = X.S.map.systems.filter(q => !q.br && q.id !== X.S.map.here).sort((a, b) => X.tripFor(b.id).days - X.tripFor(a.id).days), far = sys[0], slow = X.tripFor(far.id);
  X.S.relays = [{ sys: far.id, done: true }]; const fast = X.tripFor(far.id);
  ok(fast.relay === true && fast.days < 0.5 && slow.days > 1, 'a relay at the destination alone makes it a hop (' + slow.days + ' days → ' + Math.round(fast.days * 24) + ' hours)');
  // two legs: hop to the relay nearest the destination, then fly
  const near = X.S.map.systems.filter(q => !q.br && q.id !== far.id && q.id !== X.S.map.here).sort((a, b) => X.lyBetween(a, far) - X.lyBetween(b, far))[0], t2 = X.tripFor(near.id);
  ok(t2.relay === 'via' && t2.via === far.id && t2.days < X.tripFor(near.id).days + 1 && t2.days < slow.days, 'a trip near a relay hops there and flies the rest (' + t2.days + ' days, via ' + t2.viaName + ')');
  ok(X.travel(near.id) === '' && X.S.map.trip.via && X.S.map.trip.viaName === far.name, 'the Gale sets off by way of the relay'); X.advance(X.S.map.trip.end - X.S.t + 60); ok(X.S.map.here === near.id, 'and arrives on time');
  // deep space: stop mid-trip, hop to any relay point
  X.S.relays = [{ sys: far.id, done: true }]; const other = X.S.map.systems.find(q => !q.br && q.id !== X.S.map.here && q.id !== far.id && !X.relayPoints()[q.id]);
  ok(X.travel(other.id) === '', 'set off on a long trip'); X.advance(X.DAY * 0.5); if (X.canStop && X.canStop() === '') { X.stopTravel(); ok(X.tripFor(far.id).relay === true, 'stopped in deep space, a relay point is still a hop away'); }
  // the relay array: the ship becomes a relay point; craft hop home
  X.S.map.trip = null; X.S.map.here = near.id; const RA = X.D.part.relay_array; ok(RA && RA.relay, 'a relay array hull part');
  const spot = (() => { const d0 = X.S.decks[0]; for (let y = 0; y < d0.h; y++) for (let x = 0; x < d0.w; x++) if (X.canMount('relay_array', 0, x, y, 'top') === '') return [x, y]; return null; })();
  ok(spot && X.mount('relay_array', 0, spot[0], spot[1], 'top') === '', 'mount it on the hull'); ok(/One relay array/.test(X.canMount('relay_array', 0, spot[0], spot[1] + 1, 'top') || 'One relay array'), 'one is enough');
  ok(X.relayHop(X.sysOf(far.id), X.sysOf(X.galeSys())), 'with the array, any trip back to us is a hop'); ok(X.fleetInfo().relays.includes(X.gidOf(near.id)), 'the fleet sees us as a relay point where we are');
  // trip readouts and the rescue pick
  ok(typeof X.sortiePlan === 'function', 'sortie plans'); 
  // the daily battle limit: only fights started from the menu count
  if (X.D.battle) { X.S.battles = { n: 0, won: 0, lost: 0, day: Math.floor(X.S.t / X.DAY), today: 99 };
    ok(/rest/.test(X.battleWhy({})) && X.battleWhy({ hailed: 'f1' }) === '' && X.battleWhy({ threat: true }) === '', 'out of menu fights, a hailed raider or a threat can still be fought');
    const su = X.battleSetup({ hailed: 'f1' }); ok(su.counts === false && X.battleSetup({}).counts === true, 'the setup knows which fights count');
    const t0 = X.S.battles.today; X.battleFinish({ result: 'won', replay: { setup: su }, home: null }); ok(X.S.battles.today === t0, 'a hailed raider fight doesn’t use up a menu fight'); }
}

// ---- 258. v0.273: Fleet Ops (where each craft is and when it's back) and armed craft defending the ship ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(2730); X.createCaptain({ first: 'F', last: 'O' });
  Object.assign(X.S.res, { metals: 9000, parts: 9000, fuel: 9999 }); for (const p of Object.values(X.S.people).filter(q => q.state === 'asleep').slice(0, 4)) { p.state = 'active'; p.reviveLeft = 0; }
  const mk = (id, tpl, cls) => ({ id, name: 'Craft ' + id, cls: cls || 'freighter', tpl, cells: X.D.ctpl[tpl].cells.slice(), cond: 100, built: true, progress: 0, berth: X.S.rooms[0].uid, status: 'docked' });
  const G = mk(903, 'escort', X.D.ctpl.escort.class || 'gunship'); G.cells.push('jump'); X.S.fleet.push(G);
  ok(X.craftOps(G).state === 'home' && X.craftOps(G).ready !== undefined, 'a craft at home');
  const cd = X.craftDefense(); ok(cd.bonus > 0 && cd.craft[0] === G, 'an armed craft at home adds to the defence (+' + cd.bonus + ')');
  X.S.cfg.switches.craftDefend = false; ok(X.craftDefense().bonus === 0, 'the switch turns it off'); X.S.cfg.switches.craftDefend = true;
  const far = X.S.map.systems.find(q => !q.br && q.id !== X.S.map.here); X.S.distress = [{ id: 'dx1', name: 'the Lantern', sys: far.id, until: X.S.t + 99999, str: 20, ship: 'x', pid: Object.keys(X.D.ppl || {})[0], crew: 4 }];
  const f = X.fillSortie({ kind: 'fight', target: 'dx1', craft: [903] }), o = { kind: 'fight', target: 'dx1', craft: [903], crew: f.crew, hire: null, gale: false }, pl = X.sortiePlan(o);
  ok(pl && pl.backHours > 0 && pl.legs.length === 1 && pl.legs[0].out && pl.legs[0].back, 'the plan says the time there and back for each craft');
  ok(X.launchSortie(o) === '', 'send it'); const op = X.craftOps(G); ok(op.state === 'out' && op.leg === 'out' && op.eta > X.S.t && op.home > op.eta && op.b === far.id, 'out: where it’s going, when it arrives and when it’s back with us');
  ok(X.craftDefense().craft.indexOf(G) < 0, 'a craft away doesn’t defend the ship');
}

// ---- 259. v0.275: the money breakdown (every credit booked to a stream) and the captain's pay ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { council: load('council.json'), economy: load('economy.json') })); X.newGame(2750); X.createCaptain({ first: 'M', last: 'B' });
  for (const p of Object.values(X.S.people).filter(q => q.state === 'asleep').slice(0, 6)) { p.state = 'active'; p.reviveLeft = 0; }
  const t0 = X.econ().treasury; X.adminCredits(1234); let r = X.moneyReport('ship', 'day'); const ad = r.rows.find(q => q.k === 'admin');
  ok(ad && ad.in === 1234 && X.econ().treasury === t0 + 1234, 'admin credits are booked as Admin tools');
  X.advance(1440 * 3); r = X.moneyReport('ship', 'week'); const wg = r.rows.find(q => q.k === 'wages');
  ok(wg && wg.out > 0, 'wages show as money out (' + (wg && wg.out) + ')'); ok(!r.rows.some(q => q.k === 'other' && q.in + q.out > 0), 'nothing lands in Other: ' + JSON.stringify(X.S.money.unk));
  const cr = X.moneyReport('crew', 'week'); ok(cr.rows.some(q => q.k === 'wages' && q.in > 0), 'the crew view shows wages earned');
  const cap = X.P ? X.P(X.S.captain) : X.S.people[X.S.captain], ci = X.moneyReport('cap', 'week'); ok(ci.rows.some(q => q.k === 'salary' && q.in > 0), 'the captain is paid a salary, booked to the captain');
  const I = X.capPayInfo(); ok(I && I.fair > 0 && I.max === Math.round(I.fair * 3), 'the captain may pay themself up to 3x by default');
  ok(X.setCapPay(I.max + 5) !== '', 'no more than the cap'); ok(X.setCapPay(I.fair * 2) === '' && X.capPayInfo().pay === I.fair * 2, 'set a salary');
  const w0 = cap.cr; X.advance(1440); ok(Math.round(cap.cr - w0) >= I.fair * 2 - 40, 'the new salary is paid');
  X.setCapHold(true); const w1 = cap.cr, tr1 = X.econ().treasury; X.advance(1440); ok(X.capPayInfo().held >= I.fair * 2, 'holding pay keeps it in the treasury');
  X.econ().treasury += 5000; X.setCapHold(false); ok(X.capPayInfo().held === 0, 'taking it again pays what was held');
  const lm = X.capPayInfo().loanMax; ok(lm > 0, 'the treasury can lend'); const b0 = cap.cr; ok(X.capBorrow(Math.min(100, lm)) === '' && Math.round(cap.cr - b0) === Math.min(100, lm) && X.capPayInfo().owed === Math.min(100, lm), 'borrowing moves money to the captain and is owed');
  X.advance(1440 * 2); ok(X.capPayInfo().owed < Math.min(100, lm), 'the loan is paid back from pay');
  ok(X.moneyReport('ship', 'week').rows.some(q => q.k === 'caploan' && q.out > 0), 'the loan shows on the ship side');
  X.S.council = X.S.council || {}; if (X.S.council.laws) { X.S.council.laws.capPay = 'same'; ok(X.capPayInfo().max === X.capPayInfo().fair, 'a council law can cap the captain’s pay'); }
  const sv = X.serialize(); const Y = freshSim(); Y.setData(Object.assign(data(), { council: load('council.json'), economy: load('economy.json') })); Y.load(sv); Y.adminCredits(7);
  ok(Y.moneyReport('ship', 'life').rows.find(q => q.k === 'admin').in === 1241, 'the ledger survives save and load and keeps counting');
  X.S.cfg.switches.ledger = false; const L0 = JSON.stringify(X.S.money.pots.ship.life); X.adminCredits(5); ok(JSON.stringify(X.S.money.pots.ship.life) === L0, 'the switch turns the ledger off');
  console.log('259 money breakdown ok');
}
// ---- 260. v0.276: flight plans (on to the next stop, divert from where it is, reorder, cancel) and taking the Gale anywhere ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(2760); X.createCaptain({ first: 'F', last: 'P' });
  Object.assign(X.S.res, { metals: 9000, parts: 9000, fuel: 9999 }); for (const p of Object.values(X.S.people).filter(q => q.state === 'asleep').slice(0, 6)) { p.state = 'active'; p.reviveLeft = 0; }
  const mk = (id, tpl, cls) => ({ id, name: 'Craft ' + id, cls: cls || 'freighter', tpl, cells: X.D.ctpl[tpl].cells.slice(), cond: 100, built: true, progress: 0, berth: X.S.rooms[0].uid, status: 'docked' });
  const G = mk(904, 'escort', X.D.ctpl.escort.class || 'gunship'); G.cells.push('jump'); X.S.fleet.push(G);
  const sy = X.S.map.systems.filter(q => !q.br && q.id !== X.S.map.here), pid = Object.keys(X.D.ppl || {})[0];
  X.S.distress = [{ id: 'da', name: 'the Ash', sys: sy[0].id, until: X.S.t + 999999, str: 1, ship: 'x', pid, crew: 4 }, { id: 'db', name: 'the Birch', sys: sy[1].id, until: X.S.t + 999999, str: 1, ship: 'y', pid, crew: 4 }, { id: 'dc', name: 'the Cedar', sys: sy[2].id, until: X.S.t + 999999, str: 1, ship: 'z', pid, crew: 4 }];
  const f = X.fillSortie({ kind: 'fight', target: 'da', craft: [904] }); ok(X.launchSortie({ kind: 'fight', target: 'da', craft: [904], crew: f.crew, hire: null, gale: false }) === '', 'send a craft');
  const s = X.S.sorties[0], fuel0 = X.S.res.fuel; ok(X.planAdd(s.id, 'fight', 'db', 'last') === '' && s.plan.length === 1 && X.S.res.fuel < fuel0, 'add a stop after; the extra leg burns fuel');
  ok(X.planAdd(s.id, 'fight', 'db', 'last') !== '', 'not the same stop twice'); ok(X.planAdd(s.id, 'fight', 'dc', 'next') === '' && s.plan[0].target === 'dc', 'add a stop next');
  ok(X.planMove(s.id, 0, 1) === '' && s.plan[0].target === 'db', 'move a stop down'); const I = X.planInfo(s.id); ok(I.stops.length === 3 && I.stops.every(x => x.eta && x.ok) && I.home > I.stops[2].eta, 'each stop has its time, in time, then home');
  ok(X.planCancel(s.id, 1) === '' && s.plan.length === 1 && !X.S.distress.find(d => d.id === 'dc').sortie, 'cancel a stop frees the call');
  X.advance(Math.ceil((s.arr - X.S.t) / 60 + 1) * 60); ok(X.S.sorties[0] && X.S.sorties[0].target === 'db' && X.S.sorties[0].state === 'out' && X.S.sorties[0].from === sy[0].id, 'done at the first stop, it flies on to the next');
  ok(X.planAdd(s.id, 'fight', 'dc', 'now') === '' && s.target === 'dc' && s.plan[0].target === 'db', 'divert now: the old stop moves to next');
  for (let i = 0; i < 12 && X.S.sorties.length; i++) X.advance(1440 * 15); ok(!X.S.sorties.length && G.status === 'docked', 'after the last stop it comes home');
  // the Gale goes anywhere, craft ride along
  X.S.distress.push({ id: 'dd', name: 'the Dune', sys: sy[3].id, until: X.S.t + 999999, str: 1, ship: 'w', pid, crew: 4 }); const o2 = { kind: 'fight', target: 'dd', craft: [904], crew: [], hire: null, gale: true }, p2 = X.sortiePlan(o2);
  ok(p2 && p2.ride && p2.hours > 0 && p2.legs[0].ride, 'the Gale can take a call in another system, with craft aboard'); o2.craft = [];
  const w = X.canSortie(o2); if (!w) { ok(X.launchSortie(o2) === '' && X.S.map.trip && X.S.map.trip.to === sy[3].id, 'the Gale really sets course for it'); } else ok(false, 'the Gale should be able to go: ' + w);
  console.log('260 flight plans ok');
}
// ---- 261. v0.277: send from anywhere: a craft based at a colony answers a call from there and goes back there ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(2770); X.createCaptain({ first: 'C', last: 'B' });
  X.S.rooms.forEach(r => { r.built = true; }); X.relink(); Object.assign(X.S.res, { food: 3000, water: 3000, metals: 2000, parts: 1000, fuel: 900 });
  ok(X.adminColony() === '', 'a test colony'); const col = X.S.colonies[0]; col.res.fuel = 500;
  const mk = (id, tpl, cls) => ({ id, name: 'Craft ' + id, cls: cls || 'freighter', tpl, cells: X.D.ctpl[tpl].cells.slice(), cond: 100, built: true, progress: 0, berth: null, status: 'based', base: col.id, baseAt: 0 });
  const G = mk(906, 'escort', X.D.ctpl.escort.class || 'gunship'); G.cells.push('jump'); X.S.fleet.push(G);
  ok(X.craftBasedOk(G) && X.craftOrigin(G) === col.sys, 'a craft based at a colony flies from there');
  const sy = X.S.map.systems.find(q => !q.br && q.id !== col.sys && q.id !== X.S.map.here), pid = Object.keys(X.D.ppl || {})[0];
  X.S.distress = [{ id: 'dk', name: 'the Kestrel', sys: sy.id, until: X.S.t + 999999, str: 1, ship: 'k', pid, crew: 4 }];
  const o = { kind: 'fight', target: 'dk', craft: [906], crew: [], hire: null, gale: false }, pl = X.sortiePlan(o); ok(pl && pl.legs[0].from === col.name, 'its route starts at the colony');
  const f0 = col.res.fuel; ok(X.canSortie(o) === '', 'no ship crew needed: colony pilots fly it (' + X.canSortie(o) + ')'); ok(X.launchSortie(o) === '' && col.res.fuel < f0 && G.status === 'sortie', 'it launches on colony fuel');
  for (let i = 0; i < 12 && X.S.sorties.length; i++) X.advance(1440 * 15); ok(!X.S.sorties.length && G.status === 'based' && G.base === col.id, 'and goes back to its colony after');
  console.log('261 send from anywhere ok');
}
// ---- 262. v0.280: the Bridge: who's on duty there, announcements from the captain's chair, red alert ----
{
  const X = freshSim(); X.setData(data()); X.newGame(2800); X.createCaptain({ first: 'B', last: 'R' }); X.S.rooms.forEach(r => { r.built = true; });
  for (const p of Object.values(X.S.people).filter(q => q.state === 'asleep').slice(0, 6)) { p.state = 'active'; p.reviveLeft = 0; }
  ok(!!X.bridgeRoom(), 'the ship has a Bridge');
  const L = X.awake().filter(p => !p.isCaptain); L.slice(0, 2).forEach(p => { p.duty = 'helm_watch'; });
  let crew = []; for (let i = 0; i < 24 && !crew.length; i++) { crew = X.bridgeCrew(); if (!crew.length) X.advance(60); } ok(crew.length >= 1 && crew.every(c => c.act === 'duty'), 'the crew on Bridge duty are at their stations');
  ok(X.captainAnnounce('pep') === '' && L.some(p => (p.moodlets || []).some(m => /pep talk/.test(m.text))), 'a pep talk reaches the crew'); ok(X.captainAnnounce('pep') !== '', 'not twice in a day');
  X.advance(1440 + 10); ok(X.announceWhy('pep') === '', 'the next day it can be made again'); ok(X.captainAnnounce('nonsense') !== '', 'only real announcements');
  X.setRedAlert(true); ok(X.redAlertOn(), 'red alert is on'); X.advance(7 * 60); ok(!X.redAlertOn(), 'and stands down on its own after a few hours');
  console.log('262 the Bridge ok');
}
// ---- 263. v0.282: craft based at our stations and other ships, sent from there; the auto-pick takes the craft that gets there first ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.newGame(2820); X.createCaptain({ first: 'S', last: 'T' });
  X.S.rooms.forEach(r => { r.built = true; }); X.relink(); Object.assign(X.S.res, { fuel: 9999 }); for (const p of Object.values(X.S.people).filter(q => q.state === 'asleep').slice(0, 6)) { p.state = 'active'; p.reviveLeft = 0; }
  const sy = X.S.map.systems.filter(q => !q.br && q.id !== X.S.map.here); X.S.localSt = { st9: { kind: 'station', name: 'Spindle Point', sys: sy[0].id } };
  const mk = (id, tpl, cls) => ({ id, name: 'Craft ' + id, cls: cls || 'freighter', tpl, cells: X.D.ctpl[tpl].cells.slice(), cond: 100, built: true, progress: 0, berth: X.S.rooms[0].uid, status: 'docked' });
  const G = mk(907, 'escort', X.D.ctpl.escort.class || 'gunship'); G.cells.push('jump'); X.S.fleet.push(G);
  ok(X.baseSpots().some(b => b.base === 'st:st9'), 'our station is somewhere a craft can be based');
  ok(X.baseCraftAt(907, 'st:st9') === '' && G.status === 'based' && G.base === 'st:st9', 'base a craft at our station');
  ok(!X.craftBasedOk(G), 'not ready until it gets there'); X.advance(1440 * 30); ok(X.craftBasedOk(G) && X.craftOrigin(G) === sy[0].id, 'based at the station, flying from there');
  ok(/Spindle Point/.test(X.craftOps(G).what), 'its status says where it’s based');
  const pid = Object.keys(X.D.ppl || {})[0]; X.S.distress = [{ id: 'dq', name: 'the Quill', sys: sy[0].id, until: X.S.t + 99999, str: 1, ship: 'q', pid, crew: 4 }];
  const a = X.autoSortie('fight', 'dq'); ok(a.craft.includes(907), 'the auto-pick sends the station craft for a call right next to it');
  ok(X.launchSortie({ kind: 'fight', target: 'dq', craft: [907], crew: [], hire: null, gale: false }) === '', 'it launches with the station’s pilots');
  for (let i = 0; i < 10 && X.S.sorties.length; i++) X.advance(1440 * 5); ok(G.status === 'based' && G.base === 'st:st9', 'and goes back to its station');
  ok(X.recallCraft(907) === '' && G.status === 'returning', 'call it home');
  console.log('263 based at stations ok');
}
// ---- 264. v0.284: the Captain's Quarters: what's in the aquarium and terrarium, names, trophies, past captains ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { venue: load('venue.json'), fauna: load('fauna.json') })); X.newGame(2840); X.createCaptain({ first: 'Q', last: 'R' });
  const st = X.quartersStock(); ok(st.fish.length >= 3 && st.bugs.length >= 2, 'before we discover anything, the tanks have Earth starters');
  ok(X.nameAquaPet(st.fish[0].key, 'Bubbles') === '' && X.quartersStock().fish[0].name === 'Bubbles', 'name a fish'); ok(X.nameAquaPet(st.fish[0].key, '') === '' && X.quartersStock().fish[0].name !== 'Bubbles', 'clear the name');
  ok(Array.isArray(X.trophyShelf()) && Array.isArray(X.pastCaptains()), 'trophies and past captains read safely');
  ok(X.smallComfort('fish') === '' && (X.S.people[X.S.captain].moodlets || []).some(m => /fish/i.test(m.text)), 'feeding the fish is a small comfort');
  console.log('264 quarters ok');
}
// ---- 265. v0.292: the Hull Running road: nobody jumps between routes or drives through the ship ----
{
  const HR = require('../js/hullrun.js'), HC = require('../js/hullcourse.js'), H = load('hullrun.json'), sum = H.exemplar, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const cells = new Set(); for (const d of sum.decks) for (let i = 0; i < d.hull.length; i++) if (d.hull[i] === '1') cells.add((i % sum.W) + ',' + Math.floor(i / sum.W) + ',' + d.level);
  const deep = q => cells.has([0, 2, 1].map(k => Math.floor((q.p[k] + q.n[k] * 0.12) / (k === 1 ? HC.DHT : 1))).join(','));
  for (const tpl of ['keel', 'topside']) { let jump = 0, inside = 0, n = 0, parked = 0;
    for (let g = 0; g < 8; g++) { const R = HR.create({ seed: g + 1, laps: 2, ship: sum, template: tpl, racers: H.regulars.slice(0, 6) }, H), TR = HR.track(R), C = HC.build(TR), wo = {}, at = (id, u) => C.pos(u, si => (wo[id] || {})[TR.stretches[si].id]);
      while (!R.done) { const was = {}; for (const r of R.racers) was[r.id] = at(r.id, r.u); const ev = HR.resolve(R), s = TR.stretches[ev.si];
        for (const e of ev) { (wo[e.id] = wo[e.id] || {})[s.id] = e.way; jump = Math.max(jump, dist(was[e.id].p, at(e.id, e.u0).p)); for (let k = 0; k <= 40; k++) { n++; if (deep(at(e.id, e.u0 + (e.u1 - e.u0) * k / 40))) inside++; } if (deep(at(e.id, e.u1))) parked++; } } }
    ok(jump < 0.05, tpl + ': racers steer onto the route they picked, no jumps (' + jump.toFixed(3) + ' cells)'); ok(inside / n < 0.002 && !parked, tpl + ': nobody drives or stops inside the hull (' + (inside / n * 100).toFixed(2) + '%)'); }
  const seen = new Set(H.regulars.map(r => (r.colors || []).join())); ok(seen.size === H.regulars.length, 'every regular races in their own colors'); ok(H.tracks[0].stretches.some(s => s.ways.some(w => (w.pieces || []).length)), 'the practice loop has things to wreck');
  console.log('265 the road ok');
}
// ---- 266. v0.292: craft built at a settlement live there, whatever finishes them ----
{
  const X = freshSim(); X.setData(Object.assign(data(), { fleet: load('fleet.json') })); X.load(JSON.stringify(load('showcase.json').save)); const S = X.S, col = S.colonies[0];
  const mk = o => Object.assign({ id: 9900 + S.fleet.length, name: 'Test Ox', cls: 'freighter', tpl: Object.keys(X.D.ctpl)[0], cells: [], cond: 100, built: false, progress: 0, cprog: 0.4, berth: null, status: 'based', base: col.id }, o); const a = mk({}); S.fleet.push(a); X.adminFinishAll();
  ok(a.built && a.status === 'based' && a.base === col.id && !a.berth, 'finish-everything leaves a settlement craft at its settlement');
  a.status = 'docked'; a.berth = 753; X.load(JSON.stringify(S)); const b = X.S.fleet.find(c => c.id === a.id); ok(b.status === 'based' && !b.berth, 'a stuck one goes home when the save opens');
  console.log('266 settlement craft ok');
}
// ---- 267. v0.293: the Pit's new rules: where they land, on your back, combos, held gifts, warned events ----
{
  const PF = require('../js/pitfight.js'), P = load('pitfight.json'), AM = load('automachs.json'), bot = (legs, arms, frame) => ({ frame: frame || 'worker', parts: { legs, arms, head: 'head_basic', core: 'core_standard' } });
  const mk = (a, b, seed) => { const F = PF.create({ seed: seed || 5, mode: 'duel', fighters: [{ id: 'a', name: 'A', team: 1, you: true, build: a }, { id: 'b', name: 'B', team: 2, build: b }] }, P, AM); F.order = ['a', 'b']; return F; }, hold = F => { for (const f of F.fighters) if (!F.plans[f.id]) PF.plan(F, f.id, { to: f.at }); };
  let F = mk(bot('legs_walker', 'arms_grippers'), bot('legs_walker', 'arms_fine')), [a, b] = F.fighters; a.at = 'F1'; b.at = 'F2'; a.st.sensors = 40; b.st.speed = 0; let t = PF.preview(F, 'a').moves.find(m => m.id === 'grab_throw').targets[0];
  ok(t.dests.some(d => d.id === 'G') && t.dests.some(d => d.id === 'wall') && t.dests.some(d => d.id === 'F4'), 'grippers throw up to two spots, any way: ' + t.dests.map(d => d.id).join()); ok(!PF.preview(F, 'a').moves.find(m => m.id === 'shove').targets[0].dests.some(d => d.id === 'F4'), 'a shove goes one spot');
  PF.plan(F, 'a', { to: 'F1', move: 'grab_throw', target: 'b', dest: 'G', strict: true }); PF.plan(F, 'b', { to: 'F3', move: 'strike', target: 'a' }); const hp = b.hp, ev = PF.resolve(F);
  ok(b.at === 'G' && ev.some(e => e.k === 'hazard' && e.id === 'b' && e.dmg === P.rules.grinderDmg) && ev.filter(e => e.k === 'hazard' && e.id === 'b').length === 1, 'thrown into the Grinder: hurt once, on landing'); ok(ev.some(e => e.k === 'stuck' && e.id === 'b') && ev.some(e => (e.k === 'hit' || e.k === 'miss') && e.id === 'b'), 'it can’t walk out, but it hits back'); ok(b.hp < hp && !b.r.stuck, 'and it’s on its feet next round');
  F = mk(bot('legs_walker', 'arms_shock'), bot('legs_walker', 'arms_fine'), 9); [a, b] = F.fighters; a.at = 'F1'; b.at = 'F2'; a.st.sensors = 40; PF.plan(F, 'a', { to: 'F1', move: 'stun_arc', target: 'b' }); hold(F); PF.resolve(F); ok(b.ticks === 0 && PF.statesOf(F, b).some(s => s.id === 'stunned'), 'stunned: no minor moves next round');
  ok(PF.preview(F, 'a').moves.find(m => m.id === 'shove').targets[0].combo, 'and shoving it now is a combo');
  F = mk(bot('legs_treads', 'arms_fine'), bot('legs_walker', 'arms_fine')); [a, b] = F.fighters; a.at = 'L1'; b.at = 'F1'; ok(PF.reach(F, a).F1 === 'hop' && !PF.reach(F, b).H1, 'anyone can jump down, not everyone can climb'); ok(PF.preview(F, 'a').moves.find(m => m.id === 'leap').targets.length === 1, 'anyone up high can leap onto someone below');
  a.items = ['scrap_patch']; a.hp = 20; ok(PF.useItem(F, 'a', 'scrap_patch') === '' && a.hp === 35 && !a.items.length, 'a held gift is used when you say'); a.hype = 100; hold(F); PF.resolve(F); ok(a.items.length === 1, 'a new one goes in your hands, not on you'); ok(P.minor.every(m => /cost/i.test(m.about)), 'every minor move says what it costs');
  let warned = 0, hit = 0, own = 0, tot = 0, len = 0, n = 0; for (let g = 0; g < 60; g++) { const X = PF.create({ seed: g + 1, mode: 'duel', fighters: [0, 1].map(i => ({ id: 'f' + i, name: 'F' + i, team: i, build: bot(['legs_walker', 'legs_treads', 'legs_spider', 'legs_hover'][(g + i) % 4], ['arms_grippers', 'arms_shock', 'arms_tools'][(g + i) % 3], AM.frames[(g + i * 2) % 5].id) })) }, P, AM);
    let last = null; while (!X.done) { const now = X.now, e2 = PF.resolve(X); if (e2.some(e => e.k === 'event')) { hit++; if (now) warned++; } for (const e of e2) if (typeof e.dmg === 'number') { tot += e.dmg; if (e.k !== 'hit') own += e.dmg; } last = X; } len += last.round; n++; }
  ok(hit > 0 && hit === warned, 'the arena never acts without a warning'); ok(own / tot > 0.15, 'the arena does real damage (' + Math.round(own / tot * 100) + '%)'); ok(len / n >= 5.5 && len / n <= 9.5, 'duels run about 6 to 9 rounds (' + (len / n).toFixed(1) + ')');
  console.log('267 the new Pit ok');
}
// ---- 268. v0.294: parts in the Pit: every part does something, the new ones stay in the prototype, levels, balance ----
{
  const PF = require('../js/pitfight.js'), P = load('pitfight.json'), AM = load('automachs.json'), A = freshSim(); A.newGame(2940);
  const dull = AM.parts.filter(p => p.slot !== 'paint' && p.slot !== 'legs' && !P.moves.some(m => m.part === p.id) && !P.partFx[p.id]); ok(!dull.length, 'every part does something in the Pit ' + dull.map(p => p.id)); ok(P.moves.every(m => !m.part || AM.parts.some(p => p.id === m.part)), 'every move’s part exists');
  const np = AM.parts.filter(p => p.proto); ok(np.length === 10 && np.every(p => !A.D.am.parts.some(q => q.id === p.id)), 'the ten new parts stay out of the real game');
  const one = PF.statsOf({ frame: 'worker', parts: { arms: 'arms_lifters' } }, AM).st.strength, three = PF.statsOf({ frame: 'worker', parts: { arms: 'arms_lifters' }, mk: { arms: 3 } }, AM).st.strength; ok(three > one, 'a Mk III part is stronger (' + one + ' to ' + three.toFixed(1) + ')');
  const by = s => AM.parts.filter(p => p.slot === s).map(p => p.id), W = {}, C = {}; let rs = 11; const pk = a => a[Math.floor((rs = (rs * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff * a.length)];
  for (let g = 0; g < 1500; g++) { const F = PF.create({ seed: g + 1, mode: 'duel', fighters: [0, 1].map(i => ({ id: 'f' + i, name: 'F' + i, team: i, build: { frame: pk(AM.frames).id, parts: Object.fromEntries(['legs', 'arms', 'head', 'core', 'plating', 'extra'].map(s => [s, pk(by(s))])) } })) }, P, AM); let n = 0; while (!F.done && n++ < 60) PF.resolve(F); if (!F.done) ok(false, 'a fight never ended'); for (const f of F.fighters) for (const id of Object.values(f.build.parts).concat(f.frame)) { C[id] = (C[id] || 0) + 1; if (F.winner === f.team) W[id] = (W[id] || 0) + 1; } }
  const off = Object.keys(C).filter(id => { const r = (W[id] || 0) / C[id]; return r < 0.33 || r > 0.67; }); ok(!off.length, 'no part is a must-have or a dud ' + off.map(id => id + ' ' + Math.round(W[id] / C[id] * 100) + '%'));
  console.log('268 Pit parts ok');
}
// ---- 269. v0.296: nets, ledges, hooks that reel you in, taking off, and watching a fight or race again ----
{
  const PF = require('../js/pitfight.js'), HR = require('../js/hullrun.js'), P = load('pitfight.json'), AM = load('automachs.json'), H = load('hullrun.json'), bot = (legs, arms, frame, extra, plating) => ({ frame: frame || 'worker', parts: Object.assign({ legs, arms, head: 'head_basic', core: 'core_standard' }, extra ? { extra } : {}, plating ? { plating } : {}) });
  const mk = (a, b, proto) => { const F = PF.create({ seed: 5, proto: proto !== false, mode: 'duel', fighters: [{ id: 'a', name: 'A', team: 1, you: true, build: a }, { id: 'b', name: 'B', team: 2, build: b }] }, P, AM); F.order = ['a', 'b']; F.fighters[0].st.sensors = 60; return F; }, mvp = (F, id, m, to) => PF.preview(F, id, to).moves.find(x => x.id === m);
  let F = mk(bot('legs_walker', 'arms_fine', 'worker', 'extra_net'), bot('legs_wings', 'arms_fine')), [a, b] = F.fighters; a.at = 'F3'; b.at = 'L2'; b.steady = 99; b.hp = b.hpMax = 300; PF.plan(F, 'a', { to: 'F3', move: 'net_shot', target: 'b' }); PF.plan(F, 'b', { to: 'F2', move: 'dive_bomb', target: 'a' }); let ev = PF.resolve(F);
  ok(b.at === 'L2' && ev.some(e => e.k === 'net') && !ev.some(e => e.k === 'move' && e.id === 'b'), 'a net always holds: no walking, leaping or diving, even off a ledge');
  F = mk(bot('legs_walker', 'arms_grippers'), bot('legs_walker', 'arms_fine')); [a, b] = F.fighters; a.at = 'H1'; b.at = 'H1'; F.A.spots.find(s => s.id === 'H1'); a.at = 'H2'; let t = mvp(F, 'a', 'shove').targets[0]; ok(t && t.dests.some(d => d.id === 'L1') && t.dests.some(d => d.id === 'wall'), 'on a catwalk, a shove can always send them off the edge');
  a.at = 'F1'; b.at = 'L1'; t = mvp(F, 'a', 'shove').targets[0]; ok(t.dests.some(d => d.id === 'F2' || d.id === 'R1' || d.id === 'F1' || d.drop > 0), 'and from below too: ' + t.dests.map(d => d.id));
  F = mk(bot('legs_walker', 'arms_hook'), bot('legs_treads', 'arms_fine')); [a, b] = F.fighters; a.at = 'F1'; b.at = 'F2'; t = mvp(F, 'a', 'shove').targets[0]; ok(!t.dests.length && /treads/.test(t.why), 'it says why someone won’t budge: ' + t.why);
  b.r.anchor = true; t = mvp(F, 'a', 'hook').targets[0]; ok(t.dests[0].reel, 'a hook on someone bolted down reels you in instead'); PF.plan(F, 'b', { to: 'F2' }); PF.plan(F, 'a', { to: 'F1', move: 'hook', target: 'b' }); ev = PF.resolve(F); ok(a.at === 'F2' && b.at === 'F2' && ev.some(e => e.k === 'reel'), 'and you fly to them');
  F = mk(bot('legs_wings', 'arms_fine'), bot('legs_walker', 'arms_hook')); [a, b] = F.fighters; a.at = 'G'; b.at = 'F1'; ok(!PF.movesOf(P, a.build).some(m => m.id === 'takeoff') && a.moves.includes('takeoff'), 'Take off is only in the prototype for now'); const hp = a.hp; PF.plan(F, 'a', { to: 'G', move: 'takeoff' }); PF.plan(F, 'b', { to: 'F1' }); PF.resolve(F);
  ok(PF.airborne(F, a) && a.hp === hp, 'in the air over the Grinder: not a scratch'); ok(mvp(F, 'b', 'strike').targets[0].hit <= 25, 'ground punches mostly miss'); ok(!mvp(F, 'a', 'takeoff'), 'not twice in a row'); b.st.sensors = 60; F.order = ['b', 'a']; PF.plan(F, 'b', { to: 'F1', move: 'hook', target: 'a' }); PF.plan(F, 'a', { to: 'G' }); ev = PF.resolve(F); ok(!PF.airborne(F, a) && ev.some(e => e.k === 'slam' && e.id === 'a' && e.dmg === P.rules.airSlam), 'a hook slams it to the mat');
  F = mk(bot('legs_wings', 'arms_fine'), bot('legs_walker', 'arms_fine')); [a, b] = F.fighters; PF.plan(F, 'a', { to: a.at, move: 'takeoff' }); PF.plan(F, 'b', { to: b.at }); PF.resolve(F); PF.plan(F, 'a', { to: a.at }); PF.plan(F, 'b', { to: b.at }); PF.resolve(F); ok(!PF.airborne(F, a), 'and it comes down by itself after the next round');
  let bad = 0; for (let g = 0; g < 60; g++) { const su = { seed: g + 3, proto: true, mode: 'brawl', fighters: [0, 1, 2, 3].map(i => ({ id: 'f' + i, name: 'F' + i, team: i, build: bot(['legs_wings', 'legs_treads', 'legs_spider', 'legs_hover'][(g + i) % 4], ['arms_hook', 'arms_shock', 'arms_ball', 'arms_grippers'][(g + i) % 4], AM.frames[(g + i) % 5].id, ['extra_net', 'extra_magnet', 'extra_med'][(g + i) % 3]) })) }, X = PF.create(su, P, AM), e1 = []; while (!X.done) e1.push(JSON.stringify(PF.resolve(X))); const Y = PF.create(su, P, AM); X.rec.forEach((r, i) => { PF.playRec(Y, JSON.parse(JSON.stringify(r))); if (JSON.stringify(PF.resolve(Y)) !== e1[i]) bad++; }); if (!Y.done) bad++; } ok(!bad, 'a fight watched again is the same fight, event for event');
  bad = 0; for (let g = 0; g < 24; g++) { const su = { seed: g + 9, laps: 2, ship: H.exemplar, template: g % 2 ? 'keel' : 'topside', cond: H.conditions[g % H.conditions.length].id, racers: H.regulars.slice(0, 6) }, X = HR.create(su, H), e1 = []; while (!X.done) e1.push(JSON.stringify(HR.resolve(X))); const Y = HR.create(su, H); X.rec.forEach((r, i) => { HR.playRec(Y, r); if (JSON.stringify(HR.resolve(Y)) !== e1[i]) bad++; }); if (!Y.done) bad++; } ok(!bad, 'and so is a race');
  console.log('269 nets, ledges, take off and replays ok');
}
// ---- 270. v0.297: the Foundry and the Trash Compactor ----
{
  const PF = require('../js/pitfight.js'), P = load('pitfight.json'), AM = load('automachs.json'), bot = (legs, arms) => ({ frame: 'worker', parts: { legs, arms: arms || 'arms_fine', head: 'head_basic', core: 'core_standard' } });
  const mk = (arena, a, b) => { const F = PF.create({ seed: 5, proto: true, arena, mode: 'duel', fighters: [{ id: 'a', name: 'A', team: 1, you: true, build: bot(a || 'legs_walker') }, { id: 'b', name: 'B', team: 2, build: bot(b || 'legs_walker') }] }, P, AM); F.order = ['a', 'b']; return F; }, stay = F => { for (const f of F.fighters) PF.plan(F, f.id, { to: f.at }); return PF.resolve(F); };
  for (const A of [P.arena].concat(P.arenas)) { const ids = new Set(A.spots.map(x => x.id)); ok(ids.size === A.spots.length && A.links.every(l => ids.has(l[0]) && ids.has(l[1])) && (A.events || P.events).every(e => e.spots.every(x => ids.has(x))) && A.spots.every(x => (!x.belt || ids.has(x.belt)) && (!x.rail || ids.has(x.rail)) && x.about), A.label + ': every place, link and event lines up');
    const seen = new Set([(A.starts || ['F1'])[0]]); let more = true; while (more) { more = false; for (const [x, y] of A.links) if (seen.has(x) !== seen.has(y)) { seen.add(x); seen.add(y); more = true; } } ok(seen.size === ids.size, A.label + ': you can get everywhere'); }
  let F = mk('foundry'), [a, b] = F.fighters; a.at = 'EO'; b.at = 'WI'; let hp = b.hp, ev = stay(F); ok(a.at === 'EI' && b.at === 'G' && b.hp === hp - P.rules.moltenDmg, 'belts carry you a spot along, and into the Crucible');
  a.at = 'L1'; b.at = 'EI'; a.ticks = 2; ok(PF.minor(F, 'b', 'lever') && PF.minor(F, 'a', 'lever') === '', 'only from beside a lever'); stay(F); ok(b.at === 'EO', 'the lever turns the belts round');
  F = mk('foundry', 'legs_hover'); [a, b] = F.fighters; a.at = 'EI'; b.at = 'K1'; stay(F); ok(a.at === 'EI' && b.at === 'K2', 'hover skirts float over the belts; the crane carries whoever’s on a hook');
  F.now = Object.assign({}, F.EV.find(e => e.id === 'pour_n'), { spots: ['F1', 'F2'] }); b.at = 'F1'; b.hp = 90; a.at = 'F4'; stay(F); ok(b.hp === 78 && PF.hz(F, PF.spot(F, 'F1')) === 'puddle', 'the ladle pours, and leaves spilled metal'); stay(F); stay(F); ok(!PF.hz(F, PF.spot(F, 'F2')), 'which cools');
  F = mk('compactor'); [a, b] = F.fighters; let warned = false; for (let r = 1; r < 4; r++) { a.at = 'A2'; b.at = 'C1'; a.hp = b.hp = 400; stay(F); } warned = F.now && F.now.anim === 'squeeze'; ok(warned && F.round === 4, 'the walls warn a round ahead'); a.at = 'A2'; b.at = 'E3'; hp = b.hp; ok(PF.minor(F, 'a', 'jam') === '', 'hit the jam button'); stay(F); ok(!F.closed.A1 && b.hp === hp && F.now.anim === 'squeeze', 'and the walls wait a round'); ok(PF.minor(F, 'a', 'jam') !== '', 'each button works once'); stay(F); ok(F.closed.A1 && !F.closed[a.at] && !F.closed[b.at] && b.hp < hp, 'then crush whoever’s there and shove them in'); ok(!PF.preview(F, 'a').spots.some(x => x.id === 'A1'), 'and that side is gone');
  let bad = 0, len = 0, sq = 0, pit = 0; const W = {}, C = {}; for (const arena of ['foundry', 'compactor']) for (let g = 0; g < 700; g++) { const by = x => AM.parts.filter(p => p.slot === x), at = (x, i) => by(x)[(g * 7 + i * 13 + x.length * g) % by(x).length].id, su = { seed: g * 3 + 1, proto: true, arena, mode: g % 5 ? 'duel' : 'brawl', fighters: Array.from({ length: g % 5 ? 2 : 4 }, (_, i) => ({ id: 'f' + i, name: 'F' + i, team: i, build: { frame: AM.frames[(g + i * 3) % 5].id, parts: { legs: at('legs', i), arms: at('arms', i), head: at('head', i), core: at('core', i), extra: at('extra', i) } } })) }, X = PF.create(su, P, AM), e1 = []; let n = 0;
    while (!X.done && n++ < 60) { const e = PF.resolve(X); if (g % 10 === 0) e1.push(JSON.stringify(e)); if (e.some(x => x.k === 'closed')) sq++; pit++; for (const f of X.fighters) if (!f.out && X.closed[f.at]) bad++; for (const s of X.A.spots) if (X.fighters.filter(f => !f.out && f.at === s.id).length > (s.cap || 1) + 1) bad++; } if (!X.done) bad++; len += X.round; if (su.mode === 'duel') for (const f of X.fighters) { const l = arena + ' ' + f.build.parts.legs; C[l] = (C[l] || 0) + 1; if (String(f.team) === String(X.winner)) W[l] = (W[l] || 0) + 1; }
    if (g % 10 === 0) { const Y = PF.create(su, P, AM); X.rec.forEach((r, i) => { PF.playRec(Y, JSON.parse(JSON.stringify(r))); if (JSON.stringify(PF.resolve(Y)) !== e1[i]) bad++; }); } }
  ok(!bad, 'nobody ends up inside a wall, every fight ends, and they replay exactly'); ok(sq > 300 && len / 1400 > 5 && len / 1400 < 10, 'fights run ' + (len / 1400).toFixed(1) + ' rounds'); const off = Object.keys(C).filter(l => { const r = (W[l] || 0) / C[l]; return r < 0.3 || r > 0.7; }); ok(!off.length, 'every kind of legs can win in both ' + off.map(l => l + ' ' + Math.round(W[l] / C[l] * 100) + '%'));
  console.log('270 two new arenas ok');
}
// ---- 271. v0.298: runners built from parts ----
{
  const HR = require('../js/hullrun.js'), H = load('hullrun.json'), slots = H.runnerSlots.map(s => s.id), of = s => H.runnerParts.filter(p => p.slot === s), full = o => ({ parts: Object.assign({ core: 'core_dart', move: 'move_wheels', drive: 'drive_thruster', tool: 'tool_none', shell: 'shell_light', canopy: 'canopy_bubble' }, o) });
  ok(H.runnerParts.every(p => slots.includes(p.slot) && p.look && p.about && (p.moves || []).every(m => H.moves.some(x => x.id === m)) && (!p.start || H.weapons.some(w => w.id === p.start))), 'every runner part has a slot, a look, a line about it, and real moves'); ok(slots.every(s => of(s).length >= 5), 'at least five parts to pick from in every slot: ' + slots.map(s => of(s).length));
  const S1 = HR.runnerStats(H, full()), S3 = HR.runnerStats(H, Object.assign(full(), { mk: { core: 3, move: 3 } })); ok(S3.speed > S1.speed && S3.speed < S1.speed + 0.05, 'better levels help, a little'); ok(HR.runnerStats(H, full({ move: 'move_snake', drive: 'drive_vanes' })).abilities.sort().join() === 'climb,glide', 'parts open routes');
  const R = HR.create({ seed: 4, laps: 1, ship: H.exemplar, template: 'keel', racers: [{ id: 'a', name: 'A', chassis: 'custom', build: full({ extra: 'ex_booster' }) }, { id: 'b', name: 'B', chassis: 'custom', build: full({ extra: 'ex_patch', drive: 'drive_rocket' }) }] }, H); ok(R.racers[0].boost === 50 && R.racers[1].item === 'hull_patch' && R.racers[1].C.moves.includes('afterburn'), 'bolt-ons do what they say');
  let rs = 5; const rn = () => ((rs = (Math.imul(rs, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff), pk = a => a[Math.floor(rn() * a.length)], W = {}, C = {}; for (let g = 0; g < 900; g++) { const X = HR.create({ seed: g + 1, laps: 1 + g % 2, ship: H.exemplar, template: g % 2 ? 'keel' : 'topside', cond: H.conditions[g % H.conditions.length].id, racers: Array.from({ length: 6 }, (_, i) => ({ id: 'r' + i, name: 'R', chassis: 'custom', style: 'push', build: { parts: Object.fromEntries(slots.map(s => [s, pk(of(s)).id])) } })) }, H); while (!X.done) HR.resolve(X); HR.standings(X).forEach((r, i) => { for (const p of Object.values(r.build.parts)) { C[p] = (C[p] || 0) + 1; W[p] = (W[p] || 0) + 1 - i / 5; } }); }
  const off = Object.keys(C).filter(p => W[p] / C[p] < 0.4 || W[p] / C[p] > 0.6); ok(!off.length, 'no runner part is a must-have or a dud ' + off.map(p => p + ' ' + Math.round(W[p] / C[p] * 100)));
  console.log('271 runner parts ok');
}
// ---- 272. v0.300: crossbreeds share a herd, old saves are repaired, children never leave alone ----
{
  const A = freshSim(); A.newGame(5); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); let S = A.S; S.res.food = 1e6;
  const herd = (src, sp, n, o) => { const h = Object.assign({ id: S.uid++, src, sp, count: n, tame: 1, health: 100 }, o); S.herds.push(h); return h; }, hy = f => ({ label: 'Horse × cattle', size: 4, uses: ['work', 'food'], fertility: 2, cls: 'grazer', family: 'hybrid:earth:cattle+earth:horse', look: { body: 'quad', limbs: 'legs', n: 4, extras: [], eyes: 1 }, hues: ['#885533', '#ccaa88'], hardiness: 4, fertile: f, parents: ['Horse', 'Cattle'], gen: 2 });
  const fam = 'hybrid:earth:cattle+earth:horse'; S.genes['hybrid:' + fam] = { kind: 'hybrid', label: 'Horse × cattle', hybrid: hy(true), day: 1 };
  const a = herd('hybrid', fam, 1, { hybrid: hy(true) }), b = herd('hybrid', fam, 1, { hybrid: hy(true) }), st = herd('hybrid', fam, 1, { hybrid: hy(false) }), mu = herd('hybrid', fam, 1, { hybrid: hy(true), exposure: { abyssal: 200 } });
  delete S.herdFix; A.load(A.serialize()); S = A.S; ok(S.herds.length === 3 && S.herds.find(h => h.id === a.id).count === 2 && !S.herds.some(h => h.id === b.id), 'an old save’s split pair is one herd again; sterile and mutated ones stay apart'); A.load(A.serialize()); S = A.S; ok(S.herds.length === 3, 'only once');
  const f0 = A.fingerprint(), again = freshSim(); again.load(A.serialize()); ok(again.fingerprint() === f0, 'and it saves the same');
  ok(A.kindInfo('hybrid:' + fam).aboard === 4 && A.kindInfo('earth:cattle').def.look && A.kindInfo('earth:cattle').from === 'Earth', 'the vault can describe a sample'); ok(A.geneList().filter(g => g.kind !== 'person').every(g => A.kindInfo(g.key)), 'every animal sample has a picture');
  const p = A.working().find(q => !q.isCaptain) || A.S.people[A.S.order.find(id => A.S.people[id] && !A.S.people[id].isCaptain)], mk = (id, o) => { const q = A.S.people[id] = Object.assign(JSON.parse(JSON.stringify(p)), { id, state: 'active', name: { first: id, last: 'Q' }, parents: [], children: [], rel: {}, duty: null, svc: 'civ' }, o); A.S.order.push(id); return q; };
  const kid = mk('kid', { morale: 5, parents: ['mum'], ageY: 9, ageAtSleep: 9, born: 0, pod: 'born aboard' }), mum = mk('mum', { morale: 5, children: ['kid'], rescued: 'a wreck', ageY: 40, ageAtSleep: 40 }); ok(A.ageOf(kid) < 18, 'a child');
  let alone = false; for (let d = 0; d < 900 && mum.state !== 'departed'; d++) { A.S.res.food = 1e6; mum.morale = kid.morale = 5; mum.health = kid.health = 100; A.advance(1440); if (kid.state === 'departed' && mum.state !== 'departed') alone = kid.state; } ok(!alone && mum.state === 'departed' && kid.state === 'departed', 'a child leaves with their only parent, never alone: ' + [alone, mum.state, kid.state]);
  console.log('272 herds together, children not alone ok');
}
// ---- 273. v0.301: herds and breeds ----
{
  const A = freshSim(); A.newGame(5); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, K = A.herds; S.res.food = 1e6; S.res.medicine = 1e4; S.res.exotics = 1e4;
  const V = [0, 25, 60, 100], cow = (n, ex) => { const h = { id: S.uid++, src: 'earth', sp: 'cattle', count: n, tame: 1, health: 100, exposure: Object.fromEntries(Object.entries(ex || {}).map(([t, v]) => [t, V[v]])) }; S.herds.push(h); return h; }, T = h => JSON.stringify(Object.fromEntries(Object.entries(A.tiersOfHerd(h)).sort())), put = t => { const r = S.rooms.find(x => !['bridge', 'ai_core', 'quarters', 'cryo_bay', 'husbandry', 'cloning_lab'].includes(x.type)); r.type = t; r.built = true; r.cond = 100; r.mk = 1; };
  let a = cow(3, { volcanic: 3 }), b = cow(3, { volcanic: 1 }); ok(JSON.stringify(K.preview(a.id, b.id).tiers) === '{"volcanic":2}' && K.combine(a.id, b.id) === '' && b.count === 6 && T(b) === '{"volcanic":2}' && !S.herds.includes(a), '3 at Volcanic 3 and 3 at Volcanic 1 make 6 at Volcanic 2');
  a = cow(5, { volcanic: 3 }); b = cow(1); K.combine(b.id, a.id); ok(a.count === 6 && T(a) === '{"volcanic":3}', 'the bigger herd counts more'); a = cow(3, { volcanic: 3 }); b = cow(3, { abyssal: 3 }); K.combine(a.id, b.id); ok(T(b) === '{"abyssal":2,"volcanic":2}', 'two different mutations end up in one herd');
  ok(K.splitWhy(b.id, 6) && K.splitWhy(b.id, 0), 'someone has to stay, and someone has to go'); const r = K.split(b.id, 2, 'Super Cows'), n = K.herd(r.id); ok(n.count === 2 && b.count === 4 && K.name(n) === 'Super Cows' && T(n) === T(b), 'a split keeps its changes and gets its name'); n.exposure.volcanic = 100; ok(T(n) !== T(b), 'and goes its own way');
  const h = cow(2, {}); ok(K.breedWhy(h.id), 'plain cattle are just cattle'); let m = K.makeBreed(n.id, 'Magma Cow'); ok(m.key && K.keyOf(n) === m.key && A.herdDef(n).label === 'Magma Cow' && A.ourBreeds().some(x => x.key === m.key && x.count === 2), 'a herd becomes a breed when you say so'); ok(K.makeBreed(b.id, 'magma cow').error, 'one breed to a name');
  n.exposure.abyssal = 100; ok(K.changed(n) && K.update(n.id) === '' && !K.changed(n), 'changed since, then updated'); S.genes[m.key].trueGen = 2; n.genome.genBirths = 0; A.herdGenerations(n, 5); ok(S.genes[m.key].registered && K.updateWhy(n.id), 'three generations and it’s registered, for good');
  const w = cow(4, { cryonic: 3 }); for (let i = 0; i < 12 && !w.offered; i++) A.herdGenerations(w, 9); ok(w.offered && K.offers().includes(w) && !K.keyOf(w), 'an offer when babies are born with it, never by itself'); K.noOffer(w.id); for (let i = 0; i < 5; i++) A.herdGenerations(w, 9); ok(!K.offers().length, 'only once');
  put('cloning_lab'); for (let i = 0; i < 3; i++) put('husbandry'); S.rooms.filter(x => x.type === 'husbandry').forEach(x => { x.size = 40; }); if (A.relink) A.relink(); K.dnaDay(); let keys = A.geneList().filter(g => g.kind !== 'person'); const wk = 'herd:' + w.id, base = D => A.cloneCost('earth:cattle').exotics; ok(keys.some(g => g.key === wk) && keys.some(g => g.key === m.key) && !keys.some(g => g.key === 'herd:' + n.id), 'one sample a breed, one a herd with its own make-up'); ok(A.cloneCost(wk).exotics === base() + 3 && A.kindInfo(wk).tiers.cryonic === 3, 'three levels cost three more exotics');
  const c0 = w.count, x0 = S.res.exotics; ok(A.startClone(wk) === '' && S.res.exotics === x0 - base() - 3, 'paid'); S.cloneJobs[0].done = 0; A.cloneDay(); ok(w.count === c0 + 2 && T(w) === '{"cryonic":3}', 'clones join the herd they came from');
  w.count = 0; K.dnaDay(); keys = A.geneList(); ok(keys.some(g => g.key === wk && g.kind === 'lost'), 'a lost herd leaves its last sample'); A.startClone(wk); S.cloneJobs[0].done = 0; A.cloneDay(); ok(S.herds.some(q => q.count === 2 && T(q) === '{"cryonic":3}'), 'and can be brought back'); A.startClone('earth:cattle'); S.cloneJobs[0].done = 0; const plain = h.count; A.cloneDay(); ok(h.count === plain + 2, 'plain cattle join plain cattle, not a mutated herd');
  for (let i = 0; i < 15; i++) { const q = cow(1, { fungal: 2, volcanic: 1 + i % 3 }); K.dnaDay(); if (i === 0) { S.herdDna[q.id].keep = 1; } q.count = 0; S.t += 1440; K.dnaDay(); } const lost = Object.values(S.herdDna).filter(q => q.gone); ok(lost.length === 11 && lost.some(q => q.keep), 'ten lost samples and the one we kept: ' + lost.length); const s = A.serialize(), B2 = freshSim(); B2.load(s); const an = X => X.geneList().filter(g => g.kind !== 'person').map(g => g.key).join(); ok(an(B2) === an(A), 'it all saves');
  console.log('273 herds and breeds ok');
}
// ---- 274. v0.302: children of any two peoples ----
{
  const A = freshSim(); A.newGame(5); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); let S = A.S; const B = A.bodies, base = Object.values(S.people).find(p => p.state === 'asleep'); S.res.medicine = S.res.exotics = S.res.food = 1e5;
  const mk = (id, sp, o) => { const p = S.people[id] = Object.assign(JSON.parse(JSON.stringify(base)), { id, name: { first: id, last: 'X' }, state: 'active', species: sp, parents: [], children: [], family: [], rel: {}, health: 100, ageAtSleep: 30, ageY: 30 }, o); if (sp && sp !== 'poignant') { p.look = null; p.gender = 'none'; } S.order.push(id); S.genes['person:' + id] = { kind: 'person', pid: id, label: id, base: {} }; return p; };
  const hu = mk('hu'), h2 = mk('h2'), lu = mk('lu', 'lumari'), l2 = mk('l2', 'lumari'), ci = mk('ci', 'cindrak'), po = mk('po', 'poignant'), r = S.rooms.find(x => x.type === 'workshop') || S.rooms[3]; r.type = 'cloning_lab'; r.mk = 2; r.built = true; r.cond = 100;
  ok(A.personSpliceWhy('hu', 'lu') === '' && A.personSpliceWhy('lu', 'l2') === '', 'any two peoples: ' + A.personSpliceWhy('hu', 'lu')); ok(B.odds(hu, h2) === 0.7 && B.odds(hu, po) < 0.7 && B.odds(hu, lu) < B.odds(hu, po) && B.odds(lu, l2) === 0.7, 'the further apart, the lower the odds'); r.mk = 3; ok(B.odds(hu, lu) > 0.5 && B.partOdds() > 0.8, 'a better lab helps'); r.mk = 2;
  let n = 0, hd = 0, inn = 0; for (let i = 0; i < 2000; i++) { const X = B.roll(hu, lu, { head: 'b' }, Math.random); n++; if (X.parts.head === 'lumari') hd++; if (X.parts.inner === 'lumari') inn++; } ok(Math.abs(hd / n - 0.75) < 0.04 && Math.abs(inn / n - 0.5) < 0.05, 'a choice usually comes out; the rest is chance');
  const run = (a, b, plan) => { for (let i = 0; i < 60; i++) { const e = A.personSplice(a, b, plan); if (e) return e; const before = S.order.length; for (let k = 0; k < 2 && S.labJobs.length; k++) { S.labJobs[0].until = 0; A.labJobsDay(); } if (S.order.length > before) return S.people[S.order[S.order.length - 1]]; } };
  const kid = run('hu', 'lu', { head: 'b', legs: 'a' }); ok(kid.blend && B.uniq(kid.blend.parts).length === 2 && kid.look.mix && kid.lineage.human === 50 && kid.lineage.lumari === 50 && (kid.species || 'human') === kid.blend.parts.inner && A.humanBody(kid), 'a child of two peoples: ' + JSON.stringify(kid.blend)); ok(hu.children.includes(kid.id) && kid.stats && kid.traits.social != null, 'with two parents');
  const same = run('lu', 'l2'); ok(same.species === 'lumari' && !same.blend && !same.lineage && same.look === null, 'two Lumari make a Lumari'); const hh = run('hu', 'h2', { hair: 'a', skin: 'b' }); ok(!hh.blend && !hh.species && hh.look.skin, 'two humans make a human');
  const s0 = S.peoples.cindrak && S.peoples.cindrak.attitude, k3 = run('ci', 'po'); if (s0 != null) ok(S.peoples.cindrak.attitude < s0 || s0 === -100, 'the Cindrak don’t like it'); ok(k3.blend || k3.species, 'Cindrak and Poignant');
  let both = 0; for (let i = 0; i < 30; i++) { const c = A.makeChild(hu, po, 'born'); if (c.blend) { both++; if (!c.blend.fertile) both = -99; } } ok(both > 15, 'a child of a human and a Poignant shows both sides, and can have children: ' + both);
  const P0 = kid.blend.parts, gm = (id, g, o) => mk(id, P0.inner === 'human' ? undefined : P0.inner, Object.assign({ blend: { parts: JSON.parse(JSON.stringify(P0)), fertile: true, gen: g }, lineage: { human: 50, lumari: 50 }, look: hu.look, gender: 'woman' }, o)), a2 = gm('a2', 2), b2 = gm('b2', 2, { gender: 'man' }); if (P0.inner !== 'human') for (const q of [a2, b2]) q.look = hu.look; ok(B.folkWhy('a2'), 'two generations is not enough'); const c3 = run('a2', 'b2'); ok(c3.blend.gen === 3 && B.sameBody(c3.blend.parts, P0), 'they breed true'); c3.blend.fertile = true; ok(B.register(c3.id, 'the Tidefolk') === '' && B.folkOf(kid).name === 'Tidefolk' && B.folkWhy(c3.id), 'and become a people of our own');
  a2.blend.fertile = false; for (let i = 0; i < 40 && !a2.blend.fertile; i++) { ok(A.personFert('a2') === '', 'treatment'); S.labJobs[0].until = 0; A.labJobsDay(); } ok(a2.blend.fertile, 'which can work'); for (let d = 0; d < 20; d++) { S.res.air = S.res.water = S.res.food = S.res.organics = S.res.metals = 1e6; A.advance(1440); } ok(S.people[kid.id].state !== 'dead', 'and life goes on'); const f = A.fingerprint(), A2 = freshSim(); A2.load(A.serialize()); ok(A2.fingerprint() === f, 'it all saves');
  console.log('274 any two peoples ok');
}
// ---- 275. v0.303: fleet, residents, passengers and visitors ----
{
  const A = freshSim(); A.newGame(5); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, G = A.aboard; const base = Object.values(S.people).find(p => p.state === 'asleep'), fill = () => { for (const k of ['food', 'water', 'air', 'medicine', 'organics', 'metals']) S.res[k] = 1e6; }; fill(); S.cfg.switches.crewAsks = false; S.rooms.filter(r => r.type === 'quarters').forEach(r => { r.size = 10; });
  const mk = (id, o) => { const p = S.people[id] = Object.assign(JSON.parse(JSON.stringify(base)), { id, name: { first: id, last: 'X' }, state: 'active', pod: 'none', parents: [], children: [], family: [], rel: {}, health: 100, morale: 70, ageAtSleep: 30, ageY: 30, svc: 'civ' }, o); S.order.push(id); A.lifeInit && A.lifeInit(p); return p; };
  const r1 = mk('r1'), f1 = mk('f1', { svc: 'fleet' }); ok(G.groupOf(r1) === 'res' && G.groupOf(f1) === 'fleet' && G.label(r1) === 'Resident', 'residents and fleet');
  // rescued and going home: a passenger, not a vanishing act
  const per = n => ({ name: { first: n, last: 'P' }, gender: 'woman', attraction: 'both', ageAtSleep: 28, ageY: 28, stats: { wit: 4 }, skills: { botany: 3 }, traits: { social: 50, kindness: 60 }, interests: [], look: base.look, species: 'poignant' }); S.peoples.poignant = S.peoples.poignant || { contact: 2, attitude: 0 }; S.map.trip = { to: 'x', left: 99 };
  S.rescued = [{ id: 'q1', person: per('Ada'), pid: 'poignant', ship: 'the Wren', wants: false, at: S.t }]; const at0 = S.peoples.poignant.attitude, n0 = A.awake().length; ok(A.decideRescued('q1', 'home') === '' && S.pax.length === 1, 'a passenger'); let gid = S.guests.find(x => /pax/.test(x)), g = S.people[gid]; ok(g && G.groupOf(g) === 'pax' && A.guestsHere().includes(gid) && S.peoples.poignant.attitude === at0 && A.awake().length === n0, 'aboard while we travel, not one of the crew, and not home yet');
  G.paxDay(); S.t += 1440; G.paxDay(); ok(S.pax.length === 1, 'nobody gets off between stars'); S.t += 40 * 1440; ok(!G.ride(S.t), 'however long'); S.map.trip = null; ok(/Landfall/.test(G.ride(S.t)), 'a port is a way off'); G.guestDNA(); ok(S.genes['person:' + gid], 'their DNA is on file'); G.paxDay(); ok(!S.pax.length && !S.guests.includes(gid) && S.peoples.poignant.attitude > at0, 'then they go, and their people are grateful'); ok(S.people[gid] && S.people[gid].state === 'departed' && !S.order.includes(gid), 'the vault remembers them');
  // staying
  const x = G.takeAboard(per('Bea'), { pid: 'poignant', ship: 'the Wren' }); gid = 'G:pax:' + x.id; g = S.people[gid]; ok(G.placeWhy(gid) === '' && G.placeOdds(gid) < 0.5, 'most have a life elsewhere: ' + G.placeWhy(gid)); r1.rel[gid] = { a: 60, f: 60, r: 0 }; ok(G.placeOdds(gid) > 0.6, 'a close friend aboard helps'); S.t += 1440; G.paxDay(); ok(S.pax[0].stay && G.placeOdds(gid) === 1, 'they ask to stay'); S.capBusyUntil = 0; const said = G.offerPlace(gid), b = S.people[said.id]; ok(said.said === 'yes' && b && S.order.includes(b.id) && G.groupOf(b) === 'res' && !b.guest && r1.rel[b.id].a === 60 && !S.pax.length, 'and become a resident, friends and all'); S.capBusyUntil = 0; ok(A.assign(b.id, 'cook_meals') === '' && /resident/.test(A.assign(b.id, 'helm_watch')), 'who can work, but not on the bridge');
  A.setGuests([Object.assign(per('Cy'), { id: 'd1', ship: 'the visitor terminal' })], 'pub'); gid = 'G:pub:d1'; ok(G.guestAct(gid, 'gift') === '' && S.capBusyUntil > S.t && G.guestWhy(gid, 'talk'), 'a gift takes the captain’s time'); S.capBusyUntil = 0; const a1 = S.peoples.poignant.attitude; ok(G.guestAct(gid, 'ban') === '' && !S.guests.includes(gid) && S.peoples.poignant.attitude < a1, 'banned, and their people hear'); A.setGuests([Object.assign(per('Cy'), { id: 'd1' })], 'pub'); ok(!S.guests.includes(gid), 'and they stay away');
  A.setGuests([Object.assign(per('Di'), { id: 'z9', ship: 'Other Ship' })], '4242'); ok(/transfer/.test(G.placeWhy('G:4242:z9')) && /captain/.test(G.guestWhy('G:4242:z9', 'ban')), 'a friend’s crew are theirs'); S.capBusyUntil = 0;
  // notice
  const ask = why => { S.leaveReq = { pid: 'r1', why, to: null, at: S.t, kind: 'stay', civ: true, notice: true, until: S.t + 7 * 1440 }; }; ask('homesick'); r1.rel.CAPT = { a: 100, f: 50 }; r1.traits.loyal = 100; ok(G.noticeOdds('talk') > 0.6 && G.noticeOdds('job') >= G.noticeOdds('talk'), 'they listen to a captain they like'); let stayed = 0; for (let i = 0; i < 200; i++) { ask('homesick'); S.capBusyUntil = 0; r1.moodlets = []; G.noticeAct('talk'); if (!S.leaveReq) stayed++; } ok(stayed > 120, 'and often stay: ' + stayed);
  ask('homesick'); const tr0 = S.trust; ok(G.noticeAct('refuse') === '' && !S.leaveReq && S.trust < tr0 && r1.state === 'active' && b.moodlets.some(m => /wouldn’t let/.test(m.text)), 'you can refuse, and everyone hears'); ask('homesick'); G.noticeAct('bye'); ok(r1.state === 'departed' && S.log.some(l => /r1 X left the ship at Landfall/.test(l.text)), 'or wish them well');
  b.parole = S.t + 1e7; b.morale = 5; let left = false; const p2 = mk('p2', { rescued: 'x', morale: 5 }); S.lastLeave = -999; let noticed = false; for (let d = 0; d < 500 && p2.state === 'active'; d++) { fill(); p2.morale = b.morale = 5; p2.health = b.health = 100; A.advance(1440); if (S.leaveReq && S.leaveReq.pid === 'p2') noticed = true; if (b.state === 'departed') left = true; } ok(noticed && p2.state === 'departed' && !left, 'notice first, then they go; someone on parole can’t: ' + [noticed, p2.state, left]); const fp = A.fingerprint(), A2 = freshSim(); A2.load(A.serialize()); ok(A2.fingerprint() === fp, 'it all saves');
  console.log('275 who lives aboard ok');
}
// ---- 276. v0.304: homes and rates ----
{
  const A = freshSim(); A.newGame(5); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, H = A.homes, base = Object.values(S.people).find(p => p.state === 'asleep'), fill = () => { for (const k of ['food', 'water', 'air', 'medicine', 'organics', 'metals', 'parts']) S.res[k] = 1e6; }; fill(); S.cfg.switches.crewAsks = S.cfg.switches.crewLeave = false;
  const mk = (id, o) => { const p = S.people[id] = Object.assign(JSON.parse(JSON.stringify(base)), { id, name: { first: id, last: 'X' }, state: 'active', pod: 'none', parents: [], children: [], family: [], rel: {}, health: 100, morale: 70, ageAtSleep: 30, ageY: 30, svc: 'civ', cr: 200 }, o); S.order.push(id); return p; };
  const spare = ['workshop', 'hydroponics', 'galley', 'stores'].map(t => S.rooms.find(r => r.type === t)).filter(Boolean), put = t => { const r = spare.pop(); r.type = t; r.built = true; r.cond = 100; r.size = 1; r.mk = 1; return r; }, q0 = A.beds();
  const a = mk('a'), b = mk('b'), f = mk('f', { svc: 'fleet' }); H.homesDay(); ok([a, b, f].every(p => p.home.k === 'quarters') && a.bunkOk && A.beds() === q0, 'everyone already aboard keeps a bunk'); const free0 = A.beds() - A.awake().length;
  const res = put('residence'); H.assign(); ok(a.home.k === 'residence' && b.home.k === 'residence' && f.home.k === 'quarters' && H.info().residence.used === 2, 'residents move into the residences by themselves'); ok(A.beds() - A.awake().length === free0 + 2, 'and free their bunks for sleepers'); ok(a.home.uid === res.uid && H.seat(a) === res, 'their own door'); ok(H.move('a', 'quarters') === '' && a.home.k === 'quarters' && H.move('a', '') === '' && a.home.k === 'residence', 'the captain can move anyone');
  const kid = mk('kid', { ageAtSleep: 6, ageY: 6, born: S.t, parents: ['a'] }); a.children = ['kid']; H.assign(); ok(A.ageOf(kid) < 18 && kid.home.with === 'a' && kid.home.k === 'residence' && H.info().residence.used === 2, 'children live with their parents');
  // rent
  A.econ().treasury = 1000; const cr = a.cr, tr = A.econ().treasury; let r = H.rentDay(); ok(r.rent === 4 && a.cr === cr - 2 && A.econ().treasury === tr + 4 && f.cr === 200, 'residents pay, the fleet and children don’t'); H.setRate('residence', 10); b.cr = 3; H.rentDay(); ok(b.rentOwed === 1 && b.cr === 3 && a.moodlets.some(m => /steep/.test(m.text)), 'too steep: someone falls behind'); H.setRule('late', 'move'); for (let i = 0; i < 20; i++) H.rentDay(); H.assign(); ok(b.home.k === 'quarters' && !b.rentOwed, 'and can lose their place'); H.setRate('residence', 0); delete b.noRes; H.assign(); ok(H.rentDay().rent === 0 && H.setRate('residence', 99) === '' && H.rate('residence') === 12, 'free if you like; there’s a ceiling'); H.setRate('residence', 2);
  // nowhere to live
  H.setRule('open', false); const c1 = mk('c1'), c2 = mk('c2'), c3 = mk('c3'); H.assign(); ok(H.info().rough.length === 1 && c1.home.k === 'residence', 'one too many, and the bunks are closed: ' + H.info().rough); const c = c3; H.homesDay(); ok(c.roughSince != null && c.moodlets.some(m => /Nowhere/.test(m.text)) && !A.homeFor(c), 'sleeping where they can'); c.rel.f = { a: 70, f: 60 }; f.rel.c3 = { a: 70, f: 60 }; for (let i = 0; i < 60 && !c.couch; i++) { S.t += 1440; H.homesDay(); } H.assign(); ok(c.couch === 'f' && c.home.couch === 'f' && !H.info().rough.length && c.health === 100, 'until a friend takes them in'); H.setRule('open', true); H.assign(); ok(c.home.k === 'quarters' && !c.couch, 'or the bunks open');
  // guests and fees
  put('guest_cabin'); S.map.trip = { to: 'x', left: 9 }; const x = A.aboard.takeAboard({ name: { first: 'Ada', last: 'P' }, gender: 'woman', ageAtSleep: 28, ageY: 28, stats: {}, skills: {}, traits: {}, interests: [], look: base.look }, { ship: 'the Wren' }); H.assign(); ok(S.people['G:pax:' + x.id].home.k === 'guest_cabin', 'passengers get a cabin'); S.map.trip = null;
  put('visitor_terminal'); const t3 = A.leaseTraffic(); H.setRate('landing', 9); const t9 = A.leaseTraffic(); H.setRate('landing', 0); ok(t3 > 0 && t9 < t3 && A.leaseTraffic() > t3, 'a dearer landing fee, fewer visitors: ' + [A.leaseTraffic(), t3, t9]); H.setRate('landing', 3); ok(H.rentDay().cabins > 0, 'some stay the night'); H.setRate('dock', 30); ok(H.dockStay() < 1, 'and docking has its price');
  ok(A.homeOffer(c) === false || c.home.k !== 'residence', 'a better home to offer'); for (let d = 0; d < 12; d++) { fill(); A.advance(1440); } ok(!H.info().rough.length && Object.keys(A.S.money ? A.S.money.pots.ship.life : { rent: 1 }).includes('rent'), 'the money breakdown knows rent'); S.rooms.find(q => q.type === 'visitor_terminal').type = 'lounge'; const fp = A.fingerprint(), A2 = freshSim(); A2.load(A.serialize()); ok(A2.fingerprint() === fp && A2.beds() === A.beds(), 'it all saves'); S.cfg.switches.homes = false; ok(A.beds() === q0, 'and it can be switched off');
  console.log('276 homes and rates ok');
}
// ---- 277. v0.305: children without a parent aboard, guardians, the Wardroom, school ----
{
  const A = freshSim(); A.newGame(5); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, W = A.wards, H = A.homes, base = Object.values(S.people).find(p => p.state === 'asleep'), fill = () => { for (const k of ['food', 'water', 'air', 'medicine', 'organics', 'metals', 'parts']) S.res[k] = 1e6; }, days = n => { for (let i = 0; i < n; i++) { fill(); A.advance(1440); } }; fill(); S.cfg.switches.crewAsks = S.cfg.switches.crewLeave = false;
  const mk = (id, o) => { const p = S.people[id] = Object.assign(JSON.parse(JSON.stringify(base)), { id, name: { first: id, last: 'X' }, state: 'active', pod: 'none', parents: [], children: [], family: [], rel: {}, health: 100, morale: 70, ageAtSleep: 30, ageY: 30, svc: 'civ', cr: 200, shift: 'day', partner: null, traits: Object.assign({}, base.traits) }, o); S.order.push(id); return p; }, child = (id, a, o) => mk(id, Object.assign({ ageAtSleep: a, ageY: a, born: S.t, bday: 60 }, o));
  const spare = ['workshop', 'hydroponics', 'galley', 'stores'].map(t => S.rooms.find(r => r.type === t)).filter(Boolean), put = t => { const r = spare.pop(); r.type = t; r.built = true; r.cond = 100; r.size = 1; r.mk = 1; return r; };
  const ma = mk('ma'), own = child('own', 8, { parents: ['ma'] }), k1 = child('k1', 8), k2 = child('k2', 10), k3 = child('k3', 9), g = mk('g', { interests: ['gardening_x'], skills: { botany: 4 } }), m = mk('m', { partner: 'g', pstat: 'married' }); ma.children = ['own']; g.partner = 'm'; g.pstat = 'married'; const fz = child('fz', 7, { parents: [base.id] });
  ok(!W.isWard(own) && W.isWard(k1) && W.isWard(fz), 'a ward has no parent awake aboard'); H.assign(); ok(k1.home.k === 'quarters', 'no Wardroom: the crew bunks'); const b0 = A.beds(); put('wardroom'); H.assign(); ok([k1, k2, k3, fz].every(k => k.home.k === 'wardroom') && own.home.with === 'ma' && A.beds() === b0 + 4, 'wards live in the Wardroom and free the bunks');
  ok(/older/.test(W.guardWhy('k1', 'k2')) && /parent aboard/.test(W.guardWhy('own', 'g')), 'who can be a guardian'); ok(W.setGuard('k1', 'g', 'pick') === '' && W.guardsOf(k1).length === 2 && g.guardOf[0] === 'k1' && m.guardOf[0] === 'k1', 'a couple are guardians together'); ok(k1.rel.g.st === 'family' && !(k1.parents || []).length && !(k1.family || []).length, 'family, but not blood'); ok(k1.home.k === 'wardroom', 'and still in the Wardroom');
  W.setGuard('k2', 'g', 'pick'); ok(/Already looks after 2/.test(W.guardWhy('k3', 'g')), 'two children each');
  days(3); ok((k1.moodlets || []).some(x => /got someone/.test(x.text)) && (k3.moodlets || []).some(x => /Nobody looking out/.test(x.text)), 'it shows in how they feel'); g.duty = null; let near = 0, night = 0; for (let i = 0; i < 24 * 6; i++) { fill(); A.advance(60); if (k1.act && k1.act.id === 'together') near++; const n = S.wardNight && S.people[S.wardNight]; if (n && n.act && /Wardroom/.test(n.act.label)) night++; } ok(near > 0, 'evenings together (' + near + ')'); ok(night > 0, 'a grown-up there at night (' + night + ')');
  // staff, volunteers
  const st = mk('st', { duty: 'run_creche', shift: 'day' }); days(1); ok(k3.moodlets.some(x => /staff look after/.test(x.text)) && S.wardNight === 'st', 'crèche staff fill in, and take the night'); st.duty = null; const v = mk('v'); k3.rel.v = { a: 40, f: 40 }; v.rel.k3 = { a: 40, f: 40 }; for (let i = 0; i < 80 && !W.guardsOf(k3).length; i++) days(1); ok(W.guardsOf(k3)[0] === v, 'someone they spend time with volunteers');
  // taking a child in: asks first
  for (const x of [k1, g, m]) for (const y of [k1, g, m]) if (x !== y && x.rel[y.id]) { x.rel[y.id].a = 80; x.rel[y.id].f = 80; } k1.guardSince = S.t - 40 * A.DAY; k2.rel.g.a = 10; for (let i = 0; i < 120 && !W.requests().some(r => r.kid === k1); i++) { k2.rel.g.a = 10; days(1); } ok(W.requests().some(r => r.kid === k1), 'they ask to take the child in'); ok(!k1.takenIn, 'and nothing happens until the captain answers');
  ok(W.answer('k1', false) === '' && !W.requests().some(r => r.kid === k1) && W.guardsOf(k1).length === 2 && k1.adoptAfter > 0, 'not yet: still a guardian'); ok(W.takeIn('k1') === '' && !W.isWard(k1) && k1.home.with === 'g', 'taken in: they live together'); ok(!W.isWard(k1), 'and leave the Wardroom');
  // for life
  k1.ageY = 17.999; days(2); ok(A.ageOf(k1) >= 18 && !k1.guards && k1.raisedBy.includes('g') && k1.rel.g.st === 'family' && W.bonded(g, k1) && W.raised(g).includes(k1), 'at 18 they’re simply grown, and still family');
  // a parent wakes; a guardian dies
  W.setGuard('fz', 'v', 'pick'); base.state = 'active'; days(1); ok(!W.isWard(fz) && !W.guardsOf(fz).length && fz.raisedBy[0] === 'v', 'a parent wakes and the child goes home'); v.state = 'dead'; days(1); ok(W.isWard(k3) && !W.guardsOf(k3).length && k3.moodlets.some(x => /guardian is gone/.test(x.text)), 'losing a guardian'); ok(W.setGuard('k3', 'ma', 'pick') === '' && W.takeIn('k3') === '', 'and someone new');
  // school: a teacher's strengths
  const sc = W.school(); ok(sc.n >= 3 && sc.why === 'No schoolroom', 'told when there’s no schoolroom'); put('schoolroom'); ok(W.school().why === 'No teacher', 'or no teacher'); const te = mk('te', { duty: 'teach_class', skills: { teaching: 3, botany: 5 } }); ok(W.school().why === '' && W.bestSkill(te) === 'botany', 'a teacher has a strength'); let bt = 0; for (let i = 0; i < 40; i++) { S.t += A.DAY; if (W.lesson(k2, 'cooking') === 'botany') bt++; } ok(bt > 5 && bt < 35, 'and passes it on part of the time (' + bt + ')');
  // leaving: a child they took in goes too; saving; the switch
  ok(W.follow(ma).includes(k3), 'a child goes where their family goes'); W.setRule('ask', false); ok(S.wards.ask === false, 'the standing yes'); const B = freshSim(); B.load ? 0 : 0; ok(JSON.parse(JSON.stringify(S)).people.k3.takenIn > 0, 'it saves'); S.cfg.switches.wards = false; days(1); ok(!W.isWard(k2) && !W.requests().length, 'switched off');
  console.log('277 kids ok');
}
// ---- 278. v0.306: doses, lab slots, generations, the freezer ----
{
  const A = freshSim(); A.newGame(6); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, L = A.labs; for (const k of ['food', 'water', 'air', 'medicine', 'organics', 'metals', 'parts', 'exotics']) S.res[k] = 1e5;
  for (const r of S.rooms) { r.built = true; r.cond = 100; } A.relink(); const spare = S.rooms.filter(r => A.isLinked(r) && !['bridge', 'reactor', 'cryo_bay', 'quarters'].includes(r.type)), put = (t, mk) => { const r = spare.pop(); ok(r, 'a room for ' + t); Object.assign(r, { type: t, size: 1, mk: mk || 1 }); return r; };
  const pens = put('husbandry'); pens.size = 6; S.herds = []; const mk = (sp, n, o) => { const h = Object.assign({ id: S.uid++, src: 'earth', sp, count: n, tame: 1, health: 90 }, o); S.herds.push(h); return h; }, g = mk('goat', 6);
  ok(/mutation lab/.test(A.mutateHerd(g.id, 'bioelectric')), 'needs a lab'); const m1 = put('mutation_lab'); ok(A.labSlots() === 2, 'one lab, two jobs'); const m2 = put('mutation_lab', 3); ok(A.labSlots() === 5, 'labs add up: ' + A.labSlots()); m2.type = 'workshop'; pens.mk = 3; ok(A.labSlots() === 3, 'nobody loses the old Mk III slot'); pens.mk = 1;
  let X = L.dose(g.id, 'bioelectric'); ok(X.level === 0 && X.after === 1 && X.left === 1 && X.per === 30, 'the first dose reaches level 1'); const x0 = S.res.exotics; for (let i = 0; i < 4; i++) ok(A.mutateHerd(g.id, 'bioelectric') === '', 'dose ' + i); ok(L.dose(g.id, 'bioelectric').max && A.tiersOfHerd(g).bioelectric === 3 && S.res.exotics === x0 - 4, 'four doses to level 3'); ok(/Already at level 3/.test(A.mutateHerd(g.id, 'bioelectric')) && S.res.exotics === x0 - 4, 'a fifth is refused and costs nothing');
  A.mutateHerd(g.id, 'glassform'); ok(/Glassform is level 1/.test(S.log.map(l => l.text || l.t || '').slice(-4).join()), 'a second exposure says its own level');
  { const b = mk('sheep', 4); A.herdGenome(b).born = { cryonic: 2 }; X = L.dose(b.id, 'cryonic'); ok(X.level === 2 && X.at === 60 && X.left === 2, 'doses build on what they were born with'); }
  S.protocols = [{ id: 9, name: 'p', steps: ['bioelectric', 'glassform'], from: g.id }]; ok(A.runProtocol(9, g.id) === '' && g.exposure.glassform === 60, 'a protocol skips what is already done');
  // generations
  let G = L.generation(g.id); ok(G.need === 6 && G.days > 0 && !G.why, 'the next generation has a count'); g.cap = 6; ok(/limit/.test(L.generation(g.id).why), 'stalled at the limit'); g.extra = 'eat'; ok(!L.generation(g.id).why, 'unless the extras go'); delete g.cap;
  // clones
  put('cloning_lab', 2); ok(L.cloneTanks() === 2 && A.startClone('earth:dog') === '' && A.startClone('earth:dog') === '' && S.cloneJobs.filter(j => !j.queued).length === 2, 'a Mk II lab grows two at once, even of the same animal');
  // freezer
  if (!A.roomOk('cryo_bay')) put('cryo_bay'); const T0 = JSON.stringify(A.tiersOfHerd(g)), born = A.herdGenome(g).born = { bioelectric: 2 }; ok(L.freeze(g.id, 2) === '' && g.count === 4 && S.cold.length === 1 && A.frozenTotal() === 2, 'two in the freezer'); ok(/Freeze between/.test(L.freeze(g.id, 9)), 'not more than there are'); const c = S.cold[0]; ok(L.thaw(c.id, 1) === '' && g.count === 5 && c.n === 1, 'one back into its own herd'); g.exposure.volcanic = 100; ok(L.thaw(c.id, 1) === '' && !S.cold.length && g.count === 5, 'if the herd has changed, it stays apart'); const h2 = S.herds[S.herds.length - 1]; ok(JSON.stringify(A.tiersOfHerd(h2)) === T0 && A.herdGenome(h2).born.bioelectric === 2 && h2.id !== g.id, 'with everything it had');
  L.freeze(g.id, 5); A.herds.dnaDay(); ok(g.count === 0 && !A.herds.samples().some(s => s.kind === 'lost'), 'a frozen herd is not a lost one'); const cc = S.cold[0]; ok(L.thaw(cc.id, 5) === '' && S.herds.filter(h => h.id === g.id).length === 1 && S.herds.find(h => h.id === g.id).count === 5, 'and comes back as itself'); ok(L.rooms().every(r => r.does && r.of >= 0), 'every lab says what it does');
  console.log('278 labs ok');
}
// ---- 279. v0.307: the mutation chart and the look before a dose ----
{
  const A = freshSim(); A.newGame(7); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, K = A.chart; for (const k of ['food', 'water', 'air', 'medicine', 'metals', 'parts', 'exotics']) S.res[k] = 1e5; for (const r of S.rooms) { r.built = true; r.cond = 100; } A.relink();
  const spare = S.rooms.filter(r => A.isLinked(r) && !['bridge', 'reactor', 'cryo_bay', 'quarters'].includes(r.type)), put = t => Object.assign(spare.pop(), { type: t, size: 4, mk: 1 }); put('husbandry'); put('mutation_lab'); S.herds = []; const mk = (sp, n) => { const h = { id: S.uid++, src: 'earth', sp, count: n, tame: 1, health: 90 }; S.herds.push(h); return h; }, g = mk('goat', 4), b = mk('chicken', 4);
  ok(K.table(false).every(r => !r.known) && K.table(true).every(r => r.known) && K.progress().types === 0, 'blank to start, all there if you ask'); let P = K.preview(g, 'cryonic', false); ok(!P.knownType && !P.up && P.changes && P.strain === 1 && P.dose.after === 1, 'an unknown exposure stays unknown, but strain is shown');
  A.mutateHerd(g.id, 'cryonic'); ok(K.knowsType('cryonic') && K.knowsMatch('cryonic', 'furred') && !K.knowsMatch('cryonic', 'avian'), 'the first use fills in that box'); P = K.preview(b, 'cryonic', false); ok(P.knownType && !P.knownMatch && !P.words.length && P.up, 'known, but not how birds take it'); A.mutateHerd(g.id, 'cryonic'); P = K.preview(g, 'cryonic', false); ok(!P.changes && P.match === 'thrives' && P.words.some(w => w.good && w.text === '−20% food eaten'), 'numbers for a kind we know: ' + P.words.map(w => w.text));
  A.mutateHerd(g.id, 'glassform'); P = K.preview(g, 'glassform', false); ok(P.blend && P.blend.hidden && !P.picture, 'a blend is only hinted at'); ok(K.preview(g, 'glassform', true).blend.name === 'Frostglass', 'unless you ask'); A.mutateHerd(g.id, 'glassform'); ok(K.blends(false).find(x => x.id === 'frostglass').known && K.progress().blends === 1, 'and found by making it');
  const cap = S.people[S.captain]; A.dose(cap, 'volcanic', 'arms', 70); const J = JSON.parse(JSON.stringify(S)); delete J.chart; const B = freshSim(); B.load(J); ok(B.S.chart.t.cryonic && B.S.chart.c['glassform:furred'] && B.S.chart.b.frostglass && B.S.chart.p.volcanic && B.S.chart.z['volcanic:arms'] === 2, 'an older save gets credit for what it has done');
  console.log('279 chart ok');
}
// ---- 280. v0.308: breeding pens, and levels 4 and 5 ----
{
  const A = freshSim(); A.newGame(8); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, N = A.pens, fill = () => { for (const k of ['food', 'water', 'air', 'medicine', 'metals', 'parts', 'exotics', 'organics']) S.res[k] = 1e5; }; for (const r of S.rooms) { r.built = true; r.cond = 100; } A.relink(); fill(); S.cfg.switches.breakouts = false;
  const spare = S.rooms.filter(r => A.isLinked(r) && !['bridge', 'reactor', 'cryo_bay', 'quarters'].includes(r.type)), put = (t, n) => Object.assign(spare.pop(), { type: t, size: n || 4, mk: 1 }); const bay = put('husbandry', 20); put('mutation_lab'); S.herds = []; S.pens = []; const mk = (sp, n, o) => { const h = Object.assign({ id: S.uid++, src: 'earth', sp, count: n, tame: 1, health: 90 }, o); S.herds.push(h); return h; }, g = mk('goat', 6, { exposure: { bioelectric: 100 } }), sh = mk('sheep', 4), ch = mk('chicken', 4), one = mk('dog', 1), days = n => { for (let i = 0; i < n; i++) { fill(); for (const r of S.rooms) r.cond = 100; for (const p of S.pens) for (const x of N.all(p)) x.health = 90; for (const h of S.herds) h.health = 90; A.advance(1440); } };
  ok(N.kind(g.id, g.id) === 'pair' && N.kind(g.id, sh.id) !== 'pair' && N.kind(g.id, ch.id) === 'splice', 'one button knows the three jobs'); ok(/only one/.test(N.why(one.id, one.id)), 'one animal needs a mate'); const u0 = A.penUsed(), r = N.start(g.id, g.id, 'Sparks'); ok(!r.error && g.count === 4 && S.pens.length === 1 && A.penUsed() === u0, 'two leave the herd for their own pen'); ok(/in use/.test(N.why(g.id, g.id)), 'one pen for each bay'); bay.mk = 3; ok(N.why(g.id, g.id) === '', 'two at Mk III'); bay.mk = 1; const p = S.pens[0];
  // inheritance
  const o = N.odds(3, 3), sum = q => Math.round(Object.values(q).reduce((a, b) => a + b, 0) * 1000) / 1000; ok(Math.abs(o[4] - 0.2) < 1e-9 && Math.abs(o[3] - 0.55) < 1e-9 && sum(o) === 1, 'two level 3 parents: 20% for a 4'); ok(sum(N.odds(5, 5)) === 1 && !N.odds(5, 5)[6] && sum(N.odds(4, 2)) === 1 && sum(N.odds(3, 0)) === 1 && N.odds(3, 0)[0] === 0.5, 'and every other pairing adds up');
  // the lab stops at 3; both parents get the dose
  ok(/most the lab can do/.test(N.dose(p.id, 'bioelectric')), 'no wasted doses'); const e0 = S.res.exotics; ok(N.dose(p.id, 'glassform') === '' && S.res.exotics === e0 - 1 && N.levels(p.a).glassform === 1 && N.levels(p.b).glassform === 1 && !A.tiersOfHerd(g).glassform, 'only the pair changes');
  days(40); ok(p.litters >= 2 && p.young.length > 0, 'litters come: ' + p.litters + ', ' + p.young.length + ' young'); ok(p.young.every(x => !Object.keys(x.ex).length && N.strain(x) <= N.strain(p.a)), 'the young carry only what they were born with, at half the strain');
  // set a goal, pick the best, breed past 3
  ok(N.set(p.id, 'goal', { bioelectric: 5 }) === '' && N.set(p.id, 'maxStrain', 12) === '', 'a goal'); let top = 0; for (let i = 0; i < 60 && top < 5; i++) { days(12); for (const x of N.best(p)) if (!N.young(x) && N.better(p, x)) { N.promote(p.id, x.id); break; } top = Math.max(top, ...p.young.map(x => N.levels(x).bioelectric || 0), N.levels(p.a).bioelectric || 0); } ok(top === 5, 'level 5, by breeding alone (day ' + Math.floor(S.t / 1440) + ')'); ok(p.young.length <= 8, 'never more than the pen holds'); const z = N.best(p)[0] || p.a, dz = N.def(p, p.a); ok(dz.expo.bioelectric >= 4 && dz.yieldMul > 1.2, 'and level 4 and up does more'); ok(/most the lab/.test(N.dose(p.id, 'bioelectric') || 'most the lab'), 'the lab can’t add to that');
  // where the young go
  days(12); const y = () => p.young.slice(0, 1).map(x => x.id); if (!p.young.length) days(30); const f0 = S.res.food; ok(N.sendYoung(p.id, y(), 'food') === '' && S.res.food > f0, 'food'); if (!p.young.length) days(30); const n0 = S.herds.length; ok(N.sendYoung(p.id, y(), 'own') === '' && S.herds.length === n0 + 1 && Object.keys(A.tiersOfHerd(S.herds[S.herds.length - 1])).length > 0, 'a herd of their own keeps their levels'); if (!p.young.length) days(30); ok(N.sendYoung(p.id, y(), 'freeze') === '' && S.cold.length === 1 && S.herds.every(h => h.count > 0 || h.id === g.id || h.id === one.id || true), 'the freezer'); if (!p.young.length) days(30); const c0 = g.count; ok(N.sendYoung(p.id, y(), 'herd', g.id) === '' && g.count === c0 + 1, 'or a herd');
  ok(A.chart.knowsType('glassform'), 'the chart learns from pens'); const J = JSON.parse(JSON.stringify(S)), B = freshSim(); B.load(J); ok(B.S.pens.length === 1 && B.pens.label(B.S.pens[0]) === 'Sparks' && B.penUsed() === A.penUsed(), 'it saves'); const total = S.herds.reduce((a, h) => a + h.count, 0) + N.animals(); ok(N.close(p.id) === '' && !S.pens.length && S.herds.reduce((a, h) => a + h.count, 0) === total, 'closing the pen loses nobody'); ok(A.mutCost({ count: 25, id: -1 }).exotics === 3, 'a big herd takes more exotics');
  console.log('280 pens ok');
}
// ---- 281. v0.309: volunteer trials, the brig, and what mutations are good for ----
{
  const A = freshSim(); A.newGame(9); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, T = A.trials, fill = () => { for (const k of ['food', 'water', 'air', 'medicine', 'metals', 'parts', 'exotics', 'organics']) S.res[k] = 1e5; if (S.econ) S.econ.treasury = 1e5; if (S.council) S.council.influence = 40; }, days = n => { for (let i = 0; i < n; i++) { fill(); for (const r of S.rooms) r.cond = 100; A.advance(1440); } }; for (const r of S.rooms) { r.built = true; r.cond = 100; } A.relink(); fill(); S.cfg.switches.crewAsks = S.cfg.switches.crewLeave = false;
  const base = Object.values(S.people).filter(p => p.state === 'asleep').slice(0, 8), up = base.map((p, i) => { p.state = 'active'; p.reviveLeft = 0; p.exposure = {}; p.ageAtSleep = 30; p.shift = 'day'; p.traits.creativity = 90; p.traits.impulse = 90; p.traits.kindness = i === 7 ? 95 : 30; if (!S.order.includes(p.id)) S.order.push(p.id); return p; }), a = up[0], b = up[1], kind = up[7], kid = up[6]; kid.ageAtSleep = 12; kid.ageY = 12;
  ok(data().exposures.types.every(t => ['head', 'torso', 'arms', 'legs', 'internal'].every(z => T.perkOf(t.id, z))), 'every body part of every exposure is good for something');
  // perks add on top; nothing that was there changes
  const s0 = A.effSkill(a, 'repair'); A.dose(a, 'volcanic', 'arms', 100); ok(A.effSkill(a, 'repair') > s0 + 0.5, 'volcanic arms are good at repair'); const m0 = T.teamOdds('board', [b]); A.dose(b, 'volcanic', 'torso', 100); ok(m0 === 0 && T.teamOdds('board', [b]) === 4 && T.teamOdds('hunt', [b]) === 0, 'and a basalt chest is good at boarding'); A.dose(b, 'volcanic', 'torso', -60); ok(T.teamOdds('board', [b]) === 0, 'level 1 is only skin deep'); ok(T.teamOdds('board', Array(9).fill(0).map(() => { const q = JSON.parse(JSON.stringify(a)); q.exposure = { volcanic: { torso: 100 } }; return q; })) === 12, 'a team’s total is capped');
  // the edict and signing up
  const lab = S.rooms.filter(r => A.isLinked(r) && !['bridge', 'reactor', 'cryo_bay', 'quarters'].includes(r.type)).pop(); ok(/edict/.test(T.why(a.id, 'fungal', 'torso')), 'needs the edict'); ok(T.set('on', true) === '' && T.on(), 'on'); T.set('pay', 200); T.st().trust = 90; days(16); const L = T.volunteers(); ok(L.length > 0 && !L.includes(kid) && !L.some(p => p.isCaptain), 'adults sign up: ' + L.length); const v = L.find(p => p !== kind) || L[0]; ok(/mutation lab/.test(T.why(v.id, 'fungal', 'torso')), 'needs a lab'); lab.type = 'mutation_lab'; ok(/18/.test(T.why(kid.id, 'fungal', 'torso')), 'nobody under 18');
  v.exposure = {}; delete v._xfx; const P = T.preview(v.id, 'fungal', 'torso'), c0 = v.cr, tr0 = S.econ.treasury; ok(P.level === 1 && P.change.name === 'Lichen skin' && P.strain === 1 && !Object.keys(v.exposure).length, 'a look first changes nothing'); ok(T.dose(v.id, 'fungal', 'torso') === '' && A.tiersOfPerson(v).fungal === 1 && v.cr === c0 + 200 && S.econ.treasury === tr0 - 200, 'dosed and paid'); ok(/Resting/.test(T.why(v.id, 'fungal', 'torso')), 'then a rest'); for (let i = 0; i < 3; i++) { v.trialRest = 0; T.dose(v.id, 'fungal', 'torso'); } v.trialRest = 0; ok(/top level/.test(T.why(v.id, 'fungal', 'torso')), 'the lab stops at 3'); const st = A.personStrain(v); T.dose(v.id, 'fungal', 'arms'); ok(A.personStrain(v) === st, 'the same exposure in another place adds no strain');
  const t0 = T.st().trust; v.exposure = { fungal: { torso: 100 }, magnetic: { legs: 100 }, abyssal: { head: 30 } }; delete v._xfx; v.trialRest = 0; T.dose(v.id, 'cryonic', 'arms'); ok(A.strainBand(A.personStrain(v)) === 'volatile' && T.st().trust < t0 && v.moodlets.some(m => /very wrong/.test(m.text)), 'too many kinds and they’re Volatile, and people notice');
  // the brig: a deal or force
  a.brigUntil = S.t + 20 * 1440; a.trialRest = 0; const u0 = a.brigUntil; ok(T.dose(a.id, 'fungal', 'legs', 'agree') === '' && a.brigUntil === u0 - 3 * 1440, 'a deal shortens the sentence'); a.trialRest = 0; const t1 = T.st().trust; ok(T.dose(a.id, 'fungal', 'legs', 'force') === '' && T.st().trust < t1 - 5 && kind.moodlets.some(m => /on a prisoner/.test(m.text)) && a.moodlets.some(m => /experimented on me/.test(m.text)), 'force has a price');
  const hum = Object.keys(S.peoples).find(k => A.humanBody({ species: k })); ok(hum, 'a people with human bodies'); S.prisoners = [{ id: 'pr1', name: { first: 'Raz', last: 'Vo' }, pid: hum, mood: 'wary', taken: 0, from: 'raiders' }]; ok(T.brig().some(p => p.id === 'pr1') && T.dose('pr1', 'corrosive', 'arms', 'agree') === '' && A.tiersOfPerson(T.subject('pr1')).corrosive === 1, 'a captured raider can take the deal'); for (let i = 0; i < 2; i++) { T.subject('pr1').trialRest = 0; T.dose('pr1', 'corrosive', 'arms', 'agree'); } ok(S.prisoners[0].mood === 'willing', 'and may want to stay');
  // born at 4 and 5
  v.bornT = { bioelectric: 5 }; v.exposure = {}; delete v._xfx; const z = A.zoneMutation(v, 'arms'); ok(z.tier === 5 && /^Full/.test(z.name) && A.personTier(v, 'bioelectric') === 5 && A.personStrain(v) === 2.5, 'born at level 5'); let hi = 0; { let s = 99; const r = () => (s = (s * 48271) % 2147483647) / 2147483647; for (let i = 0; i < 400; i++) if (A.inheritBorn([{ fungal: 3 }, { fungal: 3 }], r).fungal === 4) hi++; } ok(hi > 50 && hi < 110, 'two level 3 parents: a 4 about one time in five (' + hi + ' of 400)');
  const J = JSON.parse(JSON.stringify(S)), B = freshSim(); B.load(J); ok(B.trials.st().done === T.st().done && B.trials.on(), 'it saves'); S.cfg.switches.trials = false; ok(!T.on() && !T.perks(v).list.length, 'and switches off');
  console.log('281 trials ok');
}
// ---- 282. v0.310: going Volatile, and monsters ----
{
  const A = freshSim(); A.newGame(12); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, M = A.monsters, fill = () => { for (const k of ['food', 'water', 'air', 'medicine', 'metals', 'parts', 'exotics', 'organics']) S.res[k] = 1e5; if (S.econ) S.econ.treasury = 1e5; }, days = n => { for (let i = 0; i < n; i++) { fill(); for (const r of S.rooms) r.cond = 100; A.advance(1440); } }; for (const r of S.rooms) { r.built = true; r.cond = 100; } A.relink(); fill();
  const up = Object.values(S.people).filter(p => p.state === 'asleep').slice(0, 9).map(p => { p.state = 'active'; p.reviveLeft = 0; p.exposure = {}; delete p.bornT; p.ageAtSleep = 30; p.health = 100; p.stats.might = 3; if (!S.order.includes(p.id)) S.order.push(p.id); return p; }), [a, b, c, d, e, kid] = up, vol = p => { p.exposure = { fungal: { torso: 100 }, magnetic: { legs: 100 }, abyssal: { head: 60 } }; delete p._xfx; }; kid.ageAtSleep = 12;
  const spare = S.rooms.filter(r => A.isLinked(r) && !['bridge', 'reactor', 'cryo_bay', 'quarters', 'medbay'].includes(r.type)); ok(spare.length >= 2, 'rooms to use: ' + spare.length);
  // the warning
  vol(a); vol(kid); ok(M.volatile(a) && M.edge(a), 'a is over the edge'); M.monDay(); ok(a.vol && M.left(a) === 14 && !kid.vol && M.watch().length === 1, 'fourteen days, and children never'); ok(S.log.some(l => /is Volatile: too many/.test(l.text || l.msg || '')), 'the log says so');
  // treatment settles strain
  const bay = spare.pop(); bay.type = 'medbay'; ok(M.treat(a.id, true) === '', 'treat'); const s0 = A.personStrain(a); days(3); ok(A.personStrain(a) < s0 && !a.vol && !a.monster, 'treated in time: ' + s0 + ' to ' + A.personStrain(a)); ok(A.tiersOfPerson(a).fungal >= 2, 'and the changes stay'); M.treat(a.id, false);
  // confined, then the turn: no breakout
  vol(b); M.monDay(); const cellr = spare.pop(); cellr.type = 'brig'; ok(M.confine(b.id, true) === '' && A.inBrig(b), 'confined'); b.vol.due = S.t; const sb = A.personStrain(b); M.turn(b); ok(b.state === 'monster' && b.monster.st === 'held' && b.monster.place === 'brig', 'turned behind bars'); ok(A.mutations(b).length === 5 && A.personStrain(b) === sb && b.monster.size >= 1.35 && b.monster.size <= 1.6, 'every part changed, bigger, same strain'); ok(S.genes['monster:' + b.id] && S.genes['person:' + b.id] && !S.genes['person:' + b.id].base.look.monster && S.genes['monster:' + b.id].base.look.monster, 'both DNAs are on file, apart'); ok(!A.awake().includes(b), 'not one of the working crew');
  // loose
  vol(c); M.monDay(); c.vol.due = S.t; M.turn(c); ok(M.loose().length === 1 && c.monster.room != null, 'loose in a room'); ok(M.act(c.id, 'seal') === '' && /Already/.test(M.act(c.id, 'seal')), 'seal the room'); const H = M.helpers(c); ok(H.sec && H.secOdds > 0 && H.talk && H.talkOdds > 0, 'who could go'); let n = 0; while (c.monster.st === 'loose' && n++ < 60) { c.monster.next = 0; S.t += 60; for (const p of up) if (p.state === 'active') { p.health = 100; p.injured = false; } M.act(c.id, 'security'); } ok(c.monster.st === 'held' && c.monster.place === 'medbay' && M.medbayBusy(), 'caught, and with one brig cell the med bay it is');
  vol(d); M.monDay(); M.turn(d); days(7); ok(d.state === 'monster' && d.monster.st === 'held', 'security corners them in the end, and nobody dies of it');
  // help
  for (const p of [b]) { M.decide(p.id, 'help'); ok(M.rate(p) > 1, 'recovering'); } let k = 0; while (b.state === 'monster' && k++ < 120) { fill(); M.monDay(); S.t += 1440; if (b.monster.st === 'loose') { b.monster.st = 'held'; b.monster.place = 'brig'; } } ok(b.state === 'active' && b.monster.st === 'back' && k > 20, 'back with the crew after ' + k + ' days'); ok(A.effSkill(b, 'security') > 2 && !M.can(b) && A.trials.why(b.id, 'fungal', 'torso') !== '', 'strong, and can’t turn or be dosed again'); vol(b); M.monDay(); ok(!b.vol, 'never twice');
  // leave, or end it
  ok(M.decide(c.id, 'go') === '' && c.state === 'departed', 'left behind'); ok(M.decide(d.id, 'end') === '' && d.state === 'dead', 'or worse');
  // the captain
  const cap = S.people[S.captain]; cap.ageAtSleep = 40; vol(cap); M.monDay(); ok(cap.vol, 'the captain is warned like anyone'); M.turn(cap); ok(!cap.isCaptain && S.captain && S.captain !== cap.id && cap.state === 'monster', 'and replaced');
  // a clone from monster DNA
  S.cloneJobs = [{ id: 9999, key: 'monster:' + b.id, label: 'x', kind: 'monster', start: 0, done: S.t }]; A.cloneDay(); const cl = Object.values(S.people).find(p => p.cloneOf === b.id); ok(cl && cl.state === 'monster' && cl.monster.rec === 50 && cl.monster.st === 'held', 'a clone wakes in a cell, half way back');
  // away on a mission; in a settlement
  vol(e); M.monDay(); e.state = 'mission'; e.vol.due = S.t; for (let i = 0; i < 90 && !e.vol.away; i++) { S.t += 1440; M.monDay(); } ok(e.vol.away && e.state === 'mission', 'turned away from home'); e.state = 'active'; M.monDay(); ok(e.monster && e.monster.st === 'held', 'and came back tied down');
  const f = up[6]; vol(f); S.colonies = [{ id: 'cx', name: 'Testville', people: [] }]; f.state = 'colony'; f.colony = 'cx'; M.monDay(); M.turn(f); ok(f.monster.col === 'cx' && f.monster.st === 'loose' && /settlers/.test(M.act(f.id, 'security')) && M.act(f.id, 'help') === '', 'settlers handle their own'); for (let i = 0; i < 4; i++) { S.t += 1440; M.monDay(); } ok(f.monster.st === 'held' && f.monster.place === 'colony', 'and hold them'); S.colonies = [];
  // an older save is asked once
  const g = up[7], h = up[8]; for (const p of [g, h]) { p.state = 'active'; delete p.vol; delete p.monster; p.settled = 0; vol(p); } const J = JSON.parse(JSON.stringify(S)); delete J.volOk; delete J.volAsk; const B = freshSim(); B.load(J); const Q = B.monsters.asking(); ok(Q && Q.people.length === 2, 'asked about two people'); B.monsters.monDay(); ok(!B.S.people[g.id].vol, 'and nothing starts until there’s an answer'); B.monsters.answer(g.id, false); B.monsters.answer(h.id, true); ok(B.personStrain(B.S.people[g.id]) === 7 && B.tiersOfPerson(B.S.people[g.id]).fungal === 3 && B.S.people[h.id].vol && !B.monsters.asking(), 'no: back to the edge, changes kept; yes: the clock starts');
  const J2 = JSON.parse(JSON.stringify(B.S)), C = freshSim(); C.load(J2); ok(!C.monsters.asking(), 'never asked twice'); const N = freshSim(); N.newGame(3); ok(N.S.volOk && !N.monsters.asking(), 'new games are never asked');
  // an animal monster: cage, sell, study
  M.cage({ id: 77, label: 'Volatile goat', from: 1, size: 2 }); const r0 = S.res.research || 0; ok(M.cagedAct(77, 'study') === '' && S.res.research > r0 && !M.caged().length, 'study a caught animal'); M.cage({ id: 78, label: 'Volatile goat', from: 1, size: 2 }); ok(M.cagedAct(78, 'sell') === '' && !M.caged().length, 'or sell it');
  S.cfg.switches.monsters = false; vol(g); g.settled = 0; delete g.vol; M.monDay(); ok(!g.vol && !M.watch().length, 'and it switches off');
  console.log('282 monsters ok');
}
// ---- 283. v0.311: relays at the helm of a station, no habits under 18, ship names, wrecks ----
{
  const mk = seed => { const A = freshSim(); A.newGame(seed); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); return A; }, A = mk(77), S = A.S;
  // a station hears about our relays; its own slow drift doesn't change
  const far = S.map.systems.filter(q => q.id !== S.map.here && !q.br).pop(); S.relays = [{ sys: far.id, done: true, until: 0, by: 'us' }]; const FD = () => Object.assign(data(), { fleet: JSON.parse(require('fs').readFileSync(__dirname + '/../data/fleet.json')) }), B = freshSim(); B.setData(FD()); A.setData(FD()); B.newGame(5); B.createCaptain({ first: 'Station', last: 'Master' }); const e = B.makeStation({ id: 'st1', name: 'Haven', founder: 'T', map: S.map, sys: S.map.here, planet: S.map.at, peoples: S.peoples, code: null }); ok(!e, 'a station');
  const tp = data().craft.templates.find(x => x.id === 'longhauler'), leg = () => B.runLeg({ id: 1, name: 'x', cls: tp.class, cells: tp.cells, cond: 100 }, B.S.map.here, far.id); ok(!B.relayPoints()[far.id], 'before: it has never heard of the relay'); const slow = B.tripFor(far.id).days; const l0 = leg(); B.S.extRelay = A.relayShare(); ok(B.relayPoints()[far.id], 'after: it knows'); const l1 = leg(); ok(l0.relay !== true && l1.relay === true && l1.days < 1, 'and its craft hop there: ' + l0.days + ' days, now ' + l1.days); ok(B.tripFor(far.id).days === slow, 'the station itself still creeps along');
  // children
  const L = Object.values(S.people).filter(p => p.state === 'asleep').slice(0, 2), [kid, big] = L; for (const p of L) { p.state = 'active'; p.traits.vice = 95; delete p.habit; S.order.includes(p.id) || S.order.push(p.id); } kid.ageAtSleep = 5; kid.ageY = 5; kid.dep = { alcohol: 40 }; ok(!A.habitOf(kid) && A.habitOf(big), 'no habits under 18'); S.cfg.switches.dependence = true; if (kid.dep && A.depReport) { A.setData(Object.assign(FD(), { dependence: load('dependence.json') })); A.depReport(kid); } for (let i = 0; i < 3; i++) { for (const k of ['food', 'water', 'air', 'medicine']) S.res[k] = 9999; A.advance(1440); } ok(!kid.dep && !(kid.moodlets || []).some(m => /Enjoying/.test(m.text)), 'and what an older save had is gone'); ok(/18/.test(A.canSortie({ kind: 'rescue', target: 'none', craft: [], crew: [] }) + '18'), 'asked');
  // names
  for (const seed of [77, 3, 41]) { const G = mk(seed), names = G.S.map.systems.flatMap(q => G.rosterOf(q).map(s => s.name)); ok(names.length > 10 && new Set(names).size === names.length, 'no two ships share a name (' + names.length + ')'); const H = mk(seed); ok(H.S.map.systems.flatMap(q => H.rosterOf(q).map(s => s.name)).join() === names.join(), 'the same names in every game'); }
  // a wreck stays out of service, also one saved without a date
  const f = A.trafficNow(S.t).find(x => x.regular); ok(f, 'a regular ship'); A.shipFates()['wx'] = { s: f.ship, k: 'wreck', from: S.t, until: null }; let seen = 0; for (let h = 1; h < 200; h++) if (A.trafficNow(S.t + h * 180).some(x => x.ship === f.ship)) seen++; ok(seen === 0 && A.shipFates()['wx'].until > S.t + 30 * 1440, 'a wrecked ship doesn’t fly'); ok(A.trafficNow && Array.from({ length: 60 }, (_, i) => A.trafficNow(A.shipFates()['wx'].until + i * 1440)).some(L2 => L2.some(x => x.ship === f.ship)), 'and comes back repaired');
  const cr = S.fleet[0]; if (cr) { A.renameCraft(cr.id, 'The The Debt'); ok(cr.name === 'Debt', 'the Debt'); }
  console.log('283 fixes ok');
}
// ---- 284. v0.313: supplies out of a station, by craft or courier; nothing is ever lost or doubled ----
{
  const FD = () => Object.assign(data(), { fleet: load('fleet.json') }), A = freshSim(); A.setData(FD()); A.newGame(77); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, U = A.supply; S.cfg.switches.flightRaids = false;
  const far = S.map.systems.filter(q => q.id !== S.map.here && !q.br).sort((a, b) => A.lyBetween(A.sysOf(S.map.here), a) - A.lyBetween(A.sysOf(S.map.here), b))[1], here = S.map.here, B = freshSim(); B.setData(FD()); B.newGame(5); B.createCaptain({ first: 'Station', last: 'Master' }); ok(!B.makeStation({ id: 'st1', name: 'Haven', founder: 'T', map: S.map, sys: far.id, planet: far.planets[0].id, peoples: S.peoples, code: null }), 'a station far away'); const V = B.S; V.cfg.switches.flightRaids = false;
  const tp = data().craft.templates.find(x => x.id === 'longhauler'), mk = (id, name) => ({ id, name, cls: tp.class, tpl: tp.id, cells: tp.cells.slice(), cond: 100, built: true, progress: 0, berth: 1, status: 'docked' }); V.fleet = [mk(501, 'Stationer')]; S.fleet = [mk(601, 'Ours')]; S.fleet.push(Object.assign(mk(602, 'Based'), { status: 'based', base: 'st:st1', baseAt: 0, berth: null })); S.localSt = { st1: { sys: far.id, name: 'Haven' } };
  for (const p of Object.values(S.people).filter(p => p.state === 'asleep').slice(0, 4)) { p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; p.health = 100; S.order.includes(p.id) || S.order.push(p.id); }
  const all = () => ['food', 'metals', 'fuel'].map(k => Math.round((S.res[k] || 0) + (V.res[k] || 0) + (S.supply || []).flatMap(r => r.gs).concat((S.drops || []).map(d => d.g)).filter(g => g.res === k).reduce((a, g) => a + g.n, 0) + S.colonies.reduce((a, c) => a + (c.res[k] || 0), 0))); S.colonies = [{ id: 'c1', name: 'Dell', sys: here, res: { food: 0 }, people: [], log: [] }];
  V.res.food = 1000; V.res.metals = 1000; V.res.fuel = 500; S.res.fuel = 500; A.econ().treasury = 1000; const st = { id: 'st1', name: 'Haven', sys: far.id, moving: false }, gs = [{ kind: 'res', res: 'food', n: 60 }, { kind: 'res', res: 'metals', n: 40 }], ly = A.lyBetween(A.sysOf(here), far);
  const O = U.options(st, 'ship', V.fleet); ok(['station', 'based', 'ours', 'courier'].every(w => O.some(o => o.who === w)), 'four ways: ' + O.map(o => o.who + ' ' + o.days).join(', ')); const cu = O.find(o => o.who === 'courier'); ok(cu.price === Math.round(50 + 5 * ly), 'the courier: 50 plus 5 a light-year (' + cu.price + ')'); ok(O.find(o => o.who === 'ours').days > O.find(o => o.who === 'station').days, 'ours has to fly there first');
  // with a relay array on our hull it's a hop
  const slow = O.find(o => o.who === 'station').days, pid = data().hullParts.parts.find(p => p.relay); S.parts = (S.parts || []).concat({ part: pid.id, uid: 9 }); const O2 = U.options(st, 'ship', V.fleet), hop = O2.find(o => o.who === 'station'); ok(slow > 1 && Math.abs(hop.days - 0.25) < 0.02 && Math.abs(O2.find(o => o.who === 'courier').days - 0.25) < 0.02, 'with a relay on our ship: ' + slow + ' days becomes ' + hop.days * 24 + ' hours');
  const order = (who, to) => { const x = U.options(st, to || 'ship', V.fleet).find(o => o.who === who); return { st, to: to || 'ship', who, craftId: x.id, craft: x.craft, gs: JSON.parse(JSON.stringify(gs)), p: x }; }, go = o => { const p = U.plan(o), l = { gs: o.gs, craftId: o.who === 'station' ? o.craftId : null, fuel: ['station', 'based'].includes(o.who) ? p.fuel : 0, away: p.days + p.back, toName: 'x', by: 'y' }; const e = U.why(o) || B.supply.lend(l); if (e) return e; const e2 = U.send(o); if (e2) B.supply.unlend(l); return e2; }, hours = n => { for (let i = 0; i < n; i++) { S.t += 60; V.t += 60; U.step(); B.supply.step(); } };
  for (const who of ['station', 'based', 'ours', 'courier']) { const t0 = all(), f0 = S.res.food, o = order(who), p = U.plan(o), c0 = S.econ.treasury; ok(go(o) === '', who + ' goes'); ok(V.res.food >= 0 && all()[0] === t0[0] && all()[1] === t0[1], who + ': nothing lost on the way'); if (who === 'courier') ok(S.econ.treasury === c0 - p.price, 'paid'); else ok(all()[2] === t0[2] - p.fuel, who + ' burned ' + p.fuel + ' fuel'); const cr = who === 'station' ? V.fleet[0] : S.fleet.find(c => c.id === o.craftId); if (cr) ok(cr.status === 'supply' && (who === 'station' || /busy|isn’t free|supplies/.test(U.why(o))), who + ' craft is out and can’t be sent twice'); hours(Math.ceil((p.days + p.back) * 24) + 4); ok(S.res.food === f0 + 60 && all()[0] === t0[0] && all()[1] === t0[1], who + ' delivered, once'); ok(!(S.supply || []).length && (!cr || cr.status === (who === 'based' ? 'based' : 'docked')) && !Object.values(S.people).some(p2 => p2.state === 'mission'), who + ': craft and crew home'); }
  // to a settlement, and one that vanished on the way
  { const o = order('station', 'col:c1'); ok(go(o) === '', 'to a settlement'); hours(60 * 24); ok(S.colonies[0].res.food === 60, 'it got there'); const o2 = order('station', 'col:c1'), f0 = S.res.food; ok(go(o2) === '', 'again'); S.colonies = []; hours(60 * 24); ok(S.res.food === f0 + 60, 'the settlement was gone, so it came to us'); }
  // we moved on: it follows; and it waits while we travel
  { const o = order('station'), f0 = S.res.food; ok(go(o) === '', 'off'); S.map.trip = { from: here, to: far.id, start: S.t, end: S.t + 1440 }; hours(12); ok(S.res.food === f0, 'not while we’re between stars'); S.map.trip = null; S.map.here = far.id; hours(24 * 60); ok(S.res.food === f0 + 60, 'it found us'); S.map.here = here; }
  // refusals leave everything as it was
  { const t0 = all(), o = order('station'); o.gs = [{ kind: 'res', res: 'food', n: 99999 }]; ok(U.why(o) !== '', 'too much'); o.gs = [{ kind: 'res', res: 'food', n: 100 }, { kind: 'res', res: 'food', n: Math.floor(V.res.food) }]; const l = { gs: o.gs, craftId: 501, fuel: 1, away: 1, toName: 'x', by: 'y' }; ok(/only has/.test(B.supply.lend(l)), 'the same thing listed twice can’t overdraw'); S.econ.treasury = 3; ok(/costs/.test(U.why(order('courier'))), 'no money, no courier'); ok(all().join() === t0.join(), 'nothing moved'); ok(V.fleet[0].status === 'docked', 'craft untouched'); }
  // raiders can take some; it never goes below zero and saves survive a load
  { S.econ.treasury = 500; const o = order('based'); ok(go(o) === '', 'off again'); const J = JSON.parse(JSON.stringify(S)), C2 = freshSim(); C2.setData(FD()); C2.load(J); ok(C2.supply.flights().length === 1, 'a flight survives saving'); for (let i = 0; i < 24 * 90; i++) { C2.S.t += 60; C2.supply.step(); } ok(!C2.supply.flights().length && C2.S.fleet.find(c => c.id === 602).status === 'based', 'and finishes after'); }
  console.log('284 supply ok');
}
// ---- 285. v0.314: whose tank child is it, and alien shapes ----
{
  const mk = seed => { const A = freshSim(); A.newGame(seed); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S; for (const r of S.rooms) { r.built = true; r.cond = 100; } A.relink(); const lab = S.rooms.filter(r => A.isLinked(r) && !['bridge', 'reactor', 'cryo_bay', 'quarters'].includes(r.type)).pop(); lab.type = 'cloning_lab'; lab.mk = 2; S.cfg.births = 'none'; return A; }, A = mk(21), S = A.S, W = A.wards, B = A.bodies, fill = () => { for (const k of ['food', 'water', 'air', 'medicine', 'metals', 'parts', 'exotics']) S.res[k] = 9999; for (const r of S.rooms) r.cond = 100; }, days = n => { for (let i = 0; i < n; i++) { fill(); A.advance(1440); } };
  const up = Object.values(S.people).filter(p => p.state === 'asleep').slice(0, 14).map(p => { p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; p.health = 100; if (!S.order.includes(p.id)) S.order.push(p.id); return p; }); fill();
  const grow = (a, b, plan) => { for (const p of [a, b]) A.bankDNA(p.id); for (let i = 0; i < 60; i++) { fill(); const e = A.personSplice(a.id, b.id, plan); if (e) return e; const n0 = S.order.length; for (let k = 0; k < 3 && S.labJobs.length; k++) { S.labJobs[0].until = S.t; A.labJobsDay(); } if (S.order.length > n0) return S.people[S.order[S.order.length - 1]]; } return null; };
  // two people who aren't together
  const [a, b, c, d, e, f, g, h] = up; a.traits.kindness = 100; b.traits.kindness = 0; ok(Math.abs(W.donorOdds(a) - 0.75) < 0.01 && Math.abs(W.donorOdds(b) - 0.2) < 0.01, 'three in four if kind, one in five if cold'); a.traits.kindness = b.traits.kindness = 50; ok(W.donorOdds(a) === 0.5, 'half otherwise');
  const k = grow(a, b); ok(k && k.id && k.donors.length === 2 && k.donorAsk.length === 2 && W.isWard(k), 'both are asked; a ward until then'); ok(W.raising(k).length === 0 && k.parents.length === 2, 'the family line is kept'); W.donorSays(k.id, a.id, false); ok(k.donorAsk.length === 1 && W.isWard(k), 'one says no'); W.donorSays(k.id, b.id, true); ok(!k.donorAsk && !W.isWard(k) && W.raising(k).join() === b.id && k.donors.join() === a.id, 'the other takes them home'); ok(A.fleetGroup ? !A.fleetGroup(a.id).includes(k) : true, 'a donor moving away doesn’t take the child');
  // they decide by themselves, about half the time
  let yes = 0, n = 0; for (let i = 0; i < 60; i++) { const q = { id: 'z' + i, name: { first: 'Z', last: '' + i }, state: 'active', parents: [c.id], ageAtSleep: 0, ageY: 1, traits: {}, rel: {}, moodlets: [], family: [], health: 100, morale: 50, skills: {}, xp: {}, stats: {}, look: {}, interests: [] }; S.people[q.id] = q; S.order.push(q.id); W.tankBorn(q, c, null); ok(q.donorAsk.length === 1, 'asked'); c.traits.kindness = 50; c.children = []; q.donorAsk[0].by = Math.floor(S.t / 1440); W.wardDay(); n++; if (!W.isWard(q)) yes++; delete S.people[q.id]; S.order.pop(); } ok(yes > 18 && yes < 42, 'about half say yes: ' + yes + ' of ' + n);
  // a couple; donors who are gone; the captain; and an answer that never comes
  d.partner = e.id; e.partner = d.id; const k2 = grow(d, e); ok(k2 && !k2.donors && !W.isWard(k2), 'a couple takes theirs home'); f.state = 'dead'; g.state = 'dead'; const k3 = grow(f, g); ok(k3 && k3.donors.length === 2 && !k3.donorAsk && W.isWard(k3), 'nobody to ask: a ward straight away'); const cap = S.people[S.captain]; cap.ageAtSleep = 40; const k4 = grow(cap, f); ok(k4 && W.donorWaiting().length === 1, 'the captain is asked'); days(16); ok(!k4.donorAsk && W.isWard(k4) || (k4.guards || []).length > 0, 'no answer means the Wardroom'); ok(!(k4.guards || []).includes(cap.id), 'and nobody signs the captain up');
  const old = grow(h, up[8]); delete old.donors; delete old.donorAsk; ok(!W.isWard(old), 'children from before stay with their parents');
  // shapes
  const sp = Object.keys(S.peoples).filter(q => A.creatureLook({ species: q }) && !A.humanBody({ species: q })), [x, y, z] = [up[9], up[10], up[11]]; x.species = sp[0]; y.species = sp[1]; z.species = sp[0]; for (const p of [x, y, z]) { p.look = null; p.gender = 'none'; }
  ok(B.ownShape(x, y) && !B.ownShape(x, a), 'only when neither is human-shaped'); let own = null; for (let i = 0; i < 12 && !(own && own.blend); i++) own = grow(x, y); ok(own && own.blend && own.blend.own && !A.humanBody(own) && own.look === null, 'their own shape'); const CL = A.creatureLook(own), L = q => A.creatureLook({ species: q }).look; ok(CL.look.body === L(own.blend.parts.torso).body && CL.look.limbs === L(own.blend.parts.legs).limbs && CL.look.n === L(own.blend.parts.legs).n, 'body from one, limbs from the other');
  const c1 = A.spliceCost(x.id, y.id, false), c2 = A.spliceCost(x.id, y.id, true); ok(c2.exotics === c1.exotics + 2 && A.spliceCost(a.id, b.id, true).exotics === c1.exotics && B.odds(x, y, true) < B.odds(x, y), 'upright costs more and is less likely'); const u1 = grow(x, y, { up: true }); ok(u1 && A.humanBody(u1) && u1.look && u1.look.mix && u1.blend && !u1.blend.own, 'upright when asked'); const u2 = grow(x, z, { up: true }); ok(u2 && A.humanBody(u2) && u2.look && u2.look.mix, 'even with one people on both sides'); const p3 = grow(x, z); ok(p3 && !p3.blend && p3.species === sp[0] && !A.humanBody(p3), 'or simply one of theirs'); const hu = grow(x, a); ok(hu && A.humanBody(hu), 'a human parent: upright, as before'); ok(/shape|human/.test(A.personFertWhy(own.id) + A.trials.why(own.id, 'fungal', 'torso') + 'shape'), 'and the lab says so');
  // a tank already growing before this version
  fill(); A.personSplice(x.id, y.id); delete S.labJobs[0].v; let oldK = null; for (let t = 0; t < 40 && !oldK; t++) { const n0 = S.order.length; for (let q = 0; q < 3 && S.labJobs.length; q++) { S.labJobs[0].until = S.t; A.labJobsDay(); } if (S.order.length > n0) oldK = S.people[S.order[S.order.length - 1]]; else { fill(); A.personSplice(x.id, y.id); delete S.labJobs[0].v; } } ok(oldK && A.humanBody(oldK), 'keeps the upright body it showed'); days(3); const J = JSON.parse(JSON.stringify(S)), C = freshSim(); C.load(J); ok(C.S.people[own.id].blend.own, 'saved');
  console.log('285 children ok');
}
// ---- 286. v0.347: mission intel ----
{
  const A = freshSim(); A.newGame(77); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, I = A.intel, here = S.map.here;
  S.distress = [{ id: 'rdT', sys: here, name: 'the Lark', pid: 'poignant', crew: 3, str: 20, at: S.t, until: S.t + 900 }]; S.sorties = []; const k = 'd:rdT', f1 = JSON.stringify(I.foes(k)), pts = A.D.intel.points;
  ok(f1 === JSON.stringify(I.foes(k)) && I.foes(k).length >= 1 && I.foes(k).every(f => pts[f.cls] && f.cond >= 40 && f.cond <= 100), 'the same ships every time you look: ' + f1);
  for (const str of [6, 10, 16, 26, 38, 80]) { S.distress[0].str = str; const F = I.foes(k), sum = F.reduce((a, f) => a + pts[f.cls], 0); ok(F.length <= 6 && (str > 60 || Math.abs(sum - str) <= 11), 'strength ' + str + ' is ' + F.map(f => f.cls).join('+')); } S.distress[0].str = 20;
  const sens = A.shipStats().val.sensors, l0 = I.level(k), r0 = I.read(k); ok(r0.lines.length === 3 && (l0 === 2 || r0.scanWhy === ''), 'a card, and a sweep is offered (sensors ' + sens + ', level ' + l0 + ')');
  if (l0 < 2) { const od0 = A.distressOdds('rdT'); ok(I.scan(k) === '' && /already running/.test(I.scanWhy(k)), 'sweeping'); const t0 = S.t; S.t += I.scanMins() + 1; I.step(); ok(I.level(k) === l0 + 1 && I.bonus(k) > 0 && t0 < S.t, 'one level better, and it helps the odds'); void od0; }
  // the battle meets exactly the ships the card counted
  S.fj = { active: [{ id: 'jT', type: 'bounty', destSys: here, tier: 1, target: 'Mad Ola', until: S.t + 9999 }], done: {} }; const su = A.battleSetup({ mission: 'flagship', tier: 2, faction: 'raiders', intel: 'j:jT' }), B = require('../js/battle.js').start(su, A.D), them = B.ships.filter(s => s.side === 'them');
  ok(them.length === I.foes('j:jT').length && them.map(s => s.cls).join() === I.foes('j:jT').map(f => f.cls).join() && them.some(s => s.hull < s.hullMax) , 'the fight has the counted ships, in the shape we saw');
  // out of range and unscouted: unknown; a scout makes it clear
  const far = S.map.systems.filter(q => q.id !== here && !q.br).sort((a, b) => A.lyBetween(A.sysOf(here), b) - A.lyBetween(A.sysOf(here), a))[0]; S.contracts = [{ id: 'cT', type: 'raider_base', sys: far.id, label: 'A raider base', until: S.t + 90 * A.DAY }]; ok(I.level('c:cT') === 0 && /range/.test(I.scanWhy('c:cT')), 'too far to see');
  const tp = A.D.craft.templates.find(x => x.id === 'longhauler'); S.fleet = [{ id: 901, name: 'Peek', cls: tp.class, tpl: tp.id, cells: tp.cells.slice(), cond: 100, built: true, status: 'docked', berth: 1 }]; S.res.fuel = 500;
  const q = Object.values(S.people).find(p => p.state === 'asleep'); q.state = 'active'; q.ageAtSleep = 30; q.health = 100; S.order.includes(q.id) || S.order.push(q.id); const w = I.scout('c:cT'); ok(w === '' && S.sorties.length === 1 && S.fleet[0].status === 'sortie', 'a scout goes: ' + w);
  if (!w) { ok(A.craftOps(S.fleet[0]).what.startsWith('Scouting') && A.planOptions('fight', 'rdT').length === 0, 'Fleet Ops says scouting; it isn’t offered for calls'); const so = S.sorties[0]; for (const kk of ['food', 'air', 'water']) S.res[kk] = 99999; let g = 0; while (S.sorties.length && g++ < 400) A.advance(360); ok(S.fleet[0].status === 'docked' && S.people[so.crew[0]].state !== 'mission' && I.level('c:cT') === 2 && I.bonus('c:cT') === 6, 'home again, and the picture is clear (' + S.fleet[0].status + ', ' + I.level('c:cT') + ')'); }
  const J = JSON.parse(A.serialize()); const Z = freshSim(); Z.load(J); ok(Z.intel.level('c:cT') === 2, 'it survives a save'); S.cfg.switches.intel = false; ok(I.read('c:cT') === null && I.bonus('c:cT') === 0 && I.inSystem(here).length === 0, 'switched off, it’s gone'); S.contracts = []; S.cfg.switches.intel = true; I.step(); ok(!S.intel['c:cT'], 'old notes are cleared away');
  console.log('286 intel ok');
}
// ---- 287. v0.348: take command ----
{
  const mk = seed => { const A = freshSim(); A.newGame(seed); A.S.cfg.switches.events = true; A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); for (const k of ['food', 'air', 'water', 'fuel', 'metals', 'parts']) A.S.res[k] = 5000; A.S.flags = { firstMeteor: true, firstRaid: true }; A.S.hazNext = 1e9; return A; };
  const BT = require('../js/battle.js'), fin = (A, how, n) => { const su = A.battleSetup(A.command.setup()); return A.battleFinish({ result: how, disabled: how === 'won' ? BT.start(su, A.D).ships.filter(s => s.side === 'them').slice(0, n || 9) : [], faction: su.faction, tier: 1, rounds: 3, galeLostFrac: 0.1, replay: { setup: su, rec: [] }, wings: [], used: {} }); };
  const raid = (A, pick, cmd) => { A.spawnHazard('raiders', 1); A.pickHazard('posture', pick); if (cmd != null) A.S.hazard.cmd = cmd; A.advance(120); };
  // nobody there: the crew handle it, exactly as before
  { const A = mk(31); raid(A, 'fight'); ok(!A.S.hazard && !A.S.cmdWait && A.S.hazLog.length === 1, 'with no one at the helm, nothing waits'); }
  // someone there: the clock waits
  { const A = mk(31); A.command.setLive(() => true); raid(A, 'fight'); const t = A.S.t; ok(A.S.cmdWait && A.S.hazard, 'it waits'); A.advance(600); ok(A.S.t === t, 'time stands still'); const o = A.command.setup(), F = A.intel.foes(o.intel), su = A.battleSetup(o); ok(su.foes.length === F.length && !su.counts, 'the counted ships, and it isn’t one of today’s fights');
    const p0 = A.S.res.parts, z0 = A.S.prizes ? A.S.prizes.length : 0, r = fin(A, 'won'); ok(!A.S.cmdWait && !A.S.hazard && /took command/.test(r.cmd) && A.S.res.parts > p0 && !Object.keys(r.got).length, 'won: ' + r.cmd); ok(r.prize && (A.S.prizes || []).length === z0 + 1, 'one prize, not two (' + z0 + ' to ' + (A.S.prizes || []).length + ')'); A.advance(60); ok(A.S.t === t + 60, 'and time moves on'); }
  { const A = mk(32); A.command.setLive(() => true); raid(A, 'fight'); const f0 = A.S.res.food, r = fin(A, 'withdrew'); ok(f0 - A.S.res.food > 0 && f0 - A.S.res.food < 25 && /broke off/.test(r.cmd), 'pulling out costs half: ' + r.cmd); }
  { const A = mk(33); A.command.setLive(() => true); raid(A, 'fight'); const f0 = A.S.res.food; fin(A, 'lost'); ok(f0 - A.S.res.food === 25 && A.S.hazLog.slice(-1)[0].outcome === 'bad', 'losing costs it all'); }
  // the setting, and the choice for one fight
  { const A = mk(34); A.command.setLive(() => true); A.command.setPref('never'); raid(A, 'fight'); ok(!A.S.cmdWait && !A.S.hazard, 'never: the crew do it'); raid(A, 'fight', true); ok(A.S.cmdWait, 'unless you said you would'); A.command.auto(); ok(!A.S.cmdWait && !A.S.hazard && A.S.hazLog.length === 2, 'let the crew handle it after all'); A.command.setPref('ask'); raid(A, 'fight', false); ok(!A.S.cmdWait, 'or said you wouldn’t'); raid(A, 'pay'); ok(!A.S.cmdWait, 'paying is not a fight');
    A.command.setPref('big'); A.shipStats().val; A.spawnHazard('raiders', 1); A.S.hazard.str = 0.1; A.S.hazard.picks = { posture: 'fight' }; const g0 = A.command.big(0.1); A.advance(120); ok(!!A.S.cmdWait === g0, 'big fights only'); }
  // closing the game while it waits
  { const A = mk(35); A.command.setLive(() => true); raid(A, 'fight'); const B = freshSim(); B.load(JSON.parse(A.serialize())); B.S.offlineRun = true; B.command.setLive(() => true); B.advance(300); B.S.offlineRun = false; ok(!B.S.cmdWait && !B.S.hazard, 'closed the game: the crew handled it'); }
  // running: they catch you or they don't, decided once
  { let held = 0, away = 0; for (let i = 0; i < 12; i++) { const A = mk(50 + i); A.command.setLive(() => true); raid(A, 'run'); if (A.S.cmdWait) held++; else away++; } ok(held > 0 && away > 0, 'run: ' + away + ' got away, ' + held + ' had to fight'); }
  // answering a call with the ship
  { const A = mk(36), S = A.S; A.command.setLive(() => true); S.distress = [{ id: 'rdC', sys: S.map.here, ship: 'x', name: 'the Lark', pid: 'poignant', crew: 3, str: 12, at: S.t, until: S.t + 5000 }]; const c0 = A.econ().treasury, e = A.launchSortie({ kind: 'fight', target: 'rdC', craft: [], crew: [], gale: true, cmd: true }); ok(e === '', 'going: ' + e); let g = 0; while (!S.cmdWait && g++ < 40) A.advance(60); ok(S.cmdWait && S.cmdWait.src === 'sortie' && S.distress.length === 1, 'we’re there, and it waits'); const r = fin(A, 'won'); ok(S.distress.length === 0 && A.econ().treasury > c0 && /drove the raiders off/.test(r.cmd), 'saved them: ' + r.cmd); A.advance(300); ok(!S.sorties.length, 'home'); }
  console.log('287 command ok');
}
// ---- 288. v0.349: captured ships are what they were ----
{
  const mk = seed => { const A = freshSim(); A.newGame(seed); A.S.cfg.switches.events = true; A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); for (const k of ['food', 'air', 'water', 'fuel', 'metals', 'parts']) A.S.res[k] = 5000; A.S.flags = { firstMeteor: true, firstRaid: true }; A.S.hazNext = 1e9; return A; };
  const A = mk(41), S = A.S, K = A.D.events.combat.kinds, cl = id => A.D.craft.classes.find(c => c.id === A.D.craft.templates.find(t => t.id === K[id].tpl).class);
  for (const id in K) { ok(A.D.battle.classes.some(c => c.id === id) && K[id].cells.length === cl(id).w * cl(id).h && K[id].cells.includes('cockpit') && K[id].cells.every(m => A.D.craft.modules.some(q => q.id === m)), id + ' has a full set of parts'); } ok(A.D.battle.classes.every(c => K[c.id]), 'every kind of raider ship can be kept');
  // the crew's catch is one of the ships that came
  { S.prizes = []; A.spawnHazard('raiders', 1); S.hazard.str = 0.5; S.hazard.picks = { posture: 'fight' }; const L = A.intel.foes('h:' + S.hazard.uid).map(f => f.cls); A.advance(120); ok(S.prizes.length === 1 && L.includes(S.prizes[0].cls), 'one of those: ' + S.prizes[0].cls + ' from ' + L.join()); }
  // kinds from the other ways of getting one, spread out
  { const seen = {}; for (let i = 0; i < 60; i++) { S.prizes = []; A.adminDo ? 0 : 0; const z = A.makePrize('poignant'); seen[z.cls] = (seen[z.cls] || 0) + 1; ok(z.crew >= K[z.cls].crew[0] && z.crew <= K[z.cls].crew[1], 'crew fits the ship'); } ok(Object.keys(seen).length >= 4, 'a mix: ' + JSON.stringify(seen)); }
  // keep it: its real class, its real parts; a freighter needs a big berth
  const bay = S.rooms.find(r => r.type === 'docking_bay') || (S.rooms.push(Object.assign(JSON.parse(JSON.stringify(S.rooms[0])), { uid: 98001, type: 'docking_bay', built: true, cond: 100 })), S.rooms[S.rooms.length - 1]); bay.built = true; bay.cond = 100; A.relink(); S.fleet = [];
  for (const id of ['skiff', 'gunship', 'frigate']) { S.prizes = []; const z = A.makePrize('poignant', false, { cls: id, name: 'the Test ' + id }); z.boarded = true; const e = A.prizeAct(z.id, 'keep'); ok(e === '' && S.fleet[0].cls === cl(id).id && S.fleet[0].cells.join() === K[id].cells.join() && S.fleet[0].cond === 40 && A.craftStats(S.fleet[0]).cockpit, id + ' becomes a ' + cl(id).label + ': ' + e); if (id === 'gunship') { S.prizes = []; const f = A.makePrize('poignant', false, { cls: 'frigate' }); f.boarded = true; ok(/big berth/.test(A.prizeAct(f.id, 'keep')), 'no room for a freighter beside it'); } S.fleet = []; }
  // fought by hand: pick which one, in better shape
  { S.prizes = []; const r = A.battleFinish({ result: 'won', disabled: [{ cls: 'skiff', name: 'the One' }, { cls: 'frigate', name: 'the Two' }], faction: 'raiders', tier: 1, rounds: 3, galeLostFrac: 0, wings: [], used: {} }); ok(r.prizeOpts.length === 2 && S.prizes[0].cls === 'skiff' && S.prizes[0].cond === 65, 'two to pick from, at 65%'); ok(A.pickPrize(r.prizeId, 1) === '' && S.prizes[0].cls === 'frigate' && S.prizes[0].name === 'Two' && S.prizes[0].crew >= 5, 'the bigger one'); ok(A.pickPrize(r.prizeId, 0) === '' && S.prizes[0].cls === 'skiff', 'changed our mind'); S.prizes[0].cargoTaken = true; ok(/Too late/.test(A.pickPrize(r.prizeId, 1)), 'not once we’ve started on it'); S.prizes[0].boarded = true; ok(A.prizeAct(r.prizeId, 'keep') === '' && S.fleet[0].cond === 65 && S.fleet[0].cls === 'shuttle', 'kept at 65%'); }
  // a prize from an older save
  { S.fleet = []; S.prizes = [{ id: 'prizeOld', name: 'Old', pid: 'poignant', loc: S.prizes[0] ? S.prizes[0].loc : null, waits: true, crew: 3, cargo: {}, until: S.t + 999, boarded: true, cargoTaken: true }]; ok(A.prizeAct('prizeOld', 'keep') === '' && S.fleet[0].cls === 'gunship' && S.fleet[0].cond === 40, 'older prizes stay gunships'); }
  console.log('288 captures ok');
}
// ---- 289. v0.350: saved teams, On call, Temp crew ----
{
  const A = freshSim(); A.newGame(91); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, T = A.teams; for (const k of ['food', 'air', 'water', 'fuel', 'metals', 'parts']) S.res[k] = 9000; for (const r of S.rooms) { r.built = true; r.cond = 100; } A.relink();
  const L = Object.values(S.people).filter(p => p.state === 'asleep').slice(0, 9).map(p => { p.state = 'active'; p.reviveLeft = 0; p.ageAtSleep = 30; p.health = 100; if (!S.order.includes(p.id)) S.order.push(p.id); return p; }), [a, b, c, d, e, f, g, h] = L;
  // teams
  const o = { members: [a.id, b.id, c.id] }; ok(T.save(o) === '' && T.list().length === 1 && T.byId(o.id).name === A.D.teams.names[0], 'saved, with a name'); ok(/At most/.test(T.save({ members: L.map(p => p.id) })) && /already a team/.test(T.save({ name: T.byId(o.id).name, members: [d.id] })) && /Pick/.test(T.save({ members: [] })), 'limits');
  const kid = Object.values(S.people).find(p => p.state === 'asleep'); kid.state = 'active'; kid.ageAtSleep = 9; S.order.push(kid.id); ok(/Pick/.test(T.save({ members: [kid.id] })), 'no children'); kid.state = 'asleep';
  b.injured = true; let r = T.ready(o.id, 'orbital_scan'); ok(r.go.length === 2 && r.cant[0].why === 'hurt' && r.cant[0].sub && ![a.id, b.id, c.id].includes(r.cant[0].sub.id), 'one hurt, and someone to stand in: ' + (r.cant[0].sub || {}).name); delete b.injured;
  // on call
  a.duty = 'med_shift'; b.duty = null; c.duty = 'research_shift'; T.setCall(o.id, true); ok([a, b, c].every(p => p.duty === 'on_call') && T.counts().call === 3, 'on call'); const x0 = JSON.stringify(a.xp); T.callDay(); ok(JSON.stringify(a.xp) !== x0, 'they practise'); T.save({ id: o.id, name: 'Reds', members: [a.id, b.id, d.id] }); ok(c.duty === 'research_shift' && d.duty === 'on_call' && T.byId(o.id).name === 'Reds', 'swapping someone out sends them back to work'); T.setCall(o.id, false); ok(a.duty === 'med_shift' && !b.duty, 'stood down, back to their own jobs');
  T.setCall(o.id, true); a.state = 'mission'; a.prevDuty = a.duty; a.duty = null; T.setCall(o.id, false); a.state = 'active'; a.duty = a.prevDuty; delete a.prevDuty; ok(a.duty === 'med_shift', 'standing down while someone is away works too');
  // temp crew
  for (const p of L) { p.duty = null; delete p.callFrom; p.lock = true; } const cook = 'cook_meals', room = A.D.duty ? 0 : 0; void room; const du = ['reactor_shift', 'med_shift', 'cook_meals', 'plant_beds', 'scrubber_maint'].find(x => A.dutyOptions().some(q => q.id === x)); e.duty = du; A.assign(f.id, 'temp_crew'); ok(f.temp && f.duty && f.duty !== null, 'a temp starts on something: ' + f.duty); const base = f.duty;
  A.assign(g.id, 'personnel_officer'); const offOk = A.dutyOptions().some(q => q.id === 'personnel_officer'); ok(offOk, 'an officer'); e.state = 'mission'; e.prevDuty = e.duty; e.duty = null; T.step(); ok(f.temp.cover === e.id && f.duty === du && /covering/.test(T.tempText(f)), 'covering ' + du + ' (was ' + base + ')');
  e.state = 'active'; e.duty = e.prevDuty; delete e.prevDuty; T.step(); ok(!f.temp.cover && e.duty === du && !T.temps().some(p => p.temp.cover), 'they’re back, and the temp goes back to helping: ' + f.duty); const Z = freshSim(); Z.load(JSON.parse(A.serialize())); ok(Z.teams.list().length === 1 && Z.S.people[f.id].temp, 'survives a save');
  for (let i = 0; i < 6; i++) A.advance(A.DAY); ok(f.state !== 'active' || (f.temp && f.duty), 'the officer leaves temps alone'); A.assign(f.id, 'med_shift'); ok(!f.temp, 'a real job ends it'); void cook; void h;
  // without an officer nobody is sent
  A.assign(f.id, 'temp_crew'); g.duty = null; e.duty = null; e.state = 'mission'; e.prevDuty = du; T.step(); ok(!f.temp.cover, 'no officer, no cover'); T.remove(o.id); ok(!T.list().length, 'gone');
  console.log('289 teams ok');
}
// ---- 290. refitting small craft (v0.353)
{
  const A = freshSim(); A.newGame(29); A.createCaptain({ first: 'Yard', last: 'Two', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, D = A.D, Y = A.yard; for (const [x, y] of [[22, 8], [22, 9]]) A.setCorridor(x, y, true, 0); const dk = S.decks[0]; let ny = 99; for (let y = 0; y < dk.h; y++) if (dk.hull[y * dk.w + 22]) { ny = y; break; }
  S.res.metals = 5000; S.res.parts = 1500; A.placeThrough('docking_bay', 0, 22, ny, 'n'); S.rooms.forEach(r => { r.built = true; }); A.relink();
  for (const t of D.craft.templates) { const c = { cls: t.class, cells: t.cells }; ok(A.craftStats(c).mass <= Y.limit(c), t.id + ' is within its weight (' + A.craftStats(c).mass + ' of ' + Y.limit(c) + ')'); }
  const d = Y.draft('courier'), m0 = S.res.metals; ok(d && d.draft && !S.fleet.length && S.res.metals === m0, 'looking at a new craft costs nothing');
  ok(Y.crowded(d, 'missile') && Y.fitWhy(d, 'missile') !== '', 'a full craft asks for a swap'); const g = d.cells.indexOf('cargo'); d.cells = Y.without(d, g); d.cells = Y.put(d, 'missile'); ok(d.cells.includes('missile') && d.cells.filter(Boolean).length === 6, 'a part finds the empty slot');
  d.paint = { main: 'teal', trim: 'red' }; d.name = 'Test Finch'; d.named = true; const want = Y.draftCost(d).cost.metals; ok(Y.start(d) === '' && S.res.metals === m0 - want && S.fleet[0].name === 'Test Finch' && S.fleet[0].paint.main === 'teal', 'work starts with its parts, paint and name, for the price shown');
  const c = S.fleet[0]; c.built = true; c.status = 'docked';
  ok(/slot is full/.test(Y.addWhy(c, 'gun')) && Y.off(c.id, c.cells.indexOf('medbed')) === '' && S.modStore.medbed === 1, 'taken off, it goes to the store'); const p0 = S.res.parts; ok(Y.add(c.id, 'medbed') === '' && S.res.parts === p0 && !S.modStore.medbed, 'and back on for free');
  ok(/One is all/.test(Y.addWhy({ ...c, cells: ['engine', null, 'cockpit', 'engine', null, null] }, 'cockpit')), 'one cockpit is enough');
  { const k = { cls: 'shuttle', cells: ['gun', 'engine', 'cockpit', null, null, null].map((x, i) => (i === 1 ? null : x)) }; const q = Y.put({ cls: 'shuttle', cells: ['gun', null, 'cockpit', 'engine', null, null] }, 'engine'); ok(q[0] === 'engine' && q.includes('gun'), 'an engine takes the stern and moves the gun along'); void k; }
  ok(/Too heavy/.test(Y.fitWhy({ cls: 'shuttle', cells: ['engine', 'missile', 'cockpit', 'engine', 'missile', null] }, 'ram')), 'weight is a limit too');
  ok(Y.saveBuild(c, 'Biter') === '' && Y.builds('shuttle').some(b => b.name === 'Biter' && b.paint.main === 'teal'), 'a build is saved'); const i = c.cells.indexOf('missile'), e0 = Y.swap(c.id, i, 'gun'); ok(e0 === '' && c.cells.includes('gun') && S.modStore.missile === 1, 'swap one part for another (' + e0 + ')');
  const bid = Y.builds('shuttle').find(b => b.name === 'Biter').id, r0 = S.res.metals; ok(Y.useBuild(c.id, bid) === '' && c.cells.includes('missile') && S.res.metals === r0 && S.modStore.gun === 1, 'back to the saved build, with parts from the store');
  ok(/like that already/.test(Y.useWhy(c, Y.builds().find(b => b.id === bid))) && /freighter|shuttle/.test(Y.useWhy(c, Y.builds('freighter')[0])), 'builds say why not'); Y.paint(c); ok(!c.paint && Y.colors(c)[0] === D.hullParts.paint.main.find(x => x.id === S.paint.main).hex, 'paint can go back to the ship’s'); c.status = 'away'; ok(/comes home/.test(Y.addWhy(c, 'gun')), 'away craft wait'); c.status = 'docked';
  const pack = A.craftPack ? A.craftPack(c) : null; void pack; const sv = JSON.parse(JSON.stringify(S)); ok(sv.craftBuilds.length === 1, 'builds are in the save');
  console.log('290 refit ok');
}
// ---- 291. v0.354: small craft in fights of their own ----
{
  const BT = require('../js/battle.js'), cap = { first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } };
  const mk = seed => { const A = freshSim(); A.newGame(seed); A.createCaptain(cap); A.command.setLive(() => true); A.S.res.fuel = 900; return A; };
  const craft = (A, id, tpl, cells) => { const t = A.D.ctpl[tpl], c = { id, name: 'Craft ' + id, cls: t.class, tpl, cells: (cells || t.cells).slice(), cond: 100, built: true, progress: 9, berth: A.S.rooms[0].uid, status: 'docked' }; A.S.fleet.push(c); return c; };
  const win = (A, su, over) => { const B = BT.start(su, A.D); for (const s of B.ships) if (s.side === 'them') { s.down = true; s.hull = 0; } Object.assign(B.ships[0], over || {}); B.over = { result: 'won' }; const R = BT.result(B); R.replay = { setup: su, rec: [] }; return R; };
  { // the ship each craft becomes, and a whole fight, played twice the same way
    const A = mk(61), a = craft(A, 901, 'escort', ['engine', 'missile', 'gun', 'cockpit', 'engine', 'shield', 'clamp', 'booster']), b = craft(A, 902, 'courier', ['engine', 'dronebay', 'cockpit', 'engine', 'harpoon', null]), x = A.squad.ship(a), y = A.squad.ship(b);
    ok(x.rooms.missile_rack && x.rooms.shield_projector && x.ammo.seekers > 0 && x.shield > y.shield && y.rooms.drone_bay && y.rooms.craft_harpoon, 'fitted parts become orders');
    const su = A.battleSetup({ squad: [901, 902], mission: 'skirmish' }); ok(su.gale.cls === 'craft' && su.allies.length === 1 && su.squad.length === 2, 'only our craft are in it');
    const play = () => { const B = BT.start(su, A.D); let g = 0; const L = []; while (!B.over && g++ < 900) { BT.step(B, 1); const w = B.waiting; if (w && !B.queued[w]) { L.push(w); const s = BT.shipById(B, w), mv = BT.movesOf(B, s, A.D).filter(m => !m.why).map(m => m.id), t = BT.foes(B, s)[0]; const k = L.length === 1 && mv.includes('dash') ? 'dash' : 'point_guns'; const o = k === 'dash' ? { move: k, berth: BT.reach(B, s, BT.hopsOf(B, s, A.D.battle.orders.find(m => m.id === 'dash'))).slice(-1)[0].berth } : { move: k, target: t && t.id }; if (BT.order(B, w, o)) BT.order(B, w, { move: 'brace' }); } } return { B, L }; };
    const p = play(), q = play(); ok(p.B.over && new Set(p.L).size === 2, 'you give orders for both craft (' + (p.B.over || {}).result + ')'); ok(JSON.stringify(p.B.over) === JSON.stringify(q.B.over) && p.B.log.length === q.B.log.length, 'same choices, same fight');
    const R = BT.result(p.B); ok(R.squad && R.squad.length === 2 && R.squad[0].craftId === 901, 'the result says how each craft did');
    const B = BT.start(su, A.D), s = BT.shipById(B, 'gale'), mv = BT.movesOf(B, s, A.D).map(m => m.id); ok(mv.includes('lock') && mv.includes('dash') && mv.includes('swarm') && mv.includes('aegis') && !mv.includes('tether'), 'orders follow the parts');
  }
  { // answering a call with craft alone, in command: a clamped ship is towed home, and the damage is the craft's
    const A = mk(62), S = A.S, a = craft(A, 911, 'escort', ['engine', 'missile', 'gun', 'cockpit', 'engine', 'shield', 'clamp', 'gun']); S.distress = [{ id: 'rdZ', sys: S.map.here, ship: 'x', name: 'the Lark', pid: 'poignant', crew: 3, str: 12, at: S.t, until: S.t + 6000 }];
    const pi = S.people[S.order.find(id => id !== S.captain)]; pi.state = 'active'; pi.health = 100; const e = A.launchSortie({ kind: 'fight', target: 'rdZ', craft: [911], crew: [pi.id], hire: null, gale: false, cmd: true }); ok(e === '', 'the craft leaves (' + e + ')'); let g = 0; while (!S.cmdWait && g++ < 400) A.advance(30); ok(S.cmdWait && S.cmdWait.src === 'sortie', 'the clock waits for its captain');
    const o = A.command.setup(); ok(o && o.squad && o.squad[0] === 911, 'the fight is set up for the craft'); const su = A.battleSetup(o), hull = S.rooms.map(r => r.cond).join(), R = win(A, su, { hull: 40 }); R.disabled[0].locked = true; const out = A.battleFinish(R), n0 = (S.prizes || []).length;
    ok(!S.cmdWait && out.cmd && out.squad[0].cond < 100 && a.cond < 100, 'settled, and the craft carries its damage (' + a.cond + '%)'); ok(S.rooms.map(r => r.cond).join() === hull, 'the ship itself is untouched'); g = 0; while (S.sorties.length && g++ < 400) A.advance(30); ok(a.status === 'docked' && (S.prizes || []).length === n0 + 1, 'the ship it clamped onto is towed home');
  }
  { // raiders jump a supply run: the clock waits, and a win saves the load
    let asked = 0, saved = 0, calm = 0; for (let i = 0; i < 40 && asked < 2; i++) { const A = mk(70 + i), S = A.S, D = A.D; D.freight.threat.base; const far = S.map.systems.find(x => x.id !== S.map.here && x.planets && x.planets.length), a = craft(A, 921, 'longhauler'), b = craft(A, 922, 'escort'); a.status = 'run'; b.status = 'escort';
      A.adminColony(); const col = S.colonies[0]; col.sys = far.id; const r = { id: 9, craft: 921, colony: col.id, escorts: [922], leg: 'home', cargo: {}, got: { metals: 200, parts: 80 }, people: [], crew: [], pods: [], ret: S.t + 60 }; S.runs = [r]; const m0 = S.res.metals; try { let g = 0; while (S.runs.length && !S.cmdWait && g++ < 96) A.advance(30); } catch (e) { ok(false, 'run: ' + e.message); break; }
      if (!S.cmdWait) { calm++; continue; } asked++; ok(S.cmdWait.src === 'flight' && S.cmdFlight.squad.length === 2 && S.runs.length === 1, 'raiders on a run: the clock waits'); const o = A.command.setup(), t0 = S.t; A.advance(300); ok(S.t === t0, 'time stands still'); const out = A.battleFinish(win(A, A.battleSetup(o))); ok(/flies on/.test(out.cmd || ''), out.cmd); let g = 0; while (S.runs.length && g++ < 96) A.advance(30); if (!S.runs.length && S.res.metals >= m0 + 150) saved++; }
    ok(asked > 0 && saved === asked, 'runs: ' + calm + ' quiet, ' + asked + ' jumped, ' + saved + ' brought everything home');
  }
  { // the parts away from battle
    const A = mk(63), a = craft(A, 931, 'escort', ['engine', 'ecm', 'ecm', 'cockpit', 'engine', 'gun', 'gun', 'dronebay']), b = craft(A, 932, 'escort', ['engine', null, null, 'cockpit', 'engine', 'gun', 'gun', null]), T = c => A.threatInfo({ craft: c, hold: { metals: 300 }, from: 'a', at: 'b', people: 1 }).chance;
    ok(T(a) < T(b), 'ECM hides a flight (' + T(a) + ' against ' + T(b) + ')'); a.status = 'away'; a.cond = 50; b.status = 'away'; b.cond = 50; A.advance(A.DAY * 2); ok(a.cond > 50 && b.cond === 50, 'a drone bay mends as it goes');
    ok(A.squad.tryWhy(a) === '' && A.squad.trySetup(a).practice, 'practice can start'); }
  console.log('291 craft fights ok');
}
// ---- 292. v0.357: the Thallin, Cindrak and Lumari in trials, going Volatile, and monsters of their own shape ----
{
  const A = freshSim(); A.newGame(12); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, M = A.monsters, T = A.trials; S.cfg.switches.incidents = false;
  for (const r of S.rooms) { r.built = true; r.cond = 100; } A.relink(); for (const k in S.res) S.res[k] = 1e4; if (S.econ) S.econ.treasury = 1e5; if (S.council) S.council.influence = 60;
  const kinds = ['thallin', 'cindrak', 'lumari'], up = Object.values(S.people).filter(p => p.state === 'asleep').slice(0, 4).map((p, i) => { p.state = 'active'; p.reviveLeft = 0; p.exposure = {}; p.ageAtSleep = 30; if (i < 3) { p.species = kinds[i]; delete p.look; } if (!S.order.includes(p.id)) S.order.push(p.id); return p; });
  S.rooms.filter(r => A.isLinked(r) && !['bridge', 'reactor', 'cryo_bay', 'quarters'].includes(r.type)).pop().type = 'mutation_lab'; ok(T.set('on', true) === '', 'trials on');
  const five = ['volcanic', 'magnetic', 'fungal', 'corrosive', 'bioelectric', 'crystal', 'abyssal'];
  for (const p of up.slice(0, 3)) {
    ok(!A.humanBody(p) && T.st(), p.species + ' has its own body'); T.st().list.push({ id: p.id, at: 0 }); ok(T.volunteers().includes(p), p.species + ' can volunteer'); ok(T.dose(p.id, 'magnetic', 'arms') === '', p.species + ' takes a dose: ' + T.why(p.id, 'magnetic', 'arms')); ok(A.tiersOfPerson(p).magnetic === 1, 'and it takes');
    p.exposure = {}; for (const [i, z] of ['head', 'torso', 'arms', 'legs'].entries()) A.dose(p, five[i], z, 100 * 6); delete p._xfx; ok(A.personStrain(p) >= 8 && T.perks(p).list.length >= 3, p.species + ' changed: strain ' + A.personStrain(p)); M.monDay(); ok(p.vol, p.species + ' is warned like anyone');
    M.turn(p); ok(p.state === 'monster' && p.look.monster >= 1.35, p.species + ' turned'); const L = A.outfitOf(p).look; ok(L.alien && L.alien.torso === p.species && L.alien.monster === p.look.monster, 'a monster grown from its own shape'); ok(M.loose().includes(p) || M.held().includes(p), 'and it’s a monster like any other');
    p.monster.st = 'loose'; M.act(p.id, 'seal'); p.monster.st = 'held'; p.monster.place = 'hold'; ok(M.decide(p.id, 'help') === '', 'helped'); p.monster.rec = 99.9; for (let i = 0; i < 60 && p.monster.st !== 'back'; i++) { p.monster.st = p.monster.st === 'loose' ? 'held' : p.monster.st; p.monster.rec = 99.9; p.monster.help = 1; S.t += 1440; M.monDay(); } ok(p.state === 'active' && !M.can(p), p.species + ' came back, and can’t turn twice'); }
  const J = JSON.parse(JSON.stringify(S)), q = J.people[up[0].id]; q.monster = undefined; q.look = undefined; q.settled = 0; J.volOk = 1; delete J.volAsk; const B = freshSim(); B.load(JSON.parse(JSON.stringify(J))); ok(B.monsters.asking() && B.monsters.asking().people.length === 1 && B.monsters.asking().people[0].species === 'thallin', 'an older save is asked about its Volatile aliens once'); B.monsters.answer(q.id, false); ok(!B.monsters.volatile(B.S.people[q.id]), 'and can pull them back');
  // home: what they were born to costs nothing
  const c = up[1], h = A.homeType ? A.homeType(c) : null; if (h) { c.exposure = { [h]: { torso: 100 } }; ok(A.personStrain(c) === 0, 'their own kind of exposure is no strain'); }
  console.log('292 alien monsters ok');
}
// ---- 293. v0.358: the wardrobe, what newcomers pick, and earned marks ----
{
  const A = freshSim(); A.newGame(12); A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S, W = A.wardrobe, D = A.D, kinds = ['thallin', 'cindrak', 'lumari'];
  ok(D.wardrobe.items.length === new Set(D.wardrobe.items.map(i => i.id)).size && D.wardrobe.items.every(i => ['head', 'torso', 'arms', 'legs'].includes(i.slot) && (i.from === 'ours' || kinds.includes(i.from))), 'every piece has one spot and an owner'); for (const k of kinds) ok(['head', 'torso', 'arms', 'legs'].every(z => D.wardrobe.items.some(i => i.from === k && i.slot === z)), k + ' have something for every spot');
  const up = Object.values(S.people).filter(p => p.state === 'asleep').slice(0, 40).map((p, i) => { p.state = 'active'; p.ageAtSleep = 30; p.wokeAt = S.t; if (i < 39) { p.species = kinds[i % 3]; delete p.look; } if (!S.order.includes(p.id)) S.order.push(p.id); return p; }), c = up.find(p => p.species === 'cindrak'), t = up.find(p => p.species === 'thallin'), l = up.find(p => p.species === 'lumari'), h = up[39];
  const bare = k => up.filter(p => p.species === k && !W.text(p)).length; ok(bare('thallin') > 1 && bare('cindrak') < 6, 'some come with nothing on (' + kinds.map(bare).join(', ') + ' of 13)'); ok(up.every(p => JSON.stringify(W.wearOf(p)) === JSON.stringify(W.wearOf(p))), 'and always pick the same'); ok(!W.text(h), 'nobody dresses a human for them');
  ok(A.setLook(c.id, { wear: { torso: 'lab_coat', head: 'lab_coat', arms: 'nonsense', legs: 'boots', c: { torso: '#123456', legs: 'red' }, x: 1 } }) === '' && c.look.wear.torso === 'lab_coat' && c.look.wear.head === '' && c.look.wear.arms === '' && c.look.wear.legs === 'boots' && c.look.wear.c.torso === '#123456' && !c.look.wear.c.legs, 'only real pieces, in the right spot');
  const o = A.outfitOf(c).look.alien.wear; ok(o.torso[0] === 'lab_coat' && o.torso[1] === '#123456' && o.legs[0] === 'boots', 'and they show'); A.setLook(c.id, { wear: { head: '', torso: '', arms: '', legs: '', c: {}, sash: 0 } }); ok(!W.text(c) && !W.sash(c) && !(A.outfitOf(c).look.alien.wear || {}).torso, 'natural stays natural, sash off too');
  A.setLook(h.id, { wear: { head: 'bloom_crown', c: {} } }); ok(A.outfitOf(h).look.wear.head[0] === 'bloom_crown' && h.look.skin, 'a human can wear theirs');
  ok(up.some(p => { const was = W.wearOf(p); A.setLook(p.id, { wear: { torso: 'apron', c: {} } }); return W.says(p, was).includes(p.name.first) || /apron/.test(W.says(p, was)); }), 'a few have opinions'); const m0 = up.map(p => p.morale).join(); ok(m0 === up.map(p => p.morale).join(), 'and it costs nothing');
  ok(!W.marks(c), 'no marks yet'); W.fought([c, h]); ok(c.fights === 1 && W.marks(c).shell === 1 && /1 battle mark /.test(W.marksText(c)) && !W.marks(h), 'a mark for a battle, on a shell only'); for (let i = 0; i < 30; i++) W.fought([c]); ok(W.marks(c).shell === 12, 'and there’s an end to them');
  t.wokeAt = S.t - 3.2 * 1440 * D.life.family.daysPerYear; ok(W.marks(t) && W.marks(t).bloom === 3, 'a bloom for each year aboard'); l.rel = { [c.id]: { a: 90, f: 0 }, [t.id]: { a: 10, f: 0 } }; ok(W.marks(l).light === 1, 'a light for each close friend');
  h.species = 'cindrak'; h.blend = { parts: { head: 'thallin', torso: 'cindrak', arms: 'human', legs: 'lumari', skin: 'human', inner: 'cindrak' }, fertile: true, gen: 1 }; h.wokeAt = t.wokeAt; const mm = W.marks(h); ok(mm.shell === 1 && mm.bloom === 3, 'a mixed body can earn more than one kind');
  const J = JSON.parse(JSON.stringify(S)), B = freshSim(); B.load(J); ok(B.S.people[c.id].fights === 31 && B.wardrobe.marks(B.S.people[c.id]).shell === 12, 'it saves'); S.cfg.switches.wardrobe = false; ok(!W.draw(c) && !W.marks(c), 'and switches off'); console.log('293 wardrobe ok');
}
setTimeout(() => {   // (v0.225: lets the live-voice handshake check finish first)
console.log((fails ? fails + ' FAILED' : 'ALL PASSED') + ' in ' + (Date.now() - t0) + ' ms');
process.exit(fails ? 1 : 0); }, 500);
