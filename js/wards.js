/* SPACED: Manifest — children on their own, and who looks after them (v0.305): wards, guardians, taking a child in for good, the
   Wardroom at night, and what the grown-ups around a child pass on. Part of the simulation; js/sim.js hands it what it needs. No dice
   of its own: chances come from the ship's seed and the day, so nothing else on the ship shifts. */
(function (root) {
'use strict';
function make(C) {
  const mix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };   // v0.309: people with neighbouring ids no longer roll nearly the same number
  const DAY = 1440, on = () => !!(C.D.life && C.D.life.wards && C.S.cfg.switches.wards !== false), X = () => C.D.life.wards, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), day = () => Math.floor(C.S.t / DAY), per = id => C.S.people[id], full = p => C.fullName(p), first = p => p.name.first;
  const roll = k => mix(C.hash(C.S.seed + ':ward:' + day() + ':' + k));
  const ABOARD = ['active', 'reviving', 'mission', 'leave'], near = q => !!q && !q.guest && ABOARD.includes(q.state), set = () => { const S = C.S; if (!S.wards) S.wards = { ask: true, reqs: [] }; if (!S.wards.reqs) S.wards.reqs = []; return S.wards; };
  const minor = p => !!p && !p.robot && !p.isCaptain && !p.guest && C.ageOf(p) < 18;
  const raising = p => (p.parents || []).filter(id => !(p.donors || []).includes(id));   // v0.314: a donor gave their DNA to a tank child, and isn't raising them
  /* a child with no living parent aboard: none at all, or theirs are asleep, on another ship, or in a colony */
  const alone = p => minor(p) && ABOARD.includes(p.state) && !raising(p).some(id => near(per(id)));
  const guardsOf = p => (p && on() ? (p.guards || []).map(per).filter(near) : []);
  const inCare = q => (q.guardOf || []).map(per).filter(k => near(k) && minor(k) && (k.guards || []).includes(q.id));
  const taken = p => !!p.takenIn && guardsOf(p).length > 0;
  const isWard = p => on() && alone(p) && !taken(p);
  const kids = () => C.awake().filter(minor), wards = () => kids().filter(isWard);
  const bonded = (a, b) => [[a, b], [b, a]].some(([x, y]) => (x.guards || []).includes(y.id) || (x.raisedBy || []).includes(y.id));   // raised by them, once and for good: never a couple
  const raised = q => (q.guardOf || []).map(per).filter(k => k && k.state !== 'dead' && (k.raisedBy || []).includes(q.id));
  const love = (a, b) => (a.rel && a.rel[b.id]) || { a: 0, f: 0 }, bond = (k, q) => { const x = love(k, q), y = love(q, k); return { a: Math.min(x.a, y.a), f: Math.min(x.f, y.f) }; };

  /* ---------- becoming a guardian ---------- */
  function guardWhy(kidId, id) {
    const k = per(kidId), q = per(id); if (!on()) return 'Guardians are switched off.'; if (!k || !alone(k)) return 'They have a parent aboard.'; if (!q || !near(q)) return 'They’re not aboard.'; if (q.robot) return 'An AutoMach can’t be a guardian.'; if (C.ageOf(q) < X().minAge) return 'Too young: guardians are ' + X().minAge + ' or older.';
    if (C.inBrig(q)) return 'They’re in the brig.'; if ((k.guards || []).includes(id)) return 'Already their guardian.'; const care = inCare(q).length; if (care >= X().max) return 'Already looks after ' + care + '.'; const r = love(q, k), b = love(k, q); if (r.a <= -20 || b.a <= -20) return 'They don’t get on.'; return ''; }
  const pairOf = q => { const m = q.partner && per(q.partner); return m && near(m) && !m.robot && m.pstat === 'married' && C.ageOf(m) >= X().minAge ? m : null; };
  function tie(k, q, a) { const r1 = C.relOf(k, q), r2 = C.relOf(q, k); for (const r of [r1, r2]) { r.st = 'family'; r.a = Math.max(r.a, a); r.f = Math.max(r.f, a); } }
  function setGuard(kidId, id, how) {
    const why = guardWhy(kidId, id); if (why) return why; const k = per(kidId), q = per(id), m = pairOf(q), who = [q]; if (m && !guardWhy(kidId, m.id)) who.push(m);
    for (const o of guardsOf(k)) if (!who.includes(o)) { o.guardOf = (o.guardOf || []).filter(x => x !== k.id); C.moodlet(o, first(k) + ' has a new guardian', -6, 6, k.id); }
    k.guards = who.map(x => x.id); k.guardSince = C.S.t; delete k.takenIn; set().reqs = set().reqs.filter(r => r.kid !== k.id);
    for (const x of who) { x.guardOf = [...new Set((x.guardOf || []).concat(k.id))]; tie(k, x, how === 'pick' ? 20 : 35); C.moodlet(x, 'Looking after ' + first(k), 8, 7, k.id); C.plog(x, 'Became ' + full(k) + '’s guardian.'); }
    C.moodlet(k, first(q) + ' is looking out for me', 12, 10, q.id); C.plog(k, who.map(full).join(' and ') + ' became my guardian' + (who.length > 1 ? 's' : '') + '.');
    const t = how === 'pick' ? 'The captain asked ' + who.map(full).join(' and ') + ' to be ' + full(k) + '’s guardian' + (who.length > 1 ? 's' : '') + '.' : who.map(full).join(' and ') + ' offered to look out for ' + full(k) + ', and ' + (who.length > 1 ? 'are now their guardians.' : 'is now their guardian.');
    C.story(t, [k.id].concat(who.map(x => x.id)), 'warm'); C.log('🤝 ' + t, 'life'); C.rehome(); return ''; }
  function endGuard(kidId) { const k = per(kidId); if (!k || !(k.guards || []).length) return 'They have no guardian.'; const L = guardsOf(k); for (const o of L) { o.guardOf = (o.guardOf || []).filter(x => x !== k.id); C.moodlet(o, 'No longer looking after ' + first(k), -8, 8, k.id); } C.moodlet(k, 'Lost my guardian', -12, 10); k.volAfter = day() + X().restDays; delete k.guards; delete k.takenIn; delete k.guardSince; set().reqs = set().reqs.filter(r => r.kid !== k.id); C.log('🤝 ' + full(k) + ' no longer has a guardian. The staff will look after them until someone steps up.', 'info'); C.rehome(); return ''; }

  /* ---------- volunteers: someone the child already spends time with ---------- */
  const kin = (k, q) => !(k.donors || []).includes(q.id) && ((k.family || []).some(f => f && f.id === q.id) || (q.family || []).some(f => f && f.id === k.id));
  function suits(k, q) { const b = bond(k, q); return b.a + b.f + (kin(k, q) ? 60 : 0) + (C.trait(q, 'kindness') - 50) / 2 + (['run_creche', 'childcare', 'teach_class'].includes(q.duty) ? 10 : 0) - inCare(q).length * 15; }
  function candidates(k) { return C.awake().filter(q => q !== k && !guardWhy(k.id, q.id)).sort((a, b) => suits(k, b) - suits(k, a) || (a.id < b.id ? -1 : 1)); }
  function volunteer(k) { if (k.donorAsk || k.volAfter > day() || day() - Math.floor((k.aloneSince || C.S.t) / DAY) < X().waitDays) return; const q = candidates(k).find(q => !q.isCaptain && (kin(k, q) || (bond(k, q).a >= X().volunteer.a && bond(k, q).f >= X().volunteer.f))); if (q && roll('vol:' + k.id) < X().volunteer.chance) setGuard(k.id, q.id, 'offer'); }

  /* ---------- v0.314: grown in a tank: whose child is it? A couple takes theirs home. Any other donor aboard gets a few days to decide; if nobody says yes, it's the Wardroom ---------- */
  const donorX = () => X().donors || { odds: 0.5, kind: 0.25, cold: 0.3, days: [1, 4], captainDays: 14, full: 3 }, donorOdds = q => { const t = C.trait(q, 'kindness'), O = donorX(), n = (q.children || []).map(per).filter(k => minor(k) && near(k) && raising(k).includes(q.id)).length + inCare(q).length; return clamp(O.odds + (t >= 50 ? (t - 50) / 50 * O.kind : (t - 50) / 50 * O.cold), 0.05, 0.95) * (n >= O.full ? 0.5 : 1); };
  function tankBorn(k, a, b) {
    if (!on() || !k) return; const L = [a, b].filter(Boolean), can = q => near(q) && !q.robot && C.ageOf(q) >= 18; if (a && b && a.partner === b.id && (can(a) || can(b))) return;   // together: the child goes home with them
    k.donors = L.map(q => q.id); k.donorAsk = L.filter(can).map(q => ({ id: q.id, by: day() + (q.isCaptain ? donorX().captainDays : donorX().days[0] + Math.floor(roll('ask:' + k.id + q.id) * (donorX().days[1] - donorX().days[0] + 1))) }));
    for (const q of L) { for (const r of [C.relOf(q, k), C.relOf(k, q)]) { r.st = 'family'; r.a = 5; r.f = 0; } if (q.moodlets) q.moodlets = q.moodlets.filter(m => !(m.text === 'New baby' && m.src === k.id) && !(m.text === 'New baby' && m.who === k.id)); }
    if (!k.donorAsk.length) delete k.donorAsk; C.log(k.donorAsk ? '👶 ' + k.donorAsk.map(x => full(per(x.id))).join(' and ') + ' will decide about ' + full(k) + ' in the next few days. The staff have them until then.' : '👶 ' + full(k) + ' is a ward of the ship: neither parent is aboard to raise them.', 'info'); C.rehome(); }
  function donorSays(kidId, id, yes) {
    const k = per(kidId), q = per(id); if (!k || !q || !(k.donors || []).includes(id)) return 'Nothing to decide.'; k.donorAsk = (k.donorAsk || []).filter(x => x.id !== id); if (!k.donorAsk.length) delete k.donorAsk;
    if (yes) { k.donors = k.donors.filter(x => x !== id); if (!k.donors.length) delete k.donors; for (const o of guardsOf(k)) if (o !== q) { o.guardOf = (o.guardOf || []).filter(x => x !== k.id); k.raisedBy = [...new Set((k.raisedBy || []).concat(o.id))]; } delete k.guards; delete k.guardSince; delete k.takenIn; tie(k, q, 60); C.moodlet(q, 'Took ' + first(k) + ' home', 18, 14, k.id); C.moodlet(k, 'I have a family', 14, 14, q.id); C.plog(q, 'Said yes to raising ' + full(k) + '.'); const t = full(q) + ' looked at ' + full(k) + ' for a long time, and took them home.'; C.story(t, [q.id, k.id], 'warm'); C.log('🏠 ' + t, 'good'); }
    else { C.plog(q, 'Said no to raising ' + full(k) + '.'); if (C.trait(q, 'kindness') >= 55) C.moodlet(q, 'I couldn’t take ' + first(k) + ' home', -5, 8, k.id); C.log('👶 ' + full(q) + ' won’t be raising ' + full(k) + '.' + (alone(k) && !k.donorAsk ? ' They’re a ward of the ship now, and need a guardian.' : ''), 'info'); }
    C.rehome(); return ''; }
  const donorWaiting = () => (on() ? kids().filter(k => k.donorAsk).flatMap(k => k.donorAsk.filter(x => per(x.id) && per(x.id).isCaptain).map(x => ({ kid: k, q: per(x.id), left: Math.max(0, x.by - day()) }))) : []);
  function donorDay() { for (const k of C.order().filter(q => q.donorAsk)) for (const x of k.donorAsk.slice()) { const q = per(x.id); if (!q || !near(q) || k.state === 'dead') { k.donorAsk = k.donorAsk.filter(y => y !== x); if (!k.donorAsk.length) delete k.donorAsk; continue; } if (day() < x.by) continue; donorSays(k.id, x.id, !q.isCaptain && !C.inBrig(q) && roll('yes:' + k.id + q.id) < donorOdds(q)); } }

  /* ---------- taking a child in for good: they ask, the captain answers ---------- */
  function askWhy(k) { const g = guardsOf(k); if (!on() || !alone(k) || !g.length || k.takenIn) return 'no'; if (g.some(q => q.isCaptain)) return ''; const b = bond(k, g[0]); return b.a >= X().adopt.a && b.f >= X().adopt.f && C.S.t - (k.guardSince || C.S.t) >= X().adopt.days * DAY && !(k.adoptAfter > day()) ? '' : 'Not close enough yet.'; }
  function takeIn(kidId) { const k = per(kidId), g = guardsOf(k); if (!k || !g.length || !alone(k)) return 'They need a guardian first.'; if (k.takenIn) return 'Already taken in.'; k.takenIn = C.S.t; for (const q of g) { tie(k, q, 60); C.moodlet(q, first(k) + ' is ours now', 20, 14, k.id); C.plog(q, 'Took ' + full(k) + ' in for good.'); } C.moodlet(k, 'I have a family', 25, 20, g[0].id); C.plog(k, 'Taken in for good by ' + g.map(full).join(' and ') + '.');
    const t = g.map(full).join(' and ') + ' took ' + full(k) + ' in for good. The Wardroom threw a small party.'; C.story(t, [k.id].concat(g.map(q => q.id)), 'warm'); C.log('🏠 ' + t, 'good'); set().reqs = set().reqs.filter(r => r.kid !== k.id); C.rehome(); return ''; }
  function answer(kidId, yes) { const W = set(), r = W.reqs.find(r => r.kid === kidId), k = per(kidId); if (!r || !k) return 'That request is gone.'; if (yes) return takeIn(kidId); W.reqs = W.reqs.filter(x => x !== r); k.adoptAfter = day() + X().adopt.again; for (const q of guardsOf(k)) { C.moodlet(q, 'Told we can’t take ' + first(k) + ' in', -10, 10, k.id); const cap = per(C.S.captain); if (cap && cap !== q) C.relOf(q, cap).a = clamp(C.relOf(q, cap).a - 6, -100, 100); } C.moodlet(k, 'I thought I was getting a family', -12, 8); C.log('🏠 The captain said not yet. ' + full(k) + ' stays in the Wardroom’s care, and keeps their guardian.', 'info'); return ''; }
  const requests = () => (on() ? set().reqs.filter(r => per(r.kid) && !askWhy(per(r.kid))).map(r => ({ kid: per(r.kid), guards: guardsOf(per(r.kid)), at: r.at })) : []);
  function setRule(k, v) { if (k !== 'ask') return 'Unknown.'; set().ask = !!v; if (!v) for (const r of set().reqs.slice()) takeIn(r.kid); return ''; }

  /* ---------- every day ---------- */
  const staff = () => C.awake().filter(q => q.state === 'active' && ['run_creche', 'childcare'].includes(q.duty)), teachers = () => C.awake().filter(q => q.state === 'active' && q.duty === 'teach_class');
  const schoolAge = p => { const a = C.ageOf(p), F = C.D.life.family.schoolAges; return a >= F[0] && a < F[1]; };
  function school() { const L = kids().filter(schoolAge), room = C.okRooms('schoolroom').length, T = teachers(); return { n: L.length, room, teachers: T.map(t => t.id), best: T.map(t => ({ id: t.id, skill: bestSkill(t) })), why: !L.length ? '' : !room ? 'No schoolroom' : !T.length ? 'No teacher' : '' }; }
  const bestSkill = q => { const L = Object.entries(q.skills || {}).filter(([k, v]) => v > 0 && k !== 'teaching' && k !== 'childcare' && C.D.skill[k]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)); return L.length ? L[0][0] : null; };
  function lesson(k, other) { if (!on()) return other; const T = teachers(), t = T.length ? T[(C.hash(k.id + ':' + Math.floor(day() / 30)) >>> 0) % T.length] : null, s = t && bestSkill(t); return s && (C.hash(k.id + ':' + day()) >>> 0) % 100 < X().lessonShare * 100 ? s : other; }   // part of the time, a teacher teaches what they know best
  function clean(k) {   // guardians who died or left, a parent who came back, and turning 18
    if (!(k.guards || []).length) return; const L = guardsOf(k), grown = C.ageOf(k) >= 18, home = !grown && !alone(k);
    if (grown || home) { for (const id of k.guards) if (per(id)) k.raisedBy = [...new Set((k.raisedBy || []).concat(id))]; if (home) C.story(full(k) + ' is back with family. ' + L.map(full).join(' and ') + ' will always be family too.', [k.id].concat(L.map(q => q.id)), 'warm'); delete k.guards; delete k.takenIn; delete k.guardSince; C.rehome(); return; }
    if (L.length === k.guards.length) return; const lost = k.guards.filter(id => !L.some(q => q.id === id)); k.raisedBy = [...new Set((k.raisedBy || []).concat(lost.filter(id => per(id))))]; k.guards = L.map(q => q.id);
    if (!L.length) { delete k.guards; delete k.takenIn; delete k.guardSince; k.volAfter = day() + X().restDays; C.moodlet(k, 'My guardian is gone', -14, 14); C.log('🧸 ' + full(k) + ' has lost their guardian. The staff will look after them until someone steps up.', 'info'); C.rehome(); } }
  function wardDay() {
    if (!on()) return; donorDay(); const S = C.S, M = X().mood, St = staff(), all = C.order().filter(p => p.guards && ABOARD.includes(p.state)); set(); for (const k of all) clean(k);
    const W = wards(), night = {}; S.wardNight = null;
    if (C.okRooms('wardroom').length && W.length) { const g = W.flatMap(guardsOf).filter(q => q.state === 'active' && !q.isCaptain), P = St.length ? St : g; if (P.length) S.wardNight = P[day() % P.length].id; }
    for (const k of kids()) { const w = isWard(k), g = guardsOf(k); if (!alone(k)) { delete k.aloneSince; continue; } if (k.aloneSince == null) k.aloneSince = S.t;
      if (w) { const inRoom = k.home && k.home.k === 'wardroom'; C.moodlet(k, inRoom ? 'The Wardroom feels like home' : 'No proper place for us kids', inRoom ? M.room : M.noRoom, 2); if (inRoom && !S.wardNight) C.moodlet(k, 'No grown-up there at night', M.night, 2); }
      if (!g.length) { if (St.length) { const q = St[(C.hash(k.id) >>> 0) % St.length]; C.moodlet(k, 'The staff look after me', M.staff, 2, q.id); grow(k, q, 0.4); } else C.moodlet(k, 'Nobody looking out for me', M.nobody, 2); volunteer(k); continue; }
      C.moodlet(k, k.takenIn ? 'My family' : 'I’ve got someone', k.takenIn ? M.family : M.guard, 2, g[0].id); for (const q of g) if (q.state === 'active') { grow(k, q, X().daily); shape(k, q); }
      if (!askWhy(k) && !set().reqs.some(r => r.kid === k.id) && !g.some(q => q.isCaptain) && roll('adopt:' + k.id) < X().adopt.chance) { if (set().ask === false) takeIn(k.id); else { set().reqs.push({ kid: k.id, at: S.t }); C.log('🏠 ' + g.map(full).join(' and ') + ' would like to take ' + full(k) + ' in for good. It’s waiting in your inbox.', 'info'); } } }
    set().reqs = set().reqs.filter(r => per(r.kid) && !askWhy(per(r.kid)));
    const sc = school(); if (sc.why && day() % 14 === 0) C.log('📚 ' + sc.why + ' for the ' + sc.n + ' school-age ' + (sc.n === 1 ? 'child' : 'children') + ' aboard. They’re growing up without lessons.', 'warn'); }
  function grow(k, q, n) { for (const r of [C.relOf(k, q), C.relOf(q, k)]) { r.a = Math.min(95, r.a + n); r.f = Math.min(95, r.f + n * 1.5); } }
  function shape(k, q) {   // slowly, a child takes after whoever raises them
    const N = X().shape, h = (C.hash(k.id + ':' + q.id + ':' + day()) >>> 0); if (h % N.traitEvery === 0) { const T = Object.keys(k.traits || {}); if (T.length) { const t = T[(h >>> 7) % T.length], a = C.trait(k, t), b = C.trait(q, t); if (Math.abs(b - a) > 3) k.traits[t] = Math.round(clamp(a + Math.sign(b - a) * Math.min(N.traitStep, Math.abs(b - a)), 2, 98)); } }
    if (C.ageOf(k) >= 5 && h % N.interestEvery === 0) { const L = (q.interests || []).filter(i => !(k.interests || []).includes(i)); if (L.length && (k.interests || []).length < 5) { const i = L[(h >>> 9) % L.length]; k.interests = (k.interests || []).concat(i); C.plog(k, 'Picked up a love of ' + String(C.interest(i)).toLowerCase() + ' from ' + full(q) + '.'); } }
    if (C.ageOf(k) >= 8 && h % N.skillEvery === 0) { const s = bestSkill(q); if (s) C.gainXp(k, s, N.xp); } }

  /* ---------- where they are: an evening together, and a grown-up in the Wardroom at night ---------- */
  function act(p, h) {   // what p does right now because of all this, or null
    if (!on()) return null; const S = C.S;
    if (S.wardNight === p.id && (h >= 21 || h < 6)) { const r = C.okRooms('wardroom')[0]; if (r) return { a: { id: 'sleep', label: 'Sleeping in the Wardroom, near the kids', emo: '🌙', pose: 'lie' }, room: r, min: 120, why: ['someone should be there at night'] }; }
    if (h >= 17 && h < 19) { const k = minor(p) ? p : inCare(p).find(x => x.state === 'active' && !x.guest); if (k) { const g = guardsOf(k).filter(q => q.state === 'active' && !C.onShift(q, h)), q = g.length ? g[day() % g.length] : null, o = k === p ? q : p; if (q && o && (k === p || p === q) && (C.hash(k.id + ':eve:' + day()) >>> 0) % 100 < X().evening * 100) { const T = X().together, t = T[(C.hash(k.id + ':what:' + day()) >>> 0) % T.length], r = C.okRooms(t.room)[0] || C.okRooms('commons')[0] || C.homeRoom(k); return { a: { id: 'together', label: t.label.replace('{name}', first(k === p ? q : k)), emo: t.emo, pose: t.pose || 'sit' }, room: r, min: 60, why: ['time together'] }; } } }
    if (minor(p) && isWard(p) && h >= 14 && h < 17 && C.okRooms('wardroom').length && !p.duty && (C.hash(p.id + ':play:' + day() + ':' + h) >>> 0) % 100 < 45) { const L = X().play, t = L[(C.hash(p.id + ':toy:' + day() + ':' + h) >>> 0) % L.length]; return { a: { id: 'wardplay', label: t.label, emo: t.emo, pose: 'sit' }, room: C.okRooms('wardroom')[0], min: 60, why: ['kids play'] }; }
    return null; }
  function follow(q) { return inCare(q).filter(k => k.takenIn && alone(k) && !guardsOf(k).some(g => g !== q)); }   // children who go where this guardian goes
  function summary() { const K = kids(); return { kids: K, wards: K.filter(isWard), taken: K.filter(p => taken(p) && alone(p)), room: C.okRooms('wardroom').length, night: C.S.wardNight ? per(C.S.wardNight) : null, staff: staff(), school: school(), reqs: requests(), ask: set().ask !== false }; }
  return { raising, tankBorn, donorSays, donorWaiting, donorOdds, on, isWard, alone, taken, guardsOf, inCare, raised, bonded, bond, guardWhy, setGuard, endGuard, candidates, suits, takeIn, answer, requests, setRule, askWhy, wardDay, lesson, school, act, follow, summary, bestSkill };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.WARDKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
