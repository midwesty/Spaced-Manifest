/* SPACED: Manifest — homes and rates (v0.304): who sleeps where, rent, guest cabins, landing and docking fees, and people
   without a home. Part of the simulation; js/sim.js hands it what it needs. No dice of its own: chances come from the ship's
   seed and the day, so nothing else on the ship shifts. */
(function (root) {
'use strict';
const KINDS = ['quarters', 'residence', 'habitat', 'guest_cabin', 'wardroom', 'contractor_quarters'];
function make(C) {
  const mix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };   // v0.309: people with neighbouring ids no longer roll nearly the same number
  const DAY = 1440, D = () => (C.D.life && C.D.life.homes && C.S.cfg.switches.homes !== false ? C.D.life.homes : null), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), day = () => Math.floor(C.S.t / DAY), per = id => C.S.people[id], full = p => C.fullName(p);
  const roll = k => mix(C.hash(C.S.seed + ':home:' + day() + ':' + k));
  const H = () => { const S = C.S; if (!S.homes) S.homes = { open: true, late: 'wait', rates: {} }; const R = S.homes.rates, X = (D() || {}).rates || {}; for (const k in X) if (R[k] == null) R[k] = X[k].default; return S.homes; };
  const rate = k => H().rates[k] || 0, rooms = k => C.okRooms(k), capOf = r => Math.max(1, Math.round((r.size || 1) * 4)), cap = k => rooms(k).reduce((a, r) => a + capOf(r), 0);
  const own = () => C.awake(), child = p => C.ageOf(p) < 18, res = p => !p.isCaptain && C.svcOf(p) !== 'fleet';
  const parentOf = p => (p.parents || []).filter(id => !(p.donors || []).includes(id)).map(per).find(q => q && ['active', 'reviving', 'mission', 'leave'].includes(q.state));

  /* ---------- who lives where: worked out fresh, in the same order every time ---------- */
  function plan() {
    const S = C.S, left = {}, spot = {}, ok = {}; for (const k of KINDS) { ok[k] = rooms(k).slice().sort((a, b) => a.uid - b.uid); left[k] = ok[k].map(r => ({ r, n: capOf(r) })); }
    const take = (k, test) => { const x = left[k].find(x => x.n > 0 && (!test || test(x.r))); if (!x) return null; x.n--; return { k, uid: x.r.uid }; }, prefer = (k, p, test) => { const h = p.home, x = h && h.k === k && left[k].find(x => x.r.uid === h.uid && x.n > 0 && (!test || test(x.r))); if (x) { x.n--; return { k, uid: x.r.uid }; } return take(k, test); };
    const L = own().slice().sort((a, b) => (a.joined || 0) - (b.joined || 0) || (a.id < b.id ? -1 : 1)), grown = [], kids = []; for (const p of L) (child(p) ? kids : grown).push(p);
    const hab = p => p.species && prefer('habitat', p, r => r.tune === p.species);
    for (const p of grown) if (!res(p)) spot[p.id] = hab(p) || (p.homePick === 'residence' ? prefer('residence', p) : null) || prefer('quarters', p);
    for (const p of grown) if (res(p)) spot[p.id] = hab(p) || (p.homePick === 'quarters' ? prefer('quarters', p) : null) || (p.noRes > day() ? null : prefer('residence', p));
    for (const p of grown) { if (spot[p.id]) continue; if (res(p)) spot[p.id] = H().open || p.bunkOk ? prefer('quarters', p) : null; else spot[p.id] = prefer('residence', p); }
    for (const p of kids) { const pa = parentOf(p); if (C.wards(p)) spot[p.id] = prefer('wardroom', p); if (!spot[p.id] && pa && spot[pa.id]) spot[p.id] = Object.assign({ with: pa.id }, spot[pa.id]); if (!spot[p.id] && p.takenIn) { const g = C.guards(p).find(q => spot[q.id]); if (g) spot[p.id] = Object.assign({ with: g.id }, spot[g.id]); } if (!spot[p.id]) spot[p.id] = prefer('wardroom', p) || prefer('quarters', p) || prefer('residence', p); }
    const guests = (S.guests || []).map(per).filter(g => g && C.lodger(g)); for (const g of guests) { const f = String(g.guest.from); if (g.famOf) continue; spot[g.id] = /^tm/.test(f) ? prefer('contractor_quarters', g) || prefer('guest_cabin', g) : /^ten/.test(f) ? prefer('residence', g) || prefer('guest_cabin', g) : prefer('guest_cabin', g) || (H().open ? prefer('quarters', g) : null); }
    for (const g of guests) if (g.famOf) { const w = guests.find(q => String(q.id).endsWith(':' + g.famOf)); spot[g.id] = w && spot[w.id] ? Object.assign({ with: w.id }, spot[w.id]) : null; }
    const q0 = ok.quarters; for (const p of L.concat(guests)) { if (spot[p.id]) continue; if (!p.guest && (p.bunkOk || p.isCaptain || child(p)) && q0.length) spot[p.id] = { k: 'quarters', uid: q0[(C.hash(p.id) >>> 0) % q0.length].uid, tight: 1 }; }   // from before homes existed: they keep a bunk, however full it is
    return { spot, left, ok }; }
  function assign() { const X = plan(); for (const p of own().concat((C.S.guests || []).map(per).filter(g => g && C.lodger(g)))) { const s = X.spot[p.id], fr = p.couch && per(p.couch), via = !s && fr && X.spot[fr.id] ? Object.assign({ couch: fr.id }, X.spot[fr.id]) : null, n = s || via || { k: 'rough' }; if (s) delete p.couch; if (n.k !== 'rough') delete p.roughSince; else if (p.roughSince == null) p.roughSince = C.S.t; p.home = n; } return X; }
  const info = () => { const X = plan(), o = {}; for (const k of KINDS) { const c = X.ok[k].reduce((a, r) => a + capOf(r), 0); o[k] = { cap: c, used: c - X.left[k].reduce((a, x) => a + x.n, 0), rooms: X.ok[k].length }; } const on = own(); o.rough = on.filter(p => p.home && p.home.k === 'rough').map(p => p.id); o.couch = on.filter(p => p.home && p.home.couch).length; o.resInQuarters = on.filter(p => !child(p) && res(p) && p.home && p.home.k === 'quarters').length; o.late = on.filter(p => p.rentOwed).map(p => p.id); return o; };
  const resCap = () => D() ? cap('residence') : 0, resHoused = () => { if (!D()) return 0; const c = cap('residence'); return c ? Math.min(c, own().filter(p => !child(p) && res(p) && !(p.species && rooms('habitat').some(r => r.tune === p.species))).length) : 0; };
  const wardCap = () => D() ? cap('wardroom') : 0, wardHoused = () => { const c = wardCap(); return c ? Math.min(c, own().filter(p => child(p) && C.wards(p)).length) : 0; };
  const roomForResident = () => D() && cap('residence') > resHoused();
  const seat = (p) => { const h = p.home; if (!D() || !h || h.k === 'rough') return null; return rooms(h.k).find(r => r.uid === h.uid) || null; };

  /* ---------- the day: moving in, sleeping rough, rent ---------- */
  function homesDay() {
    const X = D(); if (!X) return; H(); const S = C.S; if (!S.homesV) { S.homesV = 1; for (const p of own()) p.bunkOk = 1; } assign(); const M = X.mood;
    for (const p of own()) { const h = p.home; if (h.k === 'rough') { C.moodlet(p, 'Nowhere to sleep', M.rough, 2); if (p.needs) p.needs.energy = Math.max(5, (p.needs.energy == null ? 60 : p.needs.energy) - M.roughEnergy);
          const fr = Object.entries(p.rel || {}).filter(([id, r]) => r.a >= 40 && r.f >= 30 && per(id) && per(id).state === 'active' && per(id).home && ['quarters', 'residence', 'habitat'].includes(per(id).home.k) && !per(id).home.couch).sort((a, b) => b[1].a - a[1].a || (a[0] < b[0] ? -1 : 1))[0];
          if (fr && roll('couch:' + p.id) < X.couchChance) { p.couch = fr[0]; const q = per(fr[0]); C.moodlet(p, q.name.first + ' took me in', 8, 5, q.id); C.story(full(q) + ' couldn’t watch ' + full(p) + ' sleep in the corridor any longer, and made up a bed on the floor.', [p.id, q.id], 'warm'); }
          else if (Math.floor((S.t - p.roughSince) / DAY) === 1) C.log('🛏 ' + full(p) + ' has nowhere to live and is sleeping where they can. Build residences or quarters, or open spare crew bunks (Crew → People → Residents).', 'warn'); }
      else if (h.couch) C.moodlet(p, 'Sleeping on ' + ((per(h.couch) || { name: { first: 'a friend' } }).name.first) + '’s floor', M.couch, 2);
      else if (h.k === 'residence' && !child(p)) { const r = rooms('residence').find(r => r.uid === h.uid); C.moodlet(p, 'A home of my own', M.home + ((r && r.mk) || 1) - 1, 2); } }
    for (const x of S.pax || []) { const g = per('G:pax:' + x.id); if (g && g.home && g.home.k === 'rough' && !x.rough) { x.rough = 1; x.reward = Math.max(0, (x.reward || 0) - 1); C.log('🛏 ' + full(g) + ', a passenger, has no bed and is sleeping where they can. A guest cabin would help.', 'warn'); } } }
  const RENTED = ['residence', 'habitat'];
  function rentDay() {   // after wages: rent in, and what the rent does to people
    const X = D(); if (!X || !C.eco()) return { rent: 0, staff: 0, cabins: 0 }; const S = C.S, G = C.econ(), pr = G.price || 1, out = { rent: 0, staff: 0, cabins: 0, late: 0 }, N = X.rent, due0 = Math.round(rate('residence') * pr);
    for (const p of own()) { const h = p.home; if (!h || p.isCaptain || child(p) || !res(p) || !RENTED.includes(h.k) || h.couch || p.state === 'reviving') { if (p.rentOwed && (!h || !RENTED.includes(h.k))) delete p.rentOwed; continue; } if (!due0) { delete p.rentOwed; C.moodlet(p, 'No rent to pay', 2, 2); continue; } C.wallet(p);
      if (p.cr >= due0) { p.cr -= due0; C.mcrew('rent', -due0); out.rent += due0; if (p.rentOwed) { p.rentOwed = Math.max(0, p.rentOwed - 1); if (p.cr >= due0 && p.rentOwed) { p.cr -= due0; C.mcrew('rent', -due0); out.rent += due0; p.rentOwed--; } if (!p.rentOwed) delete p.rentOwed; } }
      else { p.rentOwed = (p.rentOwed || 0) + 1; out.late++; C.moodlet(p, 'Behind on the rent', N.lateMood, 2); if (p.rentOwed >= N.outAfter && H().late === 'move') { delete p.rentOwed; p.noRes = day() + N.outDays; out.moved = 1; C.log('🏠 ' + full(p) + ' couldn’t pay, and lost their place in the residences.', 'info'); C.moodlet(p, 'Lost my home', -12, 10); } }
      if (rate('residence') >= N.steepAt) C.moodlet(p, 'The rent is steep', -Math.min(10, 2 + Math.round((rate('residence') - N.steepAt) * 1.5)), 2); }
    if (out.moved) { delete out.moved; assign(); }
    for (const id of S.guests || []) { const g = per(id); if (g && g.guest && /^ten/.test(String(g.guest.from)) && !g.famOf && g.home && g.home.k === 'residence') out.staff += due0; }
    { const i = info().guest_cabin, free = Math.max(0, i.cap - i.used), want = Math.round(C.traffic() * X.cabins.share * clamp(1.5 - rate('guest_cabin') / X.cabins.tooMuch, 0, 1.3)), n = Math.min(free, want); out.nights = n; out.cabins = Math.round(n * rate('guest_cabin') * pr); }
    out.dock = Math.round((C.docked() || 0) * rate('dock') * pr); C.tag('rent'); G.treasury += out.rent + out.staff; C.tag('cabins'); G.treasury += out.cabins; C.tag('docking'); G.treasury += out.dock; C.tag(null); S.homes.last = out; return out; }
  const landMul = () => { const X = D(); if (!X) return 1; const f = rate('landing'), b = X.rates.landing.default; return f === b ? 1 : clamp(1 + (b - f) * X.landing.perCredit, 0.1, 1.27); }, dockStay = () => { const X = D(); return X ? clamp(1 - rate('dock') * X.dock.perCredit, 0.15, 1) : 1; };
  function setRate(k, v) { const X = D(); if (!X || !X.rates[k]) return 'Unknown.'; v = Math.round(+v); if (!isFinite(v)) return 'A number, please.'; H().rates[k] = clamp(v, 0, X.rates[k].max); return ''; }
  function setRule(k, v) { const h = H(); if (k === 'open') h.open = !!v; else if (k === 'late' && ['wait', 'move'].includes(v)) h.late = v; else return 'Unknown.'; assign(); return ''; }
  function moveWhy(id, k) { const p = per(id); if (!p || !own().includes(p)) return 'They need to be aboard.'; if (p.isCaptain) return 'The captain has quarters of their own.'; if (child(p)) return 'Children live with their family, or in the Wardroom.'; if (!k) return ''; if (!['quarters', 'residence'].includes(k)) return 'Pick quarters or a residence.'; const i = info()[k]; if (p.home && p.home.k === k) return ''; return i.cap - i.used < 1 ? (k === 'quarters' ? 'Every bunk is taken.' : 'No free homes in the residences.') : ''; }
  function move(id, k) { const why = moveWhy(id, k); if (why) return why; const p = per(id); if (k) p.homePick = k; else delete p.homePick; delete p.couch; delete p.noRes; assign(); return ''; }
  function homeOffer(p, go) { if (!D() || !res(p) || !p.home || p.home.k === 'residence' || p.home.k === 'habitat') return false; const i = info().residence; if (i.cap - i.used < 1) return false; if (go) { p.homePick = 'residence'; delete p.noRes; assign(); } return true; }
  const homeWord = p => { const h = p.home, r = seat(p); if (!h) return ''; if (h.k === 'rough') return 'None: sleeping where they can'; const nm = r ? (C.D.room[r.type] || {}).label || r.type : 'quarters'; return (h.couch && per(h.couch) ? 'On ' + full(per(h.couch)) + '’s floor, in the ' + nm.toLowerCase() : h.with && per(h.with) ? 'With ' + full(per(h.with)) + ', in the ' + nm.toLowerCase() : nm) + (h.tight ? ' (sharing a crowded bunk)' : ''); };
  return { on: () => !!D(), KINDS, H, rate, cap, info, assign, resCap, resHoused, wardCap, wardHoused, roomForResident, seat, homesDay, rentDay, landMul, dockStay, setRate, setRule, moveWhy, move, homeOffer, homeWord, isRes: res };
}
if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.HOMEKIT = make;
})(typeof window !== 'undefined' ? window : globalThis);
