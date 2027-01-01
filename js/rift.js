/* SPACED: Manifest — the Rift (v0.375): the thing asleep at Landfall, the three relics, and CAM's work on them. Words and numbers are in data/rift.json.
   Where we are in the story, S.rift.at: '' (asleep, nobody has looked) → 'hear' (CAM works out what the scan heard) → 'find' (relic n is out there) → 'read' (CAM reads relic n)
   → 'find' … → 'plans' (all three read). js/sim.js hands this what it needs. No page code here. */
(function (root) {
'use strict';
function make(C) {
  const K = () => C.D.rift || null, on = () => !!(K() && K().relics) && C.S.cfg.switches.rift !== false && C.S.cfg.switches.riftSigns !== false && !C.other(), HR = 60, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const peek = () => C.S.rift || { at: '', n: 0, spots: [] }, st = () => (C.S.rift = C.S.rift || { at: '', n: 0, spots: [] }), rnd = k => (C.hash('rift:' + C.S.seed + ':' + k) >>> 0) / 4294967296, fill = (t, o) => String(t).replace(/\{(\w+)\}/g, (m, k) => (o && o[k] != null ? o[k] : m));
  const say = (k, o, tone) => { const t = K().words[k]; if (t) C.log(fill(t, o), tone || 'cam'); };
  /* ---------- the Rift as a place: it sits past Landfall's last world, and the ship can fly to it like one ---------- */
  const PID = 'landfall_rift', isRift = id => id === PID;
  function world(sys) { return K() && C.S.cfg.switches.riftSigns !== false && sys === K().asleep.system ? { id: PID, name: awake() ? K().world.awake : K().world.name, biome: 'airless', size: 'large', gravity: 'low', atmosphere: 'none', scan: peek().at ? 1 : 0, note: '', rift: true, awake: awake(), clear: (peek().go || {}).clear || 0 } : null; }
  const awake = () => !!peek().open, atRift = () => !!C.S.map && !C.S.map.trip && !C.S.map.hop && C.S.map.at === PID;
  /* ---------- scanning it ---------- */
  const scanHours = () => Math.round(clamp(K().scan.hours[1] - C.sensors() * K().scan.perSensor, K().scan.hours[0], K().scan.hours[1]) * 10) / 10;
  function scanWhy() { if (!on()) return 'Not available.'; const s = peek(); if (s.at) return 'We’ve heard all it has to say.'; if (s.scan) return 'The scan is running.'; if (!atRift()) return 'Fly there first.'; if (!C.bridge()) return 'Needs a working bridge.'; return ''; }
  function scan() { const w = scanWhy(); if (w) return w; st().scan = C.S.t + Math.round(scanHours() * HR); say('scanning', { hours: scanHours() }, 'info'); return ''; }
  /* ---------- CAM's work ---------- */
  function rate() { const R = K().decode, c = C.core(); if (!c.ok) return 0; return 1 + Math.min(R.maxStaff, c.staff) * R.perStaff + (Math.max(1, c.mk) - 1) * R.perMk; }
  const need = () => { const s = peek(), R = K().decode; return s.at === 'hear' ? R.first : s.at === 'read' ? R.relics[s.n] : 0; };
  function work() { const s = peek(), n = need(); if (!n) return null; const r = rate(); return { done: s.work || 0, need: n, k: clamp((s.work || 0) / n, 0, 1), left: r ? Math.max(1, Math.ceil((n - (s.work || 0)) / r)) : null, rate: r, core: C.core() }; }
  /* ---------- where the relics are: the same places every time for the same galaxy ---------- */
  function spot(n) {
    const s = st(); if (s.spots[n]) return s.spots[n]; const L = C.systems(), near = L.slice(0, 4), far = L.slice(3), pick = (A, k) => A[Math.floor(rnd(k) * A.length)]; let o = null;
    if (n === 0) { const y = pick(near.length ? near : L, 'cell'); o = { sys: y.id }; }
    if (n === 1) { const V = L.slice(1, 9).concat(L.slice(0, 1)).map(y => C.villages(y.id)).reduce((a, b) => a.concat(b), []), v = V.length ? V[Math.floor(rnd('circuit') * Math.min(V.length, 4))] : null; o = v ? { sys: v.sys, village: v.id, name: v.name, fac: v.fac, facName: v.facName } : { sys: K().asleep.system, village: null, name: 'Landfall', fac: null, facName: 'the harbour office', calm: true }; }
    if (n === 2) { const all = (far.length ? far : L).concat(near), ok = []; for (const y of all) for (const p of y.planets) if (p.biome !== 'gas_giant') { const f = C.beast(p); if (f) ok.push({ v: f.v, o: { sys: y.id, planet: p.id, planetName: p.name, beast: f.name } }); } ok.sort((a, b) => b.v - a.v); /* something worth being careful of */ const q = ok.length ? ok[Math.floor(rnd('key') * Math.min(ok.length, 5))].o : null; if (q) o = q; else { const y = all.find(x => x.planets.length) || all[0], p = y.planets[0]; o = { sys: y.id, planet: p ? p.id : null, planetName: p ? p.name : y.name, beast: K().words.noBeast }; } }
    o.sysName = (C.sys(o.sys) || {}).name || 'a nearby system'; return (s.spots[n] = o); }
  const REL = n => K().relics[n], ways = n => (peek().spots[n] && peek().spots[n].calm ? [] : REL(n).missions);
  function sync() {   // the missions for the relic we're after are always there to plan
    const s = C.S.rift; if (!s || s.at !== 'find') return; const o = spot(s.n); for (const type of ways(s.n)) if (!(C.S.contracts || []).some(c => c.type === type && c.rift === s.n)) C.addContract({ type, sys: o.sys, planet: o.planet || undefined, rift: s.n, label: fill(REL(s.n).label[type], o), until: 1e12 }); }
  function begin(n) { const s = st(); s.at = 'find'; s.n = n; s.work = 0; const o = spot(n); if (o.village) C.reveal(o.village); sync(); s.news = true; C.log('CAM: ' + fill(REL(n).found, o), 'cam'); C.log('🌀 ' + fill(K().words.located, { name: REL(n).name, sys: o.sysName }), 'alert'); }
  function gotIt(n, how) { const s = st(); if (s.at !== 'find' || s.n !== n) return; C.S.contracts = (C.S.contracts || []).filter(c => c.rift !== n); s.at = 'read'; s.work = 0; s.how = (s.how || []).concat([how]); s.news = true; C.log('🌀 ' + fill(REL(n).got, spot(n)), 'good'); C.trophy(REL(n)); say('reading', { name: REL(n).name.toLowerCase() }); }
  function finished() { const s = st(); if (s.at === 'hear') return begin(0); if (s.at !== 'read') return; s.done = (s.done || 0) + 1; if (REL(s.n).read) C.log('CAM: ' + fill(REL(s.n).read, spot(s.n)), 'cam'); if (s.n < 2) return begin(s.n + 1); s.at = 'plans'; s.work = 0; s.news = true; say('plans', {}); C.log('🌀 ' + K().words.plansNote, 'alert'); }
  function step(min) {   // every time the clock moves
    const s = C.S.rift; if (!s || !on()) return; if (s.scan && C.S.t >= s.scan) { delete s.scan; s.at = 'hear'; s.work = 0; s.news = true; say('heard', {}); C.mood(); }
    if (s.at === 'hear' || s.at === 'read') { s.work = (s.work || 0) + min / HR * rate(); if (s.work >= need()) finished(); }
    if (s.study && C.S.t >= s.study) { delete s.study; s.studied = true; say('studied', spot(2), 'good'); } }
  /* ---------- the missions ---------- */
  const conOf = id => (C.S.contracts || []).find(c => c.id === id && c.rift != null);
  function odds(id) { const c = conOf(id); return c && c.rift === 2 && peek().studied ? K().study.odds : 0; }
  function result(m, c, res, got) {   // true: handled here
    if (!c || c.rift == null) return false; const ok = res === 'great' || res === 'success' || res === 'partial', R = REL(c.rift), o = spot(c.rift), T = K().take; if (o.fac && m.type === 'relic_raid') { C.standing(o.fac, -T.raid, 'took something by force'); got.push('the ' + o.facName.replace(/^the /i, '') + ' won’t forget it'); }
    if (o.fac && m.type === 'relic_heist' && (!ok || res === 'partial')) { C.standing(o.fac, ok ? -T.suspect : -T.caught, ok ? 'suspects us of a theft' : 'caught us stealing'); got.push(ok ? 'they suspect it was us' : 'they caught us at it'); }
    if (!ok) { got.push('the ' + R.short + ' is still there: we can try again'); return true; } got.push('the ' + R.short); gotIt(c.rift, m.type); return true; }
  /* ---------- the Drive (v0.376): CAM's plans, a room, and waking the thing up ---------- */
  const ROOM = 'rift_drive', planned = () => peek().at === 'plans', hidden = type => type === ROOM && !(on() && planned());
  function buildWhy(type) { if (type !== ROOM) return ''; if (!on() || !planned()) return 'CAM needs all three relics first.'; return C.S.rooms.some(r => r.type === ROOM) ? 'One is enough. CAM insists.' : ''; }
  function drive() { const L = C.S.rooms.filter(r => r.type === ROOM), b = L.find(r => r.built), t = !!peek().testDrive; return { room: L[0] || null, built: !!b || t, ok: t || C.ok(ROOM) }; }
  const mark = () => (on() && drive().built ? Math.max(1, peek().mark || 1) : 0);
  function goWhy(fuel) { const d = drive(); if (!d.built) return 'We need a Rift Drive first.'; if (!d.ok) return 'The Rift Drive needs repairs, or a corridor to it.'; if (!atRift()) return 'Fly there first.'; if (C.S.missions.some(m => !m.done)) return 'A team is still out.'; if (C.fuel() < fuel) return 'Not enough fuel: it takes ' + fuel + '.'; return ''; }
  const wakeWhy = () => (!on() || !planned() ? 'Not now.' : awake() ? 'It’s awake.' : goWhy(K().drive.wakeFuel)), lookWhy = () => (!on() || !awake() ? 'Not now.' : goWhy(K().drive.lookFuel));
  function wake() { const w = wakeWhy(); if (w) return w; const s = st(); C.burn(K().drive.wakeFuel); s.open = C.S.t || 1; s.mark = Math.max(1, s.mark || 1); s.news = true; say('woke', {}, 'cam'); C.log('🌀 ' + K().words.wokeNote, 'good'); C.awoke(); return ''; }
  function look() { const w = lookWhy(); if (w) return w; const s = st(), first = !s.looked; C.burn(K().drive.lookFuel); s.looked = (s.looked || 0) + 1; if (first) { C.study(K().drive.research); say('looked', {}, 'cam'); C.log('🌀 ' + fill(K().words.lookedNote, { n: K().drive.research }), 'good'); } else say('lookedAgain', {}, 'cam'); return ''; }
  /* ---------- the circuitry: money or words, in person ---------- */
  function price() { const o = spot(1), T = K().take, s = o.fac ? C.standingOf(o.fac) : 0; return Math.round(T.price * (1 - clamp(s, -50, 60) / 150) * C.prices() / 10) * 10; }
  const thereWhy = () => { const s = peek(); if (s.at !== 'find' || s.n !== 1) return 'Not now.'; if (C.S.map.trip || C.S.map.hop || C.S.map.here !== spot(1).sys) return 'The ship has to be at ' + spot(1).sysName + '.'; return ''; };
  function buyWhy() { const w = thereWhy(); if (w) return w; const o = spot(1); if (o.fac && C.standingOf(o.fac) < K().take.minStanding) return 'They won’t deal with us. Our standing with them is too low.'; return C.credits() < price() ? 'It costs ' + price() + ' credits. We have ' + Math.floor(C.credits()) + '.' : ''; }
  function buy() { const w = buyWhy(); if (w) return w; C.pay(price()); gotIt(1, 'bought'); return ''; }
  function talkPlan() { const p = C.talker(), o = spot(1), T = K().take; return p ? { p, odds: Math.round(clamp(T.talk.base + p.skill * T.talk.perSkill + (o.fac ? C.standingOf(o.fac) * T.talk.perStanding : 15), 5, 90)), price: Math.round(price() * T.talk.share / 10) * 10 } : null; }
  function talkWhy() { const w = thereWhy(); if (w) return w; const s = peek(); if (s.talkAt && C.S.t < s.talkAt) return 'They need time to cool off: ' + Math.max(1, Math.ceil((s.talkAt - C.S.t) / C.DAY)) + ' more day' + (s.talkAt - C.S.t > C.DAY ? 's' : '') + '.'; const q = talkPlan(); if (!q) return 'Nobody is free to go and talk to them.'; return C.credits() < q.price ? 'Even a favour needs a gift: ' + q.price + ' credits.' : ''; }
  function talk() { const w = talkWhy(); if (w) return { why: w }; const q = talkPlan(), s = st(), o = spot(1); C.xp(q.p.id, 'diplomacy', 6); if (C.rand() * 100 < q.odds) { C.pay(q.price); if (o.fac) C.standing(o.fac, 3, 'a good deal, fairly struck'); gotIt(1, 'talked'); return { ok: true, name: q.p.name }; } s.talkAt = C.S.t + K().take.talk.waitDays * C.DAY; if (o.fac) C.standing(o.fac, -2, 'pushed too hard'); C.log('🌀 ' + fill(K().words.talkNo, { name: q.p.name, fac: o.facName }), 'bad'); return { ok: false, name: q.p.name }; }
  /* ---------- the keystone: look before you dig ---------- */
  function studyWhy() { const s = peek(); if (s.at !== 'find' || s.n !== 2) return 'Not now.'; if (s.studied) return 'We know what we’re dealing with.'; if (s.study) return 'The lab is on it.'; if (!C.lab()) return 'Needs a science lab or a xenobiology lab.'; if (C.S.map.trip || C.S.map.here !== spot(2).sys) return 'The ship has to be at ' + spot(2).sysName + '.'; return ''; }
  function study() { const w = studyWhy(); if (w) return w; st().study = C.S.t + K().study.days * C.DAY; say('studying', spot(2), 'info'); return ''; }
  /* ---------- for testing: jump to any point in the story ---------- */
  const STAGES = [['asleep', 'Asleep'], ['heard', 'Scanned'], ['r0', 'Find the power cell'], ['r1', 'Find the circuitry'], ['r2', 'Find the keystone'], ['plans', 'All three read'], ['built', 'Drive built'], ['open', 'The Rift is open']];
  function jump(id) { if (id === 'built' || id === 'open') { jump('plans'); const s = C.S.rift; s.testDrive = !C.S.rooms.some(r => r.type === ROOM && r.built); s.mark = 1; if (id === 'open') s.open = C.S.t || 1; return; } C.S.contracts = (C.S.contracts || []).filter(c => c.rift == null); const old = C.S.rift || {}; C.S.rift = { at: '', n: 0, spots: old.spots || [] }; const s = C.S.rift; if (id === 'heard') s.at = 'hear'; const q = /^r(\d)$/.exec(id); if (q) { for (let i = 0; i <= +q[1]; i++) spot(i); s.done = +q[1]; begin(+q[1]); } if (id === 'plans') { for (let i = 0; i < 3; i++) spot(i); s.done = 3; s.n = 2; s.at = 'plans'; s.news = true; } }
  return { on, K, peek, PID, isRift, world, awake, atRift, scanHours, scanWhy, scan, rate, work, spot: n => (peek().spots || [])[n] || null, relic: REL, step, sync, odds, result, price, buyWhy, buy, talkPlan, talkWhy, talk, studyWhy, study, STAGES, jump, gotIt, ROOM, planned, hidden, buildWhy, drive, mark, goWhy, wakeWhy, wake, lookWhy, look, seen: () => { if (C.S.rift) delete C.S.rift.news; } };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.RIFTKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
