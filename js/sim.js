/* SPACED: Manifest — simulation core (v0.1)
   No DOM in this file. Runs in the browser and in Node (tests).
   Deterministic: every random roll uses the ship's own rand(), so the same
   seed and the same actions always give the same ship. */
(function (root) {
'use strict';
const VERSION = '0.3.0';
const DAY = 1440, STEP = 10;           // game minutes per day; sim step
const DECKS = 3, START_COLS = 14, HULL_STEP = 4;
let D = null, S = null;                 // data, state
const listeners = [];

/* ---------- helpers ---------- */
const idx = a => { const o = {}; for (const x of a) o[x.id] = x; return o; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function rand() { let a = S.rng = (S.rng + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : '');
const r1 = v => Math.round(v * 10) / 10;

function setData(d) {
  D = d;
  D.room = idx(d.rooms); D.skill = idx(d.skills); D.duty = idx(d.duties); D.mission = idx(d.missions); D.dept = idx(d.departments);
}

/* ---------- new game ---------- */
const START_ROOMS = [
  ['bridge', 0, 0], ['ai_core', 0, 3], ['quarters', 0, 5], ['galley', 0, 7],
  ['hydroponics', 1, 0], ['air_scrubber', 1, 3], ['water_reclaimer', 1, 5], ['quartermaster', 1, 7],
  ['cryo_bay', 2, 0], ['reactor', 2, 4], ['workshop', 2, 7],
];
function newGame(seed) {
  S = {
    version: VERSION, seed: seed >>> 0, rng: seed >>> 0, t: 8 * 60, act: 1, cols: START_COLS,
    res: { food: 110, water: 300, air: 100, fuel: 40, metals: 120, parts: 40, medicine: 20, research: 0 },
    power: { gen: 0, use: 0, short: false }, battery: 0, batteryCap: 0,
    trust: D.config.aiTrust.start, rooms: [], uid: 1, people: {}, order: [], captain: null, heir: null, acting: null,
    missions: [], log: [], stats: { woke: 0, deaths: 0, missions: 0, built: 0 }, over: false,
    flags: {}, cfg: { offlineMode: 'steward', switches: { podDecay: true, breakdowns: true, needs: true } },
    suggestion: null, lastReal: 0,
  };
  for (const [type, deck, x] of START_ROOMS) addRoom(type, deck, x, true);
  powerStep(true);
  for (const p of D.manifest.sleepers) {
    S.people[p.id] = Object.assign(JSON.parse(JSON.stringify(p)), {
      state: 'asleep', reviveLeft: 0, duty: null, trainSkill: null, health: 100, morale: 60, xp: {}, isCaptain: false, look: randomLook(),
    });
    S.order.push(p.id);
  }
  return S;
}
function randomLook() {
  const L = D.story.looks, pk = a => a[Math.floor(rand() * a.length)];
  return { skin: pk(L.skin), hair: pk(L.hair), hairStyle: pk(L.hairStyle), suit: pk(L.suit) };
}
function addRoom(type, deck, x, built) {
  const def = D.room[type];
  const r = { uid: S.uid++, type, deck, x, w: def.w, built: !!built, progress: 0, cond: 100 };
  S.rooms.push(r); return r;
}

/* ---------- captain ---------- */
function createCaptain(o) {
  const bg = D.story.backgrounds.find(b => b.id === o.background) || D.story.backgrounds[0];
  const p = {
    id: 'CAPT', pod: 'A-0-00', name: { first: o.first || 'Unnamed', last: o.last || '' }, gender: o.gender || 'woman', attraction: o.attraction || 'both',
    ageAtSleep: o.age || 35, origin: o.origin || 'Unknown (records damaged)', earthProfession: bg.label, dept: D.skill[Object.keys(bg.skills)[0]].dept,
    stats: o.stats, skills: Object.assign({ leadership: 1 }, bg.skills), traits: o.traits || {}, interests: [], goal: 'explorer',
    podCondition: 100, fileIntegrity: 100, revivalDays: 0, exposure: { hollow: { head: 8, torso: 8, arms: 8, legs: 8, internal: 8 } },
    family: [], secret: '', aiPriority: 100, background: bg.id,
    state: 'active', reviveLeft: 0, duty: 'command_watch', trainSkill: null, health: 85, morale: 70, xp: {}, isCaptain: true, look: o.look || randomLook(), line: 1,
  };
  S.people.CAPT = p; S.order.unshift('CAPT'); S.captain = 'CAPT'; S.stats.woke++;
  computeSuggestion();
  return p;
}

/* ---------- queries ---------- */
const P = id => S.people[id];
const awake = () => S.order.map(P).filter(p => p.state === 'active' || p.state === 'reviving' || p.state === 'mission');
const working = () => S.order.map(P).filter(p => p.state === 'active');
const sleepers = () => S.order.map(P).filter(p => p.state === 'asleep');
const fullName = p => (p.name.first + ' ' + p.name.last).trim();
const roomOk = type => S.rooms.some(r => r.type === type && r.built && r.cond >= 30);
const hasRoom = type => S.rooms.some(r => r.type === type && r.built);
const beds = () => S.rooms.filter(r => r.type === 'quarters' && r.built).length * 4;

function effSkill(p, skillId) {
  const sk = D.skill[skillId]; if (!sk) return 0;
  const lvl = p.skills[skillId] || 0;
  let e;
  if (lvl > 0) e = lvl + (p.xp[skillId] || 0) / ((lvl + 1) * 10);
  else {
    const best = Math.max(p.stats[sk.stat] || 1, p.stats[sk.stat2] || 1);
    const related = Object.keys(p.skills).some(k => p.skills[k] > 0 && D.skill[k] && D.skill[k].dept === sk.dept);
    e = best * (related ? 0.7 : 0.4);
  }
  return e * (0.5 + 0.5 * p.health / 100) * (0.8 + 0.4 * p.morale / 100);
}
function dutyOptions() {
  return D.duties.filter(d => d.room === 'anywhere' || hasRoom(d.room));
}
function isOffRole(p, dutyId) {
  const d = D.duty[dutyId]; if (!d) return false;
  return !(p.skills[d.skill] > 0);
}

/* ---------- logging ---------- */
function log(text, kind) {
  S.log.push({ t: S.t, text, kind: kind || 'info' });
  if (S.log.length > 400) S.log.splice(0, S.log.length - 400);
  for (const f of listeners) f({ type: 'log', text, kind });
}
const say = (key, o) => { log(fill(D.story.events[key] || key, o || {}), key === 'offline' ? 'cam' : (/died|starv|air|broken|power/.test(key) ? 'alert' : 'cam')); for (const f of listeners) f({ type: 'event', key }); };

/* ---------- actions ---------- */
function canWake(id) {
  const p = P(id); if (!p || p.state !== 'asleep') return 'Not asleep.';
  if (awake().length >= beds()) return 'No free bunks. Build more quarters.';
  const med = hasRoom('medbay') ? 2 : 3;
  if (S.res.food < 3) return 'Not enough food (3 needed).';
  if (S.res.medicine < med) return 'Not enough medicine (' + med + ' needed).';
  return '';
}
function wake(id) {
  const why = canWake(id); if (why) return why;
  const p = P(id), med = hasRoom('medbay') ? 2 : 3;
  S.res.food -= 3; S.res.medicine -= med;
  p.state = 'reviving'; p.reviveLeft = p.revivalDays * (hasRoom('medbay') ? 1 : 1.5); p.health = 60; p.wokeAt = S.t;
  S.stats.woke++;
  if (S.suggestion && S.suggestion.id === id) { S.trust = clamp(S.trust + 3, 0, 100); log('CAM: Thank you for listening.', 'cam'); }
  say('woke', { name: fullName(p) });
  checkAct(); computeSuggestion();
  return '';
}
function assign(id, dutyId, trainSkill) {
  const p = P(id); if (!p || (p.state !== 'active' && p.state !== 'reviving')) return 'Not available.';
  if (dutyId && !D.duty[dutyId]) return 'Unknown duty.';
  p.duty = dutyId || null; p.trainSkill = dutyId === 'train' ? (trainSkill || p.trainSkill || 'leadership') : null;
  return '';
}
function setHeir(id) { const p = P(id); if (!p || p.isCaptain || p.state === 'dead' || p.state === 'asleep') return 'Not eligible.'; S.heir = id; log(fullName(p) + ' is named heir to the captaincy.', 'info'); return ''; }

function canBuild(type, deck, x) {
  const def = D.room[type]; if (!def) return 'Unknown room.';
  if (def.unlockAct > S.act) return 'Unlocks later (act ' + def.unlockAct + ').';
  if (x < 0 || x + def.w > S.cols || deck < 0 || deck >= DECKS) return "Doesn't fit there.";
  for (const r of S.rooms) if (r.deck === deck && x < r.x + r.w && r.x < x + def.w) return 'Space is taken.';
  for (const k in def.cost) if ((S.res[k] || 0) < def.cost[k]) return 'Not enough ' + k + '.';
  return '';
}
function build(type, deck, x) {
  const why = canBuild(type, deck, x); if (why) return why;
  const def = D.room[type];
  for (const k in def.cost) S.res[k] -= def.cost[k];
  addRoom(type, deck, x, false);
  log('Construction started: ' + def.label + '. Assign someone to Construction.', 'info');
  return '';
}
function hullCost() { return { metals: 60 + (S.cols - START_COLS) * 10, parts: 15 }; }
function expandHull() {
  const c = hullCost();
  if (S.res.metals < c.metals || S.res.parts < c.parts) return 'Not enough materials.';
  S.res.metals -= c.metals; S.res.parts -= c.parts; S.cols += HULL_STEP;
  log('The hull is extended. Every deck gained ' + HULL_STEP + ' sections.', 'info');
  return '';
}
function freeSpans(deck) {
  const occ = new Array(S.cols).fill(false);
  for (const r of S.rooms) if (r.deck === deck) for (let i = r.x; i < r.x + r.w; i++) occ[i] = true;
  const out = []; let s = -1;
  for (let i = 0; i <= S.cols; i++) { if (i < S.cols && !occ[i]) { if (s < 0) s = i; } else if (s >= 0) { out.push({ x: s, w: i - s }); s = -1; } }
  return out;
}

/* ---------- missions ---------- */
const MISSION_DEFS = {
  orbital_scan: { base: 70, days: 0.5, needs: 'bridge', fuel: 0, show: true },
  salvage: { base: 40, days: 1.5, needs: 'hangar', fuel: 5, show: true },
};
function missionAvailable(type) { const m = MISSION_DEFS[type]; return !!m && hasRoom(m.needs); }
function missionOdds(type, team, prep) {
  const md = MISSION_DEFS[type], def = D.mission[type];
  const members = team.map(P).filter(Boolean);
  if (!members.length) return { odds: 0, exact: false };
  let odds = md.base;
  for (const sk of def.skills) {
    const effs = members.map(p => effSkill(p, sk));
    odds += Math.max(...effs) * 4 + (effs.reduce((a, b) => a + b, 0) / effs.length) * 1.5;
  }
  if (prep && prep.supplies) odds += 10;
  const spec = members.some(p => (p.skills.piloting || 0) >= 3 || (p.skills.navigation || 0) >= 3);
  if (spec) odds += 5;
  odds -= members.filter(p => p.health < 60).length * 5;
  odds = Math.round(clamp(odds, 5, 95));
  const exact = spec || S.trust >= 30;
  return { odds, exact, word: odds >= 80 ? 'very good' : odds >= 60 ? 'good' : odds >= 40 ? 'risky' : 'poor' };
}
function canLaunch(type, team, prep) {
  const md = MISSION_DEFS[type], def = D.mission[type];
  if (!missionAvailable(type)) return 'Needs a ' + D.room[md.needs].label + '.';
  if (!team.length) return 'Pick a team.';
  if (team.length < def.minTeam || team.length > def.maxTeam) return 'Team size ' + def.minTeam + '–' + def.maxTeam + '.';
  if (team.some(id => !P(id) || P(id).state !== 'active')) return 'Everyone on the team must be on their feet.';
  if (S.res.fuel < md.fuel) return 'Not enough fuel.';
  if (prep && prep.supplies && (S.res.food < 4 || S.res.parts < 4)) return 'Supplies cost 4 food and 4 parts.';
  if (team.length === working().length) return 'Someone has to stay aboard.';
  return '';
}
function launch(type, team, prep) {
  const why = canLaunch(type, team, prep); if (why) return why;
  const md = MISSION_DEFS[type], def = D.mission[type];
  const o = missionOdds(type, team, prep);
  S.res.fuel -= md.fuel; if (prep && prep.supplies) { S.res.food -= 4; S.res.parts -= 4; }
  for (const id of team) { const p = P(id); p.state = 'mission'; p.prevDuty = p.duty; p.duty = null; }
  const m = { uid: S.uid++, type, team: team.slice(), prep: prep || {}, odds: o.odds, start: S.t, end: S.t + Math.round(md.days * DAY), done: false };
  S.missions.push(m);
  if (team.includes(S.captain)) {
    S.acting = pickActing();
    log('Captain ' + fullName(P(S.captain)) + ' is leading the ' + def.label + ' team. ' + (S.acting ? fullName(P(S.acting)) + ' has the bridge.' : 'Nobody has the bridge.'), 'info');
  }
  if (o.odds < 40) { m.warned = true; log('CAM: I estimate those odds as poor. I advise against it.', 'cam'); }
  log(def.label + ' launched with ' + team.length + ' aboard.', 'info');
  return '';
}
function pickActing() {
  if (S.heir && P(S.heir) && P(S.heir).state === 'active') return S.heir;
  const c = working().filter(p => !p.isCaptain).sort((a, b) => effSkill(b, 'leadership') - effSkill(a, 'leadership'));
  return c.length ? c[0].id : null;
}
function resolveMission(m) {
  const def = D.mission[m.type];
  const r = rand() * 100;
  let result = r <= m.odds * 0.25 ? 'great' : r <= m.odds ? 'success' : r <= m.odds + (100 - m.odds) * 0.5 ? 'partial' : 'failure';
  let disaster = result === 'failure' && rand() < 0.3;
  const mult = { great: 1.5, success: 1, partial: 0.5, failure: 0 }[result];
  const got = [];
  if (m.type === 'salvage') {
    const g = { metals: ri(20, 45), parts: ri(8, 18), fuel: ri(5, 14), food: ri(0, 10) };
    for (const k in g) { const v = Math.round(g[k] * mult); if (v) { S.res[k] += v; got.push('+' + v + ' ' + k); } }
  } else {
    const v = Math.round(ri(5, 10) * mult); if (v) { S.res.research += v; got.push('+' + v + ' research'); }
    if (mult) S.trust = clamp(S.trust + 1, 0, 100);
  }
  let note = '';
  for (const id of m.team) {
    const p = P(id); p.state = 'active'; p.duty = p.prevDuty || null; delete p.prevDuty;
    for (const sk of def.skills) gainXp(p, sk, mult ? 5 : 2);
    if (p.isCaptain) gainXp(p, 'leadership', 4);
  }
  if (disaster) {
    const victim = P(m.team[Math.floor(rand() * m.team.length)]);
    victim.health = Math.max(5, victim.health - 50);
    if (rand() < 0.35) { kill(victim, 'died on the ' + def.label.toLowerCase()); if (m.warned) S.trust = clamp(S.trust - 3, 0, 100); note = ' ' + fullName(victim) + ' did not come back.'; }
    else note = ' ' + fullName(victim) + ' was badly hurt.';
  }
  m.done = true; m.result = disaster ? 'disaster' : result;
  S.stats.missions++;
  const words = { great: 'A great haul.', success: 'Success.', partial: 'Partial success.', failure: 'They came back empty-handed.' };
  say('missionBack', { mission: def.label, result: (disaster ? 'Disaster.' : words[result]) + (got.length ? ' ' + got.join(', ') + '.' : '') + note });
  if (m.team.includes(S.captain) && P(S.captain) && P(S.captain).state === 'active') S.acting = null;
}

/* ---------- people over time ---------- */
function gainXp(p, sk, n) {
  if (!D.skill[sk]) return;
  p.xp[sk] = (p.xp[sk] || 0) + n;
  const lvl = p.skills[sk] || 0, need = (lvl + 1) * 10;
  if (lvl < 5 && p.xp[sk] >= need) { p.xp[sk] -= need; p.skills[sk] = lvl + 1; log(fullName(p) + ' improved at ' + D.skill[sk].label + ' (level ' + (lvl + 1) + ').', 'good'); }
}
function kill(p, why) {
  p.state = 'dead'; p.duty = null; p.diedAt = S.t; p.cause = why;
  S.stats.deaths++;
  if (S.heir === p.id) S.heir = null;
  if (p.isCaptain) succession(p);
  checkOver();
}
function succession(old) {
  old.isCaptain = false;
  let heir = S.heir && P(S.heir) && ['active', 'reviving', 'mission'].includes(P(S.heir).state) ? P(S.heir) : null;
  let picked = false;
  if (!heir) {
    const c = awake().sort((a, b) => (effSkill(b, 'leadership') + b.aiPriority / 25) - (effSkill(a, 'leadership') + a.aiPriority / 25));
    heir = c[0] || null; picked = !!heir;
  }
  if (!heir) { S.captain = null; return; }
  heir.isCaptain = true; heir.line = (old.line || 1) + 1; S.captain = heir.id; S.heir = null; S.acting = null;
  say('captainDied', { name: fullName(old), heir: fullName(heir) });
  if (picked) { say('aiPicked', { heir: fullName(heir) }); S.flags.aiPickedCaptain = true; }
}
function checkOver() {
  if (!awake().length && !sleepers().length) { S.over = true; log('There is no one left. The Virgin Gale drifts on, silent.', 'alert'); }
}
function checkAct() {
  const n = awake().length;
  if (S.act < 2 && n >= 5) { S.act = 2; say('act2'); }
  if (S.act < 3 && n >= 12) { S.act = 3; say('act3'); }
}
function computeSuggestion() {
  const sl = sleepers(); if (!sl.length) { S.suggestion = null; return; }
  const aw = awake(), has = sk => aw.some(p => (p.skills[sk] || 0) >= 2);
  const foodDays = S.res.food / Math.max(1, aw.length);
  const want = !has('repair') ? ['repair', 'We need hands to build a med bay.'] :
    !has('cryo_tech') ? ['cryo_tech', 'A cryo technician would make revivals safer and slow pod failure.'] :
    foodDays < 10 ? ['botany', 'Food is running low. We need someone who can grow it.'] :
    !has('reactor_ops') ? ['reactor_ops', 'The reactor needs a trained hand.'] :
    !has('life_systems') ? ['life_systems', 'Air and water systems need tending.'] :
    !has('piloting') && hasRoom('hangar') ? ['piloting', 'The hangar needs a pilot.'] : ['', 'This one matters. I would rather not say why yet.'];
  let c = want[0] ? sl.filter(p => (p.skills[want[0]] || 0) >= 2) : [];
  if (!c.length) c = sl.slice();
  c.sort((a, b) => (want[0] ? (b.skills[want[0]] || 0) - (a.skills[want[0]] || 0) : 0) || b.aiPriority - a.aiPriority || (a.podCondition - b.podCondition));
  S.suggestion = { id: c[0].id, reason: want[1] };
}

/* ---------- the daily tick ---------- */
const okRooms = type => S.rooms.filter(r => r.type === type && r.built && r.cond >= 30);
const okCount = type => okRooms(type).length;
function slots(type) { return okRooms(type).reduce((a, r) => a + Math.max(1, D.room[type].staff || 1), 0); }
/* Workers fill a room's staff slots at full strength; extra people help at 25%. */
function shiftOutput(dutyId) {
  const d = D.duty[dutyId];
  const ws = working().filter(p => p.duty === dutyId).map(p => effSkill(p, d.skill)).sort((a, b) => b - a);
  if (d.room === 'anywhere') return ws.reduce((a, b) => a + b, 0);
  const n = slots(d.room);
  return ws.reduce((a, e, i) => a + (i < n ? e : e * 0.25), 0);
}
/* Power first: reactors, crew, storage batteries. Sets S.power for the day. */
function powerStep(apply) {
  const reactors = okCount('reactor'), fueled = S.res.fuel > 0;
  const crew = reactors && fueled ? shiftOutput('reactor_shift') * 2 : 0;
  const gen = reactors && fueled ? reactors * 30 + crew : 4;
  const use = S.rooms.filter(r => r.built && r.cond >= 30).reduce((a, r) => a + Math.max(0, -D.room[r.type].power), 0);
  const cap = okCount('power_storage') * 30;
  let battery = Math.min(S.battery || 0, cap), short = false;
  const net = gen - use;
  if (net >= 0) battery = Math.min(cap, battery + net);
  else if (battery >= -net) battery += net;
  else { battery = 0; short = true; }
  if (apply) { S.power = { gen: r1(gen), use: r1(use), short, crew: r1(crew), reactors }; S.battery = r1(battery); S.batteryCap = cap; }
  return { gen, use, short, cap, battery };
}
/* Every daily resource flow, itemized. The day applies these; the status panel shows them. */
function flows() {
  const n = awake().length, out = shiftOutput, pf = S.power.short ? 0.6 : 1;
  const F = { food: [], water: [], air: [], power: [], fuel: [], research: [], parts: [], metals: [] };
  const add = (k, src, v) => { if (Math.abs(v) > 0.001) F[k].push({ src, v: Math.round(v * 100) / 100 }); };
  const reactors = okCount('reactor'), fueled = S.res.fuel > 0;
  if (reactors && fueled) { add('power', 'Reactor' + (reactors > 1 ? ' ×' + reactors : '') + ' (automatic)', reactors * 30); add('power', 'Reactor crew', out('reactor_shift') * 2); }
  else add('power', reactors ? 'Backup cells (no fuel!)' : 'Backup cells (no working reactor!)', 4);
  const byType = {};
  for (const r of S.rooms) if (r.built && r.cond >= 30 && D.room[r.type].power < 0) byType[r.type] = (byType[r.type] || 0) + D.room[r.type].power;
  for (const t in byType) add('power', D.room[t].label, byType[t]);
  if (reactors && fueled) add('fuel', 'Reactor burn', -reactors * (out('refuel_reactor') > 0 ? 0.4 : 0.6));
  const hydro = okCount('hydroponics');
  if (hydro) { add('food', 'Hydroponics' + (hydro > 1 ? ' ×' + hydro : '') + ' (automatic)', hydro * 1.5 * pf); add('food', 'Crop crew', (out('tend_crops') * 1.1 + out('harvest_crops') * 0.5) * pf); }
  const aqua = okCount('aquaculture');
  if (aqua) { add('food', 'Aquaculture' + (aqua > 1 ? ' ×' + aqua : '') + ' (automatic)', aqua * 1 * pf); add('food', 'Fish tank crew', out('fish_tanks') * 0.8 * pf); }
  const cooks = out('cook_meals') > 0;
  add('food', 'Meals for ' + n + (cooks ? '' : ' (no cook: 10% waste)'), -n * (cooks ? 1 : 1.1));
  const recl = okCount('water_reclaimer');
  const rate = recl ? Math.min(0.97, 0.75 + 0.05 * recl + 0.03 * out('water_reclaim')) : 0.3;
  add('water', 'Drinking and washing', -n * 3);
  add('water', 'Reclaimed (' + Math.round(rate * 100) + '%' + (recl ? '' : ', no working reclaimer') + ')', n * 3 * rate);
  const scrubbers = okCount('air_scrubber');
  add('air', 'Scrubbers' + (scrubbers > 1 ? ' ×' + scrubbers : '') + ' (automatic)', scrubbers * 4 * 2 * pf);
  add('air', 'Scrubber crew', out('scrubber_maint') * 1.5 * 2 * pf);
  if (hydro) add('air', 'Plants in hydroponics', hydro * 2 * 2 * pf);
  add('air', 'Breathing (' + n + ')', -n * 2);
  if (okCount('lab')) add('research', 'Research crew', out('research_shift') * 0.5 * pf);
  if (okCount('fabricator')) { const f = Math.min(out('fab_parts') * pf, S.res.metals); add('parts', 'Fabricator', f); add('metals', 'Fabricator feedstock', -f); }
  const sum = {}; for (const k in F) sum[k] = F[k].reduce((a, x) => a + x.v, 0);
  return { F, sum, pf };
}
function day() {
  const sw = S.cfg.switches, aw = awake(), work = working(), n = aw.length;
  const offline = !!S.offlineRun;
  const out = id => shiftOutput(id);
  powerStep(true);
  if (S.power.short && !S.flags.powerWarned) { say('power'); S.flags.powerWarned = true; }
  if (!S.power.short) S.flags.powerWarned = false;
  const fl = flows(), pf = fl.pf, cooks = out('cook_meals');
  for (const k of ['food', 'water', 'fuel', 'research', 'parts', 'metals']) S.res[k] += fl.sum[k];
  S.res.air = clamp(S.res.air + fl.sum.air, 0, 100);
  // healing
  const heal = (roomOk('medbay') ? 4 : 1) + out('med_shift') * 3;
  for (const p of aw) if (p.health < 100) { const h = Math.min(100 - p.health, heal + (p.state === 'reviving' ? 2 : 0)); p.health += h; if (h > 2 && S.res.medicine > 0 && p.health < 50) S.res.medicine = Math.max(0, S.res.medicine - 0.1); }
  // needs
  if (sw.needs) {
    const short = [];
    if (S.res.food < 0) { S.res.food = 0; short.push('food'); }
    if (S.res.water < 0) { S.res.water = 0; short.push('water'); }
    if (S.res.air < 25) short.push('air');
    if (short.length) {
      if (!S.flags.needWarned) { say(short.includes('food') ? 'starving' : 'air'); S.flags.needWarned = true; }
      for (const p of aw) {
        p.morale = clamp(p.morale - 6, 0, 100);
        if (!offline || S.cfg.offlineMode === 'hardcore') { p.health -= 6 * short.length; if (p.health <= 0) { kill(p, 'died of ' + short.join(' and ') + ' shortage'); S.trust = clamp(S.trust - 4, 0, 100); } }
        else p.health = Math.max(20, p.health - 2);
      }
    } else S.flags.needWarned = false;
  }
  // morale
  for (const p of work) {
    let target = 60 + (cooks > 0 ? 5 : -5) + (roomOk('mess_hall') ? 5 : 0) + (roomOk('observation') ? 4 : 0) + (S.power.short ? -8 : 0);
    if (p.duty && isOffRole(p, p.duty)) target -= 6 * ((p.traits.ambition || 50) / 50);
    if (!p.duty) target -= 4;
    p.morale = clamp(p.morale + (target - p.morale) * 0.15, 0, 100);
  }
  // xp from shifts
  for (const p of work) {
    if (!p.duty) continue;
    if (p.duty === 'train') gainXp(p, p.trainSkill, hasRoom('archive') ? 1.8 : 1.2);
    else gainXp(p, D.duty[p.duty].skill, 0.6);
  }
  // construction
  const site = S.rooms.find(r => !r.built);
  if (site) {
    site.progress += (1 + out('construct') * 1.5) * pf;   // CAM's drones always help a little
    if (site.progress >= site.w * 6) { site.built = true; S.stats.built++; say('built', { room: D.room[site.type].label }); computeSuggestion(); }
  }
  // breakdowns + repair
  if (sw.breakdowns) {
    const fix = out('repair_rounds') * 3 + out('fix_breakdown') * 6;
    for (const r of S.rooms) {
      if (!r.built) continue;
      const was = r.cond;
      r.cond = clamp(r.cond - rand() * 1.4 + fix / Math.max(1, S.rooms.length) * 1.5, 0, 100);
      if (was >= 30 && r.cond < 30) say('broken', { room: D.room[r.type].label });
    }
  }
  // AI core
  S.trust = clamp(S.trust + out('ai_core_maint') * 0.15, 0, 100);
  // cryo
  const revive = out('revive_sleeper'), podCare = out('pod_maint');
  for (const p of S.order.map(P)) {
    if (p.state === 'reviving') {
      p.reviveLeft -= 1 + revive * 0.25;
      if (p.reviveLeft <= 0) {
        p.state = 'active'; p.morale = 60;
        if (!hasRoom('medbay') && rand() < 0.08) { p.health = Math.min(p.health, 40); log(fullName(p) + ' had a hard revival without a med bay.', 'alert'); }
        say('revived', { name: fullName(p) });
      }
    } else if (p.state === 'asleep' && sw.podDecay) {
      p.podCondition = r1(p.podCondition - Math.max(0.03, 0.15 - podCare * 0.02));
      if (p.podCondition <= 0) { kill(p, 'pod failure'); say('podDied', { pod: p.pod, name: fullName(p) }); S.trust = clamp(S.trust - 4, 0, 100); }
    }
    for (const z in (p.exposure.hollow || {})) if (p.state !== 'dead') p.exposure.hollow[z] = r1(p.exposure.hollow[z] + 0.01);
  }
  for (const k in S.res) S.res[k] = r1(Math.max(0, S.res[k]));
  computeSuggestion();
}

/* ---------- time ---------- */
function advance(minutes) {
  if (S.over) return;
  let left = Math.floor(minutes);
  while (left > 0 && !S.over) {
    const step = Math.min(STEP, left);
    const before = Math.floor(S.t / DAY);
    S.t += step; left -= step;
    for (const m of S.missions) if (!m.done && S.t >= m.end) resolveMission(m);
    if (Math.floor(S.t / DAY) > before) day();
  }
  S.missions = S.missions.filter(m => !m.done || S.t - m.end < DAY * 3);
}
/* catch-up after the player was away: capped, AI safe mode by default */
function catchUp(realMs) {
  if (S.cfg.offlineMode === 'paused' || !realMs || realMs < 60000) return null;
  const capMs = D.config.offline.catchUpCapHours * 3600000;
  const ms = Math.min(realMs, capMs);
  const gameMin = Math.floor(ms / (D.config.time.realMinutesPerGameDayAt1x * 60000) * DAY);
  const before = { day: Math.floor(S.t / DAY), deaths: S.stats.deaths, food: S.res.food, missions: S.stats.missions };
  S.offlineRun = true; advance(gameMin); S.offlineRun = false;
  const summary = (Math.floor(S.t / DAY) - before.day) + ' days passed. ' + (S.stats.missions - before.missions) + ' missions returned. ' +
    (S.stats.deaths - before.deaths ? (S.stats.deaths - before.deaths) + ' lost. ' : 'Nobody was lost. ') + 'Food: ' + Math.round(S.res.food) + '.';
  say('offline', { summary });
  return summary;
}

/* ---------- save ---------- */
function serialize() { return JSON.stringify(S); }
function load(json) {
  S = typeof json === 'string' ? JSON.parse(json) : json;
  if (S.battery == null) { S.battery = 0; S.batteryCap = 0; }   // saves from v0.1
  S.version = VERSION;
  powerStep(true);
  return S;
}
function fingerprint() {
  const s = JSON.stringify(Object.assign({}, S, { lastReal: 0 }));
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

const api = {
  VERSION, DAY, DECKS, setData, newGame, createCaptain, wake, canWake, assign, setHeir, build, canBuild, expandHull, hullCost, freeSpans,
  launch, canLaunch, missionOdds, missionAvailable, MISSION_DEFS, advance, catchUp, serialize, load, fingerprint,
  effSkill, isOffRole, dutyOptions, flows, slots, okCount, shiftOutput, powerStep, awake, working, sleepers, fullName, beds, hasRoom, roomOk, computeSuggestion,
  get S() { return S; }, get D() { return D; }, on: f => listeners.push(f), rand: () => rand(),
};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
