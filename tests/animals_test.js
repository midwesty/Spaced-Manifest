/* Tests for the animal work of v0.330 on: young ones, tanks, crossbreeds, the aviary, work crews, pets, parts. Quick: node tests/animals_test.js */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(__dirname, 'sim_test.js'), 'utf8'), data = new Function('load', 'return ' + src.slice(src.indexOf('function data()'), src.indexOf('function freshSim')).trim())(f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')));
let fails = 0; const t0 = Date.now(), ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } }, near = (a, b, e) => Math.abs(a - b) < (e || 1e-6);
function fresh(seed) {   // a small ship with everything built, plenty in store, and empty pens
  delete require.cache[require.resolve('../js/sim.js')]; const A = require('../js/sim.js'); A.setData(data()); A.newGame(seed || 5); for (const k of ['events', 'sickness']) A.S.cfg.switches[k] = false;
  A.createCaptain({ first: 'T', last: 'C', background: 'engineer', stats: { might: 3, agility: 3, wit: 3, grit: 3, tech: 3, presence: 3 } }); const S = A.S; for (const r of S.rooms) { r.built = true; r.cond = 100; } A.relink(); S.herds = []; S.pens = [];
  const fill = () => { for (const k of ['food', 'water', 'air', 'fuel', 'medicine', 'metals', 'parts', 'exotics', 'organics', 'chemicals', 'crystals']) S.res[k] = 1e5; for (const r of S.rooms) r.cond = 100; }; fill();
  const spare = S.rooms.filter(r => A.isLinked(r) && !['bridge', 'reactor', 'cryo_bay', 'quarters'].includes(r.type)), put = (t, n, mk) => Object.assign(spare.pop(), { type: t, size: n || 6, mk: mk || 1 });
  const herd = (sp, n, o) => { const h = Object.assign({ id: S.uid++, src: 'earth', sp, count: n, tame: 1, health: 90 }, o); S.herds.push(h); return h; }, days = n => { for (let i = 0; i < n; i++) { fill(); for (const h of S.herds) if (!h.sickOk) h.health = Math.max(80, h.health); A.advance(1440); } };
  return { A, S, D: A.D || data(), fill, put, herd, days }; }
// ---- v0.330: young ones in herds, automatic slaughter, the old parent, what became of a lab job ----
{
  const { A, S, put, herd, days } = fresh(5), K = A.herds, DAY = 1440; put('husbandry', 40); put('mutation_lab');
  const g = herd('cattle', 10); K.addYoung(g, 4, S.t + 20 * DAY); ok(K.youngOf(g) === 4 && K.adultsOf(g) === 6, 'four young among ten');
  const one = A.herdDef(g).size * 10; ok(near(K.foodOf(g, 6), one * 6) && near(K.foodOf(g, 8), one * 7), 'grown ones first, young worth half');
  g.traits = { yield: 2 }; ok(near(K.foodOf(g, 1), one * A.herdDef(g).yieldMul) && A.herdDef(g).yieldMul > 1.2, 'produces more counts'); g.cap = 8; g.extra = 'eat'; g.sickOk = 1; g.health = 40; const m0 = S.meatToday || 0; let fed = 0; { const c0 = g.count; days(1); fed = g.lastCull; ok(g.count === 8 && fed === 2 && K.youngOf(g) === 4, 'the extras go, grown ones first'); }
  delete g.sickOk; delete g.cap; delete g.extra; const J = JSON.parse(JSON.stringify(g)); days(21); ok(K.youngOf(g) === 0 && !g.yg, 'and they grow up');
  // moving young into a herd keeps them young; a young herd doesn't breed
  const a = herd('goat', 5), b = herd('goat', 2, { juvUntil: S.t + 30 * DAY }); ok(K.combine(b.id, a.id) === '' && a.count === 7 && K.youngOf(a) === 2, 'young that join a herd stay young'); const s = K.split(a.id, 4), k = K.herd(s.id); ok(K.youngOf(a) + K.youngOf(k) === 2 && a.count + k.count === 7, 'a split shares them out');
  const y = herd('rabbit', 12, { juvUntil: S.t + 25 * DAY }); days(20); ok(y.count === 12, 'a young herd has no babies'); days(60); ok(y.count > 12, 'a grown one does');
  // slaughter duty leaves the young and two grown ones
  S.herds = []; const c = herd('pig', 6); K.addYoung(c, 3, S.t + 90 * DAY); const f0 = S.res.food; const cap = S.people[S.captain]; ok(A.cullHerd(c.id, 1) === '' && c.count === 5 && K.youngOf(c) === 3, 'slaughter one takes a grown one');
  // the old parent goes where you say
  S.herds = []; const h = herd('goat', 6); const N = A.pens, r = N.start(h.id, h.id, 'Two'), p = N.pen(r.id); p.young = [{ id: S.uid++, born: { cryonic: 3 }, ex: {}, traits: {}, health: 90, gen: 1 }]; const old = p.b, n0 = S.herds.length; ok(N.promote(p.id, p.young[0].id, 'b', 'own') === '' && p.b !== old && S.herds.length === n0 + 1 && p.sent.to === 'own' && S.herds.some(q => q.id === p.sent.id), 'the old parent starts its own herd');
  p.young = [{ id: S.uid++, born: {}, ex: {}, traits: {}, health: 90, gen: 1 }]; const c0 = h.count; ok(N.promote(p.id, p.young[0].id, 'a', 'herd') === '' && h.count === c0 + 1 && p.sent.id === h.id, 'or joins the herd'); p.young = [{ id: S.uid++, born: {}, ex: {}, traits: {}, health: 90, gen: 1, grown: S.t + 9 * DAY }]; const F0 = S.res.food; ok(N.promote(p.id, p.young[0].id, 'a', 'food') === '' && S.res.food > F0, 'or is food');
  // a lab job always leaves a note
  S.labJobs = [{ id: 1, kind: 'person', v: 314, a: 'nobody', b: S.captain, label: 'A child of X and Y', stage: 'gestation', since: S.t, until: S.t }, { id: 2, kind: 'cross', a: 999, b: 998, label: 'Goat × cow', stage: 'gestation', since: S.t, until: S.t, size: 2 }]; days(1); ok(!S.labJobs.length && S.labPast.length === 2 && S.labPast.every(x => !x.good && x.what), 'nothing vanishes without a word');
  console.log('330 young ok');
}
// ---- v0.331: homes, numbers and what a kind is like ----
{
  const { A, S, D, put, herd } = fresh(6), B = A.habitat; put('husbandry', 40); const c = herd('cattle', 4), t = herd('tilapia', 5), d = herd('duck', 2);
  ok(D.fauna.families.every(f => f.home.length && f.home.every(k => B.HOMES.includes(k)) && f.breathes && f.move && f.diet) && D.husbandry.earth.every(e => e.home.length && e.breathes && e.move && e.diet), 'every kind says where it lives, what it breathes and eats');
  ok(B.homesOf(c).join() === 'land' && B.homesOf(t).join() === 'water' && B.homesOf(d).join() === 'land', 'cattle, fish and ducks'); const N = B.numbers(c), a = A.herdDef(c); ok(N.food === a.size * 10 && N.eatsAll === Math.round(4 * a.size * 2.5) / 10 && N.makes.food > 0 && N.youngSale > 0 && !N.breedSale, 'its numbers');
  const X = { id: 1, src: 'hybrid', sp: 'q', count: 1, tame: 1, health: 90, hybrid: { label: 'Horse × cattle ⧓ tilapia', size: 2, uses: ['food'], cls: 'furred', look: a.look, hues: a.hues, fertility: 2, parents: ['Horse × cattle', 'Tilapia'] }, genome: { lineage: { horse: 25, cattle: 25, tilapia: 50 }, born: {}, looks: {} } };
  ok(B.homesOf(X).join() === 'land,water' && /air and water/.test(B.about(X).breathes) && /algae/.test(B.about(X).diet), 'a mix of land and water can live in either'); X.genome.lineage = {}; X.hybrid.parents = ['Goat', 'Goldfish']; ok(B.homesOf(X).join() === 'land,water', 'even one from before family trees');
  console.log('331 numbers ok');
}
// ---- v0.332: queue as many upgrades as you can pay for ----
{
  const { A, S, put, days, fill } = fresh(7), a = put('husbandry', 4), b = put('aquaculture', 4), c = put('hydroponics', 4), m0 = S.res.metals; ok(A.upgradeRoom(a.uid) === '' && A.upgradeRoom(b.uid) === '' && A.upgradeRoom(c.uid) === '' && S.res.metals < m0, 'three at once, all paid');
  ok(A.buildQueue().map(r => r.uid).join() === [a, b, c].map(r => r.uid).join(), 'in the order they were asked for'); ok(A.moveJob(c.uid, -1) === '' && A.moveJob(c.uid, -1) === '' && A.buildQueue()[0] === c && /first/.test(A.moveJob(c.uid, -1)), 'moved to the front');
  const p0 = S.res.metals, cost = b.upCost.metals; ok(A.dropUpgrade(b.uid) === '' && !b.up && S.res.metals === p0 + cost && A.buildQueue().length === 2, 'called off, with everything back'); A.advance(1440); ok(c.upProg > 0 && a.upProg === 0 && /started/.test(A.dropUpgrade(c.uid)), 'one at a time');
  ok(A.setPriority(a.uid, 'high') === '' && A.buildQueue()[0] === a, 'priority still jumps the line'); days(60); ok(a.mk === 2 && c.mk === 2 && !A.buildQueue().length && a.q == null && !a.upCost, 'both get done'); S.res.metals = 0; ok(A.canUpgrade(b.uid).length > 0, 'but not without the materials');
  a.plan = { mk: 3, decor: [] }; b.plan = { mk: 3, decor: [] }; days(1); ok(S.rooms.filter(r => r.up).length === 1, 'plans still go one at a time'); console.log('332 queue ok');
}
// ---- v0.333: tanks, and where a herd lives ----
{
  const { A, S, put, herd, days, fill } = fresh(8), B = A.habitat, N = A.pens; const bay = put('husbandry', 2); const t = herd('tilapia', 5), c = herd('cattle', 2);
  ok(B.space('land') === 24 && B.space('water') === 0 && B.placeOf(t) === 'land' && B.used('land') === 5 + 2 * A.herdDef(c).size, 'fish from before tanks are in the bays'); ok(/Aquaculture/.test(A.canThaw('goldfish')) || /seed vault/.test(A.canThaw('goldfish')), 'new swimmers need tanks: ' + A.canThaw('goldfish'));
  days(1); ok(B.placeOf(t) === 'land', 'nowhere better yet'); const aq = put('aquaculture', 1); days(1); ok(B.placeOf(t) === 'water' && B.used('water') === t.count && B.space('water') === 12, 'and they move once there are tanks'); aq.mk = 3; ok(B.space('water') === 19 && N.capIn('water') === 2 && N.capIn('land') === 1, 'same space and pens as a bay, by Mk'); aq.mk = 1;
  // a mix can live in either, and the captain decides
  const m = { id: S.uid++, src: 'hybrid', sp: 'hybrid:x', count: 2, tame: 1, health: 90, hybrid: { label: 'Goatfish', size: 2, uses: ['food'], cls: 'furred', fertility: 2, fertile: true, look: A.herdDef(c).look, hues: A.herdDef(c).hues, parents: ['Goat', 'Tilapia'], family: 'hybrid:x' } }; S.herds.push(m);
  ok(B.allowed(m).join() === 'land,water' && B.setPick(m.id, 'water') === '' && B.placeOf(m) === 'water' && /can’t live/.test(B.setPick(c.id, 'water')) && /can’t live/.test(B.setPick(t.id, 'land')), 'pick where it lives, if it can'); B.setPick(m.id, ''); aq.cond = 0; ok(B.space('water') === 0, 'a broken room holds nobody'); B.settle(m); ok(B.placeOf(m) === 'land', 'and they move if they can'); aq.cond = 100;
  // care: each place's crew first, spare herders help
  const D1 = { feed_herd: 1, muck_pens: 0, fish_tanks: 0 }, q = B.care(d => D1[d] || 0, false); ok(q.land.n === 4 && q.land.ok && q.water.got === Math.min(q.water.n, 4), 'herders with time to spare help with the tanks'); ok(!B.care(d => (d === 'fish_tanks' ? 9 : 0), false).land.ok && B.care(d => (d === 'fish_tanks' ? 9 : 0), false).water.ok, 'tank crew look after the tanks'); ok(A.careInfo().by.water.n === t.count, 'and the screen knows');
  // pairs
  const r = N.start(t.id, t.id, 'Fins'); ok(!r.error && N.at(N.pen(r.id)) === 'water' && /tank|aquaculture/i.test(N.why(t.id, t.id)), 'a pair of fish gets a tank: ' + (r.error || '')); days(40); ok(N.pen(r.id).litters > 0, 'and breeds'); N.close(r.id); ok(S.herds.filter(h => h.sp === 'tilapia').every(h => B.placeOf(h) === 'water'), 'and goes back to the water');
  // the holding crate
  S.herds = []; S.labJobs = []; aq.type = 'lounge'; A.relink(); bay.size = 1; const g = herd('goat', 1), y = { id: S.uid++, src: 'earth', sp: 'goldfish', count: 1, tame: 1, health: 90 }; ok(B.arrive(y) === null && S.crates.length === 1 && !S.herds.includes(y) && /needs|Needs/i.test(B.uncrate(S.crates[0].id)), 'nowhere to live: it waits in a crate'); days(10); ok(S.crates.length === 1, 'and waits'); aq.type = 'aquaculture'; A.relink(); days(1); ok(!S.crates.length && S.herds.some(h => h.sp === 'goldfish' && B.placeOf(h) === 'water'), 'until there’s room');
  aq.type = 'lounge'; A.relink(); S.herds = [g]; B.arrive({ id: S.uid++, src: 'earth', sp: 'goldfish', count: 1, tame: 1, health: 90 }); const tr = S.econ.treasury, cold = (S.cold || []).length; days(31); ok(!S.crates.length && ((S.cold || []).length > cold || S.econ.treasury !== tr), 'after 30 days it’s frozen or sold, never just gone');
  const J = JSON.parse(JSON.stringify(S)), Z = require('../js/sim.js'); ok(J.herds.length === S.herds.length, 'it saves'); console.log('333 tanks ok');
}
// ---- the end ----
console.log((fails ? fails + ' FAILED' : 'ALL PASSED') + ' in ' + (Date.now() - t0) + ' ms'); process.exit(fails ? 1 : 0);
